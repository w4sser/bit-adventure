// The Quiet: shell around the puzzle logic. WebGL2 draws the room; small HTML layers carry text, inventory and panels.
import { W, H, S, RW, RH, MX, RBW } from './scene.js';
import { ROOMS, clampWalk, ARRIVE, START, roomLights } from './rooms.js';
import { paintChars, ATLAS_W, ATLAS_H } from './chars.js';
import { VERT, FRAG } from './shader.js';
import * as G from './game.js';
import { portrait, icon, toCanvas } from './art2d.js';
import { tuner, rotary, morse, closePanel, panelOpen } from './ui.js';
import * as A from './audio.js';
import { track } from './telemetry.js';
/* global __RELEASE__ */
const RELEASE = typeof __RELEASE__ !== 'undefined' && __RELEASE__;

const $ = id => document.getElementById(id);
const canvas = $('view'), sayEl = $('say'), sayText = $('sayText'), sayName = $('sayName'), faceCv = $('face'), lblEl = $('lbl'), fpsEl = $('fps');
const invEl = $('inv'), selEl = $('sel'), fadeEl = $('fade'), endEl = $('end'), menuBtn = $('menuBtn'), menuEl = $('menu'), titleEl = $('title');
const params = new URLSearchParams(RELEASE ? location.search.replace(/[?&](?!fresh\b)[^&]*/g, '') : location.search);   // release: only ?fresh, no debug jumps
const SAVE_KEY = 'bitadv.k4.v2';

// ---------------- WebGL ----------------
canvas.width = RW; canvas.height = RH;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: params.has('shot') });
if (!gl) { $('nogl').hidden = false; throw new Error('WebGL2 unavailable'); }
function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
gl.bindVertexArray(gl.createVertexArray());
gl.viewport(0, 0, RW, RH);
function tex(unit, w, h, data, name) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.uniform1i(gl.getUniformLocation(prog, name), unit);
  return t;
}
const texAlb = tex(0, RBW, RH, new Uint8Array(RBW * RH * 4), 'uAlb'), texEmi = tex(1, RBW, RH, new Uint8Array(RBW * RH * 4), 'uEmi');
tex(2, ATLAS_W * S, ATLAS_H * S, paintChars(S), 'uChr');
const texNrm = tex(3, RBW, RH, new Uint8Array(RBW * RH * 4), 'uNrm');
const U = {};
for (const n of ['uT', 'uLv', 'uOp', 'uBit', 'uRoom', 'uPL', 'uPC', 'uCn', 'uSt', 'uView', 'uM']) U[n] = gl.getUniformLocation(prog, n);
gl.uniform1i(U.uView, { light: 1, normal: 2 }[params.get('view')] || 0);   // ?view=light|normal: debug views
const PL = new Float32Array(20), PC = new Float32Array(15), CN = new Float32Array(4);

// ---------------- state ----------------
let s;
let savedOp = null;
try { const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (raw && raw.s && raw.s.v === 2 && !params.has('fresh')) { s = raw.s; savedOp = raw.op; } } catch { /* ignore */ }
const fresh = !s;
if (!s) s = G.newState();
if (params.get('lit') === '1') { s.f.benchFuse = 'radio'; s.f.power = true; if (!params.has('room')) s.room = 'radio'; s.visited.radio = s.visited.ante = true; }
if (params.get('lit') === '0') { s.f.power = false; if (s.f.benchFuse === 'radio') s.f.benchFuse = 'bench'; if (!params.has('room')) s.room = 'radio'; s.visited.radio = s.visited.ante = true; }
if (params.has('room')) { s.room = params.get('room'); s.visited[s.room] = true; }
s.sel = null;

const rt = {
  op: { x: START.at[0], y: START.at[1], tx: 0, ty: 0, face: 1, walk: false, anim: 0, frame: 0 },
  bit: { x: 0, y: 0 },
  pending: null, queue: [], busy: false, line: null, lineUntil: 0, lineAt: 0, waitUntil: 0,
  litAt: -100, lever: 0, leverFail: -10, tape: false, fading: false, ended: false,
};
if (savedOp && !params.has('room') && !params.has('lit')) { rt.op.x = savedOp.x; rt.op.y = savedOp.y; }
else if (s.room === 'coast') { rt.op.x = 132; rt.op.y = 156; rt.op.face = 1; }
else if (s.room !== 'ante' || params.has('lit')) { rt.op.x = 150; rt.op.y = 150; }
if (params.has('x')) { rt.op.x = +params.get('x'); rt.op.y = +params.get('y') || 150; }
rt.op.tx = rt.op.x; rt.op.ty = rt.op.y;
rt.bit.x = rt.op.x - 27; rt.bit.y = rt.op.y - 49;
if (s.f.power) rt.litAt = -100;

function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ s, op: { x: Math.round(rt.op.x), y: Math.round(rt.op.y) } })); } catch { /* private mode */ } }

// ---------------- rooms ----------------
let hotspots = [];
function paintRoom() {
  const { alb, emi, nrm } = ROOMS[s.room].paint(G.paintState(s));
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texAlb); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RBW, RH, gl.RGBA, gl.UNSIGNED_BYTE, alb);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texEmi); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RBW, RH, gl.RGBA, gl.UNSIGNED_BYTE, emi);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texNrm); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RBW, RH, gl.RGBA, gl.UNSIGNED_BYTE, nrm);
}
function loadRoom() {
  hotspots = ROOMS[s.room].hotspots;
  A.setMusic({ ante: 'entry', radio: 'radio', guard: 'guard', coast: 'coast' }[s.room] || null);
  gl.uniform1i(U.uRoom, s.room === 'ante' ? 0 : s.room === 'radio' ? 1 : s.room === 'coast' ? 3 : 2);
  paintRoom();
}

// Radio room power-up: lamps flicker on in turn, then the CRTs.
const cur = { lamp: 0, wall: 0, crt: 0 };
function flick(e, pattern) { for (let i = 0; i < pattern.length; i += 2) if (e < pattern[i]) return pattern[i + 1]; return 1; }
const LAMP_P = [0.08, 0, 0.16, 0.8, 0.24, 0, 0.3, 0.5, 0.42, 0, 0.5, 1, 0.56, 0.3];
const WALL_P = [0.7, 0, 0.78, 1, 0.84, 0, 1.0, 0, 1.06, 0.7, 1.12, 0.1];
function updateLights(now) {
  if (s.f.power) {
    const e = now - rt.litAt;
    cur.lamp = flick(e, LAMP_P); cur.wall = flick(e, WALL_P);
    cur.crt = Math.min(1, Math.max(0, (e - 1.2) / 1.1)); cur.crt *= cur.crt;
    rt.lever = Math.min(1, e / 0.15);
  } else {
    cur.lamp = cur.wall = cur.crt = 0;
    const e = now - rt.leverFail; rt.lever = e < 0.5 ? Math.sin(e / 0.5 * Math.PI) * 0.8 : 0;
  }
}

// ---------------- layout ----------------
// Fill the screen: the view is as tall as the screen, and on screens wider than 16:9 it shows up to MX game px
// of extra room on each side (painted, not stretched). Taller screens (iPad) keep bars above and below.
// gx = 0 sits at offX + margin * cssScale; offX/cw describe the whole canvas.
let cssScale = 2, csX = 2, offX = 0, offY = 0, cw = 640, ch = 360, margin = 0;
const safe = (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.appendChild(d); return d; })();
function layout() {
  const dpr = window.devicePixelRatio || 1, vw = window.innerWidth, vh = window.innerHeight;
  margin = Math.max(0, Math.min(MX, Math.ceil((H * vw / vh - W) / 2)));
  const VW = (W + 2 * margin) * S;
  if (canvas.width !== VW) { canvas.width = VW; gl.viewport(0, 0, VW, RH); }
  gl.uniform1f(U.uM, margin);
  const k = Math.min(vw / VW, vh / RH);                          // css px per render px (not rounded: fills the screen)
  cssScale = k * S; cw = VW * k; ch = RH * k;
  // Wider than 16:9 and within the margin: fill exactly (the whole-px margin leaves < 0.5% to stretch sideways).
  if (vw / vh > W / H && margin < MX) { cw = vw; ch = vh; cssScale = vh / H; }
  csX = cw / (W + 2 * margin);
  offX = (vw - cw) / 2; offY = (vh - ch) / 2;
  const dev = cssScale * dpr;
  Object.assign(canvas.style, { width: cw + 'px', height: ch + 'px', left: offX + 'px', top: offY + 'px' });
  // UI keeps clear of the notch / Dynamic Island and the home indicator.
  const cs = getComputedStyle(safe), sl = parseFloat(cs.paddingLeft) || 0, sr = parseFloat(cs.paddingRight) || 0, sb = parseFloat(cs.paddingBottom) || 0, st = parseFloat(cs.paddingTop) || 0;
  const L = Math.max(offX + 4 * cssScale, sl + 6), R = Math.min(offX + cw - 4 * cssScale, vw - sr - 6), B = Math.min(offY + ch - 4 * cssScale, vh - sb - 4), Tp = Math.max(offY + 4 * cssScale, st + 4);
  const kf = Math.max(1, Math.round(dev / 2));
  faceCv.style.width = (64 * kf / dpr) + 'px'; faceCv.style.height = (56 * kf / dpr) + 'px';
  Object.assign(sayEl.style, { left: (L + 4 * cssScale) + 'px', top: (Tp + 2 * cssScale) + 'px', maxWidth: (R - L - 8 * cssScale - 40) + 'px' });
  const slot = Math.round(Math.max(36, 20 * cssScale));
  document.documentElement.style.setProperty('--slot', slot + 'px');
  document.documentElement.style.setProperty('--icon', (16 * Math.max(1, Math.floor(slot * dpr / 16 * 0.8)) / dpr) + 'px');
  Object.assign(invEl.style, { left: L + 'px', top: (B - slot) + 'px' });
  Object.assign(menuBtn.style, { left: (R - 34) + 'px', top: Tp + 'px' });
  Object.assign(fadeEl.style, { left: offX + 'px', top: offY + 'px', width: cw + 'px', height: ch + 'px' });
  const p = $('panel'); Object.assign(p.style, { left: (offX + cw / 2) + 'px', top: (offY + ch / 2) + 'px', maxWidth: (cw - 8) + 'px', maxHeight: (ch - 8) + 'px' });
  Object.assign(endEl.style, { left: offX + 'px', top: offY + 'px', width: cw + 'px', height: ch + 'px' });
}
window.addEventListener('resize', layout); layout();
function toClient(gx, gy) { return [offX + (gx + margin) * csX, offY + gy * cssScale]; }

// ---------------- dialogue ----------------
const SPEAK = { bit: 'BIT', duty: 'DUTY \u00b7 TAPE', harbor: 'HARBOR \u00b7 INTERCOM', relay: 'RELAY \u00b7 RACK', op: 'OPERATOR' };
const portraits = {};
function showLine(who, text, now) {
  if (!portraits[who]) portraits[who] = portrait(who);
  toCanvas(faceCv, portraits[who]);
  sayEl.className = 'v-' + who; sayName.textContent = SPEAK[who] || who.toUpperCase(); sayText.textContent = text;
  sayEl.hidden = false; titleEl.hidden = true;
  const d = A.playVO(text);                                     // recorded line: stay up as long as it is spoken
  rt.line = text; rt.lineAt = now; rt.lineUntil = now + (d ? Math.max(1.0, d + 0.45) : 2.4 + text.length * 0.055);
}
function hideLine() { rt.line = null; sayEl.hidden = true; A.stopVO(); }
function label(name, gx, gy) {
  lblEl.textContent = name; lblEl.hidden = false;
  const [x, y] = toClient(gx, gy); lblEl.style.left = x + 'px'; lblEl.style.top = y + 'px';
  lblEl.classList.remove('fade'); void lblEl.offsetWidth; lblEl.classList.add('fade');
}

// ---------------- events from the logic ----------------
function play(events) { for (const e of events) rt.queue.push(e); save(); }
function pump(now) {
  if (rt.line) { if (now > rt.lineUntil) hideLine(); else return; }
  if (now < rt.waitUntil || panelOpen() || rt.fading) return;
  while (rt.queue.length) {
    const e = rt.queue.shift();
    if (e.say) { showLine(e.say, e.text, now); return; }
    if (e.wait) { rt.waitUntil = now + e.wait; return; }
    if (e.repaint) paintRoom();
    if (e.power) { rt.litAt = now; }
    if (e.lever === 'fail') rt.leverFail = now;
    if (e.take || e.drop) renderInv();
    if (e.tape !== undefined) rt.tape = e.tape;
    if (e.ui === 'radio') { openTuner(); return; }
    if (e.ui === 'dial') { openDial(); return; }
    if (e.ui === 'morse') { openMorse(); return; }
    if (e.hatch) { s.f.hatchOpen = true; paintRoom(); }
    if (e.exit) { goCoast(); return; }
    if (e.end) { track.end(s.playMs); showEnd(); return; }
  }
}
function openTuner() {
  tuner(s.f.freq, f => { const ev = G.tune(s, f); if (ev.length) { rt.after = ev; return true; } return false; },
    ok => { closePanel(); play(ok ? rt.after || [] : G.closeTuner(s)); rt.after = null; });
}
function openDial() { rotary(num => { closePanel(); play(G.dial(s, num)); }, () => closePanel()); }
function openMorse() { morse(w => { const ev = G.key(s, w); if (s.f.morse) closePanel(); play(ev); }, () => closePanel()); }

// ---------------- inventory ----------------
function renderInv() {
  invEl.innerHTML = '';
  for (const it of s.inv) {
    const b = document.createElement('button'); b.className = 'slot' + (s.sel === it ? ' on' : ''); b.title = G.ITEMS[it];
    const cv = document.createElement('canvas'); toCanvas(cv, icon(it)); b.appendChild(cv);
    b.addEventListener('click', e => { e.stopPropagation(); if (rt.line) { hideLine(); return; }
      if (s.sel === it) { s.sel = null; play(G.lookItem(s, it)); } else s.sel = it; renderInv(); });
    invEl.appendChild(b);
  }
  selEl.hidden = !s.sel; if (s.sel) { selEl.textContent = 'Use ' + G.ITEMS[s.sel] + ' on\u2026'; const r = invEl.getBoundingClientRect(); selEl.style.left = (r.right + 8) + 'px'; selEl.style.top = (r.top + r.height / 2) + 'px'; }
}

// ---------------- input ----------------
function walkTo(x, y) { const c = clampWalk(s.room, x, y); rt.op.tx = Math.round(c[0]); rt.op.ty = Math.round(c[1]); rt.op.walk = true; }
function arrive(p) {
  const h = p.h;
  if (h.to) return goRoom(h.to);
  if (p.item) { const it = p.item; s.sel = null; renderInv(); play(G.use(s, it, h.id)); }
  else play(G.tap(s, h.id));
}
function goCoast() {
  rt.fading = true; fadeEl.classList.add('on');
  setTimeout(() => {
    s.room = 'coast'; s.visited.coast = true; loadRoom();
    rt.op.x = rt.op.tx = 132; rt.op.y = rt.op.ty = 156; rt.op.walk = false; rt.op.face = 1;
    rt.bit.x = rt.op.x - 27; rt.bit.y = rt.op.y - 49;
    fadeEl.classList.remove('on'); setTimeout(() => { rt.fading = false; }, 250);
  }, 400);
}
function goRoom(to) {

  const from = s.room; rt.fading = true; fadeEl.classList.add('on');
  setTimeout(() => {
    const ev = G.enterRoom(s, to); loadRoom();
    const a = ARRIVE[to][from] || [160, 150];
    rt.op.x = rt.op.tx = a[0]; rt.op.y = rt.op.ty = a[1]; rt.op.walk = false; rt.op.face = a[0] > 160 ? -1 : 1;
    rt.bit.x = rt.op.x - rt.op.face * 27; rt.bit.y = rt.op.y - 49;
    fadeEl.classList.remove('on'); setTimeout(() => { rt.fading = false; }, 250);
    play(ev.filter(e => !e.go));
  }, 260);
}
function hit(gx, gy) {
  for (const h of hotspots) { const [x0, y0, x1, y1] = h.rect; if (gx >= x0 && gx <= x1 && gy >= y0 && gy <= y1) return h; }
  return null;
}
canvas.addEventListener('pointerdown', ev => {
  ev.preventDefault();
  A.unlock();
  if (rt.ended || rt.fading || panelOpen()) return;
  const now = performance.now() / 1000;
  if (rt.line) { if (now - rt.lineAt > 0.35) hideLine(); return; }
  if (rt.queue.length) return;
  const gx = (ev.clientX - offX) / csX - margin, gy = (ev.clientY - offY) / cssScale;
  // Things in the room win over BIT, who drifts in front of them; BIT answers when tapped over empty space (or via the menu).
  const h = hit(gx, gy);
  if ((!h || h.big) && Math.abs(gx - rt.bit.x) < 18 && Math.abs(gy - rt.bit.y) < 20) { label('BIT', rt.bit.x, rt.bit.y - 22); play(s.sel ? G.use(s, s.sel, 'bit') : G.askBit(s)); return; }
  if (h) { label(s.sel && !h.to ? G.ITEMS[s.sel] + ' \u2192 ' + h.name : h.name, (h.rect[0] + h.rect[2]) / 2, h.rect[1] - 3); rt.pending = { h, item: h.to ? null : s.sel }; walkTo(h.at[0], h.at[1]); return; }
  rt.pending = null; walkTo(gx, gy);
});
document.addEventListener('keydown', e => { if (e.key === 'h' && !(e.target instanceof HTMLInputElement)) play(G.askBit(s)); });

// ---------------- menu, ending ----------------
menuBtn.addEventListener('click', () => { menuEl.hidden = !menuEl.hidden; menuEl.querySelector('.restart').textContent = 'Restart'; });
menuEl.querySelector('.hint').addEventListener('click', () => { menuEl.hidden = true; track.hint(G.goal(s), s.playMs); play(G.askBit(s)); });
menuEl.querySelector('.restart').addEventListener('click', e => {
  if (e.target.textContent !== 'Sure? Tap again') { e.target.textContent = 'Sure? Tap again'; return; }
  restart();
});
menuEl.querySelector('.close').addEventListener('click', () => { menuEl.hidden = true; });
const sndBtn = menuEl.querySelector('.snd');
const sndLabel = () => { sndBtn.textContent = A.soundOn() ? 'Sound: on' : 'Sound: off'; };
sndLabel(); sndBtn.addEventListener('click', () => { A.unlock(); A.setSound(!A.soundOn()); sndLabel(); });
menuEl.querySelector('.ver')?.addEventListener('click', () => save());   // same save key: the other version picks up where you are
function restart() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } location.replace(location.pathname); }
function showEnd() {
  rt.ended = true; save();
  const m = Math.floor(s.playMs / 60000), sec = Math.floor(s.playMs / 1000) % 60;
  endEl.querySelector('.time').textContent = `${m}:${String(sec).padStart(2, '0')}`;
  endEl.hidden = false; requestAnimationFrame(() => endEl.classList.add('on'));
}
endEl.querySelector('.again').addEventListener('click', restart);
// Next step after the ending (release only: /api/subscribe and /discord live on protocolrebirth.com).
if (RELEASE) {
  const next = endEl.querySelector('.next'), form = endEl.querySelector('.notify'), msg = endEl.querySelector('.msg'), dc = endEl.querySelector('.discord');
  next.hidden = false; dc.hidden = false;
  dc.addEventListener('click', () => track.discord(s.playMs));
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button'); btn.disabled = true;
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const j = await r.json(); msg.textContent = j.message;
      if (j.ok) { form.hidden = true; msg.classList.add('ok'); track.signup(s.playMs); }
    } catch { msg.textContent = 'No signal. Try again.'; }
    btn.disabled = false;
  });
}

// ---------------- loop ----------------
const SPEED = 46;
let last = performance.now() / 1000, fpsN = 0, fpsT = 0, saveT = 0;
const showFps = params.has('fps');
if (!showFps) fpsEl.hidden = true;
loadRoom(); renderInv();
if (s.f.ended || (s.f.drive && G.goal(s) === 'end')) { /* finished game: show the card again */ setTimeout(showEnd, 300); }
else if (!params.has('quiet')) {
  // Start gate: the tap unlocks audio (browsers block it until a gesture), then the intro plays.
  const intro = fresh || !s.visited[s.room];
  const startEl = $('start'); startEl.querySelector('button').textContent = intro ? 'Start' : 'Continue';
  startEl.hidden = false;
  // iPhone Safari cannot go full screen from a page; a home-screen install runs without the browser around it.
  const iosBrowser = /iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone;
  if (iosBrowser) startEl.querySelector('small').textContent = 'For full screen: Share, then Add to Home Screen';
  startEl.addEventListener('click', () => {
    A.unlock(); startEl.hidden = true;
    track.start(intro, G.goal(s), s.playMs);
    // Android and desktop: full screen + landscape lock, on this tap (browsers allow it only from a gesture).
    const el = document.documentElement;
    if (matchMedia('(pointer: coarse)').matches && el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}).finally(() => setTimeout(layout, 300));
    }
    if (intro) play(G.enterRoom(s, s.room).filter(e => !e.go));
  }, { once: true });
}
function frame(ms) {
  const now = ms / 1000, dt = Math.min(0.05, now - last); last = now;
  if (!rt.ended && !document.hidden) { s.playMs += dt * 1000; saveT += dt; if (saveT > 5) { saveT = 0; save(); } }
  track.goal(G.goal(s), s.playMs);
  const op = rt.op;
  if (op.walk) {
    const dx = op.tx - op.x, dy = op.ty - op.y, d = Math.hypot(dx, dy);
    if (d < 1) { op.x = op.tx; op.y = op.ty; op.walk = false; if (rt.pending) { const p = rt.pending; rt.pending = null; op.face = p.h.face; arrive(p); } }
    else { const st = Math.min(d, SPEED * dt); op.x += dx / d * st; op.y += dy / d * st * 0.8; if (Math.abs(dx) > 0.5) op.face = dx > 0 ? 1 : -1; op.anim += dt * 8; }
  }
  op.frame = op.walk ? 1 + (Math.floor(op.anim) % 4) : 0;
  const bx = op.x - op.face * 27, by = op.y - 49 + Math.sin(now * 2.1) * 1.6;
  rt.bit.x += (bx - rt.bit.x) * Math.min(1, dt * 2.2); rt.bit.y += (by - rt.bit.y) * Math.min(1, dt * 2.2);
  pump(now);
  updateLights(now);
  gl.uniform1f(U.uT, now);
  gl.uniform4f(U.uLv, cur.lamp, cur.wall, cur.crt, rt.lever);
  gl.uniform4f(U.uOp, Math.round(op.x * S) / S, Math.round(op.y * S) / S, op.frame, op.face);
  gl.uniform4f(U.uBit, Math.round(rt.bit.x * S) / S, Math.round(rt.bit.y * S) / S, rt.line && sayEl.className === 'v-bit' ? 0.25 + 0.15 * Math.sin(now * 9) : 0, 0);
  gl.uniform4f(U.uSt, (s.f.freq - 200) * 0.3, s.f.tuned ? 1 : 0, rt.tape ? 1 : 0, s.f.lampIn && s.f.power ? 1 : 0);
  if (s.room !== 'radio') {
    roomLights(s.room, s.f, now, PL, PC, CN);
    gl.uniform4fv(U.uPL, PL); gl.uniform3fv(U.uPC, PC); gl.uniform4fv(U.uCn, CN);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (showFps) { fpsN++; fpsT += dt; if (fpsT > 0.5) { fpsEl.textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; } }
  requestAnimationFrame(frame);
}
window.__bitadv = { s, rt, ROOMS, toClient, get hotspots() { return hotspots; }, G };
requestAnimationFrame(frame);
track.boot();
document.addEventListener('visibilitychange', () => { if (document.hidden) track.leave(s.playMs); });
