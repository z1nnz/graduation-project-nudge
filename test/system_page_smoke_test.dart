import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/main.dart';
import 'package:nudge/models/social_friend_profile.dart';
import 'package:nudge/screens/garden_park_pages.dart';
import 'package:nudge/screens/add_friend_page.dart';
import 'package:nudge/screens/avatar_codex_page.dart';
import 'package:nudge/screens/avatar_editor_page.dart';
import 'package:nudge/screens/avatar_evolution_page.dart';
import 'package:nudge/screens/avatar_experience_page.dart';
import 'package:nudge/screens/avatar_icon_picker_page.dart';
import 'package:nudge/screens/avatar_shop_page.dart';
import 'package:nudge/screens/avatar_wardrobe_page.dart';
import 'package:nudge/screens/character_page.dart';
import 'package:nudge/screens/device_bench_page.dart';
import 'package:nudge/screens/discipline_identity_page.dart';
import 'package:nudge/screens/encouragement_page.dart';
import 'package:nudge/screens/friends_page.dart';
import 'package:nudge/screens/group_management_page.dart';
import 'package:nudge/screens/group_manager_page.dart';
import 'package:nudge/screens/guardian_center_page.dart';
import 'package:nudge/screens/guardian_parent_page.dart';
import 'package:nudge/screens/home_page.dart';
import 'package:nudge/screens/leaderboard_page.dart';
import 'package:nudge/screens/personal_analysis_page.dart';
import 'package:nudge/screens/settings_page.dart';
import 'package:nudge/screens/social_page.dart';
import 'package:nudge/screens/store_scene_page.dart';
import 'package:nudge/screens/study_room_list_page.dart';
import 'package:nudge/screens/study_room_live_page.dart';
import 'package:nudge/screens/tasks_page.dart';
import 'package:nudge/screens/vault_page.dart';
import 'package:nudge/screens/workshop_page.dart';
import 'package:nudge/widgets/world_life.dart';
import 'package:qr_flutter/qr_flutter.dart';

import 'support/studio_test_fixture.dart';

class _InGroup extends StudioTestState {
  @override
  bool get hasActiveGroupMembership => true;
}

void main() {
  final pages = <String, Widget>{
    'add_friend_page': const AddFriendPage(),
    'avatar_codex_page': const AvatarCodexPage(),
    'avatar_editor_page': const AvatarEditorPage(),
    'avatar_evolution_page': const AvatarEvolutionPage(),
    'avatar_experience_page': const AvatarExperiencePage(),
    'avatar_icon_picker_page': const AvatarIconPickerPage(),
    'avatar_shop_page': const AvatarShopPage(),
    'avatar_wardrobe_page': const AvatarWardrobePage(),
    'character_page': const CharacterPage(),
    'device_bench_page': const DeviceBenchPage(),
    'discipline_identity_page': const DisciplineIdentityPage(),
    'encouragement_page': const EncouragementPage(),
    'friends_page': const FriendsPage(),
    'group_management_page': const GroupManagementPage(),
    'group_manager_page': const GroupManagerPage(),
    'guardian_center_page': const GuardianCenterPage(),
    'guardian_parent_page': const GuardianParentPage(),
    'home_page': HomePage(onNavigate: (_) {}, onOpenStatistics: () {}),
    'social_page': const SocialPage(),
    'store_scene_page': const StoreScenePage(),
    'study_room_list_page': const StudyRoomListPage(),
    'unavailable_study_room_live_page': const StudyRoomLivePage(
      roomId: 'unavailable',
    ),
    'tasks_page': const TasksPage(),
    'vault_page': const VaultPage(),
    'workshop_page': const WorkshopPage(),
  };
  for (final width in [360.0, 1024.0]) {
    for (final entry in pages.entries) {
      testWidgets('${entry.key} opens at ${width.toInt()} px', (tester) async {
        tester.view.physicalSize = Size(width, 780);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        final key = GlobalKey();
        final state = StudioTestState();
        await tester.pumpWidget(shell(state, entry.value, key, false));
        await tester.pump(const Duration(milliseconds: 500));
        expect(find.byType(Scaffold), findsWidgets);
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
        state.dispose();
      });
    }
  }

  testWidgets('family and group sections open and return on their own routes', (
    tester,
  ) async {
    final state = _InGroup();
    for (final (root, label) in [
      (const GuardianCenterPage(), '家庭連結與分享'),
      (const GroupManagementPage(), '團體挑戰'),
    ]) {
      await tester.pumpWidget(shell(state, root, GlobalKey(), false));
      final shortcut = find.widgetWithText(ListTile, label);
      await tester.ensureVisible(shortcut);
      await tester.tap(shortcut);
      await tester.pumpAndSettle();
      expect(find.widgetWithText(AppBar, label), findsOneWidget);
      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(shortcut, findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    }
    state.dispose();
  });

  testWidgets('the leaderboard shows only focus time people really share', (
    tester,
  ) async {
    final state = StudioTestState();
    await tester.pumpWidget(
      shell(state, const LeaderboardPage(), GlobalKey(), false),
    );
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.widgetWithText(AppBar, '今日專注榜'), findsOneWidget);
    for (final guess in ['本週專注', '任務完成', '自律分數']) {
      expect(find.text(guess), findsNothing, reason: guess);
    }
    await tester.pumpWidget(const SizedBox.shrink());
    state.dispose();
  });

  testWidgets('feature links open independent routes and return to the list', (
    tester,
  ) async {
    final state = StudioTestState();
    for (final (root, label) in [
      (const StudyRoomListPage(), '我的房間'),
      (const PersonalAnalysisPage(), '每週報告'),
      (const SettingsPage(), '外觀模式'),
    ]) {
      await tester.pumpWidget(shell(state, root, GlobalKey(), false));
      final shortcut = find.widgetWithText(ListTile, label);
      await tester.ensureVisible(shortcut);
      await tester.tap(shortcut);
      await tester.pumpAndSettle();
      expect(find.widgetWithText(AppBar, label), findsOneWidget);
      expect(shortcut, findsNothing);
      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(shortcut, findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    }
    state.dispose();
  });

  testWidgets('the post office opens the sent mail page from the scene', (
    tester,
  ) async {
    final state = StudioTestState();
    await tester.pumpWidget(
      shell(state, const EncouragementPage(), GlobalKey(), false),
    );
    final sendBox = find.byKey(const ValueKey('living-spot-sent-mail'));
    await tester.tap(sendBox);
    await tester.pumpAndSettle();
    expect(find.widgetWithText(AppBar, '送出的鼓勵'), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(sendBox, findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    state.dispose();
  });

  testWidgets('main navigation stays available within the social routes', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final state = StudioTestState();
    await tester.pumpWidget(
      shell(state, const MainShell(), GlobalKey(), false),
    );
    await tester.tap(find.widgetWithText(NavigationDestination, '社交'));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(AppBar, '社交廣場'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('living-spot-bench')));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(AppBar, '好友列表'), findsOneWidget);
    expect(find.byType(NavigationBar), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.widgetWithText(AppBar, '社交廣場'), findsOneWidget);
    await tester.tap(find.widgetWithText(NavigationDestination, '商城'));
    await tester.pumpAndSettle();
    expect(find.byType(StoreScenePage), findsOneWidget);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    state.dispose();
  });

  testWidgets(
    'each garden bed shows its current plant and opens weekly history',
    (tester) async {
      tester.view.physicalSize = const Size(320, 650);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final state = _GardenTestState();
      await tester.pumpWidget(
        shell(state, const GardenScenePage(), GlobalKey(), false),
      );
      await tester.pumpAndSettle();
      final companion = find.byKey(const ValueKey('scene-walker-companion'));
      expect(
        tester.widget<CompanionActor>(companion).size,
        inInclusiveRange(90, 100),
      );
      expect(
        tester
            .getRect(companion)
            .overlaps(tester.getRect(find.byKey(const ValueKey('scene-npc')))),
        isFalse,
      );
      for (final id in ['flower', 'tree', 'moonflower', 'meadow']) {
        final bed = find.byKey(ValueKey('garden-$id'));
        expect(bed, findsOneWidget);
        final plant = find.descendant(
          of: bed,
          matching: find.byKey(const Key('garden-growing')),
        );
        if (plant.evaluate().isNotEmpty) {
          final sprite = tester.getRect(plant);
          final soil = tester.getCenter(bed);
          expect(sprite.center.dx, closeTo(soil.dx, 1));
          expect(sprite.top + sprite.height * .84, closeTo(soil.dy, 1));
        }
      }
      await tester.tap(find.byKey(const ValueKey('garden-flower')));
      await tester.pumpAndSettle();
      expect(find.text('先前的成長'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
      state.dispose();
    },
  );

  testWidgets('a daily task opens a full form and returns after save', (
    tester,
  ) async {
    final state = StudioTestState();
    await tester.pumpWidget(
      shell(state, const TasksPage(), GlobalKey(), false),
    );
    await tester.tap(find.text('新增任務'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('每日固定活動'));
    await tester.pumpAndSettle();
    expect(find.byType(AlertDialog), findsNothing);
    await tester.enterText(find.byType(TextField).first, '閱讀十分鐘');
    await tester.tap(find.text('下一步'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('下一步'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('新增'));
    await tester.pumpAndSettle();
    expect(state.tasks.any((task) => task['title'] == '閱讀十分鐘'), isTrue);
    await tester.pumpWidget(const SizedBox.shrink());
    state.dispose();
  });

  testWidgets('add friend ignores a search result after leaving the page', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final state = _FriendTestState();
    await tester.pumpWidget(
      shell(state, const AddFriendPage(), GlobalKey(), false),
    );
    await tester.enterText(find.byType(TextField), 'NDG-TEST');
    await tester.tap(find.text('搜尋 ID'));
    await tester.pump();
    expect(find.text('搜尋中...'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    state.search.complete(null);
    await tester.pump();
    expect(tester.takeException(), isNull);
    state.dispose();
  });

  testWidgets('add friend opens a larger QR for the current ID', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final state = _FriendTestState();
    await tester.pumpWidget(
      shell(state, const AddFriendPage(), GlobalKey(), false),
    );
    await tester.scrollUntilVisible(
      find.text('出示 QR'),
      240,
      scrollable: find.byType(Scrollable).first,
    );
    final showQr = find.text('出示 QR');
    await tester.ensureVisible(showQr);
    await tester.pumpAndSettle();
    await tester.tap(showQr);
    await tester.pumpAndSettle();
    expect(find.text('我的好友 QR 碼'), findsOneWidget);
    final code = find.descendant(
      of: find.byType(AlertDialog),
      matching: find.byType(QrImageView),
    );
    expect(code, findsOneWidget);
    expect(find.text('NDG-TEST01', skipOffstage: false), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
    state.dispose();
  });
}

class _FriendTestState extends StudioTestState {
  final search = Completer<SocialFriendProfile?>();

  @override
  String get myNudgeId => 'NDG-TEST01';

  @override
  Future<SocialFriendProfile?> searchFriendByNudgeId(String rawId) =>
      search.future;
}

class _GardenTestState extends StudioTestState {
  @override
  int get avatarLevel => 10;
}
