// Characters generated in code into one small RGBA atlas (no sprite files).
// Alpha flags: 255 lit surface, 230 BIT screen glass (flat), 200 BIT face (#75CFCC, flat),
// 180 amber lamp (emits), 160 cyan gear light (emits). 0 = empty.
import { faceMask, FACE_HEX, FACE_RGB } from './bitface.js';

export const OP = { w: 32, h: 60, footX: 16, frames: 5 };            // frames 0 idle, 1-4 walk; atlas x = frame*32
export const BIT = { x0: 160, w: 37, h: 41, cx: 18, cy: 19 };        // anchor = body centre
export const ATLAS_W = 197, ATLAS_H = 60;
export const BIT_FACE_HEX = FACE_HEX;
export const FACE_W = 27, FACE_THR = 0.45;                          // spec: >= 24 px; 27 px gives clean 2x4 eyes and a tapered U
export const SCREEN = { x: 5, y: 8 };                                // face box origin inside the BIT cell
export const A = { surf: 255, glass: 230, face: 200, amber: 180, cyan: 160 };

// Palette sampled from OP01 (Protocol Rebirth assets/operators) and the BIT body sheet, lifted for a dark room.
const C = {
  coat: [102, 86, 67], coatL: [130, 110, 85], coatD: [68, 57, 45], coatI: [46, 39, 32],
  hood: [98, 83, 65], hoodL: [128, 108, 84], hoodD: [62, 52, 41],
  mask: [16, 16, 19], visor: [46, 52, 60],
  suit: [44, 44, 50], suitL: [70, 70, 80], suitD: [26, 26, 30],
  pad: [74, 74, 82], boot: [30, 28, 28], bootL: [54, 50, 48], glove: [28, 28, 32],
  gun: [58, 60, 66], gunL: [88, 92, 100], gunD: [34, 35, 40],
  pack: [64, 66, 72], packL: [90, 92, 100], packD: [42, 44, 50],
  strap: [36, 34, 32], cyan: [79, 208, 220],
  bit: [52, 92, 92], bitL: [84, 128, 124], bitD: [30, 56, 58], rust: [112, 82, 58],
  bez: [14, 22, 26], glass: [11, 34, 40], dark: [22, 26, 28], amber: [255, 157, 77],
};

// sc = render scale: the atlas is ATLAS_W*sc x ATLAS_H*sc; shapes are rasterised per render pixel so edges
// and form light get finer, single detail dots become sc x sc blocks. sc = 1 is the original game-pixel atlas.
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
export function paintChars(sc = 1) {
  const AW = ATLAS_W * sc, AH = ATLAS_H * sc;
  const a = new Uint8Array(AW * AH * 4);
  const setH = (x, y, c, al = 255) => { if (x < 0 || y < 0 || x >= AW || y >= AH) return; const i = (y * AW + x) * 4; a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = al; };
  const set = (x, y, c, al = 255) => { x = Math.round(x) * sc; y = Math.round(y) * sc; for (let j = 0; j < sc; j++) for (let i = 0; i < sc; i++) setH(x + i, y + j, c, al); };
  const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  // filled polygon with baked form light: top/left edge light, right/bottom edge dark
  const poly = (ox, pts, b, l, d, clip) => {
    let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let hy = Math.floor(y0) * sc; hy < (Math.ceil(y1) + 1) * sc; hy++) for (let hx = Math.floor(x0) * sc; hx < (Math.ceil(x1) + 1) * sc; hx++) {
      const I = (u, v) => inPoly(pts, (u + .5) / sc, (v + .5) / sc);
      if (!I(hx, hy) || (clip && !clip(Math.floor(hx / sc), hy / sc))) continue;
      let c = b;
      if (!I(hx - 1, hy) || !I(hx, hy - 1)) c = l; else if (!I(hx + 1, hy) || !I(hx, hy + 1)) c = d;
      else if (sc > 1 && (!I(hx - 2, hy) || !I(hx, hy - 2))) c = mix(b, l, 0.5);
      setH(ox * sc + hx, hy, c);
    }
  };
  // thick segment
  const seg = (ox, x0, y0, x1, y1, w, c, cl) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2 * sc) + 1;
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      const hx0 = Math.round(ox + x - (w >> 1)) * sc, hy0 = Math.round(y * sc - (sc - 1) / 2);
      for (let k = 0; k < w * sc; k++) for (let j = 0; j < sc; j++) setH(hx0 + k, hy0 + j, k === 0 && cl ? cl : k === w * sc - 1 && sc > 1 ? mix(c, [0, 0, 0], 0.25) : c); }
  };

  // ---------- Operator (OP01): 60 px, three-quarter view facing right, carbine at low ready ----------
  // The duster hangs open at the front (as on OP01), so the black suit and both legs read between the panels.
  // walk: [near foot dx, far foot dx, near lift, far lift]
  const legs = [[1, -1, 0, 0], [5, -4, 0, 0], [2, -1, 0, 3], [-4, 5, 0, 0], [-1, 2, 3, 0]];
  const sway = [0, 1, 0, -1, 0];
  const hem = [0, 2, 1, 3, 1, 0, 2, 1, 3, 0, 2, 1, 0, 2, 3, 1, 0, 2, 1, 0, 3, 1];
  for (let f = 0; f < OP.frames; f++) {
    const o = f * OP.w, [nd, fd, nl, fl] = legs[f], bob = (f === 2 || f === 4) ? -1 : 0, sw = sway[f];
    const P = (x, y, c, al) => set(o + x, y + bob, c, al);
    const Y = pts => pts.map(([x, y]) => [x, y + bob]);
    const leg = (hx, dx, lift, base, light, pad) => {
      const fx = hx + dx, fy = 55 - lift, kx = hx + dx * 0.5 + 0.5, ky = 44 - lift * 0.6;
      seg(o, hx, 32 + bob, kx, ky + bob, 4, base, light);
      seg(o, kx, ky + bob, fx, fy + bob, 3, base, light);
      set(o + kx, ky - 1 + bob, pad); set(o + kx + 1, ky - 1 + bob, pad); set(o + kx, ky + bob, pad); set(o + kx + 1, ky + bob, pad);
      for (let x = -2; x <= 3; x++) { set(o + fx + x, fy + 1 + bob, x < 2 ? C.bootL : C.boot); set(o + fx + x, fy + 2 + bob, C.boot); set(o + fx + x, fy + 3 + bob, C.boot); }
      set(o + fx + 4, fy + 3 + bob, C.boot);
    };
    // backpack behind the left shoulder, with OP01's cyan light strip
    poly(o, Y([[5, 14], [10, 13], [10, 30], [6, 30], [4, 28], [4, 16]]), C.pack, C.packL, C.packD);
    for (let y = 17; y <= 26; y++) P(5, y, C.cyan, A.cyan);
    P(7, 20, C.packD); P(8, 20, C.packD); P(7, 24, C.packD); P(8, 24, C.packD);
    leg(14, fd, fl, C.suitD, C.suit, C.suit);                                                         // far leg
    // inner coat lining visible behind the legs
    poly(o, Y([[11, 30], [21, 30], [22 + sw, 46], [10 + sw, 46]]), C.coatI, C.coatI, C.coatI, (x, y) => y - bob < 46 - hem[(x + 3) % hem.length] * 0.6 + 1);
    // torso: black suit and chest rig in the open front
    poly(o, Y([[12, 14], [20, 14], [20, 32], [12, 32]]), C.suit, C.suitL, C.suitD);
    for (let y = 17; y <= 28; y += 4) { P(15, y, C.suitL); P(16, y, C.suitL); P(17, y, C.suitD); }
    leg(18, nd, nl, C.suit, C.suitL, C.pad);                                                          // near leg
    for (let x = 12; x <= 20; x++) P(x, 31, C.strap);                                                 // belt
    P(16, 31, C.gunL);
    // coat panels: far (left) panel wide, near (right) panel narrow, ragged hem swinging with the stride
    const cut = (k) => (x, y) => y - bob < 47 - hem[(x + k) % hem.length] + 1;
    poly(o, Y([[10, 13], [14, 13], [13, 24], [12 + sw, 47], [6 + sw, 47], [8, 26], [8, 16]]), C.coat, C.coatL, C.coatD, cut(0));
    poly(o, Y([[19, 13], [22, 14], [23, 26], [25 + sw, 47], [20 + sw, 47], [20, 30], [19, 22]]), C.coat, C.coatL, C.coatD, cut(5));
    for (let y = 27; y <= 45; y++) P(10 + (y > 36 ? sw : 0), y, C.coatD);                             // fold
    P(9, 16, C.coatL); P(9, 17, C.coatL);                                                             // shoulder catch-light
    for (let y = 14; y <= 30; y++) P(11, y, C.strap);                                                 // pack strap
    // carbine at low ready across the body: stock at the hip, muzzle forward and down
    seg(o, 10, 27 + bob, 13, 26 + bob, 3, C.gunD);
    poly(o, Y([[13, 24], [24, 25], [24, 28], [13, 27]]), C.gun, C.gunL, C.gunD);
    seg(o, 24, 26 + bob, 31, 28 + bob, 1, C.gunD, null);
    P(31, 27, C.gun); P(31, 28, C.gun);
    P(16, 23, C.gunD); P(17, 23, C.gunD); P(18, 23, C.gunL);                                         // optic
    P(18, 28, C.gunD); P(18, 29, C.gunD); P(19, 29, C.gunD);                                         // magazine
    for (let x = 19; x <= 23; x++) P(x, 26, C.cyan, A.cyan);                                         // cyan strip
    // arms in coat sleeves, black gloves
    seg(o, 20, 15 + bob, 21, 21 + bob, 3, C.coat, C.coatL);
    seg(o, 21, 21 + bob, 18, 26 + bob, 3, C.coat, C.coatL);
    P(17, 27, C.glove); P(18, 27, C.glove); P(17, 26, C.glove);
    seg(o, 13, 15 + bob, 15, 21 + bob, 2, C.coatD);
    seg(o, 15, 21 + bob, 22, 24 + bob, 2, C.coat, C.coatL);
    P(23, 24, C.glove); P(24, 24, C.glove); P(23, 25, C.glove);
    // pointed hood over a black mask, face covered (OP01)
    poly(o, Y([[13, 1], [15, 1], [18, 3], [20, 6], [21, 10], [20, 13], [11, 13], [10, 8], [10, 4]]), C.hood, C.hoodL, C.hoodD);
    for (let y = 5; y <= 11; y++) for (let x = 16; x <= 20; x++) if (x - 16 <= (y - 4) * 1.2 && x < 20 + (y > 8 ? 1 : 0)) P(x, y, C.mask);
    P(18, 7, C.visor); P(19, 7, C.visor);                                                            // goggle glint
    for (let y = 4; y <= 12; y++) P(15, y, C.hoodD);                                                 // hood rim
    P(12, 12, C.hoodD); P(13, 13, C.coatD); P(19, 13, C.coatD);
  }

  // ---------- BIT: petrol CRT casing, antenna, side module, claw arms, hover thruster ----------
  const b = BIT.x0;
  const B = (x, y, c, al) => set(b + x, y, c, al);
  poly(b, [[4, 4], [33, 4], [35, 6], [35, 33], [33, 35], [4, 35], [2, 33], [2, 6]], C.bit, C.bitL, C.bitD);
  for (let y = 7; y <= 33; y++) B(34, y, C.bitD);                                                      // side plane depth
  for (let x = 4; x <= 33; x++) B(x, 34, C.bitD);
  for (const [x, y] of [[5, 5], [27, 34], [34, 20], [3, 29], [19, 4], [31, 6]]) B(x, y, C.rust);         // wear
  for (let x = 13; x <= 23; x += 2) B(x, 5, C.bitD);                                                   // top vent
  for (let y = 0; y <= 3; y++) B(10, y, y === 1 ? C.amber : C.dark, y === 1 ? A.amber : 255);          // antenna, amber band
  poly(b, [[0, 13], [2, 12], [2, 23], [0, 23]], C.bitD, C.bit, C.bez);                                  // side module
  B(1, 16, C.amber, A.amber);
  for (const s of [-1, 1]) {                                                                           // claw arms
    const x0 = s < 0 ? 3 : 34;
    B(x0 + s, 29, C.dark); B(x0 + s, 30, C.dark); B(x0 + s * 2, 31, C.bitD); B(x0 + s * 2, 32, C.dark);
    B(x0 + s, 33, C.dark); B(x0 + s * 3, 33, C.dark); B(x0 + s, 34, C.dark); B(x0 + s * 3, 34, C.dark);
  }
  poly(b, [[12, 35], [26, 35], [24, 38], [14, 38]], C.dark, C.bitD, C.bez);                              // thruster
  for (let x = 15; x <= 23; x++) B(x, 38, C.cyan, A.cyan);
  for (let x = 17; x <= 21; x++) B(x, 39, C.cyan, A.cyan);
  for (let y = 7; y <= 32; y++) for (let x = 4; x <= 32; x++) B(x, y, C.bez, A.glass);                   // bezel
  const fm = faceMask(FACE_W * sc, FACE_THR);
  for (let y = 0; y < fm.h; y++) for (let x = 0; x < fm.w; x++)
    setH((b + SCREEN.x) * sc + x, SCREEN.y * sc + y, fm.m[y * fm.w + x] ? FACE_RGB : C.glass, fm.m[y * fm.w + x] ? A.face : A.glass);
  if (sc > 1) for (let x = (b + 5) * sc; x < (b + 32) * sc; x++) if (a[(SCREEN.y * sc * AW + x) * 4 + 3] === A.glass) setH(x, SCREEN.y * sc - 1, C.bez, A.glass);
  return a;
}

// Close-up portrait for the dialogue box: BIT's screen at 2.5x the in-scene size, same locked geometry.
export function paintPortrait(w = 64, h = 56) {
  const img = new Uint8ClampedArray(w * h * 4);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; img[i + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = x < 3 || y < 3 || x >= w - 3 || y >= h - 3, corner = (x < 5 || x >= w - 5) && (y < 5 || y >= h - 5) && Math.hypot(Math.min(x, w - 1 - x) - 5, Math.min(y, h - 1 - y) - 5) > 5;
    if (corner) continue;
    set(x, y, edge ? (x < 3 || y < 3 ? C.bitL : C.bitD) : (x < 5 || y < 5 || x >= w - 5 || y >= h - 5) ? C.bez : C.glass);
  }
  for (const [x, y] of [[6, 1], [50, h - 2], [w - 2, 30]]) set(x, y, C.rust);
  const fw = w - 10, fm = faceMask(fw, FACE_THR), oy = Math.round((h - fm.h) / 2);
  for (let y = 0; y < fm.h; y++) for (let x = 0; x < fm.w; x++) if (fm.m[y * fm.w + x]) set(5 + x, oy + y, FACE_RGB);
  return { w, h, img };
}
