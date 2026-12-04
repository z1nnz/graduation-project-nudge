import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/character_catalog.dart';
import '../state/app_state.dart';
import '../widgets/npc_dialog.dart';
import '../widgets/player_avatar.dart';
import '../widgets/scene_room.dart';
import '../widgets/world_life.dart';

/// Pet house (J3), same scene as the Web's: walk to a pet to pick it, put a
/// treat in the bowl, pat it on the cushion, read the growth board. The
/// choice stays on this device; growth reads existing focus minutes; treats
/// and pats change no numbers.
class PetHousePage extends StatefulWidget {
  const PetHousePage({super.key, this.focusMinutes});

  /// Overrides the minutes read from [AppState] (tests).
  final int? focusMinutes;

  @override
  State<PetHousePage> createState() => _PetHousePageState();
}

class _Spot {
  const _Spot(this.tall, this.wide);
  final Rect tall, wide;
  Rect of(bool w) => w ? wide : tall;
}

// The house, bowl, cushion and board are painted into the room art.
const _spots = {
  'house': _Spot(
    Rect.fromLTWH(0.13, 0.32, 0.24, 0.19),
    Rect.fromLTWH(0.17, 0.34, 0.16, 0.23),
  ),
  'bowl': _Spot(
    Rect.fromLTWH(0.13, 0.78, 0.24, 0.09),
    Rect.fromLTWH(0.06, 0.74, 0.14, 0.12),
  ),
  'cushion': _Spot(
    Rect.fromLTWH(0.63, 0.78, 0.24, 0.09),
    Rect.fromLTWH(0.79, 0.73, 0.14, 0.13),
  ),
  'board': _Spot(
    Rect.fromLTWH(0.67, 0.25, 0.14, 0.25),
    Rect.fromLTWH(0.695, 0.29, 0.11, 0.28),
  ),
  'pick_owl': _Spot(
    Rect.fromLTWH(0.18, 0.58, 0.2, 0.11),
    Rect.fromLTWH(0.29, 0.6, 0.11, 0.17),
  ),
  'pick_fox': _Spot(
    Rect.fromLTWH(0.4, 0.58, 0.2, 0.11),
    Rect.fromLTWH(0.435, 0.6, 0.11, 0.17),
  ),
  'pick_slime': _Spot(
    Rect.fromLTWH(0.62, 0.58, 0.2, 0.11),
    Rect.fromLTWH(0.58, 0.6, 0.11, 0.17),
  ),
};

/// Where the chosen pet's feet rest (tall, wide).
const _petFeet = {
  'rest': (Offset(0.5, 0.69), Offset(0.49, 0.77)),
  'bowl': (Offset(0.42, 0.85), Offset(0.235, 0.84)),
  'cushion': (Offset(0.75, 0.825), Offset(0.86, 0.8)),
};

/// Where the player stands to use each object (tall, wide).
const _stand = {
  'house': (Offset(0.26, 0.59), Offset(0.25, 0.68)),
  'board': (Offset(0.7, 0.59), Offset(0.75, 0.68)),
  'bowl': (Offset(0.56, 0.95), Offset(0.34, 0.95)),
  'cushion': (Offset(0.56, 0.9), Offset(0.74, 0.92)),
  'pick_owl': (Offset(0.28, 0.82), Offset(0.345, 0.95)),
  'pick_fox': (Offset(0.5, 0.84), Offset(0.49, 0.96)),
  'pick_slime': (Offset(0.72, 0.82), Offset(0.635, 0.95)),
};

class _PetHousePageState extends State<PetHousePage> {
  PetSpecies? _choice;
  Offset _at = const Offset(0.5, 0.95);
  PlayerAnimation _anim = PlayerAnimation.idle;
  Duration _walk = Duration.zero;
  PetAnimation _petAnim = PetAnimation.idle;
  String _petAt = 'rest';
  String? _note;
  PetStage? _savedStage;

  @override
  void initState() {
    super.initState();
    PetChoiceStore.load().then(
      (c) => mounted ? setState(() => _choice = c) : null,
    );
  }

  int _minutes(BuildContext context) {
    if (widget.focusMinutes != null) return widget.focusMinutes!;
    final state = context.read<AppState>();
    return state.dailySummaries.fold<int>(0, (s, d) => s + d.focusMinutes);
  }

  bool get _still => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  /// The player walks below [id] first; the feature follows on arrival.
  Future<void> _walkTo(String id, bool wide) async {
    final (tallAt, wideAt) = _stand[id]!;
    final target = wide ? wideAt : tallAt;
    final d = (target - _at).distance;
    final ms = _still ? 0 : math.min(1400, (d / 0.32 * 1000).round());
    final dx = target.dx - _at.dx, dy = target.dy - _at.dy;
    setState(() {
      _walk = Duration(milliseconds: ms);
      _anim = ms == 0
          ? PlayerAnimation.idle
          : PlayerAnimation.walk(
              dx.abs() > dy.abs()
                  ? (dx > 0 ? AxisDirection.right : AxisDirection.left)
                  : (dy > 0 ? AxisDirection.down : AxisDirection.up),
            );
      _at = target;
    });
    if (ms > 0) await Future<void>.delayed(Duration(milliseconds: ms));
    if (mounted) setState(() => _anim = PlayerAnimation.idle);
  }

  void _choose(PetSpecies s) {
    PetChoiceStore.save(s);
    setState(() {
      _choice = s;
      _petAnim = PetAnimation.happy;
      _petAt = 'rest';
      _note = '${petNames[s]!.$1}成為你的寵物了！';
    });
  }

  SceneObject _obj(
    String id,
    String label,
    String hint,
    Future<void> Function(BuildContext, bool) act,
  ) => SceneObject(
    id: id,
    label: label,
    hint: hint,
    signBelow: id != 'house' && id != 'board',
    rect: _spots[id]!.tall,
    onTap: (c, room) async {
      final wide =
          MediaQuery.sizeOf(c).width >= 840 &&
          MediaQuery.sizeOf(c).width /
                  math.max(1, MediaQuery.sizeOf(c).height) >=
              1.05;
      await _walkTo(id, wide);
      if (c.mounted) await act(c, wide);
    },
  );

  @override
  Widget build(BuildContext context) {
    final minutes = _minutes(context);
    final stage = petStageFor(minutes);
    if (stage != _savedStage) {
      _savedStage = stage;
      PetStageCache.save(stage);
    }
    final name = _choice == null ? null : petNames[_choice]!.$1;
    return Scaffold(
      body: SceneRoom(
        art: 'assets/scenes/pet_house/room_tall.webp',
        title: '寵物小屋',
        npc: GameCharacters.sprout,
        npcAt: const Offset(0.84, 0.6),
        greeting: () => [
          name == null ? '這三個小傢伙在等一個家，走過去看看誰跟你最合得來？' : '$name今天也很有精神！',
        ],
        tips: const ['點心只是一起玩，不會改變任何數字。', '專注分鐘累積起來，寵物就會慢慢長大。'],
        objects: [
          if (_choice == null)
            for (final s in PetSpecies.values)
              _obj('pick_${s.name}', petNames[s]!.$1, '就是牠了嗎？', (c, _) async {
                setState(() => _anim = PlayerAnimation.wave);
                await NpcDialog.show(
                  c,
                  speaker: GameCharacters.sprout,
                  lines: ['${petNames[s]!.$1}歪著頭看你，好像在問「要帶我回家嗎？」'],
                  actions: [
                    NpcDialogAction('帶${petNames[s]!.$1}回家', () => _choose(s)),
                  ],
                );
              }),
          _obj('bowl', '飯碗', '放一塊點心', (c, _) async {
            if (_choice == null) {
              setState(() => _note = '先選一隻寵物，牠才會來吃點心喔。');
              return;
            }
            setState(() {
              _anim = PlayerAnimation.snack;
              _petAt = 'bowl';
              _petAnim = PetAnimation.happy;
              _note = '喀滋喀滋！點心只是互動，不會改變任何數字。';
            });
          }),
          _obj('cushion', '坐墊', '摸摸牠', (c, _) async {
            if (_choice == null) {
              setState(() => _note = '坐墊上還沒有人，先挑一隻寵物吧。');
              return;
            }
            setState(() {
              _anim = PlayerAnimation.sit;
              _petAt = 'cushion';
              _petAnim = PetAnimation.cuddle;
              _note = '牠蹭了蹭你的手。';
            });
          }),
          _obj('board', '成長板', '牠長大了多少', (c, _) async {
            setState(() => _anim = PlayerAnimation.think);
            await Navigator.of(c).push<void>(
              MaterialPageRoute(
                builder: (_) => _GrowthBoard(
                  species: _choice ?? PetSpecies.owl,
                  minutes: minutes,
                ),
              ),
            );
          }),
          _obj('house', '寵物屋', '換一隻寵物', (c, _) async {
            if (name == null) {
              setState(() => _note = '先在地毯上挑一隻吧！');
              return;
            }
            await NpcDialog.show(
              c,
              speaker: GameCharacters.sprout,
              lines: ['這是$name的家。想換一隻陪你嗎？'],
              actions: [
                for (final s in PetSpecies.values)
                  if (s != _choice)
                    NpcDialogAction('換成${petNames[s]!.$1}', () => _choose(s)),
              ],
            );
          }),
        ],
        wide: SceneWideLayout(
          art: 'assets/scenes/pet_house/room_wide.webp',
          npcAt: const Offset(0.88, 0.7),
          rects: {for (final e in _spots.entries) e.key: e.value.wide},
        ),
        overlay: (context, art, wide) => _overlay(art, wide, stage),
        footer: _note == null
            ? null
            : Semantics(
                liveRegion: true,
                child: Container(
                  key: const Key('pet-house-note'),
                  padding: const EdgeInsets.all(10),
                  color: const Color(0xEEF6E7C8),
                  child: Text(_note!, textAlign: TextAlign.center),
                ),
              ),
      ),
    );
  }

  List<Widget> _overlay(Rect art, bool wide, PetStage stage) {
    final petSize = art.width * (wide ? 0.17 : 0.34);
    Offset feet(PetSpecies s) {
      if (_choice == s) {
        final (tallAt, wideAt) = _petFeet[_petAt]!;
        return wide ? wideAt : tallAt;
      }
      return _spots['pick_${s.name}']!.of(wide).bottomCenter;
    }

    final player = Offset(
      art.left + _at.dx * art.width,
      art.top + _at.dy * art.height,
    );
    final ps = (art.width / 400).roundToDouble().clamp(2.0, 3.0);
    return [
      for (final s in PetSpecies.values)
        if (_choice == null || _choice == s)
          Positioned(
            left: art.left + feet(s).dx * art.width - petSize / 2,
            top: art.top + feet(s).dy * art.height - petSize * petFeetAt,
            child: IgnorePointer(
              child: PetSprite(
                key: Key('pet-${s.name}'),
                species: s,
                stage: stage,
                animation: _choice == s ? _petAnim : PetAnimation.idle,
                size: petSize,
                onEnd: () => setState(() => _petAnim = PetAnimation.idle),
              ),
            ),
          ),
      AnimatedPositioned(
        key: const Key('pet-house-player'),
        duration: _walk,
        left: player.dx - companionHeight * ps / 2,
        top: player.dy - companionHeight * ps,
        child: IgnorePointer(
          child: CompanionActor(animation: _anim, size: companionHeight * ps),
        ),
      ),
    ];
  }
}

class _GrowthBoard extends StatelessWidget {
  const _GrowthBoard({required this.species, required this.minutes});
  final PetSpecies species;
  final int minutes;

  @override
  Widget build(BuildContext context) {
    final stage = petStageFor(minutes);
    final next = petMinutesToNext(minutes);
    final names = petNames[species]!.$2;
    return Scaffold(
      appBar: AppBar(title: const Text('成長板')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          for (final st in PetStage.values)
            Opacity(
              opacity: st.index <= stage.index ? 1 : 0.45,
              child: ListTile(
                leading: PetSprite(species: species, stage: st, size: 72),
                title: Text(names[st.index]),
                trailing: Text(switch (st) {
                  PetStage.baby => '一開始',
                  PetStage.teen => '專注 $petTeenMinutes 分',
                  PetStage.adult => '專注 $petAdultMinutes 分',
                }),
              ),
            ),
          Text(
            next == 0
                ? '專注共 $minutes 分鐘，已經長到最大了！'
                : '專注共 $minutes 分鐘，再 $next 分鐘長大。',
            key: const Key('pet-growth-text'),
          ),
        ],
      ),
    );
  }
}
