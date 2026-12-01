'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const web = path.join(__dirname, '..', 'web_dashboard');
test('every arcade game names a cabinet picture that exists', () => {
  for (const file of ['arcade_games.js', 'arcade_more_games.js']) {
    const src = fs.readFileSync(path.join(web, 'assets', file), 'utf8');
    for (const m of src.matchAll(/cabinet: '([a-z]+)'/g)) {
      assert.ok(fs.existsSync(path.join(web, 'assets', 'arcade', `cabinet_${m[1]}.png`)), `${file}: cabinet_${m[1]}.png`);
    }
  }
});
