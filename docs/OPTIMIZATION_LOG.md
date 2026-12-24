# Optimization log

Each visual pass has to say what is wrong with the previous one. Counts and test results are evidence; they are not the goal. The goal is a Christmas scene that feels hand-built, desirable, and alive rather than merely complete.

## Pass 0 — editorial title shell (rejected)

**What shipped:** a full-viewport magazine-cover composition: oversized Chinese serif title, Italiana wordmark, French kicker, issue line, rules, chapter rail and copy layered over an unfinished stage.

**Verdict:** rejected by the user for too much copy and a recognisable AI aesthetic, before the models existed.

**Why it failed:** it advertised a winter experience instead of building one. The copy was louder than the craft. The visual vocabulary (deep green, ivory, hairlines, caps labels, centred dots, numbered sections) is a stock AI luxury palette. The first screen offered nothing to look at except type.

**Decision:** delete the shell. No headings, no standfirst, no captions. Put the complete object on stage. Install project skills (`frontend-design`, `design-md`) and enforce the Google `design.md` contract.

## Pass 1 — "The Twenty-Fifth Hour" baseline (v3 screenshots)

**What shipped:** complete orrery vessel, walnut table, paper moon, full snow town, 52k-needle fir, skaters, weather, minimal edge HUD, wish persistence, music-box carol, postcard export. Full E2E 8/8.

**What works:** the object reads as a crafted instrument rather than a generic snow globe; the four shop fronts are individually modelled; warm/cool window light and engraved brass are clear at overview scale; the HUD no longer competes.

**Verdict on close inspection: not yet "extreme".**

1. **Bokeh reads as flat cut-out heptagons.** The seven-sided discs are visible as polygons of uniform opacity, so they look like stickers or dust on the lens rather than out-of-focus room lights. This is the most obviously synthetic artefact in the overview.
2. **The tree's lights disappear.** 154 bulbs exist, but at overview distance they almost vanish into the needles. The fir reads as green and snow-white; the promised multicoloured sparkle is under-delivered. The tree needs to feel "lit", not only "lit from outside".
3. **Snow on the boughs looks like marshmallow chips.** Instanced icosahedra at detail 1 show hard polygon facets. The snow should sit as soft, slightly irregular powder pillows, not faceted pebbles.
4. **The foreground town has no festive connector.** Three lamps and four houses stand separately. There is no lit string between the lamps, no wreath on any shop door, and little warm light actually falling on the snow in front of the shop windows. The centre-bottom of the composition is politely lit but emotionally quiet.
5. **The piazza lacks a human-scaled landmark.** Two skaters, lamps and walls are present, but nothing anchors the front-right snow. A single hand-built snowman with a scarf, twig arms and a small brass-buckled detail would give the composition a focal point and a smile without adding another line of copy.
6. **Postcard layout is unverified after the latest edit.** The stored export from the earlier pass had the small caption line crossing the big 圣诞快乐 title; the layout must be regenerated and inspected.
7. **Stage and colour are too safe.** The warm highlights are pleasing but the surrounding dark green falls almost to black; the moon's halo and the wood/table receive little atmospheric gradient. A small, carefully controlled haze and stronger rim reflections can add depth without washing out contrast.
8. **Frontend performance headroom is untested.** 1636 draw calls and 605k triangles per frame including shadow/bloom passes is heavier than the design's original 350k target. Draw-call reduction should be measured and improved after visual fixes.

**Pass 2 targets (in order):** fix the tree and snow material first; then light strings, wreaths, warm snow spill and the snowman; then bokeh and stage haze; then regenerate the postcard and re-measure. Reject Pass 1 if the result does not read as noticeably richer at both overview and close-up.

## Pass 2 — light, powder and a living piazza

**Status:** implemented and captured as `docs/screenshots/scene.png`, `shot-tree.png`, `shot-pond.png`, `shot-town.png`, `scene-mobile.png` and `postcard.png`.

**Changes**

- **Fir lights made legible.** Bulb radius moved outside the needle tips, strands opened by ~12 px at overview scale, twinkle range widened, core colour raised into the bloom threshold, and a sixth ruby-family bulb added alongside warm white, amber and ice blue. The tree now reads as lit from within rather than only lit from outside.
- **Snow clumps rebuilt.** Replaced faceted detail-1 icosahedra with smooth, 12×8 sphere-derived powder pillows whose vertices are gently swelled; clumps are a little larger and softer in value. The fir no longer carries white polygon chips.
- **Bokeh rebuilt.** The seven-sided hard aperture texture was replaced with an off-centre feathered lens disc. Sprites lost roughly half their opacity and gained size, so the distant lights read as real defocus rather than paper cut-outs. Two faint warm dust hazes sit far behind the glass; backdrop fluting and arch lines were raised from almost-invisible to subtle.
- **Fairy-light catenaries between all three lamps.** Two sagging iron wires connect the lamp arm tips, with 37 additive bulbs in warm/amber/ice/ruby. The wire is a real `TubeGeometry` following a catenary, not a straight line. The longer span clears the skaters' top hat.
- **Five evergreen wreaths.** Chapel and four shop doors each get a reused, merged wreath kit: irregular fir sprigs around an evergreen torus, nine red berries, a two-loop velvet bow with tails. Shared geometry keeps the added cost low. Visible in close-ups and still legible as dark green/red accents in the overview.
- **Window spill and a new landmark.** Each shop projects a soft additive pool of window light onto the flat snow apron. The front-right snow now holds a hand-detailed snowman (three turned snowballs, coal eyes and smile, carrot nose, buttons, twisted twig arms, two plaid scarf tails, crooked top hat with holly and berries) and a rust-breasted robin on its right twig.
- **Postcard rechecked.** Regenerated after the artwork-window change: caption line, 圣诞快乐, date and number no longer collide.

**Measured change (high tier, 1440×900, SwiftShader)**

| Metric | Pass 1 | Pass 2 |
| --- | --- | --- |
| Draw calls / frame incl. shadow and post passes | 1636 | 1758 |
| Triangles / frame incl. passes | 605,525 | 651,097 |
| Geometries / textures | 357 / 45 | 385 / 46 |
| Tree bulbs | 154 | 154, with brighter bloom contribution |
| New audit counts | — | 37 lamp-garland bulbs, 5 wreaths, 1 snowman, 1 robin |

Full source: `docs/perf-v4.json`.

**Verdict:** a real improvement in the two areas that mattered most — the fir is alive with points of light, and the foreground now has warmth and a wink. Pass 1 would feel unfinished beside it. Pass 2 is still not the final word:

1. The palette is still safer and warmer than "绚烂" deserves. Sapphire, emerald and ruby glass needs stronger saturation and cooler moon rim must carve snow shadows.
2. The orrery cradle is static. A slow bezel movement (horizon graduations and crystal glint) would make the object feel mechanical and alive rather than a rigid stand.
3. Model additions raised draw calls to 1758. Static facade boxes, wreath parts and terrain props should be merged or instanced so detail costs less.
4. The skaters remain simple silhouettes and the frozen pond is calm; perhaps the ice can receive more visible etched trails and a small life detail.
5. A final polish pass should tighten the hero framing, check every view at both aspect ratios and retake the final screenshot set.

## Pass 3 — in progress

(Targets: jewel-toned glass and cool rim light; slow mechanical bezel/crystal motion; draw-call reduction; final composition and QA.)
