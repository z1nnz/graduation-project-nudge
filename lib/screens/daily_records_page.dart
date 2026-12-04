import '../theme/game_ui.dart';
import '../widgets/game_facility_scene.dart';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/daily_summary.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import 'calendar_day_detail_page.dart';

class DailyRecordsPage extends StatelessWidget {
  const DailyRecordsPage({super.key});

  List<DailySummary> _sortedSummaries(List<DailySummary> summaries) {
    final sorted = List<DailySummary>.from(summaries)
      ..sort((a, b) => b.date.compareTo(a.date));
    return sorted;
  }

  List<DailySummary> _thisMonthSummaries(List<DailySummary> summaries) {
    final now = DateTime.now().toUtc().add(const Duration(hours: 3));
    return summaries.where((item) {
      final date = DateTime.tryParse(item.date);
      if (date == null) return false;
      return date.year == now.year && date.month == now.month;
    }).toList();
  }

  int _averageScore(List<DailySummary> summaries) {
    if (summaries.isEmpty) return 0;
    final total = summaries.fold<int>(
      0,
      (sum, item) => sum + item.disciplineScore,
    );
    return (total / summaries.length).round();
  }

  int _totalCoins(List<DailySummary> summaries) {
    return summaries.fold<int>(0, (sum, item) => sum + item.coinsEarned);
  }

  DailySummary? _bestDay(List<DailySummary> summaries) {
    if (summaries.isEmpty) return null;
    final sorted = List<DailySummary>.from(summaries)
      ..sort((a, b) => b.disciplineScore.compareTo(a.disciplineScore));
    return sorted.first;
  }

  String _shortDate(String date) {
    final parts = date.split('-');
    if (parts.length != 3) return date;
    return '${parts[1]}/${parts[2]}';
  }

  void _openRecord(BuildContext context, DailySummary summary) {
    final date = DateTime.tryParse(summary.date);
    if (date == null) return;
    Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => CalendarDayDetailPage(
          date: date,
          summary: summary,
          dueTasks: const [],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final summaries = _sortedSummaries(
      context.watch<AppState>().dailySummaries,
    );
    final accentColor = GamePalette.goldDeep;
    final primaryText = GamePalette.of(context).ink;
    final secondaryText = GamePalette.of(context).inkMuted;

    final monthSummaries = _thisMonthSummaries(summaries);
    final averageScore = _averageScore(monthSummaries);
    final totalCoins = _totalCoins(monthSummaries);
    final bestDay = _bestDay(monthSummaries);

    return Scaffold(
      appBar: AppBar(title: const Text('每日紀錄')),
      body: GameFacilityScene(
        title: '每日紀錄藏書',
        objectLabel: '翻開每日紀錄',
        background: 'assets/scenes/library/library_room.webp',
        child: ListView(
          padding: const EdgeInsets.all(AppUI.pagePadding),
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: GameRecordStyle.hero(accentColor),
              child: Row(
                children: [
                  Container(
                    width: 62,
                    height: 62,
                    decoration: BoxDecoration(
                      color: GamePalette.inkLight.withValues(alpha: 0.20),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.calendar_today_outlined,
                      color: GamePalette.inkLight,
                      size: 30,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          '每日紀錄總覽',
                          style: TextStyle(
                            color: GamePalette.inkLight,
                            fontSize: 14,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '已累積 ${summaries.length} 天紀錄',
                          style: const TextStyle(
                            fontFamily: 'Cubic11',
                            color: GamePalette.inkLight,
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppUI.sectionGap),
            Row(
              children: [
                Expanded(
                  child: _SummaryMiniCard(
                    icon: Icons.insights_outlined,
                    title: '本月平均',
                    value: '$averageScore 分',
                    color: GamePalette.violet,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _SummaryMiniCard(
                    icon: Icons.monetization_on_outlined,
                    title: '本月自律幣',
                    value: '+$totalCoins 枚',
                    color: GamePalette.goldDeep,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            _SummaryMiniCard(
              icon: Icons.emoji_events_outlined,
              title: '本月最佳日',
              value: bestDay == null ? '--' : _shortDate(bestDay.date),
              color: GamePalette.green,
            ),
            const SizedBox(height: AppUI.sectionGap),
            Text(
              '紀錄列表',
              style: TextStyle(
                fontFamily: 'Cubic11',
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: primaryText,
              ),
            ),
            const SizedBox(height: AppUI.cardGap),
            if (summaries.isEmpty)
              GameArtifact(
                shape: AppUI.cardShape(),
                child: Padding(
                  padding: const EdgeInsets.all(AppUI.innerPadding),
                  child: Text(
                    '目前還沒有每日紀錄。',
                    style: TextStyle(
                      fontSize: 14,
                      color: secondaryText,
                      height: 1.5,
                    ),
                  ),
                ),
              )
            else
              ...summaries.map(
                (summary) => Padding(
                  padding: const EdgeInsets.only(bottom: AppUI.cardGap),
                  child: _DailyRecordTile(
                    summary: summary,
                    onTap: () => _openRecord(context, summary),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _SummaryMiniCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String value;
  final Color color;

  const _SummaryMiniCard({
    required this.icon,
    required this.title,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final primaryText = GamePalette.of(context).ink;
    final secondaryText = GamePalette.of(context).inkMuted;

    return GameArtifact(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: GameRecordStyle.inset(context, color),
              child: Icon(icon, color: color),
            ),
            const SizedBox(height: 10),
            Text(title, style: TextStyle(fontSize: 14, color: secondaryText)),
            const SizedBox(height: 4),
            Text(
              value,
              style: TextStyle(
                fontFamily: 'Cubic11',
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: primaryText,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DailyRecordTile extends StatelessWidget {
  final DailySummary summary;
  final VoidCallback onTap;

  const _DailyRecordTile({required this.summary, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final accentColor = GamePalette.goldDeep;
    final primaryText = GamePalette.of(context).ink;
    final secondaryText = GamePalette.of(context).inkMuted;

    return GameArtifact(
      shape: AppUI.cardShape(),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppUI.radiusCard),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(AppUI.innerPadding),
          child: Row(
            children: [
              Container(
                width: 52,
                height: 52,
                decoration: GameRecordStyle.inset(context, accentColor),
                child: Icon(Icons.calendar_today_outlined, color: accentColor),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      summary.date,
                      style: TextStyle(
                        fontFamily: 'Cubic11',
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: primaryText,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '幣 +${summary.coinsEarned} ・ 自動 ${summary.autoTrackedCompleted}/${summary.autoTrackedTotal} ・ ${summary.sourceSummary}',
                      style: TextStyle(fontSize: 14, color: secondaryText),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Text(
                '${summary.disciplineScore} 分',
                style: TextStyle(
                  fontFamily: 'Cubic11',
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: primaryText,
                ),
              ),
              const SizedBox(width: 8),
              Icon(Icons.chevron_right, color: secondaryText),
            ],
          ),
        ),
      ),
    );
  }
}
