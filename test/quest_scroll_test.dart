import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/models/task_model.dart';
import 'package:nudge/models/user_model.dart';
import 'package:nudge/state/app_state.dart';
import 'package:nudge/widgets/quest_scroll.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _PlannedTasks extends AppState {
  final _now = DateTime.utc(2026, 12, 2);

  @override
  UserModel get currentUser => UserModel(
    id: 'me',
    username: 'me',
    nickname: 'Me',
    signature: '',
    createdAt: _now,
    updatedAt: _now,
  );

  @override
  List<String> get todayPlannedTaskIds => [
    'planned',
    'another-account',
    'deleted',
  ];

  @override
  List<TaskModel> get taskModels => [
    for (final (id, owner, title) in [
      ('normal', 'me', '整理房間'),
      ('planned', 'me', '讀英文'),
      ('another-account', 'someone-else', '其他任務'),
    ])
      TaskModel(
        id: id,
        userId: owner,
        title: title,
        category: '讀書',
        taskType: TaskType.fixed,
        priority: TaskPriority.medium,
        createdAt: _now,
        updatedAt: _now,
      ),
  ];
}

void main() {
  testWidgets('the quest scroll lists today\'s quests and ticks them off', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    final appState = AppState();
    await tester.runAsync(appState.loadAllLocalData);
    appState.addTask('讀英文 30 分鐘', '讀書', taskType: 'fixed');
    await tester.pumpWidget(
      ChangeNotifierProvider<AppState>.value(
        value: appState,
        child: MaterialApp(
          home: Builder(
            builder: (context) => TextButton(
              onPressed: () => showQuestScroll(context),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    expect(find.text('今日委託'), findsOneWidget);
    expect(find.text('讀英文 30 分鐘'), findsOneWidget);
    final index = appState.taskModels.indexWhere((t) => t.title == '讀英文 30 分鐘');
    expect(appState.taskModels[index].isDone, isFalse);

    await tester.tap(find.text('讀英文 30 分鐘'));
    await tester.runAsync(
      () => Future<void>.delayed(const Duration(milliseconds: 100)),
    );
    await tester.pumpAndSettle();

    expect(
      appState.taskModels.firstWhere((t) => t.title == '讀英文 30 分鐘').isDone,
      isTrue,
    );
    expect(find.text('全部委託'), findsOneWidget);
  });

  testWidgets(
    'the cabin shows Web-planned tasks first and keeps other quests available',
    (tester) async {
      SharedPreferences.setMockInitialValues({});
      final appState = _PlannedTasks();
      addTearDown(appState.dispose);
      await tester.pumpWidget(
        ChangeNotifierProvider<AppState>.value(
          value: appState,
          child: MaterialApp(
            home: Builder(
              builder: (context) => TextButton(
                onPressed: () => showQuestScroll(context),
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      expect(find.text('讀英文'), findsOneWidget);
      final planned = tester.getTopLeft(find.text('今天排好的')).dy;
      final entry = tester.getTopLeft(find.text('讀英文')).dy;
      final other = tester.getTopLeft(find.text('其他委託')).dy;
      expect(planned, lessThan(entry));
      expect(entry, lessThan(other));
      expect(find.text('整理房間'), findsOneWidget);
    },
  );
}
