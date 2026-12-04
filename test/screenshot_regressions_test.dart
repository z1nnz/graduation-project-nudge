import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/screens/calendar_page.dart';
import 'package:nudge/screens/daily_records_page.dart';
import 'package:nudge/screens/onboarding_page.dart';
import 'package:nudge/screens/statistics_page.dart';
import 'package:nudge/screens/study_room_list_page.dart';
import 'package:nudge/state/app_state.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  Future<void> open(
    WidgetTester tester,
    AppState state,
    Widget home, {
    Brightness brightness = Brightness.light,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: state,
        child: MaterialApp(
          theme: ThemeData(brightness: brightness),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(disableAnimations: true),
            child: child!,
          ),
          home: home,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets(
    'the initial room type fills a name and lets the user replace it',
    (tester) async {
      final state = AppState();
      addTearDown(state.dispose);
      await open(tester, state, const StudyRoomListPage());
      await tester.tap(find.text('蓋一間自律房'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('下一步 1/5'));
      await tester.pumpAndSettle();
      final name = find.byWidgetPredicate(
        (widget) =>
            widget is TextField && widget.decoration?.labelText == '房間名稱',
      );
      expect(tester.widget<TextField>(name).controller!.text, '今晚一起讀書房');
      await tester.enterText(name, '自訂房名');
      await tester.pumpAndSettle();
      FocusScope.of(tester.element(name)).unfocus();
      await tester.tap(find.text('下一步 2/5'));
      await tester.pumpAndSettle();
      expect(find.text('建立自律房 3/5'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(name).controller!.text, '自訂房名');
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  for (final brightness in Brightness.values) {
    testWidgets(
      'health consent contrast and checkbox in ${brightness.name} mode',
      (tester) async {
        final state = AppState();
        addTearDown(state.dispose);
        await open(
          tester,
          state,
          const OnboardingPage(),
          brightness: brightness,
        );
        for (var step = 0; step < 5; step++) {
          await tester.tap(find.text('下一步'));
          await tester.pumpAndSettle();
        }
        final text = find.textContaining('Nudge 會使用任務、專注');
        await tester.ensureVisible(text);
        final card = find
            .ancestor(
              of: text,
              matching: find.byWidgetPredicate(
                (widget) =>
                    widget is Container &&
                    widget.decoration is BoxDecoration &&
                    (widget.decoration as BoxDecoration).color != null,
              ),
            )
            .first;
        final background =
            (tester.widget<Container>(card).decoration as BoxDecoration).color!;
        final ink = tester.widget<Text>(text).style!.color!;
        final l1 = background.computeLuminance();
        final l2 = ink.computeLuminance();
        expect(
          (math.max(l1, l2) + .05) / (math.min(l1, l2) + .05),
          greaterThan(4.5),
        );
        final consent = find.byType(CheckboxListTile);
        expect(tester.widget<CheckboxListTile>(consent).value, isFalse);
        await tester.ensureVisible(consent);
        await tester.tap(consent);
        await tester.pumpAndSettle();
        expect(tester.widget<CheckboxListTile>(consent).value, isTrue);
        await tester.pumpWidget(const SizedBox.shrink());
      },
    );
  }

  testWidgets(
    'the same Demo record keeps its score in records, calendar and score explanation',
    (tester) async {
      final state = AppState();
      addTearDown(state.dispose);
      await tester.runAsync(state.generateMockDailySummaries);
      final summary = state.dailySummaries.last;
      final score = '${summary.disciplineScore} 分';

      await open(tester, state, const DailyRecordsPage());
      await tester.tap(find.text('翻開每日紀錄'));
      await tester.pumpAndSettle();
      final rowDate = find.text(summary.date);
      await tester.scrollUntilVisible(rowDate, 160);
      await tester.tap(rowDate);
      await tester.pumpAndSettle();
      expect(
        find.descendant(
          of: find.byType(BottomSheet),
          matching: find.text(score),
        ),
        findsWidgets,
      );
      expect(
        find.descendant(
          of: find.byType(BottomSheet),
          matching: find.text(
            '${summary.completedTasks}/${summary.totalTasks}',
          ),
        ),
        findsWidgets,
      );
      await tester.pumpWidget(const SizedBox.shrink());

      await open(tester, state, const CalendarPage());
      await tester.tap(find.text('翻開月份手札'));
      await tester.pumpAndSettle();
      final day = find.byKey(ValueKey('journal-day-${summary.date}'));
      await tester.scrollUntilVisible(
        day,
        120,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(day);
      await tester.pumpAndSettle();
      expect(find.text('當日自律分數：$score'), findsOneWidget);
      expect(
        find.text('${summary.completedTasks}/${summary.totalTasks}'),
        findsWidgets,
      );
      await tester.pumpWidget(const SizedBox.shrink());

      await open(tester, state, const StatisticsPage());
      await tester.tap(find.text('翻開統計書'));
      await tester.pumpAndSettle();
      final reasons = find.text('為什麼分數低');
      await tester.scrollUntilVisible(
        reasons,
        120,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(reasons);
      await tester.pumpAndSettle();
      expect(find.text('${summary.date} 分數拆解'), findsOneWidget);
      expect(find.textContaining('自律分數 $score'), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
