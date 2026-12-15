import { useMemo, useState } from 'react';
import { Activity, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BUGGY_TRACE_LOG, HARDENED_TRACE_LOG } from '../data/tracePresets';
import { parseQnxTrace } from '../engine/traceParser';
import { TraceBlock } from '../types/workbench';

const THREAD_LANES: Array<{ id: TraceBlock['thread']; label: string; prio: string }> = [
  { id: 'med_infusion_mgr', label: 'med_infusion_mgr', prio: 'P63' },
  { id: 'robo_1khz_ctrl', label: 'robo_1khz_ctrl', prio: 'P55' },
  { id: 'auto_can_gw', label: 'auto_can_gw', prio: 'P25' },
  { id: 'adas_ai_guest', label: 'adas_ai_guest', prio: 'P20/VM' },
];

function stateFill(state: TraceBlock['state'], thread: TraceBlock['thread']): string {
  if (state === 'BLOCKED') return '#F43F5E';
  if (state === 'INT_ENTR') return '#F59E0B';
  if (state === 'THREPLY') return '#06B6D4';
  if (thread === 'adas_ai_guest') return '#64748B';
  return '#10B981';
}

export function TraceProfilerTab() {
  const [traceText, setTraceText] = useState<string>(BUGGY_TRACE_LOG);
  const [hoveredBlock, setHoveredBlock] = useState<TraceBlock | null>(null);

  const analysis = useMemo(() => parseQnxTrace(traceText), [traceText]);
  const deterministicPass = analysis.deadlineMisses === 0 && analysis.p99Us <= 200;
  const maxBar = Math.max(200, ...analysis.ipcSamplesUs);

  return (
    <div className="space-y-4">
      {/* Header & Trace Mode Selector */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-50">
              Real-Time traceprinter Latency &amp; Jitter Profiler
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Parses authentic QNX SDP 8.0 tracelogger / traceprinter captures (KER_CALL, MSG_SENDV, MSG_REPLYV, THRUNNING, INT_ENTR)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTraceText(BUGGY_TRACE_LOG);
                setHoveredBlock(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                traceText === BUGGY_TRACE_LOG
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                  : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-500'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Buggy Trace (Priority Inversion + 14.8ms Spike)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTraceText(HARDENED_TRACE_LOG);
                setHoveredBlock(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                traceText === HARDENED_TRACE_LOG
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-500'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Hardened QNX 8.0 Trace (118µs P99 Deterministic)</span>
            </button>
          </div>
        </div>

        {/* Computed Latency & Jitter KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#1F2937] pt-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded border border-[#1F2937] bg-[#090D16] p-3">
            <div className="text-[11px] text-slate-400">P50 IPC RTT</div>
            <div className="mt-1 font-mono text-lg font-semibold text-cyan-400 tabular-nums">
              {analysis.p50Us.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-slate-400">µs</span>
            </div>
          </div>

          <div className="rounded border border-[#1F2937] bg-[#090D16] p-3">
            <div className="text-[11px] text-slate-400">P95 IPC RTT</div>
            <div className="mt-1 font-mono text-lg font-semibold text-cyan-300 tabular-nums">
              {analysis.p95Us.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-slate-400">µs</span>
            </div>
          </div>

          <div className="rounded border border-[#1F2937] bg-[#090D16] p-3">
            <div className="text-[11px] text-slate-400">P99 IPC RTT</div>
            <div
              data-testid="trace-p99"
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                analysis.p99Us <= 200 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {analysis.p99Us.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-slate-400">µs</span>
            </div>
          </div>

          <div className="rounded border border-[#1F2937] bg-[#090D16] p-3">
            <div className="text-[11px] text-slate-400">Max IPC Spike</div>
            <div
              data-testid="trace-max"
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                analysis.maxUs <= 200 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {analysis.maxUs.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-slate-400">µs</span>
            </div>
          </div>

          <div className="rounded border border-[#1F2937] bg-[#090D16] p-3">
            <div className="text-[11px] text-slate-400">Context Switches</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {analysis.contextSwitches}
            </div>
          </div>

          <div className="rounded border border-[#1F2937] bg-[#090D16] p-3">
            <div className="text-[11px] text-slate-400">Deadline Misses</div>
            <div
              data-testid="trace-misses"
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                analysis.deadlineMisses === 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {analysis.deadlineMisses}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive SVG Thread-State Gantt Timeline */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-100">
              Thread-State Gantt Execution Timeline (0 – {analysis.totalDurationUs.toLocaleString()} µs)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
            <span className="text-emerald-400">■ THRUNNING</span>
            <span className="text-cyan-400">■ THREPLY / MSG_REPLYV</span>
            <span className="text-amber-400">■ INT_ENTR / IRQ</span>
            <span className="text-rose-400">■ BLOCKED / INVERTED</span>
          </div>
        </div>

        {/* Hover Inspector Strip */}
        <div className="mt-2.5 flex min-h-[28px] items-center justify-between rounded border border-[#1F2937] bg-[#090D16] px-3 py-1.5 font-mono text-xs">
          {hoveredBlock ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-200 tabular-nums">
              <span className="font-semibold text-cyan-400">{hoveredBlock.thread}</span>
              <span>Event: {hoveredBlock.eventLabel}</span>
              <span>State: {hoveredBlock.state}</span>
              <span>
                Window: {hoveredBlock.startUs.toLocaleString()}–{hoveredBlock.endUs.toLocaleString()} µs ({hoveredBlock.durationUs.toLocaleString()} µs)
              </span>
              <span>CPU {hoveredBlock.cpu} · P{hoveredBlock.priority}</span>
              {typeof hoveredBlock.ipcLatencyUs === 'number' && (
                <span className={hoveredBlock.ipcLatencyUs > 200 ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                  IPC RTT: {hoveredBlock.ipcLatencyUs.toLocaleString()} µs
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-400">
              Hover or focus any execution block below to inspect microsecond scheduling state, CPU core, and IPC round-trip time.
            </span>
          )}
        </div>

        <div className="mt-3 overflow-x-auto rounded border border-[#1F2937] bg-[#090D16] p-3">
          <svg
            viewBox="0 0 920 220"
            className="h-56 w-full min-w-[680px]"
            role="img"
            aria-label="Interactive QNX Thread-State Microsecond Gantt Timeline"
          >
            {/* Time grid ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const x = 165 + frac * 735;
              const tVal = Math.round(frac * analysis.totalDurationUs);
              return (
                <g key={frac}>
                  <line x1={x} y1="16" x2={x} y2="194" stroke="#1F2937" strokeDasharray="3 3" strokeWidth="1" />
                  <text x={x} y="210" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">
                    {tVal.toLocaleString()} µs
                  </text>
                </g>
              );
            })}

            {/* Thread lanes */}
            {THREAD_LANES.map((lane, laneIdx) => {
              const y = 24 + laneIdx * 42;
              const laneBlocks = analysis.blocks.filter((b) => b.thread === lane.id);
              return (
                <g key={lane.id}>
                  <rect x="0" y={y} width="155" height="30" rx="4" fill="#111827" stroke="#1F2937" />
                  <text x="10" y={y + 13} fill="#E2E8F0" fontSize="10" fontFamily="monospace" fontWeight="600">
                    {lane.label}
                  </text>
                  <text x="10" y={y + 25} fill="#64748B" fontSize="9" fontFamily="monospace">
                    {lane.prio}
                  </text>

                  <rect x="165" y={y} width="735" height="30" rx="3" fill="#0D1320" stroke="#1F2937" strokeWidth="0.7" />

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
                        height="22"
                        rx="3"
                        fill={stateFill(blk.state, blk.thread)}
                        opacity={isHovered ? 1 : 0.85}
                        stroke={isHovered ? '#F8FAFC' : 'none'}
                        strokeWidth={isHovered ? 1.5 : 0}
                        className="cursor-crosshair transition-opacity"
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
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="flex flex-col overflow-hidden rounded-lg border border-[#1F2937] bg-[#111827] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-2.5">
            <span className="font-mono text-xs font-semibold text-slate-100">
              traceprinter Capture Input (Editable)
            </span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {analysis.parsedEventsCount} kernel events parsed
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
            className="h-64 w-full resize-none bg-[#090D16] p-3.5 font-mono text-xs leading-5 text-slate-300 focus:outline-none whitespace-pre overflow-auto"
          />
        </section>

        <section className="flex flex-col rounded-lg border border-[#1F2937] bg-[#111827] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              IPC Round-Trip Samples vs. 200 µs Budget
            </h3>
            <span
              className={`font-mono text-xs font-semibold ${
                deterministicPass ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {deterministicPass ? 'PASS (< 200 µs)' : 'VIOLATION'}
            </span>
          </div>

          <div className="mt-3 flex-1 rounded border border-[#1F2937] bg-[#090D16] p-3">
            {analysis.ipcSamplesUs.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                No latency_us= samples found in capture.
              </div>
            ) : (
              <svg
                viewBox="0 0 380 180"
                className="h-48 w-full"
                role="img"
                aria-label="IPC Round-Trip Latency Samples Bar Chart"
              >
                {/* 200us budget line */}
                {(() => {
                  const budgetY = 152 - (Math.min(200, maxBar) / maxBar) * 130;
                  return (
                    <g>
                      <line
                        x1="28"
                        y1={budgetY}
                        x2="370"
                        y2={budgetY}
                        stroke="#10B981"
                        strokeDasharray="4 3"
                        strokeWidth="1"
                      />
                      <text x="368" y={budgetY - 4} textAnchor="end" fill="#10B981" fontSize="9" fontFamily="monospace">
                        200 µs limit
                      </text>
                    </g>
                  );
                })()}

                {analysis.ipcSamplesUs.map((val, idx) => {
                  const slotW = 330 / Math.max(1, analysis.ipcSamplesUs.length);
                  const barW = Math.max(12, slotW - 10);
                  const x = 32 + idx * slotW;
                  const h = Math.max(6, (val / maxBar) * 130);
                  const y = 152 - h;
                  const exceed = val > 200;
                  return (
                    <g key={`${idx}-${val}`}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="2"
                        fill={exceed ? '#F43F5E' : '#06B6D4'}
                      />
                      <text
                        x={x + barW / 2}
                        y={Math.max(12, y - 4)}
                        textAnchor="middle"
                        fill={exceed ? '#FDA4AF' : '#CBD5E1'}
                        fontSize="8.5"
                        fontFamily="monospace"
                      >
                        {val >= 1000 ? `${(val / 1000).toFixed(1)}ms` : `${val}µs`}
                      </text>
                      <text
                        x={x + barW / 2}
                        y="168"
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize="8.5"
                        fontFamily="monospace"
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
    </div>
  );
}
