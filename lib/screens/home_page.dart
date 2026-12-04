import 'dressing_room_page.dart';
import 'pet_house_page.dart';
import '../models/cabin_parcels.dart';
import 'game_rooms.dart';
import 'garden_park_pages.dart';
import 'store_scene_page.dart';
import 'collection_book_page.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../state/app_state.dart';
import '../widgets/app_drawer.dart';
import '../models/daily_next_action.dart';
import '../models/cabin_presentation.dart';
import '../widgets/immersive_cabin.dart';
import '../widgets/cabin_route.dart';
import '../widgets/quest_scroll.dart';
import '../widgets/cabin_menu_sheet.dart';
import 'health_page.dart';
import 'calendar_page.dart';
import 'reminder_center_page.dart';
import 'account_page.dart';
import '../models/cabin_layout.dart';
import '../models/cabin_tour_memory.dart';
import '../models/adventure_log.dart';
import 'adventure_log_page.dart';
import 'focus_page.dart';
import 'social_page.dart';
import 'study_room_list_page.dart';
import '../widgets/group_join_card.dart';
import '../widgets/home_decor_sheet.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';
import 'coin_wallet_page.dart';
import 'badges_page.dart';
import 'tasks_page.dart';
import 'guardian_center_page.dart';
import 'group_management_page.dart';
import 'personal_analysis_page.dart';
import 'future_letter_page.dart';

class HomePage extends StatelessWidget {
  final void Function(int) onNavigate;
  final VoidCallback onOpenStatistics;
  final bool showMainSectionShortcuts;

  const HomePage({
    super.key,
    required this.onNavigate,
    required this.onOpenStatistics,
    this.showMainSectionShortcuts = true,
  });

  static double _levelProgress(AppState appState) {
    final level = appState.avatarLevel;
    final start = AppState.avatarExperienceRequiredForLevel(level);
    final end = appState.avatarNextLevelExperience;
    if (end <= start) return 1;
    return ((appState.avatarExperience - start) / (end - start)).clamp(0, 1);
  }

  /// Cabin layout and whether the first-visit tour was already seen,
  /// loaded once so rebuilds do not restart the loading.
  static Future<(CabinLayout, bool)>? _cabinData;
  static final _immersiveScaffold = GlobalKey<ScaffoldState>();

  Widget _immersive(BuildContext context, AppState appState) {
    final capabilities = appState.experienceCapabilities;
    void push(Widget page) =>
        Navigator.push(context, CabinRoute<void>(builder: (_) => page));
    final streak = appState.badgeRecords
        .where(
          (b) => b.badgeKey == 'focus_streak' || b.badgeKey == 'task_streak',
        )
        .fold<int>(0, (best, b) => b.progress > best ? b.progress : best);
    _cabinData ??= Future.wait<Object>([
      CabinLayout.load(DefaultAssetBundle.of(context)),
      CabinTourMemory.seen(),
    ]).then((v) => (v[0] as CabinLayout, v[1] as bool));
    return Scaffold(
      key: _immersiveScaffold,
      drawer: AppDrawer(onOpenTasks: () => push(const CommissionHallPage())),
      body: FutureBuilder<(CabinLayout, bool)>(
        future: _cabinData,
        builder: (context, snapshot) {
          final (layout, tourSeen) =
              snapshot.data ?? (null as CabinLayout?, true);
          if (layout == null) return const ColoredBox(color: Color(0xFF3B2418));
          return ImmersiveHome(
            layout: layout,
            showMainSectionShortcuts: showMainSectionShortcuts,
            presentation: CabinPresentation.resolve(
              summaries: appState.dailySummaries,
              badges: appState.badgeRecords,
              decor: appState.homeDecor,
              action: DailyNextAction.resolve(appState.tasks),
              openTaskCount:
                  appState.todayActionableTaskTotal -
                  appState.todayActionableTaskCompleted,
              hasDevice: appState.companionDeviceLink.hasDevice,
              deviceFocusing: appState.companionDeviceLink.deviceFocusing,
            ),
            profile: appState.avatarProfile,
            level: appState.avatarLevel,
            levelProgress: _levelProgress(appState),
            coins: appState.disciplineCoins,
            streak: streak,
            confirmedActivityLabel: appState.confirmedActivityFeedback?.label,
            onOpenQuests: () => showQuestScroll(context),
            onOpenDesk: () => push(const FocusPage(immersive: true)),
            onOpenRecords: () => push(
              AdventureLogPage(
                log: AdventureLog.fromSummaries(
                  appState.dailySummaries,
                  todayKey: appState.todayKey,
                ),
                profile: appState.avatarProfile,
                onOpenStatistics: onOpenStatistics,
              ),
            ),
            onOpenBadges: () => push(const BadgesPage()),
            onOpenCompanions: () => push(
              capabilities.isGuardian || capabilities.isChild
                  ? const GuardianCenterPage()
                  : capabilities.isGroupExperience
                  ? const GroupManagementPage()
                  : const SocialPage(),
            ),
            onOpenRooms: () => push(const StudyRoomListPage()),
            onOpenCharacter: () => push(const DressingRoomPage()),
            onOpenDecor: () => showHomeDecorSheet(context),
            onOpenShop: () => push(const StoreScenePage()),
            socialUnread: appState.unreadUserNotificationCount,
            parcelCount: CabinParcels.from(appState.userNotifications).length,
            onOpenParcel: () => _openParcel(context, appState),
            onOpenDevice: () => push(const DeviceBenchPage()),
            showTour: !tourSeen,
            accountKey: appState.currentUser?.id,
            onTourDone: () {
              _cabinData = Future.value((layout, true));
              CabinTourMemory.markSeen();
            },
            onOpenMenu: () => showCabinMenu(
              context,
              onOpen: (id) => push(switch (id) {
                'character' => const DressingRoomPage(),
                'shop' => const StoreScenePage(),
                'commission' => const CommissionHallPage(),
                'garden' => const GardenScenePage(),
                'planets' => const _PlanetPage(),
                'device' => const DeviceBenchPage(),
                'pets' => const PetHousePage(),
                'park' => const ParkScenePage(),
                'health' => const HealthPage(),
                'calendar' => const CalendarPage(),
                'stats' => const PersonalAnalysisPage(),
                'wallet' => CoinWalletPage(
                  onOpenTasks: () => push(const TasksPage()),
                ),
                'reminders' => const ReminderCenterPage(),
                'family' => const GuardianCenterPage(),
                'group' => const GroupManagementPage(),
                'letter' => const FutureLetterPage(),
                'collection' => const CollectionBookPage(),
                'settings' => const WorkshopPage(),
                _ => const AccountPage(),
              }),
            ),
          );
        },
      ),
    );
  }

  /// Open the newest parcel at the door: show the letter, then mark it read.
  Future<void> _openParcel(BuildContext context, AppState appState) async {
    final parcels = CabinParcels.from(appState.userNotifications);
    if (parcels.isEmpty) return;
    final parcel = parcels.first;
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('📦 ${CabinParcels.labelFor(parcel.kind)}'),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                parcel.title,
                style: const TextStyle(fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 8),
              Text(parcel.body),
            ],
          ),
        ),
        actions: [
          ElevatedButton(
            onPressed: () => Navigator.pop(context),
            child: Text(
              parcels.length > 1 ? '收下，還有 ${parcels.length - 1} 份' : '收下',
            ),
          ),
        ],
      ),
    );
    try {
      await appState.markUserNotificationRead(parcel.id);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final accentColor = appState.currentIconColor;
    final capabilities = appState.experienceCapabilities;

    void openTasksPage() {
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const TasksPage()),
      );
    }

    // Everyone who is not waiting on a family or group binding lives in the
    // cabin; bindings keep their gate so the redesign cannot bypass them.
    final Widget gateCard;
    if (capabilities.requiresFamilyBinding) {
      gateCard = _BindingGatedCard(
        appState: appState,
        accentColor: accentColor,
        role: capabilities.isGuardian ? 'guardian' : 'child',
      );
    } else if (capabilities.requiresGroupBinding) {
      gateCard = GroupJoinCard(appState: appState, accentColor: accentColor);
    } else {
      return _immersive(context, appState);
    }

    return Scaffold(
      backgroundColor: AppUI.scaffoldBackgroundOf(context),
      drawer: AppDrawer(onOpenTasks: openTasksPage),
      appBar: AppBar(
        title: Text(capabilities.homeTitle),
        actions: [
          Center(
            child: _PlanetPill(
              planetCount: appState.planetCount,
              accentColor: const Color(0xFFA855F7),
              onTap: () {
                Navigator.of(context).push<void>(
                  MaterialPageRoute(builder: (_) => const _PlanetPage()),
                );
              },
            ),
          ),
          const SizedBox(width: 8),
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Center(
              child: _CoinPill(
                coins: appState.disciplineCoins,
                accentColor: const Color(0xFFF59E0B),
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) =>
                          CoinWalletPage(onOpenTasks: openTasksPage),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppUI.pagePadding,
          8,
          AppUI.pagePadding,
          24,
        ),
        children: [const SizedBox(height: 16), gateCard],
      ),
    );
  }
}

class _PlanetPage extends StatelessWidget {
  const _PlanetPage();

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    return Scaffold(
      appBar: AppBar(title: const Text('自律星球')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Text(
            '已解鎖 ${app.planetCount} 顆星球',
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 8),
          const Text('每週一早上 5 點結算。上週任務完成率達 70% 就能解鎖星球。'),
          const SizedBox(height: 16),
          for (final planet in app.unlockedPlanets)
            ListTile(
              leading: Icon(Icons.public, color: GamePalette.accentOf(context)),
              title: Text(planet),
            ),
        ],
      ),
    );
  }
}

class _PlanetPill extends StatelessWidget {
  final int planetCount;
  final Color accentColor;
  final VoidCallback onTap;

  const _PlanetPill({
    required this.planetCount,
    required this.accentColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Ink(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            color: accentColor.withValues(
              alpha: AppUI.isDark(context) ? 0.18 : 0.12,
            ),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: accentColor.withValues(alpha: 0.28)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.language, color: accentColor, size: 17),
              const SizedBox(width: 5),
              Text(
                '$planetCount',
                style: TextStyle(
                  color: AppUI.textPrimaryOf(context),
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CoinPill extends StatelessWidget {
  final int coins;
  final Color accentColor;
  final VoidCallback onTap;

  const _CoinPill({
    required this.coins,
    required this.accentColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Ink(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            color: accentColor.withValues(
              alpha: AppUI.isDark(context) ? 0.18 : 0.12,
            ),
            borderRadius: BorderRadius.circular(999),
            border: Border.all(color: accentColor.withValues(alpha: 0.28)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.monetization_on_outlined,
                color: accentColor,
                size: 17,
              ),
              const SizedBox(width: 5),
              Text(
                '$coins',
                style: TextStyle(
                  color: AppUI.textPrimaryOf(context),
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── 角色模式與親屬/團體連結限制卡 ──────────────────────────────────────────

class _BindingGatedCard extends StatefulWidget {
  final AppState appState;
  final Color accentColor;
  final String role; // 'guardian' or 'personal'

  const _BindingGatedCard({
    required this.appState,
    required this.accentColor,
    required this.role,
  });

  @override
  State<_BindingGatedCard> createState() => _BindingGatedCardState();
}

class _BindingGatedCardState extends State<_BindingGatedCard> {
  final TextEditingController _idController = TextEditingController();
  bool _submitting = false;

  @override
  void dispose() {
    _idController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);
    final isGuardian = widget.role == 'guardian';
    final incomingReqs = widget.appState.incomingGuardianRequests;
    final outgoingReqs = widget.appState.outgoingGuardianRequests;

    return Card(
      shape: AppUI.cardShape(),
      elevation: 0,
      child: Padding(
        padding: const EdgeInsets.all(22),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  isGuardian ? Icons.shield_outlined : Icons.child_care_rounded,
                  color: widget.accentColor,
                  size: 28,
                ),
                const SizedBox(width: 8),
                Text(
                  isGuardian ? '先和孩子連結' : '開啟家長陪伴連結',
                  style: TextStyle(
                    color: primaryText,
                    fontSize: 18,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              isGuardian
                  ? '輸入孩子的 Nudge ID 送出申請；孩子同意後，就能互送鼓勵、一起訂目標。'
                  : '輸入家長的 Nudge ID 送出申請，連結後可以一起訂目標、收到鼓勵卡。',
              style: TextStyle(
                color: secondaryText,
                fontSize: 13,
                height: 1.45,
              ),
            ),
            if (incomingReqs.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(
                '收到待處理的綁定申請：',
                style: TextStyle(
                  color: primaryText,
                  fontWeight: FontWeight.bold,
                  fontSize: 13,
                ),
              ),
              const SizedBox(height: 8),
              ...incomingReqs.map((req) {
                final reqId = req['id'] as String;
                final nickname = req['senderNickname'] as String? ?? '使用者';
                final nudgeId = req['senderNudgeId'] as String? ?? '';
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: widget.accentColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: widget.accentColor.withValues(alpha: 0.15),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          '$nickname ($nudgeId)',
                          style: TextStyle(color: primaryText, fontSize: 13),
                        ),
                      ),
                      ElevatedButton(
                        onPressed: () async {
                          final messenger = ScaffoldMessenger.of(context);
                          try {
                            await widget.appState.approveGuardianRequest(reqId);
                            messenger.showSnackBar(
                              const SnackBar(content: Text('已成功同意並建立親屬綁定！ 🎉')),
                            );
                          } catch (e) {
                            messenger.showSnackBar(
                              SnackBar(content: Text('同意失敗: $e')),
                            );
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.green,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: const Text('同意', style: TextStyle(fontSize: 11)),
                      ),
                      const SizedBox(width: 6),
                      OutlinedButton(
                        onPressed: () async {
                          final messenger = ScaffoldMessenger.of(context);
                          try {
                            await widget.appState.declineGuardianRequest(reqId);
                            messenger.showSnackBar(
                              const SnackBar(content: Text('已拒絕該申請')),
                            );
                          } catch (e) {
                            messenger.showSnackBar(
                              SnackBar(content: Text('拒絕失敗: $e')),
                            );
                          }
                        },
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.redAccent,
                          side: const BorderSide(color: Colors.redAccent),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: const Text('拒絕', style: TextStyle(fontSize: 11)),
                      ),
                    ],
                  ),
                );
              }),
            ],
            if (outgoingReqs.isNotEmpty) ...[
              const SizedBox(height: 16),
              ...outgoingReqs.map((req) {
                final reqId = req['id'] as String;
                final nudgeId = req['receiverNudgeId'] as String? ?? '';
                return Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.grey.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: Colors.grey.withValues(alpha: 0.2),
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.hourglass_empty_rounded,
                        size: 16,
                        color: Colors.orange,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '已向 $nudgeId 送出申請，等待同意中...',
                          style: TextStyle(color: secondaryText, fontSize: 13),
                        ),
                      ),
                      TextButton(
                        onPressed: () async {
                          final messenger = ScaffoldMessenger.of(context);
                          try {
                            await widget.appState.declineGuardianRequest(reqId);
                            messenger.showSnackBar(
                              const SnackBar(content: Text('已撤回綁定申請')),
                            );
                          } catch (e) {
                            messenger.showSnackBar(
                              SnackBar(content: Text('撤回失敗: $e')),
                            );
                          }
                        },
                        style: TextButton.styleFrom(
                          foregroundColor: Colors.redAccent,
                          padding: EdgeInsets.zero,
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: const Text(
                          '撤回',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
            ] else ...[
              const SizedBox(height: 16),
              TextField(
                controller: _idController,
                decoration: InputDecoration(
                  hintText: isGuardian ? '輸入孩子的 Nudge ID' : '輸入家長的 Nudge ID',
                  prefixIcon: const Icon(Icons.link),
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _submitting
                      ? null
                      : () async {
                          final id = _idController.text.trim();
                          if (id.isEmpty) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('請輸入有效的 ID')),
                            );
                            return;
                          }
                          final messenger = ScaffoldMessenger.of(context);
                          setState(() => _submitting = true);
                          try {
                            await widget.appState.sendGuardianRequest(id);
                            if (mounted) _idController.clear();
                            messenger.showSnackBar(
                              SnackBar(content: Text('已成功發送綁定申請至 $id！ 🚀')),
                            );
                          } catch (e) {
                            messenger.showSnackBar(
                              SnackBar(
                                content: Text(
                                  '申請失敗: ${e.toString().replaceAll('Exception: ', '')}',
                                ),
                              ),
                            );
                          } finally {
                            if (mounted) setState(() => _submitting = false);
                          }
                        },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: widget.accentColor,
                    foregroundColor: Colors.white,
                  ),
                  child: _submitting
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : Text(isGuardian ? '送出綁定申請' : '送出綁定申請'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
