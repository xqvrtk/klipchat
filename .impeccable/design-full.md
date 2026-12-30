---
name: KlipChat
description: Tactile film-set Clapper Call Sheet marketing surfaces paired with a calibrated dark-mode browser texting-story studio.
colors:
  table-obsidian: "#101114"
  monitor-bay: "#14161B"
  studio-panel: "#15171E"
  footer-slate: "#171920"
  callsheet-bone: "#F4F2EC"
  cuesheet-sand: "#ECE9E0"
  cuesheet-header: "#E3DFD3"
  printed-ink: "#111214"
  graphite-body: "#484A52"
  slate-muted: "#5A5C64"
  signal-blue-print: "#0060CC"
  signal-blue-deep: "#004BA3"
  signal-blue: "#0A84FF"
  clapper-violet: "#6B4EFF"
  pure-white: "#FFFFFF"
typography:
  display:
    fontFamily: "Archivo Black, Archivo, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 400
    lineHeight: 0.94
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Archivo Black, Archivo, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Archivo Black, Archivo, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.55
    letterSpacing: "0em"
  mono-spec:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.07em"
rounded:
  none: "0px"
  xs: "4px"
  sm: "6px"
  md: "12px"
  monitor: "22px"
spacing:
  xs: "8px"
  sm: "16px"
  md: "24px"
  lg: "36px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.signal-blue-print}"
    textColor: "{colors.pure-white}"
    rounded: "{rounded.sm}"
    padding: "14px 24px"
  button-primary-hover:
    backgroundColor: "{colors.signal-blue-deep}"
    textColor: "{colors.pure-white}"
  button-ink:
    backgroundColor: "{colors.printed-ink}"
    textColor: "{colors.callsheet-bone}"
    rounded: "{rounded.xs}"
    padding: "8px 16px"
  button-ink-hover:
    backgroundColor: "{colors.signal-blue-print}"
    textColor: "{colors.pure-white}"
  button-outline:
    backgroundColor: "{colors.callsheet-bone}"
    textColor: "{colors.printed-ink}"
    rounded: "{rounded.sm}"
    padding: "14px 20px"
  cuesheet-row:
    backgroundColor: "{colors.cuesheet-sand}"
    textColor: "{colors.printed-ink}"
    padding: "10px 16px"
  credit-slip:
    backgroundColor: "{colors.callsheet-bone}"
    textColor: "{colors.printed-ink}"
    rounded: "{rounded.none}"
    padding: "32px"
  credit-slip-featured:
    backgroundColor: "{colors.printed-ink}"
    textColor: "{colors.callsheet-bone}"
    rounded: "{rounded.none}"
    padding: "32px"
---

# Design System: KlipChat

## Overview

**Creative North Star: "The Clapper Call Sheet"**

KlipChat rejects the default dark-mode AI SaaS template of purple outer glows, generic icon grids, and floating blurred cards. Its marketing and growth surfaces behave like a tactile cinema production call sheet laid onto an overhead-lit matte dark editing table (`#101114`). Sharp bone-white paper slabs (`#F4F2EC`) rim-lit cleanly against the table, architectural 2px ink borders (`#111214`), diagonal film clapperboard stripes, and interactive timed cue rows sit directly beside a recessed dark monitor bay (`#14161B`) where the live 9:16 video plays mid-conversation at 30fps.

When creators enter the working Studio (`/studio`), the interface transitions cleanly into the calibrated dark monitor bay (`#101114` canvas with `#15171E` panels) so extended editing sessions keep visual focus locked onto the 9:16 preview canvas while inheriting the same self-hosted typography, crisp borders, and restrained signal-blue actions.

**Key Characteristics:**
- Rim-lit bone-white call-sheet slabs (`#F4F2EC`) framed on an overhead-lit matte editing table (`#101114`) with crisp 2px ink rules (`#111214`) and a physical bottom paper edge
- Signature diagonal blue-violet-black clapperboard top strip unifying the Clapper-Bubble logo with the page chrome
- Interactive live A/B cue rows synced bidirectionally with the mid-conversation 9:16 preview canvas
- Printed ballot-box Feature Poll and dashed-perforation Credit Slips replacing boilerplate SaaS card grids
- Zero glowing gradients, zero eyebrows above headings, self-hosted WOFF2 typography, and strictly dark-mode calibrated ergonomics inside `/studio`

## Colors

Warm archival bone stock and deep printed ink anchor the marketing call sheet. Print-surface interactive actions use WCAG 2.1 AA **Signal Blue Print** (`#0060CC`, hover `#004BA3`) achieving ≥4.8:1 on sand/bone stock and `5.88:1` with pure white button labels, while luminous **Signal Blue** (`#0A84FF`) stays restricted to dark grounds (`#111214`, `#101114`, and the diagonal clapper strip) where it achieves `5.14:1`. **Clapper Violet** (`#6B4EFF`) is restricted exclusively to the Clapper-Bubble mark and diagonal clapper strip.

### Primary
- **Signal Blue Print** (`#0060CC`): Primary conversion buttons (`#FFFFFF` text), active speaker `A` cue labels, checked ballot boxes, `?ref=CODE` syntax highlight, and light-surface focus rings.
- **Signal Blue Deep** (`#004BA3`): Hover and pressed states for primary action buttons.
- **Signal Blue** (`#0A84FF`): Dark-surface check icons (inverted Creator Pack slip), `.clapper-strip` stripes, Clapper-Bubble logo, and dark-mode `/studio` active controls.

### Secondary
- **Clapper Violet** (`#6B4EFF`): Restricted strictly to the Clapper-Bubble SVG logo and repeating diagonal `.clapper-strip` top band—never used as background glows or body gradients.

### Neutral
- **Table Obsidian** (`#101114`): Outer editing-table backdrop (with subtle overhead radial studio light) behind the call sheet and primary background canvas inside `/studio`.
- **Monitor Bay** (`#14161B`): Recessed dark housing holding the live 9:16 preview canvas on the landing page.
- **Studio Panel** (`#15171E`): Elevated dark working panels inside `/studio` (`Script`, `Theme`, `Audio`, `Background`).
- **Footer Slate** (`#171920`): Anchored dark studio close band at the foot of the call sheet, terminated by a 5px bone-paper lip and bright perimeter rim.
- **Call-Sheet Bone** (`#F4F2EC`): Primary high-contrast paper ground for landing, ballot, credit slips, FAQ, and partner portal.
- **Cue-Sheet Sand** (`#ECE9E0`): Secondary tonal layer for interactive cue rows, partner strips, and active ballot selections.
- **Cue-Sheet Header** (`#E3DFD3`): Table header band for the live Take 01 cue sheet.
- **Printed Ink** (`#111214`): Primary headlines, 2px structural dividers, and inverted featured credit slip.
- **Graphite Body** (`#484A52`): Body paragraphs and secondary labels on bone/sand stock (>7:1 contrast ratio).
- **Slate Muted** (`#5A5C64`): Production spec keys, cue timestamps, and accessible input placeholders (>6.5:1 on white, >5.9:1 on bone).

**The Single Accent Rule.** Reserve Signal Blue (`#0060CC` on print stock / `#0A84FF` on dark surfaces) exclusively for actionable triggers, active selections, and sender-role cues. Clapper Violet (`#6B4EFF`) appears only inside the clapperboard stripes and Clapper-Bubble icon.

## Typography

All three typefaces are **self-hosted WOFF2** assets in `public/fonts/` (`@font-face` in `src/index.css`) so display and body faces never fall back to system sans offline or under strict browser tracking protection.

**Display Font:** `Archivo Black` (fallback `Archivo, sans-serif`) delivers heavy, compressed poster-slate authority for uppercase section titles. **Body & UI Font:** `Archivo` carries all navigation links, buttons, form labels, descriptions, theme tabs, and Studio controls. **Data & Spec Font:** `JetBrains Mono` is strictly limited to tabular timecodes, production specs, ballot codes (`F-01`), counts/prices, and code/syntax tokens (`[CHAT: Mom]`, `?ref=CODE`).

### Hierarchy
- **Display (`h1`)** (`400`, `36px` mobile → `72px` desktop, `0.94` line-height, `-0.035em` tracking): Uppercase hero thesis statement only.
- **Headline (`h2`)** (`400`, `30px` → `36px`, `0.98` line-height, `-0.03em` tracking): Uppercase major call-sheet sections (Ballot, Credit Slips, FAQ, Partner Desk).
- **Title (`h3` / stage titles)** (`400`, `20px`, `1.15` line-height, `-0.02em` tracking): Pipeline stages and credit slip headers.
- **Body & Controls** (`500`–`700`, `12px`–`18px`, `1.55` line-height, 65–75ch max measure): Navigation links, buttons, creator explanations, and FAQ answers in `Archivo`.
- **Mono Spec** (`600`–`700`, `10px`–`12px`, `0.07em` tracking, `tabular-nums`): Spec strip cells, cue timestamps, monitor timecode readout, ballot codes/tallies, and code tokens only.

**The No-Eyebrow Rule.** Never place decorative uppercase kicker labels above headings; inline step numbers (`01.`) or bottom-ruled spec metadata carry technical context cleanly.

## Layout

Marketing and partner pages sit inside a single centered `1380px` max-width production slate framed by `12px`–`24px` of overhead-lit matte Table Obsidian (`#101114`). Sections divide via crisp full-bleed `2px` Printed Ink rules (`#111214`) rather than floating separated boxes.

- **Breakpoints:** Mobile-first single column (`390px`), stacked spec strip (`grid-cols-2`), balanced 4-column monitor theme bar (`grid-cols-4`), desktop split hero (`lg:grid-cols-[1.24fr_0.76fr]`), 3-column ruled pipeline & credit slips (`md:grid-cols-3`), and `/studio` split workspace (`lg:grid-cols-[minmax(0,1fr)_380px]`).
- **Spacing Rhythm:** `8px` base unit — tight internal groups (`8px`–`16px`), generous section padding (`24px` mobile, `36px`–`40px` desktop).

## Elevation & Depth

Depth is architectural and tonal, never decorative glow. The bone-white production slate is separated from the overhead-lit `#101114` editing table by a crisp 1px bright perimeter rim (`rgba(255, 255, 255, 0.22)`), a 5px bone-paper bottom foot beneath the `#171920` dark studio close, and one deep ambient table shadow; internal regions separate strictly through `2px` solid ink rules, dashed ticket perforations, and tonal paper shifts (`#F4F2EC` → `#ECE9E0` → `#14161B`).

### Shadow Vocabulary
- **Slate Table Shadow & Rim** (`-1px 0 0 rgba(255,255,255,0.22), 1px 0 0 rgba(255,255,255,0.22), 0 1px 0 rgba(255,255,255,0.26), 0 28px 80px rgba(0,0,0,0.65)`): Separates the physical production slate cleanly from the dark editing table around all outer edges.
- **Monitor Housing Shadow** (`0 24px 56px rgba(0, 0, 0, 0.65)`): Separates the 9:16 live canvas inside the recessed `#14161B` monitor bay.
- **Primary CTA Lift** (`0 8px 22px rgba(0, 96, 204, 0.28)`): Soft ambient shadow beneath primary Signal Blue Print action buttons (zero hard offset shadows).

## Shapes

Sharp, razor-cut outer sheet geometry (`0px` outer slate radius so `2px` ink borders meet cleanly at 90° corners), paired with tight utilitarian corner radii (`4px`–`6px`) on interactive buttons, inputs, and cue boxes. Only the live 9:16 vertical phone monitor (`22px`) and internal chat bubbles carry phone-native curvature.

## Components

### Primary Action Button (`button-primary`)
High-contrast conversion trigger framed with a crisp ink outline.
- **Shape & Color:** `6px` radius, `2px solid #111214`, `#0060CC` fill, `#FFFFFF` bold `Archivo` text, `14px 24px` padding (`5.88:1` AA contrast).
- **States:** Hover darkens to `#004BA3`; keyboard focus displays a `2px solid #0060CC` ring (`2px` offset); disabled drops to `50%` opacity.

### Ink Navigation Button (`button-ink`)
Compact Studio launch control in the call-sheet header.
- **Shape & Color:** `4px` radius, `#111214` fill, `#F4F2EC` bold `Archivo` text, `8px 16px` padding.
- **States:** Hover shifts fill smoothly to `#0060CC`.

### Interactive Live Cue Row (`cuesheet-row`)
Clickable screenplay line synced directly to the mid-conversation live 9:16 monitor canvas.
- **Shape & Color:** Full-width ruled row inside a `2px solid #111214` `#ECE9E0` container (`10px 16px` padding), three columns (`72px` speaker tag in `#0060CC`/`#484A52`, flexible `Archivo` text, `64px` tabular timecode).
- **States:** Active playing line illuminates cleanly to `#FFFFFF`; hover lifts to `rgba(255,255,255,0.6)`.

### Production Ballot Row (Signature Component)
Tactile printed feature-voting row with proportional fill bar and square ink checkbox, with zero eyebrow banner above the section heading.
- **Shape & Color:** Ruled `#F4F2EC` rows with `2px` square punch checkbox (`#0060CC` + white check when selected), `JetBrains Mono` feature code (`F-01`) and vote percentage/count, and translucent `#0060CC/14` vote bar.
- **States:** Selected row shifts to `#ECE9E0`; locked post-vote state dims unselected options to `80%` and displays a verified ballot stamp.

### Perforated Credit Slip (`credit-slip` / `credit-slip-featured`)
One-time export pack slip divided by a `2px` dashed horizontal perforation line.
- **Shape & Color:** `0px` radius inside a 3-column `2px`-ruled table (`32px` padding); standard slips use `#F4F2EC` with `#111214` ink, while the featured Creator Pack inverts to `#111214` ink with `#F4F2EC` type, `#0A84FF` dark-surface checks, and a `#0060CC` CTA.

### Navigation Header
Top `20px` repeating diagonal `.clapper-strip` above a `64px` bone-paper bar with `Archivo` links on marketing/partner views; switches to a compact `56px` dark `#101114` bar topped by a `6px` `.clapper-strip` inside `/studio`.

## Do's and Don'ts

### Do:
- **Do** keep marketing and partner pages framed inside one continuous rim-lit `#F4F2EC` call sheet ruled by `2px solid #111214` dividers on the overhead-lit `#101114` editing table.
- **Do** keep `/studio` strictly dark-mode (`#101114` ground, `#15171E` panels) so 9:16 video contrast stays accurate while editing.
- **Do** restrict `JetBrains Mono` (`tabular-nums`) strictly to timecodes, production specs, code tokens, ballot codes/counts, and prices, keeping nav links and buttons in `Archivo`.
- **Do** self-host `Archivo Black`, `Archivo`, and `JetBrains Mono` in `public/fonts/` and label synthetic local poll tallies and local-only notes honestly.

### Don't:
- **Don't** add purple/blue radial glows, gradient text, or generic 3-column icon-card grids on any surface.
- **Don't** combine thick directional borders (`border-t-2` / `border-b-2`) with large rounded corners on outer cards.
- **Don't** place eyebrows or kicker labels above headings, or hard offset shadows (`4px 4px 0`) on buttons.
- **Don't** use `#0A84FF` for small text on bone/white paper or white-text buttons (use `#0060CC` for WCAG 2.1 AA compliance), and never add user-facing TTS API key inputs.
