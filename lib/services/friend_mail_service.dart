import 'package:cloud_functions/cloud_functions.dart';

import '../models/social_encouragement_record.dart';

class FriendMailService {
  static HttpsCallable get _mail => FirebaseFunctions.instanceFor(
    region: 'asia-east1',
  ).httpsCallable('manageThanksCards');

  static Future<List<SocialEncouragementRecord>> list({
    required bool received,
  }) async {
    final response = await _mail.call<Map<Object?, Object?>>({
      'action': 'list',
      'direction': received ? 'received' : 'sent',
    });
    final cards = response.data['cards'] as List? ?? const [];
    return [
      for (final item in cards.whereType<Map>())
        SocialEncouragementRecord(
          id: item['id'] as String? ?? '',
          fromName: item['senderName'] as String? ?? '小鎮夥伴',
          toFriendId: received ? 'me' : item['recipientId'] as String? ?? '',
          toFriendName: item['recipientName'] as String? ?? '好友',
          type: item['text'] as String? ?? '',
          createdAt: item['createdAt'] as String? ?? '',
        ),
    ];
  }

  static Future<void> sendPreset({
    required String recipient,
    required String message,
  }) async {
    await _mail.call<Object?>({
      'action': 'send',
      'recipientId': recipient,
      'pattern': 'stars',
      'text': message,
    });
  }
}
