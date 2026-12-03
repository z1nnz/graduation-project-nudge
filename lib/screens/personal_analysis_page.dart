import 'package:flutter/material.dart';

import '../widgets/page_links.dart';
import 'discipline_identity_page.dart';
import 'statistics_page.dart';
import 'today_advice_page.dart';
import 'weekly_report_page.dart';

class PersonalAnalysisPage extends StatelessWidget {
  const PersonalAnalysisPage({super.key, this.initialTabIndex});

  final int? initialTabIndex;

  static const _pages = [
    PageLink('今日建議', Icons.lightbulb_outline, TodayAdvicePage()),
    PageLink('自律人格', Icons.person_outline, _IdentityRoute()),
    PageLink('數據統計', Icons.bar_chart_rounded, StatisticsPage()),
    PageLink('每週報告', Icons.calendar_today_outlined, WeeklyReportPage()),
  ];

  @override
  Widget build(BuildContext context) {
    final index = initialTabIndex;
    if (index != null) return _pages[index].page;

    return Scaffold(
      appBar: AppBar(title: const Text('個人進階分析')),
      body: const PageLinks(links: _pages),
    );
  }
}

class _IdentityRoute extends StatelessWidget {
  const _IdentityRoute();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('自律人格')),
      body: const DisciplineIdentityPage(),
    );
  }
}
