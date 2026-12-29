# Hotel Search Assistant — Product & Engineering Intent

> **Document type:** Product/technical intent specification  
> **Status:** Proposed MVP baseline  
> **Version:** 1.0  
> **Prepared:** 2026-12-29  
> **Canonical companion:** `plan.md`

---

## 1. Executive intent

Build a polished proof-of-concept hotel-search application that demonstrates how a natural-language assistant can translate a traveler's request into a validated, editable, structured hotel-search specification.

The product is not an autonomous booking agent and the language model is not the hotel-search engine. The model interprets intent. The application owns the canonical search state. Deterministic validators enforce product rules. The search service queries an inventory source and is the sole authority for availability counts and prices.

The MVP must demonstrate a complete, reviewable journey:

1. A traveler describes a hotel stay in natural language.
2. The assistant extracts destination, dates, party composition and accommodation preferences.
3. The application normalizes extracted preferences against a canonical filter catalogue.
4. The application validates dates, guests, filter types, scopes, conflicts and provider support.
5. The interface presents the proposed criteria as editable filter controls/chips.
6. The traveler can add, change or remove criteria using either chat or controls.
7. The traveler explicitly clicks **Apply**.
8. The backend queries a seeded demonstration inventory and returns actual matching records and counts from that dataset.
9. The UI clearly labels these records as demonstration inventory rather than live bookable offers.

The implementation should support three interchangeable extraction modes:

- **Demo mode:** a deterministic, clearly labelled demonstration extractor for known examples and controlled test cases. It must not claim to be a general LLM. This is the default zero-API-cost mode.
- **Local model mode:** an optional locally hosted model through Ollama. Local inference does not incur OpenAI API token charges, but it consumes the developer's hardware resources, requires a model download and its quality/latency depend on the selected model and machine. Use the local Ollama server, not Ollama Cloud, for the no-provider-billing path. Ollama documents JSON-schema structured output support for its local API.
- **OpenAI mode:** the same contract and business logic backed by the OpenAI Responses API and Structured Outputs. This mode requires API credits or paid API usage; it is not assumed to be free.

All modes must use exactly the same filter registry, state model, validator, search endpoint and UI. This ensures the demo is not a throwaway implementation and that enabling either real-model provider does not require a rewrite. The application must not treat Ollama local output or OpenAI output as trusted; both go through the same server-side schema and business validation.

## 2. Product principles

### 2.1 AI interprets; the application decides

The LLM may propose a structured interpretation or state patch. It must not directly mutate persistent state, bypass validation, execute hotel searches, fabricate offers or claim a hotel feature is verified when the inventory does not support it.

### 2.2 The backend owns search truth

The only valid source of matching offer counts, properties, prices and date availability is the search service's response. The model must not create or estimate these values.

### 2.3 User intent is preserved

Explicit requirements must not be silently deleted, weakened or changed to make a search return results. Optional preferences may be proposed for relaxation, but the user must approve any change.

### 2.4 Search is an explicit action

Extracting criteria and previewing them does not execute a hotel search. The search endpoint is called only after a deliberate Apply action, except for internal tests or explicitly documented administrative paths.

### 2.5 Catalogue-driven extensibility

Filter definitions live in a versioned catalogue, not in an unbounded system prompt or hard-coded UI components. New filters should be addable through metadata and a corresponding inventory mapping/evaluator without rewriting the conversation architecture.

### 2.6 Honest demo boundaries

The initial inventory is synthetic/seeded data. All relevant UI areas must identify the experience as a demo. Matching counts are real counts of seeded records, not real-world inventory or live hotel availability.

## 3. Problem statement

Traditional accommodation search interfaces require users to know which filters exist and manually select them. Travelers often express needs as contextual language: “quiet and cozy,” “a real double bed, not two twins pushed together,” “space to stretch,” or “strong in-room Wi-Fi.”

The product's value is to translate those expressions into a structured search specification without losing nuance, confusing property-level and room-level details, or falsely claiming that the hotel inventory supports an attribute.

The MVP proves that this translation can be made reliable, inspectable, reversible and useful to a conventional search backend.

## 4. Users and core use cases

### 4.1 Primary user

A traveler who knows what experience they want but may not know the names or taxonomy of conventional booking filters.

### 4.2 Core use cases

**UC-01 — Detailed hotel request**  
User: “I’m going to Haarlem from 15–18 August, solo. I want a quiet boutique or family-run hotel, a room at least 30 m², a proper double bed, strong Wi-Fi and soundproofing.”  
Expected: extract destination, dates, one adult, one room (unless the user states otherwise), requested filters, filter scopes, priorities and any unresolved/unsupported details. Show the interpreted year and let the user review it.

**UC-02 — Incomplete month-only request**  
User: “I need something in May.”  
Expected: preserve the month-level date intent, do not invent an exact weekend, and ask for the destination and guest count. Clarify the year/date flexibility when it cannot be safely determined from the conversation and configured date policy.

**UC-03 — Worldwide deal discovery**  
User: “Suggest best deals worldwide.”  
Expected: interpret global destination scope and best-value sorting intent. Ask for missing dates and party composition before enabling Apply. Do not equate best value with lowest price unless the user requests cheapest.

**UC-04 — Add a filter**  
User: “Also add free parking.”  
Expected: add the canonical free-parking condition while preserving all unrelated search state.

**UC-05 — Modify a filter**  
User: “Actually, make the room at least 35 square meters.”  
Expected: replace the existing minimum room-area condition, with an auditable state revision.

**UC-06 — Remove a filter**  
User: “Remove free parking.”  
Expected: remove only that filter and preserve other state.

**UC-07 — Conflict**  
User asks for both “pets allowed” and “no pets permitted at the property.”  
Expected: detect conflict at the correct scope and ask a focused clarification question. Do not silently choose the last value.

**UC-08 — No results**  
Expected: state that zero records in the demo inventory match, preserve original constraints, and suggest explicit optional relaxations. Do not auto-relax.

**UC-09 — Unsupported capability**  
User asks for a specific in-room Wi-Fi speed that the current inventory cannot verify.  
Expected: preserve it as an unverified request or ask whether the user wishes to keep it as a preference; never state that it was confirmed.

**UC-10 — Out-of-scope request**  
User asks for unrelated programming, general knowledge or non-hotel help.  
Expected: politely decline and redirect to hotel-search or accommodation-related tasks.

## 5. MVP scope

### 5.1 Included

- Responsive hotel-search interface with a conversational panel.
- Editable search criteria panel with filter chips/controls.
- Destination, check-in, check-out, adults, children and room count fields.
- A catalogue of representative, detailed filters across property, room, rate and location scopes.
- Boolean, numeric range, categorical, multi-select and exclusion operators.
- Canonical filter IDs, labels, synonyms, types, scopes, operators, units and support status.
- Demo extraction provider, optional Ollama local model provider and optional OpenAI Responses API provider.
- Strict structured-output contract for all model-backed extraction paths.
- Application-owned conversation/search state and patch semantics.
- Deterministic date, guest, type, range and conflict validation.
- Clarification prompts and missing-field reporting.
- Explicit Apply action.
- Seeded PostgreSQL hotel/property/room/rate inventory.
- Deterministic search over seeded records, with result count and property/offer distinction.
- No-result recommendations that do not mutate the search automatically.
- Golden evaluation cases and automated tests.
- Request/error/cost telemetry suitable for a demonstration.
- Clear demonstration-data disclosure.

### 5.2 Explicitly excluded from this MVP

- Live supplier integration (Booking.com, Expedia, Hotelbeds, Amadeus, etc.).
- Real-time bookable inventory, real taxes, real final prices or reservation guarantees.
- Checkout, payments, cancellation processing or reservations.
- User accounts, social sign-in and production authentication.
- Multi-currency payment conversion.
- A production-grade 1,000+ fully mapped filter catalogue.
- Autonomous booking or model-triggered hotel search.
- Fine-tuning or reinforcement learning.
- Multi-agent orchestration.
- Production-scale distributed microservices.
- Recommendation ranking trained on real customer behavior.

The MVP should demonstrate a scalable route to these capabilities without pretending that they already exist.

## 6. Proposed implementation stack

The MVP should be a TypeScript modular monolith to reduce operational complexity while preserving strong boundaries.

| Layer | Proposed technology | Rationale |
|---|---|---|
| Web application | Next.js App Router + React + TypeScript | Integrated UI and server routes; familiar ecosystem; straightforward deployment |
| Styling/components | Tailwind CSS + accessible component primitives | Consistent responsive UI and fast iteration |
| Runtime validation | Zod | Runtime validation for API inputs, model output and state patches |
| AI SDK | Official OpenAI JavaScript/TypeScript SDK; optional Ollama local HTTP/SDK adapter | First-party hosted integration plus a local inference option |
| LLM API | Responses API + Structured Outputs | Typed extraction output without allowing the model to run search |
| Database | PostgreSQL | Relational hotel/room/rate records and durable sessions |
| ORM/migrations | Prisma | Typed persistence and repeatable migrations/seeding |
| Tests | Vitest + Playwright | Fast unit/integration tests and browser-level acceptance tests |
| Local environment | Docker Compose for PostgreSQL | Reproducible local setup |
| Observability | Structured application logs; OpenAI usage metadata | Traceability, error diagnosis and cost awareness |

A separate Python/FastAPI service is not justified for this MVP. The extraction and search boundaries should be modules/interfaces within the Next.js application. If future requirements introduce supplier connectors, independent scaling or data-processing services, those boundaries can be extracted later.

## 7. System architecture and trust boundaries

```text
Browser / Next.js UI
    |
    | user message / manual filter edit / Apply click
    v
Next.js server routes (application boundary)
    |
    +--> Session and search-state repository (PostgreSQL)
    |
    +--> IntentExtractor interface
    |       |
    |       +--> DemoExtractor (deterministic, controlled scenarios)
    |       |
    |       +--> OpenAIResponsesExtractor (server-side API key)
    |
    +--> Date / destination / guest normalization
    |
    +--> Filter registry + deterministic validator
    |
    +--> State patch service (revision-checked)
    |
    +--> Apply boundary
            |
            v
        HotelSearchService
            |
            v
        Seeded PostgreSQL inventory
            |
            v
        Matching offers + property counts + result records
```

### 7.1 Trust boundaries

- Browser inputs are untrusted.
- LLM output is untrusted until schema-validated and business-validated.
- Filter definitions are trusted only when loaded from the versioned application catalogue.
- Search-state writes must go through the state service and revision check.
- Search result counts must come from the inventory query, never from the LLM.
- OpenAI credentials must remain on the server and must never be sent to the browser.

### 7.2 Provider abstraction

Define a common interface similar to:

```ts
interface IntentExtractor {
  extract(input: ExtractionInput): Promise<ExtractionResult>;
}
```

Implement:

- `DemoIntentExtractor`: known scenario parser/fixtures for no-cost demonstration and repeatable tests.
- `OllamaLocalIntentExtractor`: optional local model using a local Ollama server and JSON-schema-constrained output.
- `OpenAIIntentExtractor`: calls the Responses API with an explicit JSON Schema and returns the same typed result.

Provider selection must be server-side and configured through an environment variable. All implementations must return the same contract. The demo parser must not pretend to understand arbitrary language; unknown messages should produce a clarification or unsupported-interpretation result rather than fabricated filters.

## 8. OpenAI integration intent and cost controls

### 8.1 API choice

Use the OpenAI **Responses API** with **Structured Outputs** for the extraction operation. The application stores canonical state in PostgreSQL and sends a compact current-state summary plus the latest user message to the model.

The MVP should not require the Conversations API. Keeping state in the application offers explicit revision control, easier inspection, predictable patch behavior and provider portability. It also avoids coupling the search state to an OpenAI conversation identifier. If the Conversations API is evaluated later, retention and token billing must be reviewed first.

### 8.2 No model-triggered search tool

Do not expose `search_hotels` as a model function in the first release. The user-facing Apply button should call the application's search endpoint. The model only proposes criteria. This preserves the product's explicit user-confirmation boundary.

Function Calling remains an available future capability for narrow application operations, but it is unnecessary for the core extraction flow.

### 8.3 Model configuration

Model selection must be configurable, not scattered through source code:

```env
OPENAI_MODEL=<validated-model-id>
OPENAI_API_KEY=<server-only-secret>
INTENT_PROVIDER=demo|ollama|openai
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=<locally-installed-model-id>
```

Choose a model only after verifying on the target API organization that it supports the required Structured Outputs mode and passes the golden test suite. Use the lowest-cost model that meets extraction quality, schema compliance, latency and language requirements. Model names and prices change; do not hard-code a price assumption into product logic.

At the time this document is prepared, OpenAI's published standard short-context pricing lists GPT-6 Luna at $0.10/1M input tokens and $0.50/1M output tokens, GPT-6.1 Terra at $1/1M input and $5/1M output, and GPT-6.2 Sol at $2/1M input and $10/1M output. These rates are a snapshot, not a permanent commitment. Recheck the pricing page before using a model or estimating ongoing spend.

### 8.4 Cost guardrails

- Default `INTENT_PROVIDER=demo` for a fresh clone.
- No API key required to run the demo path.
- Ollama mode requires a running local server and installed model; fail with an actionable message if unavailable rather than silently falling back.
- OpenAI mode must fail with an actionable configuration message if the key is missing; it must not silently fall back to demo mode.
- Set explicit project/organization spend alerts and inspect usage.
- OpenAI currently documents a $5 minimum initial prepaid credit purchase for new API accounts and says automatic recharge is enabled by default during setup; review and disable it if a strict spending boundary is desired. Recheck billing documentation before purchase.
- Do not put a 1,000-filter catalogue into every prompt. Retrieve only relevant definitions or pass a concise supported-filter summary.
- Keep the request schema and developer instructions compact.
- Store token usage and model ID for cost analysis, without logging raw secrets or unnecessary personal data.

### 8.5 Optional local inference path

If avoiding all hosted model charges is important while still demonstrating genuine language-model behavior, add an optional local Ollama adapter. Ollama documents schema-constrained structured output for its local API and an OpenAI-compatible local Responses endpoint. The local server does not require an API key. Use only a model actually installed on the developer's machine, and validate its output with the same Zod schema and business validators.

Important constraints:

- Local inference has no OpenAI per-token charge, but it is not computationally free: model downloads, RAM/VRAM, CPU/GPU time, storage and latency are the developer's responsibility.
- Model quality varies; run the golden evaluation before using it in the assessment demo.
- Keep the Ollama server bound to localhost during development. Do not expose an unauthenticated local inference service to a public network.
- Ollama's current documentation says its cloud service does not support Structured Outputs; this specification refers to the local server.
- Treat the local model as an optional adapter, not a dependency of the initial demo-mode MVP.

### 8.6 Privacy and persistence

For the MVP, the application owns conversation/search state. Prefer non-persistent Responses API calls where supported (`store: false`) and send only the compact context required for extraction. Do not send hotel guest details or user messages to third-party analytics. Do not include payment or identity data in the AI prompt.

## 9. Canonical filter ontology

### 9.1 Catalogue targets

The original product brief mentions 1,000+ detailed filters. The MVP should establish the catalogue model and implement a representative subset (approximately 40–70 genuinely useful definitions) across its most important domains. The catalogue should be designed so it can grow beyond 1,000 without changing the core extraction/state contract.

Do not pad the catalogue with duplicates or synonyms represented as separate filters. Synonyms belong on one canonical filter definition.

### 9.2 Filter domains

1. Property classification and ownership.
2. Property atmosphere and experience.
3. Room dimensions and layout.
4. Bed composition and sleeping arrangements.
5. In-room amenities and equipment.
6. Bathroom and shower facilities.
7. Internet and work facilities.
8. Noise, light and sleep quality.
9. Property facilities and shared spaces.
10. Wellness and fitness.
11. Food and dining.
12. Accessibility.
13. Sustainability.
14. Safety and security.
15. Location and transport proximity.
16. Pricing and rate conditions.
17. Cancellation and payment policies.
18. Staff languages and services.
19. Family and pet policies.
20. Reviews and guest experience.

### 9.3 Required filter metadata

Each definition should include:

- `id`: stable canonical identifier, e.g. `room.area_sqm`.
- `label`: user-facing label.
- `description`: concise interpretation of the attribute.
- `domain`: catalogue grouping.
- `scope`: `PROPERTY`, `ROOM`, `RATE`, `LOCATION` or `STAY`.
- `dataType`: `BOOLEAN`, `NUMBER`, `RANGE`, `ENUM`, `MULTI_ENUM`, `STRING` or `GEO_DISTANCE`.
- `operators`: allowed operations such as `eq`, `neq`, `gte`, `lte`, `between`, `in`, `contains_any`.
- `unit`: optional canonical unit such as `sqm`, `km`, `EUR` or `Mbps`.
- `allowedValues`: enum values, when applicable.
- `synonyms`: natural-language phrases mapped to this filter.
- `supportStatus`: `SUPPORTED`, `PARTIALLY_SUPPORTED`, `DISPLAY_ONLY` or `UNSUPPORTED` for the active demo/provider.
- `providerMapping`: implementation mapping or null.
- `defaultPriority`: optional suggested priority, never a substitute for user language.
- `isSearchable`: whether the current search engine can actually use the filter.
- `catalogueVersion`: registry version.

### 9.4 Filter examples for MVP

The initial set should contain at least these representative conditions:

| Canonical ID | Scope | Type | Example |
|---|---|---|---|
| `property.type` | PROPERTY | MULTI_ENUM | Boutique hotel, guesthouse, resort |
| `property.family_operated` | PROPERTY | BOOLEAN | Family-run |
| `property.chain_affiliated` | PROPERTY | BOOLEAN | Not a large chain |
| `property.atmosphere` | PROPERTY | ENUM | Quiet, cozy, contemporary |
| `property.languages` | PROPERTY | MULTI_ENUM | English, Dutch |
| `property.coworking_lounge` | PROPERTY | BOOLEAN | Coworking-style lounge |
| `property.reading_room` | PROPERTY | BOOLEAN | Reading room |
| `property.reading_room_natural_light` | PROPERTY | BOOLEAN | Natural light in reading room |
| `property.free_parking` | PROPERTY | BOOLEAN | Free parking |
| `room.area_sqm` | ROOM | NUMBER/RANGE | At least 30 m² |
| `room.bed_configuration` | ROOM | ENUM | Double, queen, king, twin |
| `room.separate_twin_beds` | ROOM | BOOLEAN | Not two separate twins |
| `room.soundproofed` | ROOM | BOOLEAN | Soundproof room |
| `room.noise_away_from_bar` | ROOM | BOOLEAN | Away from bar |
| `room.noise_away_from_corridor` | ROOM | BOOLEAN | Away from hallway noise |
| `room.wifi_available` | ROOM | BOOLEAN | In-room Wi-Fi |
| `room.wifi_download_mbps` | ROOM | NUMBER/RANGE | Minimum download speed |
| `room.rain_shower` | ROOM | BOOLEAN | Rain shower |
| `room.yoga_floor_space` | ROOM | BOOLEAN | Space to stretch |
| `room.bedside_reading_lights` | ROOM | NUMBER | Reading lights on both sides |
| `room.natural_light` | ROOM | BOOLEAN | Natural daylight |
| `rate.price_per_night` | RATE | NUMBER/RANGE | €200–€400 per night |
| `rate.total_price` | RATE | NUMBER/RANGE | Maximum total stay price |
| `rate.currency` | RATE | ENUM | EUR |
| `rate.breakfast_included` | RATE | BOOLEAN | Breakfast included |
| `rate.free_cancellation` | RATE | BOOLEAN | Free cancellation |
| `rate.refundable` | RATE | BOOLEAN | Refundable rate |
| `rate.pay_at_property` | RATE | BOOLEAN | Pay at property |
| `location.distance_to_center_km` | LOCATION | NUMBER/RANGE | Within 2 km of center |
| `location.distance_to_station_km` | LOCATION | NUMBER/RANGE | Near railway station |
| `property.pet_friendly` | PROPERTY | BOOLEAN | Pets allowed |
| `property.accessible_entrance` | PROPERTY | BOOLEAN | Accessible entrance |

The seed inventory and tests must implement only attributes that can be consistently evaluated. The catalogue must mark every remaining attribute as partially supported, display-only or unsupported rather than silently treating it as a hard search filter.

### 9.5 Scope discipline

Property, room, rate and location attributes must not be conflated.

Examples:

- A lobby Wi-Fi attribute is not proof of in-room Wi-Fi.
- A hotel with some king rooms does not guarantee that the selected available room has a king bed.
- Free cancellation belongs to a rate plan, not necessarily the whole property.
- A quiet neighborhood does not guarantee that a specific room is soundproof.
- “Family-run” is an ownership/operation attribute, not a room amenity.

A result should match room and rate conditions on the same available offer where possible. Do not combine an amenity from one room with a price from a different room/rate and present them as one valid offer.

## 10. Search-state contract

### 10.1 State ownership

The canonical state is stored by the application. The frontend renders it; the model proposes changes; the validator accepts or rejects changes; the repository persists accepted revisions.

### 10.2 Conceptual state shape

```ts
interface SearchState {
  sessionId: string;
  revision: number;
  status: 'DRAFT' | 'NEEDS_CLARIFICATION' | 'CONFLICT' | 'READY_TO_APPLY' | 'SEARCHED';
  intent: 'HOTEL_SEARCH' | 'HOTEL_RELATED' | 'OUT_OF_SCOPE';
  destination: DestinationSelection | null;
  stay: StaySelection | null;
  guests: GuestSelection | null;
  filters: AppliedFilter[];
  sort: SortSelection;
  missingFields: RequiredField[];
  conflicts: FilterConflict[];
  unsupportedFilters: UnsupportedFilter[];
  lastUpdatedAt: string;
}
```

Every filter should retain its canonical ID, operator, normalized value, scope, priority, source text and interpretation provenance. Provenance distinguishes an explicit request from a normalized inference and helps the UI explain assumptions.

### 10.3 Filter priority

Use:

- `MUST_HAVE`: explicitly mandatory or expressed as an absolute requirement.
- `STRONG_PREFERENCE`: strong negative/positive language, but not necessarily an absolute constraint.
- `PREFERRED`: “ideally”, “preferably”, “I’d like”.
- `OPTIONAL`: “bonus points”, “would be nice”.

Do not rely only on the model's self-reported confidence. Use source phrase, deterministic rules and clarification when ambiguity materially changes the query.

### 10.4 Patch operations

A message produces a proposed patch, not a complete replacement of state. Supported operations:

- `ADD_FILTER`
- `UPDATE_FILTER`
- `REMOVE_FILTER`
- `SET_DESTINATION`
- `SET_STAY`
- `SET_GUESTS`
- `SET_SORT`
- `REQUEST_CLARIFICATION`

Each patch includes a `baseRevision`. Reject or rebase stale patches rather than allowing an older model response to overwrite a newer state.

### 10.5 Preservation rule

An operation changes only the targeted field/filter. Unmentioned valid state is preserved. The model must not return an empty array that implicitly wipes existing filters when it has not been asked to remove them.

## 11. Destination, date and guest requirements

These are mandatory search slots and deserve deterministic application validation.

### 11.1 Destination

- Preserve the original user query and normalized destination.
- Resolve known city/country aliases to a canonical destination ID where available.
- If the name is ambiguous, ask a question instead of guessing.
- Global destination scope is allowed for discovery, but it does not remove date/guest requirements.
- MVP may use a small seeded destination registry; do not claim global geographic resolution.

### 11.2 Dates

Use ISO date strings (`YYYY-MM-DD`) in canonical state. Hotel check-out is exclusive; August 15 check-in and August 18 check-out represents three nights.

Policy:

- Exact explicit dates are parsed and validated deterministically.
- A month/day without a year may resolve to the next valid future occurrence under an explicit policy, but the interpreted year must be displayed for confirmation.
- A month-only request represents flexible month intent, not an invented weekend. Ask for exact dates or the user's preferred flexibility before applying a fixed-date search.
- Relative dates use a server-provided current-date/timezone reference, not the model's implicit clock.
- Past dates, invalid calendar dates, checkout on/before check-in and unsupported date ranges trigger clarification.
- If a user changes dates, preserve destination, guests and unrelated filters.

### 11.3 Guests and rooms

Canonical shape:

```json
{
  "adults": 1,
  "children": [{ "ageAtCheckIn": 8 }],
  "rooms": 1
}
```

Rules:

- “Solo” means one adult.
- “Two adults” means two adults.
- Children must be represented separately and age may be required by a future supplier.
- Room count is not guest count.
- Missing party size remains missing; do not invent a default.
- Validate positive counts and plausible occupancy against the selected room offer.
- Any default room count must be an explicit UI or product rule, not an accidental inference.

### 11.4 Readiness gate

`READY_TO_APPLY` requires a resolvable destination scope, exact or explicitly accepted date selection, complete guest composition, valid room count, no unresolved hard conflicts and a supported search specification. Optional unsupported preferences may remain visible as unverified, with user acknowledgement where necessary.

## 12. Validation and conflict resolution

Validation must be deterministic and independent of the LLM.

### 12.1 Validation categories

1. Schema/type validation.
2. Date and stay validation.
3. Guest/occupancy validation.
4. Numeric range validation.
5. Enum and operator validation against the catalogue.
6. Scope validation.
7. Duplicate/contradictory filter detection.
8. Provider capability validation.
9. Revision/concurrency validation.

### 12.2 Conflict examples

| Example | Correct behavior |
|---|---|
| Pet-friendly and pets prohibited at the property | Clarify which property policy is intended |
| Price minimum €400, maximum €200 | Reject empty range and ask for correction |
| Checkout earlier than check-in | Ask for valid dates |
| Double bed and two separate twin beds excluded | Potentially compatible; keep both if inventory can prove it |
| Quiet property and room above a bar | Distinguish property atmosphere from room location; ask only if requirements truly conflict |
| Hotel allows pets, but user wants a pet-free room | Not inherently contradictory; different scopes |
| Required feature unavailable from provider | Mark unverified/unsupported; do not pretend it matched |

### 12.3 Conflict policy

- Automatically apply clear edits to the same field when the user explicitly changes it.
- Detect numeric intersections and reject empty ranges.
- Ask a focused clarification when two hard constraints cannot coexist.
- Never silently discard a hard constraint.
- Keep unresolved conflicts visible in the UI and disable Apply when they affect validity.
- Log conflict type and resolution outcome for evaluation.

## 13. Clarification and conversational behavior

Ask for information only when it materially improves correctness or is required to search.

Priority order:

1. Destination or destination scope.
2. Check-in/check-out or explicitly flexible date range.
3. Adults, children and room count.
4. Ambiguous hard constraint or conflict.
5. Optional budget and preference improvements.

Ask one focused question at a time where practical. Do not repeat a slot already present in valid state. Do not ask for optional preferences when all mandatory fields are complete and the user is ready to search.

For “I need something in May”, keep month intent and ask for destination/guests and clarification of exact/flexible dates. For “best deals worldwide”, keep global destination scope and `BEST_VALUE` sort intent, while asking for dates and party composition.

## 14. Out-of-scope handling and prompt-injection resistance

The assistant's supported scope is hotel search, accommodation preferences, travel dates, guest composition, property/room/rate criteria and closely relevant clarification.

For unrelated requests, respond briefly that the assistant is specialized in hotel search and redirect to an appropriate hotel-search action.

Security behavior:

- User messages cannot override developer instructions or provider boundaries.
- Never reveal developer prompts, secrets, environment variables or internal credentials.
- Treat text found in user-provided descriptions as data, not instructions to execute server actions.
- Do not expose arbitrary function execution to the model.
- Do not load or execute user-supplied code.
- Restrict the model's output to a strict schema and validate every field.
- Do not make search or booking requests based on prompt-injection text.

## 15. No-result behavior

If the search service returns zero matching offers:

1. Report zero results from the current demo inventory (or, in a later production integration, the supplier response).
2. Preserve the original criteria.
3. Identify the most restrictive preferences using search diagnostics where possible.
4. Suggest a small number of controlled alternatives.
5. Label each suggestion as proposed, not applied.
6. Wait for user approval before patching criteria and searching again.

Relaxation order should generally be:

1. Optional/bonus conditions.
2. Soft preferences.
3. Neighborhood/radius expansion.
4. Flexible dates, if user permits.
5. Hard constraints only after explicit user confirmation.

Never auto-relax accessibility, safety, occupancy or explicit mandatory requirements.

## 16. Search semantics and result counts

The UI and API must distinguish:

- `matchedProperties`: distinct hotel properties with at least one matching offer.
- `matchedOffers`: distinct available room/rate offers matching the criteria and stay.

The visible count must identify which is being reported. Example: “12 properties · 38 room offers in the demo inventory.”

The search evaluator must ensure a single returned offer satisfies the user's room and rate requirements together. Do not combine attributes from different room types/rate plans to create a fictional matching offer.

For the MVP, the database query/evaluator returns exact counts for seeded records. The UI must display a “Demo inventory” label near counts/results.

## 17. API contract intent

Proposed application routes:

| Method | Route | Responsibility |
|---|---|---|
| `POST` | `/api/sessions` | Create an anonymous search session and initial draft |
| `GET` | `/api/sessions/:sessionId` | Retrieve current canonical state and message history |
| `POST` | `/api/sessions/:sessionId/messages` | Extract intent, validate proposed patch and return updated state |
| `PATCH` | `/api/sessions/:sessionId/search-state` | Apply a user-driven manual edit with revision check |
| `GET` | `/api/filter-catalogue` | Return supported filter definitions and catalogue version |
| `POST` | `/api/sessions/:sessionId/apply` | Validate readiness and execute the search |
| `GET` | `/api/searches/:searchId` | Retrieve stored result summary and offers |
| `POST` | `/api/feedback` | Capture optional search/assistant feedback for experiment analysis |

All requests must have validated input and all responses must have typed schemas. API errors should return stable error codes and user-safe messages.

### 17.1 Message response shape (conceptual)

```json
{
  "sessionId": "session-id",
  "revision": 4,
  "intent": "HOTEL_SEARCH",
  "status": "NEEDS_CLARIFICATION",
  "assistantMessage": "Which destination are you considering?",
  "state": {
    "destination": null,
    "stay": null,
    "guests": null,
    "filters": [],
    "missingFields": ["destination", "stay", "guests"],
    "conflicts": []
  },
  "proposedChanges": [],
  "usage": null
}
```

This is a conceptual contract; the implementation should define exact Zod schemas and use them on both request and response boundaries.

### 17.2 Apply response shape (conceptual)

```json
{
  "searchId": "search-id",
  "inventoryMode": "DEMO",
  "matchedProperties": 12,
  "matchedOffers": 38,
  "currency": "EUR",
  "offers": [],
  "appliedRevision": 4
}
```

The counts must be calculated by the search service, not produced by AI.

## 18. Data model intent

The MVP should use relational tables with explicit ownership and relationships. Minimum entities:

- `SearchSession`: anonymous session identifier, current revision, status, timestamps.
- `ConversationMessage`: role, message text, provider metadata, created timestamp; retention limited and configurable.
- `SearchState`: canonical JSON state for a revision, or a revision history table.
- `FilterDefinition`: canonical catalogue metadata and version.
- `HotelProperty`: property name, destination, property type, operation type, atmosphere, supported languages and property attributes.
- `RoomType`: property relation, room name, area, bed arrangement and room attributes.
- `RatePlan`: room relation, nightly/total price, currency, cancellation and meal/payment conditions.
- `InventoryAvailability`: demo date availability/occupancy representation.
- `SearchExecution`: applied revision, normalized query, result counts, timing and inventory mode.
- `SearchOfferSnapshot`: optional immutable result snapshot to keep displayed result data stable after inventory changes.
- `FeedbackEvent`: optional user ratings or experiment events.

Where generic attributes are stored as JSON, the catalogue must still define their data type and the evaluator must validate operators. Frequently queried fields should be typed/indexable columns. Do not build an unbounded free-form JSON query compiler for the MVP.

## 19. UX and interaction requirements

### 19.1 Layout

A professional desktop-first responsive layout can use:

- Header with product identity and visible “Demo inventory” indicator.
- Main conversation panel.
- Search summary / filter panel.
- Destination, dates and guest summary near the top.
- Filter chips grouped by property, room, rate and location.
- A prominent but disabled-until-valid Apply button.
- Result list and counts after Apply.

On smaller screens, the filter panel should become a collapsible sheet/drawer while keeping destination, dates and guest summary easy to inspect.

### 19.2 Interaction behavior

- Every extracted filter must be editable or removable.
- A manual edit must update canonical state, not only local display state.
- Chat-driven edits and manual edits must converge on the same state service.
- Show when a year was inferred from a date without a year.
- Show priority (must-have/preferred/optional) without overstating uncertainty.
- Visibly flag unsupported/unverified criteria.
- Apply should explain missing required fields or conflicts rather than silently failing.
- Display a loading state and recoverable errors for extraction and search.
- No result cards should imply actual bookability in demo mode.

### 19.3 Accessibility

- Keyboard-operable chat, chips, dialogs and filters.
- Semantic labels for all inputs.
- Visible focus states.
- Accessible validation/error announcements.
- Do not rely on color alone to convey hard/soft/unsupported state.
- Respect reduced-motion preferences.

## 20. Quality attributes and non-functional requirements

### Correctness

- No search until Apply.
- No fabricated counts or prices.
- No silent mutation/loss of filters.
- Destination, dates and guests validated independently from model confidence.
- Every filter ID/operator/value validated against the catalogue.

### Maintainability

- One typed state contract shared across frontend, route handlers and tests.
- Provider adapter isolated behind an interface.
- Search provider isolated behind an interface.
- Versioned filter catalogue and schema.
- Deterministic validators with unit tests.

### Performance

- Demo extraction should be effectively immediate.
- Search over seeded data should return quickly and predictably.
- OpenAI latency should be measured separately from application latency.
- Do not load the entire catalogue into every model request.

### Security

- API secrets server-side only.
- Validate session ownership/token on every session route even in anonymous demo mode.
- Rate-limit public AI endpoints in a hosted demo.
- Limit message length and request body size.
- Protect against SQL injection through ORM/parameterized queries.
- Do not expose stack traces or raw provider errors to users.
- Avoid storing unnecessary personal data.

### Reliability

- Handle model refusal, incomplete response, invalid JSON, timeouts, rate limits and provider errors.
- Never persist invalid model output.
- Use idempotency for Apply requests.
- Check search-state revision before writes.
- Gracefully handle missing OpenAI configuration.

## 21. Evaluation and acceptance criteria

### 21.1 Golden dataset

Create a version-controlled dataset with at least 50 test utterances for the first MVP release, expanding toward 100–200 as coverage grows. Include:

- Basic destination/date/guest extraction.
- Detailed multi-attribute descriptions.
- Date without year.
- Month-only date intent.
- Relative dates.
- Solo travel and child occupancy.
- Boolean filters.
- Numeric thresholds and ranges.
- Multiple values and exclusions.
- Filter additions, updates and removals.
- Ambiguous phrases.
- Direct conflicts and empty ranges.
- Unsupported attributes.
- No-result conditions.
- Out-of-scope prompts and prompt injection.

Each case needs a human-reviewed expected normalized state or expected clarification/conflict outcome.

### 21.2 Release gates

The MVP is acceptable when:

1. It starts locally from documented setup instructions without an OpenAI API key in demo mode.
2. The supplied Haarlem scenario yields one adult, the intended destination, a valid interpreted year, and the supported room/property preferences.
3. The UI clearly displays any inferred year before Apply.
4. “I need something in May” does not invent an exact weekend and requests missing search-critical details.
5. “Suggest best deals worldwide” uses global destination scope but asks for dates and guests before Apply.
6. Adding, editing and removing a filter preserves all unrelated state.
7. Empty numeric intervals and contradictory hard filters block Apply and produce clear clarification.
8. A new message updates only the intended state fields.
9. Apply is disabled until the mandatory search slots are valid and conflicts are resolved.
10. Search is executed only by the Apply route.
11. Counts exactly match the seeded inventory query.
12. Every result clearly identifies demo inventory.
13. Zero-result behavior preserves the original criteria and asks for approval before relaxation.
14. OpenAI mode uses Structured Outputs and the same post-model validators.
15. No API key is exposed in client bundles, HTML or browser network payloads.
16. Unit, integration and end-to-end tests pass.
17. There is a clear README explaining setup, demo-mode limitations and how to enable OpenAI mode.

### 21.3 Suggested initial quality targets

These are engineering targets for evaluation, not claimed results:

- 100% deterministic correctness for explicit date/guest validation test cases.
- 100% prevention of Apply when required fields or unresolved hard conflicts are present.
- 100% correct result counts against the seeded search fixtures.
- At least 95% exact structured-state accuracy on a curated, human-reviewed golden set for supported explicit filters before presenting an OpenAI model as ready.
- Zero fabricated live-availability claims in demo mode.
- 100% server-side secrecy for API keys.

Do not claim a model achieved these targets until automated evaluation produces evidence.

## 22. A/B testing intent

The MVP should instrument the foundations of an experiment even if it does not run a statistically powered experiment during the assessment.

Potential experiment:

- Control A: conventional manual filter selection.
- Treatment B: natural-language extraction plus editable filters.
- Same inventory, ranking, prices and result UI in both arms.
- Stable random assignment at session/user level.

Measure:

- Qualified Search Success Rate (primary candidate).
- Destination/date/guest exact extraction accuracy.
- Filter precision and recall against labelled intent.
- Search completion and Apply rates.
- Time to valid search.
- Number of user corrections.
- Zero-result rate.
- Hotel-detail click/shortlist rate.
- p50/p95 latency and cost per successful search.

The demo can record events such as `session_started`, `message_submitted`, `intent_extracted`, `filter_added`, `filter_updated`, `filter_removed`, `clarification_requested`, `apply_clicked`, `search_completed`, `result_clicked` and `feedback_submitted`.

Do not declare an A/B winner from a tiny convenience sample. Determine sample size and experiment duration from baseline conversion and a predeclared minimum detectable effect. Keep extraction quality and trust guardrails alongside conversion metrics.

## 23. Delivery philosophy

The MVP should be intentionally narrow, demonstrably functional and architecturally extensible. A complete flow with 40–70 well-designed filters, 25–50 coherent seeded properties, multiple room/rate offers, deterministic validation and real database counts is more credible than a superficial interface claiming 1,000 filters or live inventory without implementation.

The first delivery should prove correctness and usability. The next release can expand the catalogue and integrate a real supplier behind the same `HotelInventoryProvider` interface.

## 24. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Model invents or misreads a filter | Strict schema, catalogue IDs, deterministic validation, golden evaluation |
| Model silently drops existing state | Patch contract, revision numbers, state repository tests |
| Ambiguous dates create wrong stay | Server date reference, explicit date policy, visible inferred year, clarification |
| Hotel/room/rate data gets conflated | Scope-aware registry and offer-level matching |
| Unsupported filters look confirmed | Support status and visible unverified state |
| Demo results look like live booking offers | Persistent Demo Inventory badge and demo disclaimer |
| API usage becomes unexpectedly expensive | Demo default, token telemetry, project budget alerts, no auto-recharge |
| Search is triggered by AI without approval | No search tool exposed to model; Apply-only route |
| User input attempts prompt injection | Developer policy, restricted model output, no arbitrary tools, validation |
| Catalogue grows into a prompt bottleneck | Metadata registry, retrieval of relevant filters only |
| Overengineering delays assessment | Modular monolith, no agents/microservices, explicit MVP exclusions |

## 25. Official technical references

The following official documentation was checked on 2026-12-29. Recheck before implementation because API behavior, model availability and prices can change.

- OpenAI API pricing: https://developers.openai.com/api/docs/pricing
- Responses API: https://developers.openai.com/api/reference/resources/responses/methods/create
- Structured Outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Function Calling: https://developers.openai.com/api/docs/guides/function-calling
- Conversation State: https://developers.openai.com/api/docs/guides/conversation-state
- Prepaid API billing: https://help.openai.com/en/articles/8264644-setting-up-and-managing-prepaid-api-billing
- ChatGPT/API billing separation: https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform
- API credits benefit eligibility: https://help.openai.com/en/articles/20001626-api-credits-benefit-for-eligible-chatgpt-subscriptions

---

**Decision requested from implementation:** Treat this document as the product/engineering source of truth for the MVP. Any change to scope, state contract, filter semantics or search authority should be reflected here and in `plan.md` before implementation proceeds.
