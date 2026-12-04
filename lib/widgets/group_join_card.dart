import 'package:flutter/material.dart';

import '../state/app_state.dart';
import '../theme/app_ui.dart';

String _plain(Object error) =>
    error.toString().replaceFirst(RegExp(r'^(Bad state|Exception): '), '');

/// Group invitations waiting for you, and joining an invited group by its ID.
class GroupJoinCard extends StatefulWidget {
  final AppState appState;
  final Color accentColor;

  const GroupJoinCard({
    super.key,
    required this.appState,
    required this.accentColor,
  });

  @override
  State<GroupJoinCard> createState() => _GroupJoinCardState();
}

class _GroupJoinCardState extends State<GroupJoinCard> {
  final TextEditingController _idController = TextEditingController();
  bool _isJoining = false;

  @override
  void dispose() {
    _idController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Card(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(
                  Icons.group_add_outlined,
                  color: AppUI.blue,
                  size: 28,
                ),
                const SizedBox(width: 8),
                Text(
                  '加入團體',
                  style: TextStyle(
                    color: primaryText,
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              '先請團主用你的 Nudge ID 送出邀請，再從這裡加入。加入後看得到團體的挑戰和共讀時段。',
              style: TextStyle(
                color: secondaryText,
                fontSize: 12,
                height: 1.45,
              ),
            ),
            if (widget.appState.incomingGroupRequests.isNotEmpty) ...[
              const SizedBox(height: 14),
              Text(
                '收到的團體邀請',
                style: TextStyle(
                  color: primaryText,
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              ...widget.appState.incomingGroupRequests.map((request) {
                final requestId = request['id'] as String? ?? '';
                final sender = request['senderNickname'] as String? ?? '團體管理者';
                final invitedGroupName =
                    request['groupName'] as String? ?? '自律小組';
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: widget.accentColor.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: widget.accentColor.withValues(alpha: 0.18),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          '$sender 邀請你加入「$invitedGroupName」',
                          style: TextStyle(color: primaryText, fontSize: 12),
                        ),
                      ),
                      TextButton(
                        onPressed: requestId.isEmpty
                            ? null
                            : () => widget.appState.declineGroupRequest(
                                requestId,
                              ),
                        child: const Text('拒絕'),
                      ),
                      FilledButton(
                        onPressed: requestId.isEmpty
                            ? null
                            : () async {
                                final messenger = ScaffoldMessenger.of(context);
                                try {
                                  await widget.appState.approveGroupRequest(
                                    request,
                                  );
                                  messenger.showSnackBar(
                                    SnackBar(
                                      content: Text('已加入「$invitedGroupName」'),
                                    ),
                                  );
                                } catch (error) {
                                  messenger.showSnackBar(
                                    SnackBar(
                                      content: Text('加入失敗：${_plain(error)}'),
                                    ),
                                  );
                                }
                              },
                        child: const Text('加入'),
                      ),
                    ],
                  ),
                );
              }),
            ],
            const SizedBox(height: 14),
            TextField(
              controller: _idController,
              decoration: const InputDecoration(
                hintText: '團體 ID，例如 GRP-88921',
                prefixIcon: Icon(Icons.vpn_key),
              ),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: _isJoining
                    ? null
                    : () async {
                        final id = _idController.text.trim();
                        if (id.isEmpty) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('請輸入團體 ID')),
                          );
                          return;
                        }
                        final messenger = ScaffoldMessenger.of(context);
                        setState(() => _isJoining = true);
                        try {
                          await widget.appState.joinGroup(id);
                          messenger.showSnackBar(
                            SnackBar(content: Text('已加入團體 $id')),
                          );
                        } catch (e) {
                          messenger.showSnackBar(
                            SnackBar(content: Text('加入失敗：${_plain(e)}')),
                          );
                        } finally {
                          if (mounted) setState(() => _isJoining = false);
                        }
                      },
                style: OutlinedButton.styleFrom(
                  foregroundColor: widget.accentColor,
                  side: BorderSide(color: widget.accentColor),
                ),
                child: const Text('加入'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
