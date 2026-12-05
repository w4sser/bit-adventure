import test from 'node:test';
import assert from 'node:assert/strict';
import { bitFacePixels, FACE_W, FACE_H, BIT_FACE_HEX, paintChars, ATLAS_W, BIT } from '../src/chars.js';

// docs/bit-character-spec.md (Protocol Rebirth): two vertical oval eyes, one filled U smile, #75CFCC, symmetric.
test('BIT face is symmetric and uses the locked colour', () => {
  assert.equal(BIT_FACE_HEX, '#75CFCC');
  const set = new Set(bitFacePixels().map(([x, y]) => `${x},${y}`));
  for (const [x, y] of bitFacePixels()) assert.ok(set.has(`${FACE_W - 1 - x},${y}`), `mirror of ${x},${y}`);
});
test('eyes are vertical (taller than wide) and centred near 25.7% / 74.3% width, 42% height', () => {
  const eye = bitFacePixels().filter(([x, y]) => y <= 5 && x < FACE_W / 2);
  const xs = eye.map(p => p[0]), ys = eye.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
  assert.ok(h > w);
  const cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2 / FACE_W, cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2 / FACE_H;
  assert.ok(Math.abs(cx - 0.257) < 0.05, `eye cx ${cx}`);
  assert.ok(Math.abs(cy - 0.423) < 0.05, `eye cy ${cy}`);
});
test('smile is a U: caps above a filled bottom, below the eyes', () => {
  const m = bitFacePixels().filter(([, y]) => y >= 6);
  const capY = Math.min(...m.map(p => p[1])), botY = Math.max(...m.map(p => p[1]));
  assert.ok(botY > capY);
  const bottom = m.filter(p => p[1] === botY).map(p => p[0]);
  assert.ok(bottom.length >= 3);
});
test('face pixels are flagged emissive in the atlas', () => {
  const a = paintChars();
  const i = ((7 + 3) * ATLAS_W + BIT.x0 + 5 + 3) * 4;
  assert.deepEqual([a[i], a[i + 1], a[i + 2], a[i + 3]], [0x75, 0xCF, 0xCC, 200]);
});
