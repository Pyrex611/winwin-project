import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { CATALOGUE_VERSION, FILTER_CATALOGUE } from '../shared/catalogue';
import type {
  AppliedFilter,
  FilterDefinition,
  FilterScope,
  PatchOperation,
} from '../shared/types';

interface CatalogueViewProps {
  activeFilterIds: Set<string>;
  onAddFilter: (operations: PatchOperation[]) => Promise<void>;
  onSwitchToSearch: () => void;
}

export function CatalogueView({
  activeFilterIds,
  onAddFilter,
  onSwitchToSearch,
}: CatalogueViewProps) {
  const [query, setQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | FilterScope>('ALL');

  const filtered = FILTER_CATALOGUE.filter((f) => {
    if (scopeFilter !== 'ALL' && f.scope !== scopeFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      f.id.toLowerCase().includes(q) ||
      f.label.toLowerCase().includes(q) ||
      f.domain.toLowerCase().includes(q) ||
      f.synonyms.some((s) => s.toLowerCase().includes(q))
    );
  });

  function buildOp(def: FilterDefinition): PatchOperation {
    let value: AppliedFilter['value'] = true;
    let operator = def.operators[0];
    if (def.dataType === 'NUMBER') {
      value = def.min ?? 1;
    } else if (def.dataType === 'RANGE') {
      operator = 'lte';
      value = { max: def.max ? Math.round(def.max / 2) : 300 };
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
        sourceText: `Added from catalogue (${def.id})`,
        provenance: 'MANUAL',
      },
    };
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <p className="font-mono-nums text-xs text-zinc-500">
            Catalogue v{CATALOGUE_VERSION} · {FILTER_CATALOGUE.length} canonical
            definitions across 15 domains
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-zinc-950">
            Canonical Filter Ontology
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-600">
            Every filter carries explicit scope, data type, allowed operators,
            natural-language synonyms, and honest support status. Designed to scale
            past 1,000+ supplier attributes without changing the state contract.
          </p>
        </div>

        <button
          type="button"
          onClick={onSwitchToSearch}
          className="rounded-lg bg-[#0F4C5C] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B3A46] cursor-pointer"
        >
          Back to Search Workspace
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[260px] flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search IDs, labels, domains, or synonyms…"
            aria-label="Filter canonical catalogue"
            className="w-full rounded-lg border border-zinc-200 bg-white py-2 pr-3 pl-9 text-sm text-zinc-900 focus:border-[#0F4C5C] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Scope filter"
          className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1"
        >
          {(['ALL', 'PROPERTY', 'ROOM', 'RATE', 'LOCATION'] as const).map(
            (scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setScopeFilter(scope)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeFilter === scope
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {scope === 'ALL' ? 'All scopes' : scope.toLowerCase()}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
              <th className="px-4 py-3 font-medium">Canonical ID &amp; Label</th>
              <th className="px-4 py-3 font-medium">Scope</th>
              <th className="px-4 py-3 font-medium">Type &amp; Operators</th>
              <th className="px-4 py-3 font-medium">Synonyms</th>
              <th className="px-4 py-3 font-medium">Support</th>
              <th className="px-4 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.map((def) => {
              const isAdded = activeFilterIds.has(def.id);
              return (
                <tr key={def.id} className="hover:bg-zinc-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-zinc-900">{def.label}</p>
                    <p className="font-mono-nums text-[11px] text-zinc-500">
                      {def.id} · {def.domain}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-medium text-zinc-700">
                    {def.scope}
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-zinc-600">
                    {def.dataType} ({def.operators.join(', ')})
                    {def.unit ? ` · ${def.unit}` : ''}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-zinc-500">
                    {def.synonyms.join(', ')}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-medium ${
                        def.supportStatus === 'SUPPORTED'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {def.supportStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      disabled={isAdded}
                      onClick={async () => {
                        await onAddFilter([buildOp(def)]);
                        onSwitchToSearch();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      {isAdded ? 'Active' : 'Add'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
