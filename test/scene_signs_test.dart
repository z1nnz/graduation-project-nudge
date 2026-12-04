import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/widgets/scene_signs.dart';

void main() {
  test('signs stay whole, inside the screen and off each other', () {
    const bounds = Rect.fromLTWH(8, 60, 344, 600);
    final rects = placeSceneSigns([
      (anchor: const Offset(5, 100), size: const Size(80, 24)),
      (anchor: const Offset(40, 104), size: const Size(80, 24)),
      (anchor: const Offset(350, 10), size: const Size(60, 24)),
      (anchor: const Offset(200, 700), size: const Size(60, 24)),
    ], bounds);
    for (final (i, r) in rects.indexed) {
      expect(bounds.contains(r.topLeft), isTrue, reason: '$i $r');
      expect(r.right, lessThanOrEqualTo(bounds.right));
      expect(r.bottom, lessThanOrEqualTo(bounds.bottom));
      for (final other in rects.skip(i + 1)) {
        expect(r.overlaps(other), isFalse, reason: '$r $other');
      }
    }
  });

  test('a sign is as wide as its whole label', () {
    final short = sceneSignSize('燈', fontSize: 14, frame: const Size(20, 9));
    final long = sceneSignSize('螢火蟲燈', fontSize: 14, frame: const Size(20, 9));
    expect(long.width, greaterThan(short.width + 30));
  });
}
