# The Twenty-Fifth Hour

**Live:** [https://silvanotics.github.io/merry-christmas/](https://silvanotics.github.io/merry-christmas/)

A hand-built Christmas diorama made with Three.js: a brass winter orrery under a glass bell, left on a walnut table at midnight. Inside the glass, a complete miniature town glows — a 52,000-needle wishing fir, four shop houses, a Gothic chapel, skaters on a frozen pond, three street lamps, drifting snow, chimney smoke, and tiny wish tags hung by visitors.

Everything in the scene is modelled and textured in code. No GLB, HDRI, downloaded texture, or stock illustration is loaded at runtime.

Visual captures are generated locally under `docs/screenshots/` for QA and are git-ignored. The repository tracks text and source only; fonts come from the package registry and every model, texture and sound is produced in code.

## Run it

```bash
pnpm install
pnpm dev        # http://127.0.0.1:5173
pnpm build
pnpm preview    # http://127.0.0.1:4173
```

Append `?quality=low` (or `?quality=medium`) to force a lighter tier. The default tier is chosen from the device; medium is also used for mobile or `prefers-reduced-motion` visitors. A viewport pixel budget scales the render resolution on large or Retina screens, and a two-second frame monitor lowers pixel ratio first and switches bloom off last, without changing the composition.

GitHub Pages deploys automatically on every push to `main` through [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml): pnpm 11 installs from the lockfile, Vite builds with relative asset paths (`base: './'`), and the `dist` folder is published as the Pages artifact.

## What you can do

- **Orbit** — drag to walk around the glass, scroll to zoom; the globe never passes through the tabletop.
- **Four views** — the edge dots ease between overview, the wishing fir, the frozen lake, and the shop row. Every view is a real camera move through the diorama.
- **Direct hotspots** — hover any clickable part for a small English label. Tap the **glass** to shake the snow; the **crystal finial** to call down starlight (glint flare, spinning crystal, fir-light surge and snow swirl); the **winding key** to spin it and start or stop the carol; the **clock dial** to whirl its hands and chime; the **wishing fir** to flare its bulbs and rouse the snow; the **frozen pond** to send the skaters into a faster spin; or **your hung wish tag** to read it and take it down.
- **Shake the snow** — tap the glass or the snow icon. A pulse runs through the falling flakes and the light on the snow.
- **Hang a wish** — open `Wish`, write up to 48 characters, and add an optional name. Both fields always open blank and fully editable; nothing from earlier wishes is prefilled or autofilled. The paper tag is drawn into a canvas texture, tied to a front-facing bough, and saved on this device. On submit the camera eases to the new tag while a warm halo pops around it; the toast tells you it is on the front bough. If storage is unavailable the tag still hangs and the toast says it was not saved. The eight most recent wishes are kept; hanging a ninth takes down the oldest.
- **Read and take down** — click any of your hung tags in the scene (hover says `Wish from … · click to read`), or open `Wish` and choose `Your tags (N)`. The paper ledger lists every saved wish in full with its signer. `Take down` unties that tag from the fir, frees its texture and geometry, and removes it from storage; the ledger shows an empty state when none remain. Simple starter tags stay as scenery.
- **Music** — the music icon starts a music-box setting of the traditional English carol **“We Wish You a Merry Christmas”** in G major (3/4, 16 bars, 92 bpm), synthesised with the Web Audio API. The melody and public-domain ABC source are noted in `src/ui/MusicBox.ts`. No audio file is downloaded.
- **Postcard** — the postcard icon exports a 1600×1000 paper-bordered print of the current view, signed "Merry Christmas" with the wish "May the winter night keep a light, and the way home keep its snow."
- **Keyboard** — Escape closes the wish dialog; standard focus rings are kept on every control.

## Model inventory

| Part | What is actually modelled |
| --- | --- |
| Vessel | Turned walnut plinth with stepped profile, three brass torus bands, 84 brass beads, front clock with readable Arabic markers and real hour/minute/second hands, winding key, plinth plaque, graduated horizon ring, separate meridian arch with hour ticks, Fresnel glass shader, faceted crystal finial; invisible ray targets for crystal, key, dial and glass |
| Wishing fir | Recursive branch skeleton, seven roots, instanced needle blades (52k high / 36k medium / 21k low), frosted tip colour, 138 soft snow pillows, split velvet ribbon spiral, brass bead garland, 154 shader bulbs in three strands (warm white, amber, ice blue, ruby), 39 jewel-toned glass and metal ornaments, pressed-glass stars, beaded garlands, crown star with halo, six wrapped gifts |
| Chapel | Pointed-arch door and windows, two lancets, rose window, buttresses, tower with louvres and slate spire, snow caps, gold cross, warm door glow |
| Four shop houses | Individually proportioned panelled facades: half-timber gables, window casements, shutters, flower boxes with winter greenery and berries, pointed doors with evergreen wreaths and berries, painted signs (CONFISERIE / HORLOGERIE / LIBRAIRIE / CHOCOLAT), striped awnings, brick chimneys, snow roofs, icicles, window halos and warm light spilled onto the snow |
| Vessel motion | The meridian cradle sways through a shallow arc, the engraved horizon bezel turns like an astrolabe, the faceted crystal turns and pulses a star glint, and the clock hands keep real time |
| Terrain | Polar height-field snow with noise banks, procedural snow normal map, 520 frozen glints, oval ice pond with crack and skate-trail textures, snow-banked rim, cobblestone path with raised edging, three Victorian lamps with scroll arms, warm pools and 37 fairy-light bulbs across two sagging catenary strings |
| Life | Two stylised skaters tracing elliptical paths with body lean and arm swing; a hand-detailed snowman with plaid scarf, holly top hat, twig arms and a robin; smoke points above chimneys; 1500 software-simulated six-armed snowflakes that loop inside the dome |
| Stage | Procedural `RoomEnvironment` reflections, painted pine-green backdrop with fluted wall light, paper-grain moon, soft out-of-focus lens discs, walnut table with brass lip, warm key / cold moon rim / shadow-casting spot |

Run `window.__EXPERIENCE__.audit()` in the browser console to read live counts for needles, ornaments, houses, windows, lights, snowflakes, merged geometry buckets, draw calls, and quality tier.

## Interaction and rendering architecture

- `src/main.ts` boots the DOM, experience, UI, and audio.
- `src/experience/Experience.ts` owns the renderer, HDR composer, orbit controls, camera tweening, raycast hotspots and hover dispatch, focus-on-new-wish framing, resize handling, adaptive DPR/bloom fallback, and the public `__EXPERIENCE__` handle.
- `src/experience/World.ts` composes the procedural sets: `Stage`, `SnowGlobe`, `Terrain`, `Architecture`, `WishTree`, `Skaters`, `Weather`.
- `src/experience/post.ts` is a floating-point `EffectComposer` with optional UnrealBloom, output pass, and a filmic split-tone / vignette / grain grade.
- `src/experience/materials/factory.ts` and `utils/textures.ts` build the whole material library from 2D canvases and shader code.
- `src/ui/MusicBox.ts` is a small Web Audio sequencer and convolution-style synthetic room; `src/ui/Postcard.ts` composites the live frame into a downloadable print; `utils/storage.ts` guards localStorage access.
- Fonts are bundled locally: Karla for all HUD labels, Italiana for the wish-sheet heading, wish tags and printed postcard title. All visible interface copy is English; the four painted shop signs are kept in French as miniature in-world signage.
- Static architecture and terrain props are folded by `mergeStaticMeshes` into material buckets. Shadow maps are rendered once because the lit geometry is static; three lamp point lights and the crown point light were replaced by an emissive sprite, additive light pools and directional fill. At 1440×900 high-tier QA capture, draw calls per frame fell from 1,758 (Pass 2) to 515 and triangle submissions from 651,097 to 288,557, both including shadow and post passes. A 1.9 MP high-tier pixel budget caps Retina/large canvases, and high-tier MSAA is 2×.

## Quality, tests, and accessibility

```bash
pnpm typecheck
pnpm build
pnpm test:e2e
pnpm design:lint
pnpm verify
```

Playwright runs Chromium against the built preview. WebGL uses SwiftShader in headless CI, so the full suite is intentionally given long timeouts. The suite covers the minimal HUD, mobile layout, WebGL output with zero console errors, camera transitions, glass shake, projected 3D hotspot clicks and hover labels, the carol toggle, wish persistence/restore and storage fallback, focus on the newly hung wish, and postcard export.

`DESIGN.md` at the repository root is the machine-readable design contract (validated by `@google/design.md`). [`docs/DESIGN.md`](./docs/DESIGN.md) records the direction, references, rejected v1, and quality bar. [`docs/QA.md`](./docs/QA.md) records measured acceptance evidence. [`docs/OPTIMIZATION_LOG.md`](./docs/OPTIMIZATION_LOG.md) keeps the critique-and-revision history; each visual pass must name what it rejects in the previous one.

## Project skills

This project carries two local skill files used during the build:

- `.dsh/skills/frontend-design` — Anthropic's frontend design guidance, kept with its licence.
- `.dsh/skills/design-md` — the design-contract workflow, with its source noted in `SOURCE.md`.

## Reference shelf

Method references (all original work; nothing copied into the scene):

- [Diptyque — Une Nuit de Cire et d’Or](https://exhibition-magazine.com/projects/diptyque-noel-2025) — paper layers and small warm lights.
- [Kensington Palace Christmas — Owl’n’Wolf](https://www.owlnwolf.com/projects/kensington-palace-christmas) — deep negative space.
- [Dior Saks — Carousel of Dreams, Studio McGuire](https://www.studiomcguire.com/diorsaks) — miniature spectacle and craft density.
- [Dior Montaigne — Dune(s) Corp.](https://dunescorporation.fr/midnight-dior) — tiered points of light.
- [Rimowa Railway — Playlab](https://frameweb.com/project/rimowa-railway-for-holiday-25) — toy-scale motion and starry rigging.
- [Codrops — transparent glass and plastic in Three.js](https://tympanus.net/codrops/2021/10/27/creating-the-effect-of-transparent-glass-and-plastic-in-three-js/) — edges and reflections carry glass.
- [Codrops — procedural geometry with Three.js and WebGPU](https://tympanus.net/codrops/2026/08/11/exploring-procedural-geometry-with-three-js-and-webgpu/) — environment as light, restrained glow.
- [Google Labs — design.md](https://github.com/google-labs-code/design.md) — design-contract format and linter.
- [ABC notation archive — We Wish You a Merry Christmas (John Chambers collection)](https://abcnotation.com/tunePage?a=trillian.mit.edu/~jc/music/abc/mirror/mindspring.com/~thornton.rose/We_Wish_You_AMerry_Christmas/0000) — public-domain melody reference used for the music-box arrangement.
