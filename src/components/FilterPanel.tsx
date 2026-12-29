import {
  AlertCircle,
  AlertTriangle,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { FILTER_CATALOGUE, getFilterDefinition } from '../shared/catalogue';
import type {
  AppliedFilter,
  FilterDefinition,
  FilterPriority,
  FilterScope,
  PatchOperation,
  RangeValue,
  SearchState,
} from '../shared/types';

interface FilterPanelProps {
  state: SearchState;
  onPatch: (operations: PatchOperation[]) => Promise<void>;
  onApply: () => Promise<void>;
  isUpdating: boolean;
  isApplying: boolean;
}

const SCOPE_ORDER: FilterScope[] = ['PROPERTY', 'ROOM', 'RATE', 'LOCATION'];
const SCOPE_TITLES: Record<FilterScope, string> = {
  PROPERTY: 'Property & Shared Spaces',
  ROOM: 'Room & Sleep Quality',
  RATE: 'Pricing & Rate Conditions',
  LOCATION: 'Location & Proximity',
  STAY: 'Stay Policies',
};

const PRIORITY_LABELS: Record<FilterPriority, string> = {
  MUST_HAVE: 'Must have',
  STRONG_PREFERENCE: 'Strong preference',
  PREFERRED: 'Preferred',
  OPTIONAL: 'Optional',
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
  onApply,
  isUpdating,
  isApplying,
}: FilterPanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editMin, setEditMin] = useState<string>('');
  const [editMax, setEditMax] = useState<string>('');

  const grouped = SCOPE_ORDER.map((scope) => ({
    scope,
    title: SCOPE_TITLES[scope],
    items: state.filters
      .map((f, idx) => ({ filter: f, idx }))
      .filter((entry) => entry.filter.scope === scope),
  })).filter((g) => g.items.length > 0);

  const canApply =
    state.conflicts.length === 0 &&
    state.missingFields.length === 0 &&
    !isUpdating &&
    !isApplying;

  const missingLabels: Record<string, string> = {
    destination: 'destination',
    stay: 'exact check-in and check-out dates',
    stay_year_confirmation: 'confirmation of the inferred year',
    guests: 'guest count',
  };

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

  return (
    <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-zinc-950">
              Active Search Criteria
            </h2>
            <span className="font-mono-nums text-xs text-zinc-400">
              rev {state.revision}
            </span>
          </div>
          <p className="text-xs text-zinc-500">
            Edit values, adjust priority, or add filters from the canonical catalogue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {pickerOpen ? 'Close picker' : 'Add filter'}
        </button>
      </div>

      {/* Inline Add Filter Picker */}
      {pickerOpen && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search 56 canonical filters (e.g. parking, yoga, price, soundproof)…"
              aria-label="Search canonical filter catalogue"
              className="w-full rounded-md border border-zinc-200 bg-white py-1.5 pr-3 pl-8 text-xs text-zinc-900 focus:border-[#0F4C5C] focus:outline-none"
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
                className="flex items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white px-2.5 py-2 text-left text-xs hover:border-[#0F4C5C]/50 hover:bg-zinc-50 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-zinc-900">{def.label}</p>
                  <p className="truncate text-[11px] text-zinc-500">
                    {def.scope.toLowerCase()} · {def.domain}
                  </p>
                </div>
                <Plus className="h-3.5 w-3.5 shrink-0 text-[#0F4C5C]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Scoped Filter Groups */}
      {grouped.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-200 py-8 text-center">
          <p className="text-sm font-medium text-zinc-700">No amenity or rate filters set yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Describe preferences in the assistant on the left or click &ldquo;Add filter&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <div key={group.scope}>
              <h3 className="mb-2 text-xs font-semibold tracking-tight text-zinc-500">
                {group.title}
              </h3>
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {group.items.map(({ filter, idx }) => {
                  const def = getFilterDefinition(filter.id);
                  const isRangeOrNumber =
                    def?.dataType === 'RANGE' || def?.dataType === 'NUMBER';
                  const isEditingThis = editingIndex === idx;

                  return (
                    <div
                      key={`${filter.id}-${idx}`}
                      className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium text-zinc-900">
                            {def?.label ?? filter.id}
                          </span>
                          <span aria-hidden="true" className="text-zinc-300">
                            ·
                          </span>
                          <span className="font-mono-nums text-xs font-semibold text-[#0F4C5C]">
                            {formatFilterValue(filter, def)}
                          </span>
                          {filter.supportStatus === 'UNSUPPORTED' && (
                            <>
                              <span aria-hidden="true" className="text-zinc-300">
                                ·
                              </span>
                              <span className="text-xs font-medium text-amber-700">
                                Unverified in demo inventory
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                          {filter.provenance === 'EXTRACTED'
                            ? `From: "${filter.sourceText}"`
                            : 'Manual selection'}
                        </p>

                        {isEditingThis && isRangeOrNumber && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {def?.dataType === 'RANGE' ? (
                              <>
                                <input
                                  type="number"
                                  aria-label={`Minimum ${def.label}`}
                                  placeholder="Min"
                                  value={editMin}
                                  onChange={(e) => setEditMin(e.target.value)}
                                  className="font-mono-nums w-24 rounded border border-zinc-300 px-2 py-1 text-xs"
                                />
                                <span className="text-xs text-zinc-400">to</span>
                                <input
                                  type="number"
                                  aria-label={`Maximum ${def.label}`}
                                  placeholder="Max"
                                  value={editMax}
                                  onChange={(e) => setEditMax(e.target.value)}
                                  className="font-mono-nums w-24 rounded border border-zinc-300 px-2 py-1 text-xs"
                                />
                              </>
                            ) : (
                              <input
                                type="number"
                                aria-label={`Value for ${def?.label}`}
                                value={editMin}
                                onChange={(e) => setEditMin(e.target.value)}
                                className="font-mono-nums w-24 rounded border border-zinc-300 px-2 py-1 text-xs"
                              />
                            )}
                            <button
                              type="button"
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
                                setEditingIndex(null);
                              }}
                              className="rounded bg-[#0F4C5C] px-2.5 py-1 text-xs font-medium text-white cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingIndex(null)}
                              className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isRangeOrNumber && !isEditingThis && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIndex(idx);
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
                              }
                            }}
                            className="rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                          >
                            Edit
                          </button>
                        )}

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
                            className="rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                          >
                            Flip
                          </button>
                        )}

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
                          className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-700 focus:border-[#0F4C5C] focus:outline-none"
                        >
                          {Object.entries(PRIORITY_LABELS).map(([val, lbl]) => (
                            <option key={val} value={val}>
                              {lbl}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={isUpdating}
                          aria-label={`Remove ${def?.label ?? filter.id}`}
                          onClick={() =>
                            void onPatch([{ type: 'REMOVE_FILTER', filterId: filter.id }])
                          }
                          className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Conflicts Panel */}
      {state.conflicts.length > 0 && (
        <div
          role="alert"
          className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-3.5"
        >
          {state.conflicts.map((conflict) => (
            <div key={conflict.id} className="space-y-2">
              <div className="flex items-start gap-2 text-red-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold">{conflict.title}</p>
                  <p className="text-xs text-red-800">{conflict.description}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-6">
                {conflict.resolutionOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void onPatch(opt.operations)}
                    className="rounded-md border border-red-300 bg-white px-2.5 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100 cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Missing Required Fields Callout */}
      {state.conflicts.length === 0 && state.missingFields.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Required before Apply:</strong> Please provide{' '}
            {state.missingFields.map((m) => missingLabels[m] ?? m).join(', ')}.
          </span>
        </div>
      )}

      {/* Explicit Apply Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3">
        <div className="text-xs text-zinc-500">
          {canApply ? (
            <span>
              Ready to query{' '}
              <strong className="text-zinc-900">
                {state.destination?.label}
              </strong>{' '}
              ·{' '}
              <span className="font-mono-nums">
                {state.stay?.checkIn} → {state.stay?.checkOut}
              </span>{' '}
              ·{' '}
              <span className="font-mono-nums">
                {state.filters.length} {state.filters.length === 1 ? 'filter' : 'filters'}
              </span>
            </span>
          ) : (
            <span>Search runs only after validation passes and you click Apply.</span>
          )}
        </div>

        <button
          type="button"
          disabled={!canApply}
          onClick={() => void onApply()}
          className="rounded-lg bg-[#0F4C5C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B3A46] disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isApplying ? 'Searching demo inventory…' : 'Apply search'}
        </button>
      </div>
    </div>
  );
}
