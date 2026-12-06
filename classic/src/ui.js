// Close-up panels for the three hands-on puzzles: receiver dial, rotary phone, Morse key.
// Each panel calls back with the result; the game logic decides what it means.
import { MORSE } from './game.js';

const root = () => document.getElementById('panel');
function open(cls, html) {
  const el = root(); el.className = 'panel ' + cls; el.innerHTML = html; el.hidden = false; return el;
}
export function closePanel() { const el = root(); el.hidden = true; el.innerHTML = ''; }
export function panelOpen() { return !root().hidden; }

// Receiver: a long analogue scale, 200-300. Tap the scale to jump, arrows to fine-tune.
export function tuner(freq, onChange, onDone) {
  const ticks = Array.from({ length: 11 }, (_, i) => `<span style="left:${i * 10}%">${200 + i * 10}</span>`).join('');
  const el = open('tuner', `<div class="ptitle">RECEIVER \u00b7 K-4</div>
    <div class="scale"><div class="ticks">${ticks}</div><div class="needle"></div></div>
    <div class="readout"><b>212</b> <small>kHz</small> <i>STATIC</i></div>
    <div class="row"><button data-d="-10">\u00ab 10</button><button data-d="-1">\u2039 1</button><button data-d="1">1 \u203a</button><button data-d="10">10 \u00bb</button><button class="done">DONE</button></div>`);
  const needle = el.querySelector('.needle'), rb = el.querySelector('.readout b'), ri = el.querySelector('.readout i');
  let f = freq, locked = false;
  const show = () => { needle.style.left = (f - 200) + '%'; rb.textContent = f; };
  const set = v => {
    if (locked) return; f = Math.max(200, Math.min(300, Math.round(v))); show();
    if (onChange(f)) { locked = true; el.classList.add('locked'); ri.textContent = 'CARRIER'; setTimeout(() => onDone(true), 1100); }
  };
  el.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => set(f + +b.dataset.d)));
  el.querySelector('.scale').addEventListener('pointerdown', e => { const r = e.currentTarget.getBoundingClientRect(); set(200 + (e.clientX - r.left) / r.width * 100); });
  el.querySelector('.done').addEventListener('click', () => { if (!locked) onDone(false); });
  show();
}

// Rotary phone: tap a hole, the wheel turns to the finger stop and back. Two digits dial the number.
export function rotary(onNumber, onCancel) {
  const ang = d => -30 - ((d === 0 ? 10 : d) - 1) * 30;     // degrees clockwise from east; finger stop at +30
  const holes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => { const a = ang(d) * Math.PI / 180;
    return `<button class="hole" data-n="${d}" style="left:${50 + Math.cos(a) * 36}%;top:${50 + Math.sin(a) * 36}%">${d}</button>`; }).join('');
  const el = open('rotary', `<div class="ptitle">GUARD ROOM \u00b7 LINE 1</div>
    <div class="dialwrap"><div class="wheel">${holes}<div class="hub">K-4</div></div><div class="stop"></div></div>
    <div class="side"><div class="readout"><b>__</b></div><p>EXT 24 is stencilled on the desk.</p><button class="cancel">HANG UP</button></div>`);
  const wheel = el.querySelector('.wheel'), rb = el.querySelector('.readout b');
  let num = '', busy = false;
  el.querySelectorAll('.hole').forEach(b => b.addEventListener('click', () => {
    if (busy || num.length >= 2) return;
    const d = +b.dataset.n, rot = 30 - ang(d);
    busy = true; num += d; rb.textContent = (num + '__').slice(0, 2);
    wheel.style.transition = `transform ${0.15 + rot / 900}s ease-in`; wheel.style.transform = `rotate(${rot}deg)`;
    setTimeout(() => { wheel.style.transition = `transform ${0.25 + rot / 700}s ease-out`; wheel.style.transform = 'rotate(0deg)'; }, (0.15 + rot / 900) * 1000 + 60);
    setTimeout(() => { busy = false; if (num.length === 2) setTimeout(() => onNumber(num), 350); }, (0.4 + rot / 900 + rot / 700) * 1000 + 60);
  }));
  el.querySelector('.cancel').addEventListener('click', () => onCancel());
}

// Morse key: short press = dot, long press = dash; NEXT ends a letter. The alphabet card is on the cabinet.
export function morse(onSend, onCancel) {
  const card = Object.entries(MORSE).map(([l, c]) => `<span><b>${l}</b>${c.replace(/\./g, '\u00b7').replace(/-/g, '\u2013')}</span>`).join('');
  const el = open('morse', `<div class="ptitle">MORSE KEY \u00b7 CABINET LOCK</div>
    <div class="card">${card}</div>
    <div class="side"><div class="readout"><b></b><small></small></div>
    <button class="key">KEY<small>tap \u00b7 \u2003hold \u2013</small></button>
    <div class="row"><button data-c=".">\u00b7</button><button data-c="-">\u2013</button><button class="next">NEXT</button><button class="del">\u232b</button></div>
    <div class="row"><button class="cancel">CLOSE</button><button class="send">SEND</button></div></div>`);
  const rb = el.querySelector('.readout b'), rs = el.querySelector('.readout small');
  const letters = []; let cur = '';
  const dec = c => Object.keys(MORSE).find(k => MORSE[k] === c) || '?';
  const show = () => {
    rb.textContent = letters.map(dec).join('') + (cur ? dec(cur) === '?' ? '\u2026' : dec(cur) : '') || '\u2014';
    rs.textContent = [...letters, cur].filter(Boolean).join(' ').replace(/\./g, '\u00b7').replace(/-/g, '\u2013');
  };
  const add = c => { if (cur.length < 5) cur += c; show(); };
  el.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => add(b.dataset.c)));
  el.querySelector('.next').addEventListener('click', () => { if (cur) { letters.push(cur); cur = ''; show(); } });
  el.querySelector('.del').addEventListener('click', () => { if (cur) cur = cur.slice(0, -1); else letters.pop(); show(); });
  const key = el.querySelector('.key'); let down = 0;
  key.addEventListener('pointerdown', e => { e.preventDefault(); down = performance.now(); key.classList.add('on'); });
  key.addEventListener('pointerup', () => { if (!down) return; key.classList.remove('on'); add(performance.now() - down > 230 ? '-' : '.'); down = 0; });
  key.addEventListener('pointerleave', () => { if (down) { key.classList.remove('on'); down = 0; } });
  el.querySelector('.send').addEventListener('click', () => { if (cur) { letters.push(cur); cur = ''; } const w = letters.map(dec).join(''); letters.length = 0; show(); onSend(w); });
  el.querySelector('.cancel').addEventListener('click', () => onCancel());
  show();
}
