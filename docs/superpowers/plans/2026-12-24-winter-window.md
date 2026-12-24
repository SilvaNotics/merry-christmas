# 绮窗 · La Nuit de Verre et d’Or Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a production-built, original Three.js Christmas scene page: a miniature winter town sealed in a glass bell jar on a dark walnut stage, with editorial typography, snow, music, wish tags, four camera shots and postcard export.

**Architecture:** Vanilla TypeScript + Vite, with all scene modules owned by an `Experience` class. The 3D world is built procedurally from shared materials/textures; UI is plain semantic DOM bound by `src/ui/UI.ts`; sound is a self-contained WebAudio synthesizer. Assets are local only.

**Tech Stack:** Vite, TypeScript, Three.js, `@fontsource/italiana`, `@fontsource/zcool-xiaowei`, `@fontsource/karla`, `@fontsource/noto-sans-sc`, `@playwright/test`.

**Spec:** `docs/DESIGN.md`

> **v2 pivot (2026-12-24, after user review):** The v1 editorial title interface was rejected as too wordy and AI-styled. Root `DESIGN.md` (Google design.md format) is now the controlling contract. Pages have no `<h1>`, no story column, no chapter rail and no decorative copy. The hero is the 3D model "The Twenty-Fifth Hour": a brass meridian cloche/orrery on a walnut plinth. Tasks 1–2's shell deliverables are superseded by the minimal HUD and its new Playwright expectations. Tasks 3–7 are unchanged in intent but now prioritize the orrery rings, clock dial, glass bell jar, town, fir, snow, skaters, smoke and weather. The reference section above remains valid except all assumptions about an editorial left column. Skills `frontend-design` (Anthropic) and `design-md` are installed at `.dsh/skills/`.

## Global Constraints

- No runtime requests for images, models, audio, fonts or HDRIs; every asset ships locally.
- Dominant palette: `#06100e`, `#123229`, `#e9c889`, `#aa7f43`, `#f1e8d4`, `#7e2328`, `#c9492d`; ice `#b9d6d8` is accent only.
- Font stack is Italiana + ZCOOL XiaoWei + Karla + Noto Sans SC; no Inter/Fraunces/Cormorant/Space Grotesk.
- No purple hero gradients, glassmorphism cards, emoji, pill-button clusters, generic icon rows, or centered marketing hero layout.
- Primary desktop reference viewport is 1440×900; mobile reference is 390×844.
- Build, typecheck and Playwright tests must pass; console errors = 0.
- Respect `prefers-reduced-motion`, `?quality=low`, WebGL failure, keyboard navigation, and `localStorage` failure.
- All generated code uses deterministic seeds so screenshots/tests are reproducible.

## Review Focus

1. **WebGL unavailable / context lost:** page still shows readable story, fallback poster and non-broken controls.
2. **Interaction conflicts:** drag-to-orbit never triggers dome shake; wheel never scrolls page; shire transform lines clamp inside the jar.
3. **Small screens:** 390×844 has no clipped title, sideways overflow, unreadable overlay or unreachable controls.
4. **Persistence and privacy:** corrupted or blocked `localStorage` does not crash; wishes render text safely without HTML injection.
5. **Resource exhaustion:** repeated resize/shot changes/quality changes do not leak listeners or timers; preview remains interactive.

---

### Task 1: Scaffold, typography and editorial shell

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/main.ts`, `src/styles.css`, `src/core/store.ts`, `src/core/dom.ts`
- Create: `public/favicon.svg`
- Test: `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: `safeStorage.get<T>(key, fallback): T`, `safeStorage.set(key, value): boolean`
- Produces: `byId<T extends HTMLElement>(id: string): T`
- Produces DOM ids: `#scene-root`, `#app`, `#loader`, `#globe-hit`, `#shots`, `#wish-open`, `#wish-dialog`, `#wish-form`, `#music-toggle`, `#postcard-button`, `#snow-shake`, `#toast`, `#chapter-caption`

- [ ] **Step 1:** Write failing Playwright test asserting title `绮窗`, h1 visibility, no horizontal overflow at 1440×900 and 390×844, and visible top bar / wish CTA.
- [ ] **Step 2:** Run test, confirm failure because page is missing.
- [ ] **Step 3:** Create Vite/TS config, HTML semantics, CSS tokens and editorial layout shell with intro veil, left editorial column, stage container, shot rail, audio/capture controls, wish dialog skeleton and toast. Wire `safeStorage`.
- [ ] **Step 4:** Run `pnpm typecheck` and the shell spec (temporarily allowing no canvas yet).
- [ ] **Step 5:** Commit `feat: scaffold editorial winter window experience`.

### Task 2: Experience core, quality tiers and post stack

**Files:**
- Create: `src/experience/Experience.ts`, `src/experience/post.ts`, `src/experience/quality.ts`
- Create: `src/experience/utils/math.ts`, `src/experience/utils/textures.ts`, `src/experience/materials/factory.ts`
- Test: `tests/e2e/webgl.spec.ts`

**Interfaces:**
- Produces: `Experience.mount(container): Promise<Experience>`; methods `start()`, `stop()`, `dispose()`, `setShot(i)`, `shake(energy)`, `getShotIndex()`, `getRenderer()`, `getPostcardCanvas()`.
- Produces: `createPostStack(renderer, scene, camera, quality): { render(dt: number): void; setSize(w, h): void; dispose(): void }`
- Produces: shared material/texture factory returning scene materials.

- [ ] **Step 1:** Add failing WebGL smoke test: canvas exists with non-zero size, `__EXPERIENCE__` is mounted, no console errors, `?quality=low` still renders.
- [ ] **Step 2:** Implement typed Experience with renderer, camera, OrbitControls limits, resize observer, DPR quality tiers, frame clock, HDR composer + restrained bloom + grain/vignette pass.
- [ ] **Step 3:** Implement procedural texture family (walnut, snow normal, slate, stone, snowflake, ice scratches, signage, stained glass, glow sprites) with deterministic RNG, and shared PBR materials.
- [ ] **Step 4:** Run typecheck + WebGL smoke test; verify normal and low-quality both pass with 0 console errors.
- [ ] **Step 5:** Commit `feat: add renderer, post-processing and procedural material library`.

### Task 3: Stage, table, backdrop and globe shell

**Files:**
- Create: `src/experience/sets/Stage.ts`, `src/experience/sets/SnowGlobe.ts`
- Create: `src/experience/materials/glass.ts`
- Test: `tests/e2e/visual.spec.ts`

**Interfaces:**
- Produces: `Stage` group with backdrop plane, table, contact glow, stage lights and `envMap`.
- Produces: `SnowGlobe` group with `glassMeshes`, `base`, `hitMesh`, `shakePulse(t)`, and `setQuality(q)`.

- [ ] **Step 1:** Add screenshot capture script/test for desktop initial view; assert non-blank pixels and screenshot writes to `docs/screenshots/`.
- [ ] **Step 2:** Build backdrop canvas (deep pine, warm moon disc, concentric fine gold arcs, sparse stars, grain), 3D walnut table and soft glow pools.
- [ ] **Step 3:** Build turned walnut base, brass rings/beads, engraved plaque, glass bell jar with custom Fresnel/environment reflection shader, brass/crystal finial and invisible hit mesh.
- [ ] **Step 4:** Inspect screenshot; correct exposure, globe placement and text overlap. Typecheck/build/pass smoke.
- [ ] **Step 5:** Commit `feat: build the midnight stage and glass bell jar`.

### Task 4: Snow terrain, pond, path, street furniture

**Files:**
- Create: `src/experience/sets/Terrain.ts`, `src/experience/sets/Skaters.ts`
- Test: extend `tests/e2e/visual.spec.ts` with closer pond shot

- [ ] **Step 1:** Build seeded irregular snow terrain with displaced vertices, roughened PBR snow material, sparkle points, and stamped cobble path.
- [ ] **Step 2:** Add elliptical frozen pond with engraved skate marks, banks, two subtle skaters following elliptical tracks with pose lean/bob (reduced motion => still).
- [ ] **Step 3:** Add low stone walls, three Victorian lamp posts with emissive lanterns, halo sprites and additive light pools.
- [ ] **Step 4:** Screenshot close pond view; verify figures/lamp read and path doesn't cut through tree or buildings. Build + typecheck.
- [ ] **Step 5:** Commit `feat: sculpt snow terrain, ice pond and street furniture`.

### Task 5: Miniature architecture (chapel + townhouses)

**Files:**
- Create: `src/experience/sets/Architecture.ts`
- Test: extend visual test with village close-up; unit-like runtime assertions via `__EXPERIENCE__.world.audit()` counts

**Interfaces:**
- Produces: `Architecture` group with `createChapel()`, `createTownhouse(spec)`, chimney smoke points, `audit(): { houses: number; windows: number; meshes: number }`.
- Townhouse specs: `{ width, height, depth, floors, facade, trim, roof, sign, rotation, position }`.

- [ ] **Step 1:** Create gothic chapel: stone nave, steep slate roofs with snow caps, tower with spire, pointed stained-glass lancets, rose window, door, buttresses, cross, warm window glow.
- [ ] **Step 2:** Create four distinct townhouses with gable walls, timber beams, mullioned glowing windows, doors, shutters/awning, shop signs, chimneys, snow roofs, dormers; add light halo sprites.
- [ ] **Step 3:** Add thin rising smoke puffs near chimneys (animation frozen under reduced motion).
- [ ] **Step 4:** Capture village shot; iterate scale/placement/occlusion. Build + typecheck.
- [ ] **Step 5:** Commit `feat: construct gothic chapel and illuminated townhouses`.

### Task 6: Hero wish tree and decorations

**Files:**
- Create: `src/experience/sets/WishTree.ts`
- Create: `src/experience/utils/geometry.ts` (if not created earlier)
- Test: runtime audit for needle count ≥ 35,000, ornaments ≥ 28, lights ≥ 80; visual tree close-up

**Interfaces:**
- Produces: `WishTree` group with `addWishTag({ name, text, color }, anchorIndex): Promise<Group>` and `pulseWish()`.
- `audit(): { needles: number; ornaments: number; lights: number; branches: number }`.

- [ ] **Step 1:** Generate fir skeleton + instanced needles (dark variation and frosted subset) + snow clumps; no perfectly repeated tiers.
- [ ] **Step 2:** Add spiral flat velvet ribbon, gold bead chain, glass ornaments in five materials (shared textures), tiny bells, gift cluster at base, star topper with HDR emissive halo.
- [ ] **Step 3:** Add and animate 140+ tiny bulb instances/sprites with phase twinkle without per-bulb lights; add 2 warm point lights; ensure front/back coverage.
- [ ] **Step 4:** Screenshot tree close-up; fix silhouette holes, over-bloom, z-fighting, ornaments clipping. Build + typecheck.
- [ ] **Step 5:** Commit `feat: model the fir, glass ornaments and star topper`.

### Task 7: Weather, audio and world update loop

**Files:**
- Create: `src/experience/sets/Weather.ts`, `src/audio/MusicBox.ts`, `src/experience/World.ts`
- Modify: `src/experience/Experience.ts`
- Test: extend Playwright: click shake changes rendered pixels; music toggle sets aria-pressed and starts audio context state; 0 console errors.

**Interfaces:**
- Produces: `Weather.shake(amount)`, `Weather.update(dt, elapsed, motionScale)`, `Weather.audit()`.
- Produces: `MusicBox.toggle(): Promise<boolean>`, `MusicBox.isPlaying`, `MusicBox.playChime()`.
- Produces: `World.update(dt, t, camera)`, `World.shots` (four camera definitions), `World.shake(amount)`, `World.addWish(...)`.

- [ ] **Step 1:** Implement snow particles constrained in dome, sixfold flake sprites, swirling shake energy, ground sparkles, smoke/skater/lamp updates.
- [ ] **Step 2:** Compose World with Stage, SnowGlobe, Terrain, Architecture, WishTree, Weather, Skaters; expose audits.
- [ ] **Step 3:** Implement a MusicBox setting of the traditional carol "We Wish You a Merry Christmas" in G major with scheduling, music-box timbre, fade in/out and chime SFX.
- [ ] **Step 4:** Wire Experience loop, shot definitions, raycast/pointer tap on dome vs. drag threshold, auto-rotation, reduced motion, visibility pause.
- [ ] **Step 5:** Run interaction test + screenshots; commit `feat: animate snowfall, skaters, smoke and original music`.

### Task 8: UI interactions, wishes, postcard export, fallbacks

**Files:**
- Create: `src/ui/UI.ts`, `src/ui/postcard.ts`, `src/ui/fallback.ts`
- Modify: `src/main.ts`, `index.html`, `src/styles.css`
- Test: `tests/e2e/interactions.spec.ts`, `tests/e2e/mobile.spec.ts`, `tests/e2e/accessibility.spec.ts`

- [ ] **Step 1:** Implement camera shot rail updates, chapter captions, controls keyboard (+/- or buttons), shake button, sound toggle with loading/failed audio handling.
- [ ] **Step 2:** Implement wish dialog with safe text rendering, character counters, localStorage persistence, 3D tag placement, focus trap/Esc/focus return, chime & shake feedback.
- [ ] **Step 3:** Implement postcard composer (1600×1000 PNG) using current canvas with elegant print frame, title/date/line; trigger download + toast.
- [ ] **Step 4:** Add WebGL fallback poster path, context-loss handler, error state, reduced-motion & low quality modes.
- [ ] **Step 5:** Playwright test form injection safety, persistence after reload, dialog keyboard, postcard download event with size > 50 KB, mobile overflow.
- [ ] **Step 6:** Commit `feat: add wishes, postcard export and resilient interactions`.

### Task 9: Visual polish, performance, docs and final verification

**Files:**
- Create: `README.md`, `docs/REFERENCES.md`, `docs/QA.md`, `docs/screenshots/*.png`, `public/fallback-poster.jpg`
- Modify: any scene/CSS file as needed
- Test: full `pnpm test:e2e` suite, build + preview smoke, Lighthouse-style manual checks

- [ ] **Step 1:** Capture and inspect desktop hero, tree close-up, village view, pond view, mobile hero. Fix visual hierarchy, clipping, shadows, burn-out and over-clutter.
- [ ] **Step 2:** Run performance probe (frame time, draw calls, triangle count, JS heap if exposed) and adjust density/bloom/shadow/cost. Verify `?quality=low` fallback.
- [ ] **Step 3:** Run full Playwright suite, typecheck, production build, preview-server smoke. Record exact results in `docs/QA.md`.
- [ ] **Step 4:** Write README (run, controls, architecture, commands) and REFERENCES (sources + licenses + what was taken).
- [ ] **Step 5:** Export fallback poster from real scene; verify build includes it. Final git status clean; commit `docs: verify and document the finished winter window`.
