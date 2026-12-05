// Characters generated in code into one small RGBA atlas (no sprite files).
// Alpha: 255 = lit surface, 200 = BIT face (emits #75CFCC), 180 = amber status lamp (emits), 0 = empty.
export const ATLAS_W = 128, ATLAS_H = 48;
export const OP = { w: 20, h: 48, footX: 10, frames: 5 };      // frames 0 idle, 1-4 walk; atlas x = frame*20
export const BIT = { x0: 100, w: 22, h: 22, cx: 11, cy: 13 };  // anchor = body centre
export const BIT_FACE_HEX = '#75CFCC';

// BIT's face on a 14x11 screen, derived from the locked master (docs/bit-character-spec.md):
// eye centres at 25.7% / 74.3% of the width and 42% of the height, vertical ovals (taller than wide);
// one filled U smile whose end caps sit at 31.5% / 68.5% and whose bottom sits lower than the caps.
// Rounded to whole pixels; geometry is never altered per expression.
export const FACE_W = 14, FACE_H = 11;
export function bitFacePixels() {
  const px = [];
  for (const ex of [3, 9]) for (let y = 3; y <= 5; y++) for (let x = ex; x <= ex + 1; x++) px.push([x, y]);   // eyes 2x3
  px.push([4, 6], [9, 6]);                       // smile end caps
  for (let x = 5; x <= 8; x++) px.push([x, 7]);  // filled bottom of the U
  return px;
}

const C = {
  J: [98, 104, 94], Jl: [128, 134, 116], Jd: [60, 64, 60], F: [18, 19, 24], M: [54, 58, 66],
  Tr: [72, 80, 100], Trd: [50, 56, 74], B: [38, 38, 44], P: [124, 114, 86], Pd: [86, 82, 62], S: [50, 50, 46],
  G: [46, 46, 50], acc: [70, 140, 148],
  bit: [56, 112, 120], bitL: [100, 162, 166], bitD: [34, 70, 78], bez: [16, 24, 28], glass: [10, 24, 28], amber: [255, 157, 77],
  face: [0x75, 0xCF, 0xCC],
};

export function paintChars() {
  const a = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  const set = (x, y, c, al = 255) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= ATLAS_W || y >= ATLAS_H) return; const i = (y * ATLAS_W + x) * 4; a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = al; };
  const line = (ox, x0, y0, x1, y1, w, c) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w; dx++) set(ox + Math.round(x - w / 2 + dx), Math.round(y + dy - (w > 2 ? 1 : 0)), c);
    }
  };

  // Operator: adult, lean, hooded, face covered; facing right. ~7.5 heads tall (hood 8 px of 47).
  // Walk cycle: [near foot dx, far foot dx, near lift, far lift].
  const legs = [[1, -2, 0, 0], [4, -4, 0, 0], [1, -1, 0, 3], [-4, 4, 0, 0], [-1, 1, 3, 0]];
  for (let f = 0; f < OP.frames; f++) {
    const o = f * OP.w, [ff, bf, fl, bl] = legs[f];
    const bob = (f === 2 || f === 4) ? -1 : 0;
    const P = (x, y, c) => set(o + x, y + bob, c);
    const leg = (hx, dx, lift, c, cl, cd) => {
      const fx = hx + dx, fy = 44 - lift, kx = (hx + fx) / 2 + 1, ky = 35 - lift * 0.6;
      for (let i = 0; i <= 12; i++) { const t = i / 12, x = Math.round(hx + (kx - hx) * t), y = Math.round(26 + (ky - 26) * t);
        set(o + x - 1, y + bob, cd); set(o + x, y + bob, c); set(o + x + 1, y + bob, cl); }
      for (let i = 0; i <= 12; i++) { const t = i / 12, x = Math.round(kx + (fx - kx) * t), y = Math.round(ky + (fy - ky) * t);
        set(o + x - 1, y + bob, cd); set(o + x, y + bob, c); set(o + x + 1, y + bob, cl); }
      for (let x = -1; x <= 3; x++) { set(o + fx + x, fy + 1 + bob * 0, C.B); set(o + fx + x, fy + 2, C.B); }
      set(o + fx + 3, fy + 1, cd); set(o + fx - 1, fy + 2, C.S);
    };
    const swing = -ff * 0.8;
    for (let i = 0; i <= 10; i++) { const t = i / 10; P(Math.round(8 - swing * t), 11 + Math.round(t * 11), C.Jd); P(Math.round(9 - swing * t), 11 + Math.round(t * 11), C.Jd); }
    leg(9, bf, bl, C.Trd, C.Trd, C.B);                                            // far leg
    for (let y = 10; y <= 22; y++) for (let x = 3; x <= 6; x++) {                 // backpack
      if ((y === 10 || y === 22) && x === 3) continue;
      P(x, y, y <= 12 ? C.P : x === 3 ? C.Pd : C.P);
    }
    for (let x = 3; x <= 6; x++) P(x, 16, C.Pd);
    P(4, 19, C.S); P(5, 19, C.S);
    for (let y = 9; y <= 25; y++) {                                               // jacket
      const x0 = y === 9 ? 8 : y >= 22 ? 7 : 6, x1 = y === 9 ? 13 : y === 25 ? 14 : y >= 22 ? 13 : 14;
      for (let x = x0; x <= x1; x++) P(x, y, x === x1 ? C.Jl : x === x0 ? C.Jd : (x === 12 && y > 12 ? C.Jd : C.J));
    }
    for (let x = 7; x <= 13; x++) P(x, 24, C.S);                                 // belt
    P(8, 10, C.S); P(8, 11, C.S); P(9, 12, C.S); P(9, 13, C.S);                  // pack strap
    P(13, 11, C.acc); P(14, 11, C.acc);                                           // shoulder tab
    leg(11, ff, fl, C.Tr, C.Tr, C.Trd);                                           // near leg
    for (let i = 0; i <= 10; i++) { const t = i / 10, x = Math.round(12 + swing * t), y = 10 + Math.round(t * 12);
      P(x - 1, y, C.J); P(x, y, C.J); P(x + 1, y, C.Jl); }                       // near arm
    P(Math.round(12 + swing), 23, C.G); P(Math.round(13 + swing), 23, C.G);
    for (let y = 1; y <= 8; y++) {                                                // hood
      const x0 = y === 1 ? 9 : y === 2 || y === 8 ? 8 : 7, x1 = y === 1 ? 12 : 13;
      for (let x = x0; x <= x1; x++) P(x, y, x === x1 ? C.Jl : x === x0 ? C.Jd : C.J);
    }
    for (let y = 3; y <= 6; y++) { P(12, y, C.F); P(13, y, C.F); }
    P(12, 7, C.M); P(13, 7, C.M); P(12, 8, C.M); P(13, 8, C.M);
  }

  // BIT: boxy CRT body in worn petrol teal, short antenna, side module, amber status lamp.
  const b = BIT.x0;
  for (let y = 4; y <= 21; y++) for (let x = 2; x <= 21; x++) {
    if ((x === 2 || x === 21) && (y === 4 || y === 21)) continue;
    let c = C.bit;
    if (y === 4 || x === 2) c = C.bitL; else if (y === 21 || x === 21) c = C.bitD;
    set(b + x, y, c);
  }
  set(b + 6, 19, C.bitD); set(b + 17, 5, C.bitD); set(b + 19, 20, C.bitL);    // scuffs
  for (let y = 9; y <= 14; y++) { set(b + 0, y, C.bitD); set(b + 1, y, C.bitD); }
  set(b + 0, 9, C.bitL);
  for (let y = 0; y <= 3; y++) set(b + 16, y, C.bitD);
  set(b + 16, 0, C.bez);
  set(b + 19, 6, C.amber, 180);
  for (let y = 6; y <= 19; y++) for (let x = 4; x <= 19; x++) set(b + x, y, C.bez);
  for (let y = 7; y <= 17; y++) for (let x = 5; x <= 18; x++) set(b + x, y, C.glass);
  for (const [fx, fy] of bitFacePixels()) set(b + 5 + fx, 7 + fy, C.face, 200);
  return a;
}
