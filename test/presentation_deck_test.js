'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const deck = require('../web_dashboard/assets/presentation_deck.js');

const web = path.join(__dirname, '..', 'web_dashboard');
const html = fs.readFileSync(path.join(web, 'presentation.html'), 'utf8');

test('arrow keys, page keys, Home and End turn pages within bounds', () => {
  assert.equal(deck.keyStep('ArrowRight', 0, 10), 1);
  assert.equal(deck.keyStep('ArrowRight', 9, 10), 9);
  assert.equal(deck.keyStep('ArrowLeft', 0, 10), 0);
  assert.equal(deck.keyStep('PageUp', 4, 10), 3);
  assert.equal(deck.keyStep('Home', 6, 10), 0);
  assert.equal(deck.keyStep('End', 2, 10), 9);
  assert.equal(deck.keyStep('a', 2, 10), null);
});

test('a #page link opens that slide and bad hashes open the first', () => {
  assert.equal(deck.fromHash('#3', 10), 2);
  assert.equal(deck.fromHash('#99', 10), 9);
  assert.equal(deck.fromHash('#x', 10), 0);
  assert.equal(deck.fromHash('', 10), 0);
});

test('numbers count up and land exactly on the target', () => {
  assert.equal(deck.countAt(1348, 0), 0);
  assert.ok(deck.countAt(1348, 600) > 0 && deck.countAt(1348, 600) < 1348);
  assert.equal(deck.countAt(1348, 5000), 1348);
});

test('every slide has art that exists, a heading and only known characters', () => {
  const sprites = require('../web_dashboard/assets/sprite_player.js');
  const ids = new Set(sprites.CATALOG.characters.map(c => c.id));
  const slides = html.match(/<section class="deck-slide"/g) || [];
  assert.ok(slides.length >= 8);
  for (const m of html.matchAll(/data-art(?:-tall)?="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(web, m[1])), m[1]);
  for (const m of html.matchAll(/data-who="([^"]+)"/g)) assert.ok(ids.has(m[1]), m[1]);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
});

test('the public deck and speaker script have separate pages', () => {
  assert.doesNotMatch(html, /assets\/app\.js/);
  assert.doesNotMatch(html, /presentationSteps|講者小抄/);
  const scriptPage = fs.readFileSync(path.join(web, 'presentation-script.html'), 'utf8');
  for (const id of ['presentationSteps', 'presentationTitle', 'presentationText', 'presentationNext', 'presentationCopy', 'presentationDownload']) {
    assert.match(scriptPage, new RegExp(`id="${id}"`), id);
  }
});
