'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const project = path.join(__dirname, '..');

test('the Web bundle has no recorded game sounds or sound setting scripts', () => {
  const web = path.join(project, 'web_dashboard');
  for (const directory of ['audio', 'sfx']) {
    const folder = path.join(web, 'assets', directory);
    assert.ok(!fs.existsSync(folder) || !fs.readdirSync(folder).some(file => /\.(wav|mp3|ogg)$/i.test(file)));
  }
  for (const file of fs.readdirSync(web).filter(name => name.endsWith('.html'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(web, file), 'utf8'), /game_sfx\.js|town_audio(?:_core)?\.js|townAudioSettings/, file);
  }
});

test('the App audio service still ships its named sounds', () => {
  const service = fs.readFileSync(path.join(project, 'lib/services/game_sfx.dart'), 'utf8');
  const names = service.match(/static const names = \{([^}]+)}/)[1].matchAll(/'([a-z]+)'/g);
  for (const [, name] of names) {
    const file = path.join(project, 'assets/audio/sfx', `${name}.wav`);
    assert.ok(fs.statSync(file).size < 40_000, file);
  }
});
