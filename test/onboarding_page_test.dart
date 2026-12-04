import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/screens/onboarding_page.dart';
import 'package:nudge/state/app_state.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<AppState> _open(WidgetTester tester, {bool notch = false}) async {
  tester.view.physicalSize = notch
      ? const Size(320, 650)
      : const Size(412, 915);
  if (notch) {
    tester.view.padding = const FakeViewPadding(top: 48, bottom: 26);
    tester.view.viewPadding = const FakeViewPadding(top: 48, bottom: 26);
  }
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  SharedPreferences.setMockInitialValues({});
  final appState = AppState();
  await tester.runAsync(appState.loadAllLocalData);
  await tester.pumpWidget(
    ChangeNotifierProvider<AppState>.value(
      value: appState,
      child: const MaterialApp(home: OnboardingPage()),
    ),
  );
  await tester.pump(const Duration(milliseconds: 300));
  return appState;
}

void main() {
  setUp(rootBundle.clear);

  testWidgets('the companion welcomes you and guides each step', (
    tester,
  ) async {
    await _open(tester);
    expect(find.text('歡迎來到夥伴小屋'), findsOneWidget);
    expect(find.byKey(const Key('onboarding-guide')), findsOneWidget);
    expect(find.text(OnboardingPage.guideLines.first), findsOneWidget);
    expect(find.byKey(const Key('onboarding-star-0-on')), findsOneWidget);
    expect(find.byKey(const Key('onboarding-star-1-off')), findsOneWidget);

    await tester.tap(find.text('下一步'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text(OnboardingPage.guideLines[1]), findsOneWidget);
    expect(find.byKey(const Key('onboarding-star-1-on')), findsOneWidget);
  });

  testWidgets('choices and next stay usable on a small display with a cutout', (
    tester,
  ) async {
    final state = await _open(tester, notch: true);
    expect(
      tester.getTopLeft(find.text('歡迎來到夥伴小屋')).dy,
      greaterThanOrEqualTo(48),
    );
    final choice = find.widgetWithText(ListTile, '孩子');
    await tester.ensureVisible(choice);
    await tester.tap(choice);
    await tester.pump();
    expect(tester.widget<ListTile>(choice).selected, isTrue);
    expect(tester.getBottomRight(find.text('下一步')).dy, lessThan(624));
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    state.dispose();
  });

  test('one guide line per step', () {
    expect(OnboardingPage.guideLines.length, 6);
  });
}
