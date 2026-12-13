// Anonymous play telemetry, release builds only (__TELEMETRY__ is set by the build).
// No cookies, no storage, no IP, no fingerprint: a random id that lives for one page load, plus coarse facts
// (touch or not, installed to the home screen or not, how far the player got and how long it took).
/* global __TELEMETRY__ */
const URL_ = typeof __TELEMETRY__ !== 'undefined' ? __TELEMETRY__ : null;
const sid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const dev = (matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse') + (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone ? '-app' : '');
let lastGoal = null, ended = false;

function send(ev, goal = '', ms = 0, n = 0) {
  if (!URL_) return;
  const body = JSON.stringify({ sid, ev, goal, dev, ms: Math.max(0, Math.round(ms)), n });
  try { if (!navigator.sendBeacon(URL_, body)) fetch(URL_, { method: 'POST', body, keepalive: true }); } catch { /* best effort */ }
}

export const track = {
  boot: () => send('boot'),
  start: (fresh, goal, ms) => { lastGoal = goal; send(fresh ? 'start' : 'continue', goal, ms); },
  // Called every frame with the current goal; sends only when it changes (a puzzle step was solved).
  goal: (goal, ms) => { if (lastGoal === null) lastGoal = goal; else if (goal !== lastGoal) { lastGoal = goal; send('step', goal, ms); } },
  hint: (goal, ms) => send('hint', goal, ms),
  end: ms => { if (!ended) { ended = true; send('end', 'end', ms); } },
  leave: ms => send('leave', lastGoal || '', ms),
  signup: ms => send('signup', 'end', ms),
  discord: ms => send('discord', 'end', ms),
};
