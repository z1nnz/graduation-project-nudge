import 'dart:async';
import 'theme/app_text_scale.dart';
import 'models/cabin_sky.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'services/game_sfx.dart';
import 'package:provider/provider.dart';
import 'package:firebase_core/firebase_core.dart';
import 'firebase_options.dart';
import 'state/app_state.dart';
import 'services/notification_service.dart';
import 'services/firebase_app_check_service.dart';
import 'screens/home_page.dart';
import 'screens/statistics_page.dart';
import 'screens/social_page.dart';
import 'screens/encouragement_page.dart';
import 'screens/commission_hall_page.dart';
import 'screens/store_scene_page.dart';
import 'screens/group_management_page.dart';
import 'screens/guardian_center_page.dart';
import 'theme/app_ui.dart';
import 'theme/game_ui.dart';
import 'screens/onboarding_page.dart';
import 'screens/focus_page.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  GameSfx.enabled = true;
  GameSfx.load();
  await NotificationService.initialize();
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
    await FirebaseAppCheckService.activate();
    debugPrint('Firebase initialized successfully');
  } catch (e) {
    debugPrint('Firebase initialization failed: $e');
    debugPrint(
      'Please ensure google-services.json and GoogleService-Info.plist are correctly configured.',
    );
  }
  // Window weather: only fetched if the user picked a city.
  unawaited(CabinSkyController.instance.refresh());
  runApp(const NudgeApp());
}

class NudgeApp extends StatelessWidget {
  const NudgeApp({super.key, this.homeOverride});

  /// Opens one screen directly (local screenshot tooling only).
  final Widget? homeOverride;

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (_) => AppState()..loadAllLocalData(),
      child: _AppRoot(homeOverride: homeOverride),
    );
  }
}

class _AppRoot extends StatefulWidget {
  const _AppRoot({this.homeOverride});

  final Widget? homeOverride;

  @override
  State<_AppRoot> createState() => _AppRootState();
}

class _AppRootState extends State<_AppRoot> with WidgetsBindingObserver {
  final _navigator = GlobalKey<NavigatorState>();
  bool _pendingFocus = false;
  bool _focusOpen = false;

  bool _isFocusLink(Uri? uri) =>
      uri != null &&
      uri.path == '/focus' &&
      !uri.hasQuery &&
      !uri.hasFragment &&
      (uri.scheme == 'nudge' && uri.authority == 'open' ||
          !uri.hasScheme && !uri.hasAuthority);

  @override
  void initState() {
    super.initState();
    final binding = WidgetsBinding.instance;
    binding.addObserver(this);
    _pendingFocus = _isFocusLink(
      Uri.tryParse(binding.platformDispatcher.defaultRouteName),
    );
  }

  @override
  Future<bool> didPushRouteInformation(
    RouteInformation routeInformation,
  ) async {
    if (!_isFocusLink(routeInformation.uri)) return false;
    if (!_focusOpen) setState(() => _pendingFocus = true);
    return true;
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  void _openFocus() {
    if (!mounted || !_pendingFocus || _navigator.currentState == null) return;
    final app = context.read<AppState>();
    if (!app.isHydrated || !app.hasCompletedOnboarding) return;
    _pendingFocus = false;
    if (app.hasPersonalFocusPage) return;
    _focusOpen = true;
    _navigator.currentState!
        .push(
          MaterialPageRoute<void>(
            builder: (_) => const FocusPage(immersive: true),
          ),
        )
        .whenComplete(() => _focusOpen = false);
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    if (_pendingFocus &&
        appState.isHydrated &&
        appState.hasCompletedOnboarding) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _openFocus());
    }

    const seedColor = GamePalette.copper;

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Nudge',
      navigatorKey: _navigator,
      // Flutter may deliver the native URL as the cold-start route. Keep
      // the home route under the requested screen so Back works normally.
      onGenerateInitialRoutes: (_) => [
        MaterialPageRoute<void>(
          settings: const RouteSettings(name: '/'),
          builder: (_) => _NudgeHome(homeOverride: widget.homeOverride),
        ),
      ],
      routes: {'/': (_) => _NudgeHome(homeOverride: widget.homeOverride)},
      themeMode: appState.currentThemeMode,
      builder: (context, child) {
        final mediaQuery = MediaQuery.of(context);
        final width = mediaQuery.size.width;
        final height = mediaQuery.size.height;
        final adjustedMediaQuery = mediaQuery.copyWith(
          textScaler: TextScaler.linear(
            appTextScale(
              width: width,
              height: height,
              system: mediaQuery.textScaler.scale(1),
            ),
          ),
        );

        final iconScale = width <= 400 || height <= 760
            ? 0.92
            : width <= 430
            ? 0.97
            : 1.0;

        return AppBackground(
          themeKey: appState.backgroundThemeSetting,
          child: MediaQuery(
            data: adjustedMediaQuery,
            child: IconTheme.merge(
              data: IconThemeData(size: 24 * iconScale),
              child: child ?? const SizedBox.shrink(),
            ),
          ),
        );
      },
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: seedColor,
          brightness: Brightness.light,
        ),
        scaffoldBackgroundColor: Colors.transparent,
        cardColor: GamePalette.light.panel,
        dividerColor: const Color(0x668A5A34),
        shadowColor: Colors.black.withValues(alpha: 0.05),
        textTheme: const TextTheme(
          bodyLarge: TextStyle(color: Color(0xFF3A1D0C)),
          bodyMedium: TextStyle(color: Color(0xFF3A1D0C)),
          bodySmall: TextStyle(color: Color(0xFF7A5532)),
          titleLarge: TextStyle(
            color: Color(0xFF3A1D0C),
            fontFamily: 'Cubic11',
          ),
          titleMedium: TextStyle(
            color: Color(0xFF3A1D0C),
            fontFamily: 'Cubic11',
          ),
          titleSmall: TextStyle(color: Color(0xFF3A1D0C)),
        ),
        cardTheme: const CardThemeData(
          color: Colors.transparent,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          margin: EdgeInsets.zero,
          shape: Border(bottom: BorderSide(color: Color(0x668A5A34))),
        ),
        listTileTheme: const ListTileThemeData(
          iconColor: Color(0xFF8A5A34),
          titleTextStyle: TextStyle(
            color: Color(0xFF3A1D0C),
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
        dividerTheme: const DividerThemeData(
          color: Color(0x668A5A34),
          thickness: 2,
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: GamePalette.gold,
            foregroundColor: const Color(0xFF2A1600),
            textStyle: const TextStyle(fontWeight: FontWeight.w900),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
        appBarTheme: GameTheme.appBar(),
        tabBarTheme: GameTheme.tabBar(),
        pageTransitionsTheme: GameTheme.pageTransitions(),
        navigationBarTheme: NavigationBarThemeData(
          backgroundColor: Colors.white,
          surfaceTintColor: Colors.transparent,
          indicatorColor: seedColor.withValues(alpha: 0.14),
          labelTextStyle: WidgetStateProperty.all(
            const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: Color(0xFF2D2A32),
            ),
          ),
          iconTheme: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) {
              return const IconThemeData(color: seedColor);
            }
            return const IconThemeData(color: GamePalette.inkSoft);
          }),
        ),
        elevatedButtonTheme: GameTheme.primaryButton(),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 18),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
          ),
        ),
        inputDecorationTheme: GameTheme.inputs(dark: false),
        dialogTheme: GameTheme.dialog(dark: false),
        chipTheme: GameTheme.chips(dark: false),
        textButtonTheme: GameTheme.secondaryButton(dark: false),
      ),
      darkTheme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: seedColor,
          brightness: Brightness.dark,
        ),
        scaffoldBackgroundColor: Colors.transparent,
        cardColor: GamePalette.dark.panel,
        dividerColor: const Color(0xFF2A2F3A),
        shadowColor: Colors.black.withValues(alpha: 0.20),
        textTheme: const TextTheme(
          bodyLarge: TextStyle(color: Color(0xFFF3F4F6)),
          bodyMedium: TextStyle(color: Color(0xFFF3F4F6)),
          bodySmall: TextStyle(color: Color(0xFFB6BDC9)),
          titleLarge: TextStyle(color: Color(0xFFF3F4F6)),
          titleMedium: TextStyle(color: Color(0xFFF3F4F6)),
          titleSmall: TextStyle(color: Color(0xFFF3F4F6)),
        ),
        cardTheme: const CardThemeData(
          color: Colors.transparent,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          margin: EdgeInsets.zero,
          shape: Border(bottom: BorderSide(color: Color(0xFF2A2F3A))),
        ),
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            backgroundColor: GamePalette.gold,
            foregroundColor: const Color(0xFF2A1600),
            textStyle: const TextStyle(fontWeight: FontWeight.w900),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
        ),
        appBarTheme: GameTheme.appBar(),
        tabBarTheme: GameTheme.tabBar(),
        pageTransitionsTheme: GameTheme.pageTransitions(),
        navigationBarTheme: NavigationBarThemeData(
          backgroundColor: const Color(0xFF161A21),
          surfaceTintColor: Colors.transparent,
          indicatorColor: seedColor.withValues(alpha: 0.22),
          labelTextStyle: WidgetStateProperty.all(
            const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: Color(0xFFF3F4F6),
            ),
          ),
          iconTheme: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) {
              return const IconThemeData(color: Color(0xFFFFC888));
            }
            return const IconThemeData(color: GamePalette.inkLight);
          }),
        ),
        elevatedButtonTheme: GameTheme.primaryButton(),
        outlinedButtonTheme: OutlinedButtonThemeData(
          style: OutlinedButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 18),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
          ),
        ),
        inputDecorationTheme: GameTheme.inputs(dark: true),
        dialogTheme: GameTheme.dialog(dark: true),
        chipTheme: GameTheme.chips(dark: true),
        textButtonTheme: GameTheme.secondaryButton(dark: true),
      ),
    );
  }
}

class _NudgeHome extends StatelessWidget {
  const _NudgeHome({this.homeOverride});

  final Widget? homeOverride;

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    if (!app.isHydrated) return const _AppLoadingScreen();
    return homeOverride ??
        (app.hasCompletedOnboarding
            ? const MainShell()
            : const OnboardingPage());
  }
}

class _AppLoadingScreen extends StatelessWidget {
  const _AppLoadingScreen();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 34,
              height: 34,
              child: CircularProgressIndicator(strokeWidth: 3),
            ),
            const SizedBox(height: 16),
            Text('正在準備 Nudge', style: AppUI.cardTitleOf(context)),
          ],
        ),
      ),
    );
  }
}

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  final _selected = ValueNotifier(0);
  final _navigator = GlobalKey<NavigatorState>();
  String? _scheduledPushRoute;
  ImageProvider? _socialArt;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final art = SocialPage.artworkFor(MediaQuery.sizeOf(context));
    if (_socialArt == art) return;
    _socialArt = art;
    precacheImage(art, context, onError: (_, _) {});
  }

  @override
  void dispose() {
    _selected.dispose();
    super.dispose();
  }

  void _changeTab(int index) {
    _navigator.currentState?.popUntil((route) => route.isFirst);
    _selected.value = index;
  }

  void _open(Widget page) {
    _navigator.currentState?.push<void>(
      MaterialPageRoute(builder: (_) => page),
    );
  }

  void _schedulePushRoute(AppState appState) {
    final route = appState.pendingPushNotificationRoute;
    if (route == null || route == _scheduledPushRoute) return;
    _scheduledPushRoute = route;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final pending = appState.takePendingPushNotificationRoute();
      _scheduledPushRoute = null;
      switch (pending) {
        case null:
          return;
        case 'guardian':
          _open(const GuardianCenterPage());
        case 'groups':
          _open(const GroupManagementPage());
        case 'thanks-cards':
          _changeTab(2);
          _open(const EncouragementPage.received());
        default:
          _changeTab(2);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    _schedulePushRoute(appState);
    final palette = GamePalette.of(context);
    return Scaffold(
      body: NavigatorPopHandler<Object?>(
        onPopWithResult: (result) => _navigator.currentState?.pop(result),
        child: Navigator(
          key: _navigator,
          onGenerateRoute: (_) => MaterialPageRoute<void>(
            builder: (_) => ValueListenableBuilder<int>(
              valueListenable: _selected,
              builder: (context, index, _) {
                final page = switch (index) {
                  1 => const CommissionHallPage(),
                  2 => const SocialPage(),
                  3 => const StoreScenePage(),
                  _ => AnnotatedRegion<SystemUiOverlayStyle>(
                    value: SystemUiOverlayStyle.light,
                    child: HomePage(
                      onNavigate: _changeTab,
                      showMainSectionShortcuts: false,
                      onOpenStatistics: () => _open(const StatisticsPage()),
                    ),
                  ),
                };
                return page;
              },
            ),
          ),
        ),
      ),
      bottomNavigationBar: ValueListenableBuilder<int>(
        valueListenable: _selected,
        builder: (context, index, _) => NavigationBar(
          height: 62,
          backgroundColor: palette.panel,
          indicatorColor: GamePalette.accentOf(context).withValues(alpha: 0.18),
          selectedIndex: index,
          onDestinationSelected: _changeTab,
          destinations: [
            const NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home_rounded),
              label: '首頁',
            ),
            const NavigationDestination(
              icon: Icon(Icons.assignment_outlined),
              selectedIcon: Icon(Icons.assignment_rounded),
              label: '委託',
            ),
            NavigationDestination(
              icon: Badge(
                isLabelVisible: appState.unreadUserNotificationCount > 0,
                child: const Icon(Icons.people_outline_rounded),
              ),
              selectedIcon: const Icon(Icons.people_rounded),
              label: '社交',
            ),
            const NavigationDestination(
              icon: Icon(Icons.storefront_outlined),
              selectedIcon: Icon(Icons.storefront_rounded),
              label: '商城',
            ),
          ],
        ),
      ),
    );
  }
}
