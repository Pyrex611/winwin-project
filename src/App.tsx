import { useCallback, useEffect, useState } from 'react';
import { CatalogueView } from './components/CatalogueView';
import { ChatPanel } from './components/ChatPanel';
import { FilterPanel } from './components/FilterPanel';
import { MethodologyView } from './components/MethodologyView';
import { ResultsSection } from './components/ResultsSection';
import { StaySummaryBar } from './components/StaySummaryBar';
import { TopBar, type AppView } from './components/TopBar';
import type {
  ConversationMessage,
  ExtractionProviderMode,
  HotelSearchResult,
  PatchOperation,
  SearchState,
  SessionBundle,
} from './shared/types';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('search');
  const [sessionToken, setSessionToken] = useState<string>('');
  const [state, setState] = useState<SearchState | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [lastSearch, setLastSearch] = useState<HotelSearchResult | null>(null);
  const [lastExtractionPayload, setLastExtractionPayload] = useState<unknown | null>(
    null,
  );
  const [providerMode, setProviderMode] = useState<ExtractionProviderMode>('demo');
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-helium');

  const [isBooting, setIsBooting] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const createNewSession = useCallback(async () => {
    setIsBooting(true);
    setChatError(null);
    try {
      const res = await fetch('/api/sessions', { method: 'POST' });
      const data = (await res.json()) as SessionBundle & { sessionToken: string };
      setSessionToken(data.sessionToken);
      setState(data.state);
      setMessages(data.messages);
      setLastSearch(data.lastSearch);
      setLastExtractionPayload(null);
      setProviderMode(data.providerConfig.activeProvider);
      setGeminiConfigured(data.providerConfig.geminiConfigured);
      setGeminiModel(data.providerConfig.geminiModel);
    } catch {
      setChatError('Unable to initialize search session. Please refresh.');
    } finally {
      setIsBooting(false);
    }
  }, []);

  useEffect(() => {
    void createNewSession();
  }, [createNewSession]);

  async function handleSendMessage(text: string) {
    if (!state) return;
    setIsSending(true);
    setChatError(null);
    try {
      const res = await fetch(`/api/sessions/${state.sessionId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          message: text,
          provider: providerMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error ?? 'Failed to extract search criteria.');
        return;
      }
      setState(data.state);
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      if (data.lastExtractionPayload) {
        setLastExtractionPayload(data.lastExtractionPayload);
      }
    } catch {
      setChatError('Network error while contacting the extraction server.');
    } finally {
      setIsSending(false);
    }
  }

  async function handlePatch(operations: PatchOperation[]) {
    if (!state) return;
    setIsUpdating(true);
    setChatError(null);
    try {
      const res = await fetch(`/api/sessions/${state.sessionId}/search-state`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          baseRevision: state.revision,
          operations,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.state) setState(data.state);
        setChatError(data.error ?? 'Unable to update search criteria.');
        return;
      }
      setState(data.state);
    } catch {
      setChatError('Network error while updating search criteria.');
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleApply() {
    if (!state) return;
    setIsApplying(true);
    setChatError(null);
    try {
      const idempotencyKey = `${state.sessionId}_rev_${state.revision}`;
      const res = await fetch(`/api/sessions/${state.sessionId}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          expectedRevision: state.revision,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.state) setState(data.state);
        setChatError(data.error ?? 'Unable to run hotel search.');
        return;
      }
      setState(data.state);
      setLastSearch(data.result);
    } catch {
      setChatError('Network error while executing hotel search.');
    } finally {
      setIsApplying(false);
    }
  }

  async function handleFeedback(rating: 'helpful' | 'needs_work') {
    if (!state) return;
    await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: state.sessionId,
        searchId: lastSearch?.searchId,
        rating,
      }),
    });
  }

  if (isBooting || !state) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-stone-950">
        <TopBar
          activeView={activeView}
          onSelectView={setActiveView}
          onResetSearch={() => void createNewSession()}
          isResetting={true}
        />
        <main className="mx-auto max-w-[1440px] px-4 py-12 text-center text-sm text-stone-500 sm:px-6">
          Initializing stay search workspace…
        </main>
      </div>
    );
  }

  const activeFilterIds = new Set(state.filters.map((f) => f.id));
  const resultsAreStale =
    lastSearch !== null && lastSearch.appliedRevision !== state.revision;

  return (
    <div id="top" className="min-h-screen bg-[#FAF8F5] text-stone-950">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onResetSearch={() => void createNewSession()}
        isResetting={isBooting}
      />

      {activeView === 'search' && (
        <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-stone-950">
                Natural-Language Stay Search
              </h1>
              <p className="text-xs text-stone-500">
                Describe what matters · Review structured criteria · Apply against
                authoritative demo inventory
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[410px_1fr]">
            <ChatPanel
              messages={messages}
              providerMode={providerMode}
              geminiConfigured={geminiConfigured}
              geminiModel={geminiModel}
              onChangeProviderMode={setProviderMode}
              onSendMessage={handleSendMessage}
              isSending={isSending}
              error={chatError}
              onDismissError={() => setChatError(null)}
            />

            <div className="space-y-4">
              <StaySummaryBar
                state={state}
                onPatch={handlePatch}
                onApply={handleApply}
                isUpdating={isUpdating}
                isApplying={isApplying}
              />

              <FilterPanel
                state={state}
                onPatch={handlePatch}
                isUpdating={isUpdating}
              />

              {lastSearch && (
                <ResultsSection
                  result={lastSearch}
                  isStale={resultsAreStale}
                  onApplySuggestion={handlePatch}
                  onSendFeedback={handleFeedback}
                  isUpdating={isUpdating}
                />
              )}
            </div>
          </div>
        </main>
      )}

      {activeView === 'catalogue' && (
        <CatalogueView
          activeFilterIds={activeFilterIds}
          onAddFilter={handlePatch}
          onSwitchToSearch={() => setActiveView('search')}
        />
      )}

      {activeView === 'architecture' && (
        <MethodologyView
          state={state}
          lastExtractionPayload={lastExtractionPayload}
          geminiModel={geminiModel}
          geminiConfigured={geminiConfigured}
        />
      )}
    </div>
  );
}
