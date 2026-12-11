import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/models/daily_summary.dart';
import 'package:nudge/models/user_model.dart';
import 'package:nudge/state/app_state.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('App awards a completed week once at Monday 05:00 Taipei', () async {
    final now = DateTime.now().toUtc();
    final future = DateTime.utc(now.year + 1, 1, 1);
    final monday = future.add(Duration(days: (8 - future.weekday) % 7));
    final day = monday.toIso8601String().substring(0, 10);
    SharedPreferences.setMockInitialValues({
      'dailySummaries': jsonEncode([
        DailySummary(
          date: day,
          completedTasks: 7,
          totalTasks: 10,
          focusMinutes: 0,
          sleepHours: 0,
          steps: 0,
          exerciseMinutes: 0,
          disciplineScore: 0,
        ).toJson(),
      ]),
    });
    final app = AppState();
    addTearDown(app.dispose);
    await app.loadAllLocalData();
    final cutoff = monday
        .add(const Duration(days: 7))
        .subtract(const Duration(hours: 3));
    await app.checkWeeklyPlanetSettlement(
      now: cutoff.subtract(const Duration(seconds: 1)),
    );
    expect(app.planetCount, 0);
    await app.checkWeeklyPlanetSettlement(now: cutoff);
    expect(app.planetCount, 1);
    await app.checkWeeklyPlanetSettlement(now: cutoff);
    expect(app.planetCount, 1);
  });

  test(
    'a late catch-up that lifts a settled week to 70% still earns it once',
    () async {
      final now = DateTime.now().toUtc();
      final future = DateTime.utc(now.year + 1, 1, 1);
      final monday = future.add(Duration(days: (8 - future.weekday) % 7));
      final day = monday.toIso8601String().substring(0, 10);
      DailySummary summary(int done) => DailySummary(
        date: day,
        completedTasks: done,
        totalTasks: 10,
        focusMinutes: 0,
        sleepHours: 0,
        steps: 0,
        exerciseMinutes: 0,
        disciplineScore: 0,
      );
      SharedPreferences.setMockInitialValues({
        'dailySummaries': jsonEncode([summary(5).toJson()]),
      });
      final app = AppState();
      addTearDown(app.dispose);
      await app.loadAllLocalData();
      final cutoff = monday
          .add(const Duration(days: 7))
          .subtract(const Duration(hours: 3));
      await app.checkWeeklyPlanetSettlement(now: cutoff);
      await app.checkWeeklyPlanetSettlement(
        now: cutoff.add(const Duration(days: 7)),
      );
      expect(app.planetCount, 0);
      app.debugReplaceDailySummariesForTest([summary(8)]);
      await app.checkWeeklyPlanetSettlement(
        now: cutoff.add(const Duration(days: 8)),
      );
      expect(app.planetCount, 1);
      await app.checkWeeklyPlanetSettlement(
        now: cutoff.add(const Duration(days: 9)),
      );
      expect(app.planetCount, 1);
    },
  );

  test(
    'sign out clears profile and activity before another account loads',
    () async {
      final time = DateTime.now();
      final user = UserModel(
        id: 'account-one',
        username: 'NDG-ONE',
        nickname: '舊帳號',
        signature: '舊簽名',
        createdAt: time,
        updatedAt: time,
      );
      SharedPreferences.setMockInitialValues({
        'current_user_setting': jsonEncode(user.toJson()),
        'profile_nickname_setting': user.nickname,
        'profile_signature_setting': user.signature,
        'focus_seconds_setting': 120,
      });
      final app = AppState();
      addTearDown(app.dispose);
      await app.loadAllLocalData();
      expect(app.currentUser?.id, user.id);
      await app.signOut();
      expect(app.currentUser, isNull);
      expect(app.profileNickname, isNot(user.nickname));
      expect(app.profileSignature, isNot(user.signature));
      expect(app.dailySummaries, isEmpty);
      expect(app.focusSeconds, 0);
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.containsKey('profile_signature_setting'), isFalse);
      expect(prefs.containsKey('dailySummaries'), isFalse);
    },
  );
}
