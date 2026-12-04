import 'package:flutter/material.dart';

import '../../models/character_catalog.dart';
import '../../theme/game_ui.dart';
import '../community_scene_header.dart';
import 'living_scene_banner.dart';

/// Places in the courtyard / hall art that sections can live in, in order.
const courtyardSlots = [
  Rect.fromLTWH(0.32, 0.42, 0.38, 0.3), // flower bed
  Rect.fromLTWH(0.08, 0.36, 0.2, 0.2), // desk
  Rect.fromLTWH(0.89, 0.33, 0.1, 0.2), // mailbox
  Rect.fromLTWH(0.48, 0.26, 0.1, 0.12), // notice board
  Rect.fromLTWH(0.39, 0.24, 0.08, 0.2), // shelf
  Rect.fromLTWH(0.8, 0.26, 0.09, 0.22), // gate
];
const hallSlots = [
  Rect.fromLTWH(0.58, 0.13, 0.26, 0.47), // puzzle mural
  Rect.fromLTWH(0.18, 0.36, 0.17, 0.24), // record book
  Rect.fromLTWH(0.36, 0.35, 0.13, 0.13), // notice board
  Rect.fromLTWH(0.06, 0.33, 0.1, 0.26), // shelf
  Rect.fromLTWH(0.88, 0.3, 0.1, 0.32), // door
  Rect.fromLTWH(0.38, 0.13, 0.15, 0.2), // window
];

/// The same places in the portrait art (Web room rects).
const courtyardTallSlots = [
  Rect.fromLTWH(0.26, 0.3, 0.48, 0.13), // flower bed
  Rect.fromLTWH(0.0, 0.17, 0.24, 0.11), // desk
  Rect.fromLTWH(0.85, 0.19, 0.14, 0.13), // mailbox
  Rect.fromLTWH(0.38, 0.15, 0.24, 0.07), // notice board
  Rect.fromLTWH(0.24, 0.13, 0.1, 0.12), // hut
  Rect.fromLTWH(0.74, 0.13, 0.1, 0.12), // gate
];
const hallTallSlots = [
  Rect.fromLTWH(0.55, 0.08, 0.3, 0.22), // puzzle mural
  Rect.fromLTWH(0.18, 0.16, 0.17, 0.11), // record book
  Rect.fromLTWH(0.37, 0.15, 0.19, 0.06), // notice board
  Rect.fromLTWH(0.05, 0.15, 0.13, 0.13), // shelf
  Rect.fromLTWH(0.87, 0.15, 0.12, 0.15), // door
  Rect.fromLTWH(0.36, 0.2, 0.2, 0.07), // bench
];
const _changes = [
  LivingChange.flutter,
  LivingChange.open,
  LivingChange.shake,
  LivingChange.lit,
  LivingChange.rise,
  LivingChange.pulse,
];

/// Spots for [labels] in the given art: one slot each, extras stay as buttons.
List<LivingSpot> livingCommunitySpots({
  required bool family,
  required List<String> labels,
  required void Function(int index) open,
}) {
  final slots = family ? courtyardSlots : hallSlots;
  final tall = family ? courtyardTallSlots : hallTallSlots;
  return [
    for (var i = 0; i < labels.length && i < slots.length; i++)
      LivingSpot(
        id: 'section-$i',
        label: labels[i],
        rect: slots[i],
        tallRect: tall[i],
        change: _changes[i],
        onArrive: () => open(i),
      ),
  ];
}

/// Routes in the courtyard and hall, with an optional interactive scene.
class LivingCommunitySections extends StatelessWidget {
  const LivingCommunitySections({
    super.key,
    required this.family,
    required this.greeting,
    required this.sections,
    required this.pageForSection,
    this.selectedSection,
    this.leading,
  });

  final bool family;
  final String greeting;
  final List<CommunitySceneSection> sections;
  final Widget Function(String label) pageForSection;
  final String? selectedSection;
  final Widget? leading;

  void _open(BuildContext context, CommunitySceneSection section) {
    if (section.onOpen case final open?) {
      open();
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => pageForSection(section.label)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final label = selectedSection;
    if (label != null) {
      final section = sections
          .where((entry) => entry.label == label)
          .firstOrNull;
      return GameBackground(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: section?.children ?? const [Text('此項目目前無法開啟。')],
        ),
      );
    }
    final title = family ? '家庭庭院' : '團體會館';
    final actor = family ? GameCharacters.sprout : GameCharacters.scroll;
    final palette = GamePalette.of(context);
    final iconColor = Theme.of(context).brightness == Brightness.dark
        ? GamePalette.gold
        : GamePalette.goldDeep;
    return GameBackground(
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (leading != null) ...[leading!, const SizedBox(height: 12)],
          for (final section in sections) ...[
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 8),
              leading: Icon(section.icon, color: iconColor),
              title: Text(section.label, style: TextStyle(color: palette.ink)),
              trailing: Icon(Icons.chevron_right, color: iconColor),
              onTap: () => _open(context, section),
            ),
            const Divider(height: 1),
          ],
          const SizedBox(height: 20),
          LivingSceneBanner(
            art: family
                ? 'assets/scenes/family_courtyard/courtyard.webp'
                : 'assets/scenes/guild_hall/hall.webp',
            aspect: 1.5,
            moreBelow: false,
            tallArt: family
                ? 'assets/scenes/family_courtyard/courtyard_tall.webp'
                : 'assets/scenes/guild_hall/guild_hall_tall.webp',
            tallNpcAt: family
                ? const Offset(0.82, 0.62)
                : const Offset(0.16, 0.7),
            tallHome: family
                ? const Offset(0.5, 0.62)
                : const Offset(0.5, 0.66),
            title: title,
            npc: actor,
            npcAt: family ? const Offset(0.14, 0.9) : const Offset(0.5, 0.62),
            npcLine: greeting,
            home: const Offset(0.5, 0.92),
            night: family,
            spots: livingCommunitySpots(
              family: family,
              labels: [for (final section in sections) section.label],
              open: (index) => _open(context, sections[index]),
            ),
          ),
        ],
      ),
    );
  }
}
