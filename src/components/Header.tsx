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
    <header className="border-b border-[#DFDDD5] bg-[#FFFFFF]">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('mission')}
          className="inline-flex items-center gap-2.5 text-[15px] font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11]"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] bg-[#141413]"
          >
            <span className="h-2 w-2 rounded-[1px] bg-[#C84B11]" />
          </span>
          <span>MedDrive-Q8</span>
        </button>

        <nav
          aria-label="Workbench Modules"
          role="tablist"
          className="hidden lg:flex items-center gap-7 overflow-x-auto"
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
                className={`relative py-4 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C84B11] ${
                  isActive
                    ? 'font-semibold text-[#141413]'
                    : 'text-[#6E6D67] hover:text-[#141413]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C84B11]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onOpenJudgeTour}
          className="inline-flex items-center gap-2 rounded-[4px] bg-[#141413] px-3.5 py-2 text-xs font-semibold text-[#F4F3EF] transition-colors hover:bg-[#2B2B29] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C84B11]"
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-[#E67E45]" aria-hidden="true" />
          <span>60-Second Judge Tour</span>
        </button>
      </div>

      {/* Scrollable mobile & tablet tab bar */}
      <nav
        aria-label="Workbench Modules Mobile"
        role="tablist"
        className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-[#ECEAE3] bg-[#F9F8F5] px-3 py-1.5"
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
              className={`rounded-[4px] px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                isActive
                  ? 'border border-[#D4D1C7] bg-[#FFFFFF] font-semibold text-[#141413]'
                  : 'text-[#6E6D67] hover:text-[#141413]'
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
