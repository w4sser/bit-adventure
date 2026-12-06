// Relay K-4, painted procedurally into two 320x180 buffers per room (no sprites, no images).
// This file holds the shared painting kit, the room shell (same camera in every room) and the radio room.
//   albedo: rgb = surface colour (form shading baked in), a = surface type (see T)
//   emit:   r = CRT glass (cyan), g = lamp bulbs (amber), b = status LED (coral), a = dial/VU backlight (amber)
// Lighting, sky, sea, dust and CRT content are done per frame in the shader.
import { drawText } from './font.js';

export const W = 320, H = 180;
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
  black: hex('#0b0e15'), glass: hex('#0a1418'), fg: hex('#1a1f2b'),
};

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Floor/wall boundaries (perspective lines through VP).
export function leftEdge(y) { return y < WALL.y0 ? WALL.x0 - (WALL.y0 - y) * 2 : y <= WALL.y1 ? WALL.x0 : WALL.x0 - (y - WALL.y1) * (120 / 42); }
export function rightEdge(y) { return W - leftEdge(y); }

// Painting kit over a fresh pair of buffers.
export function makeKit() {
  const alb = new Uint8Array(W * H * 4), emi = new Uint8Array(W * H * 4);
  const set = (x, y, c, t, k = 1) => {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    alb[i] = Math.min(255, c[0] * k); alb[i + 1] = Math.min(255, c[1] * k); alb[i + 2] = Math.min(255, c[2] * k); alb[i + 3] = t;
  };
  const glow = (x, y, ch, v) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; emi[(y * W + x) * 4 + ch] = v; };
  const rect = (x0, y0, x1, y1, c, t, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c, t, fn ? fn(x, y) : 1); };
  const grain = (s, a) => (x, y) => 1 + (vnoise(x * s, y * s) - 0.5) * a + (hash(x, y) - 0.5) * a * 0.5;
  // Bevelled box: light top/left edge, dark bottom/right edge (form reads without lights).
  const box = (x0, y0, x1, y1, c, t = T.OBJ, g = 0.12) => {
    rect(x0, y0, x1, y1, c, t, grain(0.4, g));
    for (let x = x0; x <= x1; x++) { set(x, y0, c, t, 1.35); set(x, y1, c, t, 0.55); }
    for (let y = y0 + 1; y < y1; y++) { set(x0, y, c, t, 1.18); set(x1, y, c, t, 0.68); }
  };
  const disc = (cx, cy, r, c, t, k = 1) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) set(cx + x, cy + y, c, t, k); };
  const ring = (cx, cy, r, c, t, k = 1) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.sqrt(x * x + y * y); if (d <= r + 0.5 && d > r - 0.7) set(cx + x, cy + y, c, t, k); } };
  const text = (s, x, y, c, t, sc = 1, wear = 0.15) => drawText(s, x, y, (px, py) => { if (hash(px * 3, py * 7) > wear) set(px, py, c, t, 0.9 + hash(px, py) * 0.15); }, sc);

  return { alb, emi, set, glow, rect, box, disc, ring, text, grain };
}

// Room shell shared by all three rooms: side walls, ceiling, back wall, floor, ceiling beam, pipe run.
export function paintShell(k) {
  const { set, rect, disc, ring, grain } = k;
  // 1. Room shell: ceiling, side walls, back wall, floor.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const le = leftEdge(y), re = rightEdge(y);
    if (x < le || x >= re) {                                   // side walls
      const left = x < le, d = left ? le - x : x - re;
      const bandY = 84 + (left ? (WALL.x0 - x) : (x - WALL.x1)) * 0.05;
      const c = y > bandY ? PAL.paint : PAL.side;
      let k = grain(0.35, 0.16)(x, y) * (0.82 - Math.min(d, 40) * 0.004);
      if (Math.abs(y - bandY) < 0.8) k *= 1.25;
      if (left ? (x === 14 || x === 27) : (x === W - 15 || x === W - 28)) k *= 0.72;
      set(x, y, c, T.BACK, k);
    } else if (y < WALL.y0) {                                  // ceiling
      let k = grain(0.3, 0.14)(x, y) * (0.7 + y * 0.012);
      if (y === 6 || y === 12) k *= 0.7;
      set(x, y, PAL.ceil, T.BACK, k);
    } else if (y <= WALL.y1) {                                 // back wall
      const painted = y >= 84;
      let c = painted ? PAL.paint : PAL.concrete;
      let k = grain(0.25, 0.18)(x, y);
      if (painted && vnoise(x * 0.3, y * 0.4) > 0.72) { c = PAL.concrete; k *= 0.92; }          // chipped paint
      if (y === 84) k *= 1.3;
      if (y === 52 || ((x - WALL.x0) % 40 === 0)) k *= 0.78;                                  // formwork seams
      if (y === 53) k *= 1.08;
      if (y < WALL.y0 + 4) k *= 0.62 + (y - WALL.y0) * 0.09;                                  // ceiling AO
      if (y > WALL.y1 - 4) k *= 0.62 + (WALL.y1 - y) * 0.09;                                  // floor AO
      if (vnoise(x * 0.08, y * 0.05) > 0.7 && !painted) k *= 0.9;                               // water stains
      set(x, y, c, T.BACK, k);
    } else {                                                   // floor
      let k = grain(0.2, 0.2)(x, y) * (0.78 + (y - WALL.y1) * 0.004);
      for (const yy of [126, 137, 153, 176]) if (y === yy) k *= 0.74;
      for (let bx = WALL.x0; bx <= WALL.x1; bx += 40) {                                        // seams through VP
        const t = (y - VP[1]) / (WALL.y1 - VP[1]); const sx = VP[0] + (bx - VP[0]) * t;
        if (Math.abs(x - sx) < 0.5) k *= 0.74;
      }
      if (y < WALL.y1 + 4) k *= 0.7 + (y - WALL.y1) * 0.075;
      if (vnoise(x * 0.06, y * 0.15) > 0.74) k *= 0.82;                                         // oil stains
      set(x, y, hash(x, y) > 0.985 ? PAL.olive : PAL.floor, T.FLOOR, k);
    }
  }
  // Ceiling beam.
  for (let x = 0; x < W; x++) for (let y = 2; y <= 9; y++) if (x >= leftEdge(y) && x < rightEdge(y)) set(x, y, PAL.concreteDk, T.BACK, y === 2 ? 1.2 : y === 9 ? 0.5 : 0.85 * grain(0.4, 0.15)(x, y));

  // 2. Pipe run and cable tray along the back wall.
  for (let x = WALL.x0; x <= WALL.x1; x++) {
    const sh = [1.3, 1.1, 0.95, 0.75, 0.5];
    for (let i = 0; i < 5; i++) set(x, 23 + i, PAL.steel, T.OBJ, sh[i] * grain(0.5, 0.08)(x, 23 + i));
    set(x, 31, PAL.steelDk, T.OBJ, 1.2);
    const sag = Math.sin(((x - WALL.x0) % 34) / 34 * Math.PI) * 3;
    set(x, 32 + sag, PAL.black, T.OBJ, 1.6);
    set(x, 33 + Math.sin(((x - WALL.x0 + 17) % 34) / 34 * Math.PI) * 2, PAL.navy, T.OBJ, 1.2);
  }
  for (let x = WALL.x0 + 6; x < WALL.x1; x += 34) rect(x, 22, x + 1, 32, PAL.steelDk, T.OBJ);
  disc(150, 25, 3, PAL.coral, T.OBJ, 0.8); ring(150, 25, 3, PAL.warn, T.OBJ, 0.7); set(150, 25, PAL.steelDk, T.OBJ);  // valve wheel

}

// Doorway in a side wall, in perspective (back-wall-plane Y 54..120). side: 1 right, -1 left.
export function doorway(k, side, glowAmt = 70) {
  const { set, glow } = k;
  for (let xr = 289; xr <= 312; xr++) {
    const s = (xr - VP[0]) / (WALL.x1 - VP[0]), top = VP[1] + (54 - VP[1]) * s, bot = VP[1] + (120 - VP[1]) * s;
    const x = side > 0 ? xr : W - 1 - xr;
    for (let y = Math.floor(top) - 2; y <= Math.ceil(bot); y++) {
      const frame = xr <= 290 || xr >= 311 || y < top;
      if (frame) set(x, y, PAL.concrete, T.BACK, xr <= 290 ? 1.25 : 0.8);
      else { const kk = (y - top) / (bot - top); set(x, y, kk > 0.82 ? PAL.floorDk : PAL.navy, kk > 0.82 ? T.FLOOR : T.BACK, 0.55 + kk * 0.35 + (xr - 291) * 0.012); if (kk > 0.82) glow(x, y, 3, Math.round(glowAmt * (1 - Math.abs(xr - 300) / 12))); }
    }
  }
}

// Radio room. st: { reel, lamp, slide, cabinetOpen, drive }
export function paintRadio(st = {}) {
  const k = makeKit();
  const { alb, emi, set, glow, rect, box, disc, ring, text, grain } = k;
  paintShell(k);
  // Left side wall: vertical riser pipe with a valve.
  for (let y = 0; y < H; y++) { const le = leftEdge(y); for (let x = 33; x <= 37; x++) if (x < le - 1) set(x, y, PAL.steel, T.OBJ, [1.3, 1.1, 0.95, 0.75, 0.5][x - 33]); }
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
  for (let y = 0; y <= 19; y++) set(136, y, PAL.black, T.OBJ);
  for (let y = 19; y <= 25; y++) { const hw = 2 + (y - 19); for (let x = -hw; x <= hw; x++) set(136 + x, y, PAL.teal, T.OBJ, (x < 0 ? 1.25 : 0.85) * (y === 25 ? 0.6 : 1)); }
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
  for (let y = -8; y <= 8; y++) for (let x = -32; x <= 32; x++) {
    const d = (x * x) / 1000 + (y * y) / 42 + (vnoise(x * 0.15 + 3, y * 0.5) - 0.5) * 0.55;
    if (d < 1) { set(208 + x, 151 + y, PAL.floorDk, T.PUDDLE, 0.8); glow(208 + x, 151 + y, 3, Math.round(255 * Math.min(1, (1 - d) * 2.5))); }
  }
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
  for (let x = 46; x < 150; x++) { const y = 171 + Math.sin(x * 0.07) * 2.5; set(x, y, PAL.black, T.FLOOR, 1.4); set(x, y - 1, PAL.steel, T.FLOOR, 0.55); }
  // 12. Foreground framing silhouettes: coiled cable bottom-left, crate bottom-right.
  for (let y = 156; y < H; y++) for (let x = 0; x < 46; x++) {
    const dx = (x - 14) / 30, dy = (y - 176) / 16, d = dx * dx + dy * dy;
    if (d < 1) { const ringk = 0.7 + 0.5 * Math.abs(Math.sin(Math.sqrt(d) * 14)); set(x, y, PAL.fg, T.OBJ, ringk * (y < 160 + Math.abs(dx) * 4 ? 1.6 : 1)); }
  }
  for (let y = 148; y < H; y++) for (let x = 288; x < W; x++) {
    let k = y === 148 ? 2.0 : x === 288 ? 1.5 : 1;
    if ((y - 148) % 9 === 0 && y > 148) k *= 0.6;
    set(x, y, [40, 42, 34], T.OBJ, k * grain(0.5, 0.15)(x, y));
  }
  drawText('K4', 296, 156, (x, y) => set(x, y, PAL.olive, T.OBJ, 0.9));
  return { alb, emi };
}
export const paintScene = paintRadio;
