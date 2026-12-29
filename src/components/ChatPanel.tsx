import { ArrowUp, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  ConversationMessage,
  ExtractionProviderMode,
} from '../shared/types';

export interface ExamplePrompt {
  id: string;
  label: string;
  text: string;
}

export const ASSESSMENT_EXAMPLES: ExamplePrompt[] = [
  {
    id: 'haarlem-detailed',
    label: 'Haarlem detailed stay',
    text: 'Hey! Going to Haarlem 15-18 Aug. I am traveling solo and looking for a quiet, cozy hotel — ideally something family-run or boutique, not a big chain. The room should be at least 30 square meters, with strong in-room Wi-Fi, a real double bed (not two twins pushed together), and good soundproofing — I hate hearing hallway noise or the bar downstairs. I’d love a rain shower, some floor space to stretch or do yoga, and a reading light on both sides of the bed. Bonus points if there’s a coworking-style lounge or reading room with natural light. Staff speaking English or Dutch would be great!',
  },
  {
    id: 'may-flexible',
    label: 'Month-only (May)',
    text: 'I need something in May',
  },
  {
    id: 'worldwide-deals',
    label: 'Best deals worldwide',
    text: 'Suggest best deals worldwide',
  },
  {
    id: 'pet-conflict',
    label: 'Conflicting pet policy',
    text: 'Find a pet-friendly hotel with no pets permitted at the property',
  },
];

interface ChatPanelProps {
  messages: ConversationMessage[];
  providerMode: ExtractionProviderMode;
  geminiConfigured: boolean;
  geminiModel: string;
  onChangeProviderMode: (mode: ExtractionProviderMode) => void;
  onSendMessage: (text: string) => Promise<void>;
  isSending: boolean;
  error: string | null;
  onDismissError: () => void;
}

export function ChatPanel({
  messages,
  providerMode,
  geminiConfigured,
  geminiModel,
  onChangeProviderMode,
  onSendMessage,
  isSending,
  error,
  onDismissError,
}: ChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [showExamples, setShowExamples] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending]);

  async function handleSubmit() {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    await onSendMessage(trimmed);
  }

  return (
    <section
      aria-label="Travel assistant conversation"
      className="flex h-[480px] flex-col rounded-xl border border-zinc-200 bg-white lg:sticky lg:top-[76px] lg:h-[calc(100vh-116px)] lg:min-h-[540px] lg:max-h-[760px]"
    >
      {/* Workspace extraction mode bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-zinc-950">
            Natural-Language Assistant
          </h2>
          <p className="text-xs text-zinc-500">
            {providerMode === 'gemini'
              ? `Free-tier ${geminiModel} · Structured extraction`
              : 'Deterministic fixture parser · Offline test mode'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Extraction provider mode"
          className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1"
        >
          <button
            type="button"
            onClick={() => onChangeProviderMode('gemini')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              providerMode === 'gemini'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Gemini{geminiConfigured ? '' : ' (No Key)'}
          </button>
          <button
            type="button"
            onClick={() => onChangeProviderMode('demo')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              providerMode === 'demo'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Demo Parser
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${
              m.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#0F4C5C] text-white'
                  : 'border border-zinc-200 bg-zinc-50 text-zinc-800'
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>
            {m.role === 'assistant' && m.telemetry && (
              <div className="mt-1 flex flex-wrap items-center gap-2 px-1 text-[11px] text-zinc-400">
                <span className="font-mono-nums">{m.telemetry.model}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">{m.telemetry.latencyMs}ms</span>
                {typeof m.appliedChangesCount === 'number' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums">
                      {m.appliedChangesCount}{' '}
                      {m.appliedChangesCount === 1 ? 'update' : 'updates'}
                    </span>
                  </>
                )}
                {m.intent === 'OUT_OF_SCOPE' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700">Out-of-scope redirect</span>
                  </>
                )}
              </div>
            )}
          </div>
        ))}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F4C5C]" aria-hidden="true" />
            <span>Extracting structured search criteria…</span>
          </div>
        )}

        {/* Starter examples when new session */}
        {(messages.length <= 1 || showExamples) && (
          <div className="border-t border-zinc-100 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">
                Try an assessment scenario
              </span>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowExamples(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  Hide
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ASSESSMENT_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  disabled={isSending}
                  onClick={() => {
                    setShowExamples(false);
                    void onSendMessage(ex.text);
                  }}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-zinc-700 transition-colors hover:border-[#0F4C5C]/40 hover:bg-zinc-50 disabled:opacity-50 cursor-pointer"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="mx-4 mb-2 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="font-medium text-red-900 underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="border-t border-zinc-200 p-3"
      >
        <label htmlFor="chat-input" className="sr-only">
          Describe your hotel stay or refine filters
        </label>
        <textarea
          id="chat-input"
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSubmit();
            }
          }}
          placeholder="Describe destination, dates, guests, and preferences… (e.g. 'Also add free parking')"
          className="w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0F4C5C] focus:bg-white focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowExamples((v) => !v)}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
          >
            {showExamples ? 'Hide prompts' : 'Example prompts'}
          </button>
          <div className="flex items-center gap-2">
            <span className="hidden text-[11px] text-zinc-400 sm:inline">
              Enter to send · Shift+Enter newline
            </span>
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C5C] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0B3A46] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Send
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
