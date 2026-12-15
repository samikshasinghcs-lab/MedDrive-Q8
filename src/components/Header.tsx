import { Compass } from 'lucide-react';
import { WorkbenchTabId } from '../types/workbench';

interface HeaderProps {
  activeTab: WorkbenchTabId;
  onSelectTab: (tab: WorkbenchTabId) => void;
  onOpenJudgeTour: () => void;
}

export const WORKBENCH_TABS: Array<{ id: WorkbenchTabId; label: string; shortLabel: string }> = [
  { id: 'mission', label: 'Mission Control', shortLabel: 'Mission' },
  { id: 'auditor', label: 'C99 Auditor', shortLabel: 'Auditor' },
  { id: 'hypervisor', label: 'mkifs & Hypervisor', shortLabel: 'Hypervisor' },
  { id: 'profiler', label: 'Trace Profiler', shortLabel: 'Trace' },
  { id: 'codelab', label: '5-Step Codelab', shortLabel: 'Codelab' },
  { id: 'exporter', label: 'Repo & CLI', shortLabel: 'Repo' },
];

export function Header({ activeTab, onSelectTab, onOpenJudgeTour }: HeaderProps) {
  return (
    <header className="border-b border-[#1F2937] bg-[#090D16]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('mission')}
          className="text-base font-semibold tracking-tight text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          MedDrive-Q8
        </button>

        <nav
          aria-label="Workbench Modules"
          role="tablist"
          className="hidden lg:flex items-center gap-6 overflow-x-auto"
        >
          {WORKBENCH_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  isActive
                    ? 'text-cyan-400'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-cyan-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenJudgeTour}
          className="inline-flex items-center gap-2 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20 hover:text-cyan-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>60-Second Judge Tour</span>
        </button>
      </div>

      {/* Scrollable mobile & tablet tab bar */}
      <nav
        aria-label="Workbench Modules Mobile"
        role="tablist"
        className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-[#1F2937] px-3 py-1.5"
      >
        {WORKBENCH_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                isActive
                  ? 'bg-[#111827] text-cyan-400 border border-[#1F2937]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
