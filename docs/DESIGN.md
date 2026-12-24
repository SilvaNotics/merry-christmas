# The Twenty-Fifth Hour — design notes (v2)

> Revised 24 December 2026. The v1 magazine-cover title screen was rejected: too much copy, too much editorial posture, a recognisably AI-flavoured aesthetic, and it pushed the 3D work out of the frame.
> The binding visual contract is the root [`DESIGN.md`](../DESIGN.md), written in the Google Stitch `DESIGN.md` format and validated with `@google/design.md`.

## 1. Direction

**A brass winter orrery under glass, left on a walnut cabinet at midnight.**

- The full-screen 3D scene is the only protagonist. There is no title, subtitle, standfirst, chapter rail, masthead, or page frame.
- The page keeps only edge controls: the unadorned `25` mark, music / snow / postcard icons, a `Wish` button, four view dots, and one hint that disappears after the first interaction. Every visible interface string is English.
- The vessel is more than a snow globe on a table. It is a nineteenth-century astronomical instrument recast as a winter keepsake: a turned walnut plinth, brass meridian and horizon rings, engraved scales, a readable clock dial, a winding key, and a faceted crystal finial.
- Inside sits a complete winter town: sculpted snow, a Gothic chapel, four shop houses, 1500 snowflakes, three street lamps, a frozen pond with two skaters, a wishing fir, gifts, and paper wish tags.
- Model depth comes before interface and copy. No amount of copy can compensate for insufficient model density.

## 2. References — method, never imitation

- Diptyque, *Une Nuit de Cire et d’Or*: paper carving, layered light, and a handmade narrative. https://exhibition-magazine.com/projects/diptyque-noel-2025
- Kensington Palace Christmas, Owl’n’Wolf: light held inside layered negative space, and the confidence to leave large areas dark. https://www.owlnwolf.com/projects/kensington-palace-christmas
- Dior *Carousel of Dreams*, Studio McGuire: a miniature shop window as theatre; richness comes from craft. https://www.studiomcguire.com/diorsaks
- Dior Montaigne Christmas, Dune(s) Corp.: layered points of light within a tiny volume. https://dunescorporation.fr/midnight-dior
- Rimowa Railway for Holiday ’25, Playlab: the stage presence of a toy installation and a constellation of hanging lights. https://frameweb.com/project/rimowa-railway-for-holiday-25
- Codrops, *Creating the Effect of Transparent Glass and Plastic in Three.js*: glass reads through reflection highlights and edges. https://tympanus.net/codrops/2021/10/27/creating-the-effect-of-transparent-glass-and-plastic-in-three-js/
- Codrops, *Exploring Procedural Geometry with Three.js and WebGPU*: environment as lighting; restrained bloom and warm/cool separation. https://tympanus.net/codrops/2026/08/11/exploring-procedural-geometry-with-three-js-and-webgpu/
- Ahmad Shadeed, *The web is losing its personality*: lead with content; do not reach for the same furniture as every other page. https://ishadeed.com/article/web-personality/
- Google Labs, the `design.md` specification and official examples: https://github.com/google-labs-code/design.md
- Anthropic `frontend-design` skill (installed at `.dsh/skills/frontend-design`): explicitly warns against the warm-beige, high-contrast-serif, hairline, all-caps-label default.
- `design-md` skill (installed at `.dsh/skills/design-md`): write a readable, lintable DESIGN.md first, then implement and verify with screenshots.

## 3. Why v1 was rejected

The problem was not simply “too many words”:

1. A large Chinese Song-style title, Italiana, French microcopy, gilt hairlines, and a deep green ground are a recognisable luxury-editorial AI kit.
2. The left column occupied the best part of the viewport. A visitor read a marketing page before seeing the model.
3. It struck the pose of a website template while never treating the snow globe as an interesting object.
4. It matched the `frontend-design` list of AI tells almost item by item: wide-tracked caps, numbered chapters, centred-dot separators, unrounded rules, dark ground plus one bright accent, and decorative microcopy.

The v2 correction:

- Remove every heading and paragraph from the viewport. Type only earns its place on 3D plaques, the dial, paper tags, and the exported postcard.
- Neutralise the HUD: small Karla labels that name actions and do not perform “atmosphere”.
- Put the visual memory in **modelled form**: meridian ring, horizon scale, clock dial, winding key, crystal finial, and a fully populated town.
- Thin out gilt rules. The stage is a deep pine-green ground, a paper moon, and a few distant lights — no drawn frame or decorative header rule.
- Keep every interface string to one short English verb or sentence. Long-form narrative belongs in the README and design notes, never in the picture.

## 4. Composition

- Default camera: `[0.72, 2.82, 12.25]` → target `[0, 2.32, 0]`, 30° FOV. At 1440×900 the object occupies roughly 75% of the viewport height, leaving breathing room for the edge controls.
- Four camera poses, reached from the edge dots: overview / wishing fir / frozen lake / shop row.
- Portrait (≤720px): the camera pulls back using `0.72 / aspect` so the vessel fits the width without cropping. The wish control and view dots remain; the hint hides.
- Vessel dimensions: glass radius 2.86, straight wall to y=1.68, dome to y=4.54; walnut plinth from y=-0.07 to 1.02 with radius 3.16; tabletop at y=-0.08.
- Interior layout (floor at y≈1.09):
  - wishes fir at (-0.42, -0.15), about 2.55 units tall;
  - chapel at (-1.72, -0.78), tower tip at about y=3.4;
  - shop houses A/B/C behind and to the right, facing forward; D at front-left;
  - frozen pond near (0.95, 0.88), half-axes 0.92×0.58, slightly rotated;
  - cobbled path curling from the front edge around the fir toward the shop fronts; three street lamps.
- Stage: painted pine-green backdrop with arch light, a few distant sparks and paper grain; a 3.05-wide paper moon at upper right; walnut table with brass lip; an additive pool of light; out-of-focus lamps in the dark room.

## 5. Model priorities and quality bar

| Priority | Module | Minimum bar |
| --- | --- | --- |
| P0 | Wishing fir | Fractal boughs plus instanced needles (high ≥50k / medium ≥34k / low ≥20k, colour variation, frosted tips); ≥30 glass baubles in five material families; ≥100 lights; velvet ribbon, brass bead garland, crown star; decoration all the way round; an irregular silhouette |
| P0 | Chapel and shop houses | Chapel with pointed tracery, rose window, tower spire, buttresses, snowy ridge. Each of four houses with gable, half-timbering, mullions, door, shop sign, chimney, snow on its roof. Window light varies in warmth rather than being one flat yellow |
| P0 | Brass vessel | Turned walnut profile, brass bands, 84 beads, a legible dial with real hands, separate meridian and graduations, horizon scale, winding key, Fresnel glass shell |
| P1 | Terrain and pond | Sculpted noise snow (not a flat disc), snow normal map, glints; oval ice pond with etched skate marks and crack lines; modelled skaters with animation |
| P1 | Atmosphere | 3D snow inside the glass with six-armed flakes, chimney smoke, breathing light, paper moon, stage; no external textures, models, or HDRI downloads |
| P2 | Interaction | Constrained orbit, eased camera poses, ray-picked 3D hotspots (glass, crystal, winding key, clock dial, fir, pond) with English hover labels and immediate physical responses; wish tags hung on camera-facing boughs with halo/focus; a music-box arrangement of the traditional carol *We Wish You a Merry Christmas*; postcard export |
| P2 | HUD | Minimal edge controls legible over the scene; no overflow on mobile; accessible names and visible focus |

Budget: high DPR ≤1.5 with a 1.9 MP viewport pixel budget, 2× MSAA and a 2048 shadow map rendered once (static light rig); medium 1.15 MP and 1.4 DPR; low 0.8 MP with bloom disabled. High tier renders 52k needles, around 288k triangle submissions with all passes, and 514 draw calls at 1440×900. If frame rate stays below 29 after warm-up the renderer lowers DPR in steps first and disables bloom only after resolution reduction is exhausted; it never changes composition. `?quality=low` is the explicit demo/test entry point.

## 6. Acceptance

- No `h1`, header bar, standfirst, or decorative copy on screen; primary HUD text stays under 40 characters.
- No overflow at 1440×900 or 390×844; the model fits the viewport.
- Model audit: needles ≥ 50000 (high), ornaments ≥ 30, houses = 4, chapel = 1, lights ≥ 100.
- Zero console errors; interaction tests cover camera poses, snow shake, wish persistence, music toggle, and postcard download.
- Final screenshots are generated locally in the git-ignored `docs/screenshots/`; measured QA results are recorded in `docs/QA.md` and only text artifacts are committed.

## 7. Non-goals

No editorial chapter narrative, no streamed music files, no remote fonts/images, no accounts or backend. No React, R3F, or generic UI component library.
