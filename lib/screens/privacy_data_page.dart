import 'dart:async';

import '../widgets/game_seal_dialog.dart';
import '../theme/game_ui.dart';
import '../widgets/game_facility_scene.dart';
import '../widgets/game_studio_scene.dart';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/privacy_data_request.dart';
import '../models/task_model.dart';
import '../services/cloud_privacy_data_gateway.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../utils/client_ids.dart';

class PrivacyDataPage extends StatelessWidget {
  const PrivacyDataPage({super.key, this.dataGateway, this.identityChanges});
  final CloudPrivacyDataGateway? dataGateway;
  final Stream<String?>? identityChanges;

  String _formatAcceptedAt(DateTime? value) {
    if (value == null) return '尚未同意';
    final month = value.month.toString().padLeft(2, '0');
    final day = value.day.toString().padLeft(2, '0');
    final hour = value.hour.toString().padLeft(2, '0');
    final minute = value.minute.toString().padLeft(2, '0');
    return '${value.year}/$month/$day $hour:$minute';
  }

  Future<bool> _confirm({
    required BuildContext context,
    required String title,
    required String message,
    required String confirmLabel,
    bool destructive = false,
  }) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) {
        final accentColor = context.read<AppState>().currentIconColor;
        return AlertDialog(
          title: Text(title),
          content: Text(message),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('取消'),
            ),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: destructive ? GamePalette.red : accentColor,
              ),
              onPressed: () => Navigator.pop(context, true),
              child: Text(confirmLabel),
            ),
          ],
        );
      },
    );
    return result ?? false;
  }

  Widget _card({
    required BuildContext context,
    required String title,
    required IconData icon,
    required Widget child,
    Color? iconColor,
  }) {
    final color = iconColor ?? context.watch<AppState>().currentIconColor;
    return GameArtifact(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: GameRecordStyle.inset(context, color),
                  child: Icon(icon, color: color),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(title, style: AppUI.sectionTitleOf(context)),
                ),
              ],
            ),
            const SizedBox(height: 14),
            child,
          ],
        ),
      ),
    );
  }

  Widget _bullet(BuildContext context, String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('• ', style: TextStyle(color: GamePalette.of(context).inkMuted)),
          Expanded(child: Text(text, style: AppUI.bodyOf(context))),
        ],
      ),
    );
  }

  Widget _metricPill({
    required BuildContext context,
    required String label,
    required String value,
  }) {
    final accentColor = context.watch<AppState>().currentIconColor;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: GameRecordStyle.inset(context, accentColor),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: GamePalette.of(context).inkMuted,
              fontSize: 14,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              color: GamePalette.of(context).ink,
              fontSize: 16,
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final accentColor = appState.currentIconColor;
    final healthTaskCount = appState.taskModels.where((task) {
      final source = task.sourceType;
      return source == TaskSourceType.sleepHours ||
          source == TaskSourceType.steps ||
          source == TaskSourceType.exerciseMinutes;
    }).length;

    return Scaffold(
      appBar: AppBar(title: const Text('隱私與資料')),
      body: GameStudioScene(
        title: '資料保險箱',
        label: '打開資料保險箱',
        gate: false,
        icon: Icons.shield_outlined,
        child: AppBackground(
          themeKey: appState.backgroundThemeSetting,
          child: ListView(
            padding: const EdgeInsets.all(AppUI.pagePadding),
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: GameRecordStyle.hero(accentColor),
                child: const Row(
                  children: [
                    Icon(
                      Icons.verified_user_outlined,
                      color: GamePalette.inkLight,
                      size: 36,
                    ),
                    SizedBox(width: 14),
                    Expanded(
                      child: Text(
                        '健康、專注、任務與商城資料都會影響自律分數，所以需要清楚告知、可刪除、可同步。',
                        style: TextStyle(
                          color: GamePalette.inkLight,
                          fontSize: 16,
                          height: 1.45,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppUI.sectionGap),
              _PrivacyConsentCard(
                accepted: appState.hasAcceptedPrivacyPolicy,
                acceptedAtText: _formatAcceptedAt(appState.privacyAcceptedAt),
                accentColor: accentColor,
              ),
              const SizedBox(height: AppUI.cardGap),
              _PrivacyDataRightsCard(
                gateway: dataGateway,
                identityChanges: identityChanges,
              ),
              const SizedBox(height: AppUI.cardGap),
              _card(
                context: context,
                title: '健康資料權限用途',
                icon: Icons.health_and_safety_outlined,
                iconColor: GamePalette.green,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _bullet(context, '只讀取睡眠、步數與運動分鐘，用來判定健康自動追蹤任務與自律房健康目標。'),
                    _bullet(
                      context,
                      '同意後，手機健康資料的每日摘要（睡眠、步數、運動分鐘）會同步到你的帳號；其他健康項目不會讀取。',
                    ),
                    _bullet(
                      context,
                      '撤回後會停止同步，並清掉手機裡的暫存；手機系統的健康權限要到手機設定關閉。',
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        _metricPill(
                          context: context,
                          label: '連接狀態',
                          value: appState.isHealthConnected ? '已同步' : '未同步',
                        ),
                        _metricPill(
                          context: context,
                          label: '影響任務',
                          value: '$healthTaskCount 個',
                        ),
                        _metricPill(
                          context: context,
                          label: '雲端同意',
                          value: appState.isPrivacyConsentCloudVerified
                              ? '已稽核'
                              : '未驗證',
                        ),
                        _metricPill(
                          context: context,
                          label: '目前步數',
                          value: '${appState.steps} 步',
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppUI.cardGap),
              _card(
                context: context,
                title: '隱私政策摘要',
                icon: Icons.policy_outlined,
                iconColor: GamePalette.violet,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _bullet(context, 'Nudge 不會販售健康資料、任務紀錄、好友資料或商城資料。'),
                    _bullet(
                      context,
                      '健康資料只用於自動追蹤任務、自律分數、統計分析與自律房進度，不會顯示給好友看原始睡眠或步數。',
                    ),
                    _bullet(context, '好友能看到的是公開名片、角色穿搭、房間狀態與你選擇展示的成就稱號。'),
                    _bullet(
                      context,
                      '個人活動、健康摘要、家庭分享和團體分享要分別同意，沒有同意就看不到。',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppUI.cardGap),
              _card(
                context: context,
                title: '資料刪除機制',
                icon: Icons.delete_sweep_outlined,
                iconColor: GamePalette.red,
                child: Column(
                  children: [
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(
                        Icons.monitor_heart_outlined,
                        color: GamePalette.red,
                      ),
                      title: const Text('清除健康同步資料'),
                      subtitle: const Text(
                        '清除手機裡的睡眠、步數與運動分鐘；已經存好的紀錄不會刪除',
                      ),
                      onTap: () async {
                        final confirmed = await _confirm(
                          context: context,
                          title: '清除健康資料？',
                          message: '這會清除 App 內保存的睡眠、步數與運動資料，但不會刪除 Apple Health 或 Health Connect 原始資料。',
                          confirmLabel: '清除',
                          destructive: true,
                        );
                        if (!confirmed || !context.mounted) return;
                        await context.read<AppState>().clearHealthData();
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('已清除健康同步資料')),
                          );
                        }
                      },
                    ),
                    const Divider(height: 1),
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const Icon(
                        Icons.warning_amber_rounded,
                        color: GamePalette.red,
                      ),
                      title: const Text('刪除所有本機資料'),
                      subtitle: const Text(
                        '只清除這支手機的暫存；帳號、紀錄、家人和團體都會保留',
                      ),
                      onTap: () async {
                        final confirmed = await _confirm(
                          context: context,
                          title: '刪除所有本機資料？',
                          message: '只會清除這支手機的暫存和離線資料；帳號、活動紀錄、家人、團體和已兌換的商品都會保留。',
                          confirmLabel: '全部刪除',
                          destructive: true,
                        );
                        if (!confirmed || !context.mounted) return;
                        await context.read<AppState>().clearAllLocalData();
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('已刪除本機資料')),
                          );
                        }
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(height: AppUI.cardGap),
              _card(
                context: context,
                title: '哪些資料會跟著帳號走',
                icon: Icons.cloud_sync_outlined,
                iconColor: GamePalette.violet,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '帳號、活動紀錄、家人、團體和成果都存在雲端；手機會另外留一份離線時使用。',
                      style: TextStyle(
                        color: GamePalette.of(context).ink,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '下面的數量包含這支手機暫存的資料；換手機後，以重新登入看到的為準。',
                      style: AppUI.bodyOf(context),
                    ),
                    const SizedBox(height: 14),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        _metricPill(
                          context: context,
                          label: '任務',
                          value: '${appState.tasks.length} 筆',
                        ),
                        _metricPill(
                          context: context,
                          label: '歷史紀錄',
                          value: '${appState.dailySummaries.length} 天',
                        ),
                        _metricPill(
                          context: context,
                          label: '自律房',
                          value: '${appState.studyRooms.length} 間',
                        ),
                        _metricPill(
                          context: context,
                          label: '商城道具',
                          value: '${appState.unlockedAvatarItemCount} 件',
                        ),
                        _metricPill(
                          context: context,
                          label: '好友',
                          value: '${appState.socialFriends.length} 位',
                        ),
                        _metricPill(
                          context: context,
                          label: '自律幣',
                          value: '${appState.disciplineCoins} 枚',
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    _bullet(context, '帳號資料：Nudge ID、暱稱、簽名、稱號與角色穿搭。'),
                    _bullet(context, '行為資料：任務、專注秒數、每日分數、自律幣獲取紀錄。'),
                    _bullet(context, '社交資料：好友、自律房、加入申請、鼓勵紀錄與聊天室事件。'),
                    _bullet(context, '商城資料：已購買道具、目前穿搭、背景主題與自律幣餘額。'),
                  ],
                ),
              ),
              const SizedBox(height: AppUI.cardGap),
              _card(
                context: context,
                title: '正式資料邊界',
                icon: Icons.schema_outlined,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _bullet(
                      context,
                      '登入並同意後，健康資料才會同步。',
                    ),
                    _bullet(
                      context,
                      '名片和私人紀錄是分開的；好友、家人和團體只看得到你允許的部分。',
                    ),
                    _bullet(
                      context,
                      '每次同意或撤回都會留下紀錄。',
                    ),
                    _bullet(
                      context,
                      '撤回後不再同步新資料；已經存好的紀錄，要用下面的匯出或刪除申請處理。',
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PrivacyDataRightsCard extends StatefulWidget {
  const _PrivacyDataRightsCard({this.gateway, this.identityChanges});
  final CloudPrivacyDataGateway? gateway;
  final Stream<String?>? identityChanges;

  @override
  State<_PrivacyDataRightsCard> createState() => _PrivacyDataRightsCardState();
}

class _PrivacyDataRightsCardState extends State<_PrivacyDataRightsCard> {
  CloudPrivacyDataGateway? _dataGateway;
  CloudPrivacyDataGateway get _gateway =>
      _dataGateway ??= widget.gateway ?? CloudPrivacyDataGateway.firebase();
  StreamSubscription<String?>? _identitySubscription;
  int _ownerVersion = 0;
  bool _deletionConfirming = false;
  BuildContext? _confirmationContext;
  Stream<List<PrivacyDataRequest>>? _requests;
  String? _userId;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _listenIdentity();
  }

  void _listenIdentity() {
    try {
      final identities =
          widget.identityChanges ??
          FirebaseAuth.instance.authStateChanges().map(
            (user) => user == null || user.isAnonymous ? null : user.uid,
          );
      _identitySubscription = identities.listen(
        _changeOwner,
        onError: (Object _) => _changeOwner(null),
      );
    } catch (_) {
      _changeOwner(null);
    }
  }

  void _changeOwner(String? userId) {
    if (!mounted) return;
    if (_userId == userId) return;
    _ownerVersion++;
    final dialogContext = _confirmationContext;
    _confirmationContext = null;
    if (dialogContext != null &&
        dialogContext.mounted &&
        ModalRoute.of(dialogContext)?.isCurrent == true) {
      Navigator.of(dialogContext).pop();
    }
    setState(() {
      _userId = userId;
      _requests = userId == null ? null : _gateway.watchRequests(userId);
      _busy = false;
    });
  }

  bool _current(int version) => mounted && version == _ownerVersion;
  @override
  void didUpdateWidget(covariant _PrivacyDataRightsCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.identityChanges != widget.identityChanges ||
        oldWidget.gateway != widget.gateway) {
      _identitySubscription?.cancel();
      _changeOwner(null);
      _dataGateway = widget.gateway;
      _listenIdentity();
    }
  }

  @override
  void dispose() {
    _ownerVersion++;
    _identitySubscription?.cancel();
    super.dispose();
  }

  String _requestId(String prefix) {
    return newClientId(prefix);
  }

  String _date(DateTime? value) {
    if (value == null) return '未提供';
    final local = value.toLocal();
    final month = local.month.toString().padLeft(2, '0');
    final day = local.day.toString().padLeft(2, '0');
    final hour = local.hour.toString().padLeft(2, '0');
    final minute = local.minute.toString().padLeft(2, '0');
    return '${local.year}/$month/$day $hour:$minute';
  }

  String _statusLabel(PrivacyDataRequest request) {
    return switch (request.status) {
      'processing' => '產生中',
      'ready' => '可下載',
      'expired' => '已到期',
      'failed' => '產生失敗',
      'pending' => '等待冷靜期',
      'in_review' => '承辦審核中',
      'deleting' => '正在刪除帳號資料',
      'deletion_failed' => '刪除未完成，等待安全重試',
      'cancelled' => '已取消',
      'rejected' => '未受理',
      'completed' => '已完成並留存證明',
      _ => request.status,
    };
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _requestExport() async {
    final version = _ownerVersion;
    setState(() => _busy = true);
    try {
      final result = await _gateway.requestExport(
        clientRequestId: _requestId('privacy_export'),
      );
      if (!_current(version)) return;
      _toast(
        '資料匯出已建立 · Audit ${result.auditEventId.substring(result.auditEventId.length - 8)}',
      );
    } catch (error) {
      if (!_current(version)) return;
      _toast('資料匯出未完成：$error');
    } finally {
      if (_current(version)) setState(() => _busy = false);
    }
  }

  Future<void> _requestDeletion() async {
    if (_busy || _deletionConfirming) return;
    _deletionConfirming = true;
    try {
      final version = _ownerVersion;
      if (!await GameSealDialog.firstStep(
            context,
            onPresented: (dialogContext) =>
                _confirmationContext = dialogContext,
          ) ||
          !_current(version)) {
        return;
      }
      if (!mounted) return;
      final reason = await showDialog<String>(
        context: context,
        builder: (dialogContext) {
          _confirmationContext = dialogContext;
          return const GameDeletionReasonDialog();
        },
      );
      if (reason == null || !_current(version)) return;
      setState(() => _busy = true);
      try {
        final result = await _gateway.requestAccountDeletion(
          clientRequestId: _requestId('privacy_delete'),
          reason: reason,
        );
        if (!_current(version)) return;
        _toast(
          '刪除申請已受理 · Audit ${result.auditEventId.substring(result.auditEventId.length - 8)}',
        );
      } catch (error) {
        if (!_current(version)) return;
        _toast('帳號刪除申請未完成：$error');
      } finally {
        if (_current(version)) setState(() => _busy = false);
      }
    } finally {
      _deletionConfirming = false;
      _confirmationContext = null;
    }
  }

  Future<void> _download(PrivacyDataRequest request) async {
    final version = _ownerVersion;
    setState(() => _busy = true);
    try {
      final download = await _gateway.getExportDownload(
        requestId: request.requestId,
        clientRequestId: _requestId('privacy_download'),
      );
      if (!_current(version)) return;
      final launched = await launchUrl(
        download.downloadUrl,
        mode: LaunchMode.externalApplication,
      );
      if (!launched) {
        throw const PrivacyDataException('launch-failed', '裝置無法開啟下載連結。');
      }
      if (!_current(version)) return;
      _toast('已開啟安全下載連結；檔案將於 ${_date(download.expiresAt)} 到期。');
    } catch (error) {
      if (!_current(version)) return;
      _toast('無法下載資料匯出：$error');
    } finally {
      if (_current(version)) setState(() => _busy = false);
    }
  }

  Future<void> _cancel(PrivacyDataRequest request) async {
    final version = _ownerVersion;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('取消帳號刪除申請？'),
        content: const Text('取消後帳號與雲端資料會維持原狀；若之後仍要刪除，需要重新提出申請。'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('返回'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('確認取消'),
          ),
        ],
      ),
    );
    if (confirmed != true || !_current(version)) return;
    setState(() => _busy = true);
    try {
      final result = await _gateway.cancel(
        requestId: request.requestId,
        clientRequestId: _requestId('privacy_cancel'),
      );
      if (!_current(version)) return;
      _toast(
        '已取消刪除申請 · Audit ${result.auditEventId.substring(result.auditEventId.length - 8)}',
      );
    } catch (error) {
      if (!_current(version)) return;
      _toast('取消未完成：$error');
    } finally {
      if (_current(version)) setState(() => _busy = false);
    }
  }

  Widget _requestTile(PrivacyDataRequest request) {
    final export = request.isExport;
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: export
          ? const GameExportScroll()
          : const Icon(Icons.person_remove_outlined, color: GamePalette.red),
      title: Text(export ? '帳號資料匯出' : '帳號刪除申請'),
      subtitle: Text(
        '${_statusLabel(request)} · 申請 ${_date(request.requestedAt)}'
        '${export && request.expiresAt != null ? '\n到期 ${_date(request.expiresAt)}' : ''}'
        '${request.caseId.isNotEmpty ? '\n案件編號：${request.caseId}' : ''}'
        '${request.resolutionNote.isNotEmpty ? '\n承辦說明：${request.resolutionNote}' : ''}',
      ),
      isThreeLine:
          (export && request.expiresAt != null) ||
          request.caseId.isNotEmpty ||
          request.resolutionNote.isNotEmpty,
      trailing: request.canDownload
          ? IconButton(
              tooltip: '下載 JSON',
              onPressed: _busy ? null : () => _download(request),
              icon: const Icon(Icons.download_for_offline_outlined),
            )
          : request.canCancel
          ? TextButton(
              onPressed: _busy ? null : () => _cancel(request),
              child: const Text('取消'),
            )
          : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    return GameArtifact(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: AppUI.softCardOf(context, GamePalette.violet),
                  child: const Icon(
                    Icons.manage_accounts_outlined,
                    color: GamePalette.violet,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text('正式資料權利', style: AppUI.sectionTitleOf(context)),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              '匯出檔只包含你自己的資料，7 天後失效。刪除帳號在開始執行前都可以取消；開始後會停用登入，並由工作人員完成。',
              style: AppUI.bodyOf(context),
            ),
            const SizedBox(height: 14),
            if (_userId == null)
              const Text('請先登入正式帳號，才能建立或追蹤資料權利申請。')
            else ...[
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  FilledButton.icon(
                    onPressed: _busy ? null : _requestExport,
                    icon: const Icon(Icons.file_download_outlined),
                    label: Text(_busy ? '處理中…' : '匯出我的資料'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _requestDeletion,
                    icon: const Icon(Icons.person_remove_outlined),
                    label: const Text('申請刪除帳號'),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              StreamBuilder<List<PrivacyDataRequest>>(
                key: ValueKey(_userId),
                stream: _requests,
                builder: (context, snapshot) {
                  if (snapshot.hasError) {
                    return Text(
                      '申請紀錄讀取失敗：${snapshot.error}',
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    );
                  }
                  if (!snapshot.hasData) {
                    return const LinearProgressIndicator();
                  }
                  final requests = snapshot.data!;
                  if (requests.isEmpty) {
                    return Text('尚無正式資料權利申請。', style: AppUI.bodyOf(context));
                  }
                  return Column(
                    children: [
                      for (final request in requests.take(5)) ...[
                        _requestTile(request),
                        if (request != requests.take(5).last)
                          const Divider(height: 1),
                      ],
                    ],
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PrivacyConsentCard extends StatefulWidget {
  final bool accepted;
  final String acceptedAtText;
  final Color accentColor;

  const _PrivacyConsentCard({
    required this.accepted,
    required this.acceptedAtText,
    required this.accentColor,
  });

  @override
  State<_PrivacyConsentCard> createState() => _PrivacyConsentCardState();
}

class _PrivacyConsentCardState extends State<_PrivacyConsentCard> {
  bool isChecked = false;
  bool isSaving = false;

  @override
  Widget build(BuildContext context) {
    final primaryText = GamePalette.of(context).ink;
    final secondaryText = GamePalette.of(context).inkMuted;

    return GameArtifact(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: AppUI.softCardOf(
                    context,
                    widget.accepted ? GamePalette.green : widget.accentColor,
                  ),
                  child: Icon(
                    widget.accepted
                        ? Icons.verified_outlined
                        : Icons.privacy_tip_outlined,
                    color: widget.accepted
                        ? GamePalette.green
                        : widget.accentColor,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    widget.accepted ? '已同意隱私權政策' : '同意隱私權政策',
                    style: AppUI.sectionTitleOf(context),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              widget.accepted
                  ? '同意時間：${widget.acceptedAtText}。登入狀態下，這筆同意會留下紀錄；你可以隨時撤回。'
                  : '連接健康資料前，需要確認 Nudge 會把睡眠、步數與運動分鐘的每日摘要存到你的帳號，用在自動追蹤和你加入的自律房。',
              style: TextStyle(color: secondaryText, height: 1.5),
            ),
            const SizedBox(height: 14),
            if (!widget.accepted) ...[
              InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () => setState(() => isChecked = !isChecked),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Checkbox(
                      value: isChecked,
                      activeColor: widget.accentColor,
                      onChanged: (value) {
                        setState(() => isChecked = value ?? false);
                      },
                    ),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.only(top: 12),
                        child: Text(
                          '我已閱讀並同意 Nudge 使用健康資料作為任務自動判定與統計分析用途。',
                          style: TextStyle(
                            color: primaryText,
                            fontWeight: FontWeight.w700,
                            height: 1.45,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: widget.accentColor,
                    foregroundColor: GamePalette.inkLight,
                  ),
                  onPressed: !isChecked || isSaving
                      ? null
                      : () async {
                          setState(() => isSaving = true);
                          try {
                            await context
                                .read<AppState>()
                                .acceptPrivacyPolicy();
                            if (!context.mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('已記錄目前版本的健康資料同意')),
                            );
                          } catch (error) {
                            if (!context.mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('同意未完成：$error')),
                            );
                          } finally {
                            if (mounted) setState(() => isSaving = false);
                          }
                        },
                  icon: const Icon(Icons.check_circle_outline),
                  label: Text(isSaving ? '儲存中...' : '同意並儲存'),
                ),
              ),
            ] else ...[
              OutlinedButton.icon(
                onPressed: isSaving
                    ? null
                    : () async {
                        setState(() => isSaving = true);
                        try {
                          await context
                              .read<AppState>()
                              .revokePrivacyPolicyConsent();
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('已撤回同意，停止同步並清除手機裡的健康資料'),
                            ),
                          );
                        } catch (error) {
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('手機已停止同步，但撤回還沒完成，請連上網路再試一次。'),
                            ),
                          );
                        } finally {
                          if (mounted) setState(() => isSaving = false);
                        }
                      },
                icon: const Icon(Icons.block_outlined),
                label: Text(isSaving ? '處理中...' : '撤回同意'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
