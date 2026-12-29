# winwin — System Architecture & Engineering Specification

> **"We are not allowing an LLM to perform hotel searches. We are using an LLM to translate unstructured user intent into a validated, deterministic search specification. The application owns conversation state, the filter registry defines the supported search vocabulary, and the backend remains the sole authority for hotel availability, pricing, and search results."**

---

## 1. Four-Layer Natural Language Search Orchestration

Instead of a monolithic prompt-driven chatbot, winwin separates natural-language interpretation from search execution across four cleanly bounded layers:

```text
Traveler Message
       │
       ▼
[1. Intelligence Layer]      Gemini Interactions API (gemini-helium, JSON Schema)
       │                     or Deterministic Demo Parser -> Patch Proposals
       ▼
[2. Knowledge Layer]         Canonical Filter Catalogue (scopes, operators, synonyms,
       │                     provider support status: SUPPORTED | UNSUPPORTED)
       ▼
[3. Application Layer]       Zod schema check · Date/Guest resolution · Revision lock
       │                     Conflict detection · Missing-slot blocking · Apply gate
       ▼
[User Reviews & Clicks Apply]
       │
       ▼
[4. Search Layer]            Deterministic SeededInventoryProvider (or live GDS/OTA)
                             Property/Room/Rate tuple matching · Exact offer counts
                             Counterfactual zero-result relaxation engine
```

### Trust Boundaries
The language model is **never** permitted to:
- Invent hotel inventory counts, nightly rates, discounts, or room availability.
- Guess missing party sizes or invent exact weekend dates from month-only queries (`"in May"`).
- Mutate `SearchState` directly or trigger a backend search without explicit user review and click on **Apply search**.
- Silently resolve contradictory constraints or drop explicit `MUST_HAVE` requirements.

Furthermore, if the LLM provider is unavailable or rate-limited, travelers can immediately inspect, add, toggle, prioritize, and remove filters manually or switch to the offline deterministic parser without losing search functionality.

---

## 2. LLM Orchestration Configuration (`src/server/ai/gemini-extractor.ts`)

- **SDK & Endpoint**: `@google/genai` Interactions API (`ai.interactions.create`) with `store: false` so canonical conversation state stays wholly server-managed.
- **Default Model**: `gemini-helium` (free-tier compatible via server-side `GEMINI_API_KEY` environment variable).
- **Schema Enforcement**: Strict `response_format` JSON Schema (`GEMINI_EXTRACTION_JSON_SCHEMA` in `src/shared/schemas.ts`) backed by secondary server-side `Zod` validation.
- **Adaptive Reasoning**: Dynamic `thinking_level` (`low` for routine messages/edits, `medium` for long multi-clause utterances > 200 characters).
- **Prompt Injection & Domain Boundary**: Queries unrelated to lodging (code generation, trivia, prompt-reveal attempts) classify as `intent: "OUT_OF_SCOPE"`, emit zero `PatchOperation` items, and leave `SearchState` unchanged.

---

## 3. State Management & Lifecycle

### 3.1 Revision-Checked Patch Model (`src/shared/patch-engine.ts`)
Every turn produces typed incremental operations rather than overwriting the entire state:
- `SET_DESTINATION`, `SET_STAY`, `CONFIRM_STAY_YEAR`, `SET_GUESTS`, `SET_SORT`
- `ADD_FILTER`, `UPDATE_FILTER`, `REMOVE_FILTER`

All mutations execute through `applyPatch(currentState, operations, nowIso, expectedBaseRevision)`. Optimistic locking rejects stale client/concurrent updates with `RevisionConflictError` (`HTTP 409`). Apply calls additionally require an `idempotencyKey` (`${sessionId}_rev_${revision}`) cached in `SessionStore` to prevent duplicate backend searches on double-clicks or retries.

### 3.2 Explicit State Transitions (`SearchState.status`)
1. `DRAFT` — Initial state or criteria being assembled.
2. `NEEDS_CLARIFICATION` — Required search blockers missing (destination, exact check-in/check-out, inferred year confirmation, or guest party size).
3. `CONFLICT` — Validation detected a contradiction (`pet_friendly` true vs false, `min > max`, `checkOut <= checkIn`, double vs twin bed conflict, or ambiguous destination). **Blocks Apply.**
4. `READY_TO_APPLY` — All required fields valid, confirmed, and conflict-free.
5. `RESULTS_AVAILABLE` — Executed search returned ≥ 1 matching property/room offer.
6. `RESULTS_EMPTY` — Executed search returned 0 matches; counterfactual relaxations generated without mutating original criteria.

---

## 4. Highest-Priority Validation Rules

### 4.1 Destination Resolution (`src/shared/destinations.ts`)
- Distinguishes city entities (`haarlem-nl`), global discovery (`WORLDWIDE`), and homonyms (`Cambridge, UK` vs `Cambridge, MA`; `Harlem, NY` vs `Haarlem, NL`) via explicit conflict disambiguation options.

### 4.2 Dates & Year Inference (`src/shared/dates.ts`)
- Server-anchored (`nowIso`) ISO 8601 calendar arithmetic with **exclusive check-out** (`2027-08-15` to `2027-08-18` = 3 nights).
- Month/day ranges lacking an explicit year resolve deterministically to `nextValidFutureOccurrence` (`yearStatus: 'INFERRED_UNCONFIRMED'`) and render an inline **Confirm year / Change dates** control before allowing Apply.
- Month-only requests (`"I need something in May"`) store `mode: 'FLEXIBLE_MONTH'` and block exact search until exact dates are chosen.
- Inverted or past dates (`checkOut <= checkIn`, past years) surface explicit validation errors rather than silent auto-correction.

### 4.3 Guest Occupancy (`src/shared/guests.ts`)
- `"Traveling solo"` -> `adults: 1, rooms: 1`.
- Distinguishes adults, children (with `ageAtCheckIn`), and requested rooms (`"two rooms"` ≠ `"two adults"`).
- **Missing guests never default silently to 1 or 2**; missing occupancy sets `missingFields` and blocks Apply.

---

## 5. Conflict Detection & Zero-Result Relaxation

### 5.1 Deterministic Conflict Engine (`src/shared/validators.ts`)
Before readiness passes, `validateSearchState()` inspects active filters for:
- **Contradictory Booleans**: e.g. `property.pet_friendly = true` alongside `false`. Notably differentiates **property rules vs room preferences** (`property.pet_friendly = true` + `room.pet_free_room = true` is a valid non-contradiction).
- **Empty Numeric Intersections**: e.g. `rate.price_per_night` `min > max`.
- **Mutual Bed Incompatibility**: e.g. `room.bed_configuration = "double"` + `room.separate_twin_beds = true`.
- **Unsupported `MUST_HAVE` Conditions**: Attributes marked `UNSUPPORTED` in inventory capability mapping (`room.wifi_download_mbps`) flag transparently so users can downgrade priority to `PREFERRED` or remove them without false promises.

### 5.2 Counterfactual Zero-Result Recovery (`src/server/inventory/search-engine.ts`)
When an executed search yields `0` qualifying offers:
1. Original traveler criteria remain **100% untouched**.
2. Soft/preferred constraints never caused 0 results on their own (`evaluateOffers` only excludes on `MUST_HAVE` and `STRONG_PREFERENCE`).
3. The engine runs deterministic counterfactual queries (e.g., relaxing `room.area_sqm` from `30 m²` to `25 m²`, downgrading a `MUST_HAVE` constraint to `PREFERRED`, widening price caps by +20%, or removing individual restrictive `MUST_HAVE` rules) and surfaces **exact verified property counts** per option (`"Yields 2 properties in Haarlem"`). Changes stage only upon user click.

---

## 6. A/B Testing & Experimentation Blueprint

To validate whether conversational search genuinely helps travelers find better stays—rather than merely generating more filter clicks—production rollout uses a 50/50 user/session-level randomized experiment:

- **Control A (Traditional Search)**: Standard manual filter sidebar + conventional search bar.
- **Treatment B (winwin AI Search)**: Natural-language assistant + live editable structured criteria + explicit Apply review.
- **Invariant Shared Infrastructure**: Identical inventory, pricing, availability, and ranking engine across both arms.

### Primary North-Star Metric
- **Qualified Search Success Rate**: Percentage of initiated search sessions yielding valid, user-approved criteria, at least 1 relevant available property offer, and downstream engagement (hotel inspection / shortlist / booking click). Avoids gaming broad low-precision searches.

### Diagnostic Metric Suite & Guardrails
| Category | Tracked Signals |
| :--- | :--- |
| **Extraction Quality** | Destination/date/guest exact match, filter precision & recall on golden human-labeled sets, conflict catch accuracy, honest unsupported-filter flagging |
| **User Experience** | Search completion rate, Apply conversion, median time-to-valid-search, clarification frequency, turns to completion, manual filter edit/override rate |
| **Business & Search** | Zero-result rate, property detail CTR, shortlist rate, search abandonment |
| **System Reliability** | p50/p95 extraction latency, token cost per completed search, schema validation failure rate, **0** verified fabricated availability incidents |
