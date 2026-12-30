---
name: KlipChat
description: Dark-first Obsidian Studio interface inspired by Creem.io — silky obsidian surfaces, whisper-thin 1px hairlines, calm DM Sans typography, soft lavender primary actions, and emerald verified confirmation states.
colors:
  obsidian-ground: "#0B0B0E"
  obsidian-elevated: "#0F0F14"
  studio-surface: "#131317"
  studio-surface-alt: "#19191F"
  studio-surface-hover: "#22222B"
  studio-input: "#0E0E12"
  hairline-dark: "rgba(255, 255, 255, 0.08)"
  hairline-strong: "rgba(255, 255, 255, 0.16)"
  ink-light: "#F4F4F6"
  body-zinc: "#A1A1AA"
  muted-zinc: "#8B8B96"
  lavender-action: "#C4B5FD"
  lavender-hover: "#D4C8FE"
  lavender-ink: "#111116"
  emerald-verified: "#6EE7B7"
  light-ground: "#F6F6F8"
  light-surface: "#FFFFFF"
  light-violet-action: "#5B21B6"
typography:
  display:
    fontFamily: "DM Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "3.625rem"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "DM Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "DM Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  body:
    fontFamily: "DM Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  mono-spec:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.02em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  monitor: "22px"
spacing:
  xs: "8px"
  sm: "16px"
  md: "24px"
  lg: "36px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.lavender-action}"
    textColor: "{colors.lavender-ink}"
    rounded: "{rounded.md}"
    padding: "12px 24px"
  button-secondary:
    backgroundColor: "{colors.studio-surface-alt}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
  surface-card:
    backgroundColor: "{colors.studio-surface}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.lg}"
    padding: "24px"
  verified-banner:
    backgroundColor: "rgba(16, 185, 129, 0.10)"
    textColor: "{colors.emerald-verified}"
    rounded: "{rounded.md}"
    padding: "12px 20px"
---

# Design System: KlipChat

<!-- impeccable:design-map -->
Name: KlipChat
Colors: primary: lavender-action #C4B5FD; secondary: emerald-verified #6EE7B7; neutral: obsidian-ground #0B0B0E; surface: studio-surface #131317; light-primary: light-violet-action #5B21B6
Fonts: DM Sans (display, headline, title, body); JetBrains Mono (mono-spec)
Type sizes: display 3.625rem, headline 1.875rem, title 1.0625rem, body 0.9375rem, mono-spec 0.6875rem
Spacing: xs 8px, sm 16px, md 24px, lg 36px, xl 48px
Radius: sm 8px, md 12px, lg 16px, monitor 22px
North Star: "Obsidian Studio"
Rules:
- Dark-First Obsidian Hierarchy. Default to `#0B0B0E` ground, `#131317` floating cards, `#19191F` elevated controls, `#0E0E12` recessed inputs, and `1px solid rgba(255,255,255,0.08)` hairlines across every page (with crisp Alabaster Light mode available via Navbar toggle).
- Soft Lavender Action Discipline. Reserve `#C4B5FD` with `#111116` ink (WCAG AAA 10.8:1) on dark surfaces and `#5B21B6` with `#FFFFFF` ink on light surfaces exclusively for primary triggers and active selections.
- The No-Eyebrow Rule. Never place uppercase kicker labels above headings; use clean sentence-case `DM Sans` titles and restrained inline metadata.
- Emerald Verification States. Use translucent emerald banners (`rgba(16,185,129,0.10)` fill, `rgba(52,211,153,0.28)` border, `#6EE7B7` ink) for completed payments, live credits, and saved states.
Elevation:
- Card Depth: 0 18px 48px rgba(0, 0, 0, 0.42)
- Modal Depth: 0 28px 80px rgba(0, 0, 0, 0.72)
- Monitor Housing Shadow: 0 24px 60px rgba(0, 0, 0, 0.65)
Don't:
- Don't add neon glow halos, gradient text, heavy 2px borders, clapper stripes, or generic 3-column icon-card grids.
- Don't place eyebrows or kicker labels above headings, or render phone status bars/watermarks on preview/exported videos.
- Don't use sub-11px text (`text-[10px]`) or low-contrast grays below WCAG 2.1 AA.
Do:
- Do keep all marketing, studio, partner, legal, and `/thank-you` purchase confirmation surfaces unified on semantic `--kc-*` CSS variables so Dark and Light modes switch cleanly.
- Do self-host `DM Sans` and `JetBrains Mono` in `public/fonts/` and restrict `JetBrains Mono` (`tabular-nums`) to timecodes, prices, credit counts, and referral/script tokens.
- Do preserve the Twin-Pillar Studio layout (Controls rail left, side-by-side interactive chat + 9:16 live preview right) and 2-column Details + Order Summary layout on `/thank-you`.
Components (4): Primary Lavender Button, Secondary Hairline Button, Obsidian Surface Card, Emerald Verification Banner
Map: public/fonts/
Map: src/index.css
