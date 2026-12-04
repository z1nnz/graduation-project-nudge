import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/avatar_profile.dart';
import '../models/social_friend_profile.dart';
import '../models/study_room_models.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../widgets/avatar_preview.dart';
import '../theme/game_ui.dart';
import '../widgets/living_world/living_scene_banner.dart';
import 'add_friend_page.dart';
import 'encouragement_page.dart';
import 'friend_public_profile_page.dart';
import 'friends_page.dart';
import 'leaderboard_page.dart';
import 'my_profile_page.dart';
import 'study_room_list_page.dart';

class SocialPage extends StatelessWidget {
  const SocialPage({super.key});

  static const _wideArt = 'assets/scenes/town_plaza/plaza.webp';
  static const _tallArt = 'assets/scenes/town_plaza/plaza_tall.webp';

  static ImageProvider artworkFor(Size size) =>
      AssetImage(livingUsesTall(size) ? _tallArt : _wideArt);

  int _calculateMyScore(AppState appState) {
    return appState.todayWeightedDisciplineScore;
  }

  List<FriendData> _buildManualFriends(
    List<SocialFriendProfile> friends,
    AppState appState,
  ) {
    return friends
        .map(
          (f) => FriendData(
            id: f.id,
            name: f.name,
            title: f.signature,
            score: (35 + (f.todayFocusSeconds / 60 / 2)).clamp(0, 100).round(),
            todayFocusSeconds: f.todayFocusSeconds,
            isStudying: f.isStudying,
            avatarColor: f.avatarColor,
            avatarProfile:
                f.avatarProfile ?? appState.avatarVariantForSeed(f.id.hashCode),
            roomId: null,
            roomName: null,
            roomNickname: f.name,
            memberStatus: f.isStudying
                ? StudyMemberStatus.studying
                : (f.todayFocusSeconds > 0
                      ? StudyMemberStatus.resting
                      : StudyMemberStatus.offline),
          ),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final invitationCount = appState.incomingFriendRequests.length;
    void open(Widget page) => Navigator.of(
      context,
    ).push<void>(MaterialPageRoute(builder: (_) => page));

    void activity() {
      final friends = _buildManualFriends(appState.socialFriends, appState);
      final studying = friends.where((friend) => friend.isStudying).toList()
        ..sort((a, b) => b.todayFocusSeconds.compareTo(a.todayFocusSeconds));
      final leaderboard = [
        ...friends,
        FriendData(
          id: 'me',
          name: appState.profileNickname,
          title: appState.profileSignature,
          score: _calculateMyScore(appState),
          todayFocusSeconds: appState.focusSeconds,
          isStudying: false,
          avatarColor: GamePalette.copper,
          avatarProfile: appState.avatarProfile,
          roomId: null,
          roomName: null,
          roomNickname: appState.profileNickname,
          memberStatus: StudyMemberStatus.offline,
          isCurrentUser: true,
        ),
      ]..sort((a, b) => b.todayFocusSeconds.compareTo(a.todayFocusSeconds));
      open(
        _SocialActivityPage(
          studyingFriends: studying.take(3).toList(),
          leaderboard: leaderboard.take(3).toList(),
          friends: friends,
          roomCount: appState.studyRooms.length,
          accentColor: GamePalette.copper,
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('社交廣場'),
        actions: [
          IconButton(
            onPressed: activity,
            icon: const Icon(Icons.dynamic_feed_outlined),
            tooltip: '好友動態',
          ),
        ],
      ),
      body: LivingSceneBanner(
        art: _wideArt,
        aspect: 1.5,
        tallArt: _tallArt,
        tallNpcAt: const Offset(0.19, 0.90),
        tallHome: const Offset(0.51, 0.875),
        tallWalkAround: const Rect.fromLTRB(.19, .28, .805, .55),
        title: '社交廣場',
        fillViewport: true,
        showSceneTitle: false,
        characterSize: 88,
        spots: [
          LivingSpot(
            id: 'bench',
            label: '查看好友',
            rect: const Rect.fromLTWH(.03, .68, .20, .18),
            tallRect: const Rect.fromLTWH(.04, .54, .34, .15),
            change: LivingChange.rise,
            onArrive: () => open(const FriendsPage()),
          ),
          LivingSpot(
            id: 'invite',
            label: invitationCount == 0 ? '加好友' : '好友邀請 ($invitationCount)',
            rect: const Rect.fromLTWH(.25, .33, .22, .18),
            tallRect: const Rect.fromLTWH(.34, .125, .34, .16),
            tallStandAt: const Offset(.51, .265),
            change: LivingChange.open,
            onArrive: () => open(const AddFriendPage()),
          ),
          LivingSpot(
            id: 'mailbox',
            label: '收寄鼓勵',
            rect: const Rect.fromLTWH(.75, .26, .22, .20),
            tallRect: const Rect.fromLTWH(.68, .277, .31, .14),
            change: LivingChange.open,
            onArrive: () => open(const EncouragementPage()),
          ),
          LivingSpot(
            id: 'board',
            label: '查看排行',
            rect: const Rect.fromLTWH(.06, .22, .19, .19),
            tallRect: const Rect.fromLTWH(.04, .23, .30, .14),
            change: LivingChange.shake,
            onArrive: () => open(const LeaderboardPage()),
          ),
          LivingSpot(
            id: 'study',
            label: '找自律房',
            rect: const Rect.fromLTWH(.51, .20, .22, .21),
            tallRect: const Rect.fromLTWH(.71, .12, .28, .15),
            change: LivingChange.open,
            onArrive: () => open(const StudyRoomListPage()),
          ),
          LivingSpot(
            id: 'profile',
            label: '我的名片',
            rect: const Rect.fromLTWH(.65, .70, .22, .15),
            tallRect: const Rect.fromLTWH(.34, .68, .34, .19),
            change: LivingChange.rise,
            onArrive: () => open(const MyProfilePage()),
          ),
        ],
      ),
    );
  }
}

class FriendData {
  final String id;
  final String name;
  final String title;
  final int score;
  final int todayFocusSeconds;
  final bool isStudying;
  final Color avatarColor;
  final AvatarProfile? avatarProfile;
  final String? roomId;
  final String? roomName;
  final String roomNickname;
  final StudyMemberStatus memberStatus;
  final bool isCurrentUser;

  const FriendData({
    required this.id,
    required this.name,
    required this.title,
    required this.score,
    required this.todayFocusSeconds,
    required this.isStudying,
    required this.avatarColor,
    this.avatarProfile,
    required this.roomId,
    required this.roomName,
    required this.roomNickname,
    required this.memberStatus,
    this.isCurrentUser = false,
  });
}

class _SocialActivityPage extends StatelessWidget {
  final List<FriendData> studyingFriends;
  final List<FriendData> leaderboard;
  final List<FriendData> friends;
  final int roomCount;
  final Color accentColor;

  const _SocialActivityPage({
    required this.studyingFriends,
    required this.leaderboard,
    required this.friends,
    required this.roomCount,
    required this.accentColor,
  });

  String _formatMMSS(int totalSeconds) {
    final minutes = totalSeconds ~/ 60;
    final seconds = totalSeconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  void _openFriendsPage(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const FriendsPage()),
    );
  }

  void _openStudyRooms(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const StudyRoomListPage()),
    );
  }

  void _openLeaderboard(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const LeaderboardPage()),
    );
  }

  void _openEncouragement(BuildContext context) {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const EncouragementPage()),
    );
  }

  void _openPublicProfile(BuildContext context, FriendData data) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => FriendPublicProfilePage(
          friendId: data.id,
          name: data.name,
          signature: data.title,
          todayFocusSeconds: data.todayFocusSeconds,
          score: data.score,
          isStudying: data.isStudying,
          avatarColor: data.avatarColor,
          avatarProfile: data.avatarProfile,
          roomId: data.roomId,
          roomName: data.roomName,
          roomNickname: data.roomNickname,
          memberStatus: data.memberStatus,
          isCurrentUser: data.isCurrentUser,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);

    return Scaffold(
      appBar: AppBar(title: const Text('今日社交動態')),
      body: ListView(
        padding: const EdgeInsets.all(AppUI.pagePadding),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: AppUI.heroGradient(accentColor),
            child: Row(
              children: [
                Container(
                  width: 54,
                  height: 54,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.18),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: const Icon(
                    Icons.dynamic_feed_outlined,
                    color: Colors.white,
                    size: 28,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        '最近發生什麼事',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 21,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 5),
                      Text(
                        '專注 ${studyingFriends.length} 人 · 自律房 $roomCount 間 · 好友 ${friends.length} 位',
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppUI.sectionGap),
          _ActivitySectionHeader(
            title: '正在專注',
            subtitle: studyingFriends.isEmpty ? '目前沒有好友正在專注。' : '先看現在正在努力的人。',
            actionLabel: '好友',
            onTap: () => _openFriendsPage(context),
          ),
          const SizedBox(height: AppUI.cardGap),
          if (studyingFriends.isEmpty)
            _ActivityEmptyCard(
              icon: Icons.timer_outlined,
              text: '等朋友開始專注後，這裡會優先顯示即時狀態。',
              color: accentColor,
            )
          else
            ...studyingFriends.map(
              (friend) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _ActivityFriendTile(
                  data: friend,
                  formatMMSS: _formatMMSS,
                  onTap: () => _openPublicProfile(context, friend),
                ),
              ),
            ),
          const SizedBox(height: AppUI.sectionGap),
          _ActivitySectionHeader(
            title: '社交入口狀態',
            subtitle: '房間、排行、好友與互動',
            actionLabel: '自律房',
            onTap: () => _openStudyRooms(context),
          ),
          const SizedBox(height: AppUI.cardGap),
          GridView.count(
            crossAxisCount: 2,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 1.55,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            children: [
              _ActivityMetricCard(
                icon: Icons.menu_book_outlined,
                label: '自律房',
                value: '$roomCount 間',
                color: accentColor,
                onTap: () => _openStudyRooms(context),
              ),
              _ActivityMetricCard(
                icon: Icons.emoji_events_outlined,
                label: '排行第一',
                value: leaderboard.isEmpty ? '--' : leaderboard.first.name,
                color: AppUI.orange,
                onTap: () => _openLeaderboard(context),
              ),
              _ActivityMetricCard(
                icon: Icons.group_outlined,
                label: '好友',
                value: '${friends.length} 位',
                color: AppUI.green,
                onTap: () => _openFriendsPage(context),
              ),
              _ActivityMetricCard(
                icon: Icons.favorite_outline,
                label: '互動',
                value: '鼓勵紀錄',
                color: AppUI.purple,
                onTap: () => _openEncouragement(context),
              ),
            ],
          ),
          const SizedBox(height: AppUI.sectionGap),
          Text(
            '今日排行榜',
            style: TextStyle(
              color: primaryText,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          const SizedBox(height: 8),
          Card(
            shape: AppUI.cardShape(),
            child: Padding(
              padding: const EdgeInsets.all(AppUI.innerPadding),
              child: Column(
                children: leaderboard.isEmpty
                    ? [
                        _ActivityEmptyCard(
                          icon: Icons.emoji_events_outlined,
                          text: '目前還沒有排行資料。',
                          color: AppUI.orange,
                        ),
                      ]
                    : leaderboard.asMap().entries.map((entry) {
                        final index = entry.key + 1;
                        final friend = entry.value;
                        return _ActivityRankRow(
                          rank: index,
                          data: friend,
                          formatMMSS: _formatMMSS,
                        );
                      }).toList(),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ActivitySectionHeader extends StatelessWidget {
  final String title;
  final String subtitle;
  final String actionLabel;
  final VoidCallback onTap;

  const _ActivitySectionHeader({
    required this.title,
    required this.subtitle,
    required this.actionLabel,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  color: primaryText,
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: TextStyle(color: secondaryText, fontSize: 13),
              ),
            ],
          ),
        ),
        TextButton(onPressed: onTap, child: Text(actionLabel)),
      ],
    );
  }
}

class _ActivityFriendTile extends StatelessWidget {
  final FriendData data;
  final String Function(int) formatMMSS;
  final VoidCallback onTap;

  const _ActivityFriendTile({
    required this.data,
    required this.formatMMSS,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);
    final avatarProfile = data.avatarProfile ?? AvatarProfile.initial();

    return Card(
      shape: AppUI.cardShape(),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        onTap: onTap,
        leading: AvatarPreview(
          profile: avatarProfile,
          size: 48,
          showBackgroundRing: true,
        ),
        title: Text(
          data.name,
          style: TextStyle(color: primaryText, fontWeight: FontWeight.w900),
        ),
        subtitle: Text(
          '正在專注 · ${formatMMSS(data.todayFocusSeconds)}',
          style: TextStyle(color: secondaryText),
        ),
        trailing: Icon(Icons.chevron_right, color: secondaryText),
      ),
    );
  }
}

class _ActivityMetricCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color color;
  final VoidCallback onTap;

  const _ActivityMetricCard({
    required this.icon,
    required this.label,
    required this.value,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Card(
      shape: AppUI.cardShape(),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppUI.radiusCard),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, color: color, size: 24),
              const Spacer(),
              Text(label, style: TextStyle(color: secondaryText, fontSize: 12)),
              const SizedBox(height: 3),
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: primaryText,
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ActivityRankRow extends StatelessWidget {
  final int rank;
  final FriendData data;
  final String Function(int) formatMMSS;

  const _ActivityRankRow({
    required this.rank,
    required this.data,
    required this.formatMMSS,
  });

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          SizedBox(
            width: 28,
            child: Text(
              '$rank',
              style: TextStyle(
                color: rank == 1 ? AppUI.orange : secondaryText,
                fontSize: 17,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          Expanded(
            child: Text(
              data.name,
              style: TextStyle(
                color: primaryText,
                fontSize: 15,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          Text(
            formatMMSS(data.todayFocusSeconds),
            style: TextStyle(
              color: secondaryText,
              fontSize: 13,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _ActivityEmptyCard extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color color;

  const _ActivityEmptyCard({
    required this.icon,
    required this.text,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final secondaryText = AppUI.textSecondaryOf(context);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: AppUI.softCardOf(context, color),
      child: Row(
        children: [
          Icon(icon, color: color),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                color: secondaryText,
                height: 1.4,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
