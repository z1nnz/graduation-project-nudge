const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const web = path.join(__dirname, '..', 'web_dashboard');
const read = name => fs.readFileSync(path.join(web, name), 'utf8');

test('facility navigation uses a full page and keeps old open links working', () => {
  const html = read('town.html');
  assert.doesNotMatch(html, /<iframe|id="townWindowFrame"/);
  const at = name => html.indexOf(name);
  assert.ok(at('town_routes.js') < at('town_window_core.js'));
  assert.ok(at('town_window_core.js') < at('town_window.js'));
  const source = read('assets/town_window.js');
  const core = require('../web_dashboard/assets/town_window_core.js');
  const assigned = [], replaced = [];
  const root = { NudgeTownWindowCore: core, document: { body: { dataset: { page: 'town' } } },
    location: { href: 'https://example.test/nudge/town.html#open=mailbox.html',
      hash: '#open=mailbox.html', assign: value => assigned.push(value), replace: value => replaced.push(value) } };
  new Function('globalThis', source)(root);
  assert.deepEqual(replaced, ['mailbox.html']);
  assert.equal(root.NudgeTownWindow.open('rooms.html?room=12'), true);
  assert.equal(root.NudgeTownWindow.open('https://example.org/rooms.html'), false);
  assert.deepEqual(assigned, ['rooms.html?room=12']);
});

test('every facility with a back-to-town link loads the return route helper', () => {
  for (const name of fs.readdirSync(web).filter(f => f.endsWith('.html'))) {
    const html = read(name);
    const linksTown = /data-town-return|href="town\.html/.test(html);
    if (!linksTown || name === 'town.html' || name === 'index.html' || name === 'login.html') continue;
    assert.match(html, /town_return\.js\?v=3/, name);
  }
});
