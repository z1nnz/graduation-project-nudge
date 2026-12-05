import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/avatar_catalog.dart';
import '../models/avatar_profile.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';
import '../widgets/avatar_preview.dart';
import 'avatar_evolution_page.dart';
import 'avatar_shop_page.dart';

class AvatarEditorPage extends StatefulWidget {
  const AvatarEditorPage({super.key});

  @override
  State<AvatarEditorPage> createState() => _AvatarEditorPageState();
}

class _AvatarEditorPageState extends State<AvatarEditorPage> {
  late AvatarProfile draft;
  late AvatarProfile original;
  bool _initialized = false;
  int selectedCategoryIndex = 0;

  late final List<AvatarPartCategory> categories =
      AvatarCatalog.editorCategories;

  @override
  void initState() {
    super.initState();
    original = AvatarProfile.initial();
    draft = AvatarProfile.initial();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_initialized) return;
    original = context.read<AppState>().avatarProfile;
    draft = original;
    _initialized = true;
  }

  int _currentIndexFor(String category) {
    switch (category) {
      case 'faceShape':
        return draft.faceShapeIndex;
      case 'skinTone':
        return draft.skinToneIndex;
      case 'hairStyle':
        return draft.hairStyleIndex;
      case 'hairColor':
        return draft.hairColorIndex;
      case 'eyeStyle':
        return draft.eyeStyleIndex;
      case 'eyebrowStyle':
        return draft.eyebrowStyleIndex;
      case 'mouthStyle':
        return draft.mouthStyleIndex;
      case 'outfitStyle':
        return draft.outfitStyleIndex;
      case 'outfitColor':
        return draft.outfitColorIndex;
      case 'accessory':
        return draft.accessoryIndex;
      case 'backgroundColor':
        return draft.backgroundColorIndex;
      default:
        return 0;
    }
  }

  AvatarProfile _applyItem(AvatarProfile base, String category, int index) {
    switch (category) {
      case 'faceShape':
        return base.copyWith(faceShapeIndex: index);
      case 'skinTone':
        return base.copyWith(skinToneIndex: index);
      case 'hairStyle':
        return base.copyWith(hairStyleIndex: index);
      case 'hairColor':
        return base.copyWith(hairColorIndex: index);
      case 'eyeStyle':
        return base.copyWith(eyeStyleIndex: index);
      case 'eyebrowStyle':
        return base.copyWith(eyebrowStyleIndex: index);
      case 'mouthStyle':
        return base.copyWith(mouthStyleIndex: index);
      case 'outfitStyle':
        return base.copyWith(outfitStyleIndex: index);
      case 'outfitColor':
        return base.copyWith(outfitColorIndex: index);
      case 'accessory':
        return base.copyWith(accessoryIndex: index);
      case 'backgroundColor':
        return base.copyWith(backgroundColorIndex: index);
      default:
        return base;
    }
  }

  bool _isUnlocked(AppState appState, AvatarPartCategory category, int index) {
    if (!category.requiresUnlock) return true;
    return appState.isAvatarItemUnlocked(category.key, index);
  }

  Future<void> _openShop() async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const AvatarShopPage()),
    );
    if (mounted) {
      setState(() {
        original = context.read<AppState>().avatarProfile;
        draft = original;
      });
    }
  }

  Future<void> _openEvolutionGuide() async {
    await Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => const AvatarEvolutionPage()),
    );
    if (!mounted) return;
    setState(() {
      original = context.read<AppState>().avatarProfile;
      draft = original;
    });
  }

  Future<void> _saveLook() async {
    await context.read<AppState>().updateAvatarProfile(draft);
    if (!mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('已套用角色')));
    Navigator.pop(context);
  }

  void _showLockedHint(AvatarPartCategory category, int index) {
    final appState = context.read<AppState>();
    final requirement = appState.avatarEvolutionRequirementText(index);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('${category.labelFor(index)} 尚未進化解鎖，$requirement。'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final accentColor = GamePalette.copper;
    final selectedCategory = categories[selectedCategoryIndex];
    final screen = MediaQuery.sizeOf(context);
    final avatarSize = (screen.shortestSide * .34).clamp(96.0, 170.0);

    return Scaffold(
      appBar: AppBar(
        title: const Text('編輯角色'),
        actions: [
          IconButton(
            tooltip: '角色進化',
            onPressed: _openEvolutionGuide,
            icon: const Icon(Icons.auto_graph_rounded),
          ),
          IconButton(
            tooltip: '造型商城',
            onPressed: _openShop,
            icon: const Icon(Icons.storefront_outlined),
          ),
        ],
      ),
      body: GameBackground(
        child: SafeArea(
          top: false,
          child: Column(
            children: [
              SizedBox(
                // the figure is drawn half again as tall as its size
                height: avatarSize * 1.5 + 12,
                child: Center(
                  child: AvatarPreview(
                    profile: draft,
                    size: avatarSize,
                    showBackgroundRing: false,
                  ),
                ),
              ),
              Expanded(
                child: _DressDrawer(
                  categories: categories,
                  selectedCategoryIndex: selectedCategoryIndex,
                  selectedCategory: selectedCategory,
                  currentIndex: _currentIndexFor(selectedCategory.key),
                  accentColor: accentColor,
                  draft: draft,
                  original: original,
                  isUnlocked: (index) =>
                      _isUnlocked(appState, selectedCategory, index),
                  onCategoryChanged: (index) {
                    setState(() => selectedCategoryIndex = index);
                  },
                  onItemTap: (index) {
                    if (!_isUnlocked(appState, selectedCategory, index)) {
                      _showLockedHint(selectedCategory, index);
                      return;
                    }
                    setState(() {
                      draft = _applyItem(draft, selectedCategory.key, index);
                    });
                  },
                  previewBuilder: (index) =>
                      _applyItem(draft, selectedCategory.key, index),
                  onReset: () => setState(() => draft = original),
                  onSave: _saveLook,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DressDrawer extends StatelessWidget {
  final List<AvatarPartCategory> categories;
  final int selectedCategoryIndex;
  final AvatarPartCategory selectedCategory;
  final int currentIndex;
  final Color accentColor;
  final AvatarProfile draft;
  final AvatarProfile original;
  final bool Function(int) isUnlocked;
  final ValueChanged<int> onCategoryChanged;
  final ValueChanged<int> onItemTap;
  final AvatarProfile Function(int) previewBuilder;
  final VoidCallback onReset;
  final VoidCallback onSave;

  const _DressDrawer({
    required this.categories,
    required this.selectedCategoryIndex,
    required this.selectedCategory,
    required this.currentIndex,
    required this.accentColor,
    required this.draft,
    required this.original,
    required this.isUnlocked,
    required this.onCategoryChanged,
    required this.onItemTap,
    required this.previewBuilder,
    required this.onReset,
    required this.onSave,
  });

  bool get hasChanges =>
      draft.toJson().toString() != original.toJson().toString();

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);
    final isDark = AppUI.isDark(context);
    final tileColor = isDark ? const Color(0xFF3A251C) : Colors.white;
    final mutedColor = isDark
        ? const Color(0xFF2A1A14).withValues(alpha: 0.82)
        : Colors.white.withValues(alpha: 0.74);

    final List<int> itemIndexes;
    if (selectedCategory.key == 'faceShape') {
      itemIndexes = AvatarCatalog.evolutionStages.map((s) => s.index).toList();
    } else {
      itemIndexes = List<int>.generate(selectedCategory.itemCount, (i) => i);
    }

    return Column(
      children: [
        if (categories.length > 1)
          SizedBox(
            height: 72,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 18),
              itemCount: categories.length,
              separatorBuilder: (_, _) => const SizedBox(width: 10),
              itemBuilder: (context, index) {
                final category = categories[index];
                final selected = index == selectedCategoryIndex;
                return GestureDetector(
                  onTap: () => onCategoryChanged(index),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    width: 66,
                    padding: const EdgeInsets.symmetric(vertical: 7),
                    decoration: BoxDecoration(
                      color: selected
                          ? accentColor.withValues(alpha: isDark ? 0.18 : 0.12)
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: selected
                            ? accentColor.withValues(alpha: 0.42)
                            : Colors.transparent,
                      ),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          category.icon,
                          color: selected ? accentColor : secondaryText,
                          size: 24,
                        ),
                        const SizedBox(height: 5),
                        Text(
                          category.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: selected ? accentColor : secondaryText,
                            fontSize: 11,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        if (categories.length > 1)
          Divider(height: 1, color: Theme.of(context).dividerColor),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 8),
          child: Text(
            selectedCategory.title,
            style: AppUI.cardTitleOf(context),
          ),
        ),
        Expanded(
          child: GridView.builder(
            padding: const EdgeInsets.fromLTRB(18, 0, 18, 12),
            itemCount: itemIndexes.length,
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 148,
              mainAxisSpacing: 16,
              crossAxisSpacing: 14,
              childAspectRatio: 0.78,
            ),
            itemBuilder: (context, gridIndex) {
              final index = itemIndexes[gridIndex];
              final unlocked = isUnlocked(index);
              final selected = index == currentIndex;
              final color =
                  selectedCategory.colors != null &&
                      gridIndex < selectedCategory.colors!.length
                  ? selectedCategory.colors![gridIndex]
                  : null;
              return GestureDetector(
                onTap: () => onItemTap(index),
                child: Column(
                  children: [
                    Expanded(
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 160),
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: selected ? tileColor : mutedColor,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: selected
                                ? accentColor
                                : Theme.of(
                                    context,
                                  ).dividerColor.withValues(alpha: 0.42),
                            width: selected ? 2 : 1,
                          ),
                          boxShadow: selected
                              ? [
                                  BoxShadow(
                                    color: Colors.black.withValues(
                                      alpha: isDark ? 0.30 : 0.15,
                                    ),
                                    blurRadius: 15,
                                    offset: const Offset(0, 7),
                                  ),
                                ]
                              : null,
                        ),
                        child: Stack(
                          children: [
                            Center(
                              child: color == null
                                  ? AvatarPreview(
                                      profile: previewBuilder(index),
                                      size: 58,
                                      showBackgroundRing: false,
                                    )
                                  : _ColorPreview(color: color),
                            ),
                            if (!unlocked)
                              Positioned.fill(
                                child: DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: Theme.of(
                                      context,
                                    ).cardColor.withValues(alpha: 0.62),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Icon(
                                    Icons.lock_outline,
                                    color: secondaryText,
                                    size: 20,
                                  ),
                                ),
                              ),
                            if (selected)
                              Positioned(
                                top: 3,
                                right: 3,
                                child: Icon(
                                  Icons.check_circle,
                                  color: accentColor,
                                  size: 18,
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      selectedCategory.labelFor(index),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: selected
                            ? accentColor
                            : unlocked
                            ? primaryText
                            : secondaryText,
                        fontSize: 11,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: Container(
            padding: const EdgeInsets.fromLTRB(18, 10, 18, 18),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor.withValues(alpha: 0.96),
            ),
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: hasChanges ? onReset : null,
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                    ),
                    child: const Text('取消預覽'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: hasChanges ? onSave : null,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: accentColor,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                    ),
                    child: const Text('套用角色'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ColorPreview extends StatelessWidget {
  final Color color;

  const _ColorPreview({required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 42,
      height: 42,
      decoration: BoxDecoration(
        color: color,
        shape: BoxShape.circle,
        border: Border.all(
          color: AppUI.isDark(context)
              ? Colors.white.withValues(alpha: 0.22)
              : Colors.black.withValues(alpha: 0.10),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.12),
            blurRadius: 8,
            offset: const Offset(0, 4),
          ),
        ],
      ),
    );
  }
}
