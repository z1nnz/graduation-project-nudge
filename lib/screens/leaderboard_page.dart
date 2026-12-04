import 'package:flutter/material.dart';

import '../models/character_catalog.dart';
import '../widgets/living_world/living_scene_banner.dart';
import '../widgets/living_world/plaza_podium.dart';
import 'package:provider/provider.dart';
import '../models/avatar_profile.dart';
import '../models/social_friend_profile.dart';
import '../models/study_room_models.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../widgets/avatar_preview.dart';
import 'friend_public_profile_page.dart';

/// Today's focus time of you and your friends: the only number friends share.
class LeaderboardPage extends StatelessWidget {
  const LeaderboardPage({super.key});

  String _formatMMSS(int totalSeconds) {
    final minutes = totalSeconds ~/ 60;
    final seconds = totalSeconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  List<_LeaderboardEntry> _buildRoomFriends(
    List<StudyRoomData> rooms,
    AppState appState,
  ) {
    final Map<String, _LeaderboardEntry> merged = {};

    for (final room in rooms) {
      for (final member in room.members) {
        if (member.memberId == 'local_user' || member.name == '老闆') continue;

        final entry = _LeaderboardEntry(
          id: member.name,
          name: member.name,
          subtitle: switch (member.status) {
            StudyMemberStatus.studying => '正在專注中',
            StudyMemberStatus.resting => '剛休息一下',
            StudyMemberStatus.offline => '今天慢慢前進',
          },
          avatarColor: member.avatarColor,
          avatarProfile:
              member.avatarProfile ??
              appState.avatarVariantForSeed(member.memberId.hashCode),
          todayFocusSeconds: member.todayFocusSeconds,
        );

        final existing = merged[member.name];
        if (existing == null ||
            entry.todayFocusSeconds > existing.todayFocusSeconds) {
          merged[member.name] = entry;
        }
      }
    }

    return merged.values.toList();
  }

  List<_LeaderboardEntry> _buildManualFriends(
    List<SocialFriendProfile> friends,
    AppState appState,
  ) {
    return friends
        .map(
          (f) => _LeaderboardEntry(
            id: f.id,
            name: f.name,
            subtitle: f.signature,
            avatarColor: f.avatarColor,
            avatarProfile:
                f.avatarProfile ?? appState.avatarVariantForSeed(f.id.hashCode),
            todayFocusSeconds: f.todayFocusSeconds,
          ),
        )
        .toList();
  }

  void _openPublicProfile(
    BuildContext context, {
    required _LeaderboardEntry entry,
    required bool isCurrentUser,
    AvatarProfile? avatarProfile,
  }) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => FriendPublicProfilePage(
          friendId: entry.id,
          name: entry.name,
          signature: entry.subtitle,
          todayFocusSeconds: entry.todayFocusSeconds,
          isStudying: entry.todayFocusSeconds > 0,
          avatarColor: entry.avatarColor,
          isCurrentUser: isCurrentUser,
          avatarProfile: avatarProfile,
        ),
      ),
    );
  }

  String _myRankingSummary(List<_LeaderboardEntry> sorted) {
    final myIndex = sorted.indexWhere((e) => e.isCurrentUser);
    if (myIndex == -1) return '尚未上榜';
    if (myIndex == 0) return '你目前是第 1 名，保持領先中';
    final gap =
        sorted[myIndex - 1].todayFocusSeconds -
        sorted[myIndex].todayFocusSeconds;
    return '你目前第 ${myIndex + 1} 名，距離前一名差 ${_formatMMSS(gap)}';
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final myAvatar = appState.avatarProfile;

    final roomFriends = _buildRoomFriends(appState.studyRooms, appState);
    final manualFriends = _buildManualFriends(appState.socialFriends, appState);

    final merged = <String, _LeaderboardEntry>{};
    for (final entry in [...roomFriends, ...manualFriends]) {
      merged[entry.id] = entry;
    }

    final myEntry = _LeaderboardEntry(
      id: 'me',
      name: appState.profileNickname,
      subtitle: appState.profileSignature,
      avatarColor: appState.currentIconColor,
      avatarProfile: myAvatar,
      todayFocusSeconds: appState.focusSeconds,
      isCurrentUser: true,
    );

    final entries = [myEntry, ...merged.values];

    final sorted = [...entries]
      ..sort((a, b) => b.todayFocusSeconds.compareTo(a.todayFocusSeconds));

    final featured = sorted
        .take(sorted.isEmpty ? 0 : sorted.length - 1)
        .toList();
    final topThree = featured.take(3).toList();
    final rest = featured.skip(3);

    return Scaffold(
      appBar: AppBar(title: const Text('今日專注榜')),
      body: ListView(
        padding: const EdgeInsets.all(AppUI.pagePadding),
        children: [
          LivingSceneBanner(
            art: 'assets/scenes/town_plaza/plaza.webp',
            aspect: 1.5,
            tallArt: 'assets/scenes/town_plaza/plaza_tall.webp',
            tallAspect: 2 / 3,
            tallNpcAt: const Offset(0.14, 0.78),
            tallHome: const Offset(0.5, 0.75),
            title: '今日專注榜',
            npc: GameCharacters.scroll,
            npcAt: const Offset(0.3, 0.42),
            npcLine: '公告欄只貼出值得喝采的努力，不會公布最後一名。',
            spots: const [
              LivingSpot(
                id: 'board',
                label: '公告欄',
                rect: Rect.fromLTWH(0.09, 0.22, 0.15, 0.2),
                tallRect: Rect.fromLTWH(0.08, 0.13, 0.22, 0.1),
                revealsBelow: true,
                change: LivingChange.shake,
                line: '今天的名字都貼好了！點頒獎台上的人可以去他的小屋。',
              ),
              LivingSpot(
                id: 'fountain',
                label: '星光噴泉',
                rect: Rect.fromLTWH(0.38, 0.3, 0.24, 0.34),
                tallRect: Rect.fromLTWH(0.3, 0.24, 0.4, 0.17),
                change: LivingChange.lit,
                line: '噴泉記得每個人的努力，名次只是今天的風景。',
              ),
            ],
          ),
          if (topThree.isNotEmpty) ...[
            const SizedBox(height: 12),
            PlazaPodium(
              places: [
                for (final item in topThree)
                  PodiumPlace(
                    name: item.name,
                    value: _formatMMSS(item.todayFocusSeconds),
                    color: item.avatarColor,
                    profile: item.avatarProfile,
                    isMe: item.isCurrentUser,
                    onTap: () => _openPublicProfile(
                      context,
                      entry: item,
                      isCurrentUser: item.isCurrentUser,
                      avatarProfile: item.avatarProfile,
                    ),
                  ),
              ],
            ),
          ],
          const SizedBox(height: AppUI.sectionGap),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: AppUI.heroGradient(appState.currentIconColor),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '和好友一起看看今天專注了多久。',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 15,
                    height: 1.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Text(
                    featured.any((entry) => entry.isCurrentUser)
                        ? _myRankingSummary(sorted)
                        : '每一點進步都值得記下。',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: AppUI.sectionGap),
          if (topThree.isNotEmpty) ...[
            const Text('前三名', style: AppUI.sectionTitle),
            const SizedBox(height: 12),
            ...topThree.asMap().entries.map((entry) {
              final index = entry.key;
              final item = entry.value;

              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _TopLeaderboardTile(
                  rank: index + 1,
                  entry: item,
                  valueText: _formatMMSS(item.todayFocusSeconds),
                  currentUserAvatar: myAvatar,
                  onTap: () => _openPublicProfile(
                    context,
                    entry: item,
                    isCurrentUser: item.isCurrentUser,
                    avatarProfile: item.avatarProfile,
                  ),
                ),
              );
            }),
          ],
          if (rest.isNotEmpty) ...[
            const SizedBox(height: 6),
            const Text('值得喝采的努力', style: AppUI.sectionTitle),
            const SizedBox(height: 12),
            ...rest.toList().asMap().entries.map((entry) {
              final index = entry.key;
              final item = entry.value;
              final rank = index + 4;

              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: _LeaderboardTile(
                  rank: rank,
                  entry: item,
                  valueText: _formatMMSS(item.todayFocusSeconds),
                  currentUserAvatar: myAvatar,
                  onTap: () => _openPublicProfile(
                    context,
                    entry: item,
                    isCurrentUser: item.isCurrentUser,
                    avatarProfile: item.avatarProfile,
                  ),
                ),
              );
            }),
          ],
        ],
      ),
    );
  }
}

class _LeaderboardEntry {
  final String id;
  final String name;
  final String subtitle;
  final Color avatarColor;
  final AvatarProfile? avatarProfile;
  final int todayFocusSeconds;
  final bool isCurrentUser;

  const _LeaderboardEntry({
    required this.id,
    required this.name,
    required this.subtitle,
    required this.avatarColor,
    this.avatarProfile,
    required this.todayFocusSeconds,
    this.isCurrentUser = false,
  });
}

class _TopLeaderboardTile extends StatelessWidget {
  final int rank;
  final _LeaderboardEntry entry;
  final String valueText;
  final AvatarProfile currentUserAvatar;
  final VoidCallback onTap;

  const _TopLeaderboardTile({
    required this.rank,
    required this.entry,
    required this.valueText,
    required this.currentUserAvatar,
    required this.onTap,
  });

  Color _rankColor() {
    if (rank == 1) return const Color(0xFFF59E0B);
    if (rank == 2) return const Color(0xFF94A3B8);
    return const Color(0xFFB45309);
  }

  String _rankLabel() {
    if (rank == 1) return '第 1 名';
    if (rank == 2) return '第 2 名';
    return '第 3 名';
  }

  IconData _rankIcon() {
    if (rank == 1) return Icons.emoji_events;
    if (rank == 2) return Icons.workspace_premium;
    return Icons.military_tech;
  }

  @override
  Widget build(BuildContext context) {
    final rankColor = _rankColor();

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(22),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: rankColor.withValues(alpha: 0.10),
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: rankColor.withValues(alpha: 0.35)),
            boxShadow: [
              BoxShadow(
                color: rankColor.withValues(alpha: 0.08),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: rankColor.withValues(alpha: 0.16),
                  shape: BoxShape.circle,
                ),
                child: Icon(_rankIcon(), color: rankColor, size: 22),
              ),
              const SizedBox(width: 12),
              AvatarPreview(
                profile: entry.avatarProfile ?? currentUserAvatar,
                size: 46,
                showBackgroundRing: true,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      entry.isCurrentUser ? '${entry.name}（你）' : entry.name,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: AppUI.textPrimaryOf(context),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      entry.subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        color: AppUI.textSecondaryOf(context),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      _rankLabel(),
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: rankColor,
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                valueText,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: AppUI.textPrimaryOf(context),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LeaderboardTile extends StatelessWidget {
  final int rank;
  final _LeaderboardEntry entry;
  final String valueText;
  final AvatarProfile currentUserAvatar;
  final VoidCallback onTap;

  const _LeaderboardTile({
    required this.rank,
    required this.entry,
    required this.valueText,
    required this.currentUserAvatar,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: entry.isCurrentUser
                ? entry.avatarColor.withValues(alpha: 0.08)
                : Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: entry.isCurrentUser
                  ? entry.avatarColor.withValues(alpha: 0.25)
                  : const Color(0xFFE5E7EB),
            ),
          ),
          child: Row(
            children: [
              SizedBox(
                width: 34,
                child: Center(
                  child: Text(
                    '$rank',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: AppUI.textSecondaryOf(context),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              AvatarPreview(
                profile: entry.avatarProfile ?? currentUserAvatar,
                size: 40,
                showBackgroundRing: true,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      entry.isCurrentUser ? '${entry.name}（你）' : entry.name,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: AppUI.textPrimaryOf(context),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      entry.subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        color: AppUI.textSecondaryOf(context),
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                valueText,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: AppUI.textPrimaryOf(context),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
