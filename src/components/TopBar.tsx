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
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-1.5 px-2.5 py-2.5 sm:gap-8 sm:px-6 sm:py-3">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('search');
          }}
          className="inline-flex items-center gap-1.5 font-display text-sm font-bold tracking-tight text-stone-950 sm:gap-2 sm:text-lg whitespace-nowrap shrink-0"
        >
          <img
            src="/favicons/favicon.svg"
            alt=""
            width={20}
            height={20}
            className="h-4 w-4 shrink-0 sm:h-5 sm:w-5"
          />
          <span>winwin</span>
        </a>

        <nav
          aria-label="Primary"
          className="flex items-center gap-2 text-[11px] font-medium sm:gap-7 sm:text-sm"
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

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetSearch}
            disabled={isResetting}
            aria-label="New search"
            title="New search"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50 disabled:opacity-50 sm:px-3.5 sm:py-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
            <span className="hidden sm:inline">New search</span>
          </button>

          <a
            href="https://github.com/Pyrex611/winwin-project"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-black px-2 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-stone-800 sm:px-3.5 sm:py-2 sm:text-xs whitespace-nowrap shrink-0"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
            <span>View Repo</span>
          </a>
        </div>
      </div>
    </header>
  );
}
