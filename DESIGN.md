---
version: alpha
name: The Twenty-Fifth Hour
description: A model-first interactive Christmas still life — a snowbound town inside a brass meridian cloche, with an almost invisible HUD.
colors:
  primary: "#e9c889"
  secondary: "#f3eddf"
  tertiary: "#a3382f"
  neutral: "#06100f"
  night: "#06100f"
  night-soft: "#0a1b19"
  brass: "#aa7f43"
  lamplight: "#e9c889"
  porcelain: "#f3eddf"
  spruce: "#173b30"
  vermilion: "#a3382f"
  ice: "#adc9d1"
  moon: "#f1d9ab"
  transparent: "#00000000"
typography:
  ui:
    fontFamily: Karla
    fontSize: 13px
    fontWeight: "500"
    lineHeight: 1.4
    letterSpacing: 0.02em
  ui-label:
    fontFamily: Karla
    fontSize: 12px
    fontWeight: "400"
    lineHeight: 1.6
    letterSpacing: 0.04em
  title:
    fontFamily: Italiana
    fontSize: 34px
    fontWeight: "400"
    lineHeight: 1.25
    letterSpacing: 0.03em
  plaque:
    fontFamily: Italiana
    fontSize: 16px
    fontWeight: "400"
    lineHeight: 1.1
    letterSpacing: 0.08em
rounded:
  none: 0px
  control: 999px
  paper: 2px
spacing:
  hairline: 1px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  edge: 24px
motion:
  hud-enter:
    duration: 500ms
    delay: 100ms
    timingFunction: "cubic-bezier(0.2, 0.75, 0.2, 1)"
  camera:
    duration: 900ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.22, 0.8, 0.24, 1)"
  dialog:
    duration: 240ms
    delay: 0ms
    timingFunction: "ease-out"
components:
  icon-button:
    width: 44px
    height: 44px
    textColor: "{colors.porcelain}"
    backgroundColor: "{colors.transparent}"
    rounded: "{rounded.control}"
  wish-button:
    height: 44px
    textColor: "{colors.porcelain}"
    backgroundColor: "{colors.transparent}"
    typography: "{typography.ui-label}"
  view-dot:
    width: 44px
    height: 44px
    textColor: "{colors.lamplight}"
    backgroundColor: "{colors.transparent}"
    rounded: "{rounded.control}"
  paper-dialog:
    textColor: "#24352d"
    backgroundColor: "#eee3cb"
    rounded: "{rounded.paper}"
    typography: "{typography.ui-label}"
---

## Overview

The Twenty-Fifth Hour is a single living object: a Victorian brass-and-walnut meridian cloche holding a snowbound European town, a full flocked fir, a gothic chapel, lit townhouses, a frozen pond with two skaters, and a clockwork base. The page has no hero headline and no editorial column. The model is the hero, seen like a lit miniature in a dark cabinet.

The visual world comes from hand-built window dioramas and old scientific instruments — Diptyque's paper theatre, Kensington Palace's layered light boxes, Dior's miniature holiday windows, and a brass orrery — not from a luxury magazine layout. The mood is intimate, a little eccentric, and materially believable: real grain, real glass highlights, warm rooms against cold air.

The interface behaves like the controls printed on the back of a precious toy: small, legible, quiet, and removable. No decorative copy competes with the scene.

## Colors

The scene owns the color. UI chrome is porcelain on night, with brass only for active state.

- **Night (`#06100f`):** Backdrop and page base, warmed toward green rather than blue-violet.
- **Brass (`#aa7f43`):** Rings, clockwork, inlay, and small active details. Never used for text blocks.
- **Lamplight (`#e9c889`):** Registered light in the scene and active view dot. The single warm accent.
- **Porcelain (`#f3eddf`):** HUD icons and labels at 76–92% opacity. No pure white.
- **Spruce (`#173b30`):** Foliage and deep velvet shadows inside the cloche.
- **Vermilion (`#a3382f`):** Ribbons, roof tiles, berries, wax seal, and one small interactive cue.
- **Ice (`#adc9d1`):** Pond, cold glass rim, and snow shadows; never a full-page wash.
- **Moon (`#f1d9ab`):** Backdrop disc and stone highlights.

Purple, indigo, neon cyan, gradient text, and multicolor rainbow light strings are excluded. Warm light is reserved for where a real lamp, window, bulb, or star would sit.

## Typography

The interface is English-only. Web chrome uses Karla for every control, toast, hover label and field — a restrained humanist sans chosen for small functional text. Italiana appears only inside the model's plaque, the wish-sheet heading, paper wish tags, and exported postcards, never as a page title. The only non-English words in the artwork are the four hand-painted French shop signs belonging to the miniature town itself.

- **UI (`13px / 1.4`, weight 500):** Icon-button tooltips and Latin numerals such as `25`.
- **UI label (`12px / 1.6`):** Short action controls such as `Wish` and toast messages.
- **Paper title (`34px / 1.25`):** Only inside the wish dialog.
- **Plaque (`16px / 1.1`):** Only engraved on the 3D plinth and in export artwork.
- Plain sentence case; no tracked-out all-caps eyebrows, no fake issue numbers, no long poetic subtitles in the HUD.

## Layout

The canvas is full-bleed. HUD items live at the four edges and never cover the glass; nothing sits in the center.

```text
┌────────────────────────────────────────────┐
│ 25                                  ◉ ◉ ◉   │
│                                            │
│             [ the 3D cloche ]              │
│                                            │
│  ⚑ Wish      • • • •      Drag to orbit · Tap for snow   │
└────────────────────────────────────────────┘
```

- Mark: top-left, 44×44 hit area, `25` at 15px.
- Tool cluster: top-right; music, snow, postcard; 44×44 targets, 8px gap.
- Bottom-left: wish tag control, icon + `Wish`.
- Bottom-center: four 44×44 invisible hit areas each drawing a 6–9px dot; active dot grows to 9px and turns lamplight.
- Bottom-right: one short hint that fades after first interaction or 9 seconds.
- Cursor labels: a single-line English hover tag near the pointer names the 3D hotspot under it; it never uses a card or border.
- Edge inset: 24px on desktop and 16px on mobile. Safe-area insets are respected.
- On screens under 720px wide, the hint hides immediately and the remaining controls keep their positions.

## Elevation & Depth

UI has no cards, glass panels, or drop shadows. Depth belongs to the 3D scene: the moon disc sits many metres behind the glass, the brass ring wraps in front, village roofs recede, and snow catches the nearest key light. A collapsed-wish dialog is the only overlay surface and is treated as a physical sheet of paper lit from upper left.

## Shapes

- HUD icons: bare 1.5px line drawings inside circular hit areas, never inside visible capsules.
- Sheet and exported postcard: 2px paper corners with a fine letterpress inner rule.
- Wish button: a small ribbon tag silhouette; no rounded rectangle.
- View controls: plain filled dots, no numbering.
- Model: the geometry carries all ornament. Do not mirror ornamental shapes in interface borders.

## Motion & Micro-interaction

- One entrance only: a tiny loading numeral fades out in under one second; the HUD follows over 500ms.
- Camera shots use a 900ms eased move. Snow shake, tag hang and sound are direct answers to action.
- Active icon color transitions over 240ms; nothing bounces or floats at rest.
- Honor `prefers-reduced-motion`: no camera easing, no auto-rotation, static skaters, and lighter snowfall.

## Voice & Content Strategy

The interface speaks in short, literal English. Controls name what they do: `Wish`, `Snow`, `Postcard`, `Music`; hotspot labels pair the part with its effect (`Crystal · call down starlight`). Toasts report what just happened in one short sentence. Empty states invite one action instead of describing atmosphere. The story lives in the model, not in chrome. No "Explore the magic", no faux-French slogans, no luxury adjectives, no emoji, no exclamation marks.

## Components

### 25 mark
Clickable reset to the wide view. Plain `25` in Karla 600, porcelain, 15px; on hover it turns lamplight. It is a label and a button, never a logo lockup with a strapline.

### Icon buttons
44×44 transparent buttons with 22px line icons. Idle: porcelain at 72%. Hover/focus: lamplight. Pressed (music): lamplight + thin 1px underline. Tooltip text is rendered in a tiny non-blocking pseudo-element on hover/focus only.

### View dots
Four equally spaced hit areas. Inactive dot 6px porcelain at 34%; active dot 9px lamplight; focus ring on the hit area. `aria-label` names the view (Overview, Wishing fir, Frozen pond, Shop row).

### Scene hotspots

Invisible ray targets sit on real modelled parts and are found by the same tap/raycast path on pointer and touch. Hovering with a mouse shows an 11px Karla label offset 16px right and 20px below the pointer, clamped to the viewport. The label disappears on drag, leave, dialog open, or whenever no hotspot is under the cursor.

- **Glass** — `Glass · tap to shake the snow`; tap pulses flakes and snow sparkle.
- **Crystal finial** — `Crystal · call down starlight`; tap spins the crystal, flares its star glint and the fir bulbs, and stirs the snow.
- **Winding key** — `Winding key · play the carol`; tap spins the key and toggles the music box.
- **Clock dial** — `Clock dial · chime the hour`; tap whirls the hands and plays a short Web Audio bell flourish.
- **Wishing fir** — `Wishing fir · wake the lights`; tap surges the bulb shader and halo, with a light snow stir.
- **Frozen pond** — `Frozen pond · speed the skaters`; tap doubles the skaters' pace for a few seconds.

### Wish sheet
A warm paper sheet (`#eee3cb`) appended beneath a thin hanging line, maximum 480px. Title "Leave a wish", helper "Saved only on this device", optional name, a 48-character wish field, and one submit button "Hang it up". No color picker unless it is actually needed. On submit the sheet leaves, the 0.36×0.18 paper tag pops onto the next camera-facing bough with a warm halo and brief emissive glow, and the camera eases to centre it; the toast says "Your wish is on the front bough."

### Postcard
Exported at 1600×1000 with the live canvas framed by a vermilion paper margin, the line "Merry Christmas", and the subtitle "May the winter night keep a light, and the way home keep its snow." The artwork may use the display faces; HUD never does.

## Do's and Don'ts

### Do
- Let the render be the first, largest, and most memorable element at every breakpoint.
- Spend polygon budget and shading work on the fir, architecture, glass, brass rings, clockwork, snow and ice.
- Keep at most five pieces of persistent copy visible.
- Use warm light sources tied to real objects: windows, lamps, bulbs, candles, star.
- Give pointer and touch users immediate physical feedback for every interactive model part, and a text label only when hovered.
- Keep wish tags on the camera-facing side, large enough to read, and acknowledge a new wish with motion plus framing.
- Protect frame time with pixel budgets, static shadow maps, merged static meshes and a fast adaptive fallback before reducing visual richness.
- Check every change in a real browser at 1440×900 and 390×844.
- Make controls accessible by name and keyboard even when they are visually just an icon or dot.

### Don't
- No hero headline, no subheadline, no editorial paragraph, no chapter rail, no masthead lockup, no page frame, no decorative coordinates.
- No cream-on-forest "luxury magazine" typography; no all-caps micro-labels; no French slogans in the HUD.
- No purple/indigo gradient, glow text, glassmorphism card, pill cluster, emoji, or rainbow orb.
- No bloom on every highlight; only light sources may bloom.
- No Chinese characters, bilingual microcopy, decorative French slogans or other non-English interface copy; shop signs painted onto the miniature are part of the model.
- No generic snow-landing hero built from cubes, cones and untextured balls.
- Do not add text to compensate for weak modelling. Improve the model instead.
