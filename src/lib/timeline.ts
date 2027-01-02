import type {
  ComputedTimeline,
  StudioProject,
  TimelineMessageEvent,
} from '../types/klipchat';

/**
 * Estimates spoken/readable duration for a chat bubble when live TTS buffers
 * aren't measured yet. Tuned to match fast-paced Shorts retention pacing (~165 WPM).
 */
export function estimateMessageDurationSec(
  text: string,
  hasImage: boolean,
  baseDelaySec: number,
  secPerChar: number,
  voiceRate = 1.0,
  minFloor = 0.95,
): number {
  const cleanLen = text.trim().length;
  const textSec =
    cleanLen > 0 ? Math.max(minFloor * 0.78, baseDelaySec + cleanLen * secPerChar) / Math.max(0.7, voiceRate) : 0;
  const imageBonus = hasImage ? (minFloor < 0.8 ? 0.65 : 1.15) : 0;
  return Math.max(minFloor, textSec + imageBonus);
}

/**
 * Deterministically maps all multi-chat threads & messages onto a single linear timeline.
 * Handles viral floating-card pagination (page 0 shows contact header, continuation pages
 * clear cleanly so the lower half stays open for gameplay, and switching threads restores header).
 */
export function getPaceMultiplier(pace: StudioProject['timing']['pace'] = 'normal'): number {
  if (pace === 'turbo') return 0.42;
  if (pace === 'very-fast') return 0.54;
  if (pace === 'fast') return 0.72;
  return 1.0;
}

export function computeTimeline(
  project: StudioProject,
  measuredDurations?: Record<string, number>,
): ComputedTimeline {
  const events: TimelineMessageEvent[] = [];
  const threadRanges: ComputedTimeline['threadRanges'] = [];
  const { timing, audio } = project;
  const isTurbo = timing.pace === 'turbo';
  const isCompact = Boolean(project.compactCard && project.overlayLayout === 'floating');
  const paceMult = getPaceMultiplier(timing.pace);
  const maxPerPage = Math.max(2, Math.min(8, timing.maxBubblesPerPage));

  let cursorSec = 0; // Immediate 0:00 hook bubble (no empty opening frame!)

  project.threads.forEach((thread, threadIndex) => {
    if (thread.messages.length === 0) return;

    const threadStartSec = cursorSec;

    if (threadIndex > 0) {
      const pause = isTurbo ? 0.16 : Math.max(0.2, Math.min(0.55, timing.chatSwitchPauseSec * 0.35 * paceMult));
      cursorSec += pause;
    }

    let pageIndex = 0;
    let weightOnPage = 0;
    let countOnPage = 0;

    thread.messages.forEach((msg, messageIndex) => {
      // Visual height weight so tall messages / full portrait inline images paginate early cleanly
      const lineEstimate = Math.max(1, Math.ceil(msg.text.length / 26));
      const visualWeight = (msg.imageUrl ? 3.8 : 0) + 0.85 + lineEstimate * 0.45;
      const effectiveMaxPerPage = isCompact ? (pageIndex === 0 ? Math.min(maxPerPage, 4) : Math.min(maxPerPage, 3)) : maxPerPage;
      const pageCapacity = isCompact ? effectiveMaxPerPage + 0.5 : pageIndex === 0 ? maxPerPage : maxPerPage + 0.6;
      const photoForcesFreshPage =
        Boolean(msg.imageUrl) && countOnPage > 0 && (isCompact || countOnPage >= 2);

      if (
        photoForcesFreshPage ||
        (countOnPage > 0 && (countOnPage >= effectiveMaxPerPage || weightOnPage + visualWeight > pageCapacity + 1.4))
      ) {
        pageIndex += 1;
        weightOnPage = 0;
        countOnPage = 0;
      }

      const isFirstOnPage = countOnPage === 0;
      const showHeaderOnPage = pageIndex === 0;

      // Extra pre-delay if author specified one (scaled by pace)
      if (msg.delaySec !== undefined && msg.delaySec > 0) {
        cursorSec += msg.delaySec * paceMult;
      }

      const shouldType =
        msg.showTyping === true ||
        (!isTurbo &&
          msg.showTyping !== false &&
          ((timing.typingMode === 'receiver' && msg.role === 'receiver') ||
            timing.typingMode === 'both'));

      // Don't show typing indicator on the very first message of the video (instant hook at 0:00!)
      const effectiveTyping =
        shouldType && !(threadIndex === 0 && messageIndex === 0) ? timing.typingDurationSec * paceMult : 0;

      const typingStartSec = cursorSec;
      const appearSec = cursorSec + effectiveTyping;

      // Voices ALWAYS play to the end when measured; unvoiced holds compress by pace!
      const measured = measuredDurations?.[msg.id];
      const voiceDurationSec =
        measured !== undefined && measured > 0.25
          ? measured
          : estimateMessageDurationSec(
              msg.text,
              Boolean(msg.imageUrl),
              timing.baseDelaySec * paceMult,
              timing.secPerChar * (isTurbo ? 0.68 : paceMult),
              audio.voiceRate,
              isTurbo ? 0.58 : 0.95,
            );

      const postHold =
        msg.holdSec !== undefined ? msg.holdSec * paceMult : isTurbo ? 0.05 : 0.22 * paceMult;
      const endSec = appearSec + voiceDurationSec + postHold;

      events.push({
        threadIndex,
        threadId: thread.id,
        messageIndex,
        message: msg,
        pageIndex,
        isFirstOnPage,
        showHeaderOnPage,
        typingStartSec,
        appearSec,
        endSec,
        voiceDurationSec,
      });

      cursorSec = endSec;
      weightOnPage += visualWeight;
      countOnPage += 1;
    });

    threadRanges.push({
      threadIndex,
      threadId: thread.id,
      startSec: threadStartSec,
      endSec: cursorSec,
    });
  });

  // Slight dramatic beat at the very end so final punchline lands cleanly
  const totalDurationSec = Math.max(1.5, cursorSec + 0.65);

  return {
    events,
    threadRanges,
    totalDurationSec,
  };
}
