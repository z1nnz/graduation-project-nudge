import 'package:flutter/material.dart';

import '../theme/app_ui.dart';
import '../theme/game_ui.dart';

class PageLink {
  const PageLink(this.title, this.icon, this.page);

  final String title;
  final IconData icon;
  final Widget page;

  void open(BuildContext context) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));
  }
}

class PageLinks extends StatelessWidget {
  const PageLinks({super.key, required this.links});

  final List<PageLink> links;

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      padding: const EdgeInsets.all(AppUI.pagePadding),
      itemCount: links.length,
      separatorBuilder: (_, _) => const Divider(height: 1, thickness: 1),
      itemBuilder: (context, index) => PageLinkTile(link: links[index]),
    );
  }
}

class PageLinkTile extends StatelessWidget {
  const PageLinkTile({super.key, required this.link});

  final PageLink link;

  @override
  Widget build(BuildContext context) {
    final gold = AppUI.isDark(context)
        ? GamePalette.gold
        : GamePalette.goldDeep;
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(link.icon, color: gold),
      title: Text(link.title, style: AppUI.sectionTitleOf(context)),
      trailing: Icon(Icons.chevron_right, color: gold),
      onTap: () => link.open(context),
    );
  }
}
