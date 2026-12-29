# winwin — Canonical Filter Ontology & Contract Reference

The company objective requires supporting **1,000+ highly detailed hotel filters**. Rather than stuffing 1,000 ad-hoc conditions into an LLM system prompt, **winwin** separates the **Canonical Filter Ontology** (owned by engineering and versioned independently of prompts) from the **Extraction Engine** and **Supplier Capability Mapping**.

---

## 1. Two-Speed Ontology Strategy: 1,345-Target Taxonomy vs. MVP Verified Core

### 1.1 Production Target Architecture (20 Domains · 1,345 Attributes)

| # | Domain | Target Definitions | Primary Scope |
| :-: | :--- | :---: | :--- |
| 1 | Property identity & classification | 60 | `PROPERTY` |
| 2 | Accommodation configuration | 70 | `PROPERTY` / `ROOM` |
| 3 | Room dimensions & layout | 75 | `ROOM` |
| 4 | Beds & sleeping arrangements | 65 | `ROOM` |
| 5 | In-room amenities | 110 | `ROOM` |
| 6 | Bathroom facilities | 45 | `ROOM` |
| 7 | Internet & work facilities | 55 | `ROOM` / `PROPERTY` |
| 8 | Noise, comfort & sleep quality | 60 | `ROOM` / `PROPERTY` |
| 9 | Property facilities | 100 | `PROPERTY` |
| 10 | Wellness & fitness | 55 | `PROPERTY` |
| 11 | Food & dining | 65 | `PROPERTY` / `RATE` |
| 12 | Accessibility | 80 | `PROPERTY` / `ROOM` |
| 13 | Sustainability | 35 | `PROPERTY` |
| 14 | Security & safety | 35 | `PROPERTY` / `ROOM` |
| 15 | Location & transportation | 100 | `LOCATION` |
| 16 | Pricing & rate conditions | 90 | `RATE` |
| 17 | Booking & cancellation policies | 70 | `RATE` / `STAY` |
| 18 | Staff & service | 55 | `PROPERTY` |
| 19 | Family & pet accommodation | 40 | `PROPERTY` / `ROOM` |
| 20 | Reviews & guest experience | 80 | `PROPERTY` |
| | **Total Production Target** | **1,345** | |

### 1.2 Verified MVP Catalogue (`src/shared/catalogue.ts`)
This MVP ships **56 active, strongly typed canonical filters** across **15 core domains**, directly powering the **Haarlem boutique request**, **May flexible window**, **Worldwide best deals**, pricing ranges, accessibility, family/pet scoping, and unsupported telemetry edge cases (`room.wifi_download_mbps`).

Each filter definition follows this contract:
```typescript
interface FilterDefinition {
  id: string;                // Stable canonical key e.g. "room.area_sqm"
  label: string;             // Human UI label
  domain: string;            // Ontology domain
  scope: 'PROPERTY' | 'ROOM' | 'RATE' | 'LOCATION' | 'STAY';
  dataType: 'BOOLEAN' | 'NUMBER' | 'RANGE' | 'ENUM' | 'MULTI_ENUM';
  operators: FilterOperator[];
  unit?: string;             // e.g. "sqm", "EUR", "km", "mbps"
  allowedValues?: string[];
  synonyms: string[];
  supportStatus: 'SUPPORTED' | 'PARTIALLY_SUPPORTED' | 'DISPLAY_ONLY' | 'UNSUPPORTED';
  defaultPriority: 'MUST_HAVE' | 'STRONG_PREFERENCE' | 'PREFERRED' | 'OPTIONAL';
}
```

---

## 2. Scope Discipline & Supplier Capability Mapping

### 2.1 Why Scope Must Be Explicit (`PROPERTY` vs `ROOM` vs `RATE`)
Real hotel GDS/OTA suppliers store property metadata, room-type specs, and rate-plan conditions as separate entities. Treating every attribute as a flat hotel-level boolean creates false positives:
- **Wi-Fi**: Strong lobby Wi-Fi (`PROPERTY`) does not guarantee strong in-room Wi-Fi (`ROOM`).
- **Beds**: A hotel offering *some* double suites and *some* joined twins must be evaluated at the **`ROOM`** level, not at the hotel average.
- **Pets**: A pet-friendly hotel (`property.pet_friendly = true`) can legitimately offer allergy/pet-free rooms (`room.pet_free_room = true`).
- **Evaluation Invariant**: In `SeededInventoryProvider`, all `MUST_HAVE` and `STRONG_PREFERENCE` conditions evaluate **together against the exact same `(property, roomType, ratePlan)` tuple**—preventing split-match bugs where Room A satisfies size (`34 m²`) while Room B satisfies soundproofing.

### 2.2 Honest Capability Flags
Every attribute carries one of four supplier capability statuses:
- `SUPPORTED` — Verified directly against structured inventory fields.
- `PARTIALLY_SUPPORTED` — Mapped heuristically or inconsistently populated across suppliers.
- `DISPLAY_ONLY` — Rendered as informational context; cannot filter backend inventory.
- `UNSUPPORTED` — Not exposed by inventory providers (e.g., `room.wifi_download_mbps`: *"at least 500 Mbps"*). Retained transparently as an unverified preference if soft, or flagged as a blocker if `MUST_HAVE`.

---

## 3. Hard Constraints vs. Soft Preferences

Language cues determine whether a filter excludes inventory or influences ranking:

| Language Signal | Assigned Priority | Backend Evaluator Behavior |
| :--- | :--- | :--- |
| *"must"*, *"requires"*, *"at least 30 m²"*, *"not two twins"*, explicit budget bounds | `MUST_HAVE` | Hard filter — non-matching `(property, room, rate)` offers excluded |
| *"hate hearing hallway noise"*, *"strong Wi-Fi"*, *"not a big chain"* | `STRONG_PREFERENCE` | High-weight constraint — excluded on direct mismatch in strict pass; primary candidate for gentle relaxation messaging |
| *"ideally"*, *"I'd love"*, *"would be great"*, *"preferably"* | `PREFERRED` | Soft scoring boost (+weight) — non-matching offers remain visible with explicit `missedPreferences` annotation |
| *"bonus points"*, *"nice to have"* | `OPTIONAL` | Lightweight ranking tie-breaker & highlight badge |

---

## 4. Representative JSON Payloads

### 4.1 Normalized Haarlem Request (18 Extracted Filters)
```json
{
  "intent": "HOTEL_SEARCH",
  "destination": {
    "canonicalId": "haarlem-nl",
    "label": "Haarlem",
    "country": "Netherlands",
    "countryCode": "NL",
    "scope": "CITY"
  },
  "stay": {
    "mode": "EXACT",
    "checkIn": "2027-08-15",
    "checkOut": "2027-08-18",
    "nights": 3,
    "year": 2027,
    "yearStatus": "INFERRED_UNCONFIRMED"
  },
  "guests": {
    "adults": 1,
    "children": [],
    "rooms": 1,
    "source": "EXPLICIT_SOLO"
  },
  "filters": [
    { "id": "property.type", "operator": "contains_any", "value": ["boutique_hotel", "townhouse_inn"], "scope": "PROPERTY", "priority": "PREFERRED" },
    { "id": "property.family_operated", "operator": "eq", "value": true, "scope": "PROPERTY", "priority": "PREFERRED" },
    { "id": "property.chain_affiliated", "operator": "eq", "value": false, "scope": "PROPERTY", "priority": "STRONG_PREFERENCE" },
    { "id": "property.atmosphere", "operator": "contains_any", "value": ["quiet", "cozy"], "scope": "PROPERTY", "priority": "PREFERRED" },
    { "id": "room.area_sqm", "operator": "gte", "value": { "min": 30 }, "scope": "ROOM", "priority": "MUST_HAVE" },
    { "id": "room.wifi_available", "operator": "eq", "value": true, "scope": "ROOM", "priority": "MUST_HAVE" },
    { "id": "room.wifi_quality", "operator": "in", "value": ["strong", "fiber"], "scope": "ROOM", "priority": "STRONG_PREFERENCE" },
    { "id": "room.bed_configuration", "operator": "in", "value": ["double", "queen", "king"], "scope": "ROOM", "priority": "MUST_HAVE" },
    { "id": "room.separate_twin_beds", "operator": "eq", "value": false, "scope": "ROOM", "priority": "MUST_HAVE" },
    { "id": "room.soundproofed", "operator": "eq", "value": true, "scope": "ROOM", "priority": "MUST_HAVE" },
    { "id": "room.noise_away_from_corridor", "operator": "eq", "value": true, "scope": "ROOM", "priority": "STRONG_PREFERENCE" },
    { "id": "room.noise_away_from_bar", "operator": "eq", "value": true, "scope": "ROOM", "priority": "STRONG_PREFERENCE" },
    { "id": "room.rain_shower", "operator": "eq", "value": true, "scope": "ROOM", "priority": "PREFERRED" },
    { "id": "room.yoga_floor_space", "operator": "eq", "value": true, "scope": "ROOM", "priority": "PREFERRED" },
    { "id": "room.bedside_reading_lights", "operator": "gte", "value": 2, "scope": "ROOM", "priority": "PREFERRED" },
    { "id": "property.coworking_lounge", "operator": "eq", "value": true, "scope": "PROPERTY", "priority": "OPTIONAL" },
    { "id": "property.reading_room_natural_light", "operator": "eq", "value": true, "scope": "PROPERTY", "priority": "OPTIONAL" },
    { "id": "property.languages", "operator": "contains_any", "value": ["english", "dutch"], "scope": "PROPERTY", "priority": "PREFERRED" }
  ],
  "missingFields": ["stay_year_confirmation"],
  "conflicts": [],
  "status": "NEEDS_CLARIFICATION"
}
```

### 4.2 Flexible Month (`"I need something in May"`)
```json
{
  "intent": "HOTEL_SEARCH",
  "destination": null,
  "stay": {
    "mode": "FLEXIBLE_MONTH",
    "month": 5,
    "year": 2027,
    "checkIn": null,
    "checkOut": null
  },
  "guests": null,
  "missingFields": ["destination", "stay", "guests"],
  "status": "NEEDS_CLARIFICATION"
}
```

### 4.3 Worldwide Best Value (`"Suggest best deals worldwide"`)
```json
{
  "intent": "HOTEL_SEARCH",
  "destination": {
    "canonicalId": "worldwide",
    "label": "Worldwide",
    "scope": "WORLDWIDE"
  },
  "sort": "BEST_VALUE",
  "missingFields": ["stay", "guests"],
  "status": "NEEDS_CLARIFICATION"
}
```
