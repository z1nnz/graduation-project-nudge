import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/widgets/cabin_menu_sheet.dart';

void main() {
  testWidgets(
    'the cabin menu keeps labeled shortcuts and opens the chosen feature',
    (tester) async {
      final opened = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => TextButton(
              onPressed: () => showCabinMenu(context, onOpen: opened.add),
              child: const Text('open'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();

      expect(find.text('選單'), findsOneWidget);
      for (final label in [
        '角色',
        '商城',
        '委託所',
        '花園',
        '遊樂園',
        '家人',
        '團體',
        '健康',
        '日曆',
        '分析',
        '錢包',
        '提醒',
        '專注裝置',
        '時光信',
        '圖鑑',
        '設定',
        '帳號',
      ]) {
        expect(find.text(label), findsOneWidget, reason: label);
      }
      await tester.tap(find.text('健康'));
      await tester.pumpAndSettle();
      expect(opened, ['health']);
      expect(find.text('選單'), findsNothing, reason: 'closes after choosing');
    },
  );
}
