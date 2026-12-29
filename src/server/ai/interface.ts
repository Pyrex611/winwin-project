import type { ExtractionResult, SearchState } from '../../shared/types.ts';

export interface ExtractionInput {
  userMessage: string;
  currentState: SearchState;
  nowIso: string;
  timezone: string;
}

export interface IntentExtractor {
  extract(input: ExtractionInput): Promise<ExtractionResult>;
}
