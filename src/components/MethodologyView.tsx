import type { SearchState } from '../shared/types';

interface MethodologyViewProps {
  state: SearchState;
  lastExtractionPayload: unknown | null;
  geminiModel: string;
  geminiConfigured: boolean;
}

export function MethodologyView({
  state,
  lastExtractionPayload,
  geminiModel,
  geminiConfigured,
}: MethodologyViewProps) {
  return (
    <div className="mx-auto max-w-[1100px] space-y-8 px-4 py-6 sm:px-6">
      <div className="border-b border-zinc-200 pb-5">
        <p className="text-xs font-medium text-zinc-500">
          Architecture &amp; Assessment Specification
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-zinc-950">
          How LoomStay Works
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-600">
          The language model translates unstructured traveler language into
          revision-checked state patches. Deterministic server validators own dates,
          guests, conflicts, and Apply readiness, and the seeded inventory provider
          owns all property and offer counts.
        </p>
      </div>

      {/* Live JSON Output Inspector */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-zinc-950">
          Live Canonical State &amp; Last Extraction JSON
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <h3 className="text-xs font-semibold text-zinc-500">
              Current SearchState (revision {state.revision})
            </h3>
            <pre className="font-mono-nums mt-2 max-h-80 overflow-auto rounded-lg bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-100">
              {JSON.stringify(state, null, 2)}
            </pre>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <h3 className="text-xs font-semibold text-zinc-500">
              Last Structured Patch Proposal
            </h3>
            <pre className="font-mono-nums mt-2 max-h-80 overflow-auto rounded-lg bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-100">
              {lastExtractionPayload
                ? JSON.stringify(lastExtractionPayload, null, 2)
                : '// Submit a message in the Search Workspace to inspect the live extraction JSON.'}
            </pre>
          </div>
        </div>
      </section>

      {/* Assistant Config & Guardrails */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-zinc-950">
            Assistant Configuration
          </h2>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-4 border-b border-zinc-100 pb-2">
              <dt className="text-zinc-500">Default LLM Tier</dt>
              <dd className="font-mono-nums font-medium text-zinc-900">
                {geminiModel} (Free-tier compatible)
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-zinc-100 pb-2">
              <dt className="text-zinc-500">API Protocol</dt>
              <dd className="font-mono-nums font-medium text-zinc-900">
                @google/genai Interactions API · store: false
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-zinc-100 pb-2">
              <dt className="text-zinc-500">Schema Enforcement</dt>
              <dd className="font-mono-nums font-medium text-zinc-900">
                response_format JSON Schema + server Zod
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500">Gemini Key Status</dt>
              <dd className="font-medium text-zinc-900">
                {geminiConfigured
                  ? 'Configured server-side'
                  : 'Not set (Demo Parser available)'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-zinc-950">
            Deterministic Guardrails
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-600">
            <li>
              <strong>Dates &amp; Year Inference:</strong> Month/day inputs without a
              year resolve to the next valid future occurrence and require explicit
              confirmation before Apply. Month-only queries (&ldquo;in May&rdquo;)
              never invent weekends.
            </li>
            <li>
              <strong>Conflicts:</strong> Contradictory booleans, inverted numeric
              ranges (min &gt; max), and double-vs-twin bed conflicts block Apply
              and offer one-click resolution options.
            </li>
            <li>
              <strong>Zero-Results Relaxation:</strong> Original criteria remain
              untouched; counterfactual suggestions report exact property counts and
              require user approval.
            </li>
            <li>
              <strong>Out-of-Scope Rejection:</strong> Non-hotel queries and prompt
              injections return <code>intent: OUT_OF_SCOPE</code> with zero state
              mutations.
            </li>
          </ul>
        </div>
      </section>

      {/* A/B Testing Blueprint */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="font-display text-base font-semibold text-zinc-950">
          Recommended A/B Experiment Design
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-4 text-xs leading-relaxed text-zinc-600 md:grid-cols-3">
          <div>
            <p className="font-semibold text-zinc-900">1. Randomized Arms</p>
            <p className="mt-1">
              User/session-level 50/50 split between <strong>Control A</strong>{' '}
              (standard manual filter sidebar) and <strong>Treatment B</strong>{' '}
              (natural-language assistant + editable filter panel), sharing the
              exact same inventory, pricing, and ranking engine.
            </p>
          </div>
          <div>
            <p className="font-semibold text-zinc-900">2. Primary &amp; Guardrail Metrics</p>
            <p className="mt-1">
              Primary: <strong>Qualified Apply-to-Detail Rate</strong> and{' '}
              <strong>Time to Valid Search</strong>. Guardrails: filter precision/recall,
              manual override rate, zero-result rate, p95 extraction latency, and
              token cost per search.
            </p>
          </div>
          <div>
            <p className="font-semibold text-zinc-900">3. Instrumentation</p>
            <p className="mt-1">
              The <code>/api/feedback</code> endpoint and revision log establish the
              event schema (<code>message_submitted</code>,{' '}
              <code>filter_edited</code>, <code>apply_clicked</code>,{' '}
              <code>feedback_submitted</code>) sized by baseline conversion before
              declaring significance.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
