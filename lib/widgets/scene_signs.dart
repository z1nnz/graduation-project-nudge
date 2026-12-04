import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// A sign's drawn size: the whole label on one line, plus its frame.
Size sceneSignSize(
  String text, {
  required double fontSize,
  required Size frame,
  TextScaler textScaler = TextScaler.noScaling,
}) {
  final painter = TextPainter(
    text: TextSpan(
      text: text,
      style: TextStyle(fontFamily: 'Cubic11', fontSize: fontSize),
    ),
    textDirection: TextDirection.ltr,
    textScaler: textScaler,
    maxLines: 1,
  )..layout();
  final size = Size(
    painter.width.ceilToDouble() + frame.width + 1,
    painter.height.ceilToDouble() + frame.height,
  );
  painter.dispose();
  return size;
}

/// Places every sign at the top of its object, whole, inside [bounds] and off
/// the other signs. Anchors are the top-centre points of the objects.
List<Rect> placeSceneSigns(
  List<({Offset anchor, Size size})> signs,
  Rect bounds, {
  double gap = 4,
}) {
  final order = [for (var i = 0; i < signs.length; i++) i]
    ..sort((a, b) => signs[a].anchor.dy.compareTo(signs[b].anchor.dy));
  final placed = List<Rect>.filled(signs.length, Rect.zero);
  final taken = <Rect>[];
  for (final i in order) {
    final (:anchor, :size) = signs[i];
    final left = (anchor.dx - size.width / 2).clamp(
      bounds.left,
      math.max(bounds.left, bounds.right - size.width),
    );
    final lowest = math.max(bounds.top, bounds.bottom - size.height);
    final top = anchor.dy.clamp(bounds.top, lowest).toDouble();
    Rect at(double y) =>
        Rect.fromLTWH(left.toDouble(), y, size.width, size.height);
    bool free(Rect r) => !taken.any((t) => t.inflate(gap / 2).overlaps(r));
    var best = at(top);
    if (!free(best)) {
      // Nearest free height, looking down first and then up.
      search:
      for (var d = 2.0; d < bounds.height; d += 2) {
        for (final y in [top + d, top - d]) {
          if (y < bounds.top || y > lowest) continue;
          if (free(at(y))) {
            best = at(y);
            break search;
          }
        }
      }
    }
    placed[i] = best;
    taken.add(best);
  }
  return placed;
}
