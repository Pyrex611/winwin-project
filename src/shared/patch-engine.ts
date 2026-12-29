import { getFilterDefinition } from './catalogue.ts';
import { validateSearchState } from './validators.ts';
import type {
  AppliedFilter,
  FilterDefinition,
  FilterOperator,
  FilterValue,
  PatchOperation,
  SearchState,
  SearchStatePatch,
} from './types';

export function createEmptySearchState(
  sessionId: string,
  nowIso: string,
): SearchState {
  return {
    sessionId,
    revision: 0,
    status: 'DRAFT',
    intent: 'HOTEL_SEARCH',
    destination: null,
    stay: null,
    guests: null,
    filters: [],
    sort: 'BEST_VALUE',
    missingFields: ['destination', 'stay', 'guests'],
    conflicts: [],
    warnings: [],
    lastUpdatedAt: nowIso,
  };
}

function coerceFilterValue(
  def: FilterDefinition,
  operator: FilterOperator,
  value: FilterValue,
): FilterValue | null {
  if (def.dataType === 'BOOLEAN') {
    if (typeof value === 'boolean') return value;
    if (value === 'true') return true;
    if (value === 'false') return false;
    return null;
  }

  if (def.dataType === 'NUMBER') {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      typeof value.min === 'number'
    ) {
      return value.min;
    }
    return null;
  }

  if (def.dataType === 'RANGE') {
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (operator === 'lte') return { max: value };
      return { min: value };
    }
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      if (value.min !== undefined || value.max !== undefined) {
        return {
          ...(value.min !== undefined ? { min: value.min } : {}),
          ...(value.max !== undefined ? { max: value.max } : {}),
        };
      }
    }
    return null;
  }

  if (def.dataType === 'ENUM') {
    if (operator === 'in' && Array.isArray(value)) {
      const valid = def.allowedValues
        ? value.filter((v) => def.allowedValues!.includes(v))
        : value;
      return valid.length > 0 ? valid : null;
    }
    const str = Array.isArray(value) ? value[0] : String(value);
    if (def.allowedValues && !def.allowedValues.includes(str)) return null;
    return str;
  }

  if (def.dataType === 'MULTI_ENUM') {
    const list = Array.isArray(value) ? value : [String(value)];
    const valid = def.allowedValues
      ? list.filter((v) => def.allowedValues!.includes(v))
      : list;
    return valid.length > 0 ? valid : null;
  }

  return null;
}

export class RevisionConflictError extends Error {
  constructor(expected: number, actual: number) {
    super(`Stale state revision: patch built for v${expected}, current state is v${actual}.`);
    this.name = 'RevisionConflictError';
  }
}

export function applyPatch(
  currentState: SearchState,
  patch: SearchStatePatch,
  nowIso: string,
  options?: { allowConflictEntry?: boolean },
): { nextState: SearchState; appliedChangesCount: number; warnings: string[] } {
  if (patch.baseRevision !== currentState.revision) {
    throw new RevisionConflictError(patch.baseRevision, currentState.revision);
  }

  let next: SearchState = {
    ...currentState,
    filters: [...currentState.filters],
    warnings: [],
  };
  let changesCount = 0;
  const warnings: string[] = [];

  for (const op of patch.operations) {
    switch (op.type) {
      case 'CLEAR_ALL': {
        next = createEmptySearchState(currentState.sessionId, nowIso);
        next.revision = currentState.revision;
        changesCount += 1;
        break;
      }

      case 'SET_DESTINATION': {
        next.destination = op.destination;
        changesCount += 1;
        break;
      }

      case 'SET_STAY': {
        next.stay = op.stay;
        changesCount += 1;
        break;
      }

      case 'CONFIRM_STAY_YEAR': {
        if (next.stay) {
          const targetYear = op.year ?? next.stay.year;
          if (
            next.stay.mode === 'EXACT' &&
            next.stay.checkIn &&
            next.stay.checkOut &&
            targetYear
          ) {
            const oldInYear = Number(next.stay.checkIn.slice(0, 4));
            const oldOutYear = Number(next.stay.checkOut.slice(0, 4));
            const yearDelta = oldOutYear - oldInYear;
            next.stay = {
              ...next.stay,
              year: targetYear,
              checkIn: `${targetYear}${next.stay.checkIn.slice(4)}`,
              checkOut: `${targetYear + yearDelta}${next.stay.checkOut.slice(4)}`,
              yearStatus: 'CONFIRMED',
            };
          } else {
            next.stay = {
              ...next.stay,
              year: targetYear ?? null,
              yearStatus: 'CONFIRMED',
            };
          }
          changesCount += 1;
        }
        break;
      }

      case 'SET_GUESTS': {
        next.guests = op.guests;
        changesCount += 1;
        break;
      }

      case 'SET_SORT': {
        next.sort = op.sort;
        changesCount += 1;
        break;
      }

      case 'REMOVE_FILTER': {
        const prevLen = next.filters.length;
        next.filters = next.filters.filter((f) => f.id !== op.filterId);
        if (next.filters.length !== prevLen) {
          changesCount += 1;
        }
        break;
      }

      case 'ACKNOWLEDGE_UNVERIFIED': {
        next.filters = next.filters.map((f) =>
          f.id === op.filterId
            ? {
                ...f,
                priority: f.priority === 'MUST_HAVE' ? 'PREFERRED' : f.priority,
                unverifiedAcknowledged: true,
              }
            : f,
        );
        changesCount += 1;
        break;
      }

      case 'ADD_FILTER':
      case 'UPDATE_FILTER': {
        const def = getFilterDefinition(op.filter.id);
        if (!def) {
          warnings.push(`Ignored unknown filter "${op.filter.id}".`);
          continue;
        }
        const operator = def.operators.includes(op.filter.operator)
          ? op.filter.operator
          : def.operators[0];
        const normalizedVal = coerceFilterValue(def, operator, op.filter.value);
        if (normalizedVal === null) {
          warnings.push(`Ignored invalid value for "${def.label}".`);
          continue;
        }

        const applied: AppliedFilter = {
          id: def.id,
          operator,
          value: normalizedVal,
          scope: def.scope,
          priority: op.filter.priority ?? def.defaultPriority,
          sourceText: op.filter.sourceText || def.label,
          provenance: op.filter.provenance,
          supportStatus: def.supportStatus,
          unverifiedAcknowledged: op.filter.unverifiedAcknowledged,
        };

        const existingIndex = next.filters.findIndex((f) => f.id === def.id);
        if (
          op.type === 'ADD_FILTER' &&
          existingIndex !== -1 &&
          options?.allowConflictEntry &&
          JSON.stringify(next.filters[existingIndex].value) !==
            JSON.stringify(applied.value)
        ) {
          // Preserve both contradictory entries so deterministic conflict detector flags it
          next.filters.push(applied);
        } else if (existingIndex !== -1) {
          next.filters[existingIndex] = applied;
        } else {
          next.filters.push(applied);
        }

        if (def.supportStatus === 'UNSUPPORTED') {
          warnings.push(
            `"${def.label}" cannot be verified by the demo inventory and will be flagged as unverified.`,
          );
        }
        changesCount += 1;
        break;
      }
    }
  }

  next.revision = changesCount > 0 ? currentState.revision + 1 : currentState.revision;
  next.lastUpdatedAt = nowIso;
  next.warnings = warnings;

  return {
    nextState: validateSearchState(next, nowIso, false),
    appliedChangesCount: changesCount,
    warnings,
  };
}
