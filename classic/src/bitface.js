// BIT face rasterised from the locked v3 master geometry (Protocol Rebirth docs/bit-character-spec.md).
// Master box 1000 x 875 U. Eyes: centres (257,370) / (743,370), radii 39 x 85.
// Smile: circular centreline, centre (500, 10182/23), radius 4745/23, endpoints (315,534) / (685,534),
// thickness 32 + 32 sin(pi t), radius-16 end caps. Fill #75CFCC. Scale is uniform; nothing is moved per feature.
export const FACE_HEX = '#75CFCC';
export const FACE_RGB = [0x75, 0xcf, 0xcc];
const MW = 1000, MH = 875;
const CY = 10182 / 23, R = 4745 / 23, CX = 500;
const A0 = Math.atan2(534 - CY, 315 - CX), A1 = Math.atan2(534 - CY, 685 - CX);

export function inFace(u, v) {
  for (const ex of [257, 743]) { const dx = (u - ex) / 39, dy = (v - 370) / 85; if (dx * dx + dy * dy <= 1) return true; }
  for (const ex of [315, 685]) { const dx = u - ex, dy = v - 534; if (dx * dx + dy * dy <= 256) return true; }
  const dx = u - CX, dy = v - CY, d = Math.hypot(dx, dy);
  let a = Math.atan2(dy, dx);
  // A0 is near pi (left end), A1 near 0 (right end); the arc passes through pi/2 (bottom).
  const t = (A0 - a) / (A0 - A1);
  if (t < 0 || t > 1) return false;
  const th = 32 + 32 * Math.sin(Math.PI * t);
  return Math.abs(d - R) <= th / 2;
}

// Rasterise to a w-pixel-wide box (height = round(w * 875/1000)). Returns {w, h, cov: Float32Array}.
export function faceCoverage(w, ss = 8) {
  const h = Math.round(w * MH / MW), cov = new Float32Array(w * h);
  const sx = MW / w, sy = MH / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) if (inFace((x + (i + .5) / ss) * sx, (y + (j + .5) / ss) * sy)) n++;
    cov[y * w + x] = n / (ss * ss);
  }
  return { w, h, cov };
}

// Hard-edged pixel mask: a pixel is face if coverage >= thr. Symmetric by construction (mirrored from the left half).
export function faceMask(w, thr = 0.4) {
  const { h, cov } = faceCoverage(w);
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = Math.max(cov[y * w + x], cov[y * w + (w - 1 - x)]);
    m[y * w + x] = c >= thr ? 1 : 0;
  }
  return { w, h, m };
}
