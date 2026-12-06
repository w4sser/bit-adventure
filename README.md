# The Quiet · BIT adventure slice

A point-and-click vertical slice set in the Protocol Rebirth universe: the Operator and BIT get relay K-4 talking again.
Three rooms (entry, radio room, guard room), five chained puzzles, voices on tape, intercom and rack, one Encrypted Drive.
Browser only: vanilla JS modules and one WebGL2 fragment shader. No engine, no libraries, no sprites or image files.
Every pixel is generated in code and lit per frame at 320x180, then shown at an integer scale.

**Play:** https://w4sser.github.io/bit-adventure/ (landscape phone first, 844x390).
Tap the floor to walk, tap things to look or use them, tap the doorways to change room.
Tap an inventory item, then tap where it goes; tap it twice to look at it. Tap BIT (or ≡ → hint) for a hint;
BIT also offers one after two misses on the same step. Progress autosaves to localStorage; ≡ → Restart starts over.

Puzzle chain: fuse (entry) → main breaker + receiver to 247 (radio) → tape reel → rotary phone, ext 24 (guard room)
→ projector lamp + Morse key (radio). Every clue is in the rooms.

A service hatch leads out to the shore when the Encrypted Drive is taken. The hydrophone chart in the radio room is only a look, not a puzzle.

Debug: `?fresh` ignores the save, `?lit=1` / `?lit=0` start in the radio room powered or dark, `?room=ante|radio|guard`,
`?fps` shows the frame rate, `?quiet` skips intro lines, `?x=..&y=..` places the Operator. Key `h` asks for a hint.

## How it's built
- `src/scene.js` (radio room, shared shell and paint kit) and `src/rooms.js` (entry, guard room, hotspots, walk areas,
  room lights) paint each room from the puzzle state into two 320x180 buffers: albedo with a surface type per pixel,
  and emissive masks. Rooms repaint only when the state changes.
- `src/game.js` is the pure puzzle logic (state, goals, hints, events); `src/lines.js` holds every line and voice.
- `src/ui.js` has the receiver tuner, rotary dial and Morse key panels; `src/art2d.js` draws portraits and item icons.
- `src/chars.js` generates the Operator walk cycle and BIT into a small atlas. BIT's face follows the locked Rebirth spec
  (two vertical oval eyes, one filled U smile, `#75CFCC`); expression only through hover, glow and position.
- `src/shader.js` does everything that moves or glows: sky, sea and lighthouse through the embrasure, the window shaft,
  the lamp cone, wall lamps, CRT trace and flicker, dust, water, contact shadows, then an ordered-dither colour ramp.
- Palette and mood follow Protocol Rebirth AD06/v07 (deep navy, muted teal, violet granite, amber utility light, coral danger).

## Checks
`npm test` covers BIT's face geometry and colour, every room's determinism and state changes, a headless solve of the
whole puzzle chain, hint timing, wrong-combo answers, and that every hotspot answers and is walkable.
