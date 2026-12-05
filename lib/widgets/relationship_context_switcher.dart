import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/relationship_membership.dart';
import '../state/app_state.dart';
import '../theme/app_ui.dart';

class RelationshipContextSwitcher extends StatelessWidget {
  const RelationshipContextSwitcher({super.key, required this.scope});

  final RelationshipScope scope;

  @override
  Widget build(BuildContext context) {
    final appState = context.watch<AppState>();
    final memberships = appState.relationshipMemberships
        .where((membership) => membership.scope == scope)
        .toList(growable: false);
    if (memberships.isEmpty) return const SizedBox.shrink();

    final selectedId = scope == RelationshipScope.family
        ? appState.selectedFamilyLinkId
        : appState.selectedGroupId;
    final selected = memberships.firstWhere(
      (membership) => membership.scopeId == selectedId,
      orElse: () => memberships.first,
    );
    return RelationshipContextCard(
      scope: scope,
      memberships: memberships,
      selectedScopeId: selected.scopeId,
      accentColor: appState.currentIconColor,
      onSelected: (scopeId) async {
        try {
          if (scope == RelationshipScope.family) {
            await appState.selectFamilyRelationship(scopeId);
          } else {
            await appState.selectGroupRelationship(scopeId);
          }
        } catch (error) {
          if (!context.mounted) return;
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(error.toString())));
        }
      },
    );
  }
}

class RelationshipContextCard extends StatelessWidget {
  const RelationshipContextCard({
    super.key,
    required this.scope,
    required this.memberships,
    required this.selectedScopeId,
    required this.accentColor,
    required this.onSelected,
  });

  final RelationshipScope scope;
  final List<RelationshipMembership> memberships;
  final String selectedScopeId;
  final Color accentColor;
  final Future<void> Function(String scopeId) onSelected;

  String _roleLabel(RelationshipRole role) => switch (role) {
    RelationshipRole.guardian => '家長',
    RelationshipRole.child => '孩子',
    RelationshipRole.manager => '團體管理者',
    RelationshipRole.member => '團體成員',
  };

  String _roleDescription(RelationshipRole role) => switch (role) {
    RelationshipRole.guardian => '你可以提議共同目標與送出鼓勵，但不能代替孩子同意。',
    RelationshipRole.child => '你可以決定資料分享、接受共同目標與回應鼓勵。',
    RelationshipRole.manager => '你可以安排挑戰和共讀時段，但不會替成員開始或結束活動。',
    RelationshipRole.member => '你自行開始與完成活動，也可以隨時撤回成果分享。',
  };

  @override
  Widget build(BuildContext context) {
    if (memberships.isEmpty) return const SizedBox.shrink();
    final selected = memberships.firstWhere(
      (membership) => membership.scopeId == selectedScopeId,
      orElse: () => memberships.first,
    );
    // A family's stored name ends in an id; people only need it to tell
    // several families apart.
    final title = scope == RelationshipScope.family && memberships.length == 1
        ? '我的家庭'
        : selected.scopeName.isEmpty
        ? (scope == RelationshipScope.family ? '目前的家庭' : '目前的團體')
        : selected.scopeName;

    return Card(
      shape: AppUI.cardShape(),
      child: Padding(
        padding: const EdgeInsets.all(AppUI.innerPadding),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  scope == RelationshipScope.family
                      ? Icons.family_restroom_outlined
                      : Icons.groups_outlined,
                  color: accentColor,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '你是「${_roleLabel(selected.role)}」。'
                        '${_roleDescription(selected.role)}',
                        style: TextStyle(
                          fontSize: 12,
                          color: AppUI.textSecondaryOf(context),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (memberships.length > 1) ...[
              const SizedBox(height: 14),
              DropdownButtonFormField<String>(
                initialValue: selected.scopeId,
                decoration: InputDecoration(
                  labelText: scope == RelationshipScope.family
                      ? '切換家庭關係'
                      : '切換團體',
                  border: const OutlineInputBorder(),
                ),
                items: memberships
                    .map(
                      (membership) => DropdownMenuItem(
                        value: membership.scopeId,
                        child: Text(
                          '${membership.scopeName} · ${_roleLabel(membership.role)}',
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    )
                    .toList(growable: false),
                onChanged: (scopeId) async {
                  if (scopeId == null || scopeId == selected.scopeId) return;
                  await onSelected(scopeId);
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}
