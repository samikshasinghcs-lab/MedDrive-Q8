import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  Loader2,
  Menu,
  Play,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { REPO_ARTIFACTS } from '../data/repoArtifacts';
import { searchWorkbench } from '../engine/safetyCompliance';
import { useWorkbench } from '../state/WorkbenchContext';
import { SearchResultItem, WorkbenchSectionId } from '../types/workbench';

interface TopBarProps {
  onOpenMobileNav: () => void;
}

const SECTION_LABELS: Record<WorkbenchSectionId, string> = {
  overview: 'Overview',
  'static-analysis': 'Static Analysis',
  hypervisor: 'Hypervisor',
  tracing: 'Tracing & Diagnostics',
  safety: 'Safety & Validation',
  build: 'Build & Deployment',
  repository: 'Repository & Export',
  settings: 'Settings',
};

const SUBTAB_LABELS: Record<string, string> = {
  executive: 'Executive Dashboard',
  telemetry: 'Live Telemetry & Fault Sim',
  internals: 'QNX 8.0 Kernel Inspector',
  auditor: 'QNX C99 Auditor',
  compliance: 'Compliance & Requirements',
  reports: 'Analysis Reports',
  mkifs: 'Boot Image (mkifs)',
  qvmconf: 'Partitions & Isolation',
  profiler: 'Trace Profiler',
  logs: 'Event Logs & Debugger',
  codelab: 'Validation Codelab',
  pipeline: 'Build & Target Deployment',
  files: 'Repository Artifacts',
  'tech-matrix': 'QNX 8.0 Tech Verification',
  sbom: 'SBOM & Export Center',
  general: 'Project & Toolchain',
};

export function TopBar({ onOpenMobileNav }: TopBarProps) {
  const {
    activeSection,
    activeSubTab,
    navigateTo,
    allAuditResults,
    safetyRequirements,
    events,
    isVerifyingAll,
    isBuilding,
    lastVerificationMsg,
    runSystemVerification,
    triggerBuild,
    settings,
  } = useWorkbench();

  const [query, setQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(
    () =>
      searchWorkbench({
        query,
        auditResults: allAuditResults,
        requirements: safetyRequirements,
        events,
        artifacts: REPO_ARTIFACTS,
      }),
    [query, allAuditResults, safetyRequirements, events]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleSelectResult = (item: SearchResultItem) => {
    navigateTo(item.section, item.subTab, item.payload);
    setQuery('');
    setSearchOpen(false);
  };

  const accentText =
    settings.accentTheme === 'pure-silver' ? 'text-[#D8DCE2]' : 'text-[#C6A972]';

  const isBusy = activeSection === 'build' ? isBuilding : isVerifyingAll;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#242629] bg-[#131416] px-3 sm:gap-4 sm:px-4">
      {/* Left Zone: Mobile Trigger + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="rounded-[4px] border border-[#2C2E33] bg-[#1A1C1F] p-1.5 text-[#D4D8DE] hover:border-[#45484F] lg:hidden shrink-0"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => navigateTo('overview', 'executive')}
            className="hidden font-medium text-[#7E838B] transition-colors hover:text-[#F2EFE9] sm:inline whitespace-nowrap"
          >
            {settings.projectName}
          </button>
          <ChevronRight
            className="hidden h-3.5 w-3.5 shrink-0 text-[#4F545C] sm:inline"
            aria-hidden="true"
          />
          <span
            data-testid="breadcrumb-section"
            className="truncate font-semibold text-[#F2EFE9]"
          >
            {SECTION_LABELS[activeSection]}
          </span>
          {SUBTAB_LABELS[activeSubTab] && (
            <>
              <ChevronRight
                className="hidden h-3.5 w-3.5 shrink-0 text-[#4F545C] md:inline"
                aria-hidden="true"
              />
              <span
                data-testid="breadcrumb-subtab"
                className="hidden truncate text-[#B8BDC4] md:inline"
              >
                {SUBTAB_LABELS[activeSubTab]}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Right Zone: Global Search + Contextual Primary Action */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {lastVerificationMsg && (
          <span className="hidden font-mono text-[11px] text-[#86C4A1] xl:inline whitespace-nowrap">
            {lastVerificationMsg}
          </span>
        )}

        {/* Global Workbench Search */}
        <div ref={searchContainerRef} className="relative w-32 sm:w-64 md:w-72">
          <label htmlFor="global-workbench-search" className="sr-only">
            Search tools, rules, logs, artifacts, and settings
          </label>
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#7E838B]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="global-workbench-search"
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search tools, rules, logs..."
              className="w-full rounded-[4px] border border-[#2C2E33] bg-[#0E0F10] py-1.5 pl-8 pr-7 text-xs text-[#F2EFE9] placeholder-[#6B7078] transition-colors focus:border-[#C6A972] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="absolute right-2 text-[#7E838B] hover:text-[#F2EFE9]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchOpen && query.trim().length > 0 && (
            <div
              role="listbox"
              aria-label="Global search results"
              className="absolute right-0 top-full z-40 mt-1.5 max-h-80 w-[340px] max-w-[90vw] overflow-y-auto rounded-[5px] border border-[#34373D] bg-[#17181B] shadow-2xl"
            >
              {results.length === 0 ? (
                <div className="px-3.5 py-4 text-xs text-[#7E838B]">
                  No matching tools, MISRA/CWE rules, logs, or artifacts for "{query}".
                </div>
              ) : (
                <div className="divide-y divide-[#232529]">
                  {results.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => handleSelectResult(item)}
                      className="flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#222429]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[#F2EFE9]">
                          {item.title}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[#7E838B]">
                          {item.subtitle}
                        </div>
                      </div>
                      <span className={`font-mono text-[10px] font-semibold shrink-0 ${accentText}`}>
                        {item.kind}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Contextual Primary Action Button (with real loading/disabled states) */}
        {activeSection === 'build' ? (
          <button
            type="button"
            disabled={isBuilding}
            onClick={() => triggerBuild('hardened-rt')}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isBuilding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isBuilding ? 'Building…' : 'Run QNX Build'}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={runSystemVerification}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isVerifyingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {isVerifyingAll ? 'Verifying…' : 'Run Safety Check'}
            </span>
            <span className="sm:hidden">{isVerifyingAll ? '…' : 'Verify'}</span>
          </button>
        )}
      </div>
    </header>
  );
}
