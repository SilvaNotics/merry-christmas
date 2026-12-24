# QA and acceptance record

Last verified: 24 December 2026 (Asia/Shanghai)
Target: The Twenty-Fifth Hour — production build (`pnpm build` → `pnpm preview`)

## Automated checks

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `tsc --noEmit` | Pass, 0 diagnostics |
| Production build | `vite build` | Pass; JS 764 kB / 200 kB gzip, CSS 14 kB / 4 kB gzip |
| Design contract lint | `designmd lint DESIGN.md` | Pass, 0 errors (warnings recorded below) |
| Full E2E suite | `playwright test` (Chromium, 1 worker) | **8 passed** in 3.1 min after the camera test was given a 120 s software-WebGL budget |
| Minimal HUD | `shell.spec.ts` | No `h1` or title block; desktop and 390×844 mobile; no overflow; controls reachable |
| WebGL | `webgl.spec.ts` | Non-blank high and low tiers; zero console errors |
| Interactions | `interactions.spec.ts` | Camera poses, transitioning guard, snow shake (button + glass), music toggle, postcard PNG download, wish validation/persistence/restore, storage-blocked fallback, mobile wish sheet |

The headless browser uses SwiftShader software WebGL. Its frame time is not a hardware performance claim; headless runs are used for correctness, visual inspection, and structural counts. Full suite runtime is long (about three minutes) because camera moves are evaluated after rendered frames, not by sleeping.

## Render audit — baseline v3 (high tier, 1440×900)

Source: [`docs/perf-v3.json`](./perf-v3.json), captured with `scripts/measure.mjs` against the preview build.

| Metric | Value |
| --- | --- |
| Quality tier / DPR | high / 1 (headless host DPR) |
| Draw calls per frame (including shadow and composer passes) | 1636 |
| Triangles per frame (including passes) | 605,525 |
| Geometries / textures | 357 / 45 |
| Cherry-picked model counts | 52,000 needles; 39 ornaments; 154 tree bulbs; 138 snow clumps; 360 branch curves; 6 gifts; 2 starter wish tags |
| Architecture | 1 chapel, 4 houses, 23 windows, 4 smoke sources |
| Terrain and atmosphere | 3 lamps, 1 frozen pond, 520 glints, 1500 snowflakes, 44 smoke puffs |
| Console errors | 0 |

The visual quality bar, not the raw counts, decides acceptance. Draw calls and triangle count include the shadow map, fullscreen bloom, output and grade passes, so they are higher than the main scene pass alone. Reducing draw calls is tracked as an optimisation opportunity, not hidden.

## Visual acceptance checklist

- [x] Full-screen 3D is the foreground; no title block or editorial framing.
- [x] Brass orrery vessel reads as a crafted instrument: walnut layers, engraved scales, dial, key, crystal.
- [x] Wishing fir has layered needle volume, irregular silhouette, baubles, ribbon, snow, crown star, and light.
- [x] Chapel and four distinct lit shop houses are readable at overview scale.
- [x] Frozen pond, skaters, cobbled path and lamps create a lived-in town rather than a tree on a disc.
- [x] Snowfall, smoke, skating and light breathing are visible in motion; reduced-motion mode remains usable.
- [x] HUD controls remain minimal and functional on desktop and mobile.
- [x] Postcard download contains the live frame, title and decoration without collisions.
- [ ] Final comparison pass after the beauty revision (see `OPTIMIZATION_LOG.md`).

## Design-lint warnings

The root `DESIGN.md` passes with no errors. Remaining warnings are unused token notices for palette entries kept as documented fallbacks, not component failures. Re-run `pnpm design:lint` for the current list.

## Screenshot set

- [`scene-v3.png`](./screenshots/scene-v3.png) — overview, 1440×900
- [`shot-tree-v3.png`](./screenshots/shot-tree-v3.png) — wishing fir view
- [`shot-pond-v3.png`](./screenshots/shot-pond-v3.png) — frozen pond view
- [`shot-town-v3.png`](./screenshots/shot-town-v3.png) — shop row view
- [`postcard-01.png`](./screenshots/postcard-01.png) — exported 1600×1000 postcard
- [`wish-mobile-01.png`](./screenshots/wish-mobile-01.png) — wish sheet at 390×844

Screenshots are regenerated with `scripts/capture.mjs` against the preview build after every visual pass; superseded images are removed rather than archived in the deliverable.
