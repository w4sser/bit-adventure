// Voice-over and music (Web Audio). Browsers keep audio locked until the first tap, so the game starts
// behind a Start button that unlocks it. Lines without a recording simply play as text, as before.
// audio/manifest.json: { vo: { "<line text>": { f: "vo/x.mp3", d: seconds } }, music: { name: "music/x.mp3" } }
/* global __AUDIO__, __AUDIO_BASE__ */
// Release builds embed the manifest and ship the files under hashed names, lightly scrambled (XOR with a key),
// so the folder is neither a browsable list of lines nor a set of playable MP3s. Dev builds read audio/ as is.
const EMB = typeof __AUDIO__ !== 'undefined' ? __AUDIO__ : null;
const BASE = new URL(typeof __AUDIO_BASE__ !== 'undefined' ? __AUDIO_BASE__ : '../audio/', import.meta.url).href;
const PREF = 'bitadv.sound';
let ctx = null, master = null, musicBus = null, voBus = null, manifest = null;
let on = (() => { try { return localStorage.getItem(PREF) !== 'off'; } catch { return true; } })();
const buffers = new Map();
let voSrc = null, voToken = 0, want = null, track = null;

export const ready = EMB ? Promise.resolve().then(() => { manifest = EMB; })
  : fetch(BASE + 'manifest.json').then(r => r.ok ? r.json() : null).then(m => { manifest = m; }).catch(() => {});
const unscramble = b => { if (!EMB) return b; const u = new Uint8Array(b), k = EMB.k; for (let i = 0; i < u.length; i++) u[i] ^= k.charCodeAt(i % k.length); return b; };

function load(path) {
  if (!buffers.has(path)) buffers.set(path, fetch(BASE + path).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(unscramble(b))).catch(() => null));
  return buffers.get(path);
}

// Call from a user gesture.
export function unlock() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.3; musicBus.connect(master);
  voBus = ctx.createGain(); voBus.gain.value = 1; voBus.connect(master);
  if (want !== null) { const w = want; want = null; setMusic(w); }
  // Warm the cache in the background so lines start without a gap.
  ready.then(() => { if (manifest) for (const e of Object.values(manifest.vo || {})) load(e.f); });
}

export const voDuration = text => manifest?.vo?.[text]?.d || 0;

// Play a line's recording; returns its length in seconds (0 when there is none or sound is off).
export function playVO(text) {
  stopVO();
  const e = manifest?.vo?.[text];
  if (!e || !ctx || !on) return 0;
  const token = ++voToken;
  load(e.f).then(buf => {
    if (!buf || token !== voToken) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(voBus); src.start();
    voSrc = src; duck(true);
    src.onended = () => { if (voSrc === src) { voSrc = null; duck(false); } };
  });
  return e.d;
}
export function stopVO() { voToken++; if (voSrc) { try { voSrc.stop(); } catch { /* already ended */ } voSrc = null; duck(false); } }
function duck(down) { if (!musicBus) return; const t = ctx.currentTime; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setTargetAtTime(down ? 0.14 : 0.3, t, down ? 0.08 : 0.6); }

// Loop a room's music, crossfading over two seconds; null fades out.
export function setMusic(name) {
  if (!ctx) { want = name; return; }
  if (track && track.name === name) return;
  const t = ctx.currentTime, old = track;
  if (old) { old.gain.gain.setTargetAtTime(0, t, 0.6); setTimeout(() => { try { old.src.stop(); } catch { /* gone */ } }, 4000); }
  track = null;
  const path = name && manifest?.music?.[name];
  if (!path) return;
  const mine = { name, src: null, gain: ctx.createGain() };
  mine.gain.gain.value = 0; mine.gain.connect(musicBus); track = mine;
  load(path).then(buf => {
    if (!buf || track !== mine) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(mine.gain); src.start();
    mine.src = src; mine.gain.gain.setTargetAtTime(1, ctx.currentTime, 0.7);
  });
}

export const soundOn = () => on;
export function setSound(v) {
  on = v; try { localStorage.setItem(PREF, v ? 'on' : 'off'); } catch { /* private mode */ }
  if (!v) stopVO();
  if (master) master.gain.setTargetAtTime(v ? 1 : 0, ctx.currentTime, 0.05);
}
export const hasVO = () => !!manifest && Object.keys(manifest.vo || {}).length > 0;
