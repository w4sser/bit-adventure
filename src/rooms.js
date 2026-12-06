// The three rooms of relay K-4: entry (antechamber), radio room (hub) and guard room.
// Every room shares the camera and the shell; each is painted from the puzzle state into albedo/emission buffers.
import { W, H, T, PAL, VP, WALL, makeKit, paintShell, doorway, paintRadio, leftEdge, rightEdge } from './scene.js';
import { drawText } from './font.js';

function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }

// Caged wall lamp; ch = emission channel when lit (1 amber, 2 emergency red).
function cagedLamp(k, x, y, on, ch, bulb) {
  const { rect, set, glow } = k;
  rect(x - 3, y - 5, x + 3, y - 4, PAL.steelDk, T.OBJ); rect(x - 2, y - 3, x + 2, y + 2, PAL.steelDk, T.OBJ, () => 0.9);
  rect(x - 1, y - 2, x + 1, y + 1, on ? bulb : [70, 60, 56], T.OBJ);
  if (on) for (let yy = y - 2; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) glow(xx, yy, ch, 255);
  for (let yy = y - 3; yy <= y + 2; yy += 2) for (let xx = x - 2; xx <= x + 2; xx++) set(xx, yy, PAL.steelDk, T.OBJ, 1.1);
}
// Perspective quad helper for the left side wall (mirrors the doorway geometry).
function leftWallSpan(xr) { const s = (xr - VP[0]) / (WALL.x1 - VP[0]); return [VP[1] + (54 - VP[1]) * s, VP[1] + (120 - VP[1]) * s]; }

// ---------------- Entry room (antechamber) ----------------
// st: { benchFuse: 'bench'|'inv'|'radio', lampTaken, spoolTaken, power }
export function paintAnte(st = {}) {
  const k = makeKit();
  const { alb, emi, set, glow, rect, box, disc, ring, text, grain } = k;
  paintShell(k);
  doorway(k, 1, st.power ? 150 : 40);
  // Blast door in the left wall: the way in, sealed behind us.
  for (let xr = 287; xr <= 314; xr++) {
    const [top, bot] = leftWallSpan(xr), x = W - 1 - xr;
    for (let y = Math.floor(top) - 3; y <= Math.ceil(bot) + 1; y++) {
      const frame = xr <= 289 || xr >= 312 || y < top || y > bot - 1;
      if (frame) set(x, y, ((x + y) >> 1) & 1 ? PAL.warn : PAL.black, T.OBJ, 0.7);
      else {
        let kk = 0.85 + (xr - 290) * 0.012;
        if ((y - Math.floor(top)) % 14 === 0) kk *= 0.7;
        if (hash(x, y) > 0.97) kk *= 1.3;
        set(x, y, PAL.steel, T.OBJ, kk * grain(0.4, 0.12)(x, y));
      }
    }
  }
  for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; set(19 + Math.cos(t) * 3, 88 + Math.sin(t) * 7, PAL.steelLt, T.OBJ, 1.1); }   // wheel
  for (let i = -6; i <= 6; i++) set(19, 88 + i, PAL.steelLt, T.OBJ, 0.9);
  for (let i = -2; i <= 2; i++) set(19 + i, 88, PAL.steelLt, T.OBJ, 0.9);
  // Emergency lamps (battery, red) and a dead caged lamp.
  cagedLamp(k, 62, 44, true, 2, [255, 120, 100]);
  cagedLamp(k, 266, 44, true, 2, [255, 120, 100]);
  // Ceiling lamp: dead until the main breaker is thrown.
  for (let y = 34; y <= 38; y++) set(168, y, PAL.black, T.OBJ);
  for (let y = 38; y <= 42; y++) { const hw = 2 + (y - 38); for (let x = -hw; x <= hw; x++) set(168 + x, y, PAL.steelDk, T.OBJ, x < 0 ? 1.25 : 0.85); }
  rect(165, 43, 171, 43, st.power ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (st.power) for (let x = 165; x <= 171; x++) glow(x, 43, 1, 255);
  // Fuse board with its door open: BENCH fed, RADIO empty, VENT blown, spare LAMP clipped below.
  rect(91, 34, 92, 47, PAL.steelDk, T.OBJ, (x) => x === 91 ? 1.2 : 0.8);
  box(70, 48, 114, 98, PAL.steelDk, T.OBJ, 0.08);
  box(72, 50, 112, 96, [92, 100, 96], T.OBJ, 0.1);
  for (let y = 46; y <= 100; y++) for (let x = 62; x <= 69; x++) set(x, y + Math.round((69 - x) * 0.5), [92, 100, 96], T.OBJ, x === 62 ? 0.6 : 0.95 - (69 - x) * 0.03);  // open door
  const slot = (y, label, state) => {
    text(label, 75, y, PAL.cream, T.OBJ, 1, 0.02);
    rect(95, y - 1, 108, y + 5, PAL.black, T.OBJ, () => 1.4);
    set(95, y + 2, PAL.steelLt, T.OBJ); set(108, y + 2, PAL.steelLt, T.OBJ);
    if (state === 'in' || state === 'blown') {
      rect(97, y, 106, y + 4, state === 'blown' ? [60, 50, 44] : PAL.cream, T.OBJ, (x, yy) => yy === y ? 1.1 : yy === y + 4 ? 0.7 : 0.95);
      rect(96, y + 1, 96, y + 3, PAL.steelLt, T.OBJ); rect(107, y + 1, 107, y + 3, PAL.steelLt, T.OBJ);
      if (state === 'blown') set(101, y + 2, PAL.black, T.OBJ);
    }
    const fed = state === 'in';
    set(110, y + 2, fed ? [140, 255, 200] : [60, 40, 40], T.OBJ); if (fed) glow(110, y + 2, 0, 255);
  };
  slot(56, 'BENCH', st.benchFuse === 'bench' ? 'in' : 'empty');
  slot(68, 'RADIO', st.benchFuse === 'radio' ? 'in' : 'empty');
  slot(80, 'VENT', 'blown');
  if (!st.lampTaken) {                                                                               // spare projector lamp in a clip
    rect(76, 89, 86, 93, PAL.steelDk, T.OBJ); disc(81, 91, 2, [230, 225, 200], T.OBJ, 1.0); set(80, 90, [255, 255, 240], T.OBJ);
  } else rect(76, 89, 86, 93, PAL.steelDk, T.OBJ, () => 0.8);
  text('LAMP', 90, 89, PAL.cream, T.OBJ, 1, 0.02);
  // The note.
  rect(116, 50, 160, 70, PAL.paper, T.OBJ, grain(0.8, 0.08)); rect(136, 49, 140, 50, [200, 180, 90], T.OBJ);
  drawText('RADIO FROM', 118, 52, (x, y) => set(x, y, PAL.navy, T.OBJ, 0.9));
  drawText('BENCH IF', 118, 58, (x, y) => set(x, y, PAL.navy, T.OBJ, 0.9));
  drawText('NEEDED.', 118, 64, (x, y) => set(x, y, PAL.warn, T.OBJ, 0.9));
  text('K-4', 122, 76, PAL.cream, T.BACK, 2, 0.06);
  text('ENTRY', 124, 89, PAL.cream, T.BACK, 1, 0.03);
  // Pegboard with tool outlines; one outline empty.
  rect(198, 46, 264, 80, [96, 82, 62], T.OBJ, grain(0.5, 0.1));
  for (let y = 49; y <= 78; y += 4) for (let x = 201; x <= 262; x += 4) set(x, y, PAL.black, T.OBJ, 0.6);
  for (let y = 52; y <= 72; y++) { set(206, y, PAL.steelLt, T.OBJ, 0.9); set(207, y, PAL.steel, T.OBJ, 0.8); }        // screwdriver
  rect(204, 52, 209, 56, PAL.coral, T.OBJ, () => 0.8);
  for (let x = 214; x <= 230; x++) set(x, 58 + Math.round((x - 214) * 0.15), PAL.steel, T.OBJ, 1.0);                   // wrench
  disc(214, 58, 2, PAL.steel, T.OBJ, 1.0); set(213, 57, [96, 82, 62], T.OBJ);
  for (let y = 54; y <= 74; y++) set(240, y, PAL.wood, T.OBJ, 1.1); rect(236, 52, 245, 55, PAL.steelDk, T.OBJ);       // hammer
  for (let y = 54; y <= 72; y++) for (let x = 252; x <= 257; x++) if (x === 252 || x === 257 || y === 54 || y === 72) set(x, y, [230, 220, 180], T.OBJ, 0.7); // empty outline
  // Workbench with the BENCH lamp.
  rect(170, 99, 268, 103, PAL.olive, T.FLOOR, (x, y) => (0.62 + (y - 99) * 0.05) * grain(0.5, 0.1)(x, y));
  for (let x = 170; x <= 268; x++) set(x, 103, PAL.olive, T.OBJ, 1.0);
  box(170, 104, 268, 124, PAL.green, T.OBJ, 0.08);
  for (const dx of [176, 220]) { box(dx, 107, dx + 38, 115, PAL.green, T.OBJ, 0.06); rect(dx + 17, 110, dx + 21, 111, PAL.steelLt, T.OBJ, () => 0.9); }
  for (let x = 168; x <= 270; x++) for (let y = 125; y <= 127; y++) set(x, y, PAL.floorDk, T.FLOOR, 0.45 + (y - 125) * 0.15);
  const lampOn = st.benchFuse === 'bench';
  rect(180, 97, 188, 98, PAL.steelDk, T.OBJ);
  for (let i = 0; i <= 18; i++) set(184 + i * 0.3, 96 - i, PAL.steelDk, T.OBJ, 1.1);
  for (let i = 0; i <= 8; i++) set(189 + i, 78 + i * 0.25, PAL.steelDk, T.OBJ, 1.1);
  for (let y = 76; y <= 82; y++) { const hw = 1 + (y - 76) * 0.7; for (let x = -hw; x <= hw; x++) set(199 + x, y, PAL.teal, T.OBJ, x < 0 ? 1.2 : 0.8); }
  rect(196, 83, 202, 83, lampOn ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (lampOn) for (let x = 196; x <= 202; x++) glow(x, 83, 1, 255);
  // Tape reel doing a cable spool's job, cable running off the bench.
  if (!st.spoolTaken) {
    disc(240, 91, 7, PAL.steelLt, T.OBJ, 0.95); disc(240, 91, 6, PAL.black, T.OBJ, 1.2);
    for (let a = 0; a < 3; a++) ring(240, 91, 3 + a, PAL.steelDk, T.OBJ, 1.4 - a * 0.2);
    disc(240, 91, 1, PAL.steelLt, T.OBJ, 1.2);
  }
  for (let i = 0; i < 40; i++) {                                                                     // loose cable
    const x = 246 + i * 0.6, y = st.spoolTaken ? 97 + Math.sin(i * 0.5) * 1.5 : 92 + i * 0.85;
    set(x, y, PAL.black, T.OBJ, 1.4);
  }
  if (st.spoolTaken) for (let a = 0; a < 30; a++) { const t = a / 30 * Math.PI * 2; set(240 + Math.cos(t) * 5, 98 + Math.sin(t) * 1.5, PAL.black, T.OBJ, 1.4); }
  // Floor: hazard band at the blast door, oil stain, foreground crates and a drum.
  for (let y = 124; y < 176; y++) { const x0 = Math.max(0, leftEdge(y)); for (let x = x0; x < x0 + 6; x++) set(x, y, ((x + y) >> 2) & 1 ? PAL.warn : PAL.black, T.FLOOR, 0.55); }
  for (let y = 152; y < H; y++) for (let x = 0; x < 44; x++) {
    if (y < 152 + (x > 30 ? 6 : 0)) continue;
    let kk = (y === 152 || (x > 30 && y === 158)) ? 1.9 : x === 43 ? 0.6 : 1;
    if (x === 30 && y > 158) kk = 0.6;
    set(x, y, [40, 42, 34], T.OBJ, kk * grain(0.5, 0.15)(x, y));
  }
  drawText('K4', 8, 160, (x, y) => set(x, y, PAL.olive, T.OBJ, 0.9));
  for (let y = 138; y < H; y++) for (let x = 290; x < W; x++) {
    const dx = (x - 306) / 16; if (dx * dx > 1) continue;
    let kk = 1.2 - dx * 0.6; if ((y - 138) % 11 === 0) kk *= 1.5; if (y === 138) kk = 1.8;
    set(x, y, [52, 64, 70], T.OBJ, kk * grain(0.5, 0.12)(x, y));
  }
  return { alb, emi };
}

// ---------------- Guard room ----------------
// st: { hung, harbor, power }
export function paintGuard(st = {}) {
  const k = makeKit();
  const { alb, emi, set, glow, rect, box, disc, ring, text, grain } = k;
  paintShell(k);
  doorway(k, -1, st.power ? 150 : 40);
  cagedLamp(k, 270, 44, true, 2, [255, 120, 100]);
  // Ceiling lamp over the desk.
  for (let y = 34; y <= 38; y++) set(116, y, PAL.black, T.OBJ);
  for (let y = 38; y <= 42; y++) { const hw = 2 + (y - 38); for (let x = -hw; x <= hw; x++) set(116 + x, y, PAL.steelDk, T.OBJ, x < 0 ? 1.25 : 0.85); }
  rect(113, 43, 119, 43, st.power ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (st.power) for (let x = 113; x <= 119; x++) glow(x, 43, 1, 255);
  // Key board.
  rect(48, 46, 82, 70, PAL.wood, T.OBJ, grain(0.6, 0.12));
  text('DUTY', 57, 48, PAL.cream, T.OBJ, 1, 0.03);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = 53 + i * 8, y = 56 + j * 7; set(x, y, PAL.steelLt, T.OBJ); set(x, y + 1, PAL.steelDk, T.OBJ); }
  text('K-4', 92, 46, PAL.cream, T.BACK, 2, 0.06);
  text('GUARD', 94, 59, PAL.cream, T.BACK, 1, 0.03);
  // Desk: rotary phone, the receiver, the duty log, a desk lamp.
  rect(74, 99, 158, 103, PAL.olive, T.FLOOR, (x, y) => (0.62 + (y - 99) * 0.05) * grain(0.5, 0.1)(x, y));
  for (let x = 74; x <= 158; x++) set(x, 103, PAL.olive, T.OBJ, 1.0);
  box(74, 104, 158, 124, PAL.green, T.OBJ, 0.08);
  box(128, 107, 154, 115, PAL.green, T.OBJ, 0.06); rect(139, 110, 143, 111, PAL.steelLt, T.OBJ, () => 0.9);
  for (let x = 72; x <= 160; x++) for (let y = 125; y <= 127; y++) set(x, y, PAL.floorDk, T.FLOOR, 0.45 + (y - 125) * 0.15);
  text('EXT 24', 86, 108, PAL.cream, T.OBJ, 1, 0.03);
  box(97, 92, 115, 99, [40, 44, 40], T.OBJ, 0.08);                                                    // phone body
  disc(106, 95, 3, [210, 200, 170], T.OBJ, 0.9); ring(106, 95, 3, PAL.black, T.OBJ, 1.2); set(106, 95, PAL.black, T.OBJ);
  for (const [dx, dy] of [[-2, -1], [0, -2], [2, -1], [2, 1], [-2, 1]]) set(106 + dx, 95 + dy, PAL.black, T.OBJ);
  rect(98, 90, 99, 91, PAL.black, T.OBJ); rect(113, 90, 114, 91, PAL.black, T.OBJ);                   // cradle prongs
  if (st.hung) { rect(96, 88, 116, 89, [28, 30, 30], T.OBJ, (x, y) => y === 88 ? 1.4 : 1); rect(95, 88, 98, 90, [28, 30, 30], T.OBJ); rect(114, 88, 117, 90, [28, 30, 30], T.OBJ); }
  else {
    for (let i = 0; i < 18; i++) set(116 + Math.sin(i * 1.3) * 1.2, 97 + i * 0.8, PAL.black, T.OBJ, 1.3);   // coiled cord
    rect(117, 108, 119, 119, [28, 30, 30], T.OBJ, (x) => x === 117 ? 1.5 : 1); rect(116, 107, 120, 109, [28, 30, 30], T.OBJ); rect(116, 118, 120, 120, [28, 30, 30], T.OBJ);
  }
  rect(124, 97, 138, 99, PAL.paper, T.OBJ, grain(0.8, 0.06)); for (let x = 126; x <= 136; x += 2) set(x, 98, PAL.navy, T.OBJ, 0.8);
  set(139, 98, PAL.black, T.OBJ); set(140, 97, PAL.black, T.OBJ);
  rect(146, 97, 151, 98, PAL.steelDk, T.OBJ); for (let y = 88; y <= 96; y++) set(148, y, PAL.steelDk, T.OBJ);
  for (let y = 86; y <= 89; y++) { const hw = 2 + (y - 86); for (let x = -hw; x <= hw; x++) set(148 + x, y, [40, 92, 64], T.OBJ, x < 0 ? 1.25 : 0.8); }
  rect(145, 90, 151, 90, st.power ? [255, 220, 170] : [70, 64, 60], T.OBJ); if (st.power) for (let x = 145; x <= 151; x++) glow(x, 90, 1, 220);
  // HARBOR intercom.
  rect(178, 34, 179, 53, PAL.steelDk, T.OBJ, (x) => x === 178 ? 1.2 : 0.8);
  box(166, 54, 192, 90, PAL.steel, T.OBJ, 0.08);
  text('HARBOR', 168, 57, PAL.cream, T.OBJ, 1, 0.02);
  for (let y = 66; y <= 80; y += 2) rect(170, y, 188, y, PAL.black, T.OBJ, () => 1.3);
  disc(174, 85, 2, PAL.coral, T.OBJ, 0.9); set(173, 84, [255, 200, 180], T.OBJ);
  set(186, 85, st.harbor ? [140, 255, 180] : [255, 110, 90], T.OBJ); glow(186, 85, st.harbor ? 0 : 2, 255);
  // Locker with her coat.
  box(200, 56, 224, 120, PAL.green, T.OBJ, 0.08); for (let y = 60; y <= 68; y += 2) rect(206, y, 218, y, PAL.black, T.OBJ, () => 1.2);
  text('DUTY', 205, 74, PAL.cream, T.OBJ, 1, 0.04); rect(220, 86, 221, 92, PAL.steelLt, T.OBJ);
  // Bunk.
  for (const bx of [230, 282]) rect(bx, 70, bx + 1, 124, PAL.steelDk, T.OBJ, (x) => x === bx ? 1.2 : 0.8);
  box(230, 70, 283, 74, PAL.steelDk, T.OBJ, 0.05);
  box(232, 98, 281, 104, [74, 80, 100], T.OBJ, 0.08);
  rect(233, 96, 246, 98, PAL.cream, T.OBJ, (x, y) => y === 96 ? 1.1 : 0.85);
  box(252, 94, 280, 99, PAL.olive, T.OBJ, 0.06); for (let x = 254; x <= 278; x += 6) set(x, 96, PAL.olive, T.OBJ, 0.7);
  box(230, 104, 283, 108, PAL.steelDk, T.OBJ, 0.05);
  // Foreground: chair back bottom-left, crate bottom-right.
  for (let y = 140; y < H; y++) for (let x = 0; x < 40; x++) {
    const back = y < 150 && x > 6 && x < 34, leg = y >= 150 && (x === 9 || x === 10 || x === 31 || x === 32), seat = y >= 150 && y < 154 && x > 4 && x < 37;
    if (back || leg || seat) set(x, y, PAL.fg, T.OBJ, back && (y === 140 || x === 7) ? 1.6 : 1);
  }
  for (let y = 150; y < H; y++) for (let x = 286; x < W; x++) {
    let kk = y === 150 ? 2.0 : x === 286 ? 1.5 : 1; if ((y - 150) % 9 === 0 && y > 150) kk *= 0.6;
    set(x, y, [40, 42, 34], T.OBJ, kk * grain(0.5, 0.15)(x, y));
  }
  return { alb, emi };
}

// ---------------- Coast (exit) ----------------
// After the drive is taken, a service hatch leads out onto the shore, looking toward the lighthouse.
export function paintCoast() {
  const k = makeKit();
  const { set, glow, rect, box, text, grain } = k;
  const HOR = 102, SHORE = 128;
  // Sky and sea are shader-drawn (T.SKY) down to the shoreline, so the water stays visible.
  rect(0, 0, W - 1, SHORE, PAL.black, T.SKY);
  // Wet sand/granite band, then the shore they stand on.
  for (let x = 0; x < W; x++) {
    const edge = SHORE + Math.round(Math.sin(x * 0.11) * 2 + (hash(x, 9) - 0.5) * 2);
    for (let y = edge - 2; y < edge + 3; y++) set(x, y, [120, 126, 140], T.FLOOR, 1.05 + (hash(x, y) - 0.5) * 0.15); // foam / wet
    for (let y = edge + 3; y < H; y++) {
      const c = hash(x, y) > 0.88 ? [96, 94, 100] : [72, 74, 84];
      let kk = 0.75 + (y - edge) * 0.004 + (hash(x * 3, y) - 0.5) * 0.12;
      if ((x + y) % 17 === 0) kk *= 0.85;
      set(x, y, c, T.FLOOR, kk * grain(0.45, 0.1)(x, y));
    }
  }
  // K-4 bunker: a low concrete mass, not a house. Service hatch open at grade.
  for (let y = 72; y < 148; y++) for (let x = 0; x < 96; x++) {
    if (x > 84 && y < 80 + (x - 84)) continue;
    const band = (y - 72) % 12 === 0, seam = x === 40 || x === 68;
    const c = y <= 74 || band || seam ? PAL.concrete : PAL.concreteDk;
    let kk = 0.7 + (x < 8 ? 0.2 : 0) - x * 0.0015;
    if (hash(x, y) > 0.97) kk *= 1.25;
    if (y <= 74) kk = 1.15;
    set(x, y, c, T.OBJ, kk * grain(0.4, 0.1)(x, y));
  }
  box(0, 142, 96, 152, PAL.concrete, T.OBJ, 0.12);
  // parapet and a vent pipe, so it reads as a military roof, not a gable
  rect(0, 70, 88, 73, PAL.concrete, T.OBJ, (x, y) => y === 70 ? 1.2 : 0.8);
  for (let y = 54; y <= 70; y++) set(18, y, PAL.steelDk, T.OBJ, 1.1);
  for (let a = 0; a < 12; a++) set(18 + Math.round(Math.cos(a / 12 * 6.28) * 2), 54 + Math.round(Math.sin(a / 12 * 6.28)), PAL.steel, T.OBJ, 1.0);
  // narrow embrasure, dark
  rect(8, 92, 24, 96, PAL.black, T.OBJ, () => 1.4);
  rect(7, 91, 25, 97, PAL.steelDk, T.OBJ, (x, y) => (x === 7 || x === 25 || y === 91 || y === 97) ? 1.15 : 0);
  text('K-4', 8, 78, PAL.cream, T.OBJ, 1, 0.04);
  // Service hatch: a dark cavity with a steel frame. Glow stays on the sill, not in the opening
  // (filling the opening with amber made it look like a wooden front door).
  rect(36, 108, 64, 144, PAL.steelLt, T.OBJ, (x, y) => (x <= 38 || x >= 62 || y <= 110 || y >= 142) ? 1.2 : 0.35);
  rect(39, 111, 61, 141, [8, 8, 12], T.OBJ, (x, y) => 1.6 - (y - 111) * 0.008);
  for (const y of [118, 128, 138]) { set(44, y, PAL.steelDk, T.OBJ, 1.0); rect(45, y, 55, y, PAL.steel, T.OBJ, () => 0.75); }
  // Heavy hatch lid, swung to the right, still clearly steel.
  box(68, 114, 84, 142, PAL.steel, T.OBJ, 0.1);
  rect(70, 116, 82, 140, PAL.steelDk, T.OBJ, (x, y) => (x === 70 || y === 116) ? 1.15 : 0.75);
  for (let a = 0; a < 16; a++) set(76 + Math.round(Math.cos(a / 16 * 6.28) * 3), 128 + Math.round(Math.sin(a / 16 * 6.28) * 3), PAL.steelLt, T.OBJ, 1.1);
  set(76, 128, PAL.steelDk, T.OBJ);
  // Warm spill on the ground only.
  for (let y = 144; y <= 160; y++) for (let x = 32; x <= 74; x++) {
    const d = Math.hypot((x - 50) / 20, (y - 148) / 8);
    if (d < 1) glow(x, y, 1, Math.round(230 * (1 - d)));
  }

  // Pines: a cluster behind the bunker and one on the right shore.
  const pine = (cx, base, h) => {
    for (let y = base; y > base - h; y--) {
      const t = (base - y) / h;
      const hw = y > base - 7 ? 1 : Math.max(2, Math.round((1 - t) * 7 + (hash(cx, y) - 0.5) * 2));
      for (let x = -hw; x <= hw; x++) set(cx + x, y, [22, 28, 32], T.OBJ, x < 0 ? 1.15 : 0.75);
    }
    for (let y = base; y < base + 7 && y < H; y++) set(cx, y, [28, 24, 22], T.OBJ, 1.0);
  };
  pine(14, 66, 32); pine(4, 74, 22); pine(300, 140, 26); pine(312, 144, 18);
  // Foreground boulder, right.
  for (let y = 152; y < H; y++) for (let x = 262; x < W; x++) {
    const dx = (x - 294) / 28, dy = (y - 170) / 16;
    if (dx * dx + dy * dy < 1) set(x, y, [64, 66, 74], T.OBJ, (dx < 0 ? 1.2 : 0.7) * grain(0.5, 0.12)(x, y));
  }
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
