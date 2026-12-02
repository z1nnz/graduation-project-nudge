import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../screens/tasks_page.dart';
import '../state/app_state.dart';

Future<void> showQuestScroll(BuildContext context) {
  return Navigator.of(
    context,
  ).push<void>(MaterialPageRoute(builder: (_) => const _TodayQuests()));
}

class _TodayQuests extends StatelessWidget {
  const _TodayQuests();

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final tasks = appState.taskModels;
    final order = [
      for (var i = 0; i < tasks.length; i++)
        if (!tasks[i].isDone) i,
      for (var i = 0; i < tasks.length; i++)
        if (tasks[i].isDone) i,
    ];
    final byId = {
      for (final i in order)
        if (tasks[i].userId == appState.currentUser?.id) tasks[i].id: i,
    };
    final planned = appState.todayPlannedTaskIds
        .map((id) => byId[id])
        .whereType<int>()
        .toList();
    final plannedIndexes = planned.toSet();
    final sections = <Object>[
      if (planned.isNotEmpty) ...['今天排好的', ...planned],
      if (planned.isNotEmpty && planned.length < order.length) '其他委託',
      ...order.where((index) => !plannedIndexes.contains(index)),
    ];
    final done = tasks.where((t) => t.isDone).length;
    return Scaffold(
      appBar: AppBar(
        title: const Text('今日委託'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(
              context,
            ).push<void>(MaterialPageRoute(builder: (_) => const TasksPage())),
            child: const Text('全部委託'),
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 620),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
              children: [
                Text(
                  '$done / ${tasks.length} 件完成',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 16),
                if (tasks.isEmpty) const Text('今天還沒有委託。'),
                for (final entry in sections)
                  if (entry is String)
                    Padding(
                      padding: const EdgeInsets.only(top: 16, bottom: 4),
                      child: Text(
                        entry,
                        style: Theme.of(context).textTheme.titleSmall,
                      ),
                    )
                  else if (entry is int) ...[
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(tasks[entry].title),
                      value: tasks[entry].isDone,
                      controlAffinity: ListTileControlAffinity.leading,
                      onChanged: (done) {
                        if (done != null) appState.toggleTask(entry, done);
                      },
                    ),
                    const Divider(height: 1),
                  ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
