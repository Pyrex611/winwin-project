export type FilterScope = 'PROPERTY' | 'ROOM' | 'RATE' | 'LOCATION' | 'STAY';

export type FilterDataType = 'BOOLEAN' | 'NUMBER' | 'RANGE' | 'ENUM' | 'MULTI_ENUM';

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'gte'
  | 'lte'
  | 'between'
  | 'in'
  | 'contains_any';

export type FilterPriority =
  | 'MUST_HAVE'
  | 'STRONG_PREFERENCE'
  | 'PREFERRED'
  | 'OPTIONAL';

export type SupportStatus = 'SUPPORTED' | 'UNSUPPORTED' | 'DISPLAY_ONLY';

export type SortPreference =
  | 'BEST_VALUE'
  | 'LOWEST_PRICE'
  | 'HIGHEST_RATING'
  | 'CLOSEST_CENTER';

export type RequiredField =
  | 'destination'
  | 'stay'
  | 'stay_year_confirmation'
  | 'guests';

export type SearchStatus =
  | 'DRAFT'
  | 'NEEDS_CLARIFICATION'
  | 'CONFLICT'
  | 'READY_TO_APPLY'
  | 'SEARCHED';

export type MessageIntent = 'HOTEL_SEARCH' | 'HOTEL_RELATED' | 'OUT_OF_SCOPE';

export interface FilterDefinition {
  id: string;
  label: string;
  description: string;
  domain: string;
  scope: FilterScope;
  dataType: FilterDataType;
  operators: FilterOperator[];
  unit?: string;
  allowedValues?: string[];
  min?: number;
  max?: number;
  step?: number;
  synonyms: string[];
  supportStatus: SupportStatus;
  defaultPriority: FilterPriority;
}

export interface RangeValue {
  min?: number;
  max?: number;
}

export type FilterValue = boolean | number | string | string[] | RangeValue;

export interface DestinationOption {
  canonicalId: string;
  label: string;
  country: string;
}

export interface DestinationSelection {
  rawQuery: string;
  canonicalId: string | null;
  label: string;
  country: string | null;
  scope: 'CITY' | 'WORLDWIDE';
  ambiguousOptions?: DestinationOption[];
}

export interface StaySelection {
  mode: 'EXACT' | 'FLEXIBLE_MONTH';
  checkIn: string | null;
  checkOut: string | null;
  nights: number | null;
  month: number | null;
  year: number | null;
  yearStatus: 'EXPLICIT' | 'INFERRED_UNCONFIRMED' | 'CONFIRMED';
  rawText?: string;
}

export interface ChildGuest {
  ageAtCheckIn?: number | null;
}

export interface GuestSelection {
  adults: number | null;
  children: ChildGuest[];
  rooms: number | null;
  rawText?: string;
}

export interface AppliedFilter {
  id: string;
  operator: FilterOperator;
  value: FilterValue;
  scope: FilterScope;
  priority: FilterPriority;
  sourceText: string;
  provenance: 'EXTRACTED' | 'MANUAL' | 'SYSTEM';
  supportStatus: SupportStatus;
  unverifiedAcknowledged?: boolean;
}

export type PatchOperation =
  | { type: 'SET_DESTINATION'; destination: DestinationSelection | null }
  | { type: 'SET_STAY'; stay: StaySelection | null }
  | { type: 'CONFIRM_STAY_YEAR'; year?: number }
  | { type: 'SET_GUESTS'; guests: GuestSelection | null }
  | { type: 'ADD_FILTER'; filter: Omit<AppliedFilter, 'supportStatus'> }
  | { type: 'UPDATE_FILTER'; filter: Omit<AppliedFilter, 'supportStatus'> }
  | { type: 'REMOVE_FILTER'; filterId: string }
  | { type: 'SET_SORT'; sort: SortPreference }
  | { type: 'ACKNOWLEDGE_UNVERIFIED'; filterId: string }
  | { type: 'CLEAR_ALL' };

export interface SearchStatePatch {
  baseRevision: number;
  operations: PatchOperation[];
}

export interface FilterConflict {
  id: string;
  type:
    | 'CONTRADICTION'
    | 'EMPTY_RANGE'
    | 'INVALID_DATES'
    | 'UNSUPPORTED_REQUIRED'
    | 'AMBIGUOUS_DESTINATION';
  title: string;
  description: string;
  filterIds: string[];
  resolutionOptions: {
    id: string;
    label: string;
    operations: PatchOperation[];
  }[];
}

export interface SearchState {
  sessionId: string;
  revision: number;
  status: SearchStatus;
  intent: MessageIntent;
  destination: DestinationSelection | null;
  stay: StaySelection | null;
  guests: GuestSelection | null;
  filters: AppliedFilter[];
  sort: SortPreference;
  missingFields: RequiredField[];
  conflicts: FilterConflict[];
  warnings: string[];
  lastUpdatedAt: string;
}

export type ExtractionProviderMode = 'gemini' | 'demo';

export interface ExtractionTelemetry {
  provider: ExtractionProviderMode;
  model: string;
  latencyMs: number;
  thinkingLevel?: string;
}

export interface ExtractionResult {
  intent: MessageIntent;
  assistantMessage: string;
  proposedOperations: PatchOperation[];
  warnings: string[];
  telemetry: ExtractionTelemetry;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  intent?: MessageIntent;
  appliedChangesCount?: number;
  telemetry?: ExtractionTelemetry;
}

export interface HotelOffer {
  offerId: string;
  propertyId: string;
  propertyName: string;
  city: string;
  country: string;
  neighborhood: string;
  propertyType: string;
  familyOperated: boolean;
  chainAffiliated: boolean;
  atmosphere: string[];
  staffLanguages: string[];
  imageUrl: string;
  rating: number;
  reviewCount: number;
  distanceToCenterKm: number;
  distanceToStationKm: number;
  roomTypeId: string;
  roomName: string;
  roomAreaSqm: number;
  bedConfiguration: string;
  separateTwinBeds: boolean;
  soundproofed: boolean;
  yogaFloorSpace: boolean;
  bedsideReadingLights: number;
  rainShower: boolean;
  wifiAvailable: boolean;
  wifiQuality: 'basic' | 'strong' | 'fiber';
  ratePlanId: string;
  rateName: string;
  nightlyPriceEur: number;
  totalPriceEur: number;
  currency: 'EUR';
  breakfastIncluded: boolean;
  freeCancellation: boolean;
  refundable: boolean;
  payAtProperty: boolean;
  matchedPreferences: { id: string; label: string }[];
  missedPreferences: { id: string; label: string }[];
  highlights: string[];
  demoLabel: string;
}

export interface NoResultSuggestion {
  id: string;
  title: string;
  description: string;
  estimatedProperties: number;
  estimatedOffers: number;
  operations: PatchOperation[];
}

export interface HotelSearchResult {
  searchId: string;
  appliedRevision: number;
  inventoryMode: 'DEMO';
  matchedProperties: number;
  matchedOffers: number;
  currency: 'EUR';
  nights: number;
  offers: HotelOffer[];
  noResultSuggestions: NoResultSuggestion[];
  executedAt: string;
}

export interface SessionBundle {
  state: SearchState;
  messages: ConversationMessage[];
  lastSearch: HotelSearchResult | null;
  providerConfig: {
    activeProvider: ExtractionProviderMode;
    geminiConfigured: boolean;
    geminiModel: string;
  };
}
