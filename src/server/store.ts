import crypto from 'node:crypto';
import { createEmptySearchState } from '../shared/patch-engine.ts';
import type {
  ConversationMessage,
  ExtractionTelemetry,
  HotelSearchResult,
  SearchState,
} from '../shared/types.ts';

export interface StoredSession {
  sessionId: string;
  tokenHash: string;
  state: SearchState;
  messages: ConversationMessage[];
  lastSearch: HotelSearchResult | null;
  lastExtractionPayload: unknown | null;
  idempotencyCache: Map<string, HotelSearchResult>;
  createdAt: string;
}

export interface FeedbackRecord {
  id: string;
  sessionId: string;
  searchId?: string;
  rating: 'helpful' | 'needs_work';
  comment?: string;
  createdAt: string;
}

const SIGNING_SECRET =
  process.env.SESSION_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

export function signSessionToken(sessionId: string): string {
  return crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(sessionId)
    .digest('hex');
}

export class SessionStore {
  private sessions = new Map<string, StoredSession>();
  private feedback: FeedbackRecord[] = [];

  createSession(nowIso: string): { session: StoredSession; token: string } {
    const sessionId = `sess_${crypto.randomUUID().slice(0, 12)}`;
    const token = signSessionToken(sessionId);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const welcomeMessage: ConversationMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 10)}`,
      role: 'assistant',
      text: 'Describe the stay you are looking for in your own words—destination, dates, who is traveling, and any room or hotel preferences. You can review and edit every extracted filter before clicking Apply.',
      createdAt: nowIso,
    };

    const session: StoredSession = {
      sessionId,
      tokenHash,
      state: createEmptySearchState(sessionId, nowIso),
      messages: [welcomeMessage],
      lastSearch: null,
      lastExtractionPayload: null,
      idempotencyCache: new Map(),
      createdAt: nowIso,
    };

    this.sessions.set(sessionId, session);
    return { session, token };
  }

  getSession(sessionId: string, token?: string): StoredSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    if (token) {
      const providedHash = crypto.createHash('sha256').update(token).digest('hex');
      if (providedHash !== session.tokenHash) return null;
    }
    return session;
  }

  appendMessage(
    session: StoredSession,
    role: 'user' | 'assistant',
    text: string,
    nowIso: string,
    meta?: {
      intent?: ConversationMessage['intent'];
      appliedChangesCount?: number;
      telemetry?: ExtractionTelemetry;
    },
  ): ConversationMessage {
    const msg: ConversationMessage = {
      id: `msg_${crypto.randomUUID().slice(0, 10)}`,
      role,
      text,
      createdAt: nowIso,
      ...meta,
    };
    session.messages.push(msg);
    if (session.messages.length > 60) {
      session.messages = session.messages.slice(-60);
    }
    return msg;
  }

  recordFeedback(record: Omit<FeedbackRecord, 'id' | 'createdAt'>, nowIso: string): FeedbackRecord {
    const entry: FeedbackRecord = {
      ...record,
      id: `fb_${crypto.randomUUID().slice(0, 10)}`,
      createdAt: nowIso,
    };
    this.feedback.push(entry);
    return entry;
  }
}
