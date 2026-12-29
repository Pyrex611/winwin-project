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
    label: 'Haarlem boutique stay',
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
      className="flex h-[480px] flex-col rounded-xl border border-stone-200 bg-white lg:sticky lg:top-[72px] lg:h-[calc(100vh-148px)] lg:min-h-[500px] lg:max-h-[720px]"
    >
      {/* Header & Provider Selector */}
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-stone-950">
            Stay Assistant
          </h2>
          <p className="truncate text-[11px] text-stone-500">
            {providerMode === 'gemini'
              ? `Free-tier ${geminiModel}`
              : 'Deterministic Demo Parser'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Extraction provider mode"
          className="flex shrink-0 items-center gap-0.5 rounded-lg border border-stone-200 bg-stone-100 p-0.5"
        >
          <button
            type="button"
            onClick={() => onChangeProviderMode('gemini')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              providerMode === 'gemini'
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Gemini{geminiConfigured ? '' : ' (No Key)'}
          </button>
          <button
            type="button"
            onClick={() => onChangeProviderMode('demo')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              providerMode === 'demo'
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Demo Parser
          </button>
        </div>
      </div>

      {/* Conversation Feed */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${
              m.role === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                m.role === 'user'
                  ? 'max-w-[88%] rounded-br-sm bg-stone-900 text-stone-50'
                  : 'max-w-[92%] rounded-bl-sm border border-stone-200/90 bg-[#FAF8F5] text-stone-800'
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>
            {m.role === 'assistant' && m.telemetry && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-stone-400">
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
                    <span className="font-medium text-amber-700">Out-of-scope redirect</span>
                  </>
                )}
              </div>
            )}
          </div>
        ))}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-[#C4381C]"
              aria-hidden="true"
            />
            <span>Extracting structured search criteria…</span>
          </div>
        )}

        {(messages.length <= 1 || showExamples) && (
          <div className="border-t border-stone-100 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-stone-500">
                Try a traveler scenario
              </span>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowExamples(false)}
                  className="text-xs text-stone-500 hover:text-stone-900 cursor-pointer"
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
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-stone-700 transition-colors hover:border-[#C4381C]/50 hover:bg-[#FDF6F4] hover:text-stone-950 disabled:opacity-50 cursor-pointer"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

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
        className="border-t border-stone-200 p-3"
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
          placeholder="Describe destination, dates, guests, and preferences… (e.g. 'Add free cancellation')"
          className="w-full resize-none rounded-lg border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#C4381C] focus:bg-white focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowExamples((v) => !v)}
            className="text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
          >
            {showExamples ? 'Hide prompts' : 'Example prompts'}
          </button>
          <div className="flex items-center gap-2.5">
            <span className="hidden text-[11px] text-stone-400 sm:inline">
              Enter to send
            </span>
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C4381C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A62E16] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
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
