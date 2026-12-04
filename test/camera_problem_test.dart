import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/screens/add_friend_page.dart';

void main() {
  testWidgets('a denied camera explains itself and can be tried again', (
    tester,
  ) async {
    var retries = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: CameraProblem(denied: true, onRetry: () => retries++),
        ),
      ),
    );
    expect(find.text('還不能使用相機'), findsOneWidget);
    expect(find.textContaining('設定'), findsWidgets);
    await tester.tap(find.text('重試'));
    expect(retries, 1);
    expect(find.text('改用 ID 加好友'), findsOneWidget);
  });
}
