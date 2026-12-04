import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/screens/group_management_page.dart';
import 'package:nudge/state/app_state.dart';
import 'package:nudge/widgets/group_join_card.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Invited extends AppState {
  @override
  List<Map<String, dynamic>> get incomingGroupRequests => [
    {'id': 'r1', 'senderNickname': '小晴', 'groupName': '週三讀書會'},
  ];
}

void main() {
  testWidgets('someone without a group can answer a group invitation', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final state = _Invited();
    addTearDown(state.dispose);
    await tester.pumpWidget(
      ChangeNotifierProvider<AppState>.value(
        value: state,
        child: const MaterialApp(home: GroupManagementPage()),
      ),
    );
    await tester.pump();
    expect(find.byType(GroupJoinCard), findsOneWidget);
    expect(find.text('小晴 邀請你加入「週三讀書會」'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, '加入'), findsOneWidget);
    expect(find.text('拒絕'), findsOneWidget);
  });
}
