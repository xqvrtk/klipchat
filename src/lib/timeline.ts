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
): number {
  const cleanLen = text.trim().length;
  const textSec = cleanLen > 0 ? Math.max(0.75, baseDelaySec + cleanLen * secPerChar) / Math.max(0.7, voiceRate) : 0;
  const imageBonus = hasImage ? 1.15 : 0;
  return Math.max(0.95, textSec + imageBonus);
}

/**
 * Deterministically maps all multi-chat threads & messages onto a single linear timeline.
 * Handles viral floating-card pagination (page 0 shows contact header, continuation pages
 * clear cleanly so the lower half stays open for gameplay, and switching threads restores header).
 */
export function getPaceMultiplier(pace: StudioProject['timing']['pace'] = 'normal'): number {
  if (pace === 'very-fast') return 0.5;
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
  const paceMult = getPaceMultiplier(timing.pace);
  const maxPerPage = Math.max(3, Math.min(8, timing.maxBubblesPerPage));

  let cursorSec = 0; // Immediate 0:00 hook bubble (no empty opening frame!)

  project.threads.forEach((thread, threadIndex) => {
    if (thread.messages.length === 0) return;

    const threadStartSec = cursorSec;
    let transitionBannerEndSec = threadStartSec;

    if (threadIndex > 0) {
      const pause = Math.max(0.25, timing.chatSwitchPauseSec * paceMult);
      transitionBannerEndSec = thread.transitionLabel ? cursorSec + pause : cursorSec + pause * 0.4;
      cursorSec = transitionBannerEndSec;
    } else if (thread.transitionLabel) {
      transitionBannerEndSec = cursorSec + 0.9 * paceMult;
      cursorSec = transitionBannerEndSec;
    }

    let pageIndex = 0;
    let weightOnPage = 0;
    let countOnPage = 0;

    thread.messages.forEach((msg, messageIndex) => {
      // Visual height weight so tall messages / inline images paginate early cleanly
      const lineEstimate = Math.max(1, Math.ceil(msg.text.length / 26));
      const visualWeight = (msg.imageUrl ? 2.6 : 0) + 0.85 + lineEstimate * 0.45;
      const pageCapacity = pageIndex === 0 ? maxPerPage : maxPerPage + 0.6;

      if (countOnPage > 0 && (countOnPage >= maxPerPage || weightOnPage + visualWeight > pageCapacity + 1.4)) {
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
        (msg.showTyping !== false &&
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
              timing.secPerChar * paceMult,
              audio.voiceRate,
            );

      const postHold = (msg.holdSec !== undefined ? msg.holdSec : 0.22) * paceMult;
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
      transitionBannerEndSec,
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
