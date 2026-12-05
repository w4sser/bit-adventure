import { W, H, paintScene, HOTSPOTS, clampWalk } from './scene.js';
import { paintChars, paintPortrait, ATLAS_W, ATLAS_H } from './chars.js';
import { VERT, FRAG } from './shader.js';
import { LINES } from './lines.js';

const canvas = document.getElementById('view');
const sayEl = document.getElementById('say');
const sayText = document.getElementById('sayText');
const titleEl = document.getElementById('title');
const faceCv = document.getElementById('face');
{ const p = paintPortrait(faceCv.width, faceCv.height); faceCv.getContext('2d').putImageData(new ImageData(p.img, p.w, p.h), 0, 0); }
const lblEl = document.getElementById('lbl');
const fpsEl = document.getElementById('fps');
const params = new URLSearchParams(location.search);
const SAVE_KEY = 'bitadv.k4.v1';

canvas.width = W; canvas.height = H;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: params.has('shot') });
if (!gl) { document.getElementById('nogl').hidden = false; throw new Error('WebGL2 unavailable'); }

function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
gl.bindVertexArray(gl.createVertexArray());
gl.viewport(0, 0, W, H);

function tex(unit, w, h, data, name) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.uniform1i(gl.getUniformLocation(prog, name), unit);
}
const { alb, emi } = paintScene();
tex(0, W, H, alb, 'uAlb'); tex(1, W, H, emi, 'uEmi'); tex(2, ATLAS_W, ATLAS_H, paintChars(), 'uChr');
const U = { t: gl.getUniformLocation(prog, 'uT'), lv: gl.getUniformLocation(prog, 'uLv'), op: gl.getUniformLocation(prog, 'uOp'), bit: gl.getUniformLocation(prog, 'uBit') };

// ---- state (no per-frame allocation below this line) ----
let saved = {}; try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch { saved = {}; }
const qLit = params.get('lit');
const st = {
  lit: qLit !== null ? qLit === '1' : !!saved.lit,
  litAt: -100, offAt: -100,
  op: { x: 150, y: 150, tx: 150, ty: 150, face: 1, walk: false, anim: 0, frame: 0 },
  bit: { x: 172, y: 104 },
  pending: null, say: null, sayUntil: 0, sayShownAt: 0, queue: [], seen: saved.seen || {},
};
if (params.has('x')) { st.op.x = st.op.tx = +params.get('x'); st.op.y = st.op.ty = +params.get('y') || 150; }
st.bit.x = st.op.x - 27; st.bit.y = st.op.y - 49;
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ lit: st.lit, seen: st.seen })); } catch { /* private mode */ } }

const cur = { lamp: 0, wall: 0, crt: 0, lever: 0 };
function flick(e, pattern) { for (let i = 0; i < pattern.length; i += 2) if (e < pattern[i]) return pattern[i + 1]; return 1; }
const LAMP_P = [0.08, 0, 0.16, 0.8, 0.24, 0, 0.3, 0.5, 0.42, 0, 0.5, 1, 0.56, 0.3];
const WALL_P = [0.7, 0, 0.78, 1, 0.84, 0, 1.0, 0, 1.06, 0.7, 1.12, 0.1];
function updateLights(now) {
  if (st.lit) {
    const e = now - st.litAt;
    cur.lamp = flick(e, LAMP_P); cur.wall = flick(e, WALL_P);
    cur.crt = Math.min(1, Math.max(0, (e - 1.2) / 1.1)); cur.crt *= cur.crt;
    cur.lever = Math.min(1, e / 0.15);
  } else {
    const e = now - st.offAt;
    cur.lamp = e < 0.05 ? 0.4 : 0; cur.wall = 0; cur.crt = Math.max(0, 1 - e / 0.3) * cur.crt;
    cur.lever = Math.max(0, 1 - e / 0.15);
  }
}

// ---- layout: integer device-pixel scale, letterboxed ----
let cssScale = 2, offX = 0, offY = 0;
function layout() {
  const dpr = window.devicePixelRatio || 1, vw = window.innerWidth, vh = window.innerHeight;
  const dev = Math.max(1, Math.floor(Math.min(vw * dpr / W, vh * dpr / H)));
  cssScale = dev / dpr;
  const cw = W * cssScale, ch = H * cssScale;
  offX = Math.round((vw - cw) / 2); offY = Math.round((vh - ch) / 2);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  canvas.style.left = offX + 'px'; canvas.style.top = offY + 'px';
  // dialogue box across the top of the room; the portrait uses a whole number of device pixels per pixel
  const k = Math.max(1, Math.round(dev / 2));
  faceCv.style.width = (64 * k / dpr) + 'px'; faceCv.style.height = (56 * k / dpr) + 'px';
  sayEl.style.left = (offX + 8 * cssScale) + 'px'; sayEl.style.top = (offY + 6 * cssScale) + 'px';
  sayEl.style.maxWidth = (cw - 16 * cssScale) + 'px';
}
window.addEventListener('resize', layout); layout();

// ---- dialogue (LucasArts style: text floats above the speaker) ----
function say(key, delay = 0) {
  const pool = LINES[key]; if (!pool) return;
  const n = st.seen[key] || 0; st.seen[key] = n + 1;
  st.queue.push({ text: pool[n % pool.length], at: performance.now() / 1000 + delay });
}
function showLine(text, now) {
  st.say = text; st.sayShownAt = now; st.sayUntil = now + 2.2 + text.length * 0.055;
  sayText.textContent = text; sayEl.hidden = false;
  titleEl.hidden = true;
}
function hideLine() { st.say = null; sayEl.hidden = true; }
function label(name, gx, gy) {
  lblEl.textContent = name; lblEl.hidden = false;
  lblEl.style.left = (offX + gx * cssScale) + 'px'; lblEl.style.top = (offY + gy * cssScale) + 'px';
  lblEl.classList.remove('fade'); void lblEl.offsetWidth; lblEl.classList.add('fade');
}

// ---- interaction ----
function walkTo(x, y) { const c = clampWalk(x, y); st.op.tx = Math.round(c[0]); st.op.ty = Math.round(c[1]); st.op.walk = true; }
function act(h) {
  if (h.id === 'fuse') {
    st.lit = !st.lit; const now = performance.now() / 1000;
    if (st.lit) st.litAt = now; else st.offAt = now;
    save(); say(st.lit ? 'fuseOn' : 'fuseOff', st.lit ? 1.6 : 0.2);
  } else if (h.id === 'rack') say(st.lit ? 'rackLit' : 'rack');
  else say(h.id);
  save();
}
canvas.addEventListener('pointerdown', ev => {
  ev.preventDefault();
  const gx = (ev.clientX - offX) / cssScale, gy = (ev.clientY - offY) / cssScale;
  const now = performance.now() / 1000;
  if (st.say && now - st.sayShownAt > 0.35) { hideLine(); return; }
  if (Math.abs(gx - st.bit.x) < 18 && Math.abs(gy - st.bit.y) < 20) { label('BIT', st.bit.x, st.bit.y - 22); say('bit'); return; }
  for (const h of HOTSPOTS) {
    const [x0, y0, x1, y1] = h.rect;
    if (gx >= x0 && gx <= x1 && gy >= y0 && gy <= y1) { label(h.name, (x0 + x1) / 2, y0 - 3); st.pending = h; walkTo(h.at[0], h.at[1]); return; }
  }
  st.pending = null; walkTo(gx, gy);
});
document.addEventListener('keydown', e => { if (e.key === 'l') act(HOTSPOTS[0]); });

// ---- loop ----
const SPEED = 46;
let last = performance.now() / 1000, fpsN = 0, fpsT = 0;
const showFps = params.has('fps');
if (!params.has('quiet')) { say('intro', 3.4); if (!st.lit) say('introDark', 1.0); }
function frame(ms) {
  const now = ms / 1000, dt = Math.min(0.05, now - last); last = now;
  const op = st.op;
  if (op.walk) {
    const dx = op.tx - op.x, dy = op.ty - op.y, d = Math.hypot(dx, dy);
    if (d < 1) { op.x = op.tx; op.y = op.ty; op.walk = false; if (st.pending) { op.face = st.pending.face; act(st.pending); st.pending = null; } }
    else { const s = Math.min(d, SPEED * dt); op.x += dx / d * s; op.y += dy / d * s * 0.8; if (Math.abs(dx) > 0.5) op.face = dx > 0 ? 1 : -1; op.anim += dt * 8; }
  }
  op.frame = op.walk ? 1 + (Math.floor(op.anim) % 4) : 0;
  const bx = op.x - op.face * 27, by = op.y - 49 + Math.sin(now * 2.1) * 1.6;
  st.bit.x += (bx - st.bit.x) * Math.min(1, dt * 2.2); st.bit.y += (by - st.bit.y) * Math.min(1, dt * 2.2);
  if (!st.say && st.queue.length && st.queue[0].at <= now) showLine(st.queue.shift().text, now);
  if (st.say && now > st.sayUntil) hideLine();
  updateLights(now);
  gl.uniform1f(U.t, now);
  gl.uniform4f(U.lv, cur.lamp, cur.wall, cur.crt, cur.lever);
  gl.uniform4f(U.op, Math.round(op.x), Math.round(op.y), op.frame, op.face);
  gl.uniform4f(U.bit, Math.round(st.bit.x), Math.round(st.bit.y), st.say ? 0.25 + 0.15 * Math.sin(now * 9) : 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (showFps) { fpsN++; fpsT += dt; if (fpsT > 0.5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; } }
  requestAnimationFrame(frame);
}
if (st.lit) st.litAt = -100;
window.__bitadv = st;
requestAnimationFrame(frame);
