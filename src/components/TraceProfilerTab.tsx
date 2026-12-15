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
  if (state === 'BLOCKED') return '#F06469';
  if (state === 'INT_ENTR') return '#E09F3E';
  if (state === 'THREPLY') return '#5B8DEF';
  if (thread === 'adas_ai_guest') return '#787A73';
  return '#34A86B';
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
      <section className="rounded-[6px] border border-[#DFDDD5] bg-[#FFFFFF] p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#141413]">
              Real-Time traceprinter Latency &amp; Jitter Profiler
            </h1>
            <p className="mt-1 text-xs text-[#6E6D67]">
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
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                traceText === BUGGY_TRACE_LOG
                  ? 'border-[#B91C1C]/40 bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#DCDAD1] bg-[#F9F8F5] text-[#4A4A46] hover:border-[#B5B2A8] hover:text-[#141413]'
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
              className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                traceText === HARDENED_TRACE_LOG
                  ? 'border-[#157347]/40 bg-[#EBF7F0] text-[#157347]'
                  : 'border-[#DCDAD1] bg-[#F9F8F5] text-[#4A4A46] hover:border-[#B5B2A8] hover:text-[#141413]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Hardened QNX 8.0 Trace (118µs P99 Deterministic)</span>
            </button>
          </div>
        </div>

        {/* Computed Latency & Jitter KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#E5E3DB] pt-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3">
            <div className="text-[11px] font-medium text-[#6E6D67]">P50 IPC RTT</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#1D4ED8] tabular-nums">
              {analysis.p50Us.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-[#6E6D67]">µs</span>
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3">
            <div className="text-[11px] font-medium text-[#6E6D67]">P95 IPC RTT</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#1D4ED8] tabular-nums">
              {analysis.p95Us.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-[#6E6D67]">µs</span>
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3">
            <div className="text-[11px] font-medium text-[#6E6D67]">P99 IPC RTT</div>
            <div
              data-testid="trace-p99"
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                analysis.p99Us <= 200 ? 'text-[#157347]' : 'text-[#B91C1C]'
              }`}
            >
              {analysis.p99Us.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-[#6E6D67]">µs</span>
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3">
            <div className="text-[11px] font-medium text-[#6E6D67]">Max IPC Spike</div>
            <div
              data-testid="trace-max"
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                analysis.maxUs <= 200 ? 'text-[#157347]' : 'text-[#B91C1C]'
              }`}
            >
              {analysis.maxUs.toLocaleString()}
              <span className="ml-1 text-[11px] font-normal text-[#6E6D67]">µs</span>
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3">
            <div className="text-[11px] font-medium text-[#6E6D67]">Context Switches</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#141413] tabular-nums">
              {analysis.contextSwitches}
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3">
            <div className="text-[11px] font-medium text-[#6E6D67]">Deadline Misses</div>
            <div
              data-testid="trace-misses"
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                analysis.deadlineMisses === 0 ? 'text-[#157347]' : 'text-[#B91C1C]'
              }`}
            >
              {analysis.deadlineMisses}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive SVG Thread-State Gantt Timeline */}
      <section className="rounded-[6px] border border-[#DFDDD5] bg-[#FFFFFF] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#C84B11]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#141413]">
              Thread-State Gantt Execution Timeline (0 – {analysis.totalDurationUs.toLocaleString()} µs)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] font-semibold">
            <span className="text-[#157347]">■ THRUNNING</span>
            <span className="text-[#1D4ED8]">■ THREPLY / MSG_REPLYV</span>
            <span className="text-[#B45309]">■ INT_ENTR / IRQ</span>
            <span className="text-[#B91C1C]">■ BLOCKED / INVERTED</span>
          </div>
        </div>

        {/* Hover Inspector Strip */}
        <div className="mt-2.5 flex min-h-[28px] items-center justify-between rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] px-3 py-1.5 font-mono text-xs">
          {hoveredBlock ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[#141413] tabular-nums">
              <span className="font-bold text-[#1D4ED8]">{hoveredBlock.thread}</span>
              <span>Event: {hoveredBlock.eventLabel}</span>
              <span>State: {hoveredBlock.state}</span>
              <span>
                Window: {hoveredBlock.startUs.toLocaleString()}–{hoveredBlock.endUs.toLocaleString()} µs ({hoveredBlock.durationUs.toLocaleString()} µs)
              </span>
              <span>CPU {hoveredBlock.cpu} · P{hoveredBlock.priority}</span>
              {typeof hoveredBlock.ipcLatencyUs === 'number' && (
                <span className={hoveredBlock.ipcLatencyUs > 200 ? 'font-bold text-[#B91C1C]' : 'font-bold text-[#157347]'}>
                  IPC RTT: {hoveredBlock.ipcLatencyUs.toLocaleString()} µs
                </span>
              )}
            </div>
          ) : (
            <span className="text-[#6E6D67]">
              Hover or focus any execution block below to inspect microsecond scheduling state, CPU core, and IPC round-trip time.
            </span>
          )}
        </div>

        <div className="hardware-well mt-3 overflow-x-auto rounded-[4px] border border-[#2A2C2A] bg-[#151615] p-3">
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
                  <line x1={x} y1="16" x2={x} y2="194" stroke="#262826" strokeDasharray="3 3" strokeWidth="1" />
                  <text x={x} y="210" textAnchor="middle" fill="#9A9C95" fontSize="10" fontFamily="IBM Plex Mono, monospace">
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
                  <rect x="0" y={y} width="155" height="30" rx="3" fill="#1E201E" stroke="#30322E" />
                  <text x="10" y={y + 13} fill="#E8E6DF" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                    {lane.label}
                  </text>
                  <text x="10" y={y + 25} fill="#9A9C95" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                    {lane.prio}
                  </text>

                  <rect x="165" y={y} width="735" height="30" rx="3" fill="#1A1B1A" stroke="#2A2C2A" strokeWidth="0.7" />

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
                        rx="2"
                        fill={stateFill(blk.state, blk.thread)}
                        opacity={isHovered ? 1 : 0.9}
                        stroke={isHovered ? '#F4F3EF' : 'none'}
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
        <section className="flex flex-col overflow-hidden rounded-[6px] border border-[#DFDDD5] bg-[#FFFFFF] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E3DB] bg-[#F9F8F5] px-4 py-2.5">
            <span className="font-mono text-xs font-semibold text-[#141413]">
              traceprinter Capture Input (Editable)
            </span>
            <span className="font-mono text-[11px] text-[#6E6D67] tabular-nums">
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
            className="hardware-well h-64 w-full resize-none bg-[#151615] p-3.5 font-mono text-xs leading-5 text-[#E8E6DF] focus:outline-none whitespace-pre overflow-auto"
          />
        </section>

        <section className="flex flex-col rounded-[6px] border border-[#DFDDD5] bg-[#FFFFFF] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#141413]">
              IPC Round-Trip Samples vs. 200 µs Budget
            </h3>
            <span
              className={`font-mono text-xs font-bold ${
                deterministicPass ? 'text-[#157347]' : 'text-[#B91C1C]'
              }`}
            >
              {deterministicPass ? 'PASS (< 200 µs)' : 'VIOLATION'}
            </span>
          </div>

          <div className="mt-3 flex-1 rounded-[4px] border border-[#2A2C2A] bg-[#151615] p-3">
            {analysis.ipcSamplesUs.length === 0 ? (
              <div className="flex h-48 items-center justify-center text-xs text-[#9A9C95]">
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
                        stroke="#34A86B"
                        strokeDasharray="4 3"
                        strokeWidth="1"
                      />
                      <text x="368" y={budgetY - 4} textAnchor="end" fill="#34A86B" fontSize="9" fontFamily="IBM Plex Mono, monospace">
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
                        fill={exceed ? '#F06469' : '#5B8DEF'}
                      />
                      <text
                        x={x + barW / 2}
                        y={Math.max(12, y - 4)}
                        textAnchor="middle"
                        fill={exceed ? '#F06469' : '#E8E6DF'}
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {val >= 1000 ? `${(val / 1000).toFixed(1)}ms` : `${val}µs`}
                      </text>
                      <text
                        x={x + barW / 2}
                        y="168"
                        textAnchor="middle"
                        fill="#9A9C95"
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
    </div>
  );
}
