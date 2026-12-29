import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { CATALOGUE_VERSION, FILTER_CATALOGUE } from '../shared/catalogue.ts';
import {
  applyPatch,
  RevisionConflictError,
} from '../shared/patch-engine.ts';
import {
  ApplyRequestSchema,
  FeedbackRequestSchema,
  MessageRequestSchema,
  SearchStatePatchSchema,
} from '../shared/schemas.ts';
import type { ExtractionProviderMode } from '../shared/types.ts';
import { validateSearchState } from '../shared/validators.ts';
import { DemoIntentExtractor } from './ai/demo-extractor.ts';
import {
  DEFAULT_GEMINI_MODEL,
  GeminiExtractorError,
  GeminiIntentExtractor,
  isGeminiConfigured,
} from './ai/gemini-extractor.ts';
import type { IntentExtractor } from './ai/interface.ts';
import { SeededInventoryProvider } from './inventory/search-engine.ts';
import { SessionStore } from './store.ts';

function getServerTimezone(): string {
  return process.env.DEFAULT_TIMEZONE || 'Europe/Amsterdam';
}

function getDefaultProviderMode(): ExtractionProviderMode {
  const configured = process.env.INTENT_PROVIDER?.toLowerCase();
  if (configured === 'demo') return 'demo';
  if (configured === 'gemini') return 'gemini';
  return isGeminiConfigured() ? 'gemini' : 'demo';
}

function createExtractor(mode: ExtractionProviderMode): IntentExtractor {
  if (mode === 'gemini') {
    return new GeminiIntentExtractor(DEFAULT_GEMINI_MODEL);
  }
  return new DemoIntentExtractor();
}

function getBearerToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const store = new SessionStore();
  const inventory = new SeededInventoryProvider();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      defaultProvider: getDefaultProviderMode(),
      geminiConfigured: isGeminiConfigured(),
      geminiModel: DEFAULT_GEMINI_MODEL,
      catalogueVersion: CATALOGUE_VERSION,
      filterCount: FILTER_CATALOGUE.length,
    });
  });

  app.get('/api/filter-catalogue', (req: Request, res: Response) => {
    const scope = typeof req.query.scope === 'string' ? req.query.scope : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let items = FILTER_CATALOGUE;
    if (scope && scope !== 'ALL') {
      items = items.filter((f) => f.scope === scope);
    }
    if (q) {
      items = items.filter(
        (f) =>
          f.id.toLowerCase().includes(q) ||
          f.label.toLowerCase().includes(q) ||
          f.domain.toLowerCase().includes(q) ||
          f.synonyms.some((s) => s.toLowerCase().includes(q)),
      );
    }

    res.json({
      version: CATALOGUE_VERSION,
      count: items.length,
      filters: items,
    });
  });

  app.post('/api/sessions', (_req: Request, res: Response) => {
    const nowIso = new Date().toISOString();
    const { session, token } = store.createSession(nowIso);
    res.status(201).json({
      sessionToken: token,
      state: session.state,
      messages: session.messages,
      lastSearch: session.lastSearch,
      providerConfig: {
        activeProvider: getDefaultProviderMode(),
        geminiConfigured: isGeminiConfigured(),
        geminiModel: DEFAULT_GEMINI_MODEL,
      },
    });
  });

  app.get('/api/sessions/:sessionId', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    const session = store.getSession(req.params.sessionId, token);
    if (!session) {
      res.status(404).json({ error: 'Session not found or unauthorized.' });
      return;
    }

    res.json({
      state: session.state,
      messages: session.messages,
      lastSearch: session.lastSearch,
      lastExtractionPayload: session.lastExtractionPayload,
      providerConfig: {
        activeProvider: getDefaultProviderMode(),
        geminiConfigured: isGeminiConfigured(),
        geminiModel: DEFAULT_GEMINI_MODEL,
      },
    });
  });

  app.post('/api/sessions/:sessionId/messages', async (req: Request, res: Response) => {
    const token = getBearerToken(req);
    const session = store.getSession(req.params.sessionId, token);
    if (!session) {
      res.status(404).json({ error: 'Session not found or unauthorized.' });
      return;
    }

    const parsedBody = MessageRequestSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({
        error: parsedBody.error.issues[0]?.message ?? 'Invalid message payload.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const providerMode = parsedBody.data.provider ?? getDefaultProviderMode();

    try {
      const extractor = createExtractor(providerMode);
      const extraction = await extractor.extract({
        userMessage: parsedBody.data.message,
        currentState: session.state,
        nowIso,
        timezone: getServerTimezone(),
      });

      const baseRev = session.state.revision;
      const patchResult = applyPatch(
        session.state,
        {
          baseRevision: baseRev,
          operations: extraction.proposedOperations,
        },
        nowIso,
        { allowConflictEntry: true },
      );

      patchResult.nextState.intent = extraction.intent;
      if (extraction.warnings.length > 0) {
        patchResult.nextState.warnings = [
          ...patchResult.nextState.warnings,
          ...extraction.warnings,
        ];
      }

      session.state = patchResult.nextState;
      session.lastExtractionPayload = {
        intent: extraction.intent,
        proposedOperations: extraction.proposedOperations,
        telemetry: extraction.telemetry,
      };

      const userMsg = store.appendMessage(
        session,
        'user',
        parsedBody.data.message,
        nowIso,
      );
      const assistantMsg = store.appendMessage(
        session,
        'assistant',
        extraction.assistantMessage,
        new Date().toISOString(),
        {
          intent: extraction.intent,
          appliedChangesCount: patchResult.appliedChangesCount,
          telemetry: extraction.telemetry,
        },
      );

      res.json({
        state: session.state,
        userMessage: userMsg,
        assistantMessage: assistantMsg,
        appliedChangesCount: patchResult.appliedChangesCount,
        lastExtractionPayload: session.lastExtractionPayload,
      });
    } catch (err: unknown) {
      if (err instanceof GeminiExtractorError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      if (err instanceof RevisionConflictError) {
        res.status(409).json({ error: err.message, state: session.state });
        return;
      }
      const message = err instanceof Error ? err.message : 'Unexpected extraction error.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/sessions/:sessionId/search-state', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    const session = store.getSession(req.params.sessionId, token);
    if (!session) {
      res.status(404).json({ error: 'Session not found or unauthorized.' });
      return;
    }

    const parsedPatch = SearchStatePatchSchema.safeParse(req.body);
    if (!parsedPatch.success) {
      res.status(400).json({
        error: parsedPatch.error.issues[0]?.message ?? 'Invalid patch payload.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    try {
      const result = applyPatch(session.state, parsedPatch.data, nowIso);
      session.state = result.nextState;
      res.json({
        state: session.state,
        appliedChangesCount: result.appliedChangesCount,
      });
    } catch (err: unknown) {
      if (err instanceof RevisionConflictError) {
        res.status(409).json({ error: err.message, state: session.state });
        return;
      }
      res.status(500).json({ error: 'Failed to update search state.' });
    }
  });

  app.post('/api/sessions/:sessionId/apply', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    const session = store.getSession(req.params.sessionId, token);
    if (!session) {
      res.status(404).json({ error: 'Session not found or unauthorized.' });
      return;
    }

    const parsed = ApplyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid apply request.',
      });
      return;
    }

    if (parsed.data.expectedRevision !== session.state.revision) {
      res.status(409).json({
        error: `Search criteria updated (v${session.state.revision}). Review latest state before applying.`,
        state: session.state,
      });
      return;
    }

    const cached = session.idempotencyCache.get(parsed.data.idempotencyKey);
    if (cached && cached.appliedRevision === session.state.revision) {
      res.json({
        state: session.state,
        result: cached,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const revalidated = validateSearchState(session.state, nowIso, false);
    if (revalidated.conflicts.length > 0 || revalidated.missingFields.length > 0) {
      session.state = revalidated;
      res.status(422).json({
        error: 'Cannot apply search while required fields are missing or conflicts remain.',
        state: session.state,
      });
      return;
    }

    const searchId = `srch_${crypto.randomUUID().slice(0, 10)}`;
    const result = inventory.search(revalidated, searchId, nowIso);
    session.state = validateSearchState(revalidated, nowIso, true);
    session.lastSearch = result;
    session.idempotencyCache.set(parsed.data.idempotencyKey, result);

    res.json({
      state: session.state,
      result,
    });
  });

  app.post('/api/feedback', (req: Request, res: Response) => {
    const parsed = FeedbackRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid feedback submission.' });
      return;
    }
    const record = store.recordFeedback(parsed.data, new Date().toISOString());
    res.status(201).json({ ok: true, id: record.id });
  });

  return app;
}
