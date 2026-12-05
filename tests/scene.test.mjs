import test from 'node:test';
import assert from 'node:assert/strict';
import { paintScene, W, H, T, WIN, HOTSPOTS, clampWalk } from '../src/scene.js';

test('scene buffers are 320x180 RGBA and deterministic', () => {
  const a = paintScene(), b = paintScene();
  assert.equal(a.alb.length, W * H * 4);
  assert.deepEqual(a.alb, b.alb);
  assert.deepEqual(a.emi, b.emi);
});
test('embrasure is marked as sky so the shader draws the sea', () => {
  const { alb } = paintScene();
  const i = ((WIN.y0 + 5) * W + WIN.x0 + 10) * 4;
  assert.equal(alb[i + 3], T.SKY);
});
test('every hotspot is on screen and its walk target is walkable', () => {
  for (const h of HOTSPOTS) {
    const [x0, y0, x1, y1] = h.rect;
    assert.ok(x0 >= 0 && y0 >= 0 && x1 < W && y1 < H, h.id);
    const [cx, cy] = clampWalk(h.at[0], h.at[1]);
    assert.deepEqual([Math.round(cx), Math.round(cy)], h.at, `${h.id} target must already be inside the walk area`);
  }
});
