import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ClipboardPaste,
  Copy,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquarePlus,
  Mic,
  Play,
  Send,
  Smile,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import {
  CURATED_VOICES,
  DEFAULT_CUSTOM_THEME,
  KLIPCHAT_AI_SCRIPT_PROMPT,
  SAMPLE_SCRIPTS,
  VIRAL_SFX_STINGERS,
} from '../../data/presets';
import { previewBuiltInVoice, previewSfx } from '../../lib/audioEngine';
import { detectMessageMood, MASCOT_MOOD_OPTIONS } from '../../lib/expressions';
import { parseSmartScript, serializeThreadsToScript } from '../../lib/scriptParser';
import {
  analyzeVoiceLine,
  getLoadedUserVoices,
  getVoiceShortLabel,
  resolveEventVoice,
} from '../../lib/ttsCache';
import type {
  ChatMessage,
  MascotMood,
  MessageSfxId,
  SenderRole,
  VoiceToneOverride,
} from '../../types/klipchat';

export type CenterEditorMode = 'chat' | 'script';

interface InteractiveChatEditorProps {
  mode: CenterEditorMode;
  onModeChange: (mode: CenterEditorMode) => void;
  onStartTutorial?: () => void;
  onBubbleSelected?: () => void;
}

export function InteractiveChatEditor({
  mode,
  onModeChange,
  onStartTutorial,
  onBubbleSelected,
}: InteractiveChatEditorProps) {
  const {
    project,
    timeline,
    activeThread,
    setCurrentTimeSec,
    setIsPlaying,
    addMessage,
    insertMessageAt,
    updateMessage,
    deleteMessage,
    moveMessage,
    replaceAllThreads,
    registerImageUrl,
    updateProject,
  } = useStudio();

  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [composerRole, setComposerRole] = useState<SenderRole>('sender');
  const [composerText, setComposerText] = useState('');
  const [rawScript, setRawScript] = useState(() => serializeThreadsToScript(project.threads));
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);
  const [showAiPrompt, setShowAiPrompt] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);
  const [testingMsgId, setTestingMsgId] = useState<string | null>(null);

  const userVoices = useMemo(() => getLoadedUserVoices(), [selectedMsgId]);
  const activeThreadIndex = Math.max(
    0,
    project.threads.findIndex((t) => t.id === activeThread.id),
  );

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const selectedInputRef = useRef<HTMLTextAreaElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const composerFormRef = useRef<HTMLFormElement | null>(null);

  const autoResizeTextarea = (el: HTMLTextAreaElement | null, maxPx: number) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxPx)}px`;
  };

  useEffect(() => {
    if (mode === 'script') {
      setRawScript(serializeThreadsToScript(project.threads));
    }
  }, [mode, project.threads]);

  useEffect(() => {
    if (selectedMsgId && !activeThread.messages.some((m) => m.id === selectedMsgId)) {
      setSelectedMsgId(null);
    }
  }, [activeThread.id, activeThread.messages, selectedMsgId]);

  const selectedIndex = activeThread.messages.findIndex((m) => m.id === selectedMsgId);
  const selectedMsg: ChatMessage | null = selectedIndex >= 0 ? activeThread.messages[selectedIndex] : null;
  const parsedScript = useMemo(() => parseSmartScript(rawScript), [rawScript]);

  useEffect(() => {
    autoResizeTextarea(selectedInputRef.current, 240);
  }, [selectedMsg?.id, selectedMsg?.text, mode]);

  useEffect(() => {
    autoResizeTextarea(composerInputRef.current, 104);
  }, [composerText, mode]);

  const jumpPreviewToMessage = (msgId: string) => {
    const ev = timeline.events.find((e) => e.message.id === msgId);
    if (ev) {
      setIsPlaying(false);
      setCurrentTimeSec(ev.appearSec + 0.05);
    }
  };

  const handleBubbleClick = (msgId: string) => {
    setSelectedMsgId(msgId);
    onBubbleSelected?.();
    jumpPreviewToMessage(msgId);
    setTimeout(() => {
      const el = selectedInputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    }, 20);
  };

  const submitComposerMessage = () => {
    const clean = composerText.trim();
    if (!clean) return;
    addMessage(composerRole, clean);
    setComposerText('');
    setComposerRole((r) => (r === 'sender' ? 'receiver' : 'sender'));
    requestAnimationFrame(() => {
      composerFormRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };

  const handleComposerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitComposerMessage();
  };

  const handleAttachPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMsg) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        registerImageUrl(reader.result);
        updateMessage(selectedMsg.id, {
          imageUrl: reader.result,
          imageLabel: file.name.replace(/\.[^.]+$/, ''),
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyScript = () => {
    if (parsedScript.threads.length === 0) return;
    replaceAllThreads(parsedScript.threads);
    setPasteFeedback(null);
    onModeChange('chat');
  };

  const handlePasteClipboard = async () => {
    setPasteFeedback(null);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setPasteFeedback('Clipboard is empty — copy a script first, or press Ctrl+V inside the box.');
        return;
      }
      setRawScript(text);
      const parsed = parseSmartScript(text);
      if (parsed.messageCount > 0) {
        setPasteFeedback(
          `Pasted ${parsed.messageCount} ${parsed.messageCount === 1 ? 'message' : 'messages'} across ${parsed.threads.length} ${parsed.threads.length === 1 ? 'chat' : 'chats'} — click Apply script to chat.`,
        );
      } else {
        setPasteFeedback('Pasted text — add A: / B: prefixes or use the ChatGPT / Claude prompt below.');
      }
    } catch {
      setPasteFeedback('Browser blocked clipboard read — click inside the box below and press Ctrl+V.');
    }
  };

  const handleCopyAiPrompt = async () => {
    try {
      await navigator.clipboard.writeText(KLIPCHAT_AI_SCRIPT_PROMPT);
      setCopiedAiPrompt(true);
      setTimeout(() => setCopiedAiPrompt(false), 2000);
    } catch {
      setShowAiPrompt(true);
    }
  };

  const isDark = project.appearance === 'dark';
  const theme = project.theme;
  const custom = project.customTheme ?? DEFAULT_CUSTOM_THEME;

  const chatSurfaceClass = (() => {
    if (theme === 'custom') return '';
    if (theme === 'whatsapp') return isDark ? 'bg-[#0B141A] text-[#E9EDEF]' : 'bg-[#EFEAE2] text-[#111B21]';
    if (theme === 'instagram') return isDark ? 'bg-[#000000] text-white' : 'bg-white text-[#0F172A]';
    if (theme === 'snapchat') return isDark ? 'bg-[#121214] text-white' : 'bg-white text-[#111827]';
    return isDark ? 'bg-[#050507] text-white' : 'bg-white text-[#000000]';
  })();

  const headerSurfaceClass = (() => {
    if (theme === 'custom') return 'border-white/10 text-white';
    if (theme === 'whatsapp')
      return isDark ? 'bg-[#1F2C34] border-white/10 text-[#E9EDEF]' : 'bg-[#008069] border-black/10 text-white';
    if (theme === 'instagram')
      return isDark ? 'bg-[#121212] border-white/10 text-white' : 'bg-white border-black/10 text-[#0F172A]';
    if (theme === 'snapchat')
      return isDark ? 'bg-[#18181B] border-white/10 text-white' : 'bg-white border-black/10 text-[#111827]';
    return isDark ? 'bg-[#18181B] border-white/10 text-white' : 'bg-[#F5F5F7] border-black/10 text-black';
  })();

  const getBubbleClass = (role: SenderRole) => {
    if (theme === 'custom') return '';
    if (theme === 'whatsapp') {
      if (role === 'sender') return isDark ? 'bg-[#005C4B] text-[#E9EDEF]' : 'bg-[#D9FDD3] text-[#111B21]';
      return isDark ? 'bg-[#202C33] text-[#E9EDEF]' : 'bg-white text-[#111B21]';
    }
    if (theme === 'instagram') {
      if (role === 'sender') return 'bg-gradient-to-r from-[#7C3AED] to-[#2563EB] text-white';
      return isDark ? 'bg-[#262626] text-white' : 'bg-[#EFEFEF] text-[#0F172A]';
    }
    if (role === 'sender') return 'bg-[#158BFF] text-white';
    return isDark ? 'bg-[#262629] text-white' : 'bg-[#E9E9EB] text-black';
  };

  if (mode === 'script') {
    return (
      <div className="flex w-full max-w-[496px] flex-col">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handlePasteClipboard}
            className="kc-btn-primary inline-flex items-center justify-center gap-2 rounded-full bg-[var(--kc-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--kc-accent-fg)] transition-colors hover:bg-[var(--kc-accent-hover)]"
          >
            <ClipboardPaste className="h-4 w-4" />
            Paste from Clipboard
          </button>
          <button
            type="button"
            onClick={handleCopyAiPrompt}
            className="kc-btn-secondary inline-flex items-center justify-center gap-2 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:bg-[var(--kc-surface-2)]"
          >
            {copiedAiPrompt ? (
              <Check className="h-4 w-4 text-[var(--kc-ok-text)]" />
            ) : (
              <Copy className="h-4 w-4 text-[var(--kc-accent-text)]" />
            )}
            {copiedAiPrompt ? 'AI Prompt Copied!' : 'Copy ChatGPT / Claude Prompt'}
          </button>
        </div>

        {pasteFeedback && (
          <p className="mt-2.5 rounded-xl border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-3.5 py-2 text-xs font-medium text-[var(--kc-ok-text)]">
            {pasteFeedback}
          </p>
        )}

        <div className="mt-2.5 overflow-hidden rounded-xl border border-[var(--kc-border)] bg-[var(--kc-surface)]">
          <button
            type="button"
            aria-expanded={showAiPrompt}
            onClick={() => setShowAiPrompt((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-2)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
              What to tell ChatGPT, Claude or Gemini
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--kc-muted)] transition-transform ${showAiPrompt ? 'rotate-180' : ''}`}
            />
          </button>
          {showAiPrompt && (
            <div className="border-t border-[var(--kc-border)] bg-[var(--kc-surface-2)] p-3.5">
              <p className="text-[11px] leading-relaxed text-[var(--kc-body)]">
                Copy this prompt into ChatGPT, Claude, or Gemini and replace{' '}
                <strong className="text-[var(--kc-ink)]">TOPIC</strong> at the bottom. Markdown bold (
                <code className="font-mono-tech">**A:**</code>), bullets, and code fences are cleaned automatically on
                paste.
              </p>
              <pre className="font-mono-tech mt-2.5 max-h-44 overflow-auto rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-[var(--kc-ink)]">
                {KLIPCHAT_AI_SCRIPT_PROMPT}
              </pre>
            </div>
          )}
        </div>

        <p className="mt-3 text-xs text-[var(--kc-body)]">
          Format: <code className="font-mono-tech text-[var(--kc-ink)]">A:</code> right,{' '}
          <code className="font-mono-tech text-[var(--kc-ink)]">B:</code> left,{' '}
          <code className="font-mono-tech text-[var(--kc-ink)]">[CHAT: Name | voice=brian]</code>,{' '}
          <code className="font-mono-tech text-[var(--kc-ink)]">[VOICE: sarah]</code>,{' '}
          <code className="font-mono-tech text-[var(--kc-ink)]">[TONE: shout]</code>,{' '}
          <code className="font-mono-tech text-[var(--kc-ink)]">[SFX: boom]</code>.
        </p>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {SAMPLE_SCRIPTS.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => {
                setRawScript(s.script);
                setPasteFeedback(null);
              }}
              className="rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface)] px-3 py-1 text-[11px] font-medium text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-accent-border)] hover:bg-[var(--kc-surface-2)]"
            >
              {s.name}
            </button>
          ))}
        </div>

        <textarea
          value={rawScript}
          onChange={(e) => setRawScript(e.target.value)}
          rows={15}
          aria-label="Paste raw script"
          placeholder="Paste your ChatGPT / Claude script here (Ctrl+V) or click Paste from Clipboard above..."
          className="font-mono-tech mt-2.5 min-h-[360px] w-full resize-y rounded-xl border border-[var(--kc-border)] bg-[var(--kc-input)] p-3.5 text-xs leading-relaxed text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono-tech text-xs text-[var(--kc-muted)] tabular-nums">
            {parsedScript.threads.length} {parsedScript.threads.length === 1 ? 'chat' : 'chats'} ·{' '}
            {parsedScript.messageCount} messages
          </span>

          <button
            type="button"
            disabled={parsedScript.messageCount === 0}
            onClick={handleApplyScript}
            className="kc-btn-primary inline-flex items-center gap-2 rounded-full bg-[var(--kc-accent)] px-5 py-2.5 text-xs font-semibold text-[var(--kc-accent-fg)] transition-colors hover:bg-[var(--kc-accent-hover)] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            Apply script to chat
          </button>
        </div>
      </div>
    );
  }

  const renderInlineInspector = (msg: ChatMessage, idx: number) => {
    const autoPreview = analyzeVoiceLine(msg.text, 'auto', msg.mood);
    const activeOverride: VoiceToneOverride = msg.voiceTone ?? 'auto';
    const resolvedMood = detectMessageMood(msg.text, msg.mood, msg.role);
    const resolvedMoodLabel =
      MASCOT_MOOD_OPTIONS.find((m) => m.id === resolvedMood)?.shortLabel ?? resolvedMood;
    const defaultCharacterVoiceId =
      msg.role === 'sender'
        ? project.audio.senderVoice
        : activeThread.voiceId || project.audio.receiverVoice;
    const defaultCharacterVoiceLabel = getVoiceShortLabel(defaultCharacterVoiceId, userVoices);
    const autoHint =
      autoPreview.tone === 'shout'
        ? 'Auto: Shout'
        : autoPreview.hasEmphaticCaps
          ? 'Auto: Capped emphasis'
          : 'Auto detects ALL-CAPS';

    const handleTestLineVoice = async () => {
      if (testingMsgId) return;
      const sample = msg.text.trim() || 'Testing this character voice!';
      const { voiceId, voiceStyle } = resolveEventVoice(project, activeThreadIndex, msg);
      setTestingMsgId(msg.id);
      try {
        await previewBuiltInVoice(
          voiceId,
          sample,
          project.audio.voiceRate,
          project.audio.voiceVolume,
          project.audio.voiceModel || 'eleven_v3',
          voiceStyle,
          msg.voiceTone ?? 'auto',
        );
      } finally {
        setTestingMsgId(null);
      }
    };

    return (
      <div className="my-2.5 w-full rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] p-3.5 text-[var(--kc-ink)] shadow-[var(--kc-shadow-card)]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tech text-[11px] font-semibold text-[var(--kc-muted)] tabular-nums">
            Message {idx + 1} of {activeThread.messages.length}
          </span>
          <button
            type="button"
            onClick={() => setSelectedMsgId(null)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]"
          >
            <Check className="h-3 w-3" />
            Done
          </button>
        </div>

        <textarea
          ref={selectedInputRef}
          rows={2}
          value={msg.text}
          onChange={(e) => updateMessage(msg.id, { text: e.target.value })}
          placeholder="Type message text..."
          aria-label="Selected message text"
          className="mt-2.5 block max-h-[240px] w-full resize-none overflow-y-auto rounded-xl border border-[var(--kc-accent-border)] bg-[var(--kc-input)] px-3 py-2 text-sm leading-snug font-medium text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:outline-none"
        />

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div>
            <span className="mb-1 block text-[11px] font-medium text-[var(--kc-muted)]">Sender</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
              <button
                type="button"
                onClick={() => updateMessage(msg.id, { role: 'receiver' })}
                className={`truncate rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors ${
                  msg.role === 'receiver'
                    ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                {activeThread.contactName}
              </button>
              <button
                type="button"
                onClick={() => updateMessage(msg.id, { role: 'sender' })}
                className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors ${
                  msg.role === 'sender'
                    ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                    : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                }`}
              >
                Me
              </button>
            </div>
          </div>

          <div>
            <span className="mb-1 block text-[11px] font-medium text-[var(--kc-muted)]">Typing dots</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
              {(
                [
                  { label: 'Auto', val: undefined },
                  { label: 'Show', val: true },
                  { label: 'Hide', val: false },
                ] as const
              ).map((opt) => {
                const active = msg.showTyping === opt.val;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => updateMessage(msg.id, { showTyping: opt.val })}
                    className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--kc-surface-3)] text-[var(--kc-ink)]'
                        : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-[var(--kc-border)] pt-3">
          <label
            htmlFor="msg-voice-select"
            className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[var(--kc-body)]"
          >
            <Mic className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
            Voice
          </label>
          <select
            id="msg-voice-select"
            value={msg.voiceId ?? ''}
            onChange={(e) => {
              const next = e.target.value;
              updateMessage(msg.id, { voiceId: next || undefined });
            }}
            className="min-w-0 flex-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
          >
            <option value="">
              Default ({msg.role === 'sender' ? 'Me' : activeThread.contactName} · {defaultCharacterVoiceLabel})
            </option>
            {userVoices.length > 0 && (
              <optgroup label="Your ElevenLabs Voices">
                {userVoices.map((v) => (
                  <option key={`m-u-${v.id}`} value={v.id}>
                    {v.label} ({v.gender})
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Built-in Presets">
              {CURATED_VOICES.map((v) => (
                <option key={`m-p-${v.id}`} value={v.id}>
                  {v.label} ({v.gender})
                </option>
              ))}
            </optgroup>
          </select>
          <button
            type="button"
            disabled={testingMsgId !== null}
            onClick={handleTestLineVoice}
            aria-label="Preview this line voice"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-accent-border)] disabled:opacity-50"
          >
            {testingMsgId === msg.id ? (
              <Loader2 className="h-3 w-3 animate-spin text-[var(--kc-accent-text)]" />
            ) : (
              <Play className="h-3 w-3 fill-current text-[var(--kc-accent-text)]" />
            )}
            Test
          </button>
        </div>

        <div className="mt-3 border-t border-[var(--kc-border)] pt-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--kc-body)]">
              <Megaphone className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
              Voice tone
            </span>
            <span className="font-mono-tech text-[11px] text-[var(--kc-muted)]">
              {activeOverride === 'auto' ? autoHint : `Forced: ${activeOverride}`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] p-0.5">
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'shout', label: 'Shout' },
                { id: 'whisper', label: 'Whisper' },
                { id: 'normal', label: 'Normal' },
              ] as Array<{ id: VoiceToneOverride; label: string }>
            ).map((opt) => {
              const active = activeOverride === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    updateMessage(msg.id, {
                      voiceTone: opt.id === 'auto' ? undefined : opt.id,
                    })
                  }
                  className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                      : 'text-[var(--kc-body)] hover:text-[var(--kc-ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-[var(--kc-border)] pt-3">
          <label
            htmlFor="msg-mood-select"
            className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[var(--kc-body)]"
          >
            <Smile className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
            Face
          </label>
          <select
            id="msg-mood-select"
            value={msg.mood ?? 'auto'}
            onChange={(e) => {
              const next = e.target.value as MascotMood;
              updateMessage(msg.id, { mood: next === 'auto' ? undefined : next });
            }}
            className="min-w-0 flex-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
          >
            {MASCOT_MOOD_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id === 'auto' ? `Auto (${resolvedMoodLabel})` : m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-[var(--kc-border)] pt-3">
          <label
            htmlFor="msg-stinger-select"
            className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[var(--kc-body)]"
          >
            <Bell className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
            SFX
          </label>
          <select
            id="msg-stinger-select"
            value={msg.sfxStinger ?? 'none'}
            onChange={(e) => {
              const next = e.target.value as MessageSfxId;
              updateMessage(msg.id, { sfxStinger: next === 'none' ? undefined : next });
              if (next !== 'none') {
                previewSfx(next, project.audio.sfxVolume, project.audio.sfxPack ?? 'auto', project.theme);
              }
            }}
            className="min-w-0 flex-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs font-medium text-[var(--kc-ink)]"
          >
            {VIRAL_SFX_STINGERS.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
          {msg.sfxStinger && msg.sfxStinger !== 'none' && (
            <button
              type="button"
              onClick={() =>
                previewSfx(
                  msg.sfxStinger!,
                  project.audio.sfxVolume,
                  project.audio.sfxPack ?? 'auto',
                  project.theme,
                )
              }
              aria-label="Preview message sound effect"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-accent-border)]"
            >
              <Play className="h-3 w-3 fill-current text-[var(--kc-accent-text)]" />
              Test
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--kc-border)] pt-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)]"
            >
              <ImagePlus className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
              {msg.imageUrl ? 'Replace' : 'Photo'}
            </button>
            {msg.imageUrl && (
              <button
                type="button"
                onClick={() => updateMessage(msg.id, { imageUrl: undefined, imageLabel: undefined })}
                className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--kc-err-text)]"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            )}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleAttachPhoto}
              className="hidden"
            />
          </div>

          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--kc-body)]">
            <span>Pause</span>
            <input
              type="number"
              min={0}
              max={8}
              step={0.2}
              value={msg.delaySec ?? 0}
              onChange={(e) =>
                updateMessage(msg.id, {
                  delaySec: Math.max(0, parseFloat(e.target.value) || 0) || undefined,
                })
              }
              className="font-mono-tech w-12 rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-1.5 py-0.5 text-center text-xs font-semibold text-[var(--kc-ink)] tabular-nums"
            />
            <span>s</span>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--kc-border)] pt-3">
          <button
            type="button"
            onClick={() => {
              const id = insertMessageAt(idx, msg.role === 'sender' ? 'receiver' : 'sender', '');
              setSelectedMsgId(id);
              setTimeout(() => selectedInputRef.current?.focus(), 20);
            }}
            className="min-h-[36px] rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1 text-[11px] font-medium text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)] sm:min-h-0"
          >
            Insert above
          </button>
          <button
            type="button"
            onClick={() => {
              const id = insertMessageAt(idx + 1, msg.role === 'sender' ? 'receiver' : 'sender', '');
              setSelectedMsgId(id);
              setTimeout(() => selectedInputRef.current?.focus(), 20);
            }}
            className="min-h-[36px] rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-3 py-1 text-[11px] font-medium text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)] sm:min-h-0"
          >
            Insert below
          </button>
          <button
            type="button"
            disabled={idx <= 0}
            onClick={() => moveMessage(msg.id, 'up')}
            aria-label="Move message up"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)] disabled:opacity-40 sm:h-auto sm:w-auto sm:p-1.5"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={idx >= activeThread.messages.length - 1}
            onClick={() => moveMessage(msg.id, 'down')}
            aria-label="Move message down"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)] hover:border-[var(--kc-border-strong)] disabled:opacity-40 sm:h-auto sm:w-auto sm:p-1.5"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const nextCandidate =
                activeThread.messages[idx + 1]?.id ?? activeThread.messages[idx - 1]?.id ?? null;
              deleteMessage(msg.id);
              setSelectedMsgId(nextCandidate);
            }}
            className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-3 py-1 text-[11px] font-semibold text-[var(--kc-err-text)] transition-opacity hover:opacity-85 sm:min-h-0"
          >
            <Trash2 className="h-3 w-3" />
            Delete
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex w-full max-w-[396px] flex-col">
      {/* Full-Height Interactive Messenger Card — shows EVERY message cleanly with zero clipped bubbles */}
      <div
        className={`flex w-full flex-col overflow-hidden rounded-[22px] border border-[var(--kc-border-strong)] shadow-[0_24px_56px_rgba(0,0,0,0.45)] ${chatSurfaceClass}`}
        style={theme === 'custom' ? { backgroundColor: custom.cardBg, color: custom.recvText } : undefined}
      >
        {/* Messenger Contact Header */}
        <div
          className={`shrink-0 border-b px-4 py-3 ${headerSurfaceClass}`}
          style={theme === 'custom' ? { backgroundColor: custom.headerBg } : undefined}
        >
          {theme === 'imessage' ? (
            <div className="flex items-center justify-between">
              <ChevronLeft className="h-5 w-5 text-[#0A84FF]" />
              <div className="flex flex-col items-center">
                {activeThread.avatarUrl ? (
                  <img
                    src={activeThread.avatarUrl}
                    alt={activeThread.contactName}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: activeThread.avatarColor }}
                  >
                    {activeThread.avatarInitial}
                  </span>
                )}
                <span className="mt-1 text-xs font-semibold">{activeThread.contactName} ›</span>
              </div>
              <Video className="h-5 w-5 text-[#0A84FF]" />
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ChevronLeft className="h-5 w-5 opacity-80" />
                {activeThread.avatarUrl ? (
                  <img
                    src={activeThread.avatarUrl}
                    alt={activeThread.contactName}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: activeThread.avatarColor }}
                  >
                    {activeThread.avatarInitial}
                  </span>
                )}
                <div>
                  <span className="block text-sm leading-tight font-semibold">{activeThread.contactName}</span>
                  <span className="block text-[11px] opacity-70">
                    {theme === 'whatsapp'
                      ? 'online'
                      : theme === 'instagram'
                        ? 'Active now'
                        : theme === 'custom'
                          ? 'Direct message'
                          : 'Snapchat'}
                  </span>
                </div>
              </div>
              <Video className="h-5 w-5 opacity-80" />
            </div>
          )}
        </div>

        {/* Full Clickable Messages Stream (expands naturally so no message is half-cut) */}
        <div className="space-y-2.5 px-4 pt-4 pb-5">
          {activeThread.messages.length === 0 && (
            <div className="rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface)] p-4 text-[var(--kc-ink)] shadow-[var(--kc-shadow-card)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kc-accent-border)] bg-[var(--kc-accent-soft)] px-2.5 py-0.5 font-mono-tech text-[11px] font-semibold text-[var(--kc-accent-text)]">
                    Get started
                  </span>
                  <h3 className="font-display mt-2 text-lg leading-tight tracking-[-0.02em] text-[var(--kc-ink)]">
                    Create your first texting Short
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--kc-body)]">
                    Start blank below, paste a ChatGPT/Claude script, or try the 30-second interactive guide.
                  </p>
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => composerInputRef.current?.focus()}
                  className="kc-btn-primary inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--kc-accent)] px-3.5 py-2 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Type first line
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('script')}
                  className="kc-btn-secondary inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] px-3.5 py-2 text-xs font-semibold text-[var(--kc-ink)] hover:bg-[var(--kc-surface-3)]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  Paste AI script
                </button>
              </div>

              {onStartTutorial && (
                <button
                  type="button"
                  onClick={onStartTutorial}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)]/70 px-3.5 py-2 text-xs font-semibold text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-accent-border)] hover:bg-[var(--kc-surface-2)]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--kc-accent-text)]" />
                  Start interactive 3-step tutorial
                </button>
              )}

              <div className="mt-3.5 border-t border-[var(--kc-border)] pt-3">
                <span className="block text-[11px] font-medium text-[var(--kc-muted)]">
                  Or load a ready-made starter story:
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SAMPLE_SCRIPTS.slice(0, 3).map((sample) => (
                    <button
                      key={sample.name}
                      type="button"
                      onClick={() => {
                        const parsed = parseSmartScript(sample.script);
                        if (parsed.threads.length > 0) {
                          replaceAllThreads(parsed.threads);
                          updateProject({ title: sample.name.replace(/\s*\([^)]*\)\s*$/, '') });
                        }
                      }}
                      className="rounded-full border border-[var(--kc-border)] bg-[var(--kc-surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--kc-ink)] transition-colors hover:border-[var(--kc-accent-border)] hover:bg-[var(--kc-surface-3)]"
                    >
                      {sample.name.replace(/\s*\([^)]*\)\s*$/, '')}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeThread.messages.map((msg, idx) => {
            const isSelected = msg.id === selectedMsgId;
            const isSender = msg.role === 'sender';
            const analyzedTone = analyzeVoiceLine(msg.text, msg.voiceTone);
            const toneBadge =
              analyzedTone.tone === 'shout'
                ? 'SHOUT'
                : analyzedTone.tone === 'whisper'
                  ? 'WHISPER'
                  : analyzedTone.hasEmphaticCaps
                    ? 'CAPS'
                    : '';

            if (theme === 'snapchat') {
              const barColor = isSender ? '#F23C57' : '#0FADFF';
              return (
                <div key={msg.id}>
                  <button
                    type="button"
                    onClick={() => handleBubbleClick(msg.id)}
                    className={`block w-full rounded-lg px-2 py-1.5 text-left transition-all ${
                      isSelected ? 'bg-[#C4B5FD]/15 ring-2 ring-[#C4B5FD]' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="block text-[11px] font-bold uppercase" style={{ color: barColor }}>
                      {isSender ? 'ME' : activeThread.contactName}
                      {msg.voiceId ? ` · ${getVoiceShortLabel(msg.voiceId, userVoices)}` : ''}
                      {toneBadge ? ` · ${toneBadge}` : ''}
                    </span>
                    <div className="mt-0.5 flex items-stretch gap-2">
                      <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: barColor }} />
                      <div className="min-w-0 flex-1 text-sm">
                        {msg.imageUrl && (
                          <div className="mb-1.5 overflow-hidden rounded-xl">
                            {msg.imageUrl.startsWith('preset:') ? (
                              <div className="bg-slate-800 px-3 py-5 text-xs text-slate-200">
                                Photo: {msg.imageLabel || 'Attachment'}
                              </div>
                            ) : (
                              <img
                                src={msg.imageUrl}
                                alt={msg.imageLabel || 'Attachment'}
                                className="block h-auto w-full rounded-xl"
                              />
                            )}
                          </div>
                        )}
                        <span className="whitespace-pre-wrap break-words">
                          {msg.text || <em className="opacity-50">Empty message</em>}
                        </span>
                      </div>
                    </div>
                  </button>
                  {isSelected && renderInlineInspector(msg, idx)}
                </div>
              );
            }

            const customStyle =
              theme === 'custom'
                ? {
                    backgroundColor: isSender ? custom.sentBg : custom.recvBg,
                    color: isSender ? custom.sentText : custom.recvText,
                    borderRadius: `${Math.max(8, Math.round(custom.bubbleRadius * 0.72))}px`,
                  }
                : undefined;

            const metaString = [
              msg.voiceId ? `VOICE: ${getVoiceShortLabel(msg.voiceId, userVoices)}` : '',
              toneBadge,
              msg.mood && msg.mood !== 'auto'
                ? `FACE: ${MASCOT_MOOD_OPTIONS.find((m) => m.id === msg.mood)?.shortLabel ?? msg.mood}`
                : '',
              msg.showTyping ? 'typing…' : '',
              (msg.delaySec ?? 0) > 0 ? `+${msg.delaySec}s` : '',
              msg.sfxStinger && msg.sfxStinger !== 'none'
                ? `SFX: ${VIRAL_SFX_STINGERS.find((s) => s.id === msg.sfxStinger)?.shortLabel ?? msg.sfxStinger}`
                : '',
            ]
              .filter(Boolean)
              .join(' · ');

            if (msg.imageUrl) {
              return (
                <div key={msg.id}>
                  <div className={`flex ${isSender ? 'justify-end' : 'justify-start'}`}>
                    <button
                      type="button"
                      onClick={() => handleBubbleClick(msg.id)}
                      className={`group flex max-w-[84%] flex-col gap-1.5 text-left transition-all ${
                        isSender ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`overflow-hidden rounded-[18px] transition-all ${
                          isSelected
                            ? `ring-2 ring-[#C4B5FD] ring-offset-2 ${isDark ? 'ring-offset-[#050507]' : 'ring-offset-white'}`
                            : 'group-hover:brightness-105'
                        }`}
                      >
                        {msg.imageUrl.startsWith('preset:') ? (
                          <div className="bg-[#19191F] px-4 py-7 text-xs font-medium text-white/90">
                            IMG · {msg.imageLabel || 'Attachment'}
                          </div>
                        ) : (
                          <img
                            src={msg.imageUrl}
                            alt={msg.imageLabel || 'Attachment'}
                            className="block h-auto w-full max-w-[260px]"
                          />
                        )}
                      </div>
                      {(msg.text || metaString) && (
                        <div
                          style={customStyle}
                          className={`rounded-[18px] px-3.5 py-2 text-sm leading-snug transition-all ${getBubbleClass(
                            msg.role,
                          )} ${
                            isSelected
                              ? `ring-2 ring-[#C4B5FD] ring-offset-2 ${isDark ? 'ring-offset-[#050507]' : 'ring-offset-white'}`
                              : 'group-hover:brightness-110'
                          }`}
                        >
                          {msg.text && (
                            <span className="block whitespace-pre-wrap break-words">{msg.text}</span>
                          )}
                          {metaString && (
                            <span className="mt-1 block font-mono-tech text-[11px] opacity-80">
                              {metaString}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  </div>
                  {isSelected && renderInlineInspector(msg, idx)}
                </div>
              );
            }

            return (
              <div key={msg.id}>
                <div className={`flex ${isSender ? 'justify-end' : 'justify-start'}`}>
                  <button
                    type="button"
                    onClick={() => handleBubbleClick(msg.id)}
                    style={customStyle}
                    className={`group relative max-w-[84%] rounded-[18px] px-3.5 py-2 text-left text-sm leading-snug transition-all ${getBubbleClass(
                      msg.role,
                    )} ${
                      isSelected
                        ? `ring-2 ring-[#C4B5FD] ring-offset-2 ${isDark ? 'ring-offset-[#050507]' : 'ring-offset-white'}`
                        : 'hover:brightness-110'
                    }`}
                  >
                    <span className="block whitespace-pre-wrap break-words">
                      {msg.text || <em className="opacity-60">Empty message #{idx + 1}</em>}
                    </span>
                    {metaString && (
                      <span className="mt-1 block font-mono-tech text-[11px] opacity-80">
                        {metaString}
                      </span>
                    )}
                  </button>
                </div>
                {isSelected && renderInlineInspector(msg, idx)}
              </div>
            );
          })}
        </div>

        {/* Quick Add Composer Bar */}
        <form
          ref={composerFormRef}
          onSubmit={handleComposerSubmit}
          className="flex shrink-0 items-end gap-1.5 border-t border-[var(--kc-border)] bg-[var(--kc-surface)] p-2.5 text-[var(--kc-ink)]"
        >
          <button
            type="button"
            onClick={() => setComposerRole((r) => (r === 'sender' ? 'receiver' : 'sender'))}
            className={`max-w-[92px] shrink-0 truncate rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              composerRole === 'sender'
                ? 'bg-[var(--kc-accent)] text-[var(--kc-accent-fg)]'
                : 'border border-[var(--kc-border-strong)] bg-[var(--kc-surface-2)] text-[var(--kc-ink)]'
            }`}
            title="Click to switch who sends the next line"
          >
            {composerRole === 'sender' ? 'Me' : activeThread.contactName}
          </button>
          <textarea
            ref={composerInputRef}
            rows={1}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitComposerMessage();
              }
            }}
            placeholder="Add line and press Enter…"
            aria-label="New message text"
            className="max-h-[104px] min-w-0 flex-1 resize-none overflow-y-auto rounded-lg border border-[var(--kc-border)] bg-[var(--kc-input)] px-2.5 py-1.5 text-xs leading-snug text-[var(--kc-ink)] placeholder-[var(--kc-muted)] focus:border-[var(--kc-accent-border)] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Add message"
            className="inline-flex h-[30px] shrink-0 items-center justify-center rounded-lg bg-[var(--kc-accent)] px-2.5 text-xs font-semibold text-[var(--kc-accent-fg)] hover:bg-[var(--kc-accent-hover)]"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      {!selectedMsg && activeThread.messages.length > 0 && (
        <p className="mt-2.5 text-center text-xs text-[var(--kc-muted)]">
          Click any bubble above to edit text, voice tone, typing dots, or SFX.
        </p>
      )}
    </div>
  );
}
