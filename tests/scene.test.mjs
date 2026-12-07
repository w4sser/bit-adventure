import test from 'node:test';
import assert from 'node:assert/strict';
import { paintRadio, W, H, S, RW, RH, RBW, MX, T, WIN } from '../src/scene.js';
const at = (x, y) => (y * S * RBW + (x + MX) * S) * 4;   // first render pixel of a game pixel
import { ROOMS } from '../src/rooms.js';
import { newState, paintState } from '../src/game.js';

test('every room paints 640x360 render buffers (2x the 320x180 game grid), deterministically', () => {
  const st = paintState(newState());
  for (const r of Object.values(ROOMS)) {
    const a = r.paint(st), b = r.paint(st);
    assert.equal(a.alb.length, RBW * RH * 4); assert.equal(RBW, (W + 2 * MX) * S); assert.equal(RH, H * S); assert.deepEqual(a.alb, b.alb); assert.deepEqual(a.emi, b.emi);
  }
});
test('embrasure is marked as sky so the shader draws the sea', () => {
  const { alb } = paintRadio({});
  const i = at(WIN.x0 + 10, WIN.y0 + 5);
  assert.equal(alb[i + 3], T.SKY);
});
test('only the radio room and the exit shore have sky', () => {
  for (const id of ['ante', 'guard']) {
    const { alb } = ROOMS[id].paint({});
    for (let i = 3; i < alb.length; i += 4) assert.notEqual(alb[i], T.SKY, id);
  }
  const { alb } = ROOMS.coast.paint({});
  let n = 0; for (let i = 3; i < alb.length; i += 4) if (alb[i] === T.SKY) n++;
  assert.ok(n > 1000, 'coast has a sky');
});
test('the slide appears only with the lamp in and the power on', () => {
  const sum = st => { const { emi } = paintRadio(st); let n = 0; for (let y = 69; y < 96; y++) for (let x = 214; x < 245; x++) n += emi[at(x, y) + 3]; return n; };
  assert.equal(sum({ lamp: true, slide: false }), 0);
  assert.ok(sum({ lamp: true, slide: true }) > 1000);
});
test('state shows in the pixels: fuse moved, receiver hung up, cabinet open', () => {
  const diff = (p, a, b) => { const x = p(a).alb, y = p(b).alb; let n = 0; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++; return n; };
  assert.ok(diff(ROOMS.ante.paint, { benchFuse: 'bench' }, { benchFuse: 'radio' }) > 20);
  assert.ok(diff(ROOMS.guard.paint, { hung: false }, { hung: true }) > 20);
  assert.ok(diff(paintRadio, { cabinetOpen: false }, { cabinetOpen: true }) > 200);
  assert.ok(diff(paintRadio, { hatchOpen: false }, { hatchOpen: true }) > 20);
});
