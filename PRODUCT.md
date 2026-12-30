# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Solo and faceless YouTube Shorts, TikTok, and Instagram Reels creators producing high-retention 9:16 vertical texting-story videos (2–3 uploads per day) on desktop and mobile browsers, including Linux (Zen/Firefox), macOS, Windows, and mobile Chrome/Safari.

## Product Purpose

KlipChat turns raw texting-story scripts into upload-ready 9:16 60fps videos directly inside the browser in under a minute—combining authentic messenger UIs, multi-chat cuts, inline photo drops, built-in zero-setup neural voiceovers, pop SFX, volume-ducked music, and looping gameplay/parkour backgrounds with zero server rendering costs and zero subscription lock-in.

## Positioning

- **Zero user API keys:** Built-in Microsoft Edge Neural TTS proxy (`/api/tts`) with 8 curated voices and 3-tier client/IndexedDB caching works out of the box—creators never paste ElevenLabs or OpenAI keys.
- **Zero render waitlists & zero subscriptions:** Deterministic client-side WebCodecs + `mp4-muxer` + `OfflineAudioContext` rendering (with automatic cross-browser fallback) keeps margins near 100% and charges only via non-expiring one-time credit packs deducted strictly when an export finishes.
- **Built-in creator growth loops:** A clean, high-signal feature-request poll that rewards signed-in creators with +1 free export credit (enforced one-time in Supabase), plus an automatic 20% commission `?ref=CODE` partner system.

## Operating Context

Creators paste LLM-drafted scripts (`A:` / `B:` / `[CHAT: Mom]` / `[IMG: photo.jpg]`) or compose line-by-line in a split-screen browser studio, drop in local vertical gameplay/Minecraft parkour clips, preview at 30fps with instant neural audio, and export 1080p/4K @ 60fps MP4s ready to cross-post to Shorts, TikTok, and Reels.

## Capabilities and Constraints

- **Stack:** Vite + React 19 + TypeScript + Tailwind CSS v4 frontend; Supabase Auth + Postgres (`profiles`, `credit_transactions`, `poll_votes`, `referrals`, `referral_commissions`, `projects`) + Edge Functions (`payment-webhook`, `tts`); modular checkout hooks ready for Stripe, LemonSqueezy, or Paystack.
- **Confirmed Studio features:** Dual script input (manual builder + Smart Script Paste), 4 pixel-accurate messenger themes (iMessage, WhatsApp, Instagram DM, Snapchat in Dark/Light), multi-chat switching with transition banners, inline photo drops, 8 built-in neural voices, send/receive SFX, background music with voiceover ducking, looping motion presets + custom `.mp4`/`.webm` video backgrounds, and 1080p/4K @ 60fps client-side export.
- **Temporary constraint:** Watermark is completely disabled/removed for now across previews and exports.
- **Status bar constraint:** Phone top bezel and status bar (time, Wi-Fi, signal, battery) are intentionally omitted from the chat overlay to keep vertical framing clean and focused on the bubbles and gameplay.
- **Open decisions:** Final production credit-pack prices/counts and choice of primary payment processor (Stripe / LemonSqueezy / Paystack) remain editable before live launch.

## Brand Commitments

- **Name:** KlipChat
- **Logo:** Confirmed Concept #1 — *The Clapper-Bubble* (`src/components/KlipChatLogo.tsx` and `public/favicon.svg`): crisp white rounded speech bubble with subtle silver edge and an angled open film clapperboard top in electric blue (`#0A84FF`) to violet (`#7C5CFF`), paired with the `KlipChat` wordmark.
- **Dark-mode working studio:** The Studio editor operates in dark mode for extended creator sessions and clean video preview contrast.

## Evidence on Hand

- Live working Studio application (`/studio`), shared 9:16 HTML5 Canvas renderer (`src/lib/renderer.ts`), ref-driven 30fps preview (`src/components/studio/LivePreviewCanvas.tsx`), WebCodecs + `mp4-muxer` + `OfflineAudioContext` exporter (`src/lib/exporter.ts`), and live-verified `/api/tts` Edge Neural TTS proxy (`server/ttsMiddleware.ts`).
- Complete Supabase SQL schema (`supabase/schema.sql`) and Deno Edge Functions (`supabase/functions/payment-webhook/index.ts`, `supabase/functions/tts/index.ts`).
- Creator owns a real 1-hour Minecraft parkour video to slice into vertical 9:16 background clips (`ffmpeg` installed locally).
- **Absences not to fabricate:** No live paying customer testimonials, no fabricated revenue/creator counts, no fake press logos. Poll totals use clearly synthetic local seed counts when Supabase is unconnected.

## Product Principles

1. **Zero setup friction:** A creator should play a voiced texting story within 5 seconds of landing—no API keys, no installs, no paywall before trying the editor.
2. **Preview equals export:** One shared canvas renderer and one audio mix guarantee what creators dial in is exactly what renders at 60fps.
3. **Honest utility over hype:** Real controls, real timing, real pricing—never fake urgency, generic SaaS fluff, or bloated UI chrome.
4. **Own the creator workflow:** Every feature (smart script paste, multi-chat cuts, gameplay clipping/start-offset, built-in voices) exists to cut daily Short production under 60 seconds.

## Accessibility & Inclusion

WCAG 2.1 AA contrast, full keyboard operability and visible focus indicators, semantic HTML/ARIA tabs and dialogs, and responsive usability across desktop and mobile viewports.
