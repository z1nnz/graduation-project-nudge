import 'package:flutter/material.dart';

import '../models/character_catalog.dart';
import '../widgets/living_world/living_scene_banner.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/avatar_profile.dart';
import '../models/friend_request.dart';
import '../models/social_friend_profile.dart';
import '../models/study_room_models.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';
import '../widgets/avatar_preview.dart';
import 'friend_public_profile_page.dart';

class AddFriendPage extends StatefulWidget {
  const AddFriendPage({super.key});

  @override
  State<AddFriendPage> createState() => _AddFriendPageState();
}

class _AddFriendPageState extends State<AddFriendPage> {
  final TextEditingController _idController = TextEditingController();
  SocialFriendProfile? _candidate;
  bool _searched = false;
  int _postedInvitations = 0;
  bool _sending = false;

  @override
  void dispose() {
    _idController.dispose();
    super.dispose();
  }

  bool _searching = false;

  Future<void> _search(AppState appState) async {
    final query = _idController.text.trim();
    if (query.isEmpty || _searching) return;
    setState(() {
      _searched = true;
      _searching = true;
      _candidate = null;
    });

    try {
      final candidate = await appState.searchFriendByNudgeId(query);
      if (!mounted) return;
      setState(() {
        _candidate = candidate;
      });
    } catch (e) {
      debugPrint('Search error: $e');
    } finally {
      if (mounted) setState(() => _searching = false);
    }
  }

  Future<void> _sendRequest(AppState appState) async {
    final candidate = _candidate;
    if (candidate == null || _sending) return;
    _sending = true;
    try {
      await appState.sendFriendRequest(candidate);
      if (!mounted) return;
      setState(() => _postedInvitations++);
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('已送出好友邀請給 ${candidate.name}')));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('邀請送不出去，請稍後再試')));
    } finally {
      _sending = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);
    final accentColor = GamePalette.copper;

    return Scaffold(
      backgroundColor: AppUI.scaffoldBackgroundOf(context),
      appBar: AppBar(title: const Text('加入好友')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppUI.pagePadding,
          8,
          AppUI.pagePadding,
          28,
        ),
        children: [
          LivingSceneBanner(
            art: 'assets/scenes/town_plaza/plaza.webp',
            aspect: 1.5,
            title: '好友邀請郵筒',
            characterSize: 80,
            home: const Offset(.48, .84),
            showSceneTitle: false,
            npc: GameCharacters.letty,
            npcAt: const Offset(0.72, 0.5),
            npcLine: '把邀請投進郵筒，對方同意後才會成為好友。',
            spots: const [
              LivingSpot(
                id: 'mailbox',
                label: '郵筒',
                rect: Rect.fromLTWH(0.81, 0.26, 0.12, 0.18),
                tallRect: Rect.fromLTWH(0.74, 0.14, 0.12, 0.1),
                revealsBelow: true,
                change: LivingChange.open,
                line: '輸入好友的 ID 或掃描 QR 碼，邀請就會投進這個郵筒。',
              ),
            ],
            objects: [
              if (_postedInvitations > 0)
                TweenAnimationBuilder<double>(
                  key: ValueKey(_postedInvitations),
                  tween: Tween(begin: 0, end: 1),
                  duration: MediaQuery.disableAnimationsOf(context)
                      ? Duration.zero
                      : const Duration(milliseconds: 400),
                  builder: (context, progress, child) => Transform.translate(
                    offset: Offset(-70 * (1 - progress), -22 * (1 - progress)),
                    child: Opacity(opacity: progress, child: child),
                  ),
                  child: Semantics(
                    label: '邀請卡已投入郵筒',
                    child: const GameChip(label: '已寄出', tone: GameTone.gold),
                  ),
                ),
            ],
          ),
          const SizedBox(height: AppUI.sectionGap),
          _SearchByIdCard(
            controller: _idController,
            candidate: _candidate,
            searched: _searched,
            searching: _searching,
            accentColor: accentColor,
            primaryText: primaryText,
            secondaryText: secondaryText,
            onSearch: () => _search(appState),
            onSendRequest: () => _sendRequest(appState),
            onScannerTap: () {
              final messenger = ScaffoldMessenger.of(context);
              var scanned = false;
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => Scaffold(
                    appBar: AppBar(title: const Text('掃描好友 QR 碼')),
                    body: FriendQrScanner(
                      onDetect: (capture) {
                        if (scanned || !context.mounted) return;
                        final code = capture.barcodes
                            .map((barcode) => barcode.rawValue?.trim())
                            .whereType<String>()
                            .where((value) => value.isNotEmpty)
                            .firstOrNull;
                        if (code == null) return;
                        scanned = true;
                        Navigator.pop(context, code);
                      },
                    ),
                  ),
                ),
              ).then((result) async {
                if (result != null && result is String) {
                  final candidate = await appState.searchFriendFromInvite(
                    result,
                  );
                  if (!mounted) return;
                  if (candidate != null) {
                    setState(() {
                      _searched = true;
                      _candidate = candidate;
                      _idController.text = candidate.nudgeId;
                    });
                  } else {
                    messenger.showSnackBar(
                      const SnackBar(content: Text('無效的邀請連結或找不到該使用者')),
                    );
                  }
                }
              });
            },
          ),
          const SizedBox(height: AppUI.sectionGap),
          _RequestSection(
            title: '收到的邀請',
            emptyText: '目前沒有新的好友邀請。',
            requests: appState.incomingFriendRequests,
            accentColor: accentColor,
            primaryText: primaryText,
            secondaryText: secondaryText,
            onAccept: appState.acceptFriendRequest,
            onDecline: appState.declineFriendRequest,
          ),
          const SizedBox(height: AppUI.sectionGap),
          _RequestSection(
            title: '已送出的邀請',
            emptyText: '還沒有送出的邀請。',
            requests: appState.outgoingFriendRequests,
            accentColor: GamePalette.copper,
            primaryText: primaryText,
            secondaryText: secondaryText,
          ),
          const SizedBox(height: AppUI.sectionGap),
          _MyFriendCodeCard(
            nudgeId: appState.myNudgeId,
            accentColor: accentColor,
          ),
          const SizedBox(height: AppUI.sectionGap),
        ],
      ),
    );
  }
}

class _MyFriendCodeCard extends StatelessWidget {
  final String nudgeId;
  final Color accentColor;

  const _MyFriendCodeCard({required this.nudgeId, required this.accentColor});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: AppUI.heroGradient(accentColor),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            '我的好友 ID',
            style: TextStyle(
              color: Colors.white70,
              fontSize: 13,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Expanded(
                child: SelectableText(
                  nudgeId,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 28,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.5,
                  ),
                ),
              ),
              if (nudgeId.isNotEmpty)
                QrImageView(
                  data: nudgeId,
                  size: 88,
                  backgroundColor: Colors.white,
                ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: _HeroActionButton(
                  icon: Icons.copy_rounded,
                  label: '複製 ID',
                  onTap: () {
                    Clipboard.setData(ClipboardData(text: nudgeId));
                    ScaffoldMessenger.of(
                      context,
                    ).showSnackBar(SnackBar(content: Text('已複製 $nudgeId')));
                  },
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _HeroActionButton(
                  icon: Icons.qr_code_2_rounded,
                  label: '出示 QR',
                  onTap: () {
                    if (nudgeId.isEmpty) return;
                    showDialog<void>(
                      context: context,
                      builder: (_) => AlertDialog(
                        title: const Text('我的好友 QR 碼'),
                        content: SizedBox.square(
                          dimension: 220,
                          child: QrImageView(
                            data: nudgeId,
                            backgroundColor: Colors.white,
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _HeroActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _HeroActionButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return OutlinedButton.icon(
      onPressed: onTap,
      style: OutlinedButton.styleFrom(
        foregroundColor: Colors.white,
        side: BorderSide(color: Colors.white.withValues(alpha: 0.55)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        padding: const EdgeInsets.symmetric(vertical: 12),
      ),
      icon: Icon(icon, size: 18),
      label: Text(label),
    );
  }
}

/// The camera view, with a way back in when the camera cannot be opened.
class FriendQrScanner extends StatefulWidget {
  const FriendQrScanner({super.key, required this.onDetect});

  final void Function(BarcodeCapture capture) onDetect;

  @override
  State<FriendQrScanner> createState() => _FriendQrScannerState();
}

class _FriendQrScannerState extends State<FriendQrScanner> {
  int _attempt = 0;

  @override
  Widget build(BuildContext context) => MobileScanner(
    key: ValueKey(_attempt),
    onDetect: widget.onDetect,
    errorBuilder: (context, error) => CameraProblem(
      denied: error.errorCode == MobileScannerErrorCode.permissionDenied,
      onRetry: () => setState(() => _attempt++),
    ),
  );
}

class CameraProblem extends StatelessWidget {
  const CameraProblem({super.key, required this.denied, required this.onRetry});

  final bool denied;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final openSettings =
        denied && Theme.of(context).platform == TargetPlatform.iOS;
    return ColoredBox(
      color: AppUI.scaffoldBackgroundOf(context),
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.no_photography_outlined,
                size: 56,
                color: AppUI.textSecondaryOf(context),
              ),
              const SizedBox(height: 16),
              Text(
                denied ? '還不能使用相機' : '相機打不開',
                style: TextStyle(
                  color: AppUI.textPrimaryOf(context),
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                denied
                    ? '掃描 QR 碼需要相機。請到手機的「設定」找到 Nudge，把「相機」打開，再回來按重試。'
                    : '請關掉正在使用相機的其他 App，再按重試。',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: AppUI.textSecondaryOf(context),
                  fontSize: 15,
                  height: 1.6,
                ),
              ),
              const SizedBox(height: 20),
              if (openSettings) ...[
                FilledButton(
                  onPressed: () => launchUrl(Uri.parse('app-settings:')),
                  child: const Text('前往設定'),
                ),
                const SizedBox(height: 8),
              ],
              OutlinedButton(onPressed: onRetry, child: const Text('重試')),
              TextButton(
                onPressed: () => Navigator.maybePop(context),
                child: const Text('改用 ID 加好友'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SearchByIdCard extends StatelessWidget {
  final TextEditingController controller;
  final SocialFriendProfile? candidate;
  final bool searched;
  final bool searching;
  final Color accentColor;
  final Color primaryText;
  final Color secondaryText;
  final VoidCallback onSearch;
  final VoidCallback onSendRequest;
  final VoidCallback onScannerTap;

  const _SearchByIdCard({
    required this.controller,
    required this.candidate,
    required this.searched,
    required this.searching,
    required this.accentColor,
    required this.primaryText,
    required this.secondaryText,
    required this.onSearch,
    required this.onSendRequest,
    required this.onScannerTap,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '用 ID 加好友',
            style: TextStyle(
              color: primaryText,
              fontSize: 18,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            '輸入對方的 Nudge ID，或掃描好友 QR 碼',
            style: TextStyle(color: secondaryText, fontSize: 13, height: 1.4),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: controller,
            textCapitalization: TextCapitalization.characters,
            textInputAction: TextInputAction.search,
            // Keeps the search button above the keyboard.
            scrollPadding: const EdgeInsets.fromLTRB(20, 20, 20, 110),
            decoration: InputDecoration(
              hintText: '例如 NDG-MINA01',
              prefixIcon: const Icon(Icons.badge_outlined),
              suffixIcon: IconButton(
                onPressed: onSearch,
                icon: const Icon(Icons.search_rounded),
              ),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(18),
              ),
            ),
            onSubmitted: (_) => onSearch(),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: searching ? null : onSearch,
                  icon: searching
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Icon(Icons.person_search_rounded),
                  label: Text(searching ? '搜尋中...' : '搜尋 ID'),
                  style: FilledButton.styleFrom(
                    backgroundColor: accentColor,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 13),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              IconButton.filledTonal(
                onPressed: onScannerTap,
                icon: const Icon(Icons.qr_code_scanner_rounded),
              ),
            ],
          ),
          if (candidate != null) ...[
            const SizedBox(height: 14),
            _CandidateCard(candidate: candidate!, onSendRequest: onSendRequest),
          ] else if (searched && !searching) ...[
            const SizedBox(height: 14),
            _EmptyNotice(
              icon: Icons.search_off_rounded,
              text: '目前找不到這個 ID。請確認對方已登入並完成公開名片同步。',
            ),
          ],
        ],
      ),
    );
  }
}

class _CandidateCard extends StatelessWidget {
  final SocialFriendProfile candidate;
  final VoidCallback onSendRequest;

  const _CandidateCard({required this.candidate, required this.onSendRequest});

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    final isFriend = appState.socialFriends.any((f) => f.id == candidate.id);
    final incoming = appState.incomingFriendRequests
        .where(
          (req) =>
              req.id.contains(candidate.id) ||
              req.nudgeId.toUpperCase() == candidate.nudgeId.toUpperCase(),
        )
        .toList();
    final hasIncoming = incoming.isNotEmpty;
    final outgoing = appState.outgoingFriendRequests
        .where(
          (req) =>
              req.id.contains(candidate.id) ||
              req.nudgeId.toUpperCase() == candidate.nudgeId.toUpperCase(),
        )
        .toList();
    final hasOutgoing = outgoing.isNotEmpty;

    Widget actionWidget;
    if (isFriend) {
      actionWidget = const Text(
        '已是好友',
        style: TextStyle(
          color: Colors.green,
          fontWeight: FontWeight.bold,
          fontSize: 14,
        ),
      );
    } else if (hasOutgoing) {
      actionWidget = Text(
        '已邀請',
        style: TextStyle(
          color: GamePalette.copper,
          fontWeight: FontWeight.bold,
          fontSize: 14,
        ),
      );
    } else if (hasIncoming) {
      actionWidget = FilledButton(
        onPressed: () => appState.acceptFriendRequest(incoming.first.id),
        style: FilledButton.styleFrom(backgroundColor: Colors.green),
        child: const Text('接受'),
      );
    } else {
      actionWidget = FilledButton(
        onPressed: onSendRequest,
        child: const Text('邀請'),
      );
    }

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => FriendPublicProfilePage(
                friendId: candidate.id,
                name: candidate.name,
                signature: candidate.signature,
                todayFocusSeconds: candidate.todayFocusSeconds,
                isStudying: candidate.isStudying,
                avatarColor: candidate.avatarColor,
                avatarProfile: candidate.avatarProfile,
                memberStatus: candidate.isStudying
                    ? StudyMemberStatus.studying
                    : StudyMemberStatus.offline,
              ),
            ),
          );
        },
        child: Ink(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppUI.isDark(context)
                ? Colors.white.withValues(alpha: 0.06)
                : const Color(0xFFF8FAFC),
            borderRadius: BorderRadius.circular(18),
          ),
          child: Row(
            children: [
              AvatarPreview(
                profile: candidate.avatarProfile ?? AvatarProfile.initial(),
                size: 58,
                showBackgroundRing: true,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      candidate.name,
                      style: TextStyle(
                        color: primaryText,
                        fontSize: 16,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      candidate.nudgeId,
                      style: TextStyle(
                        color: secondaryText,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      candidate.signature,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: secondaryText, fontSize: 12),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              actionWidget,
            ],
          ),
        ),
      ),
    );
  }
}

class _RequestSection extends StatelessWidget {
  final String title;
  final String emptyText;
  final List<FriendRequest> requests;
  final Color accentColor;
  final Color primaryText;
  final Color secondaryText;
  final Future<void> Function(String requestId)? onAccept;
  final Future<void> Function(String requestId)? onDecline;

  const _RequestSection({
    required this.title,
    required this.emptyText,
    required this.requests,
    required this.accentColor,
    required this.primaryText,
    required this.secondaryText,
    this.onAccept,
    this.onDecline,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: TextStyle(
              color: primaryText,
              fontSize: 18,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 12),
          if (requests.isEmpty)
            _EmptyNotice(icon: Icons.inbox_outlined, text: emptyText)
          else
            ...requests.map(
              (request) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _RequestTile(
                  request: request,
                  accentColor: accentColor,
                  onAccept: onAccept,
                  onDecline: onDecline,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _RequestTile extends StatelessWidget {
  final FriendRequest request;
  final Color accentColor;
  final Future<void> Function(String requestId)? onAccept;
  final Future<void> Function(String requestId)? onDecline;

  const _RequestTile({
    required this.request,
    required this.accentColor,
    this.onAccept,
    this.onDecline,
  });

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);
    final canRespond = onAccept != null && onDecline != null;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: () {
          final parts = request.id.split('_');
          final targetUid = request.direction == FriendRequestDirection.incoming
              ? (parts.length > 1 ? parts[1] : request.id)
              : (parts.length > 2 ? parts[2] : request.id);
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => FriendPublicProfilePage(
                friendId: targetUid,
                name: request.name,
                signature: request.signature,
                todayFocusSeconds: 0,
                isStudying: false,
                avatarColor: accentColor,
                memberStatus: StudyMemberStatus.offline,
              ),
            ),
          );
        },
        child: Ink(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: accentColor.withValues(
              alpha: AppUI.isDark(context) ? 0.14 : 0.08,
            ),
            borderRadius: BorderRadius.circular(18),
          ),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: accentColor.withValues(alpha: 0.18),
                child: Icon(Icons.person_rounded, color: accentColor),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      request.name,
                      style: TextStyle(
                        color: primaryText,
                        fontSize: 15,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${request.nudgeId} · ${request.signature}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(color: secondaryText, fontSize: 12),
                    ),
                  ],
                ),
              ),
              if (canRespond) ...[
                IconButton(
                  onPressed: () => onDecline!(request.id),
                  icon: const Icon(Icons.close_rounded),
                ),
                IconButton.filled(
                  onPressed: () => onAccept!(request.id),
                  icon: const Icon(Icons.check_rounded),
                ),
              ] else
                _StatusPill(text: '等待回覆', color: accentColor),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  final String text;
  final Color color;

  const _StatusPill({required this.text, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontSize: 12,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _EmptyNotice extends StatelessWidget {
  final IconData icon;
  final String text;

  const _EmptyNotice({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, color: AppUI.textSecondaryOf(context), size: 20),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: TextStyle(
              color: AppUI.textSecondaryOf(context),
              fontSize: 13,
              height: 1.4,
            ),
          ),
        ),
      ],
    );
  }
}
