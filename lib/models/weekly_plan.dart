import '../services/task_activity_ledger.dart';

class WeeklyPlan {
  const WeeklyPlan.empty() : _weeks = const {};

  WeeklyPlan.fromUserDocument(Object? value)
    : _weeks = value is Map ? value : const {};

  final Map<dynamic, dynamic> _weeks;

  List<String> taskIdsOn(DateTime time) {
    final day = TaskActivityEvidenceFactory.activityDateKeyFor(time);
    final date = DateTime.parse('${day}T00:00:00Z');
    final monday = date.subtract(
      Duration(days: date.weekday - DateTime.monday),
    );
    final week = _weeks[monday.toIso8601String().substring(0, 10)];
    if (week is! Map) return const [];
    final slots = week['slots'];
    if (slots is! Map) return const [];
    final ids = slots[day];
    if (ids is! List) return const [];
    return ids
        .whereType<String>()
        .where((id) => id.isNotEmpty)
        .toSet()
        .take(12)
        .toList();
  }
}
