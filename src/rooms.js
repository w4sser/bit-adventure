// The three rooms of relay K-4: entry (antechamber), radio room (hub) and guard room, plus the shore.
// Every room shares the camera and the shell; each is painted from the puzzle state into albedo/emission buffers
// at render resolution (S x the game grid), then weathered.
import { N, domeN, bandN, W, H, S, RW, T, PAL, VP, WALL, MX, makeKit, paintShell, doorway, paintRadio, leftEdge, rightEdge, weather, PIPE_DRIPS, crate, hash, vnoise, extinguisher, warnSign, wallClock, shelf, calendar, junction, debris } from './scene.js';
import { drawText } from './font.js';

// Caged wall lamp; ch = emission channel when lit (1 amber, 2 emergency red).
function cagedLamp(k, x, y, on, ch, bulb) {
  const { rect, glowRect, line } = k;
  rect(x - 3, y - 5, x + 3, y - 4, PAL.steelDk, T.OBJ, (xx, yy) => yy === y - 5 ? 1.3 : 0.9);
  rect(x - 2, y - 3, x + 2, y + 2, PAL.steelDk, T.OBJ, () => 0.9);
  rect(x - 1, y - 2, x + 1, y + 1, on ? bulb : [70, 60, 56], T.OBJ, (xx, yy) => on ? 1 : 0.9 + (yy - y) * -0.05);
  if (on) glowRect(x - 1, y - 2, x + 1, y + 1, ch, 255);
  for (let yy = y - 3; yy <= y + 2; yy += 1.5) line(x - 2, yy, x + 2.5, yy, PAL.steelDk, T.OBJ, 1.15, 1);   // finer cage wires
  line(x, y - 3, x, y + 2.5, PAL.steelDk, T.OBJ, 1.0, 1);
}
// Pendant shade (cone), apex at (cx, y0), widening to y1; c = shade colour. Optional bulb row under it.
function shade(k, cx, y0, y1, c, w0 = 2, slope = 1, bulb = null) {
  k.fill(cx - 12, y0, cx + 12, y1, (x, y) => {
    const hw = w0 + (y - y0) * slope + 0.5, dx = x + 0.5 / S - (cx + 0.5);
    if (Math.abs(dx) > hw) return null;
    const u = dx / hw; return [c, T.OBJ, y >= y1 + 0.5 ? 0.7 : 1, y >= y1 + 0.5 ? N.DOWN : [u * 0.75, -0.42, Math.sqrt(Math.max(0.05, 1 - u * u * 0.56 - 0.18))]];
  });
}
// Perspective quad helper for the left side wall (mirrors the doorway geometry).
function leftWallSpan(xr) { const s = (xr - VP[0]) / (WALL.x1 - VP[0]); return [VP[1] + (54 - VP[1]) * s, VP[1] + (120 - VP[1]) * s]; }

// ---------------- Entry room (antechamber) ----------------
// st: { benchFuse: 'bench'|'inv'|'radio', lampTaken, spoolTaken, power }
export function paintAnte(st = {}) {
  const k = makeKit();
  const { alb, emi, px, set, glow, glowRect, fill, rect, box, disc, ring, line, cable, text, grain } = k;
  paintShell(k);
  doorway(k, 1, st.power ? 150 : 40);
  // Blast door in the left wall: the way in, sealed behind us.
  const gd = grain(0.4, 0.12);
  for (let hxr = 287 * S; hxr < 315 * S; hxr++) {
    const xr = hxr / S, [top, bot] = leftWallSpan(xr), hx = RW - 1 - hxr, x = hx / S;
    for (let hy = Math.floor((top - 3) * S); hy < Math.ceil((bot + 2) * S); hy++) {
      const y = hy / S;
      const frame = xr < 290 || xr >= 312 || y < top || y > bot - 1;
      if (frame) px(hx, hy, ((Math.floor(x) + Math.floor(y)) >> 1) & 1 ? PAL.warn : PAL.black, T.OBJ, 0.7);
      else {
        let kk = 0.95;
        const band = (y - top) % 14;
        if (band < 1 / S) kk *= 0.6; else if (band < 2 / S) kk *= 1.2;          // plate seams
        if (band > 1.5 && band < 2.5 && Math.abs(((xr - 290) % 5.5) - 2.7) < 0.5) kk *= 1.4;  // rivet row
        if (hash(hx, hy) > 0.985) kk *= 1.3;
        px(hx, hy, PAL.steel, T.OBJ, kk * gd(x, y), band < 1 / S ? N.DOWN : band < 2 / S ? N.UP : N.LWALL);
      }
    }
  }
  for (let a = 0; a < 120; a++) { const t = a / 120 * Math.PI * 2; px(Math.round((19.5 + Math.cos(t) * 3.2) * S), Math.round((88.5 + Math.sin(t) * 7.2) * S), PAL.steelLt, T.OBJ, 1.15); px(Math.round((19.5 + Math.cos(t) * 3.2) * S) + 1, Math.round((88.5 + Math.sin(t) * 7.2) * S) + 1, PAL.steelDk, T.OBJ, 1); }   // wheel
  line(19.5, 82, 19.5, 95, PAL.steelLt, T.OBJ, 0.95, 2); line(17, 88.5, 22.5, 88.5, PAL.steelLt, T.OBJ, 0.95, 2);
  // Emergency lamps (battery, red) and a dead caged lamp.
  cagedLamp(k, 62, 44, true, 2, [255, 120, 100]);
  cagedLamp(k, 266, 44, true, 2, [255, 120, 100]);
  // Ceiling lamp: dead until the main breaker is thrown.
  line(168.5, 34, 168.5, 38, PAL.black, T.OBJ, 1, 1);
  shade(k, 168, 38, 42, PAL.steelDk);
  rect(165, 43, 171, 43, st.power ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (st.power) glowRect(165, 43, 171, 43, 1, 255);
  // Fuse board with its door open: BENCH fed, RADIO empty, VENT blown, spare LAMP clipped below.
  rect(91, 34, 92, 47, PAL.steelDk, T.OBJ, (x) => x === 91 ? 1.2 : x === 91.5 ? 1.05 : 0.8);
  box(70, 48, 114, 98, PAL.steelDk, T.OBJ, 0.08);
  box(72, 50, 112, 96, [92, 100, 96], T.OBJ, 0.1);
  for (let hx = 62 * S; hx < 70 * S; hx++) { const x = hx / S, off = Math.round((69 - x) * 0.5 * S); for (let hy = 46 * S; hy < 101 * S; hy++) px(hx, hy + off, [92, 100, 96], T.OBJ, x === 62 ? 0.6 : x === 62.5 ? 1.15 : 0.95 - (69 - x) * 0.03); }  // open door
  const slot = (y, label, state) => {
    text(label, 75, y, PAL.cream, T.OBJ, 1, 0.02);
    rect(95, y - 1, 108, y + 5, PAL.black, T.OBJ, () => 1.4);
    set(95, y + 2, PAL.steelLt, T.OBJ); set(108, y + 2, PAL.steelLt, T.OBJ);
    if (state === 'in' || state === 'blown') {
      rect(97, y, 106, y + 4, state === 'blown' ? [60, 50, 44] : PAL.cream, T.OBJ, (x, yy) => yy === y ? 1.15 : yy >= y + 4.5 ? 0.65 : 0.95);
      rect(96, y + 1, 96, y + 3, PAL.steelLt, T.OBJ); rect(107, y + 1, 107, y + 3, PAL.steelLt, T.OBJ);
      if (state === 'blown') { set(101, y + 2, PAL.black, T.OBJ); line(99, y + 1.5, 103, y + 3, [30, 26, 22], T.OBJ, 1, 1); }   // scorch
    }
    const fed = state === 'in';
    set(110, y + 2, fed ? [140, 255, 200] : [60, 40, 40], T.OBJ); if (fed) glow(110, y + 2, 0, 255);
  };
  slot(56, 'BENCH', st.benchFuse === 'bench' ? 'in' : 'empty');
  slot(68, 'RADIO', st.benchFuse === 'radio' ? 'in' : 'empty');
  slot(80, 'VENT', 'blown');
  if (!st.lampTaken) {                                                                               // spare projector lamp in a clip
    rect(76, 89, 86, 93, PAL.steelDk, T.OBJ); disc(81, 91, 2, [230, 225, 200], T.OBJ, 1.0); px(80 * S + 1, 90 * S, [255, 255, 240], T.OBJ);
  } else rect(76, 89, 86, 93, PAL.steelDk, T.OBJ, () => 0.8);
  text('LAMP', 90, 89, PAL.cream, T.OBJ, 1, 0.02);
  // The note.
  rect(116, 50, 160, 70, PAL.paper, T.OBJ, (x, y) => grain(0.8, 0.08)(x, y) * (y >= 70.5 ? 0.8 : 1) * (x >= 160.5 && y > 60 ? 0.9 : 1));
  rect(136, 49, 140, 50, [200, 180, 90], T.OBJ, (x, y) => 0.9 + hash(x, y) * 0.15);
  drawText('RADIO FROM', 118, 52, (x, y) => set(x, y, PAL.navy, T.OBJ, 0.9));
  drawText('BENCH IF', 118, 58, (x, y) => set(x, y, PAL.navy, T.OBJ, 0.9));
  drawText('NEEDED.', 118, 64, (x, y) => set(x, y, PAL.warn, T.OBJ, 0.9));
  text('K-4', 122, 76, PAL.cream, T.BACK, 2, 0.06);
  text('ENTRY', 124, 89, PAL.cream, T.BACK, 1, 0.03);
  // Pegboard with tool outlines; one outline empty.
  rect(198, 46, 264, 80, [96, 82, 62], T.OBJ, (x, y) => grain(0.5, 0.1)(x, y) * (1 + (vnoise(x * 1.6, y * 0.2) - 0.5) * 0.12) * (y === 46 ? 1.3 : y >= 80.5 ? 0.6 : 1));
  for (let y = 49; y <= 78; y += 4) for (let x = 201; x <= 262; x += 4) { px(x * S, y * S, PAL.black, T.OBJ, 0.5); px(x * S + 1, y * S, PAL.black, T.OBJ, 0.7); px(x * S, y * S + 1, PAL.black, T.OBJ, 0.8); px(x * S + 1, y * S + 1, [96, 82, 62], T.OBJ, 1.15); }
  rect(206, 52, 207, 72, PAL.steelLt, T.OBJ, (x) => x < 206.6 ? 1.1 : 0.75);                       // screwdriver
  rect(204, 52, 209, 56, PAL.coral, T.OBJ, (x, y) => y === 52 ? 1.1 : 0.8);
  line(214, 58, 230, 60.4, PAL.steel, T.OBJ, 1.0, 2);                                                 // wrench
  disc(214, 58, 2, PAL.steel, T.OBJ, 1.0); set(213, 57, [96, 82, 62], T.OBJ);
  rect(240, 54, 240, 74, PAL.wood, T.OBJ, (x) => x === 240 ? 1.25 : 0.95); box(236, 52, 245, 55, PAL.steelDk, T.OBJ, 0.05);   // hammer
  for (let y = 54; y <= 72; y += 0.5) for (const x of [252, 257]) px(x * S, y * S, [230, 220, 180], T.OBJ, 0.7);
  for (let x = 252; x <= 257; x += 0.5) for (const y of [54, 72]) px(x * S, y * S, [230, 220, 180], T.OBJ, 0.7);                // empty outline
  // Workbench with the BENCH lamp.
  rect(170, 99, 268, 103, PAL.olive, T.FLOOR, (x, y) => (0.62 + (y - 99) * 0.05) * grain(0.5, 0.1)(x, y) * (1 + (vnoise(x * 0.8, y * 3) - 0.5) * 0.15));
  rect(170, 103, 268, 103, PAL.olive, T.OBJ, (x, y) => y === 103 ? 1.25 : 0.9);
  box(170, 104, 268, 124, PAL.green, T.OBJ, 0.08);
  for (const dx of [176, 220]) { box(dx, 107, dx + 38, 115, PAL.green, T.OBJ, 0.06); box(dx + 17, 110, dx + 21, 111, PAL.steelLt, T.OBJ, 0.04); }
  rect(168, 125, 270, 127, PAL.floorDk, T.FLOOR, (x, y) => 0.45 + (y - 125) * 0.15);
  const lampOn = st.benchFuse === 'bench';
  box(180, 97, 188, 98, PAL.steelDk, T.OBJ, 0.04);
  line(184, 96, 189.4, 78, PAL.steelDk, T.OBJ, 1.1, 2); line(189, 78, 197, 80, PAL.steelDk, T.OBJ, 1.1, 2);
  disc(189, 78, 1, PAL.steelLt, T.OBJ, 0.9);
  shade(k, 199, 76, 82, PAL.teal, 1, 0.7);
  rect(196, 83, 202, 83, lampOn ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (lampOn) glowRect(196, 83, 202, 83, 1, 255);
  // Tape reel doing a cable spool's job, cable running off the bench.
  if (!st.spoolTaken) {
    disc(240, 91, 7, PAL.steelLt, T.OBJ, 0.95); disc(240, 91, 6, PAL.black, T.OBJ, 1.2);
    for (let a = 0; a < 3; a++) ring(240, 91, 3 + a, PAL.steelDk, T.OBJ, 1.4 - a * 0.2);
    disc(240, 91, 1, PAL.steelLt, T.OBJ, 1.2);
  }
  for (let i = 0; i <= 160; i++) {                                                                    // loose cable
    const u = i / 4, x = 246 + u * 0.6, y = st.spoolTaken ? 97 + Math.sin(u * 0.5) * 1.5 : 92 + u * 0.85;
    px(Math.floor(x * S), Math.floor(y * S), PAL.black, T.OBJ, 1.7); px(Math.floor(x * S), Math.floor(y * S) + 1, PAL.black, T.OBJ, 1.2);
  }
  if (st.spoolTaken) for (let a = 0; a < 90; a++) { const t = a / 90 * Math.PI * 2; px(Math.floor((240 + Math.cos(t) * 5) * S), Math.floor((98 + Math.sin(t) * 1.5) * S), PAL.black, T.OBJ, 1.4); }
  // Floor: hazard band at the blast door, oil stain, foreground crates and a drum.
  fill(-MX, 124, 60, 175, (x, y) => { const le = leftEdge(y); return x >= le && x < le + 6 ? [((Math.floor(x) + Math.floor(y)) >> 2) & 1 ? PAL.warn : PAL.black, T.FLOOR, 0.55 * (0.85 + hash(x, y) * 0.3)] : null; });
  const gc = grain(0.5, 0.15);
  fill(-MX, 152, 43, H - 1, (x, y) => {
    if (y < 152 + (x >= 31 ? 6 : 0)) return null;
    let kk = (y === 152 || (x >= 31 && y === 158)) ? 1.9 : (y === 152.5 || (x >= 31 && y === 158.5)) ? 1.35 : x >= 43.5 ? 0.6 : 1;
    if (x >= 30 && x < 30.5 && y > 158) kk = 0.6;
    if ((y - 152) % 7 === 0 && y > 153 && x < 30) kk *= 0.6;                                          // planks
    kk *= 1 + (vnoise(x * 2.2, y * 0.25) - 0.5) * 0.25;
    return [[40, 42, 34], T.OBJ, kk * gc(x, y)];
  });
  drawText('K4', 8, 160, (x, y) => set(x, y, PAL.olive, T.OBJ, 0.9));
  fill(290, 138, W - 1, H - 1, (x, y) => {                                                              // oil drum
    const dx = (x + 0.25 - 306) / 16; if (dx * dx > 1) return null;
    let kk = 1, n = bandN((dx + 1) / 2, true); const r = (y - 138) % 11;
    if (r < 0.5) n = N.UP; else if (r < 1) n = N.DOWN;          // rolling hoops
    if (y < 139) n = N.UP;
    if (fbmLite(x * 0.4, y * 0.3) > 0.68) return [PAL.rust, T.OBJ, 0.9, n];
    return [[52, 64, 70], T.OBJ, kk * grain(0.5, 0.12)(x, y), n];
  });
  // Clutter: extinguisher, hazard sign, junction box, a shelf of supplies over the pegboard, floor litter.
  extinguisher(k, 160, 100);
  warnSign(k, 163, 56, 12, 'bolt');
  junction(k, 182, 76, 8, 7);
  shelf(k, 200, 262, 44, [[203, 5, 5, [120, 104, 60], 'can'], [210, 5, 4, [90, 100, 80], 'can'], [222, 9, 4, [86, 96, 64], 'helmet'], [236, 3, 6, [70, 60, 96], ''], [239, 3, 6, [120, 56, 48], ''], [242, 3, 6, [60, 84, 70], ''], [252, 6, 3, [150, 140, 120], 'can']]);
  debris(k, 50, 130, 286, 172, 50, 5);
  weather(k, { drips: PIPE_DRIPS });
  return k;
}
const fbmLite = (x, y) => vnoise(x, y) * 0.65 + vnoise(x * 2.3 + 5, y * 2.3 + 1) * 0.35;

// ---------------- Guard room ----------------
// st: { hung, harbor, power }
export function paintGuard(st = {}) {
  const k = makeKit();
  const { alb, emi, px, set, glow, glowRect, fill, rect, box, disc, ring, line, text, grain } = k;
  paintShell(k);
  doorway(k, -1, st.power ? 150 : 40);
  cagedLamp(k, 270, 44, true, 2, [255, 120, 100]);
  // Ceiling lamp over the desk.
  line(116.5, 34, 116.5, 38, PAL.black, T.OBJ, 1, 1);
  shade(k, 116, 38, 42, PAL.steelDk);
  rect(113, 43, 119, 43, st.power ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (st.power) glowRect(113, 43, 119, 43, 1, 255);
  // Key board.
  rect(48, 46, 82, 70, PAL.wood, T.OBJ, (x, y) => grain(0.6, 0.12)(x, y) * (1 + (vnoise(x * 0.25, y * 1.8) - 0.5) * 0.2) * (y === 46 ? 1.3 : y >= 70.5 ? 0.6 : x === 48 ? 1.15 : x >= 82.5 ? 0.7 : 1));
  text('DUTY', 57, 48, PAL.cream, T.OBJ, 1, 0.03);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = 53 + i * 8, y = 56 + j * 7; set(x, y, PAL.steelLt, T.OBJ); set(x, y + 1, PAL.steelDk, T.OBJ);
    if ((i + j) % 3) { line(x + 0.5, y + 1.5, x + 0.5, y + 4.5, [180, 160, 90], T.OBJ, 0.9, 1); disc(x, y + 5, 1, [200, 175, 95], T.OBJ, 0.9); }   // keys on hooks
  }
  text('K-4', 92, 46, PAL.cream, T.BACK, 2, 0.06);
  text('GUARD', 94, 59, PAL.cream, T.BACK, 1, 0.03);
  // Desk: rotary phone, the receiver, the duty log, a desk lamp.
  rect(74, 99, 158, 103, PAL.olive, T.FLOOR, (x, y) => (0.62 + (y - 99) * 0.05) * grain(0.5, 0.1)(x, y) * (1 + (vnoise(x * 0.8, y * 3) - 0.5) * 0.15));
  rect(74, 103, 158, 103, PAL.olive, T.OBJ, (x, y) => y === 103 ? 1.25 : 0.9);
  box(74, 104, 158, 124, PAL.green, T.OBJ, 0.08);
  box(128, 107, 154, 115, PAL.green, T.OBJ, 0.06); box(139, 110, 143, 111, PAL.steelLt, T.OBJ, 0.04);
  rect(72, 125, 160, 127, PAL.floorDk, T.FLOOR, (x, y) => 0.45 + (y - 125) * 0.15);
  text('EXT 24', 86, 108, PAL.cream, T.OBJ, 1, 0.03);
  box(97, 92, 115, 99, [40, 44, 40], T.OBJ, 0.08);                                                    // phone body
  disc(106, 95, 3, [210, 200, 170], T.OBJ, 0.9); ring(106, 95, 3, PAL.black, T.OBJ, 1.2); disc(106, 95, 0, PAL.black, T.OBJ);
  for (const [dx, dy] of [[-2, -1], [0, -2], [2, -1], [2, 1], [-2, 1]]) disc(106 + dx, 95 + dy, 0, PAL.black, T.OBJ);
  rect(98, 90, 99, 91, PAL.black, T.OBJ); rect(113, 90, 114, 91, PAL.black, T.OBJ);                   // cradle prongs
  if (st.hung) { rect(96, 88, 116, 89, [28, 30, 30], T.OBJ, (x, y) => y === 88 ? 1.6 : y === 88.5 ? 1.2 : 1); rect(95, 88, 98, 90, [28, 30, 30], T.OBJ); rect(114, 88, 117, 90, [28, 30, 30], T.OBJ); }
  else {
    for (let i = 0; i < 72; i++) { const u = i / 4; px(Math.floor((116.5 + Math.sin(u * 1.3) * 1.2) * S), Math.floor((97 + u * 0.8) * S), PAL.black, T.OBJ, 1.4); }   // coiled cord
    rect(117, 108, 119, 119, [28, 30, 30], T.OBJ, (x) => x === 117 ? 1.6 : x === 117.5 ? 1.25 : 1); rect(116, 107, 120, 109, [28, 30, 30], T.OBJ); rect(116, 118, 120, 120, [28, 30, 30], T.OBJ);
  }
  rect(124, 97, 138, 99, PAL.paper, T.OBJ, grain(0.8, 0.06)); for (let x = 126; x <= 136; x += 1) if (hash(x, 3) > 0.3) px(x * S, 98 * S, PAL.navy, T.OBJ, 0.8);
  line(139, 98.5, 141, 96.5, PAL.black, T.OBJ, 1, 1);                                                  // pen
  box(146, 97, 151, 98, PAL.steelDk, T.OBJ, 0.04); line(148.5, 88, 148.5, 96.5, PAL.steelDk, T.OBJ, 1.1, 1);
  shade(k, 148, 86, 89, [40, 92, 64]);
  rect(145, 90, 151, 90, st.power ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (st.power) glowRect(145, 90, 151, 90, 1, 220);
  // HARBOR intercom.
  rect(178, 34, 179, 53, PAL.steelDk, T.OBJ, (x) => x === 178 ? 1.2 : x === 178.5 ? 1.05 : 0.8);
  box(166, 54, 192, 90, PAL.steel, T.OBJ, 0.08);
  text('HARBOR', 168, 57, PAL.cream, T.OBJ, 1, 0.02);
  for (let y = 66; y <= 80; y += 2) rect(170, y, 188, y, PAL.black, T.OBJ, (x, yy) => yy === y ? 1.3 : 0.2);
  disc(174, 85, 2, PAL.coral, T.OBJ, 0.9); px(173 * S + 1, 84 * S + 1, [255, 200, 180], T.OBJ);
  set(186, 85, st.harbor ? [140, 255, 180] : [255, 110, 90], T.OBJ); glow(186, 85, st.harbor ? 0 : 2, 255);
  // Locker with her coat.
  box(200, 56, 224, 120, PAL.green, T.OBJ, 0.08); for (let y = 60; y <= 68; y += 2) rect(206, y, 218, y, PAL.black, T.OBJ, (x, yy) => yy === y ? 1.2 : 0.35);
  text('DUTY', 205, 74, PAL.cream, T.OBJ, 1, 0.04); rect(220, 86, 221, 92, PAL.steelLt, T.OBJ, (x) => x === 220 ? 1.15 : 0.8);
  line(212, 56.5, 212, 119.5, [30, 36, 30], T.OBJ, 1, 1);                                                   // door split
  // Bunk.
  for (const bx of [230, 282]) rect(bx, 70, bx + 1, 124, PAL.steelDk, T.OBJ, (x) => x === bx ? 1.25 : x === bx + 0.5 ? 1.05 : 0.8);
  box(230, 70, 283, 74, PAL.steelDk, T.OBJ, 0.05);
  box(232, 98, 281, 104, [74, 80, 100], T.OBJ, 0.08);
  rect(233, 96, 246, 98, PAL.cream, T.OBJ, (x, y) => y === 96 ? 1.15 : y === 96.5 ? 1.0 : 0.85 + Math.sin(x * 1.3) * 0.04);
  box(252, 94, 280, 99, PAL.olive, T.OBJ, 0.06); for (let x = 254; x <= 278; x += 6) line(x, 94.5, x + 1, 98.5, PAL.olive, T.OBJ, 0.7, 1);   // blanket folds
  box(230, 104, 283, 108, PAL.steelDk, T.OBJ, 0.05);
  // Foreground: chair back bottom-left, crate bottom-right.
  fill(0, 140, 39, H - 1, (x, y) => {
    const back = y < 150 && x >= 7 && x < 34, leg = y >= 150 && ((x >= 9 && x < 11) || (x >= 31 && x < 33)), seat = y >= 150 && y < 154 && x >= 5 && x < 37;
    if (!(back || leg || seat)) return null;
    let kk = 1;
    if (back && (y === 140 || (x >= 7 && x < 7.5))) kk = 1.6;
    if (seat && y === 150) kk = 1.5;
    if (back && y > 141 && y < 149 && (x - 8) % 6 < 0.5) kk *= 0.6;                                     // slats
    return [PAL.fg, T.OBJ, kk];
  });
  crate(k, 286, 150);
  // Clutter: her calendar, the stopped clock, a shelf over the locker, extinguisher by the door, litter.
  calendar(k, 124, 52);
  wallClock(k, 152, 58, 5, 4.8, 47);
  shelf(k, 197, 227, 48, [[200, 10, 5, [86, 96, 64], 'helmet'], [214, 4, 5, [120, 104, 60], 'can'], [220, 3, 6, [70, 60, 96], ''], [223, 3, 6, [60, 84, 70], '']]);
  extinguisher(k, 40, 98);
  debris(k, 50, 130, 280, 170, 38, 9);
  weather(k, { drips: PIPE_DRIPS });
  return k;
}

// ---------------- Coast (exit) ----------------
// After the drive is taken, a service hatch leads out onto the shore, looking toward the lighthouse.
export function paintCoast() {
  const k = makeKit();
  const { px, set, glow, glowH, fill, rect, box, line, text, grain } = k;
  const HOR = 102, SHORE = 128;
  // Sky and sea are shader-drawn (T.SKY) down to the shoreline, so the water stays visible.
  rect(-MX, 0, W - 1 + MX, SHORE + 4, PAL.black, T.SKY);
  // Wet granite at the waterline, then smooth glacier-polished slabs (Swedish skerry rock) they stand on.
  const edgeAt = x => SHORE + Math.sin(x * 0.11) * 2 + Math.sin(x * 0.37 + 1) * 0.8 + (vnoise(x * 0.3, 9) - 0.5) * 2;
  const gs = grain(0.45, 0.1);
  fill(-MX, SHORE - 4, W - 1 + MX, H - 1, (x, y) => {
    const e = edgeAt(x);
    if (y < e - 2) return null;
    if (y < e + 2) { const foam = vnoise(x * 0.8, y * 2) > 0.45; return [foam ? [150, 156, 170] : [96, 102, 118], T.FLOOR, 1.05 + (hash(x, y) - 0.5) * 0.2]; }
    // slabs: broad rounded plates separated by dark joints
    const sl = vnoise(x * 0.045 + 3, y * 0.11), jt = Math.abs(vnoise(x * 0.03 + 9, y * 0.09 + 2) - 0.5);
    let kk = 0.72 + (y - e) * 0.003 + (sl - 0.5) * 0.28 + (hash(x, y) - 0.5) * 0.08;
    if (jt < 0.006) kk *= 0.72; else if (jt < 0.012) kk *= 1.1;
    const c = vnoise(x * 0.5, y * 0.9) > 0.8 ? [104, 98, 102] : vnoise(x * 0.07, y * 0.2 + 5) > 0.7 ? [86, 80, 82] : [72, 74, 84];
    const sx = Math.floor(x / 22 + vnoise(y * 0.05, 1) * 2), sy = Math.floor(y / 9);
    return [c, T.FLOOR, kk * gs(x, y), jt < 0.012 ? N.FLOOR : [N.FLOOR[0] + (hash(sx, sy) - 0.5) * 0.4, N.FLOOR[1] + (hash(sy, sx) - 0.5) * 0.3, N.FLOOR[2]]];
  });
  // Pines: ragged layered branches. The treeline grows behind the bunker (rooted below its roof, painted first so the
  // concrete hides the trunks); a few more stand on the right shore.
  const pine = (cx, base, h, wf = 1, col = [22, 30, 32]) => {
    fill(cx - 10 * wf, base - h - 1, cx + 10 * wf, Math.min(H - 1, base + 7), (x, y) => {
      const dx = x + 0.25 - cx;
      if (y >= base) return Math.abs(dx) < 0.75 ? [[28, 24, 22], T.OBJ, 1, dx < 0 ? N.LEFT : N.RIGHT] : null;   // trunk
      const t = (base - y) / h; if (t > 1) return null;
      const tier = (t * 7) % 1;                                                                           // branch tiers droop
      const hw = (1 - t) * 7.5 * wf * (0.55 + 0.45 * tier) + (vnoise(x * 1.7, y * 1.3) - 0.5) * 2.2 + (y > base - 6 ? -3 : 0);
      if (Math.abs(dx) > Math.max(hw, 0.6)) return null;
      const needle = 0.9 + hash(Math.floor(x), Math.floor(y * 2)) * 0.2;
      return [col, T.OBJ, needle * (tier < 0.18 ? 0.8 : 1), tier < 0.18 ? N.DOWN : domeN(Math.max(-1, Math.min(1, dx / Math.max(hw, 1))) * 0.9, -0.3)];
    });
  };
  // two rows: the far one hazier (bluer, lighter) and denser, so the trees read as forest standing well behind the roof
  for (let i = 0; i < 13; i++) { const x = -46 + i * 9.5 + (hash(i, 31) - 0.5) * 5; pine(x, 92, 44 + hash(i, 32) * 16, 1.5, [44, 46, 64]); }
  for (let i = 0; i < 8; i++) { const x = -40 + i * 15 + (hash(i, 33) - 0.5) * 6; pine(x, 98, 50 + hash(i, 34) * 18, 1.7, [26, 31, 40]); }
  // K-4 bunker: a low concrete mass, not a house. Service hatch open at grade.
  const gb = grain(0.4, 0.1);
  fill(-MX, 72, 95, 147, (x, y) => {
    if (x >= 85 && y < 80 + (x - 85)) return null;
    const band = (y - 72) % 12 < 1 / S, seam = (x >= 40 && x < 40.5) || (x >= 68 && x < 68.5);
    const c = y < 75 || band || seam ? PAL.concrete : PAL.concreteDk;
    let kk = 0.72 - x * 0.0015;
    if (hash(x, y) > 0.985) kk *= 1.25;
    if (y < 75) kk = 1.15;
    if ((y - 72.5) % 12 < 1 / S && y > 73) kk *= 0.7;
    if (Math.abs(fbmLite(x * 0.09 + 4, y * 0.09) - 0.5) < 0.004 && vnoise(x * 0.05, y * 0.05 + 3) > 0.55) kk *= 0.65;                             // cracks
    if (y > 120 && fbmLite(x * 0.2, y * 0.4) > 0.6 + (147 - y) * 0.008) return [PAL.moss, T.OBJ, kk * 1.1];   // lichen at the foot
    return [c, T.OBJ, kk * gb(x, y)];
  });
  box(-MX, 142, 96, 152, PAL.concrete, T.OBJ, 0.12);
  // parapet and a vent pipe, so it reads as a military roof, not a gable
  rect(-MX, 70, 88, 73, PAL.concrete, T.OBJ, (x, y) => y === 70 ? 1.25 : y === 70.5 ? 1.05 : y >= 73.5 ? 0.6 : 0.8);
  k.pipe(17, 54, 19, 70, PAL.steelDk, T.OBJ, true);
  for (let a = 0; a < 48; a++) px(Math.round((18.5 + Math.cos(a / 48 * 6.28) * 2.4) * S), Math.round((54.5 + Math.sin(a / 48 * 6.28)) * S), PAL.steel, T.OBJ, 1.0);
  // narrow embrasure, dark
  rect(8, 92, 24, 96, PAL.black, T.OBJ, () => 1.4);
  rect(7, 91, 25, 97, PAL.steelDk, T.OBJ, (x, y) => (x < 8 || x >= 25 || y < 92 || y >= 97) ? 1.15 : 0);
  text('K-4', 8, 78, PAL.cream, T.OBJ, 1, 0.04);
  // Service hatch: a dark cavity with a steel frame. Glow stays on the sill, not in the opening.
  rect(36, 108, 64, 144, PAL.steelLt, T.OBJ, (x, y) => (x < 39 || x >= 62 || y < 111 || y >= 142) ? (x < 36.5 || y < 108.5 ? 1.35 : 1.15) : 0.35);
  rect(39, 111, 61, 141, [8, 8, 12], T.OBJ, (x, y) => 1.6 - (y - 111) * 0.008);
  for (const y of [118, 128, 138]) { set(44, y, PAL.steelDk, T.OBJ, 1.0); rect(45, y, 55, y, PAL.steel, T.OBJ, (x, yy) => yy === y ? 0.95 : 0.55); }
  // Heavy hatch lid, swung to the right, still clearly steel.
  box(68, 114, 84, 142, PAL.steel, T.OBJ, 0.1);
  rect(70, 116, 82, 140, PAL.steelDk, T.OBJ, (x, y) => (x < 70.5 || y < 116.5) ? 1.15 : 0.75);
  for (let a = 0; a < 64; a++) px(Math.round((76.5 + Math.cos(a / 64 * 6.28) * 3) * S), Math.round((128.5 + Math.sin(a / 64 * 6.28) * 3) * S), PAL.steelLt, T.OBJ, 1.15);
  set(76, 128, PAL.steelDk, T.OBJ);
  // Warm spill on the ground only.
  for (let hy = 144 * S; hy <= 160 * S; hy++) for (let hx = 32 * S; hx <= 74 * S; hx++) {
    const d = Math.hypot((hx / S - 50) / 20, (hy / S - 148) / 8);
    if (d < 1) glowH(hx, hy, 1, Math.round(230 * (1 - d)));
  }

  pine(300, 140, 26); pine(312, 144, 18); pine(334, 142, 22); pine(352, 146, 16);
  // Foreground boulder, right: rounded granite with a lit top-left and a lichen patch.
  fill(262, 150, W - 1 + MX, H - 1, (x, y) => {
    const dx = (x - 294) / 28, dy = (y - 170) / 16 + (vnoise(x * 0.2, 3) - 0.5) * 0.15;
    if (dx * dx + dy * dy >= 1) return null;
    const n = domeN(dx, dy);
    if (fbmLite(x * 0.3, y * 0.3) > 0.66) return [[96, 104, 70], T.OBJ, 1, n];
    return [[64, 66, 74], T.OBJ, grain(0.5, 0.12)(x, y), n];
  });
  // Heather and dry grass along the foreground edge (as on the title art).
  const tuft = (cx, cy, hgt, heather) => {
    for (let i = 0; i < 22; i++) {
      const a = (hash(cx + i, cy) - 0.5) * 1.2, len = hgt * (0.5 + hash(cx, cy + i) * 0.6);
      for (let s = 0; s < len * S; s++) {
        const u = s / (len * S), x = cx + (hash(cx, i) - 0.5) * 6 + Math.sin(a) * len * u + u * u * a * 2, y = cy - Math.cos(a) * len * u;
        const top = heather && u > 0.45;
        const col = top ? (hash(x * 3, y * 3) > 0.5 ? [150, 80, 170] : [120, 64, 140]) : heather ? [70, 64, 48] : [150, 128, 70];
        px(Math.floor(x * S), Math.floor(y * S), col, T.OBJ, top ? 1.1 : 0.8 + u * 0.4);
        if (top) px(Math.floor(x * S) + 1, Math.floor(y * S), col, T.OBJ, 0.9);
      }
    }
  };
  for (let i = -4; i < 30; i++) { const x = 4 + i * 12.3 + (hash(i + 9, 2) - 0.5) * 8; if (x > 252 && x < 300) continue; tuft(x, 181 + hash(i, 5) * 2, 9 + hash(5, i) * 11, i % 3 !== 1); }
  for (const [x, y, h, he] of [[276, 158, 8, 0], [316, 152, 12, 1], [100, 150, 6, 1], [236, 146, 5, 0]]) tuft(x, y, h, he);
  weather(k);
  return k;
}

// ---------------- Room table ----------------
// Hotspots in game pixels; `at` is the walk target (feet). Earlier entries win where rects overlap.
// `big` backdrops let a tap on BIT through. Exits carry `to`. `fg` limits the walk area around foreground props.
const EXIT_R = { id: 'toRadio', name: 'radio room', rect: [284, 50, 318, 132], at: [298, 134], to: 'radio', door: 1 };
const EXIT_L = { id: 'toRadio', name: 'radio room', rect: [2, 50, 36, 132], at: [22, 134], to: 'radio', door: -1 };
export const ROOMS = {
  ante: {
    name: 'Entry', paint: paintAnte, fg: { loY: 150, lo: 46, hiY: 138, hi: 282 },
    hotspots: [
      { id: 'benchFuse', name: 'BENCH fuse', rect: [94, 52, 110, 62], at: [96, 134] },
      { id: 'radioSlot', name: 'RADIO slot', rect: [94, 64, 110, 74], at: [96, 134] },
      { id: 'lampClip', name: 'spare lamp', rect: [74, 86, 108, 96], at: [90, 134] },
      { id: 'board', big: true, name: 'fuse board', rect: [62, 46, 114, 98], at: [92, 134] },
      { id: 'note', name: 'note', rect: [115, 48, 161, 71], at: [138, 134] },
      { id: 'spool', name: 'cable spool', rect: [230, 82, 252, 100], at: [238, 134] },
      { id: 'bench', big: true, name: 'workbench', rect: [168, 72, 268, 126], at: [214, 134] },
      { id: 'pegboard', big: true, name: 'pegboard', rect: [198, 46, 264, 71], at: [230, 134] },
      { id: 'stencilAnte', name: 'stencil', rect: [120, 74, 156, 95], at: [138, 134] },
      { id: 'blastDoor', name: 'blast door', rect: [2, 46, 36, 130], at: [26, 138] },
      EXIT_R,
    ],
  },
  radio: {
    name: 'Radio room', paint: paintRadio, fg: { loY: 158, lo: 44, hiY: 144, hi: 282 },
    hotspots: [
      { id: 'main', name: 'MAIN breaker', rect: [42, 62, 64, 94], at: [56, 134] },
      { id: 'rack', name: 'receiver', rect: [64, 34, 104, 120], at: [86, 134] },
      { id: 'clip', name: 'clipboard', rect: [109, 42, 123, 63], at: [118, 134] },
      { id: 'tape', name: 'tape deck', rect: [114, 74, 156, 99], at: [134, 134] },
      { id: 'projector', name: 'slide projector', rect: [168, 88, 191, 128], at: [178, 136] },
      { id: 'hydro', name: 'hydrophone chart', rect: [156, 64, 183, 88], at: [168, 134] },
      { id: 'chart', name: 'chart', rect: [192, 67, 208, 89], at: [198, 134] },
      { id: 'slide', name: 'wall', rect: [210, 67, 248, 97], at: [200, 140], face: 1 },
      { id: 'morseKey', name: 'Morse key', rect: [236, 76, 280, 108], at: [258, 136] },
      { id: 'cabinet', name: 'cabinet', rect: [248, 56, 288, 120], at: [262, 136] },
      { id: 'window', big: true, name: 'embrasure', rect: [170, 34, 268, 66], at: [214, 140] },
      { id: 'stencilRadio', name: 'stencil', rect: [140, 38, 168, 66], at: [150, 134] },
      { id: 'toAnte', name: 'entry', rect: [2, 50, 36, 132], at: [22, 134], to: 'ante', door: -1 },
      { id: 'toGuard', name: 'guard room', rect: [284, 50, 318, 132], at: [298, 134], to: 'guard', door: 1 },
    ],
  },
  guard: {
    name: 'Guard room', paint: paintGuard, fg: { loY: 146, lo: 44, hiY: 146, hi: 280 },
    hotspots: [
      { id: 'handset', name: 'receiver', rect: [112, 86, 124, 122], at: [118, 136] },
      { id: 'phone', name: 'rotary phone', rect: [94, 84, 112, 101], at: [104, 134] },
      { id: 'ext', name: 'stencil', rect: [84, 104, 112, 116], at: [100, 134] },
      { id: 'log', name: 'duty log', rect: [123, 94, 141, 102], at: [132, 134] },
      { id: 'keys', name: 'key board', rect: [46, 44, 84, 72], at: [66, 134] },
      { id: 'intercom', name: 'HARBOR intercom', rect: [164, 52, 194, 92], at: [180, 134] },
      { id: 'locker', name: 'locker', rect: [198, 54, 226, 122], at: [212, 134] },
      { id: 'bunk', big: true, name: 'bunk', rect: [228, 68, 285, 126], at: [256, 136] },
      EXIT_L,
    ],
  },
  coast: {
    name: 'Shore', paint: paintCoast, fg: { loY: 200, lo: 16, hiY: 200, hi: 304 },
    hotspots: [
      { id: 'hatchOut', name: 'service hatch', rect: [36, 104, 86, 148], at: [80, 148] },
      { id: 'window', name: 'the sea', rect: [90, 20, 310, 110], at: [160, 152], big: true },
    ],
  },
};
for (const r of Object.values(ROOMS)) for (const h of r.hotspots) if (h.face === undefined) {
  const cx = (h.rect[0] + h.rect[2]) / 2; h.face = h.door ? h.door : cx >= h.at[0] ? 1 : -1;
}

// Walkable floor for a room: in front of the furniture, inside the side walls, clear of the foreground props.
export function clampWalk(room, x, y) {
  if (room === 'coast') return [Math.max(50, Math.min(250, x)), Math.max(148, Math.min(168, y))];
  const fg = ROOMS[room].fg;
  y = Math.max(130, Math.min(172, y));
  const lo = Math.max(leftEdge(y) + 8, y > fg.loY ? fg.lo : 10), hi = Math.min(rightEdge(y) - 8, y > fg.hiY ? fg.hi : 306);
  return [Math.max(lo, Math.min(hi, x)), y];
}

// Where you arrive when you come in through a door.
export const ARRIVE = { ante: { radio: [292, 140] }, radio: { ante: [28, 140], guard: [292, 140] }, guard: { radio: [28, 140] }, coast: { radio: [120, 156] } };
export const START = { room: 'ante', at: [70, 150] };

// Room lights for the generic shader path, written into preallocated arrays (called every frame, allocates nothing):
// PL[i*4..] = x, y, radius; PC[i*3..] = colour * intensity (5 lights); CN = downward cone x, y, spread, intensity.
export function roomLights(room, f, t, PL, PC, CN) {
  PL.fill(0); PC.fill(0); CN[0] = CN[1] = CN[2] = CN[3] = 0;
  let n = 0;
  const add = (x, y, r, cr, cg, cb) => { if (n >= 5) return; PL[n * 4] = x; PL[n * 4 + 1] = y; PL[n * 4 + 2] = r; PC[n * 3] = cr; PC[n * 3 + 1] = cg; PC[n * 3 + 2] = cb; n++; };
  const e = 0.55 + 0.08 * Math.sin(t * 1.7) - (Math.sin(t * 13.1) > 0.97 ? 0.3 : 0);
  if (room === 'ante') {
    add(62, 46, 46, 0.9 * e, 0.32 * e, 0.26 * e); add(266, 46, 46, 0.9 * e, 0.32 * e, 0.26 * e);
    if (f.benchFuse === 'bench') { add(199, 86, 40, 1.0, 0.62, 0.30); CN[0] = 199; CN[1] = 83; CN[2] = 0.55; CN[3] = 1.1; }
    if (f.power) { add(168, 44, 84, 0.9, 0.56, 0.27); add(304, 104, 46, 0.5, 0.38, 0.26); if (f.benchFuse !== 'bench') { CN[0] = 168; CN[1] = 44; CN[2] = 0.5; CN[3] = 0.9; } }
  } else if (room === 'guard') {
    add(270, 46, 46, 0.9 * e, 0.32 * e, 0.26 * e);
    if (f.power) { add(116, 44, 80, 0.9, 0.56, 0.27); add(148, 92, 30, 0.8, 0.5, 0.25); add(16, 104, 46, 0.45, 0.4, 0.32); CN[0] = 116; CN[1] = 44; CN[2] = 0.5; CN[3] = 0.9; }
    if (f.harbor) add(186, 85, 12, 0.2, 0.7, 0.4);
  } else if (room === 'coast') {
    add(40, 108, 48, 0.85, 0.48, 0.22);           // hatch spill
    add(200, 30, 140, 0.22, 0.24, 0.38);          // night sky fill
    add(236, 84, 90, 0.55, 0.42, 0.28);           // lighthouse direction
  }
}
