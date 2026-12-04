// Looks saved before the 128px art (b5ae84f and earlier) still load: the
// removed outfit and accessory ids fall back to shipped parts, the parts that
// still exist are kept, and every resulting sheet is on disk for Web and App.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const avatar = require('../web_dashboard/assets/avatar_layers.js');

const root = path.join(__dirname, '..');
const LEGACY_OUTFITS = ['gardener', 'stargown', 'scholar', 'sporty', 'raincoat'];
const LEGACY_ACCESSORIES = ['satchel', 'backpack'];

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: key => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
  };
}

test('legacy looks load with shipped parts and keep what still exists', () => {
  for (const outfit of LEGACY_OUTFITS) {
    for (const accessory of LEGACY_ACCESSORIES) {
      const storage = memoryStorage({
        [avatar.STORAGE_KEY]: JSON.stringify({ body: 'rose', outfit, headwear: 'wizard', accessory }),
      });
      const look = avatar.loadLook(storage);
      assert.equal(look.body, 'rose');
      assert.equal(look.headwear, 'wizard');
      assert.equal(look.outfit, avatar.MANIFEST.default.outfit);
      assert.equal(look.accessory, avatar.MANIFEST.default.accessory);
      for (const file of avatar.layerFiles(look)) {
        const name = path.basename(file);
        assert.ok(fs.existsSync(path.join(root, 'web_dashboard/assets/characters/player', name)), `web ${name}`);
        assert.ok(fs.existsSync(path.join(root, 'assets/characters/player', name)), `app ${name}`);
      }
    }
  }
});

test('a legacy look with empty slots keeps them empty', () => {
  const storage = memoryStorage({
    [avatar.STORAGE_KEY]: JSON.stringify({ body: 'navy', outfit: 'raincoat', headwear: null, accessory: null }),
  });
  const look = avatar.loadLook(storage);
  assert.equal(look.headwear, null);
  assert.equal(look.accessory, null);
  assert.equal(look.outfit, avatar.MANIFEST.default.outfit);
});
