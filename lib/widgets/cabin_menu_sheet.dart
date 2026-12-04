import 'package:flutter/material.dart';

import '../theme/game_ui.dart';

class CabinMenuItem {
  const CabinMenuItem(this.id, this.label, this.icon);

  final String id, label;
  final IconData icon;
}

const cabinMenuItems = [
  CabinMenuItem('character', '角色', Icons.face_outlined),
  CabinMenuItem('calendar', '日曆', Icons.calendar_month_outlined),
  CabinMenuItem('stats', '分析', Icons.insights_outlined),
  CabinMenuItem('health', '健康', Icons.favorite_border_rounded),
  CabinMenuItem('garden', '花園', Icons.local_florist_outlined),
  CabinMenuItem('planets', '自律星球', Icons.public_outlined),
  CabinMenuItem('pets', '寵物', Icons.pets_outlined),
  CabinMenuItem('park', '遊樂園', Icons.attractions_outlined),
  CabinMenuItem('family', '家人', Icons.family_restroom_rounded),
  CabinMenuItem('group', '團體', Icons.groups_2_outlined),
  CabinMenuItem('collection', '圖鑑', Icons.auto_stories_outlined),
  CabinMenuItem('wallet', '錢包', Icons.account_balance_wallet_outlined),
  CabinMenuItem('letter', '時光信', Icons.mail_outline_rounded),
  CabinMenuItem('reminders', '提醒', Icons.notifications_none_rounded),
  CabinMenuItem('device', '專注裝置', Icons.watch_outlined),
  CabinMenuItem('shop', '商城', Icons.storefront_outlined),
  CabinMenuItem('commission', '委託所', Icons.assignment_outlined),
  CabinMenuItem('settings', '設定', Icons.settings_outlined),
  CabinMenuItem('account', '帳號', Icons.badge_outlined),
];

/// The cabin menu: a compact list of every feature that is not a room object.
/// [onOpen] receives the chosen item id after the menu closes.
Future<void> showCabinMenu(
  BuildContext context, {
  required ValueChanged<String> onOpen,
}) async {
  final chosen = await showGeneralDialog<String>(
    context: context,
    barrierDismissible: true,
    barrierLabel: '關閉選單',
    barrierColor: const Color(0x99140A05),
    transitionDuration: const Duration(milliseconds: 260),
    pageBuilder: (_, _, _) => const _CabinMenu(),
    transitionBuilder: (context, animation, _, child) {
      if (MediaQuery.maybeOf(context)?.disableAnimations ?? false) return child;
      return SlideTransition(
        position: Tween(begin: const Offset(0, 0.15), end: Offset.zero).animate(
          CurvedAnimation(parent: animation, curve: Curves.easeOutBack),
        ),
        child: FadeTransition(opacity: animation, child: child),
      );
    },
  );
  if (chosen != null && context.mounted) onOpen(chosen);
}

class _CabinMenu extends StatelessWidget {
  const _CabinMenu();

  @override
  Widget build(BuildContext context) {
    final palette = GamePalette.of(context);
    return SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Material(
              color: palette.panel,
              shape: RoundedRectangleBorder(
                side: BorderSide(color: palette.panelBorder, width: 2),
                borderRadius: BorderRadius.circular(16),
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(18, 6, 6, 3),
                    child: Row(
                      children: [
                        Text(
                          '選單',
                          style: TextStyle(
                            fontFamily: 'Cubic11',
                            fontSize: 22,
                            color: palette.ink,
                          ),
                        ),
                        const Spacer(),
                        IconButton(
                          tooltip: '關閉',
                          onPressed: () => Navigator.pop(context),
                          icon: Icon(Icons.close_rounded, color: palette.ink),
                        ),
                      ],
                    ),
                  ),
                  const Divider(height: 1),
                  Flexible(
                    child: GridView.builder(
                      shrinkWrap: true,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      itemCount: cabinMenuItems.length,
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            mainAxisExtent: 52,
                            crossAxisSpacing: 8,
                          ),
                      itemBuilder: (context, index) {
                        final item = cabinMenuItems[index];
                        return InkWell(
                          borderRadius: BorderRadius.circular(8),
                          onTap: () => Navigator.pop(context, item.id),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 8),
                            child: Row(
                              children: [
                                Icon(
                                  item.icon,
                                  size: 23,
                                  color: GamePalette.accentOf(context),
                                ),
                                const SizedBox(width: 10),
                                Flexible(
                                  child: Text(
                                    item.label,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: palette.ink,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
