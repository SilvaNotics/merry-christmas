# Optimization log

Each visual pass has to say what is wrong with the previous one. Counts and test results are evidence; they are not the goal. The goal is a Christmas scene that feels hand-built, desirable, and alive rather than merely complete.

## Pass 0 — editorial title shell (rejected)

**What shipped:** a full-viewport magazine-cover composition: oversized Chinese serif title, Italiana wordmark, French kicker, issue line, rules, chapter rail and copy layered over an unfinished stage.

**Verdict:** rejected by the user for too much copy and a recognisable AI aesthetic, before the models existed.

**Why it failed:** it advertised a winter experience instead of building one. The copy was louder than the craft. The visual vocabulary (deep green, ivory, hairlines, caps labels, centred dots, numbered sections) is a stock AI luxury palette. The first screen offered nothing to look at except type.

**Decision:** delete the shell. No headings, no standfirst, no captions. Put the complete object on stage. Install project skills (`frontend-design`, `design-md`) and enforce the Google `design.md` contract.

## Pass 1 — "The Twenty-Fifth Hour" baseline (v3 screenshots)

**What shipped:** complete orrery vessel, walnut table, paper moon, full snow town, 52k-needle fir, skaters, weather, minimal edge HUD, wish persistence, original music box, postcard export. Full E2E 8/8.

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

## Pass 2 — in progress

(Results will be recorded here with new screenshots and measurements.)
