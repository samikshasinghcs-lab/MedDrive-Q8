import { AlertTriangle, Navigation, Radio, ShieldCheck } from 'lucide-react';
import { SimMode, TraumaCenterId } from '../types/workbench';
import {
  TRAUMA_CENTERS,
  computeRemainingKm,
  formatEtaClock,
  getV2xMissionPhase,
  getV2xStageIndex,
} from '../engine/v2xMission';

interface V2xDispatchStripProps {
  active: boolean;
  centerId: TraumaCenterId;
  progressPct: number;
  remainingSeconds: number;
  rerouting: boolean;
  mode: SimMode;
  medJitterUs: number;
  onSelectCenter: (id: TraumaCenterId) => void;
}

export function V2xDispatchStrip({
  active,
  centerId,
  progressPct,
  remainingSeconds,
  rerouting,
  mode,
  medJitterUs,
  onSelectCenter,
}: V2xDispatchStripProps) {
  const center = TRAUMA_CENTERS[centerId];
  const phase = getV2xMissionPhase(active, progressPct);
  const stageIdx = getV2xStageIndex(active, progressPct);
  const remainingKm = active ? computeRemainingKm(center.distanceKm, progressPct) : center.distanceKm;
  const etaDisplay = formatEtaClock(active ? remainingSeconds : center.etaSeconds);
  const handoffDelayed = active && mode === 'unprotected';

  // SVG progress track coordinates (x: 42 -> 758, span 716)
  const trackStart = 42;
  const trackEnd = 758;
  const trackSpan = trackEnd - trackStart;
  const markerX = active ? trackStart + (Math.min(100, Math.max(0, progressPct)) / 100) * trackSpan : trackStart;
  const strokeAccent = !active ? '#334155' : handoffDelayed ? '#F43F5E' : '#06B6D4';

  const stageNodes = [
    {
      idx: 1,
      x: trackStart,
      anchor: 'start' as const,
      label: `1. V2X Crash Alert (${center.distanceKm.toFixed(1)} km)`,
    },
    {
      idx: 2,
      x: trackStart + trackSpan * 0.5,
      anchor: 'middle' as const,
      label: '2. Autonomous Transit + Robotic Stabilization',
    },
    {
      idx: 3,
      x: trackEnd,
      anchor: 'end' as const,
      label: '3. Level-1 Trauma ER Handoff',
    },
  ];

  return (
    <section
      aria-label="V2X Crash Dispatch and Nearest Trauma-Center Handoff"
      data-testid="v2x-dispatch-strip"
      className={`rounded-lg border bg-[#111827] px-4 py-3.5 transition-colors ${
        handoffDelayed
          ? 'border-rose-500/50'
          : active
            ? 'border-cyan-500/45'
            : 'border-[#1F2937]'
      }`}
    >
      {/* Top Row: Mission Status + Nearest Trauma Center Selector + Live ETA / Distance */}
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <Radio
              className={`h-3.5 w-3.5 shrink-0 ${
                handoffDelayed ? 'text-rose-400' : active ? 'text-cyan-400' : 'text-slate-500'
              }`}
              aria-hidden="true"
            />
            <span>V2X Crash Dispatch &amp; ER Handoff</span>
          </div>

          <span aria-hidden="true" className="text-slate-600">·</span>

          <span
            data-testid="v2x-phase-label"
            className={`font-mono text-xs font-semibold ${
              handoffDelayed
                ? 'text-rose-400'
                : active
                  ? stageIdx === 3
                    ? 'text-emerald-400'
                    : 'text-cyan-400'
                  : 'text-slate-400'
            }`}
          >
            {phase}
          </span>

          {rerouting && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono text-xs text-amber-400">
                ADAS vCPU 2-3 Rerouting…
              </span>
            </>
          )}
        </div>

        {/* Nearest Trauma Center Selector */}
        <div
          role="group"
          aria-label="Nearest Trauma Center Selector"
          className="inline-flex flex-col gap-1 rounded-md border border-[#1F2937] bg-[#090D16] p-1 sm:flex-row"
        >
          {(['st_jude', 'metro_general'] as TraumaCenterId[]).map((id) => {
            const option = TRAUMA_CENTERS[id];
            const selected = centerId === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectCenter(id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'border border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                    : 'border border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Navigation className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{option.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Middle Row: Compact SVG 3-Stage Mission Progress Bar + Countdown ETA */}
      <div className="mt-3 grid grid-cols-1 items-center gap-3 rounded border border-[#1F2937] bg-[#090D16] px-3 py-2.5 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <svg
            viewBox="0 0 800 54"
            className="h-12 w-full"
            role="img"
            aria-label={`3-Stage V2X Mission Progress: ${phase}, ${Math.round(progressPct)}% complete`}
          >
            {/* Base track */}
            <line
              x1={trackStart}
              y1="18"
              x2={trackEnd}
              y2="18"
              stroke="#1F2937"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Active progress track */}
            <line
              x1={trackStart}
              y1="18"
              x2={markerX}
              y2="18"
              stroke={strokeAccent}
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Stage milestones */}
            {stageNodes.map((node) => {
              const reached = active && stageIdx >= node.idx;
              const nodeColor = !reached
                ? '#1F2937'
                : handoffDelayed
                  ? '#F43F5E'
                  : node.idx === 3 && stageIdx === 3
                    ? '#10B981'
                    : '#06B6D4';
              return (
                <g key={node.idx}>
                  <circle
                    cx={node.x}
                    cy="18"
                    r="6"
                    fill="#090D16"
                    stroke={nodeColor}
                    strokeWidth="2.5"
                  />
                  {reached && <circle cx={node.x} cy="18" r="2.5" fill={nodeColor} />}
                  <text
                    x={node.x}
                    y="43"
                    textAnchor={node.anchor}
                    fill={reached ? '#E2E8F0' : '#64748B'}
                    fontSize="10.5"
                    fontFamily="monospace"
                    fontWeight={reached ? '600' : '400'}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}

            {/* Live autonomous ambulance cursor */}
            {active && (
              <polygon
                points={`${markerX},5 ${markerX - 5},12 ${markerX + 5},12`}
                fill={handoffDelayed ? '#F59E0B' : '#10B981'}
              />
            )}
          </svg>
        </div>

        {/* Countdown ETA & Distance Counter */}
        <div className="flex items-center justify-between gap-4 border-t border-[#1F2937] pt-2 lg:col-span-3 lg:justify-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
          <div>
            <div className="text-[10px] text-slate-400">ETA Countdown</div>
            <div
              data-testid="v2x-eta-clock"
              className={`font-mono text-base font-semibold tabular-nums ${
                handoffDelayed ? 'text-rose-400' : active ? 'text-cyan-300' : 'text-slate-300'
              }`}
            >
              {etaDisplay}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Distance Left</div>
            <div
              data-testid="v2x-distance-km"
              className="font-mono text-base font-semibold text-slate-100 tabular-nums"
            >
              {remainingKm.toFixed(1)}
              <span className="ml-0.5 text-[11px] font-normal text-slate-400">km</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: V2X Telemetry Stream Status & Hypervisor Isolation Proof */}
      <div className="mt-2.5 flex flex-col justify-between gap-1.5 text-xs sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-300">
          <span className="font-medium text-slate-200">
            Streaming ECG + SpO2 + Infusion Rate to ER Triage
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono text-cyan-400">128 kbps V2X Link</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono text-slate-400">{center.name}</span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] shrink-0">
          {handoffDelayed ? (
            <span
              data-testid="v2x-isolation-status"
              className="inline-flex items-center gap-1.5 font-semibold text-rose-400"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>V2X_ER_HANDOFF_DELAYED · Contention {medJitterUs.toLocaleString()} µs</span>
            </span>
          ) : active ? (
            <span
              data-testid="v2x-isolation-status"
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-400"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QVM_V2X_ER_STREAM_ISOLATED (vCPU 2-3 · RT &lt; 180 µs)</span>
            </span>
          ) : (
            <span data-testid="v2x-isolation-status" className="text-slate-400">
              V2X Link Armed · Ready for CAM/BSM Dispatch
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
