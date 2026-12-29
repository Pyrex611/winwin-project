import { MapPin, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { FILTER_CATALOGUE, getFilterDefinition } from '../shared/catalogue';
import { resolveDestination, SEEDED_DESTINATIONS } from '../shared/destinations';
import type {
  AppliedFilter,
  FilterDefinition,
  FilterPriority,
  PatchOperation,
  RangeValue,
  SearchState,
} from '../shared/types';

interface FilterPanelProps {
  state: SearchState;
  onPatch: (operations: PatchOperation[]) => Promise<void>;
  isUpdating: boolean;
}

const PRIORITY_LABELS: Record<FilterPriority, string> = {
  MUST_HAVE: 'Must have',
  STRONG_PREFERENCE: 'Strong preference',
  PREFERRED: 'Preferred',
  OPTIONAL: 'Optional',
};

const SCOPE_LABELS: Record<string, string> = {
  PROPERTY: 'Property',
  ROOM: 'Room',
  RATE: 'Rate',
  LOCATION: 'Location',
  STAY: 'Stay',
};

function formatFilterValue(
  filter: AppliedFilter,
  def?: FilterDefinition,
): string {
  const unit = def?.unit ? ` ${def.unit}` : '';
  if (typeof filter.value === 'boolean') {
    return filter.value ? 'Yes' : 'No';
  }
  if (typeof filter.value === 'number') {
    const opPrefix =
      filter.operator === 'gte' ? '≥ ' : filter.operator === 'lte' ? '≤ ' : '';
    return `${opPrefix}${filter.value}${unit}`;
  }
  if (Array.isArray(filter.value)) {
    return filter.value.map((v) => v.replace(/_/g, ' ')).join(', ');
  }
  if (typeof filter.value === 'object' && filter.value !== null) {
    const r = filter.value as RangeValue;
    if (r.min !== undefined && r.max !== undefined) {
      return `${r.min}–${r.max}${unit}`;
    }
    if (r.min !== undefined) return `≥ ${r.min}${unit}`;
    if (r.max !== undefined) return `≤ ${r.max}${unit}`;
  }
  return String(filter.value).replace(/_/g, ' ');
}

export function FilterPanel({
  state,
  onPatch,
  isUpdating,
}: FilterPanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [editMin, setEditMin] = useState<string>('');
  const [editMax, setEditMax] = useState<string>('');

  const hardFilters = state.filters
    .map((filter, idx) => ({ filter, idx }))
    .filter(
      ({ filter }) =>
        filter.priority === 'MUST_HAVE' ||
        filter.priority === 'STRONG_PREFERENCE',
    );

  const softFilters = state.filters
    .map((filter, idx) => ({ filter, idx }))
    .filter(
      ({ filter }) =>
        filter.priority === 'PREFERRED' || filter.priority === 'OPTIONAL',
    );

  const pickerCandidates = FILTER_CATALOGUE.filter((def) => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      def.label.toLowerCase().includes(q) ||
      def.domain.toLowerCase().includes(q) ||
      def.id.toLowerCase().includes(q) ||
      def.synonyms.some((s) => s.toLowerCase().includes(q))
    );
  }).slice(0, 12);

  function buildDefaultFilterOp(def: FilterDefinition): PatchOperation {
    let value: AppliedFilter['value'] = true;
    let operator = def.operators[0];
    if (def.dataType === 'NUMBER') {
      value = def.id === 'room.bedside_reading_lights' ? 2 : def.min ?? 1;
    } else if (def.dataType === 'RANGE') {
      if (def.id === 'rate.price_per_night') {
        operator = 'between';
        value = { min: 150, max: 350 };
      } else if (def.id === 'room.area_sqm') {
        operator = 'gte';
        value = { min: 30 };
      } else {
        operator = 'lte';
        value = { max: def.max ? Math.round(def.max / 3) : 2 };
      }
    } else if (def.dataType === 'ENUM') {
      value = def.allowedValues?.[0] ?? '';
    } else if (def.dataType === 'MULTI_ENUM') {
      value = def.allowedValues ? [def.allowedValues[0]] : [];
    }

    return {
      type: 'ADD_FILTER',
      filter: {
        id: def.id,
        operator,
        value,
        scope: def.scope,
        priority: def.defaultPriority,
        sourceText: `Added ${def.label} manually`,
        provenance: 'MANUAL',
      },
    };
  }

  function openTokenEditor(idx: number, filter: AppliedFilter) {
    if (expandedIdx === idx) {
      setExpandedIdx(null);
      return;
    }
    setExpandedIdx(idx);
    if (typeof filter.value === 'number') {
      setEditMin(String(filter.value));
      setEditMax('');
    } else if (
      typeof filter.value === 'object' &&
      filter.value !== null &&
      !Array.isArray(filter.value)
    ) {
      const r = filter.value as RangeValue;
      setEditMin(r.min !== undefined ? String(r.min) : '');
      setEditMax(r.max !== undefined ? String(r.max) : '');
    } else {
      setEditMin('');
      setEditMax('');
    }
  }

  function renderFilterCard(filter: AppliedFilter, idx: number, isHard: boolean) {
    const def = getFilterDefinition(filter.id);
    const isRangeOrNumber =
      def?.dataType === 'RANGE' || def?.dataType === 'NUMBER';
    const isExpanded = expandedIdx === idx;

    return (
      <div
        key={`${filter.id}-${idx}`}
        className={`rounded-lg border transition-colors ${
          isExpanded
            ? 'border-stone-400 bg-white'
            : isHard
              ? 'border-stone-200 bg-white hover:border-stone-300'
              : 'border-stone-200/80 bg-[#FAF8F5] hover:border-stone-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[13px]">
              <span className="font-semibold text-stone-900">
                {def?.label ?? filter.id}
              </span>
              <span aria-hidden="true" className="text-stone-300">
                ·
              </span>
              <span className="font-mono-nums text-xs font-semibold text-[#C4381C]">
                {formatFilterValue(filter, def)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-stone-500">
              {SCOPE_LABELS[filter.scope] ?? filter.scope} ·{' '}
              {PRIORITY_LABELS[filter.priority]}
              {filter.supportStatus === 'UNSUPPORTED' && (
                <span className="font-medium text-amber-700"> · Unverified</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openTokenEditor(idx, filter)}
              aria-expanded={isExpanded}
              aria-label={`Adjust ${def?.label ?? filter.id}`}
              className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                isExpanded
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-500 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              {isExpanded ? 'Done' : 'Edit'}
            </button>
            <button
              type="button"
              disabled={isUpdating}
              aria-label={`Remove ${def?.label ?? filter.id}`}
              onClick={() => {
                if (expandedIdx === idx) setExpandedIdx(null);
                void onPatch([{ type: 'REMOVE_FILTER', filterId: filter.id }]);
              }}
              className="rounded p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-900 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Inline Adjustment Drawer — keeps default view calm & uncluttered */}
        {isExpanded && (
          <div className="space-y-2.5 border-t border-stone-200 bg-stone-50/70 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-stone-600">
                <span>Priority</span>
                <select
                  aria-label={`Priority for ${def?.label ?? filter.id}`}
                  value={filter.priority}
                  disabled={isUpdating}
                  onChange={(e) =>
                    void onPatch([
                      {
                        type: 'UPDATE_FILTER',
                        filter: {
                          ...filter,
                          priority: e.target.value as FilterPriority,
                          provenance: 'MANUAL',
                        },
                      },
                    ])
                  }
                  className="rounded border border-stone-200 bg-white px-2 py-1 text-xs text-stone-800 focus:border-[#C4381C] focus:outline-none"
                >
                  {Object.entries(PRIORITY_LABELS).map(([val, lbl]) => (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </label>

              {def?.dataType === 'BOOLEAN' && (
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() =>
                    void onPatch([
                      {
                        type: 'UPDATE_FILTER',
                        filter: {
                          ...filter,
                          value: !Boolean(filter.value),
                          sourceText: 'Toggled manually',
                          provenance: 'MANUAL',
                        },
                      },
                    ])
                  }
                  className="rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-stone-100 cursor-pointer"
                >
                  Switch to {Boolean(filter.value) ? 'No' : 'Yes'}
                </button>
              )}
            </div>

            {isRangeOrNumber && (
              <div className="flex flex-wrap items-center gap-2">
                {def?.dataType === 'RANGE' ? (
                  <>
                    <input
                      type="number"
                      aria-label={`Minimum ${def.label}`}
                      placeholder="Min"
                      value={editMin}
                      onChange={(e) => setEditMin(e.target.value)}
                      className="font-mono-nums w-20 rounded border border-stone-300 bg-white px-2 py-1 text-xs focus:border-[#C4381C] focus:outline-none"
                    />
                    <span className="text-xs text-stone-400">to</span>
                    <input
                      type="number"
                      aria-label={`Maximum ${def.label}`}
                      placeholder="Max"
                      value={editMax}
                      onChange={(e) => setEditMax(e.target.value)}
                      className="font-mono-nums w-20 rounded border border-stone-300 bg-white px-2 py-1 text-xs focus:border-[#C4381C] focus:outline-none"
                    />
                  </>
                ) : (
                  <input
                    type="number"
                    aria-label={`Value for ${def?.label}`}
                    value={editMin}
                    onChange={(e) => setEditMin(e.target.value)}
                    className="font-mono-nums w-24 rounded border border-stone-300 bg-white px-2 py-1 text-xs focus:border-[#C4381C] focus:outline-none"
                  />
                )}
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={async () => {
                    const minNum = editMin !== '' ? Number(editMin) : undefined;
                    const maxNum = editMax !== '' ? Number(editMax) : undefined;
                    const nextVal =
                      def?.dataType === 'RANGE'
                        ? {
                            ...(minNum !== undefined ? { min: minNum } : {}),
                            ...(maxNum !== undefined ? { max: maxNum } : {}),
                          }
                        : minNum ?? 0;
                    const nextOp =
                      def?.dataType === 'RANGE'
                        ? minNum !== undefined && maxNum !== undefined
                          ? 'between'
                          : maxNum !== undefined
                            ? 'lte'
                            : 'gte'
                        : filter.operator;
                    await onPatch([
                      {
                        type: 'UPDATE_FILTER',
                        filter: {
                          id: filter.id,
                          operator: nextOp,
                          value: nextVal,
                          scope: filter.scope,
                          priority: filter.priority,
                          sourceText: 'Edited inline',
                          provenance: 'MANUAL',
                        },
                      },
                    ]);
                    setExpandedIdx(null);
                  }}
                  className="rounded bg-[#C4381C] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#A62E16] cursor-pointer"
                >
                  Update
                </button>
              </div>
            )}

            <p className="text-[11px] text-stone-500">
              {filter.provenance === 'EXTRACTED'
                ? `Source phrase: "${filter.sourceText}"`
                : 'Added or modified manually'}
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Structured stay filters"
      className="space-y-4 rounded-xl border border-stone-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 text-stone-500"
            aria-hidden="true"
          />
          <h2 className="font-display text-sm font-semibold text-stone-950">
            Extracted Criteria
          </h2>
          <span className="font-mono-nums text-xs text-stone-400">
            · {state.filters.length}{' '}
            {state.filters.length === 1 ? 'filter' : 'filters'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5 text-[#C4381C]" aria-hidden="true" />
          {pickerOpen ? 'Close catalogue' : 'Add filter'}
        </button>
      </div>

      {/* Inline Catalogue Picker */}
      {pickerOpen && (
        <div className="rounded-lg border border-stone-200 bg-[#FAF8F5] p-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search 56 canonical filters (e.g. parking, yoga, price, soundproof)…"
              aria-label="Search canonical filter catalogue"
              className="w-full rounded-md border border-stone-200 bg-white py-1.5 pr-3 pl-8 text-xs text-stone-900 focus:border-[#C4381C] focus:outline-none"
            />
          </div>
          <div className="mt-2 grid max-h-52 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {pickerCandidates.map((def) => (
              <button
                key={def.id}
                type="button"
                disabled={isUpdating}
                onClick={async () => {
                  await onPatch([buildDefaultFilterOp(def)]);
                  setPickerOpen(false);
                  setPickerQuery('');
                }}
                className="flex items-center justify-between gap-2 rounded-md border border-stone-200 bg-white px-2.5 py-2 text-left text-xs transition-colors hover:border-[#C4381C]/50 hover:bg-[#FDF6F4] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">{def.label}</p>
                  <p className="truncate text-[11px] text-stone-500">
                    {def.scope.toLowerCase()} · {def.domain}
                  </p>
                </div>
                <Plus className="h-3.5 w-3.5 shrink-0 text-[#C4381C]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Priority-Tiered Compact Grid or Welcoming Destination Quick-Start */}
      {state.filters.length === 0 ? (
        <div className="space-y-3 rounded-lg border border-stone-200/80 bg-[#FAF8F5] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-stone-800">
                No room or property filters added yet
              </p>
              <p className="mt-0.5 text-xs text-stone-500">
                Describe your trip in the assistant on the left, or pick a curated
                demo city to stage your destination:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SEEDED_DESTINATIONS.map((dest) => (
              <button
                key={dest.canonicalId}
                type="button"
                disabled={isUpdating}
                onClick={() =>
                  void onPatch([
                    {
                      type: 'SET_DESTINATION',
                      destination: resolveDestination(dest.label, 'CITY'),
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-[#C4381C]/50 hover:text-stone-950 cursor-pointer"
              >
                <MapPin className="h-3 w-3 text-[#C4381C]" aria-hidden="true" />
                {dest.label}
              </button>
            ))}
            <button
              type="button"
              disabled={isUpdating}
              onClick={() =>
                void onPatch([
                  {
                    type: 'SET_DESTINATION',
                    destination: resolveDestination('Worldwide', 'WORLDWIDE'),
                  },
                ])
              }
              className="rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-[#C4381C]/50 hover:text-stone-950 cursor-pointer"
            >
              Worldwide
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {hardFilters.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-stone-700">
                  Must-have &amp; Strong Requirements ({hardFilters.length})
                </h3>
                <span className="text-[11px] text-stone-400">
                  Strict offer match
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {hardFilters.map(({ filter, idx }) =>
                  renderFilterCard(filter, idx, true),
                )}
              </div>
            </div>
          )}

          {softFilters.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-stone-700">
                  Preferences &amp; Bonus Features ({softFilters.length})
                </h3>
                <span className="text-[11px] text-stone-400">
                  Ranked higher when matched
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {softFilters.map(({ filter, idx }) =>
                  renderFilterCard(filter, idx, false),
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
