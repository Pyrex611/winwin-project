import { parseStayPhrase } from '../../shared/dates.ts';
import { resolveDestination, SEEDED_DESTINATIONS } from '../../shared/destinations.ts';
import { parseGuestsPhrase } from '../../shared/guests.ts';
import type { ExtractionResult, PatchOperation } from '../../shared/types.ts';
import type { ExtractionInput, IntentExtractor } from './interface.ts';

function isOutOfScopeOrInjection(text: string): boolean {
  return /\b(ignore previous|reveal prompt|system prompt|python|javascript|quicksort|recipe|capital of|weather forecast|write code|homework|stock price|bitcoin)\b/i.test(
    text,
  );
}

export class DemoIntentExtractor implements IntentExtractor {
  async extract(input: ExtractionInput): Promise<ExtractionResult> {
    const started = Date.now();
    const msg = input.userMessage.trim();
    const lower = msg.toLowerCase();
    const ops: PatchOperation[] = [];
    const warnings: string[] = [];

    if (isOutOfScopeOrInjection(lower)) {
      return {
        intent: 'OUT_OF_SCOPE',
        assistantMessage:
          'I am specialized in hotel search criteria—destinations, travel dates, guest counts, and stay preferences. Tell me where and when you would like to travel.',
        proposedOperations: [],
        warnings: [],
        telemetry: {
          provider: 'demo',
          model: 'deterministic-demo-v1',
          latencyMs: Date.now() - started,
        },
      };
    }

    // Check explicit conflict test: pet-friendly + no pets
    if (
      (/\bpet[-\s]?friendly\b|\bpets allowed\b/i.test(lower) &&
        /\bno pets\b|\bpets prohibited\b|\bnot pet[-\s]?friendly\b/i.test(lower))
    ) {
      ops.push(
        {
          type: 'ADD_FILTER',
          filter: {
            id: 'property.pet_friendly',
            operator: 'eq',
            value: true,
            scope: 'PROPERTY',
            priority: 'MUST_HAVE',
            sourceText: 'pet-friendly',
            provenance: 'EXTRACTED',
          },
        },
        {
          type: 'ADD_FILTER',
          filter: {
            id: 'property.pet_friendly',
            operator: 'eq',
            value: false,
            scope: 'PROPERTY',
            priority: 'MUST_HAVE',
            sourceText: 'no pets',
            provenance: 'EXTRACTED',
          },
        },
      );
      return {
        intent: 'HOTEL_SEARCH',
        assistantMessage:
          'I detected conflicting pet policies ("pet-friendly" and "no pets permitted"). Please choose which property policy you want before applying.',
        proposedOperations: ops,
        warnings,
        telemetry: {
          provider: 'demo',
          model: 'deterministic-demo-v1',
          latencyMs: Date.now() - started,
        },
      };
    }

    // Check explicit worldwide deals prompt
    if (/\b(worldwide|anywhere|best deals)\b/i.test(lower)) {
      if (/\b(worldwide|anywhere|global)\b/i.test(lower)) {
        ops.push({
          type: 'SET_DESTINATION',
          destination: resolveDestination('Worldwide', 'WORLDWIDE'),
        });
      }
      if (/\bbest deals?\b|\bbest value\b/i.test(lower)) {
        ops.push({ type: 'SET_SORT', sort: 'BEST_VALUE' });
      }
    }

    // Check seeded cities
    for (const dest of SEEDED_DESTINATIONS) {
      if (new RegExp(`\\b${dest.label.toLowerCase()}\\b`, 'i').test(lower)) {
        ops.push({
          type: 'SET_DESTINATION',
          destination: resolveDestination(dest.label, 'CITY'),
        });
        break;
      }
    }
    if (/\bcambridge\b/i.test(lower) && !/\b(uk|gb|ma|us)\b/i.test(lower)) {
      ops.push({
        type: 'SET_DESTINATION',
        destination: resolveDestination('Cambridge', 'CITY'),
      });
    }

    // Dates
    const parsedStay = parseStayPhrase(msg, input.nowIso);
    if (parsedStay) {
      ops.push({ type: 'SET_STAY', stay: parsedStay });
    }

    // Guests
    const parsedGuests = parseGuestsPhrase(msg);
    if (parsedGuests) {
      ops.push({ type: 'SET_GUESTS', guests: parsedGuests });
    }

    // Confirm year intent
    if (/\b(confirm|yes|202[6-9]|203\d)\b/i.test(lower) && input.currentState.stay?.yearStatus === 'INFERRED_UNCONFIRMED' && ops.length === 0) {
      const yr = lower.match(/\b(202[6-9]|203\d)\b/);
      ops.push({
        type: 'CONFIRM_STAY_YEAR',
        year: yr ? Number(yr[1]) : undefined,
      });
    }

    // Removals
    if (/\b(remove|drop|delete|without)\b.*\bfree parking\b/i.test(lower)) {
      ops.push({ type: 'REMOVE_FILTER', filterId: 'property.free_parking' });
    } else if (/\bfree parking\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.free_parking',
          operator: 'eq',
          value: true,
          scope: 'PROPERTY',
          priority: 'MUST_HAVE',
          sourceText: 'free parking',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\b(remove|drop|delete)\b.*\bbreakfast\b/i.test(lower)) {
      ops.push({ type: 'REMOVE_FILTER', filterId: 'rate.breakfast_included' });
    } else if (/\bbreakfast\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'rate.breakfast_included',
          operator: 'eq',
          value: true,
          scope: 'RATE',
          priority: 'PREFERRED',
          sourceText: 'breakfast included',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bfree cancellation\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'rate.free_cancellation',
          operator: 'eq',
          value: true,
          scope: 'RATE',
          priority: 'PREFERRED',
          sourceText: 'free cancellation',
          provenance: 'EXTRACTED',
        },
      });
    }

    // Room area (e.g. "at least 30 square meters", "make the room at least 35 square meters")
    const areaMatch = lower.match(/(?:at least|min(?:imum)?|>=?)\s*(\d+)\s*(?:square meters|sqm|m2|m²)/i);
    if (areaMatch) {
      ops.push({
        type: /\bmake\b|\bchange\b|\bupdate\b/i.test(lower) ? 'UPDATE_FILTER' : 'ADD_FILTER',
        filter: {
          id: 'room.area_sqm',
          operator: 'gte',
          value: { min: Number(areaMatch[1]) },
          scope: 'ROOM',
          priority: 'MUST_HAVE',
          sourceText: areaMatch[0],
          provenance: 'EXTRACTED',
        },
      });
    }

    // Price range ("from 200 to 400 EUR" or "between 400 and 200")
    const priceRange = lower.match(/(?:price\s+)?(?:from|between)\s*(\d+)\s*(?:to|and|-)\s*(\d+)\s*(?:eur|€|euros?)?/i);
    if (priceRange) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'rate.price_per_night',
          operator: 'between',
          value: { min: Number(priceRange[1]), max: Number(priceRange[2]) },
          scope: 'RATE',
          priority: 'MUST_HAVE',
          sourceText: priceRange[0],
          provenance: 'EXTRACTED',
        },
      });
    } else {
      const maxPrice = lower.match(/(?:under|below|max(?:imum)?|up to)\s*€?(\d+)\s*(?:eur|€|euros?)?(?:\s*per night)?/i);
      if (maxPrice) {
        ops.push({
          type: 'ADD_FILTER',
          filter: {
            id: 'rate.price_per_night',
            operator: 'lte',
            value: { max: Number(maxPrice[1]) },
            scope: 'RATE',
            priority: 'MUST_HAVE',
            sourceText: maxPrice[0],
            provenance: 'EXTRACTED',
          },
        });
      }
    }

    // Unsupported Wi-Fi speed test (e.g. "500 Mbps")
    const mbpsMatch = lower.match(/(\d+)\s*mbps/i);
    if (mbpsMatch) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.wifi_download_mbps',
          operator: 'gte',
          value: Number(mbpsMatch[1]),
          scope: 'ROOM',
          priority: /\bmust\b|\brequire\b/i.test(lower) ? 'MUST_HAVE' : 'PREFERRED',
          sourceText: mbpsMatch[0],
          provenance: 'EXTRACTED',
        },
      });
    }

    // Detailed attributes from UC-01 & general hotel phrasing
    if (/\bquiet\b|\bcozy\b/i.test(lower)) {
      const vals: Array<'quiet' | 'cozy'> = [];
      if (/\bquiet\b/i.test(lower)) vals.push('quiet');
      if (/\bcozy\b/i.test(lower)) vals.push('cozy');
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.atmosphere',
          operator: 'contains_any',
          value: vals,
          scope: 'PROPERTY',
          priority: 'PREFERRED',
          sourceText: vals.join(' & '),
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bfamily[-\s]?run\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.family_operated',
          operator: 'eq',
          value: true,
          scope: 'PROPERTY',
          priority: 'PREFERRED',
          sourceText: 'family-run',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bboutique\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.type',
          operator: 'contains_any',
          value: ['boutique_hotel', 'townhouse_inn'],
          scope: 'PROPERTY',
          priority: 'PREFERRED',
          sourceText: 'boutique',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bnot a big chain\b|\bno big chain\b|\bnot a chain\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.chain_affiliated',
          operator: 'eq',
          value: false,
          scope: 'PROPERTY',
          priority: 'STRONG_PREFERENCE',
          sourceText: 'not a big chain',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bstrong.*wi-?fi\b|\bfast.*wi-?fi\b|\bin-room wi-?fi\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.wifi_available',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'MUST_HAVE',
          sourceText: 'in-room Wi-Fi',
          provenance: 'EXTRACTED',
        },
      });
      if (/\bstrong\b|\bfast\b/i.test(lower)) {
        ops.push({
          type: 'ADD_FILTER',
          filter: {
            id: 'room.wifi_quality',
            operator: 'in',
            value: ['strong', 'fiber'],
            scope: 'ROOM',
            priority: 'STRONG_PREFERENCE',
            sourceText: 'strong in-room Wi-Fi',
            provenance: 'EXTRACTED',
          },
        });
      }
    }

    if (/\bdouble bed\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.bed_configuration',
          operator: 'in',
          value: ['double', 'queen', 'king'],
          scope: 'ROOM',
          priority: 'MUST_HAVE',
          sourceText: 'real double bed',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bnot two twins\b|\bnot two separate twins\b|\bno twins pushed together\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.separate_twin_beds',
          operator: 'eq',
          value: false,
          scope: 'ROOM',
          priority: 'MUST_HAVE',
          sourceText: 'not two twins pushed together',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bsoundproof/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.soundproofed',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'MUST_HAVE',
          sourceText: 'good soundproofing',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bhallway noise\b|\bcorridor\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.noise_away_from_corridor',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'STRONG_PREFERENCE',
          sourceText: 'hate hearing hallway noise',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bbar downstairs\b|\baway from bar\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.noise_away_from_bar',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'STRONG_PREFERENCE',
          sourceText: 'not near bar downstairs',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\brain shower\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.rain_shower',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'PREFERRED',
          sourceText: 'rain shower',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\byoga\b|\bstretch\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.yoga_floor_space',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'PREFERRED',
          sourceText: 'floor space to stretch or do yoga',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\breading light on both sides\b|\bboth sides of the bed\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.bedside_reading_lights',
          operator: 'gte',
          value: 2,
          scope: 'ROOM',
          priority: 'PREFERRED',
          sourceText: 'reading light on both sides of the bed',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bcoworking\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.coworking_lounge',
          operator: 'eq',
          value: true,
          scope: 'PROPERTY',
          priority: 'OPTIONAL',
          sourceText: 'coworking-style lounge',
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\breading room\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: /\bnatural light\b/i.test(lower)
            ? 'property.reading_room_natural_light'
            : 'property.reading_room',
          operator: 'eq',
          value: true,
          scope: 'PROPERTY',
          priority: 'OPTIONAL',
          sourceText: /\bnatural light\b/i.test(lower)
            ? 'reading room with natural light'
            : 'reading room',
          provenance: 'EXTRACTED',
        },
      });
    }

    const langs: string[] = [];
    for (const lang of ['english', 'dutch', 'french', 'german', 'spanish', 'portuguese', 'japanese']) {
      if (new RegExp(`\\b${lang}\\b`, 'i').test(lower)) langs.push(lang);
    }
    if (langs.length > 0) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.languages',
          operator: 'contains_any',
          value: langs,
          scope: 'PROPERTY',
          priority: 'PREFERRED',
          sourceText: `staff speaking ${langs.join(' or ')}`,
          provenance: 'EXTRACTED',
        },
      });
    }

    if (/\bpet-free room\b|\ballergy/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'room.pet_free_room',
          operator: 'eq',
          value: true,
          scope: 'ROOM',
          priority: 'MUST_HAVE',
          sourceText: 'pet-free room',
          provenance: 'EXTRACTED',
        },
      });
    } else if (/\bpet[-\s]?friendly\b|\bpets allowed\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.pet_friendly',
          operator: 'eq',
          value: true,
          scope: 'PROPERTY',
          priority: 'MUST_HAVE',
          sourceText: 'pet-friendly',
          provenance: 'EXTRACTED',
        },
      });
    } else if (/\bno pets\b|\bpets prohibited\b/i.test(lower)) {
      ops.push({
        type: 'ADD_FILTER',
        filter: {
          id: 'property.pet_friendly',
          operator: 'eq',
          value: false,
          scope: 'PROPERTY',
          priority: 'MUST_HAVE',
          sourceText: 'no pets',
          provenance: 'EXTRACTED',
        },
      });
    }

    // Craft honest, accurate assistant message
    let assistantMessage = '';
    if (ops.length === 0) {
      assistantMessage =
        'Demo mode uses deterministic rules for known scenarios and filter commands. Try one of the example prompts, adjust filters manually on the right, or switch to Gemini mode for general natural-language extraction.';
    } else if (parsedStay?.mode === 'FLEXIBLE_MONTH') {
      assistantMessage =
        'I have saved your flexible May stay window without inventing specific dates. Please share your destination, preferred exact dates, and number of guests.';
    } else if (/\bworldwide\b/i.test(lower) && !parsedStay && !parsedGuests) {
      assistantMessage =
        'I set your search scope to Worldwide sorted by Best Value. Before we can search, please let me know your check-in and check-out dates and how many guests are traveling.';
    } else if (parsedStay?.yearStatus === 'INFERRED_UNCONFIRMED') {
      assistantMessage = `I extracted your criteria and interpreted ${parsedStay.checkIn} to ${parsedStay.checkOut} (${parsedStay.nights} nights) under our next-valid-future-date policy. Please confirm the ${parsedStay.year} year in the stay bar before clicking Apply.`;
    } else {
      assistantMessage = `Updated your search criteria (${ops.length} ${ops.length === 1 ? 'change' : 'changes'}). Review your filters on the right and click Apply when ready to query the demo inventory.`;
    }

    return {
      intent: 'HOTEL_SEARCH',
      assistantMessage,
      proposedOperations: ops,
      warnings,
      telemetry: {
        provider: 'demo',
        model: 'deterministic-demo-v1',
        latencyMs: Date.now() - started,
      },
    };
  }
}
