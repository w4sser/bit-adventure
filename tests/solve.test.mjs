import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import { LINES, VOICE, HINTS } from '../src/lines.js';
import { ROOMS, clampWalk } from '../src/rooms.js';

const go = (s, room) => G.enterRoom(s, room);
const say = ev => ev.filter(e => e.say).map(e => e.text);

test('the whole five-puzzle chain can be solved from the start', () => {
  const s = G.newState();
  go(s, 'ante');
  assert.equal(G.goal(s), 'fuse');
  G.tap(s, 'note');
  G.tap(s, 'benchFuse'); assert.deepEqual(s.inv, ['fuse']);
  G.use(s, 'fuse', 'radioSlot'); assert.equal(s.f.benchFuse, 'radio');
  G.tap(s, 'lampClip'); G.tap(s, 'spool'); assert.deepEqual(s.inv.sort(), ['lamp', 'reel']);
  go(s, 'radio');
  assert.equal(G.goal(s), 'power');
  assert.ok(G.tap(s, 'main').some(e => e.power));
  assert.ok(G.tap(s, 'rack').some(e => e.ui === 'radio'));
  G.tune(s, 230); assert.equal(s.f.tuned, false);
  assert.ok(G.tune(s, 247).some(e => e.tuned));
  G.use(s, 'reel', 'tape'); assert.equal(s.f.reelIn, true);
  const duty = say(G.tap(s, 'tape'));
  assert.ok(duty.some(t => /two-four/i.test(t)), 'the tape names the extension');
  assert.equal(G.goal(s), 'hangup');
  go(s, 'guard');
  assert.ok(G.tap(s, 'phone').some(e => e.say));        // busy line, no dial yet
  G.tap(s, 'handset'); assert.ok(G.tap(s, 'phone').some(e => e.ui === 'dial'));
  G.dial(s, '24'); assert.equal(s.f.harbor, true);
  go(s, 'radio');
  G.use(s, 'lamp', 'projector'); assert.equal(s.f.lampIn, true);
  assert.ok(G.tap(s, 'morseKey').some(e => e.ui === 'morse'));
  G.key(s, G.decodeMorse(['...', '.', '.-']));
  assert.equal(s.f.cabinetOpen, true);
  const end = G.tap(s, 'cabinet');
  assert.ok(end.some(e => e.exit)); assert.ok(end.some(e => e.end)); assert.ok(s.inv.includes('drive'));
  assert.equal(G.goal(s), 'end');
  const texts = say(end).join(' ');
  assert.match(texts, /glad you brought me/i);
  assert.match(texts, /Hold the line/i);
  assert.doesNotMatch(texts, /REBIRTH-7|PROTOCOL/);
});




test('two misses on the current step earn a hint, nudge before answer', () => {
  const s = G.newState(); go(s, 'ante');
  s.f.benchFuse = 'radio'; s.f.power = true; s.f.tuned = true; s.f.reelIn = true; s.f.tapeHeard = true; s.f.hung = true;
  assert.equal(G.goal(s), 'dial');
  assert.ok(!G.dial(s, '31').some(e => e.hint));
  const h1 = G.dial(s, '42').find(e => e.hint);
  assert.ok(h1 && !/24/.test(h1.text), 'first hint is a nudge');
  G.dial(s, '11'); const h2 = G.dial(s, '12').find(e => e.hint);
  assert.ok(h2 && /24/.test(h2.text), 'second hint gives the answer');
});

test('wrong combos and closed puzzles always answer with a line', () => {
  const s = G.newState(); go(s, 'ante'); G.tap(s, 'benchFuse');
  assert.ok(say(G.use(s, 'fuse', 'note')).length > 0);
  assert.ok(say(G.tap(s, 'main')).length > 0);
  assert.ok(say(G.key(s, 'SEA')).length > 0 && !s.f.cabinetOpen);
});

test('every hotspot answers and every walk target is walkable', () => {
  for (const [room, r] of Object.entries(ROOMS)) for (const h of r.hotspots) {
    const [cx, cy] = clampWalk(room, h.at[0], h.at[1]);
    assert.deepEqual([Math.round(cx), Math.round(cy)], h.at, `${room}/${h.id}`);
    if (h.to) continue;
    const ev = G.tap(G.newState(), h.id);
    assert.ok(ev.length > 0, `${room}/${h.id} answers`);
  }
});

test('canon: Harbor stays undefined, BIT memory is unreliable, no new callsigns', () => {
  const s = G.newState(); go(s, 'ante');
  s.f.benchFuse = 'radio'; s.f.power = true; s.f.tuned = true; s.f.reelIn = true;
  const tape = say(G.tap(s, 'tape'));
  assert.ok(tape.some(t => /I remember this voice/i.test(t)));
  assert.ok(tape.some(t => /I wish I knew why/i.test(t)));
  assert.ok(!tape.some(t => /ceiling tiles/i.test(t)));
  s.f.hung = true;
  const harb = say(G.dial(s, '24'));
  assert.ok(harb.some(t => /Someone answered/i.test(t)));
  const all = [...Object.values(LINES), ...Object.values(VOICE), ...Object.values(HINTS)].flat();
  for (const t of all) {
    assert.ok(!/REBIRTH-7/i.test(t), t);
    assert.ok(!/\bTHIS IS PROTOCOL\b|\bPROTOCOL\./i.test(t), t);
  }
});

test('the hydrophone chart answers and is not a puzzle step', () => {
  const s = G.newState(); go(s, 'radio');
  const ev = G.tap(s, 'hydro');
  assert.match(say(ev)[0], /hydrophone/i);
  assert.equal(G.goal(s), 'fuse');
});
