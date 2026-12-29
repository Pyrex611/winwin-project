import { RotateCcw } from 'lucide-react';

export type AppView = 'search' | 'catalogue' | 'architecture';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onResetSearch: () => void;
  isResetting: boolean;
}

export function TopBar({
  activeView,
  onSelectView,
  onResetSearch,
  isResetting,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3 py-3 sm:gap-8 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('search');
          }}
          className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-stone-950 sm:text-lg whitespace-nowrap shrink-0"
        >
          <img
            src="/favicons/favicon.svg"
            alt=""
            width={20}
            height={20}
            className="h-5 w-5 shrink-0"
          />
          <span>winwin</span>
        </a>

        <nav
          aria-label="Primary"
          className="flex items-center gap-3.5 text-xs font-medium sm:gap-7 sm:text-sm"
        >
          <button
            type="button"
            onClick={() => onSelectView('search')}
            className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeView === 'search'
                ? 'border-[#C4381C] text-stone-950'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Search<span className="hidden md:inline"> Workspace</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectView('catalogue')}
            className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeView === 'catalogue'
                ? 'border-[#C4381C] text-stone-950'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Catalogue
          </button>
          <button
            type="button"
            onClick={() => onSelectView('architecture')}
            className={`border-b-2 py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeView === 'architecture'
                ? 'border-[#C4381C] text-stone-950'
                : 'border-transparent text-stone-500 hover:text-stone-900'
            }`}
          >
            Spec
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onResetSearch}
            disabled={isResetting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50 disabled:opacity-50 sm:px-3.5 sm:py-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            <span className="hidden sm:inline">New search</span>
            <span className="sm:hidden">Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
}
