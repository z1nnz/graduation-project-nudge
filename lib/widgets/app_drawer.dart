import 'package:flutter/material.dart';
import '../screens/store_scene_page.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';
import '../screens/personal_analysis_page.dart';
import '../screens/daily_records_page.dart';
import '../screens/badges_page.dart';
import '../screens/settings_page.dart';
import '../screens/about_page.dart';
import '../screens/account_page.dart';
import '../screens/calendar_page.dart';
import '../screens/character_page.dart';
import '../screens/health_page.dart';
import '../screens/coin_wallet_page.dart';
import '../screens/my_profile_page.dart';
import '../screens/reminder_center_page.dart';
import '../widgets/avatar_icon_preview.dart';

class AppDrawer extends StatelessWidget {
  final VoidCallback? onOpenTasks;

  const AppDrawer({super.key, this.onOpenTasks});

  void _openPage(BuildContext context, Widget page) {
    Navigator.pop(context);
    Navigator.push(context, MaterialPageRoute(builder: (_) => page));
  }

  Widget _drawerItem({
    required BuildContext context,
    required IconData icon,
    required String title,
    required VoidCallback onTap,
    required Color accentColor,
  }) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 10),
      leading: Icon(icon, color: accentColor),
      title: Text(title, style: TextStyle(color: AppUI.textPrimaryOf(context))),
      trailing: const Icon(Icons.chevron_right_rounded, size: 20),
      onTap: onTap,
    );
  }

  Widget _drawerSectionLabel(BuildContext context, String label) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 14, 12, 6),
      child: Text(
        label,
        style: TextStyle(
          color: AppUI.textSecondaryOf(context),
          fontSize: 12,
          fontWeight: FontWeight.w900,
        ),
      ),
    );
  }

  Widget _drawerSectionDivider(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      child: Divider(
        color: AppUI.textSecondaryOf(context).withValues(alpha: 0.18),
        height: 1,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final accentColor = AppUI.isDark(context)
        ? GamePalette.gold
        : GamePalette.goldDeep;
    return Drawer(
      child: SafeArea(
        child: Column(
          children: [
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 18),
              leading: AvatarIconPreview(
                index: appState.avatarProfile.avatarIconIndex,
                size: 42,
              ),
              title: Text(
                appState.profileNickname,
                style: AppUI.cardTitleOf(context),
              ),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => _openPage(context, const MyProfilePage()),
            ),
            const Divider(height: 1),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                children: [
                  _drawerSectionLabel(context, '今天行動'),
                  _drawerItem(
                    context: context,
                    icon: Icons.notifications_active_outlined,
                    title: '提醒中心',
                    onTap: () => _openPage(context, const ReminderCenterPage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.calendar_today_outlined,
                    title: '每日紀錄',
                    onTap: () => _openPage(context, const DailyRecordsPage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.calendar_month_outlined,
                    title: '行事曆',
                    onTap: () => _openPage(context, const CalendarPage()),
                    accentColor: accentColor,
                  ),
                  _drawerSectionDivider(context),
                  _drawerSectionLabel(context, '回顧分析'),
                  _drawerItem(
                    context: context,
                    icon: Icons.analytics_outlined,
                    title: '個人進階分析',
                    onTap: () =>
                        _openPage(context, const PersonalAnalysisPage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.emoji_events_outlined,
                    title: '成就徽章',
                    onTap: () => _openPage(context, const BadgesPage()),
                    accentColor: accentColor,
                  ),
                  _drawerSectionDivider(context),
                  _drawerItem(
                    context: context,
                    icon: Icons.favorite_border,
                    title: '健康紀錄',
                    onTap: () => _openPage(context, const HealthPage()),
                    accentColor: accentColor,
                  ),
                  _drawerSectionDivider(context),
                  _drawerSectionLabel(context, '角色與道具'),
                  _drawerItem(
                    context: context,
                    icon: Icons.auto_awesome_outlined,
                    title: '角色中心',
                    onTap: () => _openPage(context, const CharacterPage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.storefront_outlined,
                    title: '造型商城',
                    onTap: () => _openPage(context, const StoreScenePage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.account_balance_wallet_outlined,
                    title: '自律幣錢包',
                    onTap: () => _openPage(
                      context,
                      CoinWalletPage(onOpenTasks: onOpenTasks ?? () {}),
                    ),
                    accentColor: accentColor,
                  ),
                  _drawerSectionDivider(context),
                  _drawerSectionLabel(context, '帳號設定'),
                  _drawerItem(
                    context: context,
                    icon: Icons.account_circle_outlined,
                    title: '帳號與同步',
                    onTap: () => _openPage(context, const AccountPage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.settings_outlined,
                    title: '設定',
                    onTap: () => _openPage(context, const SettingsPage()),
                    accentColor: accentColor,
                  ),
                  _drawerItem(
                    context: context,
                    icon: Icons.info_outline,
                    title: '關於我們',
                    onTap: () => _openPage(context, const AboutPage()),
                    accentColor: accentColor,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
