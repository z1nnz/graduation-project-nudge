import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';

import '../widgets/living_world/living_scene_banner.dart';
import 'package:provider/provider.dart';
import '../models/social_encouragement_record.dart';
import '../state/app_state.dart';
import '../services/friend_mail_service.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';

class EncouragementPage extends StatefulWidget {
  const EncouragementPage({super.key}) : _received = null;
  const EncouragementPage.received({super.key}) : _received = true;
  const EncouragementPage._(this._received);

  final bool? _received;

  @override
  State<EncouragementPage> createState() => _EncouragementPageState();
}

class _EncouragementPageState extends State<EncouragementPage> {
  Future<List<SocialEncouragementRecord>>? _mail;
  String? _mailFor;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final id = context.watch<AppState>().currentUser?.id;
    if (id == _mailFor || Firebase.apps.isEmpty) return;
    _mailFor = id;
    _mail = id == null ? null : _fetch();
  }

  Future<List<SocialEncouragementRecord>> _fetch() =>
      FriendMailService.list(received: widget._received != false);

  void _reload() => setState(() => _mail = _fetch());

  String _formatRelativeTime(String createdAt) {
    final time = DateTime.tryParse(createdAt);
    if (time == null) return '剛剛';

    final diff = DateTime.now().difference(time);

    if (diff.inMinutes < 1) return '剛剛';
    if (diff.inHours < 1) return '${diff.inMinutes} 分鐘前';
    if (diff.inDays < 1) return '${diff.inHours} 小時前';
    return '${diff.inDays} 天前';
  }

  bool _isSameDay(DateTime a, DateTime b) {
    return a.year == b.year && a.month == b.month && a.day == b.day;
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    return FutureBuilder<List<SocialEncouragementRecord>>(
      key: ValueKey(_mailFor),
      future: _mail,
      builder: (context, snapshot) {
        final local =
            appState.socialEncouragementRecords
                .where(
                  (record) => widget._received != false
                      ? record.toFriendId == 'me'
                      : record.toFriendId != 'me' &&
                            record.fromName == appState.profileNickname,
                )
                .toList()
              ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
        return _body(
          context,
          entries: _mailFor == null ? local : snapshot.data ?? const [],
          loading: snapshot.connectionState == ConnectionState.waiting,
          failed: snapshot.hasError,
        );
      },
    );
  }

  Widget _body(
    BuildContext context, {
    required List<SocialEncouragementRecord> entries,
    required bool loading,
    required bool failed,
  }) {
    final readingReceived = widget._received;
    if (readingReceived == null) {
      void open(bool incoming) => Navigator.of(context).push<void>(
        MaterialPageRoute(builder: (_) => EncouragementPage._(incoming)),
      );
      return Scaffold(
        appBar: AppBar(title: const Text('鼓勵郵筒')),
        body: LivingSceneBanner(
          art: 'assets/scenes/post_office/post_office.webp',
          aspect: 1.5,
          tallArt: 'assets/scenes/post_office/post_office_tall.webp',
          tallHome: const Offset(.46, .83),
          title: '鼓勵郵筒',
          fillViewport: true,
          showSceneTitle: false,
          characterSize: 148,
          overlay: _IncomingBubbles(records: entries.take(3).toList()),
          spots: [
            LivingSpot(
              id: 'received-mail',
              label: '收到的鼓勵',
              rect: const Rect.fromLTWH(.08, .32, .35, .29),
              tallRect: const Rect.fromLTWH(.05, .22, .35, .30),
              change: LivingChange.rise,
              onArrive: () => open(true),
            ),
            LivingSpot(
              id: 'sent-mail',
              label: '送出的鼓勵',
              rect: const Rect.fromLTWH(.54, .53, .36, .23),
              tallRect: const Rect.fromLTWH(.67, .41, .32, .15),
              change: LivingChange.open,
              onArrive: () => open(false),
            ),
          ],
        ),
      );
    }

    final title = readingReceived ? '收到的鼓勵' : '送出的鼓勵';
    final today = entries.where((record) {
      final at = DateTime.tryParse(record.createdAt)?.toLocal();
      return at != null && _isSameDay(at, DateTime.now());
    }).length;
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          if (_mailFor != null)
            IconButton(
              onPressed: loading ? null : _reload,
              tooltip: '重新整理',
              icon: const Icon(Icons.refresh_rounded),
            ),
        ],
      ),
      body: GameBackground(
        child: ListView.separated(
          padding: const EdgeInsets.all(AppUI.pagePadding),
          itemCount: entries.isEmpty || loading || failed
              ? 2
              : entries.length + 1,
          separatorBuilder: (_, _) => const Divider(height: 1),
          itemBuilder: (context, index) {
            if (index == 0) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Text(
                  '今天 ${readingReceived ? '收到' : '送出'} $today 封',
                  style: AppUI.sectionTitleOf(context),
                ),
              );
            }
            if (loading) {
              return const Center(
                child: Padding(
                  padding: EdgeInsets.all(18),
                  child: CircularProgressIndicator(),
                ),
              );
            }
            if (failed) {
              return ListTile(
                title: const Text('暫時讀不到郵件。'),
                trailing: TextButton(
                  onPressed: _reload,
                  child: const Text('重試'),
                ),
              );
            }
            if (entries.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Text(readingReceived ? '郵筒現在是空的。' : '還沒寄出鼓勵。'),
              );
            }
            final entry = entries[index - 1];
            return ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(
                readingReceived
                    ? Icons.mail_outline_rounded
                    : Icons.outbox_outlined,
                color: GamePalette.accentOf(context),
              ),
              title: Text(entry.type),
              subtitle: Text(
                readingReceived ? entry.fromName : '給 ${entry.toFriendName}',
              ),
              trailing: Text(_formatRelativeTime(entry.createdAt)),
            );
          },
        ),
      ),
    );
  }
}

class _IncomingBubbles extends StatelessWidget {
  const _IncomingBubbles({required this.records});

  final List<SocialEncouragementRecord> records;

  @override
  Widget build(BuildContext context) {
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    return LayoutBuilder(
      builder: (context, box) => Stack(
        children: [
          for (final (index, entry) in records.indexed)
            Positioned(
              top: box.maxHeight * (.05 + index * .065),
              left: 12,
              right: 12,
              child: Align(
                alignment: Alignment(index.isEven ? -0.7 : 0.68, 0),
                child: TweenAnimationBuilder<double>(
                  tween: Tween(
                    begin: reduceMotion ? 0 : box.maxWidth * .28,
                    end: 0,
                  ),
                  duration: Duration(
                    milliseconds: reduceMotion ? 0 : 1700 + index * 400,
                  ),
                  curve: Curves.easeOutCubic,
                  builder: (_, offset, child) => Transform.translate(
                    offset: Offset(index.isEven ? offset : -offset, 0),
                    child: child,
                  ),
                  child: Container(
                    constraints: BoxConstraints(maxWidth: box.maxWidth * .72),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: GamePalette.woodDeep,
                      border: Border.all(color: GamePalette.gold),
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Text(
                      '${entry.fromName}：${entry.type}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: GamePalette.inkLight),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
