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

<!-- impeccable:design-map -->
Name: KlipChat
Colors: primary: signal-blue-print #0060CC; secondary: clapper-violet #6B4EFF; neutral: table-obsidian #101114; primary: signal-blue-deep #004BA3; primary: signal-blue #0A84FF (+10 more in the sidecar)
Fonts: Archivo Black (display, headline, title); Archivo (body); JetBrains Mono (mono-spec)
Type sizes: display 4.5rem, headline 2.25rem, title 1.25rem, body 1rem, mono-spec 0.6875rem
Spacing: xs 8px, sm 16px, md 24px, lg 36px, xl 48px
Radius: none 0px, xs 4px, sm 6px, md 12px, monitor 22px
North Star: "The Clapper Call Sheet"
Rules:
- The Single Accent Rule. Reserve Signal Blue (`#0060CC` on print stock / `#0A84FF` on dark surfaces) exclusively for actionable triggers, active selections, and sender-role cues.
- The No-Eyebrow Rule. Never place decorative uppercase kicker labels above headings; inline step numbers (`01.`) or bottom-ruled spec metadata carry technical context cleanly.
Elevation:
- Slate Table Shadow & Rim: -1px 0 0 rgba(255,255,255,0.22), 1px 0 0 rgba(255,255,255,0.22), 0 1px 0 rgba(255,255,255,0.26), 0 28px 80px rgba(0,0,0,0.65)
- Monitor Housing Shadow: 0 24px 56px rgba(0, 0, 0, 0.65)
- Primary CTA Lift: 0 8px 22px rgba(0, 96, 204, 0.28)
Don't:
- Don't add purple/blue radial glows, gradient text, or generic 3-column icon-card grids on any surface.
- Don't combine thick directional borders (`border-t-2` / `border-b-2`) with large rounded corners on outer cards.
- Don't place eyebrows or kicker labels above headings, or hard offset shadows (`4px 4px 0`) on buttons.
- Don't use `#0A84FF` for small text on bone/white paper or white-text buttons (use `#0060CC` for WCAG 2.1 AA compliance), and never add user-facing TTS API key inputs.
Do:
- Do keep marketing and partner pages framed inside one continuous rim-lit `#F4F2EC` call sheet ruled by `2px solid #111214` dividers on the overhead-lit `#101114` editing table.
- Do keep `/studio` strictly dark-mode (`#101114` ground, `#15171E` panels) so 9:16 video contrast stays accurate while editing.
- Do restrict `JetBrains Mono` (`tabular-nums`) strictly to timecodes, production specs, code tokens, ballot codes/counts, and prices, keeping nav links and buttons in `Archivo`.
- Do self-host `Archivo Black`, `Archivo`, and `JetBrains Mono` in `public/fonts/` and label synthetic local poll tallies and local-only notes honestly.
Components (6): Navigation Header, Primary Action Button, Ink Navigation Button, Outline Secondary Button, Production Ballot Row, Featured Credit Slip
Map: public/fonts/
Map: src/index.css
Full: .impeccable/design-full.md (read a section when you need its detail)
