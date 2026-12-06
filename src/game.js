// Puzzle logic for The Quiet, free of DOM and WebGL so it can be solved headlessly.
// Actions return a list of events; the shell (main.js) plays them: lines, repaints, UI panels, room changes.
import { LINES, VOICE, HINTS } from './lines.js';

export const FREQ = 247, EXT = '24', MORSE_ANSWER = 'SEA';
export const ITEMS = { fuse: 'BENCH fuse', reel: 'tape reel', lamp: 'projector lamp', drive: 'Encrypted Drive' };
export const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };

export function newState() {
  return {
    v: 2, room: 'ante', inv: [], seen: {}, miss: {}, hinted: {}, playMs: 0, visited: {},
    f: { benchFuse: 'bench', lampTaken: false, lampIn: false, spoolTaken: false, reelIn: false, power: false, freq: 212, tuned: false,
      tapeHeard: false, hung: false, harbor: false, morse: false, cabinetOpen: false, drive: false, hatchOpen: false, ended: false },
  };
}

export function goal(s) {
  const f = s.f;
  if (f.benchFuse !== 'radio') return 'fuse';
  if (!f.power) return 'power';
  if (!f.tuned) return 'tune';
  if (!f.reelIn) return 'reel';
  if (!f.tapeHeard) return 'tape';
  if (!f.hung) return 'hangup';
  if (!f.harbor) return 'dial';
  if (!f.lampIn) return 'lamp';
  if (!f.morse) return 'morse';
  if (!f.drive) return 'drive';
  return 'end';
}

// Painted state for a room (only what changes the pixels).
export function paintState(s) {
  const f = s.f;
  return { benchFuse: f.benchFuse, lampTaken: f.lampTaken, spoolTaken: f.spoolTaken, power: f.power, reel: f.reelIn, lamp: f.lampIn,
    slide: f.lampIn && f.power, cabinetOpen: f.cabinetOpen, drive: f.drive, hung: f.hung, harbor: f.harbor, hatchOpen: f.hatchOpen };
}

function pick(s, key) {
  const pool = LINES[key]; if (!pool) return key;
  const n = s.seen[key] || 0; s.seen[key] = n + 1;
  return pool[n % pool.length];
}
const bit = (s, key) => ({ say: 'bit', text: pick(s, key) });
const voice = (who, text) => ({ say: who, text });
const has = (s, it) => s.inv.includes(it);
const take = (s, it) => { if (!has(s, it)) s.inv.push(it); return { take: it }; };
const drop = (s, it) => { s.inv = s.inv.filter(x => x !== it); if (s.sel === it) s.sel = null; return { drop: it }; };

// A miss on the current step; every second miss earns a hint (nudge first, then the answer).
function miss(s, ev, key) {
  const g = goal(s);
  if (key) ev.push(bit(s, key));
  s.miss[g] = (s.miss[g] || 0) + 1;
  if (s.miss[g] % 2 === 0) ev.push(hintEv(s));
  return ev;
}
function hintEv(s) {
  const g = goal(s), lvl = Math.min(s.hinted[g] || 0, HINTS[g].length - 1);
  s.hinted[g] = (s.hinted[g] || 0) + 1;
  return { say: 'bit', text: HINTS[g][lvl], hint: g };
}
export function askBit(s) { return [hintEv(s)]; }

export function enterRoom(s, room) {
  s.room = room;
  const ev = [{ go: room }];
  if (!s.visited[room]) {
    s.visited[room] = true;
    if (room === 'ante') ev.push(bit(s, 'introAnte'), bit(s, 'introStay'), bit(s, 'introAnte2'), bit(s, 'introAnte3'));
    if (room === 'radio') ev.push(bit(s, 'introRadio'));
    if (room === 'guard') ev.push(bit(s, 'introGuard'));
  }
  return ev;
}

// Tap on a hotspot (after walking there). Uses an obviously right item from the inventory without asking.
export function tap(s, id) {
  const f = s.f, ev = [];
  switch (id) {
    // ---- entry ----
    case 'board': case 'radioSlot':
      if (f.benchFuse === 'inv') { f.benchFuse = 'radio'; ev.push(drop(s, 'fuse'), { repaint: true }, bit(s, 'fuseIn')); }
      else if (f.benchFuse === 'radio') ev.push(bit(s, 'boardDone'));
      else ev.push(bit(s, id === 'board' ? 'board' : 'radioSlot'));
      return ev;
    case 'benchFuse':
      if (f.benchFuse === 'bench') { f.benchFuse = 'inv'; ev.push(take(s, 'fuse'), { repaint: true }, bit(s, 'benchFuse')); }
      else ev.push(bit(s, 'benchFuseGone'));
      return ev;
    case 'note': return [bit(s, 'note')];
    case 'lampClip':
      if (!f.lampTaken) { f.lampTaken = true; return [take(s, 'lamp'), { repaint: true }, bit(s, 'lampClip')]; }
      return [bit(s, 'lampClipGone')];
    case 'bench': return [bit(s, f.benchFuse === 'bench' ? 'bench' : 'benchDark')];
    case 'spool':
      if (!f.spoolTaken) { f.spoolTaken = true; return [take(s, 'reel'), { repaint: true }, bit(s, 'spool')]; }
      return [bit(s, 'spoolGone')];
    case 'pegboard': case 'stencilAnte': case 'blastDoor': case 'clip': case 'window': case 'chart': case 'hydro': case 'stencilRadio':
    case 'ext': case 'log': case 'keys': case 'locker': case 'bunk': case 'hatchOut':
      return [bit(s, id)];
    // ---- radio room ----
    case 'main':
      if (f.power) return [bit(s, 'mainUp')];
      if (f.benchFuse !== 'radio') return miss(s, [{ lever: 'fail' }], 'mainNoFuse');
      f.power = true;
      return [{ power: true }, { repaint: true }, { wait: 1.6 }, bit(s, 'mainOn')];
    case 'rack':
      if (!f.power) return [bit(s, 'rackDark')];
      if (!f.tuned) return [{ ui: 'radio' }];
      return [voice('relay', VOICE.relayTuned[0])];
    case 'tape':
      if (!f.reelIn) {
        if (has(s, 'reel')) { f.reelIn = true; return [drop(s, 'reel'), { repaint: true }, bit(s, 'reelIn')]; }
        return goal(s) === 'reel' ? miss(s, [], 'tapeOne') : [bit(s, 'tapeOne')];
      }
      if (!f.power) return [bit(s, 'tapeNoPower')];
      if (!f.tuned) return miss(s, [], 'tapeNoCarrier');
      if (f.tapeHeard) return [bit(s, 'tapeAgain')];
      f.tapeHeard = true;
      return [{ tape: true }, ...VOICE.duty.map(t => voice('duty', t)), { tape: false }, bit(s, 'tapeAfter'), bit(s, 'tapeVoice')];
    case 'projector':
      if (!f.lampIn) {
        if (has(s, 'lamp')) { f.lampIn = true; return [drop(s, 'lamp'), { repaint: true }, bit(s, f.power ? 'lampIn' : 'lampInDark')]; }
        return goal(s) === 'lamp' ? miss(s, [], 'projector') : [bit(s, 'projector')];
      }
      return [bit(s, f.power ? 'projectorLit' : 'lampInDark')];
    case 'slide': return [bit(s, f.lampIn && f.power ? 'slide' : 'slideBare')];
    case 'morseKey':
      if (f.morse) return [bit(s, f.drive ? 'cabinetEmpty' : 'opened')];
      if (!f.harbor) return goal(s) === 'morse' ? miss(s, [], 'keyClosed') : [bit(s, 'keyClosed')];
      return [{ ui: 'morse' }];
    case 'cabinet':
      if (!f.cabinetOpen) return [bit(s, 'cabinet')];
      if (!f.drive) return takeDrive(s);
      return [bit(s, 'cabinetEmpty')];
    // ---- guard room ----
    case 'handset':
      if (!f.hung) { f.hung = true; return [{ repaint: true }, bit(s, 'hangUp')]; }
      return [bit(s, 'handsetOn')];
    case 'phone':
      if (!f.hung) return goal(s) === 'hangup' || goal(s) === 'dial' ? miss(s, [], 'phoneBusy') : [bit(s, 'phoneBusy')];
      if (f.harbor) return [voice('harbor', VOICE.harborStandby[0])];
      return [{ ui: 'dial' }];
    case 'intercom':
      return f.harbor ? [voice('harbor', VOICE.harborStandby[0])] : [bit(s, 'intercom')];
  }
  return [bit(s, 'bit')];
}

function takeDrive(s) {
  s.f.drive = true; s.f.hatchOpen = true;
  return [take(s, 'drive'), { repaint: true }, bit(s, 'drive'), bit(s, 'takeHome'), { wait: 0.5 }, voice('relay', VOICE.relayEnd[0]),
    bit(s, 'ending1'), bit(s, 'ending2'), bit(s, 'hatchOpen'), { hatch: true }, { wait: 0.8 }, { exit: true }, bit(s, 'leaving'), { end: true }];
}

// Use a selected inventory item on a hotspot.
export function use(s, item, id) {
  if (!has(s, item)) return [];
  const right = (item === 'fuse' && (id === 'board' || id === 'radioSlot')) || (item === 'reel' && id === 'tape') || (item === 'lamp' && id === 'projector');
  if (right) return tap(s, id);
  if (item === 'fuse' && id === 'benchFuse') return [bit(s, 'benchFuseGone')];
  if (item === 'fuse' && id === 'main') return miss(s, [], 'mainNoFuse');
  return miss(s, [], 'wrongCombo');
}
export function lookItem(s, item) { return [bit(s, 'item_' + item)]; }

// Receiver dial. Returns events when the panel closes (locked or given up).
export function tune(s, freq) {
  s.f.freq = Math.max(200, Math.min(300, Math.round(freq)));
  if (s.f.tuned) return [];
  if (s.f.freq === FREQ) { s.f.tuned = true; return [{ tuned: true }, voice('relay', VOICE.relayTuned[0]), bit(s, 'tuned')]; }
  return [];
}
export function closeTuner(s) { return s.f.tuned ? [] : miss(s, [], 'tuneMiss'); }

export function dial(s, number) {
  if (!s.f.hung) return miss(s, [], 'phoneBusy');
  if (s.f.harbor) return [voice('harbor', VOICE.harborStandby[0])];
  if (number === EXT) { s.f.harbor = true; return [{ repaint: true }, ...VOICE.harbor.map(t => voice('harbor', t)), bit(s, 'harborAfter'), bit(s, 'harborHint')]; }
  return miss(s, [], 'wrongNumber');
}

export function key(s, letters) {
  if (!s.f.harbor) return miss(s, [], 'keyClosed');
  if (s.f.morse) return [];
  if (letters.toUpperCase() === MORSE_ANSWER) {
    s.f.morse = true; s.f.cabinetOpen = true;
    return [{ repaint: true }, voice('relay', VOICE.relayOpen[0]), bit(s, 'opened')];
  }
  return miss(s, [], 'morseMiss');
}
export function decodeMorse(codes) { return codes.map(c => Object.keys(MORSE).find(k => MORSE[k] === c) || '?').join(''); }
