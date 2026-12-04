import 'package:cloud_functions/cloud_functions.dart';
import '../services/device_hug_gateway.dart';
import 'package:flutter/material.dart';

import '../models/character_catalog.dart';
import '../widgets/living_world/living_scene_banner.dart';
import '../widgets/friend_plaza_actions.dart';
import '../theme/game_ui.dart';
import 'package:provider/provider.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_core/firebase_core.dart';

import '../models/avatar_catalog.dart';
import '../models/avatar_profile.dart';
import '../models/study_room_models.dart';
import '../models/social_friend_profile.dart';
import '../state/app_state.dart';
import '../services/friend_mail_service.dart';
import '../theme/app_ui.dart';
import 'study_room_detail_page.dart';

class FriendPublicProfilePage extends StatelessWidget {
  final String friendId;
  final String name;
  final String signature;
  final int todayFocusSeconds;
  final int score;
  final bool isStudying;
  final Color avatarColor;
  final bool isCurrentUser;
  final AvatarProfile? avatarProfile;
  final String? roomId;
  final String? roomName;
  final String roomNickname;
  final StudyMemberStatus memberStatus;

  const FriendPublicProfilePage({
    super.key,
    required this.friendId,
    required this.name,
    required this.signature,
    required this.todayFocusSeconds,
    required this.score,
    required this.isStudying,
    required this.avatarColor,
    this.isCurrentUser = false,
    this.avatarProfile,
    this.roomId,
    this.roomName,
    this.roomNickname = '',
    this.memberStatus = StudyMemberStatus.offline,
  });

  String _formatMMSS(int totalSeconds) {
    final minutes = totalSeconds ~/ 60;
    final seconds = totalSeconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  String _statusText() {
    switch (memberStatus) {
      case StudyMemberStatus.studying:
        return '專注中';
      case StudyMemberStatus.resting:
        return '休息中';
      case StudyMemberStatus.offline:
        return '離線';
    }
  }

  String _characterLabel(AvatarProfile? profile) {
    if (profile == null) return '尚未建立角色';
    return AvatarCatalog.labelFor('faceShape', profile.faceShapeIndex);
  }

  String _partLabel(AvatarProfile? profile, String key, int index) {
    if (profile == null) return '未設定';
    return AvatarCatalog.labelFor(key, index);
  }

  Future<String?> _pickEncouragementType(BuildContext context) async {
    final options = ['加油', '很棒', '繼續保持'];

    return showModalBottomSheet<String>(
      context: context,
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  '選擇鼓勵類型',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: AppUI.textPrimaryOf(context),
                  ),
                ),
                const SizedBox(height: 12),
                ...options.map(
                  (type) => ListTile(
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                    leading: const Icon(Icons.favorite_border),
                    title: Text(type),
                    onTap: () => Navigator.pop(context, type),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _openRoom(BuildContext context) {
    if (roomId == null || roomId!.isEmpty) return;

    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => StudyRoomDetailPage(roomId: roomId!)),
    );
  }

  Future<void> _sendEncouragement(
    BuildContext context,
    String friendName,
  ) async {
    final type = await _pickEncouragementType(context);
    if (type == null || !context.mounted) return;
    if (context.read<AppState>().currentUser == null) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('登入後就能寄鼓勵給好友。')));
      return;
    }
    try {
      await FriendMailService.sendPreset(recipient: friendId, message: type);
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('已寄給 $friendName')));
      }
    } on FirebaseFunctionsException catch (error) {
      if (context.mounted) {
        final text = switch (error.code) {
          'already-exists' => '今天已寄過一張卡給這位好友。',
          'resource-exhausted' => '今天的寄件額度已用完。',
          'permission-denied' => '目前無法寄給這位好友。',
          _ => '寄送失敗，請再試一次。',
        };
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(text)));
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('寄送失敗，請再試一次。')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final friend = isCurrentUser
        ? null
        : appState.getSocialFriendById(friendId);

    final isFollowing = friend?.isFollowing ?? false;
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Scaffold(
      appBar: AppBar(title: const Text('好友公開頁')),
      body: StreamBuilder<DocumentSnapshot>(
        stream: Firebase.apps.isEmpty
            ? null
            : FirebaseFirestore.instance
                  .collection('public_profiles')
                  .doc(friendId)
                  .snapshots(),
        builder: (context, snapshot) {
          int planetCount = 0;
          String currentName = name;
          String currentSignature = signature;
          AvatarProfile? currentProfile = avatarProfile;
          int currentFocusSeconds = todayFocusSeconds;
          String currentNudgeId = '';

          if (snapshot.hasData && snapshot.data!.exists) {
            final data = snapshot.data!.data() as Map<String, dynamic>?;
            if (data != null) {
              planetCount = data['planetCount'] as int? ?? 0;
              currentName = data['nickname'] as String? ?? currentName;
              currentSignature =
                  data['signature'] as String? ?? currentSignature;
              currentFocusSeconds =
                  data['focusSeconds'] as int? ?? currentFocusSeconds;
              currentNudgeId =
                  data['username'] as String? ??
                  data['myNudgeId'] as String? ??
                  '';
              if (data['avatarProfile'] != null) {
                currentProfile = AvatarProfile.fromJson(
                  Map<String, dynamic>.from(data['avatarProfile'] as Map),
                );
              }
            }
          }

          final currentScore = (35 + (currentFocusSeconds / 60 / 2))
              .clamp(0, 100)
              .round();
          final isFriend = friend != null;
          final canViewDetails = isCurrentUser || isFriend;

          return ListView(
            padding: const EdgeInsets.all(AppUI.pagePadding),
            children: [
              LivingSceneBanner(
                art: 'assets/scenes/friend_cabin.webp',
                aspect: 1.5,
                title: isCurrentUser ? '我的小屋' : '$currentName的小屋',
                characterSize: 156,
                characterProfile: currentProfile,
                showSceneTitle: false,
                home: const Offset(.52, .93),
                npc: GameCharacters.letty,
                npcAt: const Offset(0.88, 0.9),
                npcLine: '這裡是好友的小屋。只會看到對方願意分享的內容。',
                spots: [
                  LivingSpot(
                    id: 'window',
                    label: '名片窗',
                    rect: const Rect.fromLTWH(0.38, 0.1, 0.21, 0.24),
                    tallRect: const Rect.fromLTWH(0.3, 0.12, 0.4, 0.16),
                    change: LivingChange.lit,
                    onArrive: () => _reveal(_CabinKey('card', this)),
                  ),
                  LivingSpot(
                    id: 'shelf',
                    label: '衣櫃',
                    rect: const Rect.fromLTWH(0.2, 0.22, 0.18, 0.3),
                    tallRect: const Rect.fromLTWH(0.04, 0.2, 0.26, 0.24),
                    change: LivingChange.shake,
                    onArrive: canViewDetails
                        ? () => _reveal(_CabinKey('wardrobe', this))
                        : null,
                    line: canViewDetails ? null : '成為好友之後，才能看衣櫃裡的造型。',
                  ),
                  LivingSpot(
                    id: 'guestbook',
                    label: isFriend ? '寄鼓勵' : '留言簿',
                    rect: const Rect.fromLTWH(0.8, 0.36, 0.18, 0.22),
                    tallRect: const Rect.fromLTWH(0.55, 0.55, 0.3, 0.12),
                    change: LivingChange.open,
                    onArrive: isFriend
                        ? () => _sendEncouragement(context, currentName)
                        : null,
                    line: isFriend ? null : '加為好友，就能在這裡寄鼓勵。',
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _FriendShowcaseHero(
                key: _CabinKey('card', this),
                name: isCurrentUser ? '$currentName（你）' : currentName,
                signature: currentSignature,
                statusText: _statusText(),
                focusText: '今日 ${_formatMMSS(currentFocusSeconds)}',
                scoreText: '$currentScore 分',
                roomName: roomName,
              ),

              if (isFriend)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      FilledButton.icon(
                        onPressed: () =>
                            _sendEncouragement(context, currentName),
                        icon: const Icon(Icons.mail_outline),
                        label: const Text('寄鼓勵'),
                      ),
                      OutlinedButton.icon(
                        key: const Key('friend-send-hug'),
                        onPressed: () async {
                          final messenger = ScaffoldMessenger.of(context);
                          try {
                            final problem = await DeviceHugGateway.firebase()
                                .send(friendId);
                            if (context.mounted) {
                              messenger.showSnackBar(
                                SnackBar(content: Text(problem ?? '已送出擁抱')),
                              );
                            }
                          } catch (_) {
                            if (context.mounted) {
                              messenger.showSnackBar(
                                const SnackBar(content: Text('擁抱未送出，請稍後再試。')),
                              );
                            }
                          }
                        },
                        icon: const Icon(Icons.favorite_border_rounded),
                        label: const Text('抱抱'),
                      ),
                      OutlinedButton.icon(
                        onPressed: () => openPlazaCabin(
                          context,
                          friendId: friendId,
                          friendName: currentName,
                        ),
                        icon: const Icon(Icons.cottage_outlined),
                        label: const Text('拜訪小屋'),
                      ),
                      TextButton(
                        onPressed: () => openPlazaThankYouCard(
                          context,
                          friendId: friendId,
                          friendName: currentName,
                        ),
                        child: const Text('寫感謝卡'),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: AppUI.sectionGap),

              if (canViewDetails) ...[
                Card(
                  key: _CabinKey('wardrobe', this),
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(AppUI.innerPadding),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(Icons.checkroom_outlined, color: avatarColor),
                            const SizedBox(width: 8),
                            Text(
                              '角色展示',
                              style: TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.bold,
                                color: primaryText,
                              ),
                            ),
                            const Spacer(),
                            Text(
                              _characterLabel(currentProfile),
                              style: TextStyle(
                                color: secondaryText,
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        _OutfitBreakdownGrid(
                          items: [
                            _OutfitPart(
                              icon: Icons.face_retouching_natural_outlined,
                              title: '角色',
                              value: _partLabel(
                                currentProfile,
                                'faceShape',
                                currentProfile?.faceShapeIndex ?? 0,
                              ),
                              color: GamePalette.copper,
                            ),
                            _OutfitPart(
                              icon: Icons.storefront_outlined,
                              title: '取得方式',
                              value: '造型商城',
                              color: const Color(0xFF4F8CFF),
                            ),
                            _OutfitPart(
                              icon: Icons.auto_awesome_outlined,
                              title: '展示類型',
                              value: '完整角色',
                              color: const Color(0xFFF59E0B),
                            ),
                            _OutfitPart(
                              icon: Icons.update_outlined,
                              title: '穿搭',
                              value: '部件換裝',
                              color: const Color(0xFF14B8A6),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),

                const SizedBox(height: AppUI.cardGap),

                // 自律星球 (Self-Discipline Planet) Sync Entry
                Card(
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(AppUI.innerPadding),
                    child: Row(
                      children: [
                        Container(
                          width: 50,
                          height: 50,
                          decoration: AppUI.softCardOf(
                            context,
                            GamePalette.copper,
                          ),
                          child: const Icon(
                            Icons.blur_circular_outlined,
                            color: GamePalette.copper,
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '自律星球',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                  color: primaryText,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '已在 Web 網頁端解鎖了 $planetCount 顆自律星球',
                                style: TextStyle(
                                  fontSize: 13,
                                  color: secondaryText,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 10),
                        OutlinedButton(
                          onPressed: () {
                            showDialog(
                              context: context,
                              builder: (context) => AlertDialog(
                                title: const Row(
                                  children: [
                                    Icon(
                                      Icons.auto_awesome,
                                      color: GamePalette.copper,
                                    ),
                                    SizedBox(width: 8),
                                    Text('自律星球參觀指引'),
                                  ],
                                ),
                                content: Text(
                                  isCurrentUser
                                      ? '您總共解鎖了 $planetCount 顆自律星球！\n請登入網頁端控制台，點擊側邊欄「自律星球」或個人頁面，即可進入 3D 星球環繞畫面進行操作與養成。'
                                      : '好友 $currentName 目前已解鎖 $planetCount 顆自律星球！\n請前往網頁版個人名片頁，點擊「🪐 進入自律星球」，即可進入並參觀他的自律星球唷！',
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () => Navigator.pop(context),
                                    child: const Text('我知道了'),
                                  ),
                                ],
                              ),
                            );
                          },
                          child: const Text('查看'),
                        ),
                      ],
                    ),
                  ),
                ),

                if (roomName != null && roomName!.isNotEmpty) ...[
                  const SizedBox(height: AppUI.cardGap),
                  Card(
                    shape: AppUI.cardShape(),
                    child: Padding(
                      padding: const EdgeInsets.all(AppUI.innerPadding),
                      child: Row(
                        children: [
                          Container(
                            width: 50,
                            height: 50,
                            decoration: AppUI.softCardOf(
                              context,
                              const Color(0xFF4F8CFF),
                            ),
                            child: const Icon(
                              Icons.menu_book_outlined,
                              color: Color(0xFF4F8CFF),
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '所在自律房',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.bold,
                                    color: primaryText,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  roomName!,
                                  style: TextStyle(
                                    fontSize: 13,
                                    color: secondaryText,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 10),
                          OutlinedButton(
                            onPressed: () => _openRoom(context),
                            child: const Text('進入'),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ] else ...[
                Card(
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      children: [
                        Icon(
                          Icons.lock_outline,
                          size: 44,
                          color: secondaryText,
                        ),
                        const SizedBox(height: 10),
                        Text(
                          '自律資訊已隱藏',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.bold,
                            color: primaryText,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '您與該用戶還不是好友。加為好友後即可解鎖查看自律行星與角色穿搭展示！',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 13,
                            color: secondaryText,
                            height: 1.45,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],

              const SizedBox(height: AppUI.cardGap),

              if (isCurrentUser)
                Card(
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(AppUI.innerPadding),
                    child: Text(
                      '這是你自己的公開頁，好友看到的角色外觀會和目前穿搭一致。',
                      style: TextStyle(
                        fontSize: 13,
                        color: secondaryText,
                        height: 1.45,
                      ),
                    ),
                  ),
                )
              else if (isFriend) ...[
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () async {
                          await context
                              .read<AppState>()
                              .setPublicProfileFollowing(
                                id: friendId,
                                name: currentName,
                                signature: currentSignature,
                                todayFocusSeconds: currentFocusSeconds,
                                isStudying: isStudying,
                                avatarColor: avatarColor,
                                avatarProfile: currentProfile,
                                isFollowing: !isFollowing,
                              );
                          if (context.mounted) {
                            final following =
                                context
                                    .read<AppState>()
                                    .getSocialFriendById(friendId)
                                    ?.isFollowing ??
                                false;
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  following
                                      ? '已追蹤 $currentName'
                                      : '已取消追蹤 $currentName',
                                ),
                              ),
                            );
                          }
                        },
                        icon: Icon(
                          isFollowing
                              ? Icons.check_circle_outline
                              : Icons.person_add_alt_1,
                        ),
                        label: Text(isFollowing ? '已追蹤' : '追蹤'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () async {
                    await context.read<AppState>().removeSocialFriend(friendId);
                    if (context.mounted) {
                      Navigator.pop(context);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('已移除好友：$currentName')),
                      );
                    }
                  },
                  icon: const Icon(Icons.delete_outline),
                  label: const Text('移除好友'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.redAccent,
                    side: const BorderSide(color: Colors.redAccent),
                  ),
                ),
              ] else ...[
                // Friendship actions for non-friends
                Builder(
                  builder: (context) {
                    final incomingReqs = appState.incomingFriendRequests
                        .where(
                          (req) =>
                              (currentNudgeId.isNotEmpty &&
                                  req.nudgeId == currentNudgeId) ||
                              req.id.contains(friendId),
                        )
                        .toList();
                    final outgoingReqs = appState.outgoingFriendRequests
                        .where(
                          (req) =>
                              (currentNudgeId.isNotEmpty &&
                                  req.nudgeId == currentNudgeId) ||
                              req.id.contains(friendId),
                        )
                        .toList();

                    if (incomingReqs.isNotEmpty) {
                      final req = incomingReqs.first;
                      return Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () async {
                                await appState.declineFriendRequest(req.id);
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(content: Text('已拒絕好友邀請')),
                                  );
                                }
                              },
                              icon: const Icon(
                                Icons.close,
                                color: Colors.redAccent,
                              ),
                              label: const Text(
                                '拒絕邀請',
                                style: TextStyle(color: Colors.redAccent),
                              ),
                              style: OutlinedButton.styleFrom(
                                side: const BorderSide(color: Colors.redAccent),
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: ElevatedButton.icon(
                              onPressed: () async {
                                await appState.acceptFriendRequest(req.id);
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        '已成功與 $currentName 成為好友！ 🎉',
                                      ),
                                    ),
                                  );
                                }
                              },
                              icon: const Icon(Icons.check),
                              label: const Text('接受邀請'),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Colors.green,
                                foregroundColor: Colors.white,
                              ),
                            ),
                          ),
                        ],
                      );
                    } else if (outgoingReqs.isNotEmpty) {
                      return SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: null, // Disabled
                          icon: const Icon(Icons.hourglass_empty),
                          label: const Text('已送出好友邀請，等待回覆中'),
                        ),
                      );
                    } else {
                      return SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          onPressed: () async {
                            final candidate = SocialFriendProfile(
                              id: friendId,
                              nudgeId: currentNudgeId.isEmpty
                                  ? 'NDG_${friendId.substring(0, 6).toUpperCase()}'
                                  : currentNudgeId,
                              name: currentName,
                              signature: currentSignature,
                              todayFocusSeconds: currentFocusSeconds,
                              isStudying: isStudying,
                              avatarColor: avatarColor,
                              avatarProfile: currentProfile,
                              isFollowing: false,
                              encouragementCount: 0,
                            );
                            await appState.sendFriendRequest(candidate);
                            if (context.mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text('已向 $currentName 送出好友邀請！'),
                                ),
                              );
                            }
                          },
                          icon: const Icon(Icons.person_add_alt_1),
                          label: const Text('加為好友'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: avatarColor,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                        ),
                      );
                    }
                  },
                ),
              ],

              const SizedBox(height: 20),
            ],
          );
        },
      ),
    );
  }
}

class _FriendShowcaseHero extends StatelessWidget {
  const _FriendShowcaseHero({
    super.key,
    required this.name,
    required this.signature,
    required this.statusText,
    required this.focusText,
    required this.scoreText,
    required this.roomName,
  });

  final String name, signature, statusText, focusText, scoreText;
  final String? roomName;

  @override
  Widget build(BuildContext context) {
    final palette = GamePalette.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(name, style: AppUI.sectionTitleOf(context)),
          if (signature.trim().isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              signature,
              style: AppUI.bodyOf(context),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
          const SizedBox(height: 8),
          Wrap(
            spacing: 12,
            runSpacing: 6,
            children: [
              for (final label in [statusText, focusText, scoreText])
                Text(
                  label,
                  style: TextStyle(
                    color: palette.inkMuted,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              if (roomName case final activeRoom? when activeRoom.isNotEmpty)
                Text(activeRoom, style: TextStyle(color: palette.inkMuted)),
            ],
          ),
        ],
      ),
    );
  }
}

class _OutfitPart {
  final IconData icon;
  final String title;
  final String value;
  final Color color;

  const _OutfitPart({
    required this.icon,
    required this.title,
    required this.value,
    required this.color,
  });
}

class _OutfitBreakdownGrid extends StatelessWidget {
  final List<_OutfitPart> items;

  const _OutfitBreakdownGrid({required this.items});

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: items.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 2.55,
      ),
      itemBuilder: (context, index) {
        final item = items[index];
        return Container(
          padding: const EdgeInsets.all(12),
          decoration: AppUI.softCardOf(context, item.color),
          child: Row(
            children: [
              Icon(item.icon, color: item.color, size: 20),
              const SizedBox(width: 9),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.title,
                      style: TextStyle(
                        color: AppUI.textSecondaryOf(context),
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      item.value,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: AppUI.textPrimaryOf(context),
                        fontSize: 13,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Scroll target inside one cabin page (#200 H5); tied to the page instance
/// so two open cabins never share a key.
class _CabinKey extends GlobalObjectKey {
  const _CabinKey(this.slot, super.value);
  final String slot;

  @override
  bool operator ==(Object other) =>
      other is _CabinKey && other.slot == slot && identical(other.value, value);

  @override
  int get hashCode => Object.hash(slot, identityHashCode(value));
}

void _reveal(GlobalKey key) {
  final target = key.currentContext;
  if (target == null) return;
  Scrollable.ensureVisible(
    target,
    alignment: 0.05,
    duration: MediaQuery.disableAnimationsOf(target)
        ? Duration.zero
        : const Duration(milliseconds: 350),
  );
}
