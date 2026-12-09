# Greybox: peel the background

Open `/?map=greybox_peel`. Walk to the grey sticker on the wall, interact, choose 揭开, then hold Space.

- QUESTION: does lifting a piece of the picture make a first-time player want to look for more?
- CORE VERB: peel (hold the interact key; letting go lets the patch fall back).
- KEEP IF: players who were told nothing find the sticker, peel it, walk in, and then try other walls.
- KILL IF: players treat it as one more "press Space on a thing" and do not look for a second one.

How it works:

- A `peels` object layer on the map holds rectangles. Each one blocks walking and is covered by a copy of the
  background until lifted, so actors standing inside it are hidden.
- `@peel <id>` in ink runs the hold-to-peel interaction. Lifted patches are stored in the save.
- Maps in `content/greybox/` are loaded like normal maps but have no painted art and are not part of the art
  approval gate.

Not built yet: real art for the layer underneath, a sound, more than one patch, any puzzle that needs peeling.
