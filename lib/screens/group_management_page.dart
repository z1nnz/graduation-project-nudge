import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../widgets/group_join_card.dart';
import '../widgets/community_scene_header.dart';
import '../widgets/living_world/living_community_header.dart';
import 'package:provider/provider.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';
import '../theme/game_ui.dart';
import '../widgets/relationship_context_switcher.dart';
import '../widgets/relationship_role_surface_card.dart';
import '../models/relationship_membership.dart';
import 'study_room_list_page.dart';
import 'group_manager_page.dart';

class GroupManagementPage extends StatelessWidget {
  const GroupManagementPage({super.key, this.selectedSection});

  final String? selectedSection;

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final capabilities = appState.experienceCapabilities;
    final accentColor = appState.currentIconColor;
    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    final challenge = appState.groupChallenge;
    final schedules = appState.studySchedules;
    final templates = appState.groupTemplates;
    final groupMembership = appState.currentGroupMembership;

    // Without a group there is nothing to manage yet: show the invitations.
    if (!capabilities.hasGroup && selectedSection == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('團體')),
        body: ListView(
          padding: const EdgeInsets.all(AppUI.pagePadding),
          children: [
            GroupJoinCard(appState: appState, accentColor: accentColor),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(selectedSection ?? capabilities.groupSurfaceTitle),
      ),
      body: LivingCommunitySections(
        selectedSection: selectedSection,
        pageForSection: (label) => GroupManagementPage(selectedSection: label),
        family: false,
        greeting: '翻開日曆查看共讀，或到壁畫看團體挑戰進度。',
        leading: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const RelationshipContextSwitcher(scope: RelationshipScope.group),
            if (appState.incomingGroupRequests.isNotEmpty)
              GroupJoinCard(appState: appState, accentColor: accentColor),
          ],
        ),
        sections: [
          CommunitySceneSection(
            label: '團體挑戰',
            icon: Icons.extension_outlined,
            children: [
              Row(
                children: [
                  const Icon(Icons.emoji_events_outlined, color: AppUI.orange),
                  const SizedBox(width: 8),
                  Text(
                    '團體自律挑戰',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: primaryText,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppUI.cardGap),

              if (challenge == null)
                Card(
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(AppUI.innerPadding),
                    child: Text(
                      '目前尚未被指派團體挑戰。請在 Web 平台「挑戰建立器」中派發。',
                      style: TextStyle(fontSize: 13, color: secondaryText),
                    ),
                  ),
                )
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildChallengeMural(
                      context,
                      challenge,
                      appState.groupChallengeParticipations,
                    ),
                    const SizedBox(height: AppUI.cardGap),
                    _buildChallengeCard(context, challenge, accentColor),
                  ],
                ),

              const SizedBox(height: AppUI.sectionGap),
            ],
          ),
          CommunitySceneSection(
            label: '共讀時段',
            icon: Icons.calendar_month_outlined,
            children: [
              // ─── 補習班/團體讀書時段 ──────────────────────────────────────
              Row(
                children: [
                  const Icon(Icons.timer_outlined, color: AppUI.blue),
                  const SizedBox(width: 8),
                  Text(
                    '團體共讀/讀書時段',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: primaryText,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: AppUI.blue.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      '${schedules.length}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: AppUI.blue,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppUI.cardGap),

              if (schedules.isEmpty)
                Card(
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(AppUI.innerPadding),
                    child: Text(
                      '目前沒有共同自律時段。團體管理者可發布建議時間；成員仍自行開始與完成。',
                      style: TextStyle(fontSize: 13, color: secondaryText),
                    ),
                  ),
                )
              else
                ListView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: schedules.length,
                  itemBuilder: (context, index) {
                    final schedule = schedules[index];
                    return Padding(
                      padding: const EdgeInsets.only(bottom: AppUI.cardGap),
                      child: _buildStudyScheduleCard(
                        context,
                        schedule,
                        accentColor,
                      ),
                    );
                  },
                ),

              const SizedBox(height: AppUI.sectionGap),
            ],
          ),
          CommunitySceneSection(
            label: '任務範本',
            icon: Icons.menu_book_outlined,
            children: [
              // ─── 考試/自律任務模板 ────────────────────────────────────────
              Row(
                children: [
                  const Icon(Icons.assignment_outlined, color: AppUI.green),
                  const SizedBox(width: 8),
                  Text(
                    '學業大考任務模板',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: primaryText,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: AppUI.cardGap),

              if (templates.isEmpty)
                Card(
                  shape: AppUI.cardShape(),
                  child: Padding(
                    padding: const EdgeInsets.all(AppUI.innerPadding),
                    child: Text(
                      '目前尚未發佈考試模板。請在 Web 平台「大考任務模板」中建立。',
                      style: TextStyle(fontSize: 13, color: secondaryText),
                    ),
                  ),
                )
              else
                ListView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: templates.length,
                  itemBuilder: (context, index) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: AppUI.cardGap),
                      child: _buildTemplateCard(
                        context,
                        templates[index],
                        appState,
                        accentColor,
                      ),
                    );
                  },
                ),
            ],
          ),
          CommunitySceneSection(
            label: '團體成員與分享',
            icon: Icons.groups_outlined,
            children: [
              if (groupMembership != null) ...[
                const SizedBox(height: AppUI.sectionGap),
                RelationshipRoleSurfaceCard(role: groupMembership.role),
                const SizedBox(height: AppUI.sectionGap),
              ],
              if (appState.canonicalGroup != null) ...[
                _buildGroupPlanetCard(context, appState, accentColor),
                const SizedBox(height: AppUI.sectionGap),
              ],

              Card(
                shape: AppUI.cardShape(),
                child: Column(
                  children: [
                    SwitchListTile.adaptive(
                      value: appState.isGroupResultSharingEnabled,
                      title: const Text(
                        '分享我的團體成果摘要',
                        style: TextStyle(fontWeight: FontWeight.bold),
                      ),
                      subtitle: const Text(
                        '只分享分數、任務完成數、專注、步數與睡眠摘要；關閉後會立即退出團體排行。',
                      ),
                      secondary: const Icon(Icons.verified_user_outlined),
                      onChanged: (enabled) async {
                        try {
                          await appState.setGroupResultSharing(enabled);
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                enabled ? '已開啟團體成果分享' : '已撤回團體成果分享',
                              ),
                            ),
                          );
                        } catch (error) {
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text(error.toString())),
                          );
                        }
                      },
                    ),
                    if (appState.isGroupResultSharingEnabled) ...[
                      const Divider(height: 1),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                '目前摘要：${appState.todayWeightedDisciplineScore} 分・'
                                '${appState.focusMinutes} 分鐘專注・${appState.steps} 步',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: secondaryText,
                                ),
                              ),
                            ),
                            TextButton.icon(
                              onPressed: () async {
                                await appState.refreshGroupResultSummary();
                                if (!context.mounted) return;
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('團體成果摘要已更新')),
                                );
                              },
                              icon: const Icon(Icons.sync, size: 16),
                              label: const Text('立即更新'),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: AppUI.sectionGap),
            ],
          ),
          if (capabilities.canManageGroup)
            CommunitySceneSection(
              label: '管理員辦公室',
              icon: Icons.door_front_door_outlined,
              onOpen: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const GroupManagerPage()),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildChallengeMural(
    BuildContext context,
    Map<String, dynamic> challenge,
    List<Map<String, dynamic>> participants,
  ) {
    final id = challenge['challengeId'];
    final days = challenge['days'];
    if (challenge['status'] != 'active' ||
        id is! String ||
        days is! int ||
        days <= 0) {
      return const SizedBox.shrink();
    }
    final joined = participants.where(
      (row) =>
          row['challengeId'] == id &&
          (row['status'] == 'joined' || row['status'] == 'completed') &&
          row['completedDays'] is int,
    );
    var complete = 0;
    var count = 0;
    for (final member in joined) {
      complete += (member['completedDays'] as int).clamp(0, days);
      count++;
    }
    final target = days * count;
    final lit = target > 0 ? 12 * complete ~/ target : 0;
    final palette = GamePalette.of(context);
    return GamePanel(
      title: '團體挑戰進度',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ExcludeSemantics(
            child: Wrap(
              spacing: 4,
              runSpacing: 4,
              children: List.generate(
                12,
                (index) => DecoratedBox(
                  decoration: BoxDecoration(
                    color: index < lit ? GamePalette.gold : palette.wood,
                    border: Border.all(color: palette.panelBorder, width: 2),
                  ),
                  child: const SizedBox(width: 24, height: 16),
                ),
              ),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            target > 0 ? '$complete／$target 天' : '目前還沒有人參加這次團體挑戰。',
            style: const TextStyle(fontSize: 14),
          ),
        ],
      ),
    );
  }

  Widget _buildGroupPlanetCard(
    BuildContext context,
    AppState appState,
    Color accentColor,
  ) {
    final outcome = appState.groupRelationshipOutcome;
    final secondaryText = AppUI.textSecondaryOf(context);
    final roleLabel = appState.isGroupOwner ? '管理者' : '成員';
    return Card(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.public_rounded, color: accentColor, size: 30),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        outcome?.characterTitle ?? '團體星球尚未生成',
                        style: TextStyle(
                          color: AppUI.textPrimaryOf(context),
                          fontSize: 17,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '$roleLabel介面 · ${appState.groupName ?? '目前團體'}',
                        style: TextStyle(
                          color: accentColor,
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: '重新計算團體成果',
                  onPressed: appState.isRefreshingGroupRelationshipOutcome
                      ? null
                      : () => _refreshGroupPlanet(context, appState),
                  icon: appState.isRefreshingGroupRelationshipOutcome
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.refresh_rounded),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              outcome?.characterDescription ??
                  '由有效成員、主動分享與目前挑戰參與紀錄生成；管理者不能替成員完成。',
              style: TextStyle(color: secondaryText, fontSize: 12, height: 1.4),
            ),
            if (outcome != null) ...[
              const SizedBox(height: 16),
              LinearProgressIndicator(
                value: outcome.levelProgress,
                color: accentColor,
                backgroundColor: accentColor.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(999),
              ),
              const SizedBox(height: 8),
              Text(
                outcome.nextLevelXp == null
                    ? '團體星球 Lv.${outcome.growthLevel} · ${outcome.growthXp} 關係 XP · 已達目前最高階段'
                    : '團體星球 Lv.${outcome.growthLevel} · ${outcome.growthXp}/${outcome.nextLevelXp} 關係 XP',
                style: TextStyle(color: secondaryText, fontSize: 12),
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _outcomeMetric(
                    context,
                    '有效成員',
                    outcome.metric('memberCount'),
                    accentColor,
                  ),
                  _outcomeMetric(
                    context,
                    '主動分享',
                    outcome.metric('sharedMemberCount'),
                    accentColor,
                  ),
                  _outcomeMetric(
                    context,
                    '挑戰參與',
                    outcome.metric('joinedChallengeCount'),
                    accentColor,
                  ),
                  _outcomeMetric(
                    context,
                    '挑戰完成',
                    outcome.metric('completedChallengeCount'),
                    accentColor,
                  ),
                ],
              ),
            ],
            if (appState.groupRelationshipOutcomeError != null) ...[
              const SizedBox(height: 10),
              Text(
                appState.groupRelationshipOutcomeError!,
                style: const TextStyle(color: Colors.redAccent, fontSize: 12),
              ),
            ],
            const SizedBox(height: 12),
            Text(
              '團體星球與團體陪伴角色是共同成果，不發放個人 XP／自律幣。',
              style: TextStyle(color: secondaryText, fontSize: 11, height: 1.4),
            ),
          ],
        ),
      ),
    );
  }

  Widget _outcomeMetric(
    BuildContext context,
    String label,
    int value,
    Color accentColor,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: accentColor.withValues(alpha: 0.09),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        '$label $value',
        style: TextStyle(
          color: AppUI.textPrimaryOf(context),
          fontSize: 12,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }

  Future<void> _refreshGroupPlanet(
    BuildContext context,
    AppState appState,
  ) async {
    try {
      await appState.refreshGroupRelationshipOutcome();
      if (!context.mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('團體星球已更新')));
    } catch (error) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(appState.groupRelationshipOutcomeError ?? '更新失敗'),
        ),
      );
    }
  }

  Widget _buildChallengeCard(
    BuildContext context,
    Map<String, dynamic> challenge,
    Color accentColor,
  ) {
    final group = challenge['groupName'] ?? '自律團體';
    final type = challenge['type'] ?? '專注挑戰';
    final days = (challenge['days'] as num?)?.toInt() ?? 7;
    final reward = challenge['reward'] ?? '徽章';
    final appState = context.read<AppState>();
    final challengeId = challenge['challengeId']?.toString();
    final participants = challengeId == null
        ? const <Map<String, dynamic>>[]
        : appState.groupChallengeParticipations
              .where((item) => item['challengeId'] == challengeId)
              .toList(growable: false);
    final participation = appState.currentGroupChallengeParticipation;
    final completedCount = participants
        .where((item) => item['status'] == 'completed')
        .length;
    final isLegacyChallenge =
        challenge['schemaVersion'] != 2 || challengeId == null;

    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Card(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  group,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                    color: accentColor,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: AppUI.green.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Text(
                    '進行中',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: AppUI.green,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              '$days 日$type',
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: primaryText,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              '挑戰規則：每日任務由成員自行完成，App 與 Web 共用參與狀態。\n'
              '團體進度不另發個人 XP／自律幣；目標獎勵待團體結算：$reward。'
              '${participants.length} 人參加，$completedCount 人完成。',
              style: TextStyle(
                fontSize: 12,
                color: secondaryText,
                height: 1.45,
              ),
            ),
            const Divider(height: 24),
            if (participation != null) ...[
              LinearProgressIndicator(
                value:
                    ((participation['completedDays'] as num?)?.toDouble() ??
                        0) /
                    math.max(1, days),
              ),
              const SizedBox(height: 8),
              Text(
                participation['status'] == 'completed'
                    ? '你已完成這次挑戰'
                    : '你的進度 ${(participation['completedDays'] as num?)?.toInt() ?? 0} / $days 天；每日任務完成後會自動同步。',
                style: TextStyle(fontSize: 12, color: secondaryText),
              ),
              const SizedBox(height: 12),
            ],
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    onPressed: participation != null || isLegacyChallenge
                        ? null
                        : () async {
                            try {
                              await appState.joinGroupChallengeAsTask();
                              if (!context.mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text('已參與挑戰，$days 天任務會同步到任務清單 🎯'),
                                  duration: const Duration(seconds: 3),
                                ),
                              );
                            } catch (error) {
                              if (!context.mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(error.toString())),
                              );
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: accentColor,
                      foregroundColor: Colors.white,
                    ),
                    child: Text(
                      isLegacyChallenge
                          ? '請管理者重新發布新版挑戰'
                          : participation == null
                          ? '我要參與並同步任務'
                          : participation['status'] == 'completed'
                          ? '挑戰已完成'
                          : '已參與・由我自行完成',
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStudyScheduleCard(
    BuildContext context,
    Map<String, dynamic> schedule,
    Color accentColor,
  ) {
    final title = schedule['title'] ?? '共讀時段';
    final meta = schedule['meta'] ?? '時間與房間未定';

    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Theme.of(context).dividerColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: AppUI.blue.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Icon(Icons.menu_book, color: AppUI.blue, size: 20),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: primaryText,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      meta,
                      style: TextStyle(fontSize: 12, color: secondaryText),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              TextButton(
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const StudyRoomListPage(),
                    ),
                  );
                },
                child: Row(
                  children: [
                    Text(
                      '進入自律房',
                      style: TextStyle(
                        color: accentColor,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(Icons.arrow_forward_ios, size: 12, color: accentColor),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTemplateCard(
    BuildContext context,
    Map<String, dynamic> template,
    AppState appState,
    Color accentColor,
  ) {
    final type = template['type'] ?? '大考';
    final days = int.tryParse(template['days']?.toString() ?? '7') ?? 7;
    final effort = template['effort'] ?? '每日投入中等';
    final strategy = template['strategy'] ?? '策略性規劃';

    final primaryText = AppUI.textPrimaryOf(context);
    final secondaryText = AppUI.textSecondaryOf(context);

    return Card(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '$type大考 $days 日規劃模板',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: primaryText,
              ),
            ),
            const Divider(height: 20),
            Text(
              '每日投入強度：',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: secondaryText,
              ),
            ),
            Text(effort, style: TextStyle(fontSize: 14, color: primaryText)),
            const SizedBox(height: 12),
            Text(
              '準備階段策略：',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: secondaryText,
              ),
            ),
            Text(
              strategy,
              style: TextStyle(fontSize: 14, color: primaryText, height: 1.4),
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () {
                      appState.importExamTemplate(type, days, effort, strategy);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text('成功匯入 $type 的 $days 日學習任務至任務清單！'),
                          backgroundColor: AppUI.green,
                        ),
                      );
                    },
                    icon: const Icon(Icons.download_rounded, size: 18),
                    label: const Text('匯入為我的自律任務'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: accentColor,
                      foregroundColor: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
