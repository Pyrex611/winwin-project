import { getFilterDefinition } from './catalogue.ts';
import { validateStayDates } from './dates.ts';
import { validateGuests } from './guests.ts';
import type {
  AppliedFilter,
  FilterConflict,
  RequiredField,
  SearchState,
  SearchStatus,
} from './types';

function readNumericBounds(filter: AppliedFilter): { min?: number; max?: number } {
  if (typeof filter.value === 'number') {
    if (filter.operator === 'gte') return { min: filter.value };
    if (filter.operator === 'lte') return { max: filter.value };
    return { min: filter.value, max: filter.value };
  }
  if (
    typeof filter.value === 'object' &&
    filter.value !== null &&
    !Array.isArray(filter.value)
  ) {
    return {
      min: filter.value.min,
      max: filter.value.max,
    };
  }
  return {};
}

export function detectFilterConflicts(
  state: SearchState,
  nowIso: string,
): { conflicts: FilterConflict[]; missingFields: RequiredField[] } {
  const conflicts: FilterConflict[] = [];
  const missingFields: RequiredField[] = [];

  // 1. Destination checks
  if (!state.destination) {
    missingFields.push('destination');
  } else if (
    state.destination.ambiguousOptions &&
    state.destination.ambiguousOptions.length > 0 &&
    !state.destination.canonicalId
  ) {
    conflicts.push({
      id: 'conflict-ambiguous-destination',
      type: 'AMBIGUOUS_DESTINATION',
      title: `Clarify destination "${state.destination.rawQuery}"`,
      description: 'Multiple destinations match that name. Choose the intended city.',
      filterIds: [],
      resolutionOptions: state.destination.ambiguousOptions.map((opt) => ({
        id: `dest-${opt.canonicalId}`,
        label: `${opt.label}, ${opt.country}`,
        operations: [
          {
            type: 'SET_DESTINATION',
            destination: {
              rawQuery: state.destination!.rawQuery,
              canonicalId: opt.canonicalId,
              label: opt.label,
              country: opt.country,
              scope: 'CITY',
            },
          },
        ],
      })),
    });
  }

  // 2. Stay & date checks
  if (!state.stay) {
    missingFields.push('stay');
  } else {
    const stayCheck = validateStayDates(state.stay, nowIso);
    if (!stayCheck.valid) {
      if (state.stay.mode === 'FLEXIBLE_MONTH') {
        missingFields.push('stay');
      } else {
        conflicts.push({
          id: 'conflict-invalid-dates',
          type: 'INVALID_DATES',
          title: 'Invalid stay dates',
          description: stayCheck.error ?? 'Check-in and check-out dates need correction.',
          filterIds: [],
          resolutionOptions: [
            {
              id: 'clear-stay',
              label: 'Clear dates and re-enter',
              operations: [{ type: 'SET_STAY', stay: null }],
            },
          ],
        });
      }
    } else if (state.stay.yearStatus === 'INFERRED_UNCONFIRMED') {
      missingFields.push('stay_year_confirmation');
    }
  }

  // 3. Guests check
  const guestCheck = validateGuests(state.guests);
  if (!guestCheck.valid) {
    missingFields.push('guests');
  }

  // 4. Filter-level conflicts
  const byId = new Map<string, AppliedFilter[]>();
  for (const f of state.filters) {
    const arr = byId.get(f.id) ?? [];
    arr.push(f);
    byId.set(f.id, arr);
  }

  // 4a. Duplicate contradictory Boolean or Enum values for same filter ID
  for (const [filterId, entries] of byId.entries()) {
    if (entries.length > 1) {
      const def = getFilterDefinition(filterId);
      const label = def?.label ?? filterId;
      const firstVal = entries[0].value;
      const secondVal = entries[1].value;
      if (JSON.stringify(firstVal) !== JSON.stringify(secondVal)) {
        conflicts.push({
          id: `conflict-dup-${filterId}`,
          type: 'CONTRADICTION',
          title: `Conflicting requirement for ${label}`,
          description: `Both "${String(firstVal)}" and "${String(secondVal)}" are active for ${label}. Choose one.`,
          filterIds: [filterId],
          resolutionOptions: entries.map((entry, idx) => ({
            id: `keep-${filterId}-${idx}`,
            label: `Keep ${label}: ${String(entry.value)}`,
            operations: [
              { type: 'REMOVE_FILTER', filterId },
              {
                type: 'ADD_FILTER',
                filter: {
                  id: entry.id,
                  operator: entry.operator,
                  value: entry.value,
                  scope: entry.scope,
                  priority: entry.priority,
                  sourceText: entry.sourceText,
                  provenance: entry.provenance,
                },
              },
            ],
          })),
        });
      }
    }
  }

  // 4b. Empty numeric range (min > max)
  for (const f of state.filters) {
    const bounds = readNumericBounds(f);
    if (
      bounds.min !== undefined &&
      bounds.max !== undefined &&
      bounds.min > bounds.max
    ) {
      const def = getFilterDefinition(f.id);
      const label = def?.label ?? f.id;
      const unit = def?.unit ? ` ${def.unit}` : '';
      conflicts.push({
        id: `conflict-range-${f.id}`,
        type: 'EMPTY_RANGE',
        title: `Invalid range for ${label}`,
        description: `Minimum (${bounds.min}${unit}) exceeds maximum (${bounds.max}${unit}).`,
        filterIds: [f.id],
        resolutionOptions: [
          {
            id: `swap-${f.id}`,
            label: `Swap to ${bounds.max}–${bounds.min}${unit}`,
            operations: [
              {
                type: 'UPDATE_FILTER',
                filter: {
                  id: f.id,
                  operator: 'between',
                  value: { min: bounds.max, max: bounds.min },
                  scope: f.scope,
                  priority: f.priority,
                  sourceText: 'Swapped inverted range',
                  provenance: 'MANUAL',
                },
              },
            ],
          },
          {
            id: `remove-${f.id}`,
            label: `Remove ${label}`,
            operations: [{ type: 'REMOVE_FILTER', filterId: f.id }],
          },
        ],
      });
    }
  }

  // 4c. Cross-filter bed conflict: double/queen/king bed vs separate_twin_beds = true
  const bedConfig = state.filters.find((f) => f.id === 'room.bed_configuration');
  const separateTwins = state.filters.find((f) => f.id === 'room.separate_twin_beds');
  if (
    bedConfig &&
    separateTwins &&
    (bedConfig.value === 'double' || bedConfig.value === 'queen' || bedConfig.value === 'king') &&
    separateTwins.value === true
  ) {
    conflicts.push({
      id: 'conflict-bed-setup',
      type: 'CONTRADICTION',
      title: 'Conflicting bed arrangement',
      description: 'A continuous double/queen/king bed conflicts with requiring two separate twin beds.',
      filterIds: ['room.bed_configuration', 'room.separate_twin_beds'],
      resolutionOptions: [
        {
          id: 'keep-double',
          label: 'Keep single continuous double bed',
          operations: [
            {
              type: 'UPDATE_FILTER',
              filter: {
                id: 'room.separate_twin_beds',
                operator: 'eq',
                value: false,
                scope: 'ROOM',
                priority: 'MUST_HAVE',
                sourceText: 'Resolved to continuous double bed',
                provenance: 'MANUAL',
              },
            },
          ],
        },
        {
          id: 'keep-twins',
          label: 'Keep two separate twin beds',
          operations: [{ type: 'REMOVE_FILTER', filterId: 'room.bed_configuration' }],
        },
      ],
    });
  }

  // 4d. Unsupported MUST_HAVE filter requires explicit user downgrade/acknowledgement
  for (const f of state.filters) {
    if (
      f.supportStatus === 'UNSUPPORTED' &&
      f.priority === 'MUST_HAVE' &&
      !f.unverifiedAcknowledged
    ) {
      const def = getFilterDefinition(f.id);
      conflicts.push({
        id: `conflict-unsupported-${f.id}`,
        type: 'UNSUPPORTED_REQUIRED',
        title: `Unverified requirement: ${def?.label ?? f.id}`,
        description:
          'The demo inventory cannot verify exact guaranteed bandwidth speeds. Keep as an unverified preference or remove it before applying.',
        filterIds: [f.id],
        resolutionOptions: [
          {
            id: `ack-${f.id}`,
            label: 'Keep as unverified preference',
            operations: [{ type: 'ACKNOWLEDGE_UNVERIFIED', filterId: f.id }],
          },
          {
            id: `drop-${f.id}`,
            label: 'Remove unverified filter',
            operations: [{ type: 'REMOVE_FILTER', filterId: f.id }],
          },
        ],
      });
    }
  }

  return { conflicts, missingFields };
}

export function validateSearchState(
  state: SearchState,
  nowIso: string,
  markSearched = false,
): SearchState {
  const { conflicts, missingFields } = detectFilterConflicts(state, nowIso);

  let status: SearchStatus = 'DRAFT';
  if (conflicts.length > 0) {
    status = 'CONFLICT';
  } else if (missingFields.length > 0) {
    status = 'NEEDS_CLARIFICATION';
  } else {
    status = markSearched ? 'SEARCHED' : 'READY_TO_APPLY';
  }

  return {
    ...state,
    conflicts,
    missingFields,
    status,
  };
}
