// Small 2D pixel paintings for the HTML layer: speaker portraits (64x56) and inventory icons (16x16).
import { paintPortrait } from './chars.js';

function canvasImg(w, h) {
  const img = new Uint8ClampedArray(w * h * 4);
  const set = (x, y, c, a = 255) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; img[i + 3] = a; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  const disc = (cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) set(cx + x, cy + y, c); };
  const ring = (cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r + 0.5 && d > r - 0.8) set(cx + x, cy + y, c); } };
  return { w, h, img, set, rect, disc, ring };
}
const frame = (k, edge, inner) => {
  k.rect(0, 0, k.w - 1, k.h - 1, edge); k.rect(2, 2, k.w - 3, k.h - 3, [12, 16, 22]); k.rect(4, 4, k.w - 5, k.h - 5, inner);
};

export function portrait(who) {
  if (who === 'bit') return paintPortrait(64, 56);
  const k = canvasImg(64, 56);
  if (who === 'duty') {                       // her voice: the reel-to-reel, both reels turning
    frame(k, [96, 80, 56], [34, 30, 28]);
    for (const cx of [20, 44]) { k.disc(cx, 24, 11, [150, 156, 160]); k.disc(cx, 24, 8, [90, 58, 40]); k.ring(cx, 24, 8, [120, 80, 54]); k.disc(cx, 24, 2, [190, 196, 200]);
      for (const [dx, dy] of [[0, -5], [4, 3], [-4, 3]]) k.disc(cx + dx, 24 + dy, 1, [20, 20, 24]); }
    k.rect(16, 37, 48, 38, [90, 58, 40]); k.rect(26, 40, 38, 44, [180, 186, 190]);
    for (let i = 0; i < 6; i++) k.rect(12 + i * 7, 48, 16 + i * 7, 49, i === 2 ? [228, 112, 95] : [220, 210, 190]);
  } else if (who === 'harbor') {               // coast watch intercom
    frame(k, [80, 100, 90], [52, 60, 64]);
    for (let y = 12; y <= 38; y += 3) k.rect(10, y, 53, y + 1, [18, 22, 24]);
    k.disc(18, 46, 3, [228, 112, 95]); k.rect(30, 44, 52, 47, [30, 36, 40]);
    k.disc(48, 8, 2, [140, 255, 180]);
  } else if (who === 'relay') {                // rack supervision on a CRT
    frame(k, [60, 80, 90], [6, 20, 24]);
    for (let r = 0; r < 6; r++) { const n = [18, 26, 12, 30, 22, 8][r]; for (let x = 0; x < n; x++) if ((x * 7 + r * 3) % 5) k.set(8 + x * 1.5, 10 + r * 6, [63, 224, 208]); }
    k.rect(8, 46, 12, 48, [63, 224, 208]);
  } else if (who === 'op') {
    frame(k, [102, 86, 67], [30, 26, 24]);
  }
  return k;
}

export function icon(item) {
  const k = canvasImg(16, 16);
  if (item === 'fuse') {
    k.rect(3, 6, 12, 10, [230, 222, 200]); k.rect(3, 6, 12, 6, [250, 245, 230]); k.rect(1, 7, 2, 9, [170, 180, 186]); k.rect(13, 7, 14, 9, [170, 180, 186]);
    k.rect(5, 8, 10, 8, [90, 96, 110]);
  } else if (item === 'reel') {
    k.disc(8, 8, 7, [170, 180, 186]); k.disc(8, 8, 5, [60, 66, 74]); k.disc(8, 8, 1, [210, 216, 220]);
    for (const [dx, dy] of [[0, -3], [3, 2], [-3, 2]]) k.set(8 + dx, 8 + dy, [20, 20, 24]);
  } else if (item === 'lamp') {
    k.disc(8, 6, 4, [240, 236, 214]); k.set(7, 4, [255, 255, 255]); k.rect(6, 10, 10, 13, [170, 150, 110]); k.rect(7, 14, 9, 14, [90, 80, 60]);
  } else if (item === 'drive') {
    k.rect(2, 4, 13, 12, [44, 52, 60]); k.rect(2, 4, 13, 4, [80, 92, 104]); k.rect(4, 7, 9, 7, [150, 160, 170]); k.set(11, 7, [120, 255, 230]);
  }
  return k;
}

export function toCanvas(cv, art) { cv.width = art.w; cv.height = art.h; cv.getContext('2d').putImageData(new ImageData(art.img, art.w, art.h), 0, 0); }
