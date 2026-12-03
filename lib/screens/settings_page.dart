import '../widgets/game_scene_life.dart';
import '../widgets/cabin_weather_sheet.dart';
import '../models/cabin_sky.dart';
import '../theme/game_ui.dart';
import '../widgets/game_studio_scene.dart';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme/app_ui.dart';
import 'about_page.dart';
import 'account_page.dart';
import 'onboarding_page.dart';
import 'privacy_data_page.dart';
import 'reminder_center_page.dart';
import 'nudge_device_page.dart';
import '../widgets/role_pill.dart';
import '../widgets/page_links.dart';

enum _SettingsSection {
  role('角色身分', Icons.badge_outlined),
  mode('外觀模式', Icons.brightness_6_outlined),
  icons('圖示顏色', Icons.palette_outlined),
  background('背景主題', Icons.wallpaper_outlined),
  data('資料管理', Icons.storage_outlined);

  const _SettingsSection(this.title, this.icon);
  final String title;
  final IconData icon;
}

class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key}) : _section = null;
  const SettingsPage._(this._section);

  final _SettingsSection? _section;

  Widget _themeModeOption({
    required BuildContext context,
    required String label,
    required String value,
    required String currentValue,
    required Color accentColor,
  }) {
    final isSelected = currentValue == value;

    return Expanded(
      child: GestureDetector(
        onTap: () => context.read<AppState>().setThemeModeSetting(value),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 14),
          decoration: BoxDecoration(
            color: isSelected ? accentColor : Theme.of(context).cardColor,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: isSelected ? accentColor : Theme.of(context).dividerColor,
            ),
            boxShadow: isSelected
                ? [
                    BoxShadow(
                      color: accentColor.withValues(alpha: 0.18),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              color: isSelected
                  ? GamePalette.inkLight
                  : GamePalette.of(context).ink,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
      ),
    );
  }

  Widget _iconColorOption({
    required BuildContext context,
    required String value,
    required Color color,
    required String currentValue,
  }) {
    final isSelected = currentValue == value;

    return GestureDetector(
      onTap: () => context.read<AppState>().setIconColorSetting(value),
      child: Container(
        width: 44,
        height: 44,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(
            color: isSelected
                ? (AppUI.isDark(context)
                      ? GamePalette.inkLight
                      : Colors.black87)
                : Colors.transparent,
            width: 3,
          ),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                    color: color.withValues(alpha: 0.30),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ]
              : null,
        ),
        child: isSelected
            ? const Icon(Icons.check, color: GamePalette.inkLight, size: 20)
            : null,
      ),
    );
  }

  Widget _backgroundThemeOption({
    required BuildContext context,
    required String themeKey,
    required String currentValue,
    required bool unlocked,
  }) {
    final isSelected = currentValue == themeKey;
    final colors = AppUI.backgroundThemeColors(themeKey, AppUI.isDark(context));
    final accent = colors.length > 1 ? colors[1] : AppUI.primary;

    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: unlocked
          ? () => context.read<AppState>().setBackgroundThemeSetting(themeKey)
          : null,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        width: 146,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isSelected ? accent : Theme.of(context).dividerColor,
            width: isSelected ? 2 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              height: 62,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: colors,
                ),
              ),
              child: Stack(
                children: [
                  Positioned(
                    right: -10,
                    bottom: -10,
                    child: Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.32),
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                  Center(
                    child: Icon(
                      unlocked ? Icons.auto_awesome_outlined : Icons.lock,
                      color: GamePalette.inkLight.withValues(alpha: 0.9),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Text(
              AppUI.backgroundThemeLabel(themeKey),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.bold,
                color: GamePalette.of(context).ink,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              unlocked ? (isSelected ? '使用中' : '已解鎖') : '商城解鎖',
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w700,
                color: unlocked ? accent : GamePalette.of(context).inkMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openWeather(BuildContext context) async {
    final sky = CabinSkyController.instance;
    final picked = await showModalBottomSheet<Object>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) => CabinWeatherSheet(current: sky.city),
    );
    if (picked == null) return;
    await sky.chooseCity(picked is CabinCity ? picked : null);
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final accentColor = appState.currentIconColor;

    final section = _section;
    if (section != null) {
      final content = switch (section) {
        _SettingsSection.role => Column(
          children: [
            Row(
              children: [
                RolePill(
                  label: '個人模式',
                  role: 'personal',
                  activeRole: appState.userRole,
                  accentColor: accentColor,
                  onTap: () => appState.setUserRole('personal'),
                ),
                const SizedBox(width: 8),
                RolePill(
                  label: '孩子端',
                  role: 'child',
                  activeRole: appState.userRole,
                  accentColor: accentColor,
                  onTap: () => appState.setUserRole('child'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                RolePill(
                  label: '家長端',
                  role: 'guardian',
                  activeRole: appState.userRole,
                  accentColor: accentColor,
                  onTap: () => appState.setUserRole('guardian'),
                ),
                const SizedBox(width: 8),
                RolePill(
                  label: '團體/企業',
                  role: 'group',
                  activeRole: appState.userRole,
                  accentColor: accentColor,
                  onTap: () => appState.setUserRole('group'),
                ),
              ],
            ),
          ],
        ),
        _SettingsSection.mode => Row(
          children: [
            _themeModeOption(
              context: context,
              label: '跟隨系統',
              value: 'system',
              currentValue: appState.themeModeSetting,
              accentColor: accentColor,
            ),
            const SizedBox(width: 10),
            _themeModeOption(
              context: context,
              label: '淺色',
              value: 'light',
              currentValue: appState.themeModeSetting,
              accentColor: accentColor,
            ),
            const SizedBox(width: 10),
            _themeModeOption(
              context: context,
              label: '深色',
              value: 'dark',
              currentValue: appState.themeModeSetting,
              accentColor: accentColor,
            ),
          ],
        ),
        _SettingsSection.icons => Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            _iconColorOption(
              context: context,
              value: 'purple',
              color: const Color(0xFF7C6AE6),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'blue',
              color: const Color(0xFF4F8CFF),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'teal',
              color: const Color(0xFF14B8A6),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'green',
              color: const Color(0xFF10B981),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'orange',
              color: const Color(0xFFF59E0B),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'pink',
              color: const Color(0xFFEC4899),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'red',
              color: const Color(0xFFEF4444),
              currentValue: appState.iconColorSetting,
            ),
            _iconColorOption(
              context: context,
              value: 'indigo',
              color: const Color(0xFF6366F1),
              currentValue: appState.iconColorSetting,
            ),
          ],
        ),
        _SettingsSection.background => Wrap(
          spacing: 12,
          runSpacing: 12,
          children: AppUI.backgroundThemeKeys.map((themeKey) {
            final index = AppUI.backgroundThemeKeys.indexOf(themeKey);
            return _backgroundThemeOption(
              context: context,
              themeKey: themeKey,
              currentValue: appState.backgroundThemeSetting,
              unlocked: appState.isAvatarItemUnlocked('appBackground', index),
            );
          }).toList(),
        ),
        _SettingsSection.data => Column(
          children: [
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.verified_user_outlined, color: accentColor),
              title: const Text('隱私與資料'),
              subtitle: const Text('健康權限、資料刪除與跨裝置同步規劃'),
              onTap: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const PrivacyDataPage()),
                );
              },
            ),
            const Divider(height: 1),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.refresh_outlined, color: accentColor),
              title: const Text('產生測試資料'),
              subtitle: const Text('快速建立 7 天示範紀錄'),
              onTap: () async {
                await context.read<AppState>().generateMockDailySummaries();
                if (context.mounted) {
                  ScaffoldMessenger.of(
                    context,
                  ).showSnackBar(const SnackBar(content: Text('已產生 7 天測試資料')));
                }
              },
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(Icons.delete_outline, color: accentColor),
              title: const Text('清除測試資料'),
              subtitle: const Text('清除歷史資料並重建今日摘要'),
              onTap: () async {
                await context.read<AppState>().clearDailySummaries();
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('已清除歷史資料並重建今日摘要')),
                  );
                }
              },
            ),
          ],
        ),
      };
      return Scaffold(
        appBar: AppBar(title: Text(section.title)),
        body: ListView(
          padding: const EdgeInsets.all(AppUI.pagePadding),
          children: [content],
        ),
      );
    }

    final links = [
      const PageLink('帳號與同步', Icons.account_circle_outlined, AccountPage()),
      const PageLink('Nudge 專注裝置', Icons.sensors_outlined, NudgeDevicePage()),
      const PageLink(
        '提醒與通知',
        Icons.notifications_outlined,
        ReminderCenterPage(),
      ),
      const PageLink('隱私與資料', Icons.shield_outlined, PrivacyDataPage()),
      for (final area in _SettingsSection.values)
        PageLink(area.title, area.icon, SettingsPage._(area)),
      const PageLink('重新查看新手引導', Icons.flag_outlined, OnboardingPage()),
      const PageLink('關於我們', Icons.info_outline, AboutPage()),
    ];

    return Scaffold(
      appBar: AppBar(title: const Text('設定')),
      body: GameStudioScene(
        title: '小鎮工作室',
        label: '查看工作室設定',
        gate: false,
        icon: Icons.settings,
        objects: [
          GameSceneProp(
            label: '鈴鐺・提醒',
            icon: Icons.notifications_active_outlined,
            x: .22,
            y: .24,
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ReminderCenterPage()),
            ),
          ),
          GameSceneProp(
            label: '地球儀・城市',
            icon: Icons.public,
            x: .76,
            y: .24,
            onTap: () => _openWeather(context),
          ),
          GameSceneProp(
            label: '鑰匙・帳號',
            icon: Icons.key,
            x: .73,
            y: .44,
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const AccountPage()),
            ),
          ),
          GameSceneProp(
            label: '盾牌・隱私',
            icon: Icons.shield_outlined,
            x: .22,
            y: .33,
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const PrivacyDataPage()),
            ),
          ),
          GameSceneProp(
            label: '裝置工作台',
            icon: Icons.devices_outlined,
            x: .76,
            y: .59,
            onTap: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const NudgeDevicePage()),
            ),
          ),
        ],
        child: ListView(
          padding: const EdgeInsets.all(AppUI.pagePadding),
          children: [
            for (final link in links) ...[
              PageLinkTile(link: link),
              const Divider(height: 1),
            ],
          ],
        ),
      ),
    );
  }
}
