# Bugs to return to

Known bugs not yet fixed. Add new entries at the bottom. Remove entries once fixed (git history has the detail).

## Channelled skills redraw their area outline on every pulse (2026-10-25)

A channelled area skill such as Blaze Stream draws its area outline again on each sub-cast (each pulse of the channel), so
the outline flickers or stacks while the channel runs. It should be drawn once when the channel starts and held until it
ends.

## No place to see the Shrine blessing you hold (2026-10-25)

A Shrine's blessing lasts until the next stop, but once the Shrine screen closes the game shows it nowhere: not in camp,
on the map cards or on the map. There should be a place to see which blessing is held and what it does.

## Figures stop drawing late in a long phone session (2026-11-08)

On Android Chrome, deep into a long session (map 30), the character and many monsters stopped drawing while the floor,
walls and lights still drew; only a reload brought them back. Likely cause: every figure frame and wall atlas was a texture
kept for the life of the tab (about 3 MB more per map, 1,000 textures by map 12). Since 2026-11-08 they are freed with each
map (`mapTextures` in `src/render/styles/grim/index.ts`). Remove this entry once a long phone session runs clean; if it
comes back, look at a WebGL context loss next.
