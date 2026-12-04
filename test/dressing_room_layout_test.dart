import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/screens/dressing_room_page.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/disk_asset_bundle.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  // The player used to stand right on the floor ring and the rack covered the
  // ring's sign, so on phones the ring could not be seen.
  for (final size in const [Size(412, 915), Size(390, 844), Size(360, 800)]) {
    testWidgets('the floor ring stays clear on a ${size.width}px phone', (
      tester,
    ) async {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        DefaultAssetBundle(
          bundle: DiskAssetBundle(),
          child: MaterialApp(
            home: MediaQuery(
              data: MediaQueryData(size: size, disableAnimations: true),
              child: const DressingRoomPage(nickname: '小明', level: 1),
            ),
          ),
        ),
      );
      await tester.pump();
      Rect rect(String key) => tester.getRect(find.byKey(Key(key)));
      final ring = rect('dressing-pillar');
      final sign = tester.getRect(find.text('光圈').first);
      final player = rect('dressing-player');
      final rack = rect('dressing-rack');
      final mirror = rect('dressing-mirror');

      expect(ring.bottom, lessThanOrEqualTo(size.height));
      for (final (name, other) in [
        ('player', player),
        ('rack', rack),
        ('mirror', mirror),
      ]) {
        expect(ring.overlaps(other), isFalse, reason: 'ring under $name');
        expect(sign.overlaps(other), isFalse, reason: 'sign under $name');
      }
    });
  }
}
