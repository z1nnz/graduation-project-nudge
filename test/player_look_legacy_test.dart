import 'package:flutter_test/flutter_test.dart';
import 'package:nudge/widgets/player_avatar.dart';

void main() {
  test('looks saved before the 128px art load with shipped parts', () {
    for (final outfit in [
      'gardener',
      'stargown',
      'scholar',
      'sporty',
      'raincoat',
    ]) {
      for (final accessory in ['satchel', 'backpack']) {
        final look = PlayerLook.fromJson({
          'body': 'rose',
          'outfit': outfit,
          'headwear': 'wizard',
          'accessory': accessory,
        });
        expect(look.body, 'rose');
        expect(look.headwear, 'wizard');
        expect(look.outfit, PlayerLook.standard.outfit);
        expect(look.accessory, PlayerLook.standard.accessory);
      }
    }
    final empty = PlayerLook.fromJson({
      'body': 'navy',
      'outfit': 'raincoat',
      'headwear': null,
      'accessory': null,
    });
    expect(empty.headwear, isNull);
    expect(empty.accessory, isNull);
  });
}
