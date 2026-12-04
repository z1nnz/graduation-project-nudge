import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/models/weekly_plan.dart';

void main() {
  test('uses the Taipei task day at the Monday 05:00 boundary', () {
    final plan = WeeklyPlan.fromUserDocument({
      '2026-11-16': {
        'slots': {
          '2026-11-22': ['sun'],
        },
      },
      '2026-11-23': {
        'slots': {
          '2026-11-23': ['mon', 'mon', 4, ''],
        },
      },
    });
    expect(plan.taskIdsOn(DateTime.utc(2026, 11, 22, 20, 59)), ['sun']);
    expect(plan.taskIdsOn(DateTime.utc(2026, 11, 22, 21)), ['mon']);
    expect(plan.taskIdsOn(DateTime.utc(2026, 11, 23, 21)), isEmpty);
  });

  test('ignores missing and malformed plans from older accounts', () {
    final now = DateTime.utc(2026, 11, 23);
    expect(WeeklyPlan.fromUserDocument(null).taskIdsOn(now), isEmpty);
    expect(
      WeeklyPlan.fromUserDocument({'2026-11-23': []}).taskIdsOn(now),
      isEmpty,
    );
  });
}
