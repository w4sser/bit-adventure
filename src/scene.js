// Relay K-4, painted procedurally (no sprites, no images). Game logic lives in 320x180 "game pixels";
// the paint buffers are S times finer (640x360) so edges, grain, light and wear get real detail.
// This file holds the shared painting kit, the room shell (same camera in every room) and the radio room.
//   albedo: rgb = surface colour (form shading baked in), a = surface type (see T)
//   emit:   r = CRT glass (cyan), g = lamp bulbs (amber), b = status LED (coral), a = dial/VU backlight (amber)
// Lighting, sky, sea, dust and CRT content are done per frame in the shader.
import { drawText } from './font.js';

export const W = 320, H = 180;           // game pixels (hotspots, walking, characters)
export const S = 2, RW = W * S, RH = H * S;   // render pixels
// Wide screens (phones in landscape) see past the 320-px frame: rooms are painted MX game px wider on each side,
// and the view shows as much of that margin as the screen's aspect needs. Game logic never leaves 0..W.
export const MX = 48, BW = W + 2 * MX, RBW = BW * S, OX = MX * S;
export const T = { BACK: 0, OBJ: 40, FLOOR: 85, PUDDLE: 170, SKY: 255 };
export const VP = [160, 78];             // vanishing point
export const WALL = { x0: 40, x1: 280, y0: 18, y1: 120 };
export const WIN = { x0: 176, y0: 40, x1: 262, y1: 60 };   // embrasure (inclusive)
export const SCOPE = { x0: 73, y0: 40, x1: 95, y1: 54 };
export const DIAL = { x0: 69, y0: 63, x1: 99, y1: 68 };
export const LEVER = { x: 53, y: 78 };   // pivot of the fuse box lever

// Rebirth AD06/v07 palette + ramps derived from it.
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const PAL = {
  navy: hex('#1B2740'), teal: hex('#2E5C63'), granite: hex('#7C7E97'), olive: hex('#8B8B6C'),
  amber: hex('#FF9D4D'), coral: hex('#E4705F'), warn: hex('#D9552F'), cyan: hex('#3FE0D0'),
  bitFace: hex('#75CFCC'), cream: hex('#F2E9D6'),
  concrete: hex('#6f7488'), concreteDk: hex('#545a70'), side: hex('#5a5f76'), ceil: hex('#565c78'),
  floor: hex('#5d6174'), floorDk: hex('#454a5c'), paint: hex('#3a6a72'),
  steel: hex('#5b6a76'), steelDk: hex('#33404b'), steelLt: hex('#8a98a2'),
  green: hex('#5e6b55'), wood: hex('#6b5a44'), paper: hex('#d9d1bc'), tape: hex('#5a3d2b'),
  black: hex('#0b0e15'), glass: hex('#0a1418'), fg: hex('#1a1f2b'), rust: hex('#7a4a30'), moss: hex('#4d5a3a'),
};

export function hash(x, y) { let h = (Math.round(x * 64) * 374761393 + Math.round(y * 64) * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => vnoise(x, y) * 0.6 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * 0.1;

// Floor/wall boundaries (perspective lines through VP), in game pixels (continuous).
export function leftEdge(y) { return y < WALL.y0 ? WALL.x0 - (WALL.y0 - y) * 2 : y <= WALL.y1 ? WALL.x0 : WALL.x0 - (y - WALL.y1) * (120 / 42); }
export function rightEdge(y) { return W - leftEdge(y); }

// Surface normals (pixelcore method: light is computed, never painted). Screen axes: x right, y down, z toward the viewer.
// Albedo holds unlit material colour; the form lives in a normal buffer the shader lights from every lamp's real position.
const q = v => Math.round(v * 127 + 128);
export const N = {
  FACE: [0, 0, 1], FLOOR: [0, -0.86, 0.5], CEIL: [0, 0.86, 0.5], LWALL: [0.86, 0, 0.5], RWALL: [-0.86, 0, 0.5],
  UP: [0, -0.7, 0.71], DOWN: [0, 0.7, 0.71], LEFT: [-0.7, 0, 0.71], RIGHT: [0.7, 0, 0.71],
};
const norm3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// Quantised round normal (dome / ball): 8 directions x 2 tilt levels, flat crown, outer level turned half a sector.
export function domeN(dx, dy) {
  const d = Math.hypot(dx, dy); if (d < 0.38) return N.FACE;
  const lvl = d < 0.75 ? 0 : 1, sec = Math.PI / 4, a = Math.atan2(dy, dx) + (lvl ? sec / 2 : 0);
  const aq = Math.round(a / sec) * sec - (lvl ? sec / 2 : 0), t = lvl ? 0.82 : 0.48;
  return norm3(Math.cos(aq) * t, Math.sin(aq) * t, Math.sqrt(1 - t * t));
}
// Quantised cylinder band normal across u in [0, 1]: flat centre, two tilt levels each side.
export function bandN(u, vertical) {
  const s = (u - 0.5) * 2, a = Math.abs(s), t = a < 0.3 ? 0 : a < 0.7 ? 0.5 : 0.85, v = Math.sign(s) * t;
  return vertical ? norm3(v, 0, Math.sqrt(1 - t * t)) : norm3(0, v, Math.sqrt(1 - t * t));
}

// Painting kit over fresh render buffers. Every coordinate is in game pixels;
// fills are rasterised per render pixel (fn receives fractional game coordinates), single dots are S x S blocks.
// Buffers: alb (rgb material, a surface type), emi (emission channels), nrm (rgb normal, a = open-ness / AO, 255 open).
export function makeKit() {
  const alb = new Uint8Array(RBW * RH * 4), emi = new Uint8Array(RBW * RH * 4), nrm = new Uint8Array(RBW * RH * 4);
  // Render-pixel coordinates are relative to the game frame (x 0 = game x 0); the buffer starts OX to the left.
  const out = (hx, hy) => hx < -OX || hy < 0 || hx >= RW + OX || hy >= RH, at = (hx, hy) => (hy * RBW + hx + OX) * 4;
  for (let i = 0; i < nrm.length; i += 4) { nrm[i] = 128; nrm[i + 1] = 128; nrm[i + 2] = 255; nrm[i + 3] = 255; }
  const nput = (hx, hy, n) => { const i = at(hx, hy); nrm[i] = q(n[0]); nrm[i + 1] = q(n[1]); nrm[i + 2] = q(n[2]); };
  const px = (hx, hy, c, t, k = 1, n = N.FACE) => {
    if (out(hx, hy)) return;
    const i = at(hx, hy);
    alb[i] = Math.min(255, c[0] * k); alb[i + 1] = Math.min(255, c[1] * k); alb[i + 2] = Math.min(255, c[2] * k); alb[i + 3] = t;
    nput(hx, hy, n);
  };
  const glowH = (hx, hy, ch, v) => { if (out(hx, hy)) return; emi[at(hx, hy) + ch] = v; };
  const set = (x, y, c, t, k = 1, n = N.FACE) => { const hx = Math.floor(x * S + 1e-6), hy = Math.floor(y * S + 1e-6); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) px(hx + i, hy + j, c, t, k, n); };
  const glow = (x, y, ch, v) => { const hx = Math.floor(x * S + 1e-6), hy = Math.floor(y * S + 1e-6); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) glowH(hx + i, hy + j, ch, v); };
  // Inclusive game-pixel rect, filled per render pixel.
  const span = (a, b) => [Math.floor(a * S + 1e-6), Math.floor((b + 1) * S + 1e-6) - 1];
  // fn(x, y, hx, hy) → [colour, type, k?, normal?] or null
  const fill = (x0, y0, x1, y1, fn) => {
    const [ha, hb] = span(x0, x1), [va, vb] = span(y0, y1);
    for (let hy = va; hy <= vb; hy++) for (let hx = ha; hx <= hb; hx++) { const r = fn(hx / S, hy / S, hx, hy); if (r) px(hx, hy, r[0], r[1], r[2] ?? 1, r[3] || N.FACE); }
  };
  const rect = (x0, y0, x1, y1, c, t, fn, n = N.FACE) => {
    const [ha, hb] = span(x0, x1), [va, vb] = span(y0, y1);
    for (let hy = va; hy <= vb; hy++) for (let hx = ha; hx <= hb; hx++) px(hx, hy, c, t, fn ? fn(hx / S, hy / S) : 1, n);
  };
  const glowRect = (x0, y0, x1, y1, ch, v) => { const [ha, hb] = span(x0, x1), [va, vb] = span(y0, y1); for (let hy = va; hy <= vb; hy++) for (let hx = ha; hx <= hb; hx++) glowH(hx, hy, ch, typeof v === 'function' ? v(hx / S, hy / S) : v); };
  // Material grain in clusters of S x S render px (no lone-px speckle).
  const grain = (s, a) => (x, y) => 1 + (vnoise(x * s, y * s) - 0.5) * a + (hash(Math.floor(x), Math.floor(y)) - 0.5) * a * 0.5;
  // Box: flat mid-tone face, bevel bands facing out (2 render px), sparse rivets as tiny domes. The shader lights the bevels.
  const box = (x0, y0, x1, y1, c, t = T.OBJ, g = 0.12) => {
    const [ha, hb] = span(x0, x1), [va, vb] = span(y0, y1), gr = grain(0.4, g), bev = (hb - ha > 8 && vb - va > 8) ? 2 : 1;
    for (let hy = va; hy <= vb; hy++) for (let hx = ha; hx <= hb; hx++) {
      const dt = hy - va, db = vb - hy, dl = hx - ha, dr = hb - hx, m = Math.min(dt, db, dl, dr);
      let n = N.FACE;
      if (m < bev) n = m === dt ? N.UP : m === db ? N.DOWN : m === dl ? N.LEFT : N.RIGHT;
      px(hx, hy, c, t, gr(hx / S, hy / S), n);
    }
    if (hb - ha > 18 && vb - va > 18) for (const [rx, ry] of [[ha + 4, va + 4], [hb - 5, va + 4], [ha + 4, vb - 5], [hb - 5, vb - 5]]) {
      px(rx, ry, c, t, 1, N.UP); px(rx + 1, ry, c, t, 1, N.RIGHT); px(rx, ry + 1, c, t, 1, N.LEFT); px(rx + 1, ry + 1, c, t, 1, N.DOWN);
    }
  };
  const disc = (cx, cy, r, c, t, k = 1) => {
    const rr = r * r + r * 0.6, R = Math.sqrt(rr) + 0.01;
    for (let hy = Math.floor((cy - r - 1) * S); hy <= (cy + r + 2) * S; hy++) for (let hx = Math.floor((cx - r - 1) * S); hx <= (cx + r + 2) * S; hx++) {
      const dx = (hx + 0.5) / S - (cx + 0.5), dy = (hy + 0.5) / S - (cy + 0.5);
      if (dx * dx + dy * dy <= rr) px(hx, hy, c, t, k, r >= 1 ? domeN(dx / R, dy / R) : N.FACE);
    }
  };
  const ring = (cx, cy, r, c, t, k = 1) => {
    for (let hy = Math.floor((cy - r - 1) * S); hy <= (cy + r + 2) * S; hy++) for (let hx = Math.floor((cx - r - 1) * S); hx <= (cx + r + 2) * S; hx++) {
      const dx = (hx + 0.5) / S - (cx + 0.5), dy = (hy + 0.5) / S - (cy + 0.5), d = Math.hypot(dx, dy);
      if (d <= r + 0.5 && d > r - 0.6) px(hx, hy, c, t, k, domeN(dx / (r + 0.5), dy / (r + 0.5)));
    }
  };
  // Thin line in render pixels (w render px thick), for wires and edges; a 2+ px line is round (top faces up).
  const line = (x0, y0, x1, y1, c, t, k = 1, w = 1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * S * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const u = i / n, hx = Math.floor((x0 + (x1 - x0) * u) * S), hy = Math.floor((y0 + (y1 - y0) * u) * S); for (let j = 0; j < w; j++) px(hx, hy + j, c, t, k, w > 1 ? (j === 0 ? N.UP : j === w - 1 ? N.DOWN : N.FACE) : N.FACE); }
  };
  // Hanging cable between two points, sagging by `sag` game pixels; round.
  const cable = (x0, y0, x1, y1, sag, c, t = T.OBJ, w = 2) => {
    const n = Math.ceil(Math.abs(x1 - x0) * S * 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n, hx = Math.floor((x0 + (x1 - x0) * u) * S), y = y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag, hy = Math.floor(y * S);
      for (let j = 0; j < w; j++) px(hx, hy + j, c, t, 1, j === 0 ? N.UP : N.DOWN);
    }
  };
  // Pipe (cylinder): one flat tone, banded normals across its width.
  const pipe = (x0, y0, x1, y1, c, t = T.OBJ, vertical = false) => {
    const [ha, hb] = span(x0, x1), [va, vb] = span(y0, y1);
    for (let hy = va; hy <= vb; hy++) for (let hx = ha; hx <= hb; hx++) {
      const u = vertical ? (hx - ha + 0.5) / (hb - ha + 1) : (hy - va + 0.5) / (vb - va + 1);
      px(hx, hy, c, t, 1 + (hash(Math.floor(hx / S), Math.floor(hy / S)) - 0.5) * 0.05, bandN(u, vertical));
    }
  };
  const blend = (hx, hy, c, a) => {
    if (out(hx, hy)) return;
    const i = at(hx, hy); for (let j = 0; j < 3; j++) alb[i + j] = alb[i + j] * (1 - a) + c[j] * a;
  };
  // Stencil text; on walls (T.BACK) it gets sprayed edges: soft overspray dots around each stroke.
  const text = (s, x, y, c, t, sc = 1, wear = 0.15) => drawText(s, x, y, (px_, py) => {
    if (sc > 1 && hash(px_ * 3, py * 7) <= wear) return;               // only big stencils wear; small labels stay legible
    if (t === T.BACK) for (let n = 0; n < 5; n++) { const ox = (hash(px_ + n, py) - 0.5) * 2.4, oy = (hash(px_, py + n) - 0.5) * 2.4; const hx = Math.floor((px_ + 0.5 + ox) * S), hy = Math.floor((py + 0.5 + oy) * S); blend(hx, hy, c, 0.2); blend(hx + 1, hy, c, 0.14); }
    if (t === T.BACK) { const hx = Math.floor(px_ * S), hy = Math.floor(py * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) blend(hx + i, hy + j, c, 0.82 + hash(px_, py) * 0.12); }   // paint on the wall keeps the wall's form
    else set(px_, py, c, t, 0.9 + hash(px_, py) * 0.15);
  }, sc);
  // Fine print: the 3x5 font in render pixels (labels, gauges, calendars).
  const textH = (s, x, y, c, t, k0 = 0.95) => drawText(s, Math.round(x * S), Math.round(y * S), (hx, hy) => px(hx, hy, c, t, k0));
  // Occlusion: darken the open-ness byte (0..1 multiplier), kept where already deeper.
  const occ = (hx, hy, v) => { if (out(hx, hy)) return; const i = at(hx, hy) + 3; nrm[i] = Math.min(nrm[i], Math.round(255 * v)); };

  return { alb, emi, nrm, px, nput, set, blend, textH, occ, glow, glowH, glowRect, fill, rect, box, disc, ring, line, cable, pipe, text, grain };
}

// Room shell shared by all three rooms: side walls, ceiling, back wall, floor, ceiling beam, pipe run.
// It is identical in every room, so it is painted once and copied.
let SHELL = null;
export function paintShell(k) {
  if (!SHELL) { const s = makeKit(); paintShellOnce(s); SHELL = { alb: s.alb, emi: s.emi, nrm: s.nrm }; }
  k.alb.set(SHELL.alb); k.emi.set(SHELL.emi); k.nrm.set(SHELL.nrm);
}
function paintShellOnce(k) {
  const { px, rect, pipe, cable, disc, ring, occ, grain } = k;
  const gSide = grain(0.35, 0.12), gCeil = grain(0.3, 0.1), gWall = grain(0.25, 0.12), gFloor = grain(0.2, 0.14);
  // Texture follows structure: every tone patch is a whole unit (formwork panel, floor slab, wall strip),
  // each unit a whole ramp step lighter/darker and a little out of plane, so lamp light breaks at the seams.
  const step = (a, b) => 1 + Math.round((hash(a * 7 + 1, b * 13 + 2) - 0.5) * 2.6) * 0.045;
  const tilt = (a, b, base, amt = 0.12) => norm3(base[0] + (hash(a, b + 9) - 0.5) * amt * 2, base[1] + (hash(a + 5, b) - 0.5) * amt * 2, base[2]);
  const ROWS = [120, 126, 137, 153, 176, 999];
  for (let hy = 0; hy < RH; hy++) for (let hx = -OX; hx < RW + OX; hx++) {
    const x = hx / S, y = hy / S;
    const le = leftEdge(y), re = rightEdge(y);
    if (x < le || x >= re) {                                   // side walls: vertical strips
      const left = x < le, d = left ? le - x : x - re;
      const bandY = 84 + (left ? (WALL.x0 - x) : (x - WALL.x1)) * 0.05;
      const c = y > bandY ? PAL.paint : PAL.side;
      const xs = left ? x : W - x, strip = xs < 14 ? 0 : xs < 27 ? 1 : 2;
      let kk = gSide(x, y) * step(strip + (left ? 0 : 7), y > bandY ? 1 : 0);
      const joint = left ? (x >= 14 && x < 14.5) || (x >= 27 && x < 27.5) : (x >= W - 15 && x < W - 14.5) || (x >= W - 28 && x < W - 27.5);
      if (joint) { kk *= 0.82; occ(hx, hy, 0.6); }
      if (Math.abs(y - bandY) < 0.5) kk *= 1.12;
      px(hx, hy, c, T.BACK, kk, tilt(strip, left ? 1 : 2, left ? N.LWALL : N.RWALL, 0.06));
      if (d < 1.5) occ(hx, hy, 0.55 + d * 0.25);                // inner corner with the back wall
    } else if (y < WALL.y0) {                                  // ceiling
      const strip = y < 6 ? 0 : y < 12 ? 1 : 2;
      let kk = gCeil(x, y) * step(strip, 3);
      if (y === 6 || y === 12) { kk *= 0.85; occ(hx, hy, 0.6); }
      px(hx, hy, PAL.ceil, T.BACK, kk, N.CEIL);
      if (y > WALL.y0 - 3) occ(hx, hy, 0.55 + (WALL.y0 - y) * 0.15);
    } else if (y < WALL.y1 + 1) {                              // back wall: formwork panels
      const painted = y >= 84, cx = Math.floor((x - WALL.x0) / 40), cy = y < 52 ? 0 : painted ? 2 : 1;
      let c = painted ? PAL.paint : PAL.concrete;
      let kk = gWall(x, y) * step(cx, cy);
      let n = tilt(cx, cy, N.FACE);
      // paint fails by blocks (5 x 3 game px cells), not in round blobs
      if (painted) {
        const bx = Math.floor((x + (Math.floor((y - 84) / 2) % 2) * 1.5) / 3), by = Math.floor((y - 84) / 2);
        if (fbm(bx * 0.33 + 4, by * 0.5) > 0.64) { c = PAL.concrete; kk = gWall(x, y) * step(cx, 1) * 0.94; }
        else { const bu = Math.floor((x + (Math.floor((y - 85) / 2) % 2) * 1.5) / 3); if (y >= 85 && fbm(bu * 0.33 + 4, Math.floor((y - 85) / 2) * 0.5) > 0.64 && (y - 84) % 2 < 0.5) kk *= 0.8; }   // paint lip over a chip
      }
      const seamX = (x - WALL.x0) % 40 < 0.5, seamY = (y >= 52 && y < 52.5) || (y >= 84 && y < 84.5);
      if (seamX || seamY) { kk *= 0.8; occ(hx, hy, 0.62); n = N.FACE; }
      // formwork tie holes on a grid: 2x2 cluster, deep
      const tx = (x - WALL.x0 - 20) % 40, ty = (y - 35) % 33;
      if (!painted && tx >= -0.5 && tx < 0.5 && ty >= 0 && ty < 1) { kk *= 0.6; occ(hx, hy, 0.4); }
      // damp runs down from the pipe run: vertical streaks (gravity is the structure)
      const st = vnoise(x * 0.7, y * 0.025 + 3), fade = Math.max(0, 1 - (y - 34) / 70);
      if (y > 34 && st > 0.68) kk *= 1 - (st - 0.68) * 0.8 * fade;
      px(hx, hy, c, T.BACK, kk, n);
      if (y < WALL.y0 + 3) occ(hx, hy, 0.5 + (y - WALL.y0) * 0.16);
      if (y > WALL.y1 - 3) occ(hx, hy, 0.5 + (WALL.y1 + 1 - y) * 0.16);
    } else {                                                   // floor: slabs in perspective
      const t = (y - VP[1]) / (WALL.y1 - VP[1]), X = VP[0] + (x - VP[0]) / t;
      const col = Math.floor((X - WALL.x0) / 40); let row = 0; while (y >= ROWS[row]) row++;
      let kk = gFloor(x, y) * step(col + 20, row);
      let n = tilt(col, row + 30, N.FLOOR, 0.1);
      const jx = Math.abs(((X - WALL.x0) % 40 + 40) % 40) * t < 0.5, jy = ROWS.some(r => y >= r && y < r + 0.5);
      if (jx || jy) { kk *= 0.78; occ(hx, hy, 0.6); n = N.FLOOR; }
      if (fbm(x * 0.06, y * 0.15) > 0.68) kk *= 0.86;                                            // oil (soft organic: round is right)
      px(hx, hy, hash(Math.floor(x), Math.floor(y)) > 0.992 ? PAL.olive : PAL.floor, T.FLOOR, kk, n);
      if (y < WALL.y1 + 4) occ(hx, hy, 0.45 + (y - WALL.y1 - 1) * 0.18);
    }
  }
  // Ceiling beam: a flat front with a down-facing soffit edge.
  for (let hy = 2 * S; hy < 10 * S; hy++) for (let hx = -OX; hx < RW + OX; hx++) {
    const x = hx / S, y = hy / S;
    if (x < leftEdge(y) || x >= rightEdge(y)) continue;
    const n = hy < 2 * S + 2 ? N.UP : hy >= 10 * S - 2 ? N.DOWN : N.FACE;
    px(hx, hy, PAL.concreteDk, T.BACK, grain(0.4, 0.1)(x, y), n);
  }
  for (let hx = -OX; hx < RW + OX; hx++) { const x = hx / S; if (x >= leftEdge(10) && x < rightEdge(10)) for (let j = 0; j < 3; j++) occ(hx, 10 * S + j, 0.5 + j * 0.15); }

  // 2. Pipe run and cable tray along the back wall.
  pipe(WALL.x0, 23, WALL.x1, 27, PAL.steel);
  rect(WALL.x0, 31, WALL.x1, 31, PAL.steelDk, T.OBJ, null, N.UP);
  for (let x = WALL.x0; x < WALL.x1; x += 34) {
    cable(x, 32, Math.min(WALL.x1, x + 34), 32, 3, PAL.black);
    cable(x + 17 - 17 * (x === WALL.x0), 33, Math.min(WALL.x1, x + 34), 33, 2, PAL.navy);
  }
  for (let x = WALL.x0 + 6; x < WALL.x1; x += 34) { k.box(x, 22, x + 1, 32, PAL.steelDk, T.OBJ, 0.05); rect(x - 1, 22, x + 2, 22, PAL.steelDk, T.OBJ, null, N.UP); }
  disc(150, 25, 3, PAL.coral, T.OBJ, 0.8); ring(150, 25, 3, PAL.warn, T.OBJ, 0.7); disc(150, 25, 0, PAL.steelDk, T.OBJ);  // valve wheel
  // Old wiring draped along the ceiling between hooks on the beam.
  for (const [x0, x1, y, sg, c] of [[22, 96, 11, 4.5, PAL.black], [96, 158, 11, 3.5, PAL.black], [190, 252, 11, 4, PAL.black], [252, 300, 11, 5, PAL.black], [60, 128, 13, 2.5, PAL.navy], [214, 268, 13, 3, [60, 40, 34]]]) {
    cable(x0, y, x1, y, sg, c, T.OBJ, 2);
    for (const hx of [x0, x1]) rect(hx, y - 1, hx, y, PAL.steelDk, T.OBJ);
  }
}

// Doorway in a side wall, in perspective (back-wall-plane Y 54..120). side: 1 right, -1 left.
export function doorway(k, side, glowAmt = 70) {
  const { px, glowH } = k;
  for (let hxr = 289 * S; hxr < 313 * S; hxr++) {
    const xr = hxr / S;
    const s = (xr - VP[0]) / (WALL.x1 - VP[0]), top = VP[1] + (54 - VP[1]) * s, bot = VP[1] + (120 - VP[1]) * s;
    const hx = side > 0 ? hxr : RW - 1 - hxr;
    for (let hy = Math.floor((top - 2) * S); hy <= Math.ceil(bot * S); hy++) {
      const y = hy / S;
      const frame = xr < 291 || xr >= 311 || y < top;
      if (frame) px(hx, hy, PAL.concrete, T.BACK, 1, xr < 291 ? (side > 0 ? N.LEFT : N.RIGHT) : y < top ? N.DOWN : side > 0 ? N.RWALL : N.LWALL);
      else {
        const kk = (y - top) / (bot - top);
        px(hx, hy, kk > 0.82 ? PAL.floorDk : PAL.navy, kk > 0.82 ? T.FLOOR : T.BACK, 0.55 + kk * 0.35, kk > 0.82 ? N.FLOOR : N.FACE);
        k.occ(hx, hy, 0.35 + kk * 0.4);
        if (kk > 0.82) glowH(hx, hy, 3, Math.round(glowAmt * (1 - Math.abs(xr - 300) / 12)));
      }
    }
  }
}

// Final render-pixel pass: weathering and depth that only exist at the finer grid.
// Drop shadows behind wall-mounted objects, contact shadows on the floor, crisp edges, cracks, damp streaks, rust drips, grit.
// Static per-pixel wear fields (cracks, moss, grit) depend only on position: computed once.
let WF = null;
function wearFields() {
  if (WF) return WF;
  const NN = RBW * RH, crackW = new Uint8Array(NN), crackF = new Uint8Array(NN), moss = new Uint8Array(NN), grit = new Uint8Array(NN);
  for (let hy = 0; hy < RH; hy++) for (let bx = 0; bx < RBW; bx++) {
    const hx = bx - OX, i = hy * RBW + bx, x = hx / S, y = hy / S, cx = Math.floor(x), cy = Math.floor(y);
    const cr = Math.abs(fbm(x * 0.09 + 11, y * 0.09 + 5) - 0.5), cm = vnoise(x * 0.035 + 2, y * 0.035);
    if (cr < 0.0035 && cm > 0.64) crackW[i] = 1;
    if (y > WALL.y1 - 10 && y <= WALL.y1 + 1 && fbm(x * 0.15, y * 0.3) > 0.62 + (WALL.y1 - y) * 0.012) moss[i] = 1;
    const fc = Math.abs(fbm(x * 0.07 + 3, y * 0.18 + 1) - 0.5);
    if (fc < 0.0045 && vnoise(x * 0.05, y * 0.1 + 4) > 0.6) crackF[i] = 1;
    const g = hash(cx * 2.1, cy * 3.3);                                     // grit in 2x2 clusters, never lone px
    grit[i] = g > 0.994 ? 2 : g < 0.003 ? 1 : 0;
  }
  return (WF = { crackW, crackF, moss, grit });
}

// Final render-pixel pass: wear and contact that only exist at the finer grid.
// Contact occlusion goes to the normal buffer's open-ness byte (the shader dims fill light by it, key light less);
// cracks, moss, rust and grit are material and stay in albedo. No outlines: edges are bevels the lamps light.
export function weather(k, opt = {}) {
  const { alb, emi, nrm } = k, F = wearFields();
  const NN = RBW * RH, ty = new Uint8Array(NN);
  for (let i = 0; i < NN; i++) ty[i] = alb[i * 4 + 3];
  const drips = opt.drips || [];
  const occ = (i, v) => { const j = i * 4 + 3; const b = Math.round(255 * v); if (b < nrm[j]) nrm[j] = b; };
  for (let hy = 1; hy < RH - 1; hy++) for (let bx = 1; bx < RBW - 1; bx++) {
    const hx = bx - OX, i = hy * RBW + bx, t = ty[i], o = i * 4;
    if (t === T.SKY || t === T.PUDDLE || (emi[o] | emi[o + 1] | emi[o + 2] | emi[o + 3])) continue;
    let kk = 1, tint = null, tintA = 0;
    if (t === T.BACK) {
      // contact: things mounted on the wall shade it below and to the right (lamps hang high)
      for (let d = 1; d <= 6; d++) { const j = i - d * RBW - (d >> 1); if (j > 0 && ty[j] === T.OBJ) { occ(i, 0.45 + 0.55 * (d / 7)); break; } }
      if (F.crackW[i]) { kk = 0.72; occ(i, 0.7); }
      if (F.moss[i]) { tint = PAL.moss; tintA = 0.45; }
      if (drips.length && hy < 60 * S) {
        const x = hx / S, y = hy / S;
        for (const dx of drips) { const ddx = x - dx[0]; if (ddx >= 0 && ddx < dx[2] && y > dx[1] && y < dx[1] + dx[3] * (0.6 + 0.4 * hash(Math.floor(x), 7))) { tint = PAL.rust; tintA = 0.55 * (1 - (y - dx[1]) / dx[3]); } }
      }
    } else if (t === T.FLOOR) {
      for (let d = 1; d <= 5; d++) { const j = i - d * RBW; if (j > 0 && ty[j] === T.OBJ) { occ(i, 0.4 + 0.6 * (d / 6)); break; } }
      if (F.crackF[i]) { kk = 0.7; occ(i, 0.7); }
      if (F.grit[i] === 2) kk *= 1.3; else if (F.grit[i] === 1) kk *= 0.65;
    } else if (t === T.OBJ) {
      // crevice: an object px boxed in by other objects' edges stays open; one under an overhang of a different object darkens a little
      if (ty[i - RBW] === T.OBJ && ty[i + RBW] !== T.OBJ && ty[i + RBW] !== T.SKY) occ(i, 0.8);
      continue;
    } else continue;
    for (let c = 0; c < 3; c++) {
      let v = alb[o + c] * kk;
      if (tint) v = v * (1 - tintA) + tint[c] * (alb[o + c] / 110) * tintA;
      alb[o + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  return k;
}

// Rust drips under the pipe-run brackets, shared by the rooms.
export const PIPE_DRIPS = (() => { const d = []; for (let x = WALL.x0 + 6; x < WALL.x1; x += 34) d.push([x, 33, 1.5, 6 + ((x * 7) % 13)]); return d; })();

// Radio room. st: { reel, lamp, slide, cabinetOpen, drive }
export function paintRadio(st = {}) {
  const k = makeKit();
  const { alb, emi, px, set, glow, glowRect, fill, rect, box, disc, ring, line, cable, pipe, text, grain } = k;
  paintShell(k);
  // Left side wall: vertical riser pipe with a valve.
  fill(33, 0, 37, H - 1, (x, y) => x < leftEdge(y) - 1 ? [PAL.steel, T.OBJ, 1, bandN((x + 0.25 - 33) / 5, true)] : null);
  for (const cy of [30, 70, 104]) rect(32, cy, 38, cy + 1, PAL.steelDk, T.OBJ, (x, y) => y === cy ? 1.3 : 0.8);   // pipe clamps
  disc(35, 46, 2, PAL.coral, T.OBJ, 0.75); set(35, 46, PAL.steelDk, T.OBJ);
  doorway(k, 1); doorway(k, -1);
  // 3. Embrasure: deep concrete reveal around the window (window pixels become SKY).
  rect(WIN.x0 - 5, WIN.y0 - 5, WIN.x1 + 5, WIN.y1 + 5, PAL.concreteDk, T.BACK, grain(0.4, 0.12));
  for (let x = WIN.x0 - 5; x <= WIN.x1 + 5; x++) { set(x, WIN.y0 - 5, PAL.concrete, T.BACK, 1.25); set(x, WIN.y1 + 5, PAL.concrete, T.BACK, 0.55); }
  rect(WIN.x0 - 4, WIN.y0 - 4, WIN.x1 + 4, WIN.y0 - 1, PAL.concreteDk, T.BACK, (x, y) => 0.45 + (y - WIN.y0 + 4) * 0.03);      // soffit, in shadow
  rect(WIN.x0 - 4, WIN.y1 + 1, WIN.x1 + 4, WIN.y1 + 4, PAL.concrete, T.FLOOR, (x, y) => 1.05 - (y - WIN.y1) * 0.06);         // sill, catches light
  for (let y = WIN.y0 - 1; y <= WIN.y1 + 1; y++) for (let i = 1; i <= 4; i++) { set(WIN.x0 - i, y, PAL.concreteDk, T.BACK, 0.6 + i * 0.05); set(WIN.x1 + i, y, PAL.concrete, T.BACK, 0.95 - i * 0.05); }
  rect(WIN.x0, WIN.y0, WIN.x1, WIN.y1, PAL.black, T.SKY);
  for (const bx of [205, 233]) for (let y = WIN.y0; y <= WIN.y1; y++) { set(bx, y, PAL.steelDk, T.OBJ, 0.7); }                 // two steel mullions

  // 4. Fuse box (hotspot) with conduit to the pipe run and a caged lamp above.
  rect(51, 28, 52, 63, PAL.steelDk, T.OBJ, (x) => x === 51 ? 1.2 : 0.8);
  box(44, 64, 62, 92, PAL.green);
  rect(46, 66, 60, 90, PAL.green, T.OBJ, grain(0.5, 0.1)); 
  for (let x = 46; x <= 60; x++) set(x, 66, PAL.green, T.OBJ, 0.7);
  text('MAIN', 46, 68, PAL.cream, T.OBJ, 1, 0.02);
  rect(LEVER.x - 1, 71, LEVER.x + 1, 86, PAL.black, T.OBJ);                                  // lever slot (lever drawn in shader)
  for (let i = 0; i < 4; i++) { set(47 + i, 88, PAL.amber, T.OBJ, 0.8); set(51 + i, 88, PAL.black, T.OBJ); }
  rect(46, 40, 52, 41, PAL.steelDk, T.OBJ); rect(47, 42, 51, 47, PAL.steelDk, T.OBJ, () => 0.9); // lamp cage L
  rect(48, 43, 50, 46, [255, 214, 160], T.OBJ); for (let y = 43; y <= 46; y++) for (let x = 48; x <= 50; x++) glow(x, y, 1, 255);
  for (let y = 42; y <= 47; y += 2) for (let x = 47; x <= 51; x++) set(x, y, PAL.steelDk, T.OBJ, 1.1);

  // 5. Radio rack: oscilloscope, receiver with tuning dial, VU meters, grille.
  box(64, 34, 104, 120, PAL.steelDk, T.OBJ, 0.08);
  box(69, 37, 99, 57, PAL.steel, T.OBJ);
  rect(SCOPE.x0 - 1, SCOPE.y0 - 1, SCOPE.x1 + 1, SCOPE.y1 + 1, PAL.black, T.OBJ);
  rect(SCOPE.x0, SCOPE.y0, SCOPE.x1, SCOPE.y1, PAL.glass, T.OBJ);
  for (let y = SCOPE.y0; y <= SCOPE.y1; y++) for (let x = SCOPE.x0; x <= SCOPE.x1; x++) glow(x, y, 0, 255);
  for (const kx of [72, 77, 82]) { set(kx, 56, PAL.steelLt, T.OBJ); set(kx + 1, 56, PAL.black, T.OBJ); }
  box(66, 60, 102, 75, PAL.steel, T.OBJ);
  rect(DIAL.x0, DIAL.y0, DIAL.x1, DIAL.y1, [235, 190, 130], T.OBJ);
  for (let y = DIAL.y0; y <= DIAL.y1; y++) for (let x = DIAL.x0; x <= DIAL.x1; x++) glow(x, y, 3, 230);
  for (let x = DIAL.x0 + 1; x < DIAL.x1; x += 3) { set(x, DIAL.y0, PAL.wood, T.OBJ, 0.6); if ((x - DIAL.x0) % 6 === 1) set(x, DIAL.y0 + 1, PAL.wood, T.OBJ, 0.6); }
  disc(74, 72, 2, PAL.black, T.OBJ, 1.4); set(73, 71, PAL.steelLt, T.OBJ); disc(94, 72, 2, PAL.black, T.OBJ, 1.4); set(93, 71, PAL.steelLt, T.OBJ);
  text('247', 80, 70, PAL.cream, T.OBJ, 1, 0.05);
  for (const vx of [69, 86]) {
    box(vx, 77, vx + 13, 83, PAL.steelDk, T.OBJ);
    rect(vx + 1, 78, vx + 12, 82, [225, 175, 115], T.OBJ);
    for (let y = 78; y <= 82; y++) for (let x = vx + 1; x <= vx + 12; x++) glow(x, y, 3, 170);
    for (let i = 0; i < 4; i++) set(vx + 4 + i, 82 - i, PAL.black, T.OBJ);
  }
  for (let y = 87; y <= 105; y += 2) rect(68, y, 100, y, PAL.black, T.OBJ, () => 1.3);
  box(64, 112, 104, 120, PAL.steelDk, T.OBJ, 0.05);
  rect(66, 113, 102, 113, PAL.steel, T.OBJ, () => 0.8);

  // 6. Clipboard with the frequency, hung above the desk.
  rect(110, 44, 122, 62, PAL.wood, T.OBJ, grain(0.6, 0.15)); rect(111, 46, 121, 61, PAL.paper, T.OBJ, grain(0.8, 0.08));
  rect(114, 43, 118, 45, PAL.steelLt, T.OBJ);
  for (const ly of [49, 57, 59]) for (let x = 112; x <= 120; x++) if (hash(x, ly) > 0.3) set(x, ly, PAL.steelDk, T.OBJ, 0.9);
  drawText('247', 111, 51, (x, y) => set(x, y, PAL.warn, T.OBJ, 0.85));

  // 7. Desk with reel-to-reel tape deck and a microphone.
  rect(108, 99, 168, 104, PAL.olive, T.FLOOR, (x, y) => (0.62 + (y - 99) * 0.05) * grain(0.5, 0.1)(x, y));
  for (let x = 108; x <= 168; x++) set(x, 104, PAL.olive, T.OBJ, 1.0);
  box(108, 105, 168, 126, PAL.green, T.OBJ, 0.08);
  for (const dx of [112, 140]) { box(dx, 108, dx + 24, 116, PAL.green, T.OBJ, 0.06); rect(dx + 10, 111, dx + 14, 112, PAL.steelLt, T.OBJ, () => 0.9); }
  for (let x = 106; x <= 170; x++) for (let y = 127; y <= 129; y++) set(x, y, PAL.floorDk, T.FLOOR, 0.45 + (y - 127) * 0.15);
  box(116, 76, 153, 98, PAL.steel, T.OBJ);
  rect(118, 78, 151, 93, PAL.steelDk, T.OBJ, () => 1.05);
  disc(126, 85, 7, PAL.steelLt, T.OBJ, 0.95); disc(126, 85, 5, PAL.tape, T.OBJ, 1.0);
  ring(126, 85, 5, PAL.tape, T.OBJ, 1.4); disc(126, 85, 1, PAL.steelLt, T.OBJ, 1.2);
  for (const [ox, oy] of [[0, -3], [3, 2], [-3, 2]]) set(126 + ox, 85 + oy, PAL.black, T.OBJ);
  if (st.reel) {                                                                                   // second reel, back where it belongs
    disc(143, 85, 7, PAL.steelLt, T.OBJ, 0.9); disc(143, 85, 3, PAL.tape, T.OBJ, 1.0); disc(143, 85, 1, PAL.steelLt, T.OBJ, 1.2);
    for (let x = 126; x <= 143; x++) set(x, 92, PAL.tape, T.OBJ, 1.2);                               // tape path under the heads
  } else { ring(143, 85, 7, PAL.steel, T.OBJ, 0.8); disc(143, 85, 1, PAL.steelLt, T.OBJ, 1.3); }    // empty right spindle
  rect(131, 93, 138, 95, PAL.steelLt, T.OBJ, () => 0.9);
  for (let i = 0; i < 6; i++) rect(120 + i * 5, 96, 122 + i * 5, 97, i === 2 ? PAL.coral : PAL.cream, T.OBJ, () => 0.75);
  for (let y = 84; y <= 98; y++) set(162, y, PAL.steelDk, T.OBJ, 1.1);
  rect(159, 97, 165, 98, PAL.steelDk, T.OBJ); rect(160, 80, 164, 84, PAL.black, T.OBJ, () => 1.5); set(161, 81, PAL.steelLt, T.OBJ);
  rect(154, 96, 157, 98, PAL.cream, T.OBJ, () => 0.8);                                            // coffee mug
  set(158, 97, PAL.cream, T.OBJ, 0.6);

  // 8. Hanging lamp over the desk.
  line(136.5, 0, 136.5, 19, PAL.black, T.OBJ, 1, 1); line(136, 0, 136, 19, PAL.steelDk, T.OBJ, 1.1, 1);
  fill(130, 18, 142, 25, (x, y) => { const hw = 2.4 + (y - 18.5) * 0.95, dx = x + 0.5 / S - 136.5; if (y < 18.5 || Math.abs(dx) > hw) return null; return [PAL.teal, T.OBJ, y >= 25 ? 0.7 : 1, y >= 25 ? N.DOWN : norm3((dx / hw) * 0.8, -0.45, 0.6)]; });
  rect(133, 26, 139, 26, [255, 220, 170], T.OBJ); for (let x = 133; x <= 139; x++) glow(x, 26, 1, 255);

  // 9. Hand-drawn chart of the islands, and the room stencil.
  rect(184, 68, 207, 88, PAL.paper, T.OBJ, grain(0.7, 0.12));
  for (let x = 184; x <= 207; x++) set(x, 88, PAL.paper, T.OBJ, 0.6);
  for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2; set(193 + Math.cos(a) * 5 + Math.sin(a * 3) * 1.5, 77 + Math.sin(a) * 3, PAL.teal, T.OBJ, 0.9); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; set(202 + Math.cos(a) * 3, 83 + Math.sin(a) * 2, PAL.teal, T.OBJ, 0.9); }
  set(191, 76, PAL.coral, T.OBJ); set(200, 72, PAL.warn, T.OBJ); set(200, 71, PAL.coral, T.OBJ, 1.2);
  // Older hydrophone-network chart, pinned beside the island map. Examinable, not a puzzle.
  rect(157, 67, 181, 86, [214, 198, 158], T.OBJ, grain(0.65, 0.14));
  rect(157, 67, 181, 67, [196, 178, 130], T.OBJ);
  rect(165, 65, 169, 67, [200, 180, 90], T.OBJ);   // tape
  // faded coastline
  for (let i = 0; i < 22; i++) set(160 + i, 74 + Math.round(Math.sin(i * 0.7) * 1.4 + (i > 12 ? 1 : 0)), PAL.navy, T.OBJ, 0.85);
  // hydrophone stations in the 'water', linked by a faint net
  const hs = [[162, 79], [167, 81], [171, 78], [175, 82], [178, 80]];
  for (let i = 0; i < hs.length - 1; i++) {
    const [ax, ay] = hs[i], [bx, by] = hs[i + 1], n = 5;
    for (let t = 0; t <= n; t++) set(ax + Math.round((bx - ax) * t / n), ay + Math.round((by - ay) * t / n), [90, 110, 130], T.OBJ, 0.7);
  }
  for (const [x, y] of hs) { set(x, y, PAL.teal, T.OBJ, 1.2); set(x + 1, y, PAL.teal, T.OBJ, 0.8); }
  set(171, 78, PAL.navy, T.OBJ, 1.3); set(172, 78, PAL.navy, T.OBJ, 1.0);  // K-4 among them
  // a later trace, different ink, that does not follow the net
  for (let i = 0; i < 8; i++) set(163 + i, 83 + Math.round(Math.sin(i * 1.4) * 1.6), PAL.tape, T.OBJ, 1.0);
  set(170, 84, PAL.coral, T.OBJ, 1.1);
  text('K-4', 143, 40, PAL.cream, T.BACK, 2, 0.06);
  text('RADIO', 144, 53, PAL.cream, T.BACK, 1, 0.03);
  text('ROOM', 146, 60, PAL.cream, T.BACK, 1, 0.03);
  // Slide projector on a stand, aimed at the bare wall right of the chart.
  for (const lx of [174, 185]) for (let y = 104; y <= 128; y++) set(lx + (y - 104) * (lx < 180 ? -0.12 : 0.12), y, PAL.steelDk, T.OBJ, 1.1);
  for (let y = 104; y <= 127; y++) set(180, y, PAL.steelDk, T.OBJ, 0.9);
  box(173, 101, 186, 104, PAL.steelDk, T.OBJ);
  box(172, 92, 185, 100, [72, 78, 70], T.OBJ, 0.1);
  for (let x = 174; x <= 183; x += 2) set(x, 93, PAL.black, T.OBJ);                                // vents
  box(186, 94, 189, 98, PAL.steel, T.OBJ); set(189, 96, st.lamp ? [255, 230, 180] : PAL.black, T.OBJ); // lens
  if (st.lamp) glow(189, 96, 1, 200);
  rect(175, 89, 181, 91, PAL.steelDk, T.OBJ);                                                       // slide carrier
  // The slide on the wall: three letters in Morse (emit.a, lit only when the lamp is in and the room has power).
  if (st.slide) {
    const SX = 214, SY = 69, SW = 31, SH = 27;
    const marks = new Set();
    const mark = (x, y, w) => { for (let i = 0; i < w; i++) for (let j = 0; j < 2; j++) marks.add((x + i) + ',' + (y + j)); };
    drawText('SHIFT', SX + 3, SY + 2, (x, y) => marks.add(x + ',' + y));
    mark(SX + 5, SY + 10, 2); mark(SX + 9, SY + 10, 2); mark(SX + 13, SY + 10, 2);                 // S ...
    mark(SX + 5, SY + 16, 2);                                                                       // E .
    mark(SX + 5, SY + 22, 2); mark(SX + 9, SY + 22, 7);                                             // A .-
    for (let y = SY; y < SY + SH; y++) for (let x = SX; x < SX + SW; x++) {
      const edge = x === SX || y === SY || x === SX + SW - 1 || y === SY + SH - 1;
      glow(x, y, 3, marks.has(x + ',' + y) ? 0 : edge ? 70 : 150);
    }
  }

  // 10. The sealed cabinet with status LED and caged lamp above.
  box(250, 58, 280, 120, PAL.steelDk, T.OBJ, 0.08);
  if (!st.cabinetOpen) {
    box(252, 60, 278, 110, [70, 86, 96], T.OBJ, 0.1);
    for (const hy of [66, 100]) rect(252, hy, 253, hy + 4, PAL.steelLt, T.OBJ, () => 0.8);
    text('SEALED', 254, 66, PAL.cream, T.OBJ, 1, 0.04);
    rect(264, 61, 266, 62, [255, 140, 120], T.OBJ); for (let x = 264; x <= 266; x++) for (let y = 61; y <= 62; y++) glow(x, y, 2, 255);
  } else {
    rect(252, 60, 278, 110, PAL.black, T.OBJ, (x, y) => 0.9 + (y - 60) * 0.004);                  // open: dark interior, two shelves
    for (const sy of [76, 96]) { rect(252, sy, 278, sy + 1, PAL.steel, T.OBJ, () => 0.8); }
    for (let y = 58; y <= 112; y++) for (let x = 281; x <= 286; x++) set(x, y + Math.round((x - 281) * 0.6), [70, 86, 96], T.OBJ, x === 281 ? 1.2 : 0.75);  // door swung out
    rect(263, 62, 265, 63, [120, 255, 200], T.OBJ); for (let x = 263; x <= 265; x++) for (let y = 62; y <= 63; y++) glow(x, y, 0, 255);
    if (!st.drive) {                                                                                 // the Encrypted Drive
      box(258, 86, 272, 95, [44, 52, 60], T.OBJ, 0.05); rect(260, 88, 266, 89, PAL.steelLt, T.OBJ, () => 0.8);
      set(270, 88, [120, 255, 230], T.OBJ); glow(270, 88, 0, 255);
    }
  }
  // Morse alphabet card and the key, wired into the cabinet lock.
  const card = st.cabinetOpen ? 238 : 255;
  rect(card, 77, card + 18, 95, PAL.paper, T.OBJ, grain(0.8, 0.08));
  for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) { const x = card + 2 + c * 6, y = 79 + r * 3; set(x, y, PAL.black, T.OBJ, 0.8); if ((r + c) % 3) set(x + 2, y, PAL.black, T.OBJ, 0.8), set(x + 3, y, PAL.black, T.OBJ, 0.8); else set(x + 2, y, PAL.black, T.OBJ, 0.8); }
  const kx = st.cabinetOpen ? 240 : 259;
  rect(kx, 103, kx + 13, 106, PAL.wood, T.OBJ, (x, y) => y === 103 ? 1.3 : 0.9);                   // key base
  rect(kx + 2, 101, kx + 10, 101, [200, 160, 90], T.OBJ); set(kx + 10, 100, PAL.black, T.OBJ); set(kx + 11, 100, PAL.black, T.OBJ); set(kx + 10, 99, PAL.black, T.OBJ, 1.4);
  for (let y = 98; y <= 102; y++) set(kx + 4, y, [200, 160, 90], T.OBJ, 0.8);
  for (let y = 112; y <= 119; y++) for (let x = 251; x <= 279; x++) set(x, y, ((x + y) >> 2) & 1 ? PAL.warn : PAL.black, T.OBJ, 0.75);
  rect(269, 40, 275, 41, PAL.steelDk, T.OBJ); rect(270, 42, 274, 47, PAL.steelDk, T.OBJ, () => 0.9);
  rect(271, 43, 273, 46, [255, 214, 160], T.OBJ); for (let y = 43; y <= 46; y++) for (let x = 271; x <= 273; x++) glow(x, y, 1, 255);
  for (let y = 42; y <= 47; y += 2) for (let x = 270; x <= 274; x++) set(x, y, PAL.steelDk, T.OBJ, 1.1);

  // 11. Puddle under the embrasure (shader reflects the room in it; emit.a = depth into the water).
  fill(176, 143, 240, 159, (X, Y, hx, hy) => {
    const x = X - 208, y = Y - 151, d = (x * x) / 1000 + (y * y) / 42 + (vnoise(x * 0.15 + 3, y * 0.5) - 0.5) * 0.55;
    if (d >= 1) return null;
    k.glowH(hx, hy, 3, Math.round(255 * Math.min(1, (1 - d) * 2.5)));
    return [PAL.floorDk, T.PUDDLE, 0.8];
  });
  // Service hatch in the floor (opens after the drive is taken). Closed it is just a steel plate.
  if (st.hatchOpen) {
    rect(44, 136, 72, 150, PAL.black, T.OBJ, () => 1.4);
    for (let y = 138; y <= 148; y += 3) rect(48, y, 68, y, PAL.steelDk, T.OBJ, () => 0.9);  // ladder
    for (let y = 136; y <= 150; y++) for (let x = 44; x <= 72; x++) if (y === 136 || y === 150 || x === 44 || x === 72) set(x, y, PAL.steelLt, T.OBJ, 1.1);
    // door flipped open
    box(74, 136, 86, 150, PAL.steel, T.OBJ, 0.08);
    for (let y = 137; y <= 149; y++) for (let x = 45; x <= 71; x++) glow(x, y, 1, Math.round(80 + (y - 137) * 8));
  } else {
    box(44, 136, 72, 150, PAL.steelDk, T.FLOOR, 0.08);
    rect(44, 136, 72, 136, PAL.steelLt, T.FLOOR, () => 1.1);
    rect(56, 141, 60, 145, PAL.steel, T.FLOOR, () => 0.9); // handle
  }
  // Floor drain grate and a loose cable run in the foreground.
  for (let y = 164; y <= 168; y++) for (let x = 150; x <= 164; x++) set(x, y, (x + y) % 2 ? PAL.black : PAL.steelDk, T.FLOOR, y === 164 ? 1.4 : 1);
  for (let hx = 46 * S; hx < 150 * S; hx++) { const hy = Math.floor((171 + Math.sin(hx / S * 0.07) * 2.5) * S); px(hx, hy - 1, PAL.steel, T.FLOOR, 0.6); px(hx, hy, PAL.black, T.FLOOR, 1.5); px(hx, hy + 1, PAL.black, T.FLOOR, 1.1); }
  // 12. Foreground framing silhouettes: coiled cable bottom-left, crate bottom-right.
  fill(-MX, 156, 45, H - 1, (x, y) => {
    const dx = (x - 14) / 30, dy = (y - 176) / 16, d = dx * dx + dy * dy;
    if (d >= 1) return null;
    const ringk = 0.7 + 0.5 * Math.abs(Math.sin(Math.sqrt(d) * 14));
    return [PAL.fg, T.OBJ, ringk * (y < 160 + Math.abs(dx) * 4 ? 1.6 : 1)];
  });
  crate(k, 288, 148);
  drawText('K4', 296, 156, (x, y) => set(x, y, PAL.olive, T.OBJ, 0.9));
  // Clutter: stopped clock, wiring from the rack, fire extinguisher and a hazard sign under the slide wall, floor litter.
  wallClock(k, 131, 50, 5);
  for (const cx of [70, 74, 96]) k.cable(cx, 31, cx + 2, 34, 0.5, PAL.black, T.OBJ, 2);
  warnSign(k, 196, 101, 11, 'bolt');
  extinguisher(k, 224, 103);
  k.textH('RX-7  CH 1-3', 69, 108.5, PAL.cream, T.OBJ, 0.55);
  debris(k, 84, 132, 260, 178, 46, 3);
  weather(k, { drips: PIPE_DRIPS });
  return k;
}
export const paintScene = paintRadio;

// Wooden ammo crate at the frame edge (foreground), planks, nails and a stencil band.
export function crate(k, x0, y0) {
  const g = k.grain(0.5, 0.15);
  k.fill(x0, y0, W - 1 + MX, H - 1, (x, y) => {
    let kk = 1, n = N.FACE;
    if (y < y0 + 1) n = N.UP; else if (x < x0 + 0.5) n = N.LEFT;
    if ((y - y0) % 9 === 0 && y > y0) { kk *= 0.6; n = N.DOWN; } else if ((y - y0 - 0.5) % 9 === 0 && y > y0) n = N.UP;
    kk *= 1 + (vnoise(x * 2.2, y * 0.25) - 0.5) * 0.25;                 // wood grain along the planks
    if (((x - x0 - 2) % 9 === 0 || (x - x0 - 2.5) % 9 === 0) && (y - y0) % 9 > 1.5 && (y - y0) % 9 < 2.5) kk *= 1.6;   // nail heads
    return [[40, 42, 34], T.OBJ, kk * g(x, y), n];
  });
}

// ---------------- Props: background clutter that carries the world (not hotspots) ----------------
export function extinguisher(k, x, y) {                    // (x, y) = top-left of the cylinder, 5 x 14 game px
  const red = [176, 46, 36];
  k.pipe(x, y + 2, x + 4, y + 15, red, T.OBJ, true);
  k.rect(x, y + 6, x + 4, y + 8, PAL.cream, T.OBJ, (xx) => 0.75 + 0.35 * Math.max(0, 1 - Math.abs((xx - x) / 5 - 0.32) * 1.7));
  k.textH('CO2', x + 0.6, y + 6.4, PAL.black, T.OBJ, 1);
  k.rect(x + 1, y, x + 3, y + 1, PAL.black, T.OBJ, (xx, yy) => yy === y ? 1.6 : 1);       // valve
  k.rect(x + 3, y - 1, x + 6, y - 1, PAL.steelDk, T.OBJ, () => 1.2);                     // lever
  k.cable(x + 4, y + 1, x + 6, y + 12, 1.5, PAL.black, T.OBJ, 2);                         // hose
  k.rect(x - 1, y + 4, x + 5, y + 4, PAL.steelDk, T.OBJ, () => 1.0);                      // wall bracket
}
export function warnSign(k, x, y, w = 12, glyph = 'bolt') {  // yellow triangle, apex at (x + w/2, y)
  const h = w * 0.86;
  k.fill(x - 1, y - 1, x + w + 1, y + h + 1, (xx, yy) => {
    const u = (yy - y) / h; if (u < 0 || u > 1) return null;
    const half = u * w / 2, dx = Math.abs(xx + 0.25 - (x + w / 2));
    if (dx > half + 0.6) return null;
    const edge = dx > half - 0.6 || u > 1 - 1.2 / h;
    return edge ? [PAL.black, T.OBJ, 1.2] : [[214, 172, 52], T.OBJ, 0.95 + hash(xx, yy) * 0.1];
  });
  const cx = x + w / 2;
  if (glyph === 'bolt') { k.line(cx + 1, y + h * 0.35, cx - 1, y + h * 0.62, PAL.black, T.OBJ, 1, 2); k.line(cx - 1, y + h * 0.62, cx + 1.2, y + h * 0.62, PAL.black, T.OBJ, 1, 1); k.line(cx + 1.2, y + h * 0.62, cx - 0.6, y + h * 0.88, PAL.black, T.OBJ, 1, 2); }
  else { k.line(cx, y + h * 0.35, cx, y + h * 0.7, PAL.black, T.OBJ, 1, 2); k.px(Math.floor(cx * S), Math.floor((y + h * 0.82) * S), PAL.black, T.OBJ); k.px(Math.floor(cx * S), Math.floor((y + h * 0.82) * S) + 1, PAL.black, T.OBJ); }
}
export function wallClock(k, cx, cy, r, hh = 4.8, mm = 47) {   // stopped clock
  k.disc(cx, cy, r + 1, PAL.steelDk, T.OBJ, 1.0);
  k.disc(cx, cy, r, PAL.cream, T.OBJ, 0.85);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rr = r - 0.8; k.px(Math.floor((cx + 0.5 + Math.cos(a) * rr) * S), Math.floor((cy + 0.5 + Math.sin(a) * rr) * S), PAL.black, T.OBJ, 1); }
  const hand = (a, len, w) => k.line(cx + 0.5, cy + 0.5, cx + 0.5 + Math.cos(a) * len, cy + 0.5 + Math.sin(a) * len, PAL.black, T.OBJ, 1, w);
  hand((hh / 12) * Math.PI * 2 - Math.PI / 2, r * 0.5, 2); hand((mm / 60) * Math.PI * 2 - Math.PI / 2, r * 0.8, 1);
  k.ring(cx, cy, r + 1, PAL.steelLt, T.OBJ, 0.9);
}
export function shelf(k, x0, x1, y, items) {                // wall shelf with brackets; items = [[x, w, h, colour, kind]]
  k.box(x0, y, x1, y + 1, PAL.wood, T.OBJ, 0.1);
  for (const bx of [x0 + 2, x1 - 3]) k.line(bx, y + 1.5, bx + 2, y + 4, PAL.steelDk, T.OBJ, 1, 1);
  for (const [x, w, h, c, kind] of items) {
    if (kind === 'can') { k.pipe(x, y - h, x + w - 1, y - 1, c, T.OBJ, true); k.rect(x, y - h, x + w - 1, y - h, PAL.steelLt, T.OBJ, () => 0.9); }
    else if (kind === 'helmet') k.fill(x, y - h, x + w, y - 1, (xx, yy) => { const dx = (xx - x - w / 2) / (w / 2), dy = (yy - y + 0.5) / h; return dx * dx + dy * dy < 1 ? [c, T.OBJ, 0.7 + 0.5 * Math.max(0, -dx * 0.6 - dy * 0.5)] : null; });
    else { k.box(x, y - h, x + w - 1, y - 1, c, T.OBJ, 0.08); k.rect(x, y - h + 2, x + w - 1, y - h + 2, PAL.cream, T.OBJ, () => 0.7); }   // binder
  }
}
export function calendar(k, x, y) {                          // 1960s wall calendar, one month, days crossed off
  k.rect(x, y, x + 13, y + 17, PAL.paper, T.OBJ, (xx, yy) => (0.92 + hash(xx, yy) * 0.08) * (yy === y ? 0.8 : 1));
  k.rect(x, y, x + 13, y + 5, [150, 70, 56], T.OBJ, (xx, yy) => 0.85 + hash(xx, yy) * 0.1);
  k.textH('NOV', x + 1.5, y + 1.2, PAL.cream, T.OBJ, 1);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const hx = Math.round((x + 1 + c * 2) * S), hy = Math.round((y + 7 + r * 2.5) * S);
    k.px(hx, hy, PAL.black, T.OBJ, 1.4); k.px(hx + 1, hy, PAL.black, T.OBJ, 1.4);
    if (r * 6 + c < 17) { k.px(hx - 1, hy - 1, [170, 40, 30], T.OBJ, 1); k.px(hx + 2, hy + 1, [170, 40, 30], T.OBJ, 1); k.px(hx, hy, [170, 40, 30], T.OBJ, 1); k.px(hx + 1, hy + 1, [170, 40, 30], T.OBJ, 1); }
  }
  k.px(Math.round((x + 6.5) * S), Math.round((y - 0.5) * S), PAL.steelLt, T.OBJ, 1.2);
}
export function junction(k, x, y, w = 8, h = 7, upTo = 31) {  // grey junction box with conduit up to the cable tray
  k.pipe(x + w / 2 - 0.5, upTo, x + w / 2 + 0.5, y - 1, PAL.steel, T.OBJ, true);
  k.box(x, y, x + w, y + h, [84, 92, 98], T.OBJ, 0.08);
  k.textH('JB', x + 1.5, y + 1.5, PAL.cream, T.OBJ, 0.8);
  for (const [sx, sy] of [[x + 1, y + h - 1], [x + w - 1, y + h - 1]]) k.px(Math.round(sx * S), Math.round(sy * S), PAL.steelLt, T.OBJ, 1.2);
}
// Scattered floor litter in a box: paper scraps, bolts, butts, grit. Deterministic per seed.
export function debris(k, x0, y0, x1, y1, n, seed = 1) {
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(i, seed) * (x1 - x0), y = y0 + hash(seed, i) * (y1 - y0), kind = hash(i + seed, i * 3) * 10;
    const hx = Math.floor(x * S), hy = Math.floor(y * S);
    if (kind < 2.5) { const w = 2 + Math.floor(hash(i, 7) * 4), h = 1 + Math.floor(hash(7, i) * 2); for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) k.px(hx + a + (b ? 1 : 0), hy + b, PAL.paper, T.FLOOR, 0.62 + hash(a, b + i) * 0.1); k.px(hx, hy + h, PAL.black, T.FLOOR, 1.2); }
    else if (kind < 5) { k.px(hx, hy, PAL.steelLt, T.FLOOR, 0.9); k.px(hx + 1, hy, PAL.steelDk, T.FLOOR, 1); }
    else if (kind < 6) { k.px(hx, hy, PAL.cream, T.FLOOR, 0.8); k.px(hx + 1, hy, PAL.cream, T.FLOOR, 0.75); k.px(hx + 2, hy, [170, 110, 60], T.FLOOR, 0.8); }
    else { k.px(hx, hy, PAL.floorDk, T.FLOOR, 0.7 + hash(i, 3) * 0.6); }
  }
}
