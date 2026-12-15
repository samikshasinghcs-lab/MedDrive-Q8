import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Cpu,
  Flame,
  Hammer,
  Loader2,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import { TRAUMA_CENTERS, formatEtaClock, getV2xMissionPhase } from '../engine/v2xMission';
import { useWorkbench } from '../state/WorkbenchContext';
import { TelemetryPoint, TraumaCenterId } from '../types/workbench';
import { MissionControlTab } from './MissionControlTab';
import { MissionHeroBanner } from './MissionHeroBanner';
import { QnxInternalsInspector } from './QnxInternalsInspector';
import { SystemArchitectureDiagram } from './SystemArchitectureDiagram';

function sparkline(
  points: TelemetryPoint[],
  accessor: (p: TelemetryPoint) => number,
  minVal: number,
  maxVal: number
): string {
  const slice = points.slice(-48);
  const span = maxVal - minVal || 1;
  return slice
    .map((pt, idx) => {
      const x = (idx / Math.max(1, slice.length - 1)) * 220;
      const clamped = Math.max(minVal, Math.min(maxVal, accessor(pt)));
      const y = 44 - ((clamped - minVal) / span) * 36 - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function OverviewSection() {
  const {
    activeSubTab,
    setActiveSubTab,
    navigateTo,
    mode,
    faults,
    history,
    latestTelemetry,
    events,
    v2xActive,
    centerId,
    missionProgressPct,
    remainingSeconds,
    handleModeSwitch,
    injectAllFaults,
    resetFaults,
    handleTriggerV2xDispatch,
    handleSelectTraumaCenter,
    allAuditResults,
    hardenAllC99Files,
    mkifsResult,
    qvmResult,
    hardenHypervisorAndBoot,
    traceAnalysis,
    loadHardenedTrace,
    safetyRequirements,
    validationPercent,
    buildHistory,
    isBuilding,
    triggerBuild,
    settings,
  } = useWorkbench();

  const [eventFilter, setEventFilter] = useState<'all' | 'alerts'>('all');

  const medViolation = latestTelemetry.medJitterUs > settings.deadlineBudgetUs;
  const roboViolation = latestTelemetry.roboLatencyUs > settings.deadlineBudgetUs;
  const runtimeViolation = medViolation || roboViolation;
  const activeFaultCount = Object.values(faults).filter(Boolean).length;
  const avgStaticScore = Math.round(
    allAuditResults.reduce((acc, r) => acc + r.score, 0) / Math.max(1, allAuditResults.length)
  );
  const totalStaticFindings = allAuditResults.reduce((acc, r) => acc + r.findings.length, 0);
  const verifiedReqs = safetyRequirements.filter((r) => r.status === 'verified').length;
  const latestBuild = buildHistory[0];
  const center = TRAUMA_CENTERS[centerId];
  const v2xPhase = getV2xMissionPhase(v2xActive, missionProgressPct);
  const filteredEvents =
    eventFilter === 'alerts'
      ? events.filter((e) => e.severity === 'critical' || e.severity === 'warning')
      : events;

  const isTelemetryView = activeSubTab === 'telemetry';
  const isInternalsView = activeSubTab === 'internals';

  return (
    <div className="space-y-3">
      {/* Compact Workspace Sub-Navigation + Isolation Mode Governance Bar */}
      <div className="flex flex-col justify-between gap-2.5 border-b border-[#242629] pb-2.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Overview Views"
          className="inline-flex flex-wrap items-center gap-1 rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isTelemetryView && !isInternalsView}
            onClick={() => setActiveSubTab('executive')}
            className={`rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              !isTelemetryView && !isInternalsView
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            Executive Dashboard
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isTelemetryView}
            onClick={() => setActiveSubTab('telemetry')}
            className={`rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              isTelemetryView
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            Live Telemetry &amp; Fault Sim
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isInternalsView}
            onClick={() => setActiveSubTab('internals')}
            className={`rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              isInternalsView
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            QNX 8.0 Kernel Inspector
          </button>
        </div>

        {/* Global Runtime Isolation Switch — Accessible Within 1 Click */}
        <div
          role="group"
          aria-label="Execution Isolation Mode"
          className="inline-flex flex-col gap-1 rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 sm:flex-row"
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('unprotected')}
            aria-pressed={mode === 'unprotected'}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'unprotected'
                ? 'bg-[#C45C5C] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:bg-[#1E2024] hover:text-[#F2EFE9]'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Unprotected POSIX</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('qnx_rt')}
            aria-pressed={mode === 'qnx_rt'}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'qnx_rt'
                ? 'bg-[#6FAF8B] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:bg-[#1E2024] hover:text-[#F2EFE9]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>QNX SDP 8.0 + Hypervisor Hard-RT</span>
          </button>
        </div>
      </div>

      {isTelemetryView ? (
        <MissionControlTab />
      ) : isInternalsView ? (
        <QnxInternalsInspector />
      ) : (
        <div className="space-y-3" data-testid="overview-executive-dashboard">
          {/* Transparent Verification & Simulation Workbench Scope Strip */}
          <div
            data-testid="workbench-scope-notice"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#24262A] bg-[#131416] px-3.5 py-1.5 text-[11px] text-[#9DA3AC]"
          >
            <span>
              <strong className="font-semibold text-[#F2EFE9]">
                Deterministic QNX SDP 8.0 &amp; Hypervisor Safety Verification &amp; Simulation Workbench
              </strong>{' '}
              · Paired with compile-ready QNX 8.0 C99 modules,{' '}
              <span className="font-mono text-[#D4D8DE]">mkifs .build</span>,{' '}
              <span className="font-mono text-[#D4D8DE]">.qvmconf</span> &amp; Node.js static audit CLI.
            </span>
            <button
              type="button"
              onClick={() => navigateTo('repository', 'files')}
              className="font-mono text-[11px] font-semibold text-[#C6A972] hover:underline whitespace-nowrap"
            >
              Export C99 &amp; CLI →
            </button>
          </div>

          {/* 4-Subsystem Aerospace & Medical Vector Illustration Hero Banner */}
          <MissionHeroBanner
            mode={mode}
            v2xActive={v2xActive}
            faults={faults}
            medJitterUs={latestTelemetry.medJitterUs}
            roboLatencyUs={latestTelemetry.roboLatencyUs}
            adasCpuPct={latestTelemetry.adasCpuPct}
            rollErr={latestTelemetry.rollErr}
            deadlineBudgetUs={settings.deadlineBudgetUs}
          />

          {/* Critical Alert Bar (Only renders when a live safety violation occurs) */}
          {runtimeViolation && (
            <div
              role="alert"
              className="flex flex-col justify-between gap-2 rounded-[5px] border border-[#C45C5C]/70 bg-[#C45C5C]/12 px-3.5 py-2 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2 text-xs text-[#F2EFE9]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#E58A8A]" aria-hidden="true" />
                <span>
                  <strong className="text-[#E58A8A]">Critical Timing Violation:</strong> Medical{' '}
                  <span className="font-mono">{latestTelemetry.medJitterUs.toLocaleString()} µs</span> ·
                  Robotics{' '}
                  <span className="font-mono">{latestTelemetry.roboLatencyUs.toLocaleString()} µs</span>{' '}
                  (Budget &lt; {settings.deadlineBudgetUs} µs).
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleModeSwitch('qnx_rt')}
                className="rounded-[4px] bg-[#D8DCE2] px-3 py-1 text-xs font-semibold text-[#0E0F10] hover:bg-[#EAEDF0] whitespace-nowrap shrink-0"
              >
                Restore Hard-RT Isolation
              </button>
            </div>
          )}

          {/* Row 1: 4 Primary Workflow Status Cards (System Health, Target Config, Validation Progress, Active Build) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {/* 1. System Health & Critical Alerts */}
            <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] text-[#7E838B]">
                <span className="font-medium">System Health</span>
                <span
                  data-testid="overview-health-status"
                  className={`font-mono font-bold ${
                    runtimeViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
                  }`}
                >
                  {runtimeViolation ? 'VIOLATION' : 'NOMINAL'}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  data-testid="med-jitter-value"
                  className={`font-mono text-xl font-bold tabular-nums ${
                    medViolation ? 'text-[#E58A8A]' : 'text-[#F2EFE9]'
                  }`}
                >
                  {latestTelemetry.medJitterUs.toLocaleString()} µs
                </span>
                <span className="font-mono text-[11px] text-[#7E838B] tabular-nums">
                  P63 · Rob {latestTelemetry.roboLatencyUs.toLocaleString()} µs
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#9DA3AC]">
                <span>Faults: {activeFaultCount}/4 active</span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('telemetry')}
                  className="font-medium text-[#C6A972] hover:underline whitespace-nowrap"
                >
                  Live Scopes →
                </button>
              </div>
            </section>

            {/* 2. Current Project & Target Configuration */}
            <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] text-[#7E838B]">
                <span className="font-medium">Active Target &amp; Partitioning</span>
                <span className="font-mono font-semibold text-[#C6A972]">QNX SDP 8.0</span>
              </div>
              <div
                data-testid="overview-active-target"
                className="mt-1.5 truncate font-mono text-sm font-bold text-[#F2EFE9]"
              >
                {settings.targetArch === 'aarch64le_rpi5'
                  ? 'Raspberry Pi 5 (aarch64le)'
                  : 'QEMU x86_64 (4 vCPUs)'}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#9DA3AC]">
                <span className="font-mono">
                  {mode === 'qnx_rt' ? 'r0-1 RTOS · r2-3 ADAS' : 'Unpinned POSIX Pool'}
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className="font-medium text-[#D4D8DE] hover:text-[#F2EFE9] hover:underline whitespace-nowrap"
                >
                  Configure →
                </button>
              </div>
            </section>

            {/* 3. Validation Progress (ISO 26262 / ASIL-D) */}
            <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] text-[#7E838B]">
                <span className="font-medium">ISO 26262 Validation</span>
                <span className="font-mono font-semibold text-[#D4D8DE] tabular-nums">
                  {verifiedReqs}/{safetyRequirements.length} Gates
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span
                  data-testid="overview-validation-pct"
                  className={`font-mono text-xl font-bold tabular-nums ${
                    validationPercent === 100 ? 'text-[#86C4A1]' : 'text-[#DEC08A]'
                  }`}
                >
                  {validationPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo('safety', 'compliance')}
                  className="text-[11px] font-medium text-[#C6A972] hover:underline whitespace-nowrap"
                >
                  ASIL Matrix →
                </button>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#24262A]">
                <div
                  className={`h-full transition-all duration-200 ${
                    validationPercent === 100 ? 'bg-[#6FAF8B]' : 'bg-[#C6A972]'
                  }`}
                  style={{ width: `${validationPercent}%` }}
                />
              </div>
            </section>

            {/* 4. Active Build & Deployment */}
            <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] text-[#7E838B]">
                <span className="font-medium">Build &amp; Deployment</span>
                <span
                  className={`font-mono font-bold ${
                    isBuilding
                      ? 'text-[#DEC08A]'
                      : latestBuild?.status === 'passed'
                        ? 'text-[#86C4A1]'
                        : 'text-[#E58A8A]'
                  }`}
                >
                  {isBuilding ? 'BUILDING' : latestBuild?.status.toUpperCase()}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-sm font-bold text-[#F2EFE9]">
                  {latestBuild?.id}
                </span>
                <span className="font-mono text-[11px] text-[#7E838B] tabular-nums">
                  {(latestBuild?.ifsSizeKb / 1024).toFixed(1)} MB IFS
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#9DA3AC]">
                <span className="truncate pr-2">{latestBuild?.timestamp}</span>
                <button
                  type="button"
                  disabled={isBuilding}
                  onClick={() => triggerBuild('hardened-rt')}
                  className="inline-flex items-center gap-1 font-semibold text-[#D8DCE2] hover:text-[#F2EFE9] disabled:opacity-50 whitespace-nowrap"
                >
                  {isBuilding ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Hammer className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{isBuilding ? 'Running…' : 'Rebuild'}</span>
                </button>
              </div>
            </section>
          </div>

          {/* Row 2: Compact V2X Handoff & Frequently Used Actions Strip */}
          <section className="flex flex-col justify-between gap-2.5 rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-2.5 xl:flex-row xl:items-center">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
              <div className="inline-flex items-center gap-1.5 font-semibold text-[#F2EFE9]">
                <Radio
                  className={`h-3.5 w-3.5 ${
                    v2xActive
                      ? mode === 'unprotected'
                        ? 'text-[#E58A8A]'
                        : 'text-[#C6A972]'
                      : 'text-[#7E838B]'
                  }`}
                  aria-hidden="true"
                />
                <span>V2X ER Handoff:</span>
                <span
                  data-testid="v2x-phase-label"
                  className={`font-mono ${
                    v2xActive
                      ? mode === 'unprotected'
                        ? 'text-[#E58A8A]'
                        : 'text-[#C6A972]'
                      : 'text-[#9DA3AC]'
                  }`}
                >
                  {v2xPhase}
                </span>
              </div>

              <span aria-hidden="true" className="text-[#4F545C]">·</span>

              <div
                role="group"
                aria-label="Quick Trauma Center Selector"
                className="inline-flex rounded-[3px] border border-[#2B2D32] bg-[#101113] p-0.5"
              >
                {(['st_jude', 'metro_general'] as TraumaCenterId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={centerId === id}
                    onClick={() => handleSelectTraumaCenter(id)}
                    className={`rounded-[2px] px-2 py-0.5 font-mono text-[11px] transition-colors whitespace-nowrap ${
                      centerId === id
                        ? 'bg-[#2A2D33] font-semibold text-[#F2EFE9]'
                        : 'text-[#7E838B] hover:text-[#D4D8DE]'
                    }`}
                  >
                    {id === 'st_jude' ? 'St. Jude (4.2 km)' : 'Metro ER (6.8 km)'}
                  </button>
                ))}
              </div>

              <span className="font-mono text-[11px] text-[#B8BDC4] tabular-nums">
                ETA {formatEtaClock(v2xActive ? remainingSeconds : center.etaSeconds)}
              </span>
            </div>

            {/* Frequently Used One-Click Engineering Actions */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleTriggerV2xDispatch}
                aria-pressed={v2xActive}
                className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  v2xActive
                    ? 'border-[#C6A972] bg-[#C6A972] text-[#0E0F10]'
                    : 'border-[#C6A972]/50 bg-[#C6A972]/10 text-[#DEC08A] hover:bg-[#C6A972]/20'
                }`}
              >
                <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{v2xActive ? 'Stand Down V2X' : 'Trigger V2X Dispatch'}</span>
              </button>

              <button
                type="button"
                onClick={injectAllFaults}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C45C5C]/45 bg-[#C45C5C]/10 px-2.5 py-1.5 text-xs font-semibold text-[#E58A8A] transition-colors hover:bg-[#C45C5C]/20 whitespace-nowrap"
              >
                <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Inject All Faults</span>
              </button>

              <button
                type="button"
                onClick={resetFaults}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-2.5 py-1.5 text-xs font-medium text-[#D4D8DE] transition-colors hover:border-[#4F545C] hover:text-[#F2EFE9] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </section>

          {/* System Architecture & V2X Trauma-Ambulance SVG Diagram */}
          <SystemArchitectureDiagram
            mode={mode}
            v2xActive={v2xActive}
            centerId={centerId}
            medJitterUs={latestTelemetry.medJitterUs}
            roboLatencyUs={latestTelemetry.roboLatencyUs}
            adasCpuPct={latestTelemetry.adasCpuPct}
            canMsgRate={latestTelemetry.canMsgRate}
            faults={faults}
            deadlineBudgetUs={settings.deadlineBudgetUs}
          />

          {/* Row 3: Primary Side-by-Side Split */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Left 7 Cols: Live Telemetry Summary + Verification Gate Table */}
            <div className="space-y-3 lg:col-span-7">
              {/* Compact 3-Channel Live Telemetry Strip */}
              <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                    <h2 className="text-xs font-bold text-[#F2EFE9]">
                      Live Mixed-Criticality Subsystems
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('telemetry')}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-[#D4D8DE] hover:text-[#F2EFE9]"
                  >
                    <span className="hidden sm:inline">Expand Full Oscilloscopes</span>
                    <span className="sm:hidden">Live Scopes</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {/* Medical Sparkline */}
                  <div className="rounded-[4px] border border-[#24262A] bg-[#111214] p-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#F2EFE9]">Medical P63</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          medViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
                        }`}
                      >
                        {latestTelemetry.medJitterUs} µs
                      </span>
                    </div>
                    <svg viewBox="0 0 220 44" className="mt-1.5 h-10 w-full" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke={medViolation ? '#E58A8A' : '#6FAF8B'}
                        strokeWidth="1.6"
                        points={sparkline(history, (p) => p.ecg, -0.7, 1.5)}
                      />
                    </svg>
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-[#7E838B]">
                      <span>ECG {faults.arrhythmia ? '168' : '72'} BPM</span>
                      <span>{medViolation ? 'LOCKOUT' : 'SAFE'}</span>
                    </div>
                  </div>

                  {/* Robotics Sparkline */}
                  <div className="rounded-[4px] border border-[#24262A] bg-[#111214] p-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#F2EFE9]">Robotics P55</span>
                      <span
                        data-testid="robo-latency-value"
                        className={`font-mono font-semibold tabular-nums ${
                          roboViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
                        }`}
                      >
                        {latestTelemetry.roboLatencyUs} µs
                      </span>
                    </div>
                    <svg viewBox="0 0 220 44" className="mt-1.5 h-10 w-full" aria-hidden="true">
                      <line x1="0" y1="22" x2="220" y2="22" stroke="#24262A" strokeWidth="1" />
                      <polyline
                        fill="none"
                        stroke={roboViolation ? '#E58A8A' : '#D4D8DE'}
                        strokeWidth="1.6"
                        points={sparkline(history, (p) => p.rollErr, -5.5, 5.5)}
                      />
                    </svg>
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-[#7E838B]">
                      <span>Roll {latestTelemetry.rollErr.toFixed(2)}°</span>
                      <span>1 kHz Loop</span>
                    </div>
                  </div>

                  {/* Automotive ADAS Sparkline */}
                  <div className="rounded-[4px] border border-[#24262A] bg-[#111214] p-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#F2EFE9]">ADAS Guest VM</span>
                      <span className="font-mono font-semibold text-[#C6A972] tabular-nums">
                        {latestTelemetry.adasCpuPct}% CPU
                      </span>
                    </div>
                    <svg viewBox="0 0 220 44" className="mt-1.5 h-10 w-full" aria-hidden="true">
                      <polyline
                        fill="none"
                        stroke="#C6A972"
                        strokeWidth="1.6"
                        points={sparkline(history, (p) => p.adasCpuPct, 0, 105)}
                      />
                    </svg>
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-[#7E838B]">
                      <span>{latestTelemetry.canMsgRate.toLocaleString()} msg/s</span>
                      <span>{mode === 'qnx_rt' ? 'PINNED' : 'SHARED'}</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Compact Verification Gate Matrix (Direct 1-Click Actions) */}
              <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                    <h2 className="text-xs font-bold text-[#F2EFE9]">
                      Verification &amp; Hardening Gates
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      hardenAllC99Files();
                      hardenHypervisorAndBoot();
                      loadHardenedTrace();
                    }}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#34373D] bg-[#1E2024] px-2.5 py-1 text-[11px] font-semibold text-[#D8DCE2] transition-colors hover:border-[#C6A972] hover:text-[#F2EFE9] whitespace-nowrap"
                  >
                    <Wrench className="h-3 w-3 text-[#C6A972]" aria-hidden="true" />
                    <span>Harden All Modules</span>
                  </button>
                </div>

                <div className="mt-2.5 divide-y divide-[#232529] border-t border-[#232529] text-xs">
                  {[
                    {
                      name: 'Static Analysis (qnx-lens / MISRA / CWE)',
                      metric:
                        totalStaticFindings === 0
                          ? '100/100 CERTIFIED'
                          : `${avgStaticScore}/100 · ${totalStaticFindings} findings`,
                      ok: totalStaticFindings === 0,
                      actionLabel: 'Inspect',
                      onClick: () => navigateTo('static-analysis', 'auditor'),
                    },
                    {
                      name: 'Hypervisor Isolation (.qvmconf)',
                      metric: qvmResult.isolationEnforced
                        ? '100/100 ISOLATED'
                        : `${qvmResult.score}/100 · ${qvmResult.diagnostics.length} issues`,
                      ok: qvmResult.isolationEnforced,
                      actionLabel: 'Partitions',
                      onClick: () => navigateTo('hypervisor', 'qvmconf'),
                    },
                    {
                      name: 'IFS Boot Image (mkifs .build)',
                      metric:
                        mkifsResult.score === 100
                          ? '100/100 VERIFIED'
                          : `${mkifsResult.score}/100 · ${mkifsResult.diagnostics.length} issues`,
                      ok: mkifsResult.score === 100,
                      actionLabel: 'Boot Image',
                      onClick: () => navigateTo('hypervisor', 'mkifs'),
                    },
                    {
                      name: 'Trace Determinism (traceprinter P99)',
                      metric:
                        traceAnalysis.deadlineMisses === 0 &&
                        traceAnalysis.p99Us <= settings.deadlineBudgetUs
                          ? `${traceAnalysis.p99Us} µs P99 · 0 misses`
                          : `${traceAnalysis.p99Us.toLocaleString()} µs P99 · ${traceAnalysis.deadlineMisses} misses`,
                      ok:
                        traceAnalysis.deadlineMisses === 0 &&
                        traceAnalysis.p99Us <= settings.deadlineBudgetUs,
                      actionLabel: 'Profiler',
                      onClick: () => navigateTo('tracing', 'profiler'),
                    },
                  ].map((row) => (
                    <div
                      key={row.name}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span className="font-medium text-[#D4D8DE] truncate">{row.name}</span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums ${
                            row.ok ? 'text-[#86C4A1]' : 'text-[#DEC08A]'
                          }`}
                        >
                          {row.metric}
                        </span>
                        <button
                          type="button"
                          onClick={row.onClick}
                          className="rounded-[3px] border border-[#2F3238] bg-[#1E2024] px-2 py-0.5 text-[11px] font-medium text-[#D4D8DE] hover:border-[#4F545C] hover:text-[#F2EFE9]"
                        >
                          {row.actionLabel}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Right 5 Cols: Recent Kernel Events & Alerts + Quick Build/Export Summary */}
            <div className="flex flex-col gap-3 lg:col-span-5">
              <section className="flex flex-1 flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Terminal className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                    <h2 className="text-xs font-bold text-[#F2EFE9]">
                      Recent Kernel Events &amp; Alerts
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div
                      role="group"
                      aria-label="Filter recent events"
                      className="inline-flex rounded-[3px] border border-[#2B2D32] bg-[#101113] p-0.5 text-[10px]"
                    >
                      <button
                        type="button"
                        aria-pressed={eventFilter === 'all'}
                        onClick={() => setEventFilter('all')}
                        className={`rounded-[2px] px-2 py-0.5 font-semibold ${
                          eventFilter === 'all'
                            ? 'bg-[#2A2D33] text-[#F2EFE9]'
                            : 'text-[#7E838B] hover:text-[#D4D8DE]'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        aria-pressed={eventFilter === 'alerts'}
                        onClick={() => setEventFilter('alerts')}
                        className={`rounded-[2px] px-2 py-0.5 font-semibold ${
                          eventFilter === 'alerts'
                            ? 'bg-[#2A2D33] text-[#E58A8A]'
                            : 'text-[#7E838B] hover:text-[#D4D8DE]'
                        }`}
                      >
                        Alerts
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateTo('tracing', 'logs')}
                      className="text-[11px] font-medium text-[#C6A972] hover:underline whitespace-nowrap"
                    >
                      Full Log →
                    </button>
                  </div>
                </div>

                <div
                  data-testid="kernel-event-console"
                  className="mt-2.5 h-[296px] overflow-y-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5 font-mono text-[11px]"
                >
                  {filteredEvents.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-xs text-[#7E838B]">
                      No critical or warning alerts in recent buffer.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {filteredEvents.slice(0, 14).map((ev) => {
                        const codeColor =
                          ev.severity === 'critical'
                            ? 'text-[#E58A8A]'
                            : ev.severity === 'warning'
                              ? 'text-[#DEC08A]'
                              : ev.severity === 'ipc'
                                ? 'text-[#D4D8DE]'
                                : 'text-[#86C4A1]';
                        return (
                          <div
                            key={ev.id}
                            className="border-b border-[#1E2024] pb-1.5 last:border-b-0"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`font-semibold ${codeColor}`}>{ev.code}</span>
                              <span className="text-[10px] text-[#6B7078] tabular-nums">
                                {(ev.timestampMs / 1000).toFixed(2)}s · {ev.subsystem}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-[#B8BDC4]">
                              {ev.detail}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Quick Bottom Action Bar for Build & Export */}
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#24262A] pt-2.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('build')}
                    className="flex-1 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-2.5 py-1.5 text-xs font-semibold text-[#D8DCE2] transition-colors hover:border-[#4F545C] hover:text-[#F2EFE9] whitespace-nowrap"
                  >
                    Build &amp; Deploy Console
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('repository', 'sbom')}
                    className="flex-1 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-2.5 py-1.5 text-xs font-semibold text-[#D8DCE2] transition-colors hover:border-[#C6A972] hover:text-[#F2EFE9] whitespace-nowrap"
                  >
                    Export SBOM &amp; Reports
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
