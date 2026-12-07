import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LINES, VOICE } from '../src/lines.js';

const root = new URL('../audio/', import.meta.url);
const m = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));

test('every file in the audio manifest exists', () => {
  for (const e of Object.values(m.vo)) assert.ok(existsSync(new URL(e.f, root)), e.f);
  for (const f of Object.values(m.music)) assert.ok(existsSync(new URL(f, root)), f);
});

test('part one is fully voiced: entry and radio room lines, items, and the duty tape', () => {
  const keys = Object.keys(LINES), from = keys.indexOf('introAnte'), to = keys.indexOf('stencilRadio');
  const scope = [...keys.slice(from, to + 1), ...keys.filter(k => k.startsWith('item_')), 'wrongCombo', 'bit'];
  const texts = scope.flatMap(k => [].concat(LINES[k])).concat(VOICE.duty);
  for (const t of texts) assert.ok(m.vo[t], 'no recording for: ' + t);
  for (const t of texts) assert.ok(m.vo[t].d > 1 && m.vo[t].d < 12, 'odd length for: ' + t);
});

test('the whole chapter is voiced: every BIT, hint and Harbor line (relay printouts stay text)', () => {
  const texts = Object.entries(LINES).filter(([k]) => !k.startsWith('relay')).flatMap(([, v]) => [].concat(v))
    .concat(VOICE.duty, VOICE.harbor || []).filter(t => typeof t === 'string');
  const missing = texts.filter(t => !m.vo[t]);
  assert.deepEqual(missing, []);
});

test('every room has a music track', () => {
  for (const r of ['entry', 'radio', 'guard', 'coast']) assert.ok(m.music[r], r);
});
