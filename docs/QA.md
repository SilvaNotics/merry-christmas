# QA and acceptance record

Last verified: 24 December 2026 (Asia/Shanghai)
Target: The Twenty-Fifth Hour — production build (`pnpm build` → `pnpm preview`)
Iteration: Pass 4 — performance, six direct hotspots and front-facing wish tags

## Automated checks

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Pass, 0 diagnostics |
| Production build | `vite build` | Pass; JS ≈ 784 kB / 207 kB gzip, CSS ≈ 15 kB / 4.3 kB gzip |
| Design contract lint | `designmd lint DESIGN.md` | Pass: 0 errors, 8 orphaned-token warnings (see below) |
| Full E2E suite, Pass 4 + wish follow-up | `playwright test` (Chrome, 1 worker, SwiftShader) | **8 passed** in 2.3 min |
| Minimal HUD | `shell.spec.ts` | No `h1` or title block; desktop 1440×900 and mobile 390×844; no overflow; controls reachable |
| WebGL | `webgl.spec.ts` | Non-blank canvas on high and low tiers; zero console errors |
| Interactions | `interactions.spec.ts` | Camera poses; glass shake by button and click; hover label and click for crystal, key, fir, pond, dial; key-hotspot music start/stop; music icon start/stop; wish fields cleared with select-all/backspace and blank on reopen; validation, save, focus, restore; ledger via `Your tags`; hover/click on the 3D wish tag; full-text reading; take-down clears tag, storage and audit counts; storage-blocked fallback; 1600×1000 PNG postcard download; mobile wish sheet |
| Final visual review | local captures listed below | Hover tip readable; centered Mira tag visible in front of the boughs with dark ink; postcard title/subtitle do not collide |

The headless browser uses SwiftShader software WebGL, so its frame rate is not a hardware performance claim. Headless runs establish correctness, visual inspection and structural counts. Camera moves are polled after rendered frames; the first interaction test has a 180 s software-rendering budget. On that software renderer the adaptive guard demonstrably steps DPR down and then turns bloom off, while the overview still rendered correctly with zero errors.

## Render audit — Pass 4 final (high tier, 1440×900, DPR 1)

Raw source: [`docs/perf.json`](./perf.json), captured with `scripts/measure.mjs` against the built preview. Earlier snapshot files were removed from version control; their numbers are kept in the history below and in [`docs/OPTIMIZATION_LOG.md`](./OPTIMIZATION_LOG.md).

| Metric | Pass 1 | Pass 2 | Pass 3 | **Pass 4** |
| --- | --- | --- | --- | --- |
| Quality tier / DPR / bloom | high / 1 / on | high / 1 / on | high / 1 / on | **high / 1 / on** |
| Draw calls per frame (shadow + composer passes) | 1,636 | 1,758 | 755 | **515** |
| Triangles per frame (all passes) | 605,525 | 651,097 | 651,099 | **288,557** |
| Geometries / textures | 357 / 45 | 385 / 46 | 271 / 47 | **277 / 47** |
| Console errors | 0 | 0 | 0 | **0** |

Change from Pass 3 to Pass 4: draw calls −240 (−31.8%, 755 → 515); triangle submissions −362,542 (−55.7%, 651,099 → 288,557). Change from Pass 2 peak: draw calls −70.7% (1,758 → 515), triangles −55.7% (651,097 → 288,557). Triangle count falls because the extra shadow-casting light passes and four point lights were trimmed: only the key directional and the warm spot still render shadows, and the maps are now rendered once because every lit object is static.

### Final audit contents (high tier)

- **Stage:** 6 lights — hemisphere, warm key directional, cool moon rim directional, warm spot, cool rim point, table fill point. Three lamp posts carry 0 real point lights; the crown star carries 0. No point light sits inside the fir.
- **Globe vessel:** Fresnel shader glass; rotating horizon bezel; swaying meridian cradle; rotating crystal and pulsing glint; three hotspots registered (`crystal`, `key`, `dial`).
- **Terrain:** 3 lamp posts, 1 frozen pond, 520 snow sparkles, 2 fairy-light catenaries with 37 bulbs, 1 snowman, 1 robin; 161 source meshes folded into 16 material buckets; 3 enlarged lamp pools plus a 2.5×1.7 additive fir pool.
- **Architecture:** 1 chapel, 4 houses, 23 lit windows, 5 door wreaths, 4 smoke sources; 372 source meshes folded into 39 buckets, 103 meshes remain, 64 left unmerged by design.
- **Fir:** 52,000 needles, 39 ornaments, 154 bulbs, 138 soft snow clumps, 360 branch curves, 6 gifts, 2 starter wish tags. The final anchor audit reports 36 visible front-facing anchors and 4 featured visitor anchors on camera-facing upper boughs.
- **Skaters / weather:** 2 skaters with a timed speed boost; 1,500 three-dimensional snowflakes inside the glass; 44 smoke puffs from 4 chimneys.

### Performance architecture

- **Static shadows:** `renderer.shadowMap.autoUpdate = false` with an initial `needsUpdate = true`. The facade, terrain and fir are static; moving skaters keep their geometry but reuse the initial shadow map. A/B captures with static and dynamic shadow updates were visually identical for the lit set.
- **Pixel budgets:** `fitQualityToViewport` caps the high tier at 1.9 MP (DPR floor 0.7, DPR cap 1.5), medium at 1.15 MP and low at 0.8 MP. A 1440×900 DPR-1 window renders at DPR 1; Retina and ultrawide screens no longer render needlessly large buffers.
- **Cheaper shading:** high-tier MSAA is 2×; high bloom is 0.38; PCF soft shadows are limited to two casters. The four removed point lights were replaced with additive glow pools/sprites and raised directional/spot fill, restoring warm snow without four extra per-fragment light loops.
- **Adaptive fallback:** after a 2.5 s warm-up, a two-second window under 29 fps lowers DPR by 0.8× (floor 0.66) through the real resize path; if it is still slow at the floor, bloom is disabled at runtime. This was observed in a 1440×900 SwiftShader run (tier stayed high; dpr stepped 1 → 0.66; `bloom` changed true → false; 515 → 502 draw calls). No scene geometry, copy or controls are removed.
- **Static merge:** unchanged from Pass 3 for facades and terrain; hit targets added after merging so invisible hotspot geometry never inflates buckets.

## Interaction acceptance

### Direct 3D hotspots

Ray targets are invisible meshes attached to real parts. Interior targets (crystal, key, dial, fir, pond) are tested first and sorted by distance; only when none is hit does the enclosing glass answer. Hover is mouse-only and emits a small English label near the pointer.

| Part | Hover copy | Click response | Visual/physical evidence |
| --- | --- | --- | --- |
| Glass | `Glass · tap to shake the snow` | same pulse as the Snow control | snow-flake column impulse and shimmer |
| Crystal finial | `Crystal · call down starlight` | glint opacity/size surge, crystal spin accelerates, fir bulbs boost, small snow stir | `triggerStarlight`; shared tree flare |
| Winding key | `Winding key · play the carol` | key spins, music box toggles | `windKey`; icon `aria-pressed` and toast verified in E2E |
| Clock dial | `Clock dial · chime the hour` | all three hands whirl, then decay to real time; Web Audio bell flourish | `triggerDial`; `MusicBox.chime` uses a dedicated post-compressor send so it sounds even when the melody is off |
| Wishing fir | `Wishing fir · wake the lights` | bulb size/brightness and star halo surge for ~3 s, snow stirs | `tree.flare`; fir hit cylinder covers trunk/canopy |
| Frozen pond | `Frozen pond · speed the skaters` | skater pace rises up to 2.8× then eases back | `skaters.boost`; audit exposes current `boost` |

The automated interaction flow moves the real mouse to projected hotspot centres, reads the rendered label, and clicks through `pointerdown/pointerup` → raycaster → world effect → toast/audio. The partial-credit positions are computed with `__EXPERIENCE__.getHotspotScreenPoint(kind)` only to move the pointer; they are not direct API triggers.

### Wish prominence after submit

- The tag texture is still 512×256 paper with ink, name and vermilion star seal; the 3D tag is now 0.42×0.21 local units.
- Visitor-facing anchors are selected from branches with forward direction (`dz > 0.2`) or one per whorl, then sorted by front visibility. The new highlighted wish prefers a featured upper-front branch and never reuses an occupied anchor. The final render audit reports 36 visible anchors and 4 featured anchors; the submitted test wish is added as the next tag without reusing an anchor.
- Every tag hangs forward of the branch on a slanted gold ribbon: 0.2 units forward for starter tags, 0.55 for visitor tags. This is the actual fix for tags being buried in needles.
- The new tag pops in over 0.48 s (scale 0.55 → 1 with a decaying 2.8% pulse) and carries a warm additive halo drawn just behind the opaque paper so text stays crisp; the halo fades over 3.8 s. It faces the viewer almost squarely (22% of the older random turn).
- `Experience.focusLastWish()` sets shot 1, releases interaction, and eases the camera over 0.85 s (or snaps under reduced motion) to a position offset `(0.34, 0.26, 5.35) × fit` from the new tag, where `fit = max(1, min(1.5, 0.95 / aspect))`; the controls target is the tag itself, so it settles at screen centre. E2E verifies the shot index changes to 1 and the tween finishes. Toast: `Your wish is on the front bough.`
- Restored visitor wishes also use the prominent featured-anchor path, so reloaded walls of tags remain on the front boughs; only the fresh one gets the halo/pop.

### Wish form editing, reading and taking down (follow-up)

- **Blank by design:** `Leave a wish` resets the form through `#clearWishForm()` on open, after submit and on the dialog's `close` event. The previous signer is never inserted, placeholders are removed, and the form/name opt out of autocomplete. The test types a temporary name and sentence, selects all in each field and presses Backspace: both values return to empty and the counter returns to `0/48`. Reopening after reload also starts blank.
- **Stable visitor records:** each stored wish now carries an `id` alongside `name`, `text`, `color`, `at`. Legacy records without an id are assigned deterministic ids on load; colours outside the seal palette fall back to vermilion. Storage still keeps the latest eight.
- **Read:** visitor tag planes are real raycast targets. Hovering one shows `Wish from <name> · click to read`; clicking it opens the `Hung on the fir` ledger with that entry highlighted. `Your tags (N)` in the writing sheet opens the same ledger without hunting for a tag. Each entry renders the full wish and signer with `textContent` (never as HTML).
- **Take down:** each ledger entry exposes `Take down`. It removes the tag pivot from the scene, disposes only that tag's texture, plane material and per-tag geometries, filters its swing, decrements the tag count and clears its id from the raycast targets. Storage is rewritten; blocked storage still removes the tag for this session and says it will not be remembered. Hanging a ninth wish also takes down the evicted oldest tag. Starter scenery tags have no id and are not listed or removable.
- **Verified:** focused test passed in 27.6 s; full 8-test suite passed in 2.3 min. The wish test checks ledger via link, hover/click of the restored 3D tag, highlighted full-text entry, status `Wish taken down.`, audit `wishTags` back to 2 and `interactiveWishTags` 0, stored text gone and the hidden `Your tags (0)` link. Ledger desktop/mobile captures inspected (`wish-ledger-final.png`, `wish-ledger-mobile.png`, `wish-mobile.png`).

### Audio, storage, postcard

- Music: original 3/4, 92 bpm, G-major 16-bar music-box arrangement of *We Wish You a Merry Christmas*, scheduled with Web Audio; no audio downloads. Key hotspot, icon and keyboard activation all route through the same toggle.
- Wishes are saved in guarded localStorage; when storage throws, the tag still appears and the toast reports it was not saved. Screenshot and automated checks cover both.
- Postcard downloads as `the-twenty-fifth-hour-postcard.png` at 1600×1000; inspected: title `Merry Christmas`, subtitle, artwork, caption and `No. 25` do not overlap.

## Visual acceptance checklist — Pass 4

- [x] Full-screen 3D remains the only protagonist; no title block, standfirst, chapter rail or editorial frame.
- [x] Vessel reads as a crafted brass orrery on walnut: turned plinth, 84 brass beads, engraved scales, readable clock dial, winding key, Fresnel glass, faceted crystal finial.
- [x] Wishing fir reads as lit from within: 52k needle-volume crown, soft snow pillows, jewel ornaments, velvet ribbon, warm/amber/ice/ruby bulbs, crown star; close-up `shot-tree.png` inspected.
- [x] Chapel, four distinct lit shop houses, cobbled path, three lamps, two lit catenary garlands, frozen pond with two leaning skaters, snowman and robin remain intact at close range and mobile scale.
- [x] Hotspot responses have visible physical outcomes and readable English feedback; hover labels point only to actual ray targets.
- [x] A submitted wish is unmistakable: it faces the camera on the front of the upper fir, is centered, and its paper/ink stay legible; screenshot `wish-focused.png` inspected.
- [x] Reduced-motion, low-tier and mobile paths remain usable; mobile screenshot shows the whole vessel fitting 390×844 with controls reachable.
- [x] Final postcard exported and visually inspected; English-only UI copy across HUD, wish sheet, toast and postcard.
- [x] Superseded diagnostic captures removed from the local QA folder; generated captures are git-ignored and no binary assets are tracked.

## Design-lint warnings

`@google/design.md` 0.5.0 reports 0 errors and 8 `orphaned-tokens` warnings. They are palette entries kept as documented fallbacks/accents (e.g. `colors.neutral`, `colors.moon`) that are not referenced directly by a component. No component references a missing token and the YAML contract passes. Re-run `pnpm design:lint` for the live list.

## Generated visual artifacts (local only, never committed)

All files below live in git-ignored `docs/screenshots/`. They are regenerated with `scripts/capture.mjs`, `scripts/export-postcard.mjs` or the E2E flow after a visual change; none is part of the repository tree or required at runtime.

- `scene.png` — overview, 1440×900 (local high-tier visual; slow SwiftShader runs may show the adaptive DPR/bloom fallback)
- `tags-default.png` — default tag placement check
- `shot-tree.png`, `shot-pond.png`, `shot-town.png` — detail views
- `scene-mobile.png` — overview, 390×844
- `postcard.png` — exported 1600×1000 postcard
- `hotspot-hover.png` — crystal hover label over the overview
- `wish-focused.png` — after submitting the Mira wish: centered readable tag over the upper fir, toast visible
- `wish-mobile.png` — wish sheet at 390×844 (when regenerated by a mobile run)
- `wish-focus-final.png`, `wish-hover-final.png`, `wish-ledger-final.png`, `wish-ledger-mobile.png` — final wish placement, tag hover label and readable ledger on desktop and mobile

`.gitignore` excludes `docs/screenshots/`, `dist/`, `test-results/`, `playwright-report/` and other build outputs. Earlier PNG history remains in old Git commits; the current tree and all future commits track only text/source/design files and lockfiles.
