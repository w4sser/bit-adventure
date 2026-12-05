# The Quiet · BIT adventure slice

A point-and-click slice set in the Protocol Rebirth universe: the Operator and BIT in the radio room of relay K-4.
Browser only: vanilla JS modules and one WebGL2 fragment shader. No engine, no libraries, no sprites or image files.
Every pixel is generated in code and lit per frame at 320x180, then shown at an integer scale.

**Play:** https://w4sser.github.io/bit-adventure/ (landscape phone first, 844x390).
Tap the floor to walk. Tap things to look. The fuse box (left wall) switches the room's power.

Debug: `?lit=1` / `?lit=0` force lit or dark, `?fps` shows the frame rate, `?quiet` skips BIT's intro lines,
`?x=..&y=..` places the Operator. Key `L` toggles the power on desktop.

## How it's built
- `src/scene.js` paints the room once into two 320x180 buffers: albedo with a surface type per pixel, and emissive masks.
- `src/chars.js` generates the Operator walk cycle and BIT into a small atlas. BIT's face follows the locked Rebirth spec
  (two vertical oval eyes, one filled U smile, `#75CFCC`); expression only through hover, glow and position.
- `src/shader.js` does everything that moves or glows: sky, sea and lighthouse through the embrasure, the window shaft,
  the lamp cone, wall lamps, CRT trace and flicker, dust, water, contact shadows, then an ordered-dither colour ramp.
- Palette and mood follow Protocol Rebirth AD06/v07 (deep navy, muted teal, violet granite, amber utility light, coral danger).

## Checks
`npm test` covers BIT's face geometry and colour, scene determinism and hotspot reachability.
