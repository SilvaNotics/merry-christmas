# QA and acceptance record

Last verified: 24 December 2026 (Asia/Shanghai)
Target: The Twenty-Fifth Hour — production build (`pnpm build` → `pnpm preview`)

## Automated checks

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Pass, 0 diagnostics |
| Production build | `vite build` | Pass; JS ≈772 kB / 203 kB gzip, CSS 14 kB / 4 kB gzip |
| Design contract lint | `designmd lint DESIGN.md` | Pass, 0 errors (warnings recorded below) |
| Full E2E suite, Pass 2 | `playwright test` (Chromium, 1 worker) | **8 passed** in 4.9 min; the camera test has a 120 s software-WebGL budget |
| Minimal HUD | `shell.spec.ts` | No `h1` or title block; desktop and 390×844 mobile; no overflow; controls reachable |
| WebGL | `webgl.spec.ts` | Non-blank high and low tiers; zero console errors |
| Interactions | `interactions.spec.ts` | Camera poses, transitioning guard, snow shake (button + glass), carol music toggle, postcard PNG download, wish validation/persistence/restore, storage-blocked fallback, mobile wish sheet |
| Music smoke check | headless click through `#music-toggle` | `aria-pressed="true"`, toast “音乐盒上弦了。”, 0 page errors |
| Mobile wish-sheet artifact | focused rerun after waiting for settled paint | Passed; screenshot now shows the sheet |

The headless browser uses SwiftShader software WebGL. Its frame time is not a hardware performance claim; headless runs are used for correctness, visual inspection, and structural counts. The full suite takes about five minutes because camera moves are evaluated after rendered frames, not by sleeping. The mobile wish screenshot uses the reduced-motion stylesheet and a wait for the software compositor; headless CSS animations otherwise can remain at their first frame under full software WebGL load.

## Render audit — Pass 2 (high tier, 1440×900)

Source: [`docs/perf-v4.json`](./perf-v4.json), captured with `scripts/measure.mjs` against the preview build. Baseline Pass 1 is preserved in [`docs/perf-v3.json`](./perf-v3.json).

| Metric | Pass 1 (baseline) | Pass 2 |
| --- | --- | --- |
| Quality tier / DPR | high / 1 | high / 1 |
| Draw calls per frame (shadow + composer passes included) | 1636 | 1758 |
| Triangles per frame (passes included) | 605,525 | 651,097 |
| Geometries / textures | 357 / 45 | 385 / 46 |
| Fir audit | 52,000 needles; 39 ornaments; 154 bulbs; 138 snow clumps; 360 branch curves; 6 gifts; 2 starter tags | same, with more visible bulbs and rebuilt smooth snow pillows |
| Architecture | 1 chapel; 4 houses; 23 windows; 4 smoke sources | plus 5 door wreaths; 436 source meshes |
| Terrain and atmosphere | 3 lamps; 1 pond; 520 glints; 1500 flakes; 44 smoke puffs | plus 37 garland bulbs on two catenaries, 1 snowman, 1 robin |
| Console errors | 0 | 0 |

The visual quality bar, not raw counts, decides acceptance. Counts include the shadow pass, bloom, output and grade passes. Reducing draw calls is the first task of Pass 3; it is tracked openly rather than hidden.

## Visual acceptance checklist — Pass 2

- [x] Full-screen 3D is the foreground; no title block or editorial framing.
- [x] Brass orrery vessel reads as a crafted instrument: walnut layers, engraved scales, dial, key, crystal.
- [x] Wishing fir has layered needle volume, irregular silhouette, baubles, ribbon, snow, crown star, and visible warm/amber/ice/ruby lights.
- [x] Chapel and four distinct lit shop houses are readable at overview scale; all five doors carry evergreen wreaths.
- [x] Frozen pond, skaters, cobbled path, three lamps, two fairy-light catenaries, and the snowman/robin create a lived-in town rather than a tree on a disc.
- [x] Snowfall, smoke, skating and light breathing are visible in motion; reduced-motion mode remains usable.
- [x] HUD controls remain minimal and functional on desktop and mobile.
- [x] Postcard export has the live frame, title and decoration without collisions (verified in `postcard.png`).
- [x] Superseded Pass 1 screenshots removed; Pass 2 set captured at both aspect ratios.
- [ ] Pass 3 final comparison (jewel colour, mechanical life, draw-call reduction) — in progress.

## Design-lint warnings

The root `DESIGN.md` passes with 0 errors and 8 warnings. Warnings are orphaned-token notices for palette entries kept as documented fallbacks, not component failures. Re-run `pnpm design:lint` for the live list.

## Screenshot set

- [`scene.png`](./screenshots/scene.png) — overview, 1440×900
- [`shot-tree.png`](./screenshots/shot-tree.png) — wishing fir view
- [`shot-pond.png`](./screenshots/shot-pond.png) — frozen pond view
- [`shot-town.png`](./screenshots/shot-town.png) — shop row view
- [`scene-mobile.png`](./screenshots/scene-mobile.png) — overview, 390×844
- [`postcard.png`](./screenshots/postcard.png) — exported 1600×1000 postcard
- [`wish-mobile.png`](./screenshots/wish-mobile.png) — wish sheet at 390×844

Screenshots are regenerated with `scripts/capture.mjs`, `scripts/export-postcard.mjs` or the E2E flow against the preview/dev build after every visual pass; superseded images are deleted rather than archived in the deliverable.
