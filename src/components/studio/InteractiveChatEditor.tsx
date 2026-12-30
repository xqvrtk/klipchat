import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ClipboardPaste,
  Copy,
  ImagePlus,
  Megaphone,
  Play,
  Send,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '../../context/StudioContext';
import {
  DEFAULT_CUSTOM_THEME,
  KLIPCHAT_AI_SCRIPT_PROMPT,
  SAMPLE_SCRIPTS,
  VIRAL_SFX_STINGERS,
} from '../../data/presets';
import { previewSfx } from '../../lib/audioEngine';
import { parseSmartScript, serializeThreadsToScript } from '../../lib/scriptParser';
import { analyzeVoiceLine } from '../../lib/ttsCache';
import type { ChatMessage, MessageSfxId, SenderRole, VoiceToneOverride } from '../../types/klipchat';

export type CenterEditorMode = 'chat' | 'script';

interface InteractiveChatEditorProps {
  mode: CenterEditorMode;
  onModeChange: (mode: CenterEditorMode) => void;
}

export function InteractiveChatEditor({ mode, onModeChange }: InteractiveChatEditorProps) {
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
  } = useStudio();

  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(
    () => activeThread.messages[0]?.id ?? null,
  );
  const [composerRole, setComposerRole] = useState<SenderRole>('sender');
  const [composerText, setComposerText] = useState('');
  const [rawScript, setRawScript] = useState(() => serializeThreadsToScript(project.threads));
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);
  const [showAiPrompt, setShowAiPrompt] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const selectedInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode === 'script') {
      setRawScript(serializeThreadsToScript(project.threads));
    }
  }, [mode, project.threads]);

  useEffect(() => {
    const stillExists = activeThread.messages.some((m) => m.id === selectedMsgId);
    if (!stillExists) {
      setSelectedMsgId(activeThread.messages[0]?.id ?? null);
    }
  }, [activeThread.id, activeThread.messages, selectedMsgId]);

  const selectedIndex = activeThread.messages.findIndex((m) => m.id === selectedMsgId);
  const selectedMsg: ChatMessage | null = selectedIndex >= 0 ? activeThread.messages[selectedIndex] : null;
  const parsedScript = useMemo(() => parseSmartScript(rawScript), [rawScript]);

  const jumpPreviewToMessage = (msgId: string) => {
    const ev = timeline.events.find((e) => e.message.id === msgId);
    if (ev) {
      setIsPlaying(false);
      setCurrentTimeSec(ev.appearSec + 0.05);
    }
  };

  const handleBubbleClick = (msgId: string) => {
    setSelectedMsgId(msgId);
    jumpPreviewToMessage(msgId);
    setTimeout(() => selectedInputRef.current?.focus(), 20);
  };

  const handleComposerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = composerText.trim();
    if (!clean) return;
    const newId = addMessage(composerRole, clean);
    setComposerText('');
    setSelectedMsgId(newId);
    setComposerRole((r) => (r === 'sender' ? 'receiver' : 'sender'));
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
        {/* 1-Click Quick Actions: Paste Clipboard + Copy ChatGPT/Claude Prompt */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handlePasteClipboard}
            className="inline-flex items-center justify-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#004BA3]"
          >
            <ClipboardPaste className="h-4 w-4" />
            Paste from Clipboard
          </button>
          <button
            type="button"
            onClick={handleCopyAiPrompt}
            className="inline-flex items-center justify-center gap-2 rounded-md border-2 border-[#111214] bg-[#F4F2EC] px-4 py-2.5 text-xs font-bold text-[#111214] transition-colors hover:bg-white"
          >
            {copiedAiPrompt ? <Check className="h-4 w-4 text-[#0060CC]" /> : <Copy className="h-4 w-4 text-[#0060CC]" />}
            {copiedAiPrompt ? 'AI Prompt Copied!' : 'Copy ChatGPT / Claude Prompt'}
          </button>
        </div>

        {pasteFeedback && (
          <p className="mt-2.5 rounded border border-[var(--kc-ok-border)] bg-[var(--kc-ok-bg)] px-3 py-2 text-xs font-semibold text-[var(--kc-ok-text)]">
            {pasteFeedback}
          </p>
        )}

        {/* Collapsible Prompt Helper for ChatGPT, Claude & Gemini */}
        <div className="mt-2.5 overflow-hidden rounded-md border-2 border-[#111214] bg-[#F4F2EC]">
          <button
            type="button"
            aria-expanded={showAiPrompt}
            onClick={() => setShowAiPrompt((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-bold text-[#111214] hover:bg-[#ECE9E0]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#0060CC]" />
              What to tell ChatGPT, Claude or Gemini
            </span>
            <ChevronDown className={`h-4 w-4 text-[#484A52] transition-transform ${showAiPrompt ? 'rotate-180' : ''}`} />
          </button>
          {showAiPrompt && (
            <div className="border-t border-[#111214]/20 bg-[#ECE9E0] p-3">
              <p className="text-[11px] leading-relaxed text-[#484A52]">
                Copy this prompt into ChatGPT, Claude, or Gemini and replace <strong className="text-[#111214]">TOPIC</strong> at the
                bottom. Markdown bold (<code className="font-mono-tech">**A:**</code>), bullets, and code fences are cleaned automatically on paste.
              </p>
              <pre className="font-mono-tech mt-2 max-h-44 overflow-auto rounded border border-[#111214]/30 bg-white p-2.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[#111214]">
                {KLIPCHAT_AI_SCRIPT_PROMPT}
              </pre>
            </div>
          )}
        </div>

        <p className="mt-3 text-xs font-medium text-[#484A52]">
          Format: <code className="font-mono-tech text-[#111214]">A:</code> right,{' '}
          <code className="font-mono-tech text-[#111214]">B:</code> left,{' '}
          <code className="font-mono-tech text-[#111214]">[CHAT: Name | Banner]</code>,{' '}
          <code className="font-mono-tech text-[#111214]">[IMG: photo.jpg]</code> — Markdown & speaker names auto-detected.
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
              className="rounded border border-[#111214]/40 bg-[#F4F2EC] px-2.5 py-1 text-[11px] font-bold text-[#111214] hover:border-[#0060CC] hover:bg-white"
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
          className="font-mono-tech mt-2.5 min-h-[360px] w-full resize-y rounded-md border-2 border-[#111214] bg-white p-3.5 text-xs leading-relaxed text-[#111214]"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono-tech text-xs font-semibold text-[#484A52] tabular-nums">
            {parsedScript.threads.length} {parsedScript.threads.length === 1 ? 'chat' : 'chats'} ·{' '}
            {parsedScript.messageCount} messages
          </span>

          <button
            type="button"
            disabled={parsedScript.messageCount === 0}
            onClick={handleApplyScript}
            className="inline-flex items-center gap-2 rounded-md border-2 border-[#111214] bg-[#0060CC] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#004BA3] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            Apply script to chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[384px] flex-col">
      {/* Tall Vertical Interactive Messenger Card matching the 9:16 Preview beside it (NO status bar/bezel!) */}
      <div
        className={`kc-chat-preserve flex h-[600px] w-full flex-col overflow-hidden rounded-[20px] border-2 border-[#111214] shadow-[0_22px_50px_rgba(17,18,20,0.18)] ${chatSurfaceClass}`}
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

        {/* Tall Scrollable Clickable Messages Stream */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
          {activeThread.messages.length === 0 && (
            <p className="py-10 text-center text-xs opacity-60">
              No messages yet — add your first line below.
            </p>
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
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => handleBubbleClick(msg.id)}
                  className={`block w-full rounded-lg px-2 py-1.5 text-left transition-all ${
                    isSelected ? 'bg-[#0060CC]/15 ring-2 ring-[#0060CC]' : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="block text-[11px] font-bold uppercase" style={{ color: barColor }}>
                    {isSender ? 'ME' : activeThread.contactName}
                    {toneBadge ? ` · ${toneBadge}` : ''}
                  </span>
                  <div className="mt-0.5 flex items-stretch gap-2">
                    <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: barColor }} />
                    <div className="min-w-0 flex-1 text-sm">
                      {msg.imageUrl && (
                        <div className="mb-1.5 overflow-hidden rounded-lg border border-white/15">
                          {msg.imageUrl.startsWith('preset:') ? (
                            <div className="bg-slate-800 px-3 py-5 text-xs text-slate-200">
                              Photo: {msg.imageLabel || 'Attachment'}
                            </div>
                          ) : (
                            <img
                              src={msg.imageUrl}
                              alt={msg.imageLabel || 'Attachment'}
                              className="max-h-48 w-full object-cover"
                            />
                          )}
                        </div>
                      )}
                      <span>{msg.text || <em className="opacity-50">Empty message</em>}</span>
                    </div>
                  </div>
                </button>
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

            return (
              <div key={msg.id} className={`flex ${isSender ? 'justify-end' : 'justify-start'}`}>
                <button
                  type="button"
                  onClick={() => handleBubbleClick(msg.id)}
                  style={customStyle}
                  className={`group relative max-w-[84%] rounded-[18px] px-3.5 py-2 text-left text-sm leading-snug transition-all ${getBubbleClass(
                    msg.role,
                  )} ${
                    isSelected
                      ? 'ring-2 ring-[#0060CC] ring-offset-2 ring-offset-black/70'
                      : 'hover:brightness-110'
                  }`}
                >
                  {msg.imageUrl && (
                    <div className="mb-1.5 overflow-hidden rounded-xl">
                      {msg.imageUrl.startsWith('preset:') ? (
                        <div className="bg-black/35 px-3 py-5 text-xs text-white/90">
                          IMG · {msg.imageLabel || 'Attachment'}
                        </div>
                      ) : (
                        <img
                          src={msg.imageUrl}
                          alt={msg.imageLabel || 'Attachment'}
                          className="max-h-48 w-full object-cover"
                        />
                      )}
                    </div>
                  )}
                  <span className="block break-words">
                    {msg.text || <em className="opacity-60">Empty message #{idx + 1}</em>}
                  </span>
                  {(msg.showTyping ||
                    (msg.delaySec ?? 0) > 0 ||
                    toneBadge ||
                    (msg.sfxStinger && msg.sfxStinger !== 'none')) && (
                    <span className="mt-1 block font-mono-tech text-[11px] opacity-80">
                      {[
                        toneBadge,
                        msg.showTyping ? 'typing…' : '',
                        (msg.delaySec ?? 0) > 0 ? `+${msg.delaySec}s` : '',
                        msg.sfxStinger && msg.sfxStinger !== 'none'
                          ? `SFX: ${VIRAL_SFX_STINGERS.find((s) => s.id === msg.sfxStinger)?.shortLabel ?? msg.sfxStinger}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Built-in Quick Add Composer docked inside the foot of the tall chat card */}
        <form
          onSubmit={handleComposerSubmit}
          className="kc-composer-bar flex shrink-0 items-center gap-1.5 border-t-2 border-[#111214] bg-[#F4F2EC] p-2 text-[#111214]"
        >
          <button
            type="button"
            onClick={() => setComposerRole((r) => (r === 'sender' ? 'receiver' : 'sender'))}
            className={`shrink-0 rounded border px-2.5 py-1.5 text-xs font-bold transition-colors ${
              composerRole === 'sender'
                ? 'border-[#111214] bg-[#0060CC] text-white'
                : 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
            }`}
            title="Click to switch who sends the next line"
          >
            {composerRole === 'sender' ? 'Me' : activeThread.contactName.slice(0, 9)}
          </button>
          <input
            type="text"
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder="Add line and press Enter…"
            aria-label="New message text"
            className="min-w-0 flex-1 rounded border border-[#111214]/35 bg-white px-2.5 py-1.5 text-xs text-[#111214] placeholder-[#5A5C64]"
          />
          <button
            type="submit"
            aria-label="Add message"
            className="inline-flex shrink-0 items-center gap-1 rounded border border-[#111214] bg-[#111214] px-2.5 py-1.5 text-xs font-bold text-[#F4F2EC] hover:border-[#0060CC] hover:bg-[#0060CC]"
          >
            <Send className="h-3 w-3" />
          </button>
        </form>
      </div>

      {/* Inline Selected Message Inspector right beneath the tall chat pillar */}
      {selectedMsg && (
        <div className="mt-3 w-full rounded-md border-2 border-[#111214] bg-[#F4F2EC] p-3.5 shadow-[0_6px_18px_rgba(0,0,0,0.08)]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[11px] font-bold text-[#111214] uppercase tabular-nums">
              Message {selectedIndex + 1} of {activeThread.messages.length}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMsgId(null)}
              className="inline-flex items-center gap-1 rounded border border-[#111214]/35 bg-[#ECE9E0] px-2 py-0.5 text-[11px] font-bold text-[#111214] hover:border-[#111214]"
            >
              <Check className="h-3 w-3" />
              Done
            </button>
          </div>

          <input
            ref={selectedInputRef}
            type="text"
            value={selectedMsg.text}
            onChange={(e) => updateMessage(selectedMsg.id, { text: e.target.value })}
            placeholder="Type message text..."
            aria-label="Selected message text"
            className="mt-2 w-full rounded border-2 border-[#0060CC] bg-white px-3 py-2 text-sm font-medium text-[#111214] placeholder-[#5A5C64]"
          />

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-[11px] font-semibold text-[#484A52]">Sender</span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => updateMessage(selectedMsg.id, { role: 'receiver' })}
                  className={`truncate rounded border px-1.5 py-1 text-[11px] font-bold transition-colors ${
                    selectedMsg.role === 'receiver'
                      ? 'border-[#111214] bg-[#0060CC] text-white'
                      : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214]'
                  }`}
                >
                  {activeThread.contactName}
                </button>
                <button
                  type="button"
                  onClick={() => updateMessage(selectedMsg.id, { role: 'sender' })}
                  className={`rounded border px-1.5 py-1 text-[11px] font-bold transition-colors ${
                    selectedMsg.role === 'sender'
                      ? 'border-[#111214] bg-[#0060CC] text-white'
                      : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214]'
                  }`}
                >
                  Me
                </button>
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-semibold text-[#484A52]">Typing dots</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { label: 'Auto', val: undefined },
                    { label: 'Show', val: true },
                    { label: 'Hide', val: false },
                  ] as const
                ).map((opt) => {
                  const active = selectedMsg.showTyping === opt.val;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => updateMessage(selectedMsg.id, { showTyping: opt.val })}
                      className={`rounded border py-1 text-[11px] font-bold transition-colors ${
                        active
                          ? 'border-[#111214] bg-[#111214] text-[#F4F2EC]'
                          : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-2.5 border-t border-[#111214]/15 pt-2.5">
            {(() => {
              const autoPreview = analyzeVoiceLine(selectedMsg.text, 'auto');
              const activeOverride: VoiceToneOverride = selectedMsg.voiceTone ?? 'auto';
              const autoHint =
                autoPreview.tone === 'shout'
                  ? 'Auto detected: Shout'
                  : autoPreview.hasEmphaticCaps
                    ? 'Auto detected: Capped word emphasis'
                    : 'Auto detects ALL-CAPS shouting';
              return (
                <>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#484A52]">
                      <Megaphone className="h-3.5 w-3.5 text-[#0060CC]" />
                      Voice tone
                    </span>
                    <span className="font-mono-tech text-[11px] font-semibold text-[#484A52]">
                      {activeOverride === 'auto' ? autoHint : `Forced: ${activeOverride}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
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
                            updateMessage(selectedMsg.id, {
                              voiceTone: opt.id === 'auto' ? undefined : opt.id,
                            })
                          }
                          className={`rounded border py-1 text-[11px] font-bold transition-colors ${
                            active
                              ? 'border-[#111214] bg-[#0060CC] text-white'
                              : 'border-[#111214]/30 bg-[#ECE9E0] text-[#111214] hover:border-[#111214]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>

          <div className="mt-2.5 flex items-center gap-2 border-t border-[#111214]/15 pt-2.5">
            <label
              htmlFor="msg-stinger-select"
              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#484A52]"
            >
              <Bell className="h-3.5 w-3.5 text-[#0060CC]" />
              SFX
            </label>
            <select
              id="msg-stinger-select"
              value={selectedMsg.sfxStinger ?? 'none'}
              onChange={(e) => {
                const next = e.target.value as MessageSfxId;
                updateMessage(selectedMsg.id, { sfxStinger: next === 'none' ? undefined : next });
                if (next !== 'none') {
                  previewSfx(next, project.audio.sfxVolume, project.audio.sfxPack ?? 'auto', project.theme);
                }
              }}
              className="min-w-0 flex-1 rounded border border-[#111214]/40 bg-white px-2 py-1 text-xs font-semibold text-[#111214]"
            >
              {VIRAL_SFX_STINGERS.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
            {selectedMsg.sfxStinger && selectedMsg.sfxStinger !== 'none' && (
              <button
                type="button"
                onClick={() =>
                  previewSfx(
                    selectedMsg.sfxStinger!,
                    project.audio.sfxVolume,
                    project.audio.sfxPack ?? 'auto',
                    project.theme,
                  )
                }
                aria-label="Preview message sound effect"
                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#111214]/40 bg-[#ECE9E0] px-2 py-1 text-[11px] font-bold text-[#111214] hover:border-[#0060CC]"
              >
                <Play className="h-3 w-3 fill-current text-[#0060CC]" />
                Test
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#111214]/15 pt-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded border border-[#111214]/40 bg-white px-2 py-1 text-[11px] font-bold text-[#111214] hover:border-[#0060CC]"
              >
                <ImagePlus className="h-3.5 w-3.5 text-[#0060CC]" />
                {selectedMsg.imageUrl ? 'Replace' : 'Photo'}
              </button>
              {selectedMsg.imageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    updateMessage(selectedMsg.id, { imageUrl: undefined, imageLabel: undefined })
                  }
                  className="inline-flex items-center gap-0.5 rounded border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-2 py-1 text-[11px] font-bold text-[var(--kc-err-text)]"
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

            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#484A52]">
              <span>Pause</span>
              <input
                type="number"
                min={0}
                max={8}
                step={0.2}
                value={selectedMsg.delaySec ?? 0}
                onChange={(e) =>
                  updateMessage(selectedMsg.id, {
                    delaySec: Math.max(0, parseFloat(e.target.value) || 0) || undefined,
                  })
                }
                className="font-mono-tech w-12 rounded border border-[#111214]/40 bg-white px-1 py-0.5 text-center text-xs font-bold text-[#111214] tabular-nums"
              />
              <span>s</span>
            </label>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-[#111214]/15 pt-2.5">
            <button
              type="button"
              onClick={() => {
                const id = insertMessageAt(
                  selectedIndex,
                  selectedMsg.role === 'sender' ? 'receiver' : 'sender',
                  '',
                );
                setSelectedMsgId(id);
                setTimeout(() => selectedInputRef.current?.focus(), 20);
              }}
              className="rounded border border-[#111214]/40 bg-[#ECE9E0] px-2 py-1 text-[11px] font-bold text-[#111214] hover:border-[#111214] hover:bg-white"
            >
              Insert above
            </button>
            <button
              type="button"
              onClick={() => {
                const id = insertMessageAt(
                  selectedIndex + 1,
                  selectedMsg.role === 'sender' ? 'receiver' : 'sender',
                  '',
                );
                setSelectedMsgId(id);
                setTimeout(() => selectedInputRef.current?.focus(), 20);
              }}
              className="rounded border border-[#111214]/40 bg-[#ECE9E0] px-2 py-1 text-[11px] font-bold text-[#111214] hover:border-[#111214] hover:bg-white"
            >
              Insert below
            </button>
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => moveMessage(selectedMsg.id, 'up')}
              aria-label="Move message up"
              className="inline-flex items-center rounded border border-[#111214]/40 bg-[#ECE9E0] p-1 text-[#111214] hover:border-[#111214] hover:bg-white disabled:opacity-40"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={selectedIndex >= activeThread.messages.length - 1}
              onClick={() => moveMessage(selectedMsg.id, 'down')}
              aria-label="Move message down"
              className="inline-flex items-center rounded border border-[#111214]/40 bg-[#ECE9E0] p-1 text-[#111214] hover:border-[#111214] hover:bg-white disabled:opacity-40"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const nextCandidate =
                  activeThread.messages[selectedIndex + 1]?.id ??
                  activeThread.messages[selectedIndex - 1]?.id ??
                  null;
                deleteMessage(selectedMsg.id);
                setSelectedMsgId(nextCandidate);
              }}
              className="ml-auto inline-flex items-center gap-1 rounded border border-[var(--kc-err-border)] bg-[var(--kc-err-bg)] px-2 py-1 text-[11px] font-bold text-[var(--kc-err-text)] transition-opacity hover:opacity-85"
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
