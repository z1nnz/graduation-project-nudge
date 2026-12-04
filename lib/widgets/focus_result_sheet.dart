import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../models/avatar_profile.dart';
import '../models/companion_pose.dart';
import '../models/confirmed_activity_feedback.dart';
import 'companion_sprite.dart';

/// Returns true when the user chooses the next rest.
Future<bool?> showFocusResult(
  BuildContext context, {
  required AvatarProfile profile,
  required int focusMinutes,
  required int round,
  required int? restMinutes,
  required ValueListenable<ConfirmedActivityFeedback?> feedback,
}) {
  final openedWith = feedback.value?.receiptId;
  return Navigator.of(context).push<bool>(
    PageRouteBuilder<bool>(
      transitionDuration: const Duration(milliseconds: 200),
      reverseTransitionDuration: const Duration(milliseconds: 200),
      transitionsBuilder: (_, animation, _, child) =>
          FadeTransition(opacity: animation, child: child),
      pageBuilder: (context, _, _) {
        final theme = Theme.of(context);
        return Scaffold(
          appBar: AppBar(title: const Text('專注紀錄')),
          body: SafeArea(
            top: false,
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: ListView(
                  shrinkWrap: true,
                  padding: const EdgeInsets.all(24),
                  children: [
                    Center(
                      child: CompanionSprite(
                        profile: profile,
                        pose: CompanionPose.cheer,
                        size: 120,
                      ),
                    ),
                    Text(
                      '專注完成！',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.headlineSmall,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '$focusMinutes 分鐘',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.displaySmall,
                    ),
                    Text(
                      '第 $round 輪',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 12),
                    ValueListenableBuilder<ConfirmedActivityFeedback?>(
                      valueListenable: feedback,
                      builder: (_, value, _) => Semantics(
                        liveRegion: true,
                        child: Text(
                          value != null &&
                                  value.receiptId != openedWith &&
                                  value.label.startsWith('專注')
                              ? '已同步專注紀錄'
                              : '正在同步專注紀錄…',
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ),
                    const SizedBox(height: 28),
                    if (restMinutes case final rest?)
                      FilledButton(
                        onPressed: () => Navigator.pop(context, true),
                        child: Text('開始休息 $rest 分鐘'),
                      ),
                    TextButton(
                      onPressed: () => Navigator.pop(context, false),
                      child: const Text('回小屋'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    ),
  );
}
