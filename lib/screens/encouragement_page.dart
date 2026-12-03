import 'package:flutter/material.dart';

import '../models/character_catalog.dart';
import '../widgets/living_world/living_scene_banner.dart';
import 'package:provider/provider.dart';
import '../models/social_encouragement_record.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';
import '../widgets/page_links.dart';

class EncouragementPage extends StatelessWidget {
  const EncouragementPage({super.key}) : _received = null;
  const EncouragementPage._(this._received);

  final bool? _received;

  String _formatRelativeTime(String createdAt) {
    final time = DateTime.tryParse(createdAt);
    if (time == null) return '剛剛';

    final diff = DateTime.now().difference(time);

    if (diff.inMinutes < 1) return '剛剛';
    if (diff.inHours < 1) return '${diff.inMinutes} 分鐘前';
    if (diff.inDays < 1) return '${diff.inHours} 小時前';
    return '${diff.inDays} 天前';
  }

  bool _isSameDay(DateTime a, DateTime b) {
    return a.year == b.year && a.month == b.month && a.day == b.day;
  }

  int _todaySentCount(List<SocialEncouragementRecord> records, String myName) {
    final now = DateTime.now();
    return records.where((record) {
      final time = DateTime.tryParse(record.createdAt);
      if (time == null) return false;
      return record.fromName == myName && _isSameDay(time, now);
    }).length;
  }

  Map<String, int> _typeStats(List<SocialEncouragementRecord> records) {
    final map = <String, int>{'加油': 0, '很棒': 0, '繼續保持': 0};

    for (final record in records) {
      map[record.type] = (map[record.type] ?? 0) + 1;
    }

    return map;
  }

  String _mostFrequentEncourager(List<SocialEncouragementRecord> records) {
    final received = records.where((r) => r.toFriendId == 'me').toList();
    if (received.isEmpty) return '目前還沒有';

    final countMap = <String, int>{};
    for (final record in received) {
      countMap[record.fromName] = (countMap[record.fromName] ?? 0) + 1;
    }

    final sorted = countMap.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));

    return '${sorted.first.key}（${sorted.first.value} 次）';
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final records = appState.socialEncouragementRecords.toList()
      ..sort((a, b) => b.createdAt.compareTo(a.createdAt));

    final received = records.where((r) => r.toFriendId == 'me').toList();
    final sent = records
        .where((r) => r.fromName == appState.profileNickname)
        .toList();

    final todayReceived = appState.getTodayReceivedEncouragementCount();
    final todaySent = _todaySentCount(records, appState.profileNickname);
    final typeStats = _typeStats(records);
    final topEncourager = _mostFrequentEncourager(records);
    final readingReceived = _received;
    final title = switch (readingReceived) {
      true => '收到的鼓勵',
      false => '送出的鼓勵',
      null => '鼓勵郵筒',
    };

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.all(AppUI.pagePadding),
        children: [
          if (readingReceived == null) ...[
            const PageLinkTile(
              link: PageLink(
                '收到的鼓勵',
                Icons.inbox_outlined,
                EncouragementPage._(true),
              ),
            ),
            const Divider(height: 1),
            const PageLinkTile(
              link: PageLink(
                '送出的鼓勵',
                Icons.send_outlined,
                EncouragementPage._(false),
              ),
            ),
            const Divider(height: 1),
            const SizedBox(height: AppUI.sectionGap),
            LivingSceneBanner(
              art: 'assets/scenes/post_office/post_office.webp',
              aspect: 1.5,
              tallArt: 'assets/scenes/post_office/post_office_tall.webp',
              tallAspect: 2 / 3,
              tallNpcAt: const Offset(0.8, 0.8),
              tallHome: const Offset(0.45, 0.8),
              title: '鼓勵郵筒',
              npc: GameCharacters.letty,
              npcAt: const Offset(0.86, 0.92),
              npcLine: '好友的鼓勵都會送到這裡，只用固定的句子，每封都溫暖。',
              spots: const [
                LivingSpot(
                  id: 'desk',
                  label: '收信桌',
                  rect: Rect.fromLTWH(0.3, 0.48, 0.42, 0.16),
                  tallRect: Rect.fromLTWH(0.3, 0.38, 0.52, 0.14),

                  change: LivingChange.open,
                  line: '在「收到的鼓勵」就能讀到來信。',
                ),
                LivingSpot(
                  id: 'pigeonholes',
                  label: '信格',
                  rect: Rect.fromLTWH(0.1, 0.18, 0.25, 0.3),
                  tallRect: Rect.fromLTWH(0.06, 0.1, 0.34, 0.28),
                  change: LivingChange.shake,
                  line: '每一格都是一位好友寄來的心意。',
                ),
              ],
            ),
          ] else ...[
            Text(
              readingReceived ? '今天收到 $todayReceived 次' : '今天送出 $todaySent 次',
              style: AppUI.sectionTitleOf(context),
            ),
            if (readingReceived) ...[
              const SizedBox(height: 8),
              Text('最常鼓勵你的人：$topEncourager', style: AppUI.bodyOf(context)),
              Text(
                typeStats.entries
                    .map((entry) => '${entry.key} ${entry.value}')
                    .join(' · '),
                style: AppUI.bodyOf(context),
              ),
            ],
            const SizedBox(height: AppUI.sectionGap),
            if ((readingReceived ? received : sent).isEmpty)
              Text(readingReceived ? '目前還沒有收到鼓勵。' : '你還沒有送出鼓勵。')
            else
              for (final record in readingReceived ? received : sent) ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(
                    Icons.favorite_border,
                    color: AppUI.isDark(context)
                        ? GamePalette.gold
                        : GamePalette.goldDeep,
                  ),
                  title: Text(
                    readingReceived
                        ? '${record.fromName} 對你說 ${record.type}'
                        : '你對 ${record.toFriendName} 說 ${record.type}',
                  ),
                  subtitle: Text(_formatRelativeTime(record.createdAt)),
                ),
                const Divider(height: 1),
              ],
          ],
        ],
      ),
    );
  }
}
