import { useState } from 'react';
import { Activity, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react';
import { BUGGY_TRACE_LOG, HARDENED_TRACE_LOG } from '../data/tracePresets';
import { useWorkbench } from '../state/WorkbenchContext';
import { KernelEvent, TraceBlock } from '../types/workbench';
import { TabEmblemHeader } from './DomainEmblems';

const THREAD_LANES: Array<{ id: TraceBlock['thread']; label: string; prio: string }> = [
  { id: 'med_infusion_mgr', label: 'med_infusion_mgr', prio: 'P63' },
  { id: 'robo_1khz_ctrl', label: 'robo_1khz_ctrl', prio: 'P55' },
  { id: 'auto_can_gw', label: 'auto_can_gw', prio: 'P25' },
  { id: 'adas_ai_guest', label: 'adas_ai_guest', prio: 'P20/VM' },
];

function stateFill(state: TraceBlock['state'], thread: TraceBlock['thread']): string {
  if (state === 'BLOCKED') return '#C45C5C';
  if (state === 'INT_ENTR') return '#C6A972';
  if (state === 'THREPLY') return '#D4D8DE';
  if (thread === 'adas_ai_guest') return '#5A5E66';
  return '#6FAF8B';
}

export function TraceProfilerTab() {
  const {
    activeSubTab,
    setActiveSubTab,
    traceText,
    setTraceText,
    traceAnalysis: analysis,
    events,
    settings,
  } = useWorkbench();

  const [hoveredBlock, setHoveredBlock] = useState<TraceBlock | null>(null);
  const [subsystemFilter, setSubsystemFilter] = useState<'ALL' | KernelEvent['subsystem']>('ALL');

  const currentView = activeSubTab === 'logs' ? 'logs' : 'profiler';
  const deterministicPass =
    analysis.deadlineMisses === 0 && analysis.p99Us <= settings.deadlineBudgetUs;
  const maxBar = Math.max(settings.deadlineBudgetUs, ...analysis.ipcSamplesUs);

  const filteredLogs =
    subsystemFilter === 'ALL' ? events : events.filter((e) => e.subsystem === subsystemFilter);

  return (
    <div className="space-y-3">
      <TabEmblemHeader
        emblems={['medical', 'robotics', 'kernel']}
        title="QNX tracelogger & traceprinter Microsecond Latency Profiler"
        subtitle="Deterministic 4-Thread Swimlane Timeline · P50/P95/P99 IPC Jitter · Priority-Inheritance & Preemption Audit"
      />

      {/* Sub-Tabs & Capture Preset Switcher */}
      <div className="flex flex-col justify-between gap-2.5 border-b border-[#242629] pb-2.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Tracing and Diagnostics Views"
          className="inline-flex rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'profiler'}
            onClick={() => setActiveSubTab('profiler')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'profiler'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>traceprinter Latency Profiler</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'logs'}
            onClick={() => setActiveSubTab('logs')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'logs'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <Terminal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kernel Event Logs ({events.length})</span>
          </button>
        </div>

        {currentView === 'profiler' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTraceText(BUGGY_TRACE_LOG);
                setHoveredBlock(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                traceText === BUGGY_TRACE_LOG
                  ? 'border-[#C45C5C]/60 bg-[#C45C5C]/15 text-[#E58A8A]'
                  : 'border-[#2D3036] bg-[#1B1D21] text-[#9DA3AC] hover:text-[#F2EFE9]'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Buggy Trace (14.8ms Spike)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTraceText(HARDENED_TRACE_LOG);
                setHoveredBlock(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                traceText === HARDENED_TRACE_LOG
                  ? 'border-[#5E9E7A]/60 bg-[#5E9E7A]/15 text-[#86C4A1]'
                  : 'border-[#2D3036] bg-[#1B1D21] text-[#9DA3AC] hover:text-[#F2EFE9]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Hardened QNX 8.0 Trace (118µs P99)</span>
            </button>
          </div>
        )}
      </div>

      {currentView === 'profiler' ? (
        <>
          {/* Compact 6-KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'P50 IPC RTT', val: `${analysis.p50Us.toLocaleString()} µs`, tone: 'text-[#D8DCE2]' },
              { label: 'P95 IPC RTT', val: `${analysis.p95Us.toLocaleString()} µs`, tone: 'text-[#D8DCE2]' },
              {
                label: 'P99 IPC RTT',
                val: `${analysis.p99Us.toLocaleString()} µs`,
                tone: analysis.p99Us <= settings.deadlineBudgetUs ? 'text-[#86C4A1]' : 'text-[#E58A8A]',
                testId: 'trace-p99',
              },
              {
                label: 'Max IPC Spike',
                val: `${analysis.maxUs.toLocaleString()} µs`,
                tone: analysis.maxUs <= settings.deadlineBudgetUs ? 'text-[#86C4A1]' : 'text-[#E58A8A]',
                testId: 'trace-max',
              },
              { label: 'Context Switches', val: String(analysis.contextSwitches), tone: 'text-[#F2EFE9]' },
              {
                label: 'Deadline Misses',
                val: String(analysis.deadlineMisses),
                tone: analysis.deadlineMisses === 0 ? 'text-[#86C4A1]' : 'text-[#E58A8A]',
                testId: 'trace-misses',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3 py-2"
              >
                <div className="text-[10px] font-medium text-[#7E838B]">{kpi.label}</div>
                <div
                  data-testid={kpi.testId}
                  className={`mt-0.5 font-mono text-base font-bold tabular-nums ${kpi.tone}`}
                >
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>

          {/* Interactive SVG Thread-State Gantt Timeline */}
          <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-[#F2EFE9]">
                Thread-State Gantt Execution Timeline (0 – {analysis.totalDurationUs.toLocaleString()} µs)
              </h2>

              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-semibold">
                <span className="text-[#86C4A1]">■ THRUNNING</span>
                <span className="text-[#D4D8DE]">■ THREPLY</span>
                <span className="text-[#DEC08A]">■ INT_ENTR</span>
                <span className="text-[#E58A8A]">■ BLOCKED</span>
              </div>
            </div>

            <div className="mt-2 flex min-h-[26px] items-center justify-between rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-1 font-mono text-[11px]">
              {hoveredBlock ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[#F2EFE9] tabular-nums">
                  <span className="font-bold text-[#C6A972]">{hoveredBlock.thread}</span>
                  <span>Event: {hoveredBlock.eventLabel}</span>
                  <span>State: {hoveredBlock.state}</span>
                  <span>
                    {hoveredBlock.startUs.toLocaleString()}–{hoveredBlock.endUs.toLocaleString()} µs
                  </span>
                  <span>
                    CPU {hoveredBlock.cpu} · P{hoveredBlock.priority}
                  </span>
                  {typeof hoveredBlock.ipcLatencyUs === 'number' && (
                    <span
                      className={
                        hoveredBlock.ipcLatencyUs > settings.deadlineBudgetUs
                          ? 'font-bold text-[#E58A8A]'
                          : 'font-bold text-[#86C4A1]'
                      }
                    >
                      RTT: {hoveredBlock.ipcLatencyUs.toLocaleString()} µs
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-[#7E838B]">
                  Hover or focus any execution block to inspect microsecond scheduling state and IPC RTT.
                </span>
              )}
            </div>

            <div className="mt-2.5 overflow-x-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5">
              <svg
                viewBox="0 0 920 205"
                className="h-44 w-full min-w-[680px]"
                role="img"
                aria-label="Interactive QNX Thread-State Microsecond Gantt Timeline"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const x = 165 + frac * 735;
                  const tVal = Math.round(frac * analysis.totalDurationUs);
                  return (
                    <g key={frac}>
                      <line x1={x} y1="12" x2={x} y2="182" stroke="#222428" strokeDasharray="3 3" strokeWidth="1" />
                      <text x={x} y="198" textAnchor="middle" fill="#7E838B" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {tVal.toLocaleString()} µs
                      </text>
                    </g>
                  );
                })}

                {THREAD_LANES.map((lane, laneIdx) => {
                  const y = 18 + laneIdx * 40;
                  const laneBlocks = analysis.blocks.filter((b) => b.thread === lane.id);
                  return (
                    <g key={lane.id}>
                      <rect x="0" y={y} width="155" height="28" rx="3" fill="#181A1D" stroke="#2C2F35" />
                      <text x="10" y={y + 12} fill="#F2EFE9" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                        {lane.label}
                      </text>
                      <text x="10" y={y + 23} fill="#7E838B" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                        {lane.prio}
                      </text>

                      <rect x="165" y={y} width="735" height="28" rx="3" fill="#141518" stroke="#24262A" strokeWidth="0.7" />

                      {laneBlocks.map((blk) => {
                        const x = 165 + (blk.startUs / Math.max(1, analysis.totalDurationUs)) * 735;
                        const w = Math.max(
                          6,
                          (blk.durationUs / Math.max(1, analysis.totalDurationUs)) * 735
                        );
                        const isHovered = hoveredBlock?.id === blk.id;
                        return (
                          <rect
                            key={blk.id}
                            x={x}
                            y={y + 4}
                            width={Math.min(w, 900 - x)}
                            height="20"
                            rx="2"
                            fill={stateFill(blk.state, blk.thread)}
                            opacity={isHovered ? 1 : 0.9}
                            stroke={isHovered ? '#F2EFE9' : 'none'}
                            strokeWidth={isHovered ? 1.5 : 0}
                            className="cursor-crosshair"
                            onMouseEnter={() => setHoveredBlock(blk)}
                            onFocus={() => setHoveredBlock(blk)}
                            tabIndex={0}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Bottom Split: Editable Trace Input + IPC Sample Distribution */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <section className="flex flex-col overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#24262A] bg-[#141518] px-3.5 py-2">
                <span className="font-mono text-xs font-semibold text-[#F2EFE9]">
                  traceprinter Capture Input (Editable)
                </span>
                <span className="font-mono text-[11px] text-[#7E838B] tabular-nums">
                  {analysis.parsedEventsCount} events parsed
                </span>
              </div>
              <label htmlFor="traceprinter-editor" className="sr-only">
                QNX traceprinter Capture Text Editor
              </label>
              <textarea
                id="traceprinter-editor"
                value={traceText}
                onChange={(e) => setTraceText(e.target.value)}
                spellCheck={false}
                className="h-52 w-full resize-none bg-[#101113] p-3 font-mono text-xs leading-5 text-[#ECEAE4] focus:outline-none whitespace-pre overflow-auto"
              />
            </section>

            <section className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#F2EFE9]">
                  IPC Round-Trip Samples vs. {settings.deadlineBudgetUs} µs Budget
                </h3>
                <span
                  className={`font-mono text-xs font-bold ${
                    deterministicPass ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
                  }`}
                >
                  {deterministicPass ? `PASS (< ${settings.deadlineBudgetUs} µs)` : 'VIOLATION'}
                </span>
              </div>

              <div className="mt-2.5 flex-1 rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5">
                {analysis.ipcSamplesUs.length === 0 ? (
                  <div className="flex h-44 items-center justify-center text-xs text-[#7E838B]">
                    No latency_us= samples found in capture.
                  </div>
                ) : (
                  <svg
                    viewBox="0 0 380 172"
                    className="h-44 w-full"
                    role="img"
                    aria-label="IPC Round-Trip Latency Samples Bar Chart"
                  >
                    {(() => {
                      const budgetY =
                        146 - (Math.min(settings.deadlineBudgetUs, maxBar) / maxBar) * 124;
                      return (
                        <g>
                          <line
                            x1="28"
                            y1={budgetY}
                            x2="370"
                            y2={budgetY}
                            stroke="#6FAF8B"
                            strokeDasharray="4 3"
                            strokeWidth="1"
                          />
                          <text
                            x="368"
                            y={budgetY - 4}
                            textAnchor="end"
                            fill="#86C4A1"
                            fontSize="9"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {settings.deadlineBudgetUs} µs limit
                          </text>
                        </g>
                      );
                    })()}

                    {analysis.ipcSamplesUs.map((val, idx) => {
                      const slotW = 330 / Math.max(1, analysis.ipcSamplesUs.length);
                      const barW = Math.max(12, slotW - 10);
                      const x = 32 + idx * slotW;
                      const h = Math.max(6, (val / maxBar) * 124);
                      const y = 146 - h;
                      const exceed = val > settings.deadlineBudgetUs;
                      return (
                        <g key={`${idx}-${val}`}>
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={h}
                            rx="2"
                            fill={exceed ? '#C45C5C' : '#C6A972'}
                          />
                          <text
                            x={x + barW / 2}
                            y={Math.max(12, y - 4)}
                            textAnchor="middle"
                            fill={exceed ? '#E58A8A' : '#ECEAE4'}
                            fontSize="8.5"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {val >= 1000 ? `${(val / 1000).toFixed(1)}ms` : `${val}µs`}
                          </text>
                          <text
                            x={x + barW / 2}
                            y="162"
                            textAnchor="middle"
                            fill="#7E838B"
                            fontSize="8.5"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            #{idx + 1}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] pb-3">
            <div>
              <h1 className="text-sm font-bold text-[#F2EFE9]">
                Deterministic QNX Neutrino Event Simulation Stream
              </h1>
              <p className="mt-0.5 text-xs text-[#7E838B]">
                Simulated scheduling and isolation events across Medical, Robotics, Automotive, Hypervisor, and V2X channels
              </p>
            </div>
            <div
              role="group"
              aria-label="Filter logs by subsystem"
              className="flex flex-wrap items-center gap-1 rounded-[4px] border border-[#2B2D32] bg-[#101113] p-0.5 text-[11px]"
            >
              {(['ALL', 'MEDICAL', 'ROBOTICS', 'AUTO', 'HYPERVISOR', 'V2X'] as const).map((sub) => (
                <button
                  key={sub}
                  type="button"
                  aria-pressed={subsystemFilter === sub}
                  onClick={() => setSubsystemFilter(sub)}
                  className={`rounded-[3px] px-2 py-1 font-mono font-semibold transition-colors ${
                    subsystemFilter === sub
                      ? 'bg-[#D8DCE2] text-[#0E0F10]'
                      : 'text-[#7E838B] hover:text-[#F2EFE9]'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 h-[540px] overflow-y-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-3 font-mono text-xs">
            {filteredLogs.length === 0 ? (
              <div className="flex h-full items-center justify-center text-[#7E838B]">
                No events recorded for subsystem {subsystemFilter}.
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#222428] text-[11px] text-[#7E838B]">
                    <th className="py-1.5 pr-3">Time</th>
                    <th className="py-1.5 pr-3">Subsystem</th>
                    <th className="py-1.5 pr-3">Event Code</th>
                    <th className="py-1.5">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1E22]">
                  {filteredLogs.map((ev) => {
                    const tone =
                      ev.severity === 'critical'
                        ? 'text-[#E58A8A]'
                        : ev.severity === 'warning'
                          ? 'text-[#DEC08A]'
                          : ev.severity === 'ipc'
                            ? 'text-[#D4D8DE]'
                            : 'text-[#86C4A1]';
                    return (
                      <tr key={ev.id} className="hover:bg-[#181A1E]">
                        <td className="py-2 pr-3 text-[#6B7078] tabular-nums whitespace-nowrap">
                          {(ev.timestampMs / 1000).toFixed(3)}s
                        </td>
                        <td className="py-2 pr-3 text-[#9DA3AC] whitespace-nowrap">
                          {ev.subsystem}
                        </td>
                        <td className={`py-2 pr-3 font-semibold whitespace-nowrap ${tone}`}>
                          {ev.code}
                        </td>
                        <td className="py-2 text-[#E4E1DA]">{ev.detail}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
