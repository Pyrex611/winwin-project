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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <p className="font-mono-nums text-xs text-stone-500">
            Catalogue v{CATALOGUE_VERSION} · {FILTER_CATALOGUE.length} canonical
            definitions across 15 active domains (1,345-attribute 20-domain target)
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-stone-950">
            Canonical Filter Ontology
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-stone-600">
            Every filter carries explicit scope, data type, allowed operators,
            natural-language synonyms, and honest supplier support status.
          </p>
        </div>

        <button
          type="button"
          onClick={onSwitchToSearch}
          className="rounded-lg bg-[#C4381C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A62E16] cursor-pointer"
        >
          Back to Search Workspace
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[260px] flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search IDs, labels, domains, or synonyms…"
            aria-label="Filter canonical catalogue"
            className="w-full rounded-lg border border-stone-200 bg-white py-2 pr-3 pl-9 text-sm text-stone-900 focus:border-[#C4381C] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Scope filter"
          className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-100 p-1"
        >
          {(['ALL', 'PROPERTY', 'ROOM', 'RATE', 'LOCATION'] as const).map(
            (scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setScopeFilter(scope)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  scopeFilter === scope
                    ? 'bg-white text-stone-950 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {scope === 'ALL' ? 'All scopes' : scope.toLowerCase()}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-stone-200 bg-[#FAF8F5] text-stone-500">
              <th className="px-4 py-3 font-medium">Canonical ID &amp; Label</th>
              <th className="px-4 py-3 font-medium">Scope</th>
              <th className="px-4 py-3 font-medium">Type &amp; Operators</th>
              <th className="px-4 py-3 font-medium">Synonyms</th>
              <th className="px-4 py-3 font-medium">Support</th>
              <th className="px-4 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filtered.map((def) => {
              const isAdded = activeFilterIds.has(def.id);
              return (
                <tr key={def.id} className="hover:bg-[#FAF8F5]/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-stone-900">{def.label}</p>
                    <p className="font-mono-nums text-[11px] text-stone-500">
                      {def.id} · {def.domain}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-medium text-stone-700">
                    {def.scope}
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-stone-600">
                    {def.dataType} ({def.operators.join(', ')})
                    {def.unit ? ` · ${def.unit}` : ''}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-stone-500">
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
                      className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-800 hover:border-[#C4381C]/50 hover:bg-[#FDF6F4] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3 w-3 text-[#C4381C]" aria-hidden="true" />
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
