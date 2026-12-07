import test from 'node:test';
import assert from 'node:assert/strict';
import { faceMask, inFace, FACE_HEX } from '../src/bitface.js';
import { paintChars, paintPortrait, ATLAS_W, BIT, FACE_W, FACE_THR, SCREEN, A, BIT_FACE_HEX } from '../src/chars.js';

// Locked v3 geometry from Protocol Rebirth docs/bit-character-spec.md.
test('analytic master: eye centres, smile ends and bottom are inside; gaps are outside', () => {
  for (const [u, v] of [[257, 370], [743, 370], [315, 534], [685, 534], [500, 649]]) assert.ok(inFace(u, v), `${u},${v}`);
  for (const [u, v] of [[500, 370], [500, 534], [500, 700], [257, 470], [100, 100]]) assert.ok(!inFace(u, v), `${u},${v}`);
});
test('colour is locked to #75CFCC', () => { assert.equal(FACE_HEX, '#75CFCC'); assert.equal(BIT_FACE_HEX, '#75CFCC'); });

function features(w, thr) {
  const { h, m } = faceMask(w, thr);
  const px = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) px.push([x, y]);
  return { w, h, m, px };
}
for (const [label, w] of [['in-scene', FACE_W], ['close-up', 54]]) {
  test(`${label} face (${w}px, spec minimum 24): symmetric, two vertical eyes, U smile below`, () => {
    assert.ok(w >= 24);
    const { h, m, px } = features(w, FACE_THR);
    for (const [x, y] of px) assert.ok(m[y * w + (w - 1 - x)], `mirror ${x},${y}`);
    const eyeRows = px.filter(([, y]) => y / h < 0.5), leftEye = eyeRows.filter(([x]) => x < w / 2);
    const ex = leftEye.map(p => p[0]), ey = leftEye.map(p => p[1]);
    const ew = Math.max(...ex) - Math.min(...ex) + 1, eh = Math.max(...ey) - Math.min(...ey) + 1;
    assert.ok(eh >= ew * 1.5, `eye ${ew}x${eh} must be a vertical oval`);
    const ecx = (Math.min(...ex) + Math.max(...ex) + 1) / 2 / w;
    assert.ok(Math.abs(ecx - 0.257) < 0.04, `eye centre ${ecx}`);
    const smile = px.filter(([, y]) => y / h >= 0.5);
    const top = Math.min(...smile.map(p => p[1])), bot = Math.max(...smile.map(p => p[1]));
    const wAt = y => smile.filter(p => p[1] === y).map(p => p[0]);
    assert.ok(Math.min(...wAt(top)) < Math.min(...wAt(bot)), 'smile ends sit outside and above its bottom (U)');
    assert.ok(wAt(bot).includes(Math.floor(w / 2)), 'smile is filled at the centre bottom');
    assert.ok(top > Math.max(...ey), 'smile is below the eyes');
  });
}
test('in-scene face is written into the atlas with the face flag on dark glass', () => {
  const a = paintChars(); const { h, m } = faceMask(FACE_W, FACE_THR);
  let face = 0, glass = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < FACE_W; x++) {
    const i = ((SCREEN.y + y) * ATLAS_W + BIT.x0 + SCREEN.x + x) * 4;
    if (m[y * FACE_W + x]) { assert.deepEqual([a[i], a[i + 1], a[i + 2], a[i + 3]], [0x75, 0xCF, 0xCC, A.face]); face++; }
    else { assert.equal(a[i + 3], A.glass); glass++; }
  }
  assert.ok(face > 20 && glass > face * 5);
});
test('close-up portrait uses the exact colour', () => {
  const p = paintPortrait(); let n = 0;
  for (let i = 0; i < p.img.length; i += 4) if (p.img[i] === 0x75 && p.img[i + 1] === 0xCF && p.img[i + 2] === 0xCC) n++;
  assert.ok(n > 120);
});

test('the render-scale atlas carries the same face at 2x, flat #75CFCC', () => {
  const sc = 2, a = paintChars(sc), AW = ATLAS_W * sc; const { h, m } = faceMask(FACE_W * sc, FACE_THR);
  let face = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < FACE_W * sc; x++) {
    const i = ((SCREEN.y * sc + y) * AW + (BIT.x0 + SCREEN.x) * sc + x) * 4;
    if (m[y * FACE_W * sc + x]) { assert.deepEqual([a[i], a[i + 1], a[i + 2], a[i + 3]], [0x75, 0xCF, 0xCC, A.face]); face++; }
  }
  assert.ok(face > 100);
});
