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
- **Postcard rechecked.** Regenerated after the artwork-window change: caption line, the Christmas title, date and number no longer collide.

**Measured change (high tier, 1440×900, SwiftShader)**

| Metric | Pass 1 | Pass 2 |
| --- | --- | --- |
| Draw calls / frame incl. shadow and post passes | 1636 | 1758 |
| Triangles / frame incl. passes | 605,525 | 651,097 |
| Geometries / textures | 357 / 45 | 385 / 46 |
| Tree bulbs | 154 | 154, with brighter bloom contribution |
| New audit counts | — | 37 lamp-garland bulbs, 5 wreaths, 1 snowman, 1 robin |

Full source: the Pass 2 measurement (summary retained here; the superseded snapshot is not kept in the repository). Final retained measurement: [`docs/perf.json`](./perf.json).

**Verdict:** a real improvement in the two areas that mattered most — the fir is alive with points of light, and the foreground now has warmth and a wink. Pass 1 would feel unfinished beside it. Pass 2 is still not the final word:

1. The palette is still safer and warmer than "绚烂" deserves. Sapphire, emerald and ruby glass needs stronger saturation and cooler moon rim must carve snow shadows.
2. The orrery cradle is static. A slow bezel movement (horizon graduations and crystal glint) would make the object feel mechanical and alive rather than a rigid stand.
3. Model additions raised draw calls to 1758. Static facade boxes, wreath parts and terrain props should be merged or instanced so detail costs less.
4. The skaters remain simple silhouettes and the frozen pond is calm; perhaps the ice can receive more visible etched trails and a small life detail.
5. A final polish pass should tighten the hero framing, check every view at both aspect ratios and retake the final screenshot set.

## Pass 3 — jewel light, mechanical life and English-only chrome (committed a2e3446)

**What changed**

- **Jewel glass and cooler rim light.** Glass shaders moved from flat colour to deeper emerald/ruby/sapphire response, with stronger rim saturation and a slightly cooler moon fill against the warm key. Bloom threshold was kept high so only light sources bloom.
- **Weight motion in the vessel.** The brass cradle now breathes through a shallow arc, the horizon bezel turns like an astrolabe, the crystal slowly rotates, and its glint pulses. The plaque and bezel remain geometry, not screen-space decoration.
- **Static geometry folded into buckets.** `mergeStaticMeshes` combined facade boxes/window parts and terrain props by material/attribute signature. This brought the high-tier frame from 1,758 to 755 draw calls and geometries to 271; skaters, weather and shader objects remain dynamic. Geometry still totalled about 651k triangle submissions because all shadow casters were re-rendered every frame.
- **English-only voice, lighter font payload.** All HUD, wish sheet, toasts, wish tag and postcard UI strings switched to English. The decorative Chinese display font and CJK webfont were removed; only Karla (UI) and Italiana (paper artwork, postcard, plaque) remain locally bundled by npm. The four French shop signs remain painted into the miniature architecture.
- **Wafer-thin HUD kept.** Only the unadorned `25`, three icon controls, `Wish`, four view dots and one hint remain. No headings or rules were added.

**Measured (high tier, 1440×900):** draw calls 1,758 → 755; triangles 651,099; geometries 385 → 271; textures 47. Screenshot set: local `docs/screenshots/scene.png`, `shot-tree.png`, `shot-pond.png`, `shot-town.png`, `scene-mobile.png`, `postcard.png`.

**Verdict — accepted for craft, rejected for experience.** This pass looks richer and reads clearly, but three user-facing problems remained: (1) opening the build still felt heavy on the visitor's browser, with shadow passes and point lights dominating; (2) apart from the edge controls, almost nothing inside the picture responded to a tap, so the carefully modelled crystal, key, dial, fir and pond were scenery rather than toys; (3) a new wish disappeared into the dark middle of the tree, so the user could not tell where it went. The existing `?quality=low` / adaptive DPR route helped too late and too mildly. The next pass had to fix those without thinning the art.

## Pass 4 — fewer pixels of cost, more moments of contact

**Status:** implemented and verified. Local artifacts `scene.png`, `shot-tree.png`, `shot-pond.png`, `shot-town.png`, `scene-mobile.png`, `postcard.png`, `hotspot-hover.png`, `wish-focused.png`; superseded captures removed.

**Performance changes**

1. **Render shadow maps once.** All shadow-casting structure (architecture, terrain, fir, plinth) is static. `shadowMap.autoUpdate` is off with one initial update; only two lights cast (warm key directional and warm spot). High-tier MSAA dropped from 4× to 2×. This removes the repeating shadow pass that made Pass 3's triangle figure high.
2. **Replace four small point lights with light that costs a sprite.** Three lamp-post point lights and the crown-star point light were removed. Warmth is carried by enlarged additive lamp pools, a soft fir pool, the existing emissive cores/halos, and modestly raised hemisphere/key/spot intensity. High-tier audit now shows 6 lights and 0 lamp point lights; bloom remains on.
3. **Cap the framebuffer by viewport budget, not just DPR.** `fitQualityToViewport` budgets high 1.9 MP (DPR cap 1.5, floor 0.7), medium 1.15 MP, low 0.8 MP. 1440×900 at DPR 1 is unchanged; Retina/large displays no longer render redundant pixels.
4. **Adapt sooner and in stages.** After 2.5 s warm-up, a real-time two-second FPS window below 29 lowers DPR by 0.8× (floor 0.66) through the actual resize path, then disables bloom if still slow. Verified on software WebGL: high tier stayed high, dpr reached 0.66 and bloom switched true → false; draw calls 515 → 502. This is a safety net, not a substitute for the static reductions above.

**Interaction changes**

1. **Six direct 3D hotspots.** Invisible ray targets are attached to the glass, crystal finial, winding key, clock dial, wishing fir and frozen pond. Interior hits take priority over the enclosing dome. Crystal gives a starlight surge and fir flare; winding key spins and toggles the carol; dial whirls the hands and plays a new Web Audio bell flourish; fir flares its bulb field; pond sends skaters into a timed faster glide. Each has immediate visual and toast feedback.
2. **Hover labels, no extra chrome.** On mouse hover a one-line 11 px Karla tag appears next to the pointer, naming the part and its action (for example `Crystal · call down starlight`). Touch skips hover and goes straight to tap.
3. **Wishes now land in sight.** The anchor generator collects forward-pointing branches and sorts by visibility; featured upper-front branches are reserved for visitor wishes. All tags are larger (0.42×0.21) and hang slightly forward of the needles on a slanted ribbon so they are no longer buried; visitor tags use the strongest forward clearance. A just-submitted wish faces the viewer, pops with a gentle scale pulse, carries a warm halo drawn behind its opaque paper, and the camera eases in to center it (controls target copied from the tag world position; see QA for the final camera offset). The toast says `Your wish is on the front bough.` Restored wishes keep the prominent placement without replaying the halo.
4. **Bilingual residue removed from the interface.** The interaction hint, hover copy, toasts and wish focus feedback are all English. Only the four hand-painted shop signs are French, as in-world modelling.

**Measured change (high tier, 1440×900, `docs/perf.json`)**

| Metric | Pass 2 | Pass 3 | Pass 4 | Pass 4 vs Pass 3 |
| --- | --- | --- | --- | --- |
| Draw calls per frame incl. shadow/post | 1,758 | 755 | **515** | −240 (−31.8%) |
| Triangle submissions per frame | 651,097 | 651,099 | **288,557** | −362,542 (−55.7%) |
| Geometries / textures | 385 / 46 | 271 / 47 | 277 / 47 | +6 geometries, 0 textures |
| Real point lights on lamp posts/star | 4 | 4 | **0** | all replaced by additive light |
| Interactive hotspots beyond HUD | glass only | glass only | **6 parts** (glass, crystal, key, dial, fir, pond) | +5 |
| Wishes with guaranteed front placement | no | no | **yes, featured front anchor** | visibility redesign |
| E2E | 8/8 | 8/8 | **8/8 in 2.7 min** | upgraded interaction coverage |

**Rejected alternatives**

- *Lowering the scene to low tier by default:* rejected because it removes the fir's needle density, snow, bloom and gold rim that define the object.
- *Adding a single stronger interior point light:* tried in this pass (at the fir's front and inside the tree); it created a white specular blob on glass ornaments and snow clumps, so it was removed. Directional lift plus additive pools gave the warmth without the hotspot.
- *Making tags larger but leaving them flush with the bark:* rejected after captures showed lower front whorls crossing the paper and the halo washing out the ink. Forward ribbon clearance plus halo-behind-paper was kept instead.
- *Moving all tags twice as far with a thick rope:* rejected; the 3.2 mm gold thread stays delicate at overview distance.

**Verdict:** the big touch improvements are now visible where the user pointed (crystal, key, dial) and the wish finally stays where the eye can find it. The remaining limits are honest ones: software WebGL remains slow to warm up in CI, and the tag's serif ink at overview distance is small by design; focus mode is where it becomes comfortably readable. No further pass is claimed without a fresh look at the captures.
