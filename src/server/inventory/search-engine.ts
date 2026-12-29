import { getFilterDefinition } from '../../shared/catalogue.ts';
import { computeNights } from '../../shared/dates.ts';
import { applyPatch } from '../../shared/patch-engine.ts';
import type {
  AppliedFilter,
  HotelOffer,
  HotelSearchResult,
  NoResultSuggestion,
  RangeValue,
  SearchState,
} from '../../shared/types.ts';
import { SEED_PROPERTIES } from './seed-properties.ts';
import type {
  HotelInventoryProvider,
  SeedProperty,
  SeedRatePlan,
  SeedRoomType,
} from './types.ts';

function evaluateNumeric(
  actual: number,
  filter: AppliedFilter,
): boolean {
  if (typeof filter.value === 'number') {
    if (filter.operator === 'gte') return actual >= filter.value;
    if (filter.operator === 'lte') return actual <= filter.value;
    return actual === filter.value;
  }
  if (
    typeof filter.value === 'object' &&
    filter.value !== null &&
    !Array.isArray(filter.value)
  ) {
    const { min, max } = filter.value as RangeValue;
    if (min !== undefined && actual < min) return false;
    if (max !== undefined && actual > max) return false;
    return true;
  }
  return true;
}

function evaluateSingleFilter(
  filter: AppliedFilter,
  prop: SeedProperty,
  room: SeedRoomType,
  rate: SeedRatePlan,
  nights: number,
): boolean {
  if (filter.supportStatus === 'UNSUPPORTED') {
    // Unverified preferences never claim verified exclusion or inclusion
    return true;
  }

  switch (filter.id) {
    // Property scope
    case 'property.type': {
      const list = Array.isArray(filter.value)
        ? filter.value
        : [String(filter.value)];
      return list.includes(prop.propertyType);
    }
    case 'property.family_operated':
      return prop.familyOperated === Boolean(filter.value);
    case 'property.chain_affiliated':
      return prop.chainAffiliated === Boolean(filter.value);
    case 'property.star_rating':
      return evaluateNumeric(prop.starRating, filter);
    case 'property.atmosphere': {
      const list = Array.isArray(filter.value)
        ? filter.value
        : [String(filter.value)];
      return list.some((a) => prop.atmosphere.includes(a as SeedProperty['atmosphere'][number]));
    }
    case 'property.adults_only':
      return prop.adultsOnly === Boolean(filter.value);
    case 'property.coworking_lounge':
      return prop.coworkingLounge === Boolean(filter.value);
    case 'property.reading_room':
      return prop.readingRoom === Boolean(filter.value);
    case 'property.reading_room_natural_light':
      return prop.readingRoomNaturalLight === Boolean(filter.value);
    case 'property.free_parking':
      return prop.freeParking === Boolean(filter.value);
    case 'property.ev_charging':
      return prop.evCharging === Boolean(filter.value);
    case 'property.bicycle_rental':
      return prop.bicycleRental === Boolean(filter.value);
    case 'property.fitness_room':
      return prop.fitnessRoom === Boolean(filter.value);
    case 'property.sauna_or_spa':
      return prop.saunaOrSpa === Boolean(filter.value);
    case 'property.swimming_pool':
      return prop.swimmingPool === Boolean(filter.value);
    case 'property.restaurant_on_site':
      return prop.restaurantOnSite === Boolean(filter.value);
    case 'property.languages': {
      const list = Array.isArray(filter.value)
        ? filter.value
        : [String(filter.value)];
      return list.some((lang) => prop.staffLanguages.includes(lang.toLowerCase()));
    }
    case 'property.24h_front_desk':
      return prop.frontDesk24h === Boolean(filter.value);
    case 'property.luggage_storage':
      return prop.luggageStorage === Boolean(filter.value);
    case 'property.pet_friendly':
      return prop.petFriendly === Boolean(filter.value);
    case 'property.accessible_entrance':
      return prop.accessibleEntrance === Boolean(filter.value);
    case 'property.elevator':
      return prop.elevator === Boolean(filter.value);
    case 'property.eco_certified':
      return prop.ecoCertified === Boolean(filter.value);
    case 'property.guest_rating':
      return evaluateNumeric(prop.guestRating, filter);

    // Location scope
    case 'location.distance_to_center_km':
      return evaluateNumeric(prop.distanceToCenterKm, filter);
    case 'location.distance_to_station_km':
      return evaluateNumeric(prop.distanceToStationKm, filter);
    case 'location.waterfront_or_canal':
      return prop.waterfrontOrCanal === Boolean(filter.value);

    // Room scope
    case 'room.area_sqm':
      return evaluateNumeric(room.areaSqm, filter);
    case 'room.yoga_floor_space':
      return room.yogaFloorSpace === Boolean(filter.value);
    case 'room.balcony_or_terrace':
      return room.balconyOrTerrace === Boolean(filter.value);
    case 'room.separate_seating_area':
      return room.separateSeatingArea === Boolean(filter.value);
    case 'room.bed_configuration': {
      const list = Array.isArray(filter.value)
        ? filter.value
        : [String(filter.value)];
      return list.includes(room.bedConfiguration);
    }
    case 'room.separate_twin_beds':
      return room.separateTwinBeds === Boolean(filter.value);
    case 'room.bedside_reading_lights':
      return evaluateNumeric(room.bedsideReadingLights, filter);
    case 'room.blackout_curtains':
      return room.blackoutCurtains === Boolean(filter.value);
    case 'room.soundproofed':
      return room.soundproofed === Boolean(filter.value);
    case 'room.noise_away_from_bar':
      return room.noiseAwayFromBar === Boolean(filter.value);
    case 'room.noise_away_from_corridor':
      return room.noiseAwayFromCorridor === Boolean(filter.value);
    case 'room.natural_light':
      return room.naturalLight === Boolean(filter.value);
    case 'room.rain_shower':
      return room.rainShower === Boolean(filter.value);
    case 'room.bathtub':
      return room.bathtub === Boolean(filter.value);
    case 'room.heated_bathroom_floor':
      return room.heatedBathroomFloor === Boolean(filter.value);
    case 'room.wifi_available':
      return room.wifiAvailable === Boolean(filter.value);
    case 'room.wifi_quality': {
      const list = Array.isArray(filter.value)
        ? filter.value
        : [String(filter.value)];
      if (list.includes('strong')) {
        return room.wifiQuality === 'strong' || room.wifiQuality === 'fiber';
      }
      return list.includes(room.wifiQuality);
    }
    case 'room.work_desk':
      return room.workDesk === Boolean(filter.value);
    case 'room.espresso_machine':
      return room.espressoMachine === Boolean(filter.value);
    case 'room.air_conditioning':
      return room.airConditioning === Boolean(filter.value);
    case 'room.mini_fridge':
      return room.miniFridge === Boolean(filter.value);
    case 'room.pet_free_room':
      return room.petFreeRoom === Boolean(filter.value);
    case 'room.in_room_safe':
      return room.inRoomSafe === Boolean(filter.value);

    // Rate scope
    case 'rate.price_per_night':
      return evaluateNumeric(rate.nightlyPriceEur, filter);
    case 'rate.total_price':
      return evaluateNumeric(rate.nightlyPriceEur * nights, filter);
    case 'rate.breakfast_included':
      return rate.breakfastIncluded === Boolean(filter.value);
    case 'rate.free_cancellation':
      return rate.freeCancellation === Boolean(filter.value);
    case 'rate.refundable':
      return rate.refundable === Boolean(filter.value);
    case 'rate.pay_at_property':
      return rate.payAtProperty === Boolean(filter.value);

    default:
      return true;
  }
}

function evaluateOffers(state: SearchState): {
  offers: Array<{ offer: HotelOffer; score: number }>;
  nights: number;
} {
  const nights =
    state.stay?.checkIn && state.stay?.checkOut
      ? computeNights(state.stay.checkIn, state.stay.checkOut) ?? 1
      : 1;

  const adults = state.guests?.adults ?? 1;
  const childrenCount = state.guests?.children.length ?? 0;
  const roomsNeeded = state.guests?.rooms ?? 1;

  const hardFilters = state.filters.filter(
    (f) => f.priority === 'MUST_HAVE' || f.priority === 'STRONG_PREFERENCE',
  );
  const softFilters = state.filters.filter(
    (f) => f.priority === 'PREFERRED' || f.priority === 'OPTIONAL',
  );

  const matched: Array<{ offer: HotelOffer; score: number }> = [];

  for (const prop of SEED_PROPERTIES) {
    // Destination gate
    if (state.destination && state.destination.scope === 'CITY') {
      if (state.destination.canonicalId) {
        if (prop.destinationId !== state.destination.canonicalId) continue;
      } else {
        const q = state.destination.rawQuery.toLowerCase();
        if (!prop.city.toLowerCase().includes(q)) continue;
      }
    }

    // Adults-only property check if children are traveling
    if (childrenCount > 0 && prop.adultsOnly) {
      continue;
    }

    for (const room of prop.roomTypes) {
      // Occupancy & room count check per room category
      const adultsPerRoom = Math.ceil(adults / roomsNeeded);
      const childrenPerRoom = Math.ceil(childrenCount / roomsNeeded);
      if (
        room.availableRooms < roomsNeeded ||
        room.maxAdults < adultsPerRoom ||
        room.maxChildren < childrenPerRoom
      ) {
        continue;
      }

      for (const rate of room.ratePlans) {
        // Strict evaluation on hard constraints for the SAME (prop, room, rate) offer chain
        const passesHard = hardFilters.every((f) =>
          evaluateSingleFilter(f, prop, room, rate, nights),
        );
        if (!passesHard) continue;

        const matchedPreferences: { id: string; label: string }[] = [];
        const missedPreferences: { id: string; label: string }[] = [];

        for (const sf of softFilters) {
          if (sf.supportStatus === 'UNSUPPORTED') continue;
          const label = getFilterDefinition(sf.id)?.label ?? sf.id;
          if (evaluateSingleFilter(sf, prop, room, rate, nights)) {
            matchedPreferences.push({ id: sf.id, label });
          } else {
            missedPreferences.push({ id: sf.id, label });
          }
        }

        const highlights: string[] = [];
        if (prop.familyOperated) highlights.push('Family-run');
        if (prop.propertyType === 'boutique_hotel') highlights.push('Boutique');
        if (room.soundproofed) highlights.push('Soundproofed');
        if (room.yogaFloorSpace) highlights.push('Yoga floor space');
        if (room.rainShower) highlights.push('Rain shower');
        if (prop.coworkingLounge) highlights.push('Coworking lounge');
        if (rate.breakfastIncluded) highlights.push('Breakfast included');
        if (rate.freeCancellation) highlights.push('Free cancellation');

        const preferenceRatio =
          softFilters.length > 0
            ? matchedPreferences.length / softFilters.length
            : 1;
        // Composite value score blends guest rating, preference match, and price efficiency
        const valueScore =
          preferenceRatio * 50 +
          prop.guestRating * 4 -
          rate.nightlyPriceEur / 45;

        const offer: HotelOffer = {
          offerId: `${prop.id}__${room.id}__${rate.id}`,
          propertyId: prop.id,
          propertyName: prop.name,
          city: prop.city,
          country: prop.country,
          neighborhood: prop.neighborhood,
          propertyType: prop.propertyType.replace(/_/g, ' '),
          familyOperated: prop.familyOperated,
          chainAffiliated: prop.chainAffiliated,
          atmosphere: prop.atmosphere,
          staffLanguages: prop.staffLanguages,
          imageUrl: prop.imageUrl,
          rating: prop.guestRating,
          reviewCount: prop.reviewCount,
          distanceToCenterKm: prop.distanceToCenterKm,
          distanceToStationKm: prop.distanceToStationKm,
          roomTypeId: room.id,
          roomName: room.name,
          roomAreaSqm: room.areaSqm,
          bedConfiguration: room.bedConfiguration.replace(/_/g, ' '),
          separateTwinBeds: room.separateTwinBeds,
          soundproofed: room.soundproofed,
          yogaFloorSpace: room.yogaFloorSpace,
          bedsideReadingLights: room.bedsideReadingLights,
          rainShower: room.rainShower,
          wifiAvailable: room.wifiAvailable,
          wifiQuality: room.wifiQuality,
          ratePlanId: rate.id,
          rateName: rate.name,
          nightlyPriceEur: rate.nightlyPriceEur,
          totalPriceEur: rate.nightlyPriceEur * nights * roomsNeeded,
          currency: 'EUR',
          breakfastIncluded: rate.breakfastIncluded,
          freeCancellation: rate.freeCancellation,
          refundable: rate.refundable,
          payAtProperty: rate.payAtProperty,
          matchedPreferences,
          missedPreferences,
          highlights: highlights.slice(0, 5),
          demoLabel: 'Illustrative demo property · Not bookable',
        };

        matched.push({ offer, score: valueScore });
      }
    }
  }

  // Sort according to user sort intent (and preference score primary when preferences exist)
  matched.sort((a, b) => {
    if (b.offer.matchedPreferences.length !== a.offer.matchedPreferences.length) {
      return b.offer.matchedPreferences.length - a.offer.matchedPreferences.length;
    }
    switch (state.sort) {
      case 'LOWEST_PRICE':
        return a.offer.nightlyPriceEur - b.offer.nightlyPriceEur;
      case 'HIGHEST_RATING':
        return b.offer.rating - a.offer.rating;
      case 'CLOSEST_CENTER':
        return a.offer.distanceToCenterKm - b.offer.distanceToCenterKm;
      case 'BEST_VALUE':
      default:
        return b.score - a.score;
    }
  });

  return { offers: matched, nights };
}

function computeCounterfactualSuggestions(
  state: SearchState,
  nowIso: string,
): NoResultSuggestion[] {
  const suggestions: NoResultSuggestion[] = [];

  // 1. Try relaxing each hard filter individually
  for (const f of state.filters) {
    if (f.priority !== 'MUST_HAVE' && f.priority !== 'STRONG_PREFERENCE') continue;
    const def = getFilterDefinition(f.id);
    const label = def?.label ?? f.id;

    // Special case: expand numeric range before proposing full removal
    if (f.id === 'room.area_sqm' && typeof f.value === 'object' && f.value !== null && 'min' in f.value && typeof f.value.min === 'number' && f.value.min > 25) {
      const relaxedMin = Math.max(20, f.value.min - 8);
      const patched = applyPatch(
        state,
        {
          baseRevision: state.revision,
          operations: [
            {
              type: 'UPDATE_FILTER',
              filter: {
                ...f,
                operator: 'gte',
                value: { min: relaxedMin },
                provenance: 'SYSTEM',
                sourceText: `Suggested ${relaxedMin} m²`,
              },
            },
          ],
        },
        nowIso,
      );
      const res = evaluateOffers(patched.nextState);
      if (res.offers.length > 0) {
        const props = new Set(res.offers.map((o) => o.offer.propertyId)).size;
        suggestions.push({
          id: `relax-range-${f.id}`,
          title: `Lower minimum room size to ${relaxedMin} m²`,
          description: `Unlocks ${props} ${props === 1 ? 'property' : 'properties'} (${res.offers.length} room offers) while keeping all other filters.`,
          estimatedProperties: props,
          estimatedOffers: res.offers.length,
          operations: [
            {
              type: 'UPDATE_FILTER',
              filter: {
                ...f,
                operator: 'gte',
                value: { min: relaxedMin },
                provenance: 'MANUAL',
                sourceText: `Relaxed to ${relaxedMin} m²`,
              },
            },
          ],
        });
      }
    }

    const patched = applyPatch(
      state,
      {
        baseRevision: state.revision,
        operations: [{ type: 'REMOVE_FILTER', filterId: f.id }],
      },
      nowIso,
    );
    const res = evaluateOffers(patched.nextState);
    if (res.offers.length > 0) {
      const props = new Set(res.offers.map((o) => o.offer.propertyId)).size;
      suggestions.push({
        id: `drop-${f.id}`,
        title: `Remove "${label}"`,
        description: `Finds ${props} ${props === 1 ? 'property' : 'properties'} (${res.offers.length} room offers) in the demo inventory.`,
        estimatedProperties: props,
        estimatedOffers: res.offers.length,
        operations: [{ type: 'REMOVE_FILTER', filterId: f.id }],
      });
    }
  }

  // 2. If city filter is restrictive and yielded 0 even with relaxations, suggest Worldwide
  if (suggestions.length === 0 && state.destination?.scope === 'CITY') {
    const patched = applyPatch(
      state,
      {
        baseRevision: state.revision,
        operations: [
          {
            type: 'SET_DESTINATION',
            destination: {
              rawQuery: 'Worldwide',
              canonicalId: 'worldwide',
              label: 'Worldwide',
              country: null,
              scope: 'WORLDWIDE',
            },
          },
        ],
      },
      nowIso,
    );
    const res = evaluateOffers(patched.nextState);
    if (res.offers.length > 0) {
      const props = new Set(res.offers.map((o) => o.offer.propertyId)).size;
      suggestions.push({
        id: 'expand-worldwide',
        title: 'Expand destination to Worldwide',
        description: `Matches ${props} ${props === 1 ? 'property' : 'properties'} (${res.offers.length} offers) across all demo cities.`,
        estimatedProperties: props,
        estimatedOffers: res.offers.length,
        operations: [
          {
            type: 'SET_DESTINATION',
            destination: {
              rawQuery: 'Worldwide',
              canonicalId: 'worldwide',
              label: 'Worldwide',
              country: null,
              scope: 'WORLDWIDE',
            },
          },
        ],
      });
    }
  }

  return suggestions.slice(0, 3);
}

export class SeededInventoryProvider implements HotelInventoryProvider {
  search(state: SearchState, searchId: string, nowIso: string): HotelSearchResult {
    const { offers: scoredOffers, nights } = evaluateOffers(state);
    const offers = scoredOffers.map((item) => item.offer);
    const matchedProperties = new Set(offers.map((o) => o.propertyId)).size;

    const noResultSuggestions =
      offers.length === 0 ? computeCounterfactualSuggestions(state, nowIso) : [];

    return {
      searchId,
      appliedRevision: state.revision,
      inventoryMode: 'DEMO',
      matchedProperties,
      matchedOffers: offers.length,
      currency: 'EUR',
      nights,
      offers,
      noResultSuggestions,
      executedAt: nowIso,
    };
  }
}
