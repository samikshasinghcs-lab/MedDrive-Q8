import { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Compass,
  Cpu,
  FolderGit2,
  Hammer,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  TerminalSquare,
  X,
} from 'lucide-react';
import { useWorkbench } from '../state/WorkbenchContext';
import { WorkbenchSectionId } from '../types/workbench';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavCategory {
  id: string;
  label: string;
  items: Array<{
    id: WorkbenchSectionId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: () => string | null;
    alert?: () => boolean;
  }>;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const {
    activeSection,
    navigateTo,
    allAuditResults,
    mkifsResult,
    qvmResult,
    traceAnalysis,
    safetyRequirements,
    latestTelemetry,
    settings,
    setJudgeTourOpen,
  } = useWorkbench();

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalStaticFindings = allAuditResults.reduce((acc, r) => acc + r.findings.length, 0);
  const hypIssues = mkifsResult.diagnostics.length + qvmResult.diagnostics.length;
  const runtimeViolation =
    latestTelemetry.medJitterUs > settings.deadlineBudgetUs ||
    latestTelemetry.roboLatencyUs > settings.deadlineBudgetUs;
  const verifiedReqs = safetyRequirements.filter((r) => r.status === 'verified').length;

  const categories: NavCategory[] = [
    {
      id: 'operations',
      label: 'Operations',
      items: [
        {
          id: 'overview',
          label: 'Overview',
          icon: LayoutDashboard,
          badge: () => (runtimeViolation ? 'ALERT' : 'NOMINAL'),
          alert: () => runtimeViolation,
        },
      ],
    },
    {
      id: 'verification',
      label: 'Verification & Safety',
      items: [
        {
          id: 'static-analysis',
          label: 'Static Analysis',
          icon: ShieldCheck,
          badge: () => (totalStaticFindings > 0 ? String(totalStaticFindings) : 'PASS'),
          alert: () => totalStaticFindings > 0,
        },
        {
          id: 'hypervisor',
          label: 'Hypervisor',
          icon: Cpu,
          badge: () => (hypIssues > 0 ? String(hypIssues) : 'LOCK'),
          alert: () => hypIssues > 0,
        },
        {
          id: 'tracing',
          label: 'Tracing & Diagnostics',
          icon: Activity,
          badge: () => (traceAnalysis.deadlineMisses > 0 ? `${traceAnalysis.deadlineMisses}M` : 'RT'),
          alert: () => traceAnalysis.deadlineMisses > 0,
        },
        {
          id: 'safety',
          label: 'Safety & Validation',
          icon: TerminalSquare,
          badge: () => `${verifiedReqs}/${safetyRequirements.length}`,
          alert: () => verifiedReqs < safetyRequirements.length,
        },
      ],
    },
    {
      id: 'delivery',
      label: 'Delivery & System',
      items: [
        {
          id: 'build',
          label: 'Build & Deployment',
          icon: Hammer,
        },
        {
          id: 'repository',
          label: 'Repository & Export',
          icon: FolderGit2,
        },
        {
          id: 'settings',
          label: 'Settings',
          icon: Settings,
        },
      ],
    },
  ];

  const accentBarClass =
    settings.accentTheme === 'pure-silver' ? 'bg-[#D8DCE2]' : 'bg-[#C6A972]';
  const accentTextClass =
    settings.accentTheme === 'pure-silver' ? 'text-[#E4E7EC]' : 'text-[#C6A972]';

  const navContent = (
    <div className="flex h-full flex-col bg-[#131416] text-[#F2EFE9]">
      {/* Brand Header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#242629] px-4">
        <button
          type="button"
          onClick={() => {
            navigateTo('overview', 'executive');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[3px] border border-[#3A3D42] bg-[#1C1E22]"
          >
            <span className={`h-2 w-2 rounded-[1px] ${accentBarClass}`} />
          </span>
          <span className="text-sm font-bold tracking-tight text-[#F2EFE9] whitespace-nowrap">
            MEDDRIVE Q8
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-[4px] p-1.5 text-[#7E838B] hover:bg-[#1F2125] hover:text-[#F2EFE9] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Collapsible Navigation Categories */}
      <nav aria-label="Workbench Sections" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3">
        {categories.map((cat) => {
          const collapsed = Boolean(collapsedGroups[cat.id]);
          return (
            <div key={cat.id}>
              <button
                type="button"
                onClick={() => toggleGroup(cat.id)}
                aria-expanded={!collapsed}
                className="flex w-full items-center justify-between rounded-[4px] px-2 py-1 text-[11px] font-semibold tracking-wide text-[#7E838B] transition-colors hover:text-[#B8BDC4]"
              >
                <span>{cat.label}</span>
                {collapsed ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>

              {!collapsed && (
                <div className="mt-1 space-y-0.5">
                  {cat.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const badgeVal = item.badge?.();
                    const isAlert = item.alert?.() ?? false;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          navigateTo(item.id);
                          onCloseMobile();
                        }}
                        className={`group flex w-full items-center justify-between gap-2 rounded-[4px] border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-[#35383E] bg-[#1E2024] text-[#F2EFE9] font-semibold'
                            : 'border-transparent text-[#B8BDC4] hover:bg-[#1A1C1F] hover:text-[#F2EFE9]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={`h-3.5 w-3.5 shrink-0 ${
                              active ? accentTextClass : 'text-[#7E838B] group-hover:text-[#B8BDC4]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>

                        {badgeVal && (
                          <span
                            className={`font-mono text-[10px] font-semibold tabular-nums shrink-0 ${
                              isAlert
                                ? 'text-[#E58A8A]'
                                : active
                                  ? accentTextClass
                                  : 'text-[#86C4A1]'
                            }`}
                          >
                            {badgeVal}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Target Context & Architecture Tour */}
      <div className="shrink-0 border-t border-[#242629] p-3 space-y-2">
        <div className="rounded-[4px] border border-[#242629] bg-[#101113] px-2.5 py-2">
          <div className="text-[10px] font-medium text-[#7E838B]">Target Profile (Sim Model)</div>
          <div className="mt-0.5 font-mono text-[11px] font-semibold text-[#D4D8DE] truncate">
            {settings.targetArch === 'aarch64le_rpi5'
              ? 'RPi5 · aarch64le'
              : 'QEMU · x86_64'}
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-[#7E838B] tabular-nums">
            QNX SDP 8.0 · Budget &lt; {settings.deadlineBudgetUs} µs
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setJudgeTourOpen(true);
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-[#32353A] bg-[#1B1D21] px-3 py-1.5 text-xs font-medium text-[#D4D8DE] transition-colors hover:border-[#4A4E55] hover:bg-[#23262B] hover:text-[#F2EFE9] whitespace-nowrap"
        >
          <Compass className={`h-3.5 w-3.5 shrink-0 ${accentTextClass}`} aria-hidden="true" />
          <span>Architecture Tour</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden w-[236px] shrink-0 border-r border-[#242629] lg:block">
        {navContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Drawer"
        >
          <div
            className="fixed inset-0 bg-black/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[85vw] border-r border-[#242629] shadow-2xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
