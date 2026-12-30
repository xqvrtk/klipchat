import type {
  ChatMessage,
  ChatTheme,
  ComputedTimeline,
  CustomThemeColors,
  StudioProject,
  TimelineMessageEvent,
} from '../types/klipchat';

export interface DrawableVideoFrame {
  drawWithFit: (
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    options: { fit: 'fill' | 'contain' | 'cover' },
  ) => void;
}

export interface RenderAssets {
  videoEl?: HTMLVideoElement | null;
  /** Optional hardware-decoded sequential frame (e.g. mediabunny VideoSample) for fast zero-seek export */
  bgSample?: DrawableVideoFrame | null;
  images: Map<string, HTMLImageElement>;
}

interface ThemeColors {
  cardBg: string;
  headerBg: string;
  headerBorder: string;
  headerText: string;
  headerSub: string;
  headerAccent: string;
  sentBg: string;
  sentBgEnd?: string;
  sentText: string;
  recvBg: string;
  recvText: string;
  metaText: string;
}

interface CachedBubbleBitmap {
  canvas: HTMLCanvasElement;
  bubbleW: number;
  bubbleH: number;
  padLeft: number;
  padRight: number;
  padBottom: number;
}

interface CachedTopChrome {
  canvas: HTMLCanvasElement;
  height: number;
}

/**
 * Offscreen canvas cache that pre-renders static chat chrome (status bar, header, avatars,
 * watermark pill) and individual wrapped text/photo bubbles once per unique signature.
 * Eliminates per-frame text wrapping, measureText(), ctx.filter, and shadowBlur stalls!
 */
export class CanvasLayerCache {
  private bubbles = new Map<string, CachedBubbleBitmap>();
  private topChrome = new Map<string, CachedTopChrome>();
  private watermark = new Map<string, HTMLCanvasElement>();
  private blurScratch: HTMLCanvasElement | null = null;
  private maxBubbleEntries = 180;

  clear(): void {
    this.bubbles.clear();
    this.topChrome.clear();
    this.watermark.clear();
  }

  getBlurScratch(w: number, h: number): HTMLCanvasElement {
    if (!this.blurScratch) {
      this.blurScratch = document.createElement('canvas');
    }
    if (this.blurScratch.width !== w || this.blurScratch.height !== h) {
      this.blurScratch.width = w;
      this.blurScratch.height = h;
    }
    return this.blurScratch;
  }

  getBubble(key: string, build: () => CachedBubbleBitmap): CachedBubbleBitmap {
    const hit = this.bubbles.get(key);
    if (hit) return hit;
    if (this.bubbles.size >= this.maxBubbleEntries) {
      // Evict oldest quarter cleanly
      let count = 0;
      for (const k of this.bubbles.keys()) {
        this.bubbles.delete(k);
        if (++count >= 45) break;
      }
    }
    const created = build();
    this.bubbles.set(key, created);
    return created;
  }

  getTopChrome(key: string, build: () => CachedTopChrome): CachedTopChrome {
    const hit = this.topChrome.get(key);
    if (hit) return hit;
    if (this.topChrome.size >= 24) this.topChrome.clear();
    const created = build();
    this.topChrome.set(key, created);
    return created;
  }

  getWatermark(key: string, build: () => HTMLCanvasElement): HTMLCanvasElement {
    const hit = this.watermark.get(key);
    if (hit) return hit;
    if (this.watermark.size >= 6) this.watermark.clear();
    const created = build();
    this.watermark.set(key, created);
    return created;
  }
}

const defaultSharedCache = new CanvasLayerCache();

function getThemeColors(theme: ChatTheme, isDark: boolean, custom?: CustomThemeColors): ThemeColors {
  if (theme === 'custom' && custom) {
    return {
      cardBg: custom.cardBg,
      headerBg: custom.headerBg,
      headerBorder: 'rgba(255,255,255,0.08)',
      headerText: '#FFFFFF',
      headerSub: 'rgba(255,255,255,0.68)',
      headerAccent: custom.sentBg,
      sentBg: custom.sentBg,
      sentText: custom.sentText,
      recvBg: custom.recvBg,
      recvText: custom.recvText,
      metaText: 'rgba(255,255,255,0.62)',
    };
  }

  if (theme === 'whatsapp') {
    return isDark
      ? {
          cardBg: '#0B141A',
          headerBg: '#1F2C34',
          headerBorder: 'rgba(255,255,255,0.06)',
          headerText: '#E9EDEF',
          headerSub: '#8696A0',
          headerAccent: '#00A884',
          sentBg: '#005C4B',
          sentText: '#E9EDEF',
          recvBg: '#202C33',
          recvText: '#E9EDEF',
          metaText: 'rgba(233,237,239,0.62)',
        }
      : {
          cardBg: '#EFEAE2',
          headerBg: '#008069',
          headerBorder: 'rgba(0,0,0,0.08)',
          headerText: '#FFFFFF',
          headerSub: 'rgba(255,255,255,0.82)',
          headerAccent: '#FFFFFF',
          sentBg: '#D9FDD3',
          sentText: '#111B21',
          recvBg: '#FFFFFF',
          recvText: '#111B21',
          metaText: 'rgba(17,27,33,0.52)',
        };
  }

  if (theme === 'instagram') {
    return isDark
      ? {
          cardBg: '#000000',
          headerBg: '#121212',
          headerBorder: 'rgba(255,255,255,0.08)',
          headerText: '#FFFFFF',
          headerSub: '#A8A8A8',
          headerAccent: '#FFFFFF',
          sentBg: '#7C3AED',
          sentBgEnd: '#2563EB',
          sentText: '#FFFFFF',
          recvBg: '#262626',
          recvText: '#FFFFFF',
          metaText: '#A8A8A8',
        }
      : {
          cardBg: '#FFFFFF',
          headerBg: '#FFFFFF',
          headerBorder: 'rgba(0,0,0,0.08)',
          headerText: '#0F172A',
          headerSub: '#64748B',
          headerAccent: '#0F172A',
          sentBg: '#7C3AED',
          sentBgEnd: '#2563EB',
          sentText: '#FFFFFF',
          recvBg: '#EFEFEF',
          recvText: '#0F172A',
          metaText: '#64748B',
        };
  }

  if (theme === 'snapchat') {
    return isDark
      ? {
          cardBg: '#121214',
          headerBg: '#18181B',
          headerBorder: 'rgba(255,255,255,0.08)',
          headerText: '#FFFFFF',
          headerSub: '#A1A1AA',
          headerAccent: '#FFFC00',
          sentBg: '#F23C57',
          sentText: '#FFFFFF',
          recvBg: '#0FADFF',
          recvText: '#FFFFFF',
          metaText: '#A1A1AA',
        }
      : {
          cardBg: '#FFFFFF',
          headerBg: '#FFFFFF',
          headerBorder: 'rgba(0,0,0,0.08)',
          headerText: '#111827',
          headerSub: '#6B7280',
          headerAccent: '#111827',
          sentBg: '#F23C57',
          sentText: '#111827',
          recvBg: '#0FADFF',
          recvText: '#111827',
          metaText: '#6B7280',
        };
  }

  return isDark
    ? {
        cardBg: '#050507',
        headerBg: '#18181B',
        headerBorder: 'rgba(255,255,255,0.06)',
        headerText: '#FFFFFF',
        headerSub: '#A1A1AA',
        headerAccent: '#0A84FF',
        sentBg: '#158BFF',
        sentText: '#FFFFFF',
        recvBg: '#262629',
        recvText: '#FFFFFF',
        metaText: '#8E8E93',
      }
    : {
        cardBg: '#FFFFFF',
        headerBg: '#F5F5F7',
        headerBorder: 'rgba(0,0,0,0.08)',
        headerText: '#000000',
        headerSub: '#6E6E73',
        headerAccent: '#007AFF',
        sentBg: '#007AFF',
        sentText: '#FFFFFF',
        recvBg: '#E9E9EB',
        recvText: '#000000',
        metaText: '#8E8E93',
      };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text.trim()) return [];
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function easeOutExpo(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

/**
 * Unified 9:16 HTML5 Canvas frame renderer with offscreen layer caching.
 * Zero ctx.filter or shadowBlur calls inside the render loop — silky smooth at 540x960 preview
 * and blazing fast at 1080p / 4K 60fps offline export.
 */
export function renderStudioFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: StudioProject,
  timeline: ComputedTimeline,
  timeSec: number,
  assets: RenderAssets,
  cache: CanvasLayerCache = defaultSharedCache,
  options?: { transparentBackground?: boolean },
): void {
  const s = w / 1080;
  const isDark = project.appearance === 'dark';
  const colors = getThemeColors(project.theme, isDark, project.customTheme);

  ctx.save();

  // 1. BACKGROUND LAYER (skip & clear transparently in live preview where native GPU <video> sits behind!)
  if (options?.transparentBackground) {
    ctx.clearRect(0, 0, w, h);
  } else {
    drawBackgroundLayer(ctx, w, h, project, timeSec, assets, cache);
  }

  // 2. ACTIVE THREAD, TRANSITION BANNER & PAGE EVENTS
  const activeRange =
    timeline.threadRanges.find((r) => timeSec >= r.startSec && timeSec < r.endSec) ??
    timeline.threadRanges[timeline.threadRanges.length - 1];

  if (!activeRange) {
    drawCachedWatermark(ctx, w, h, s, project.watermarkEnabled, cache);
    ctx.restore();
    return;
  }

  const thread = project.threads[activeRange.threadIndex];
  const isTransitionBanner =
    Boolean(thread?.transitionLabel) &&
    timeSec >= activeRange.startSec &&
    timeSec < activeRange.transitionBannerEndSec;

  if (isTransitionBanner && thread.transitionLabel) {
    const progress =
      (timeSec - activeRange.startSec) /
      Math.max(0.2, activeRange.transitionBannerEndSec - activeRange.startSec);
    drawTransitionBanner(ctx, w, h, s, thread.transitionLabel, progress);
    drawCachedWatermark(ctx, w, h, s, project.watermarkEnabled, cache);
    ctx.restore();
    return;
  }

  const threadEvents = timeline.events.filter((ev) => ev.threadIndex === activeRange.threadIndex);
  const startedEvents = threadEvents.filter((ev) => timeSec >= ev.typingStartSec);

  const typingEvent = startedEvents.find(
    (ev) => timeSec >= ev.typingStartSec && timeSec < ev.appearSec,
  );
  const visiblePool = startedEvents.filter((ev) => timeSec >= ev.appearSec);

  const latestEvent = typingEvent ?? visiblePool[visiblePool.length - 1];
  const currentPage = latestEvent ? latestEvent.pageIndex : 0;

  const pageVisibleEvents =
    project.overlayLayout === 'floating'
      ? visiblePool.filter((ev) => ev.pageIndex === currentPage)
      : visiblePool.slice(-9);

  const showHeader =
    project.overlayLayout === 'fullscreen'
      ? true
      : latestEvent
        ? latestEvent.showHeaderOnPage
        : true;

  // 3. DRAW CHAT OVERLAY USING CACHED TOP CHROME + CACHED BUBBLE BITMAPS
  drawChatOverlay(
    ctx,
    w,
    h,
    s,
    project,
    colors,
    thread.contactName,
    thread.avatarInitial,
    thread.avatarColor,
    thread.avatarUrl,
    showHeader,
    pageVisibleEvents,
    typingEvent,
    timeSec,
    assets,
    cache,
  );

  // 4. CACHED WATERMARK PILL
  drawCachedWatermark(ctx, w, h, s, project.watermarkEnabled, cache);

  ctx.restore();
}

function drawCleanMatteStage(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#13161F');
  grad.addColorStop(0.55, '#0C0E13');
  grad.addColorStop(1, '#08090D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function drawBackgroundLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: StudioProject,
  _timeSec: number,
  assets: RenderAssets,
  cache: CanvasLayerCache,
): void {
  const { background } = project;
  const bgSample = background.preset === 'custom' ? assets.bgSample : null;
  const videoEl = assets.videoEl;
  const useCustomVideo =
    !bgSample &&
    background.preset === 'custom' &&
    Boolean(videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0);
  const hasBgVisual = Boolean(bgSample) || useCustomVideo;

  if (bgSample && background.blurPx > 0) {
    const factor = Math.max(2, Math.min(18, Math.round(background.blurPx * 1.15)));
    const sw = Math.max(24, Math.round(w / factor));
    const sh = Math.max(42, Math.round(h / factor));
    const scratch = cache.getBlurScratch(sw, sh);
    const sctx = scratch.getContext('2d', { alpha: false });
    if (sctx) {
      bgSample.drawWithFit(sctx, { fit: 'cover' });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(scratch, 0, 0, w, h);
    }
  } else if (bgSample) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    bgSample.drawWithFit(ctx, { fit: 'cover' });
  } else if (useCustomVideo && videoEl && background.blurPx > 0) {
    // Fast GPU-friendly downsample-upsample blur instead of slow ctx.filter
    const factor = Math.max(2, Math.min(18, Math.round(background.blurPx * 1.15)));
    const sw = Math.max(24, Math.round(w / factor));
    const sh = Math.max(42, Math.round(h / factor));
    const scratch = cache.getBlurScratch(sw, sh);
    const sctx = scratch.getContext('2d', { alpha: false });
    if (sctx) {
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const scale = Math.max(sw / vw, sh / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      sctx.drawImage(videoEl, (sw - dw) / 2, (sh - dh) / 2, dw, dh);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(scratch, 0, 0, w, h);
    }
  } else if (useCustomVideo && videoEl) {
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(videoEl, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    drawCleanMatteStage(ctx, w, h);
  }

  if (background.dimOpacity > 0 && hasBgVisual) {
    ctx.fillStyle = `rgba(8, 10, 14, ${Math.min(0.85, background.dimOpacity)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawTransitionBanner(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  label: string,
  progress: number,
): void {
  const fade = progress < 0.18 ? progress / 0.18 : progress > 0.82 ? (1 - progress) / 0.18 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));

  ctx.font = `700 ${42 * s}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
  const textW = ctx.measureText(label.toUpperCase()).width;
  const pillW = Math.min(w * 0.84, textW + 104 * s);
  const pillH = 104 * s;
  const pillX = (w - pillW) / 2;
  const pillY = h * 0.28;

  ctx.fillStyle = 'rgba(13, 14, 18, 0.92)';
  roundRectPath(ctx, pillX, pillY, pillW, pillH, 28 * s);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.toUpperCase(), w / 2, pillY + pillH / 2);
  ctx.restore();
}

function buildBubbleOffscreen(params: {
  msg: ChatMessage;
  theme: ChatTheme;
  isDark: boolean;
  colors: ThemeColors;
  customRadius?: number;
  contactName: string;
  clockTime: string;
  isFloating: boolean;
  showTail: boolean;
  cardW: number;
  innerPadX: number;
  s: number;
  assets: RenderAssets;
}): CachedBubbleBitmap {
  const { msg, theme, colors, customRadius, contactName, clockTime, isFloating, showTail, cardW, innerPadX, s, assets } = params;
  const isSnap = theme === 'snapchat';
  const isSender = msg.role === 'sender';

  const fontSize = (isFloating ? 31 : 34) * s;
  const lineStep = fontSize * 1.28;
  const padX = (isFloating ? 26 : 30) * s;
  const padY = (isFloating ? 20 : 22) * s;
  const maxBubbleW = cardW - innerPadX * 2 - (isSnap ? 24 * s : 95 * s);

  const fontStr = `500 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Archivo", system-ui, sans-serif`;
  const canvas = document.createElement('canvas');
  const mctx = canvas.getContext('2d')!;
  mctx.font = fontStr;
  mctx.textBaseline = 'alphabetic';

  // Measure real glyph metrics in this browser/font so text sits optically dead-center inside every bubble
  const capMetrics = mctx.measureText('H');
  const descMetrics = mctx.measureText('gjpqy');
  const capAscent =
    capMetrics.actualBoundingBoxAscent > 0 ? capMetrics.actualBoundingBoxAscent : fontSize * 0.72;
  const descender =
    descMetrics.actualBoundingBoxDescent > 0 ? descMetrics.actualBoundingBoxDescent : fontSize * 0.22;
  const opticalDesc = descender * 0.35;

  const hasImg = Boolean(msg.imageUrl);
  const imgPad = 8 * s;
  const imgH = hasImg ? 235 * s : 0;
  const lines = wrapLines(mctx, msg.text, maxBubbleW - padX * 2);
  const maxLineW = lines.reduce((m, l) => Math.max(m, mctx.measureText(l).width), 0);

  const whatsappTailPad = theme === 'whatsapp' ? 76 * s : 0;
  let bubbleW = Math.max(
    hasImg ? Math.min(maxBubbleW, 380 * s) : 88 * s,
    Math.min(maxBubbleW, maxLineW + padX * 2 + whatsappTailPad),
  );
  if (isSnap) bubbleW = cardW - innerPadX * 2;

  const coreTextH = lines.length > 0 ? capAscent + opticalDesc + (lines.length - 1) * lineStep : 0;
  const textBlockH = lines.length > 0 ? Math.ceil(coreTextH + padY * 2) : 0;
  const snapLabelH = isSnap ? 30 * s : 0;
  const imgSectionH = hasImg ? imgH + imgPad * (lines.length > 0 ? 1 : 2) : 0;
  const bubbleH = snapLabelH + imgSectionH + (textBlockH || (hasImg ? 0 : Math.ceil(capAscent + padY * 2)));

  // Padding around bubble for tails so tails are never clipped
  const padLeft = Math.ceil(16 * s);
  const padRight = Math.ceil(16 * s);
  const padBottom = Math.ceil(8 * s);

  canvas.width = Math.ceil(bubbleW + padLeft + padRight);
  canvas.height = Math.ceil(bubbleH + padBottom);
  const ctx = canvas.getContext('2d')!;

  const x = padLeft;
  const y = 0;

  if (isSnap) {
    const barColor = isSender ? colors.sentBg : colors.recvBg;
    const label = isSender ? 'ME' : contactName.toUpperCase().slice(0, 18);

    ctx.fillStyle = barColor;
    ctx.font = `700 ${21 * s}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, x, y);

    const barY = y + 30 * s;
    const barH = Math.max(40 * s, bubbleH - 34 * s);
    ctx.fillStyle = barColor;
    roundRectPath(ctx, x, barY, 7 * s, barH, 4 * s);
    ctx.fill();

    let contentY = barY + 2 * s;
    const textX = x + 22 * s;

    if (hasImg && imgH > 0) {
      drawInlinePhoto(ctx, textX, contentY, 330 * s, imgH - 12 * s, 18 * s, msg, assets, s);
      contentY += imgH + 6 * s;
    }

    if (lines.length > 0) {
      ctx.fillStyle = colors.sentText;
      ctx.font = fontStr;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      const snapTextRegionH = Math.max(coreTextH, y + bubbleH - contentY);
      const firstBaselineY = contentY + (snapTextRegionH - coreTextH) / 2 + capAscent;
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], textX, firstBaselineY + i * lineStep);
      }
    }
  } else {
    const r = (theme === 'custom' && customRadius !== undefined ? customRadius : theme === 'instagram' ? 32 : theme === 'whatsapp' ? 20 : 28) * s;

    if (isSender && colors.sentBgEnd) {
      const g = ctx.createLinearGradient(x, y, x + bubbleW, y + bubbleH);
      g.addColorStop(0, colors.sentBg);
      g.addColorStop(1, colors.sentBgEnd);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = isSender ? colors.sentBg : colors.recvBg;
    }

    roundRectPath(ctx, x, y, bubbleW, bubbleH, r);
    ctx.fill();

    if (showTail && (theme === 'imessage' || theme === 'whatsapp')) {
      ctx.beginPath();
      if (isSender) {
        ctx.moveTo(x + bubbleW - 14 * s, y + bubbleH - 4 * s);
        ctx.quadraticCurveTo(x + bubbleW + 8 * s, y + bubbleH + 2 * s, x + bubbleW + 12 * s, y + bubbleH + 2 * s);
        ctx.quadraticCurveTo(x + bubbleW + 2 * s, y + bubbleH - 12 * s, x + bubbleW, y + bubbleH - 22 * s);
        ctx.closePath();
      } else {
        ctx.moveTo(x + 14 * s, y + bubbleH - 4 * s);
        ctx.quadraticCurveTo(x - 8 * s, y + bubbleH + 2 * s, x - 12 * s, y + bubbleH + 2 * s);
        ctx.quadraticCurveTo(x - 2 * s, y + bubbleH - 12 * s, x, y + bubbleH - 22 * s);
        ctx.closePath();
      }
      ctx.fill();
    }

    let contentY = y;
    if (hasImg && imgH > 0) {
      drawInlinePhoto(ctx, x + imgPad, y + imgPad, bubbleW - imgPad * 2, imgH, r - 6 * s, msg, assets, s);
      contentY = y + imgPad + imgH;
    }

    if (lines.length > 0) {
      ctx.fillStyle = isSender ? colors.sentText : colors.recvText;
      ctx.font = fontStr;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Optically center the text block vertically within the text region of the bubble
      const textRegionH = Math.max(coreTextH, y + bubbleH - contentY);
      const firstBaselineY = contentY + (textRegionH - coreTextH) / 2 + capAscent;
      // Center single short lines horizontally inside min-width pills (keep left alignment for multi-line & WhatsApp)
      const isShortSingleLine =
        lines.length === 1 && theme !== 'whatsapp' && !hasImg && maxLineW + padX * 2 < bubbleW;
      const textX = isShortSingleLine ? x + (bubbleW - maxLineW) / 2 : x + padX;

      for (let li = 0; li < lines.length; li++) {
        ctx.fillText(lines[li], textX, firstBaselineY + li * lineStep);
      }
    }

    if (theme === 'whatsapp') {
      ctx.fillStyle = colors.metaText;
      ctx.font = `500 ${19 * s}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      const stampX = x + bubbleW - (isSender ? 44 * s : 18 * s);
      ctx.fillText(clockTime, stampX, y + bubbleH - 10 * s);

      if (isSender) {
        ctx.strokeStyle = '#53BDEB';
        ctx.lineWidth = 2.6 * s;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const cx = x + bubbleW - 32 * s;
        const cy = y + bubbleH - 18 * s;
        ctx.beginPath();
        ctx.moveTo(cx - 6 * s, cy);
        ctx.lineTo(cx - 1 * s, cy + 5 * s);
        ctx.lineTo(cx + 8 * s, cy - 6 * s);
        ctx.moveTo(cx + 2 * s, cy);
        ctx.lineTo(cx + 7 * s, cy + 5 * s);
        ctx.lineTo(cx + 16 * s, cy - 6 * s);
        ctx.stroke();
      }
    }
  }

  return { canvas, bubbleW, bubbleH, padLeft, padRight, padBottom };
}

function drawChatOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  project: StudioProject,
  colors: ThemeColors,
  contactName: string,
  avatarInitial: string,
  avatarColor: string,
  avatarUrl: string | undefined,
  showHeader: boolean,
  events: TimelineMessageEvent[],
  typingEvent: TimelineMessageEvent | undefined,
  timeSec: number,
  assets: RenderAssets,
  cache: CanvasLayerCache,
): void {
  const isFloating = project.overlayLayout === 'floating';
  const isSnap = project.theme === 'snapchat';

  const cardX = isFloating ? w * 0.095 : 0;
  const cardW = isFloating ? w * 0.81 : w;
  const cardTopY = isFloating ? h * 0.125 : 0;
  const cardRadius = isFloating ? 38 * s : 0;
  const innerPadX = (isFloating ? 30 : 34) * s;

  const headerH = showHeader ? (project.theme === 'imessage' ? 160 * s : 120 * s) : 0;
  const topChromeH = headerH;
  const typingH = typingEvent ? 68 * s : 0;
  const msgGap = (isSnap ? 22 : 16) * s;
  const bodyPadTop = (showHeader ? 24 : 26) * s;
  const bodyPadBot = 28 * s;

  // Fetch/build cached offscreen bitmaps for every visible bubble on this page
  const clockTime = '9:41';
  const renderedBubbles = events.map((ev, i) => {
    const nextSameRole = i + 1 < events.length && events[i + 1].message.role === ev.message.role;
    const showTail = !nextSameRole;
    const imgObj = ev.message.imageUrl ? assets.images.get(ev.message.imageUrl) : undefined;
    const imgReady = imgObj && imgObj.complete && imgObj.naturalWidth > 0 ? '1' : '0';

    const customSig =
      project.theme === 'custom' && project.customTheme
        ? `${project.customTheme.cardBg}:${project.customTheme.sentBg}:${project.customTheme.sentText}:${project.customTheme.recvBg}:${project.customTheme.recvText}:${project.customTheme.bubbleRadius}`
        : '';

    const key = [
      w,
      project.theme,
      project.appearance,
      project.overlayLayout,
      customSig,
      ev.message.id,
      ev.message.role,
      ev.message.text,
      ev.message.imageUrl ?? '',
      ev.message.imageLabel ?? '',
      imgReady,
      showTail ? '1' : '0',
      isSnap ? contactName : '',
      project.theme === 'whatsapp' ? clockTime : '',
    ].join('|');

    const bmp = cache.getBubble(key, () =>
      buildBubbleOffscreen({
        msg: ev.message,
        theme: project.theme,
        isDark: project.appearance === 'dark',
        colors,
        customRadius: project.customTheme?.bubbleRadius,
        contactName,
        clockTime,
        isFloating,
        showTail,
        cardW,
        innerPadX,
        s,
        assets,
      }),
    );

    return { ev, bmp };
  });

  const contentH =
    renderedBubbles.reduce((acc, item) => acc + item.bmp.bubbleH, 0) +
    Math.max(0, renderedBubbles.length - 1) * msgGap +
    (typingEvent ? typingH + (renderedBubbles.length > 0 ? msgGap : 0) : 0);

  const naturalCardH = topChromeH + bodyPadTop + Math.max(64 * s, contentH) + bodyPadBot;
  const cardH = isFloating ? Math.min(h * 0.74, naturalCardH) : h - cardTopY;

  ctx.save();

  // Lightweight zero-blur elevation backing (replaces heavy per-frame shadowBlur!)
  if (isFloating) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    roundRectPath(ctx, cardX - 6 * s, cardTopY + 12 * s, cardW + 12 * s, cardH + 10 * s, cardRadius + 4 * s);
    ctx.fill();
  }

  // Card body background
  ctx.fillStyle = colors.cardBg;
  ctx.globalAlpha = isFloating ? 0.96 : 1;
  roundRectPath(ctx, cardX, cardTopY, cardW, cardH, cardRadius);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Clip everything inside rounded card bounds
  ctx.save();
  roundRectPath(ctx, cardX, cardTopY, cardW, cardH, cardRadius);
  ctx.clip();

  // Cached Top Header (contact header + avatar)
  if (topChromeH > 0) {
    const avImg = avatarUrl ? assets.images.get(avatarUrl) : undefined;
    const avReady = avImg && avImg.complete && avImg.naturalWidth > 0 ? '1' : '0';
    const chromeKey = [
      w,
      project.theme,
      project.appearance,
      project.overlayLayout,
      project.theme === 'custom' ? `${project.customTheme?.headerBg ?? ''}:${project.customTheme?.sentBg ?? ''}` : '',
      contactName,
      avatarInitial,
      avatarColor,
      avatarUrl ?? '',
      avReady,
    ].join('|');

    const topBmp = cache.getTopChrome(chromeKey, () => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(cardW);
      c.height = Math.ceil(topChromeH + 2 * s);
      const tctx = c.getContext('2d')!;

      drawChatHeader(
        tctx,
        0,
        0,
        cardW,
        headerH,
        s,
        project.theme,
        colors,
        contactName,
        avatarInitial,
        avatarColor,
        avatarUrl,
        assets,
      );
      return { canvas: c, height: topChromeH };
    });

    ctx.drawImage(topBmp.canvas, cardX, cardTopY);
  }

  // Blit cached message bubbles with crisp pop-in animation
  let cursorY = cardTopY + topChromeH + bodyPadTop;
  const availableBodyH = cardH - topChromeH - bodyPadTop - bodyPadBot;
  if (contentH > availableBodyH) {
    cursorY -= contentH - availableBodyH;
  }

  for (let i = 0; i < renderedBubbles.length; i++) {
    const { ev, bmp } = renderedBubbles[i];
    const isOpeningHook = ev.threadIndex === 0 && ev.messageIndex === 0;
    const age = Math.max(0, timeSec - ev.appearSec);
    const anim = isOpeningHook || age >= 0.22 ? 1 : easeOutExpo(age / 0.22);
    const offsetY = anim === 1 ? 0 : (1 - anim) * 18 * s;

    const isSender = ev.message.role === 'sender';
    const bx = isSnap
      ? cardX + innerPadX
      : isSender
        ? cardX + cardW - innerPadX - bmp.bubbleW
        : cardX + innerPadX;

    if (anim < 1) {
      ctx.save();
      ctx.globalAlpha = anim;
      ctx.drawImage(bmp.canvas, bx - bmp.padLeft, cursorY + offsetY);
      ctx.restore();
    } else {
      ctx.drawImage(bmp.canvas, bx - bmp.padLeft, cursorY);
    }

    cursorY += bmp.bubbleH + msgGap;
  }

  // Animated typing indicator bubble
  if (typingEvent) {
    const isSenderTyping = typingEvent.message.role === 'sender';
    const tbW = 114 * s;
    const tbH = 62 * s;
    const tbx = isSenderTyping ? cardX + cardW - innerPadX - tbW : cardX + innerPadX;
    drawTypingBubble(ctx, tbx, cursorY, tbW, tbH, s, colors, isSenderTyping, timeSec);
  }

  ctx.restore();

  if (isFloating) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2 * s;
    roundRectPath(ctx, cardX, cardTopY, cardW, cardH, cardRadius);
    ctx.stroke();
  }

  ctx.restore();
}

function drawChatHeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  s: number,
  theme: ChatTheme,
  colors: ThemeColors,
  contactName: string,
  avatarInitial: string,
  avatarColor: string,
  avatarUrl: string | undefined,
  assets: RenderAssets,
): void {
  ctx.fillStyle = colors.headerBg;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = colors.headerBorder;
  ctx.fillRect(x, y + h - 2 * s, w, 2 * s);

  const avatarImg = avatarUrl ? assets.images.get(avatarUrl) : undefined;

  if (theme === 'imessage') {
    const midY = y + h * 0.44;
    ctx.strokeStyle = colors.headerAccent;
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 56 * s, midY - 18 * s);
    ctx.lineTo(x + 36 * s, midY);
    ctx.lineTo(x + 56 * s, midY + 18 * s);
    ctx.stroke();

    const camX = x + w - 92 * s;
    const camY = midY - 15 * s;
    ctx.lineWidth = 3.6 * s;
    roundRectPath(ctx, camX, camY, 40 * s, 30 * s, 7 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(camX + 42 * s, camY + 9 * s);
    ctx.lineTo(camX + 55 * s, camY + 2 * s);
    ctx.lineTo(camX + 55 * s, camY + 28 * s);
    ctx.lineTo(camX + 42 * s, camY + 21 * s);
    ctx.closePath();
    ctx.stroke();

    const avR = 37 * s;
    const avX = x + w / 2;
    const avY = y + 54 * s;
    drawAvatarCircle(ctx, avX, avY, avR, avatarInitial, avatarColor, avatarImg);

    ctx.fillStyle = colors.headerText;
    ctx.font = `600 ${26 * s}px -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${contactName} ›`, avX, y + h - 28 * s);
    return;
  }

  const cy = y + h / 2;
  ctx.strokeStyle = colors.headerText;
  ctx.lineWidth = 4.5 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 48 * s, cy - 14 * s);
  ctx.lineTo(x + 32 * s, cy);
  ctx.lineTo(x + 48 * s, cy + 14 * s);
  ctx.stroke();

  const avR = 31 * s;
  const avX = x + 104 * s;
  if (theme === 'instagram') {
    const ring = ctx.createLinearGradient(avX - avR, cy - avR, avX + avR, cy + avR);
    ring.addColorStop(0, '#F59E0B');
    ring.addColorStop(0.5, '#EC4899');
    ring.addColorStop(1, '#8B5CF6');
    ctx.strokeStyle = ring;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(avX, cy, avR + 5 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawAvatarCircle(ctx, avX, cy, avR, avatarInitial, avatarColor, avatarImg);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colors.headerText;
  ctx.font = `600 ${30 * s}px "Plus Jakarta Sans", -apple-system, sans-serif`;
  ctx.fillText(contactName, avX + avR + 22 * s, cy - 12 * s);

  const subText =
    theme === 'whatsapp'
      ? 'online'
      : theme === 'instagram'
        ? 'Active now'
        : theme === 'custom'
          ? 'Direct message'
          : 'Snapchat';
  ctx.fillStyle = colors.headerSub;
  ctx.font = `500 ${21 * s}px "Plus Jakarta Sans", -apple-system, sans-serif`;
  ctx.fillText(subText, avX + avR + 22 * s, cy + 18 * s);

  const camX = x + w - 90 * s;
  ctx.strokeStyle = colors.headerText;
  ctx.lineWidth = 3.5 * s;
  roundRectPath(ctx, camX, cy - 14 * s, 36 * s, 28 * s, 6 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(camX + 38 * s, cy - 6 * s);
  ctx.lineTo(camX + 50 * s, cy - 12 * s);
  ctx.lineTo(camX + 50 * s, cy + 12 * s);
  ctx.lineTo(camX + 38 * s, cy + 6 * s);
  ctx.closePath();
  ctx.stroke();
}

function drawAvatarCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  initial: string,
  color: string,
  img: HTMLImageElement | undefined,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = color || '#7A7A80';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${r * 0.92}px -apple-system, BlinkMacSystemFont, "Archivo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const label = initial || 'C';
    const m = ctx.measureText(label);
    const capH = m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : r * 0.65;
    ctx.fillText(label, cx, cy + capH / 2);
  }
  ctx.restore();
}

function drawInlinePhoto(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  msg: ChatMessage,
  assets: RenderAssets,
  s: number,
): void {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, Math.max(10 * s, radius));
  ctx.clip();

  const img = msg.imageUrl ? assets.images.get(msg.imageUrl) : undefined;
  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.55, '#334155');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.34, y + h * 0.45);
    ctx.lineTo(x + w * 0.62, y + h * 0.72);
    ctx.lineTo(x + w * 0.82, y + h * 0.52);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x + w * 0.72, y + h * 0.28, 22 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(x, y + h - 46 * s, w, 46 * s);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `600 ${21 * s}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`IMG • ${msg.imageLabel || 'Attachment'}`, x + 16 * s, y + h - 23 * s);
  }
  ctx.restore();
}

function drawTypingBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  s: number,
  colors: ThemeColors,
  isSender: boolean,
  timeSec: number,
): void {
  ctx.save();
  ctx.fillStyle = isSender ? colors.sentBg : colors.recvBg;
  roundRectPath(ctx, x, y, w, h, 26 * s);
  ctx.fill();

  for (let i = 0; i < 3; i++) {
    const phase = (timeSec * 5.2 - i * 0.65) % (Math.PI * 2);
    const bounce = Math.max(0, Math.sin(phase));
    const dotX = x + w * 0.28 + i * (w * 0.22);
    const dotY = y + h * 0.52 - bounce * 7 * s;
    ctx.fillStyle = isSender ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.68)';
    ctx.globalAlpha = 0.45 + bounce * 0.55;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCachedWatermark(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  enabled: boolean,
  cache: CanvasLayerCache,
): void {
  if (!enabled) return;

  const wm = cache.getWatermark(`wm:${w}`, () => {
    const label = 'made with KlipChat';
    const c = document.createElement('canvas');
    const tmp = c.getContext('2d')!;
    tmp.font = `600 ${24 * s}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
    const tw = tmp.measureText(label).width;
    const pillW = Math.ceil(tw + 48 * s);
    const pillH = Math.ceil(52 * s);
    c.width = pillW + 4;
    c.height = pillH + 4;
    const g = c.getContext('2d')!;

    g.fillStyle = 'rgba(13, 14, 18, 0.72)';
    roundRectPath(g, 2, 2, pillW, pillH, 26 * s);
    g.fill();

    g.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    g.lineWidth = 1.8 * s;
    g.stroke();

    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.font = `600 ${24 * s}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, c.width / 2, c.height / 2 + 1 * s);
    return c;
  });

  ctx.drawImage(wm, (w - wm.width) / 2, h * 0.91);
}
