import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/main.dart';
import 'package:nudge/screens/focus_page.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _home = Scaffold(body: Text('Nudge home'));

Future<void> _launch(WidgetTester tester) async {
  SharedPreferences.setMockInitialValues({
    'onboarding_completed_setting': true,
  });
  await tester.runAsync(() async {
    await tester.pumpWidget(const NudgeApp(homeOverride: _home));
    await Future<void>.delayed(const Duration(milliseconds: 100));
  });
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
  await tester.pump(const Duration(milliseconds: 400));
}

void main() {
  testWidgets('a cold Web link opens the App desk with home underneath', (
    tester,
  ) async {
    tester.binding.platformDispatcher.defaultRouteNameTestValue =
        'nudge://open/focus';
    addTearDown(
      tester.binding.platformDispatcher.clearDefaultRouteNameTestValue,
    );
    await _launch(tester);

    final focus = find.byType(FocusPage);
    expect(focus, findsOneWidget);
    expect(tester.widget<FocusPage>(focus).autoStart, isFalse);
    Navigator.of(tester.element(focus)).pop();
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Nudge home'), findsOneWidget);
  });

  testWidgets('a running App opens the requested desk once', (tester) async {
    await _launch(tester);
    expect(find.text('Nudge home'), findsOneWidget);

    final message = const JSONMethodCodec().encodeMethodCall(
      const MethodCall('pushRouteInformation', {
        'location': 'nudge://open/focus',
      }),
    );
    await tester.binding.defaultBinaryMessenger.handlePlatformMessage(
      'flutter/navigation',
      message,
      null,
    );
    await tester.binding.defaultBinaryMessenger.handlePlatformMessage(
      'flutter/navigation',
      message,
      null,
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.byType(FocusPage, skipOffstage: false), findsOneWidget);
  });
}
