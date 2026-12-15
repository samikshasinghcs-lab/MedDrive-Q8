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

  const trackStart = 42;
  const trackEnd = 758;
  const trackSpan = trackEnd - trackStart;
  const markerX = active ? trackStart + (Math.min(100, Math.max(0, progressPct)) / 100) * trackSpan : trackStart;
  const strokeAccent = !active ? '#C8C5BA' : handoffDelayed ? '#B91C1C' : '#1D4ED8';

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
      className={`rounded-[6px] border bg-[#FFFFFF] px-4 py-3.5 transition-colors ${
        handoffDelayed
          ? 'border-[#B91C1C]'
          : active
            ? 'border-[#1D4ED8]/60'
            : 'border-[#DFDDD5]'
      }`}
    >
      {/* Top Row: Mission Status + Nearest Trauma Center Selector */}
      <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
            <Radio
              className={`h-3.5 w-3.5 shrink-0 ${
                handoffDelayed ? 'text-[#B91C1C]' : active ? 'text-[#C84B11]' : 'text-[#6E6D67]'
              }`}
              aria-hidden="true"
            />
            <span>V2X Crash Dispatch &amp; ER Handoff</span>
          </div>

          <span aria-hidden="true" className="text-[#C8C5BA]">·</span>

          <span
            data-testid="v2x-phase-label"
            className={`font-mono text-xs font-semibold ${
              handoffDelayed
                ? 'text-[#B91C1C]'
                : active
                  ? stageIdx === 3
                    ? 'text-[#157347]'
                    : 'text-[#1D4ED8]'
                  : 'text-[#6E6D67]'
            }`}
          >
            {phase}
          </span>

          {rerouting && (
            <>
              <span aria-hidden="true" className="text-[#C8C5BA]">·</span>
              <span className="font-mono text-xs font-medium text-[#B45309]">
                ADAS vCPU 2-3 Rerouting…
              </span>
            </>
          )}
        </div>

        {/* Nearest Trauma Center Selector */}
        <div
          role="group"
          aria-label="Nearest Trauma Center Selector"
          className="inline-flex flex-col gap-1 rounded-[5px] border border-[#DCDAD1] bg-[#F4F3EF] p-1 sm:flex-row"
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
                className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-[#141413] text-[#F4F3EF]'
                    : 'text-[#4A4A46] hover:bg-[#E7E4DC] hover:text-[#141413]'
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
      <div className="mt-3 grid grid-cols-1 items-center gap-3 rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] px-3 py-2.5 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <svg
            viewBox="0 0 800 54"
            className="h-12 w-full"
            role="img"
            aria-label={`3-Stage V2X Mission Progress: ${phase}, ${Math.round(progressPct)}% complete`}
          >
            <line
              x1={trackStart}
              y1="18"
              x2={trackEnd}
              y2="18"
              stroke="#DCDAD1"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <line
              x1={trackStart}
              y1="18"
              x2={markerX}
              y2="18"
              stroke={strokeAccent}
              strokeWidth="4"
              strokeLinecap="round"
            />

            {stageNodes.map((node) => {
              const reached = active && stageIdx >= node.idx;
              const nodeColor = !reached
                ? '#C8C5BA'
                : handoffDelayed
                  ? '#B91C1C'
                  : node.idx === 3 && stageIdx === 3
                    ? '#157347'
                    : '#1D4ED8';
              return (
                <g key={node.idx}>
                  <circle
                    cx={node.x}
                    cy="18"
                    r="6"
                    fill="#FFFFFF"
                    stroke={nodeColor}
                    strokeWidth="2.5"
                  />
                  {reached && <circle cx={node.x} cy="18" r="2.5" fill={nodeColor} />}
                  <text
                    x={node.x}
                    y="43"
                    textAnchor={node.anchor}
                    fill={reached ? '#141413' : '#6E6D67'}
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={reached ? '600' : '400'}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}

            {active && (
              <polygon
                points={`${markerX},5 ${markerX - 5},12 ${markerX + 5},12`}
                fill={handoffDelayed ? '#B91C1C' : '#C84B11'}
              />
            )}
          </svg>
        </div>

        {/* Countdown ETA & Distance Counter */}
        <div className="flex items-center justify-between gap-4 border-t border-[#DFDDD5] pt-2 lg:col-span-3 lg:justify-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
          <div>
            <div className="text-[10px] font-medium text-[#6E6D67]">ETA Countdown</div>
            <div
              data-testid="v2x-eta-clock"
              className={`font-mono text-base font-bold tabular-nums ${
                handoffDelayed ? 'text-[#B91C1C]' : active ? 'text-[#1D4ED8]' : 'text-[#141413]'
              }`}
            >
              {etaDisplay}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-[#6E6D67]">Distance Left</div>
            <div
              data-testid="v2x-distance-km"
              className="font-mono text-base font-bold text-[#141413] tabular-nums"
            >
              {remainingKm.toFixed(1)}
              <span className="ml-0.5 text-[11px] font-normal text-[#6E6D67]">km</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: V2X Telemetry Stream Status & Hypervisor Isolation Proof */}
      <div className="mt-2.5 flex flex-col justify-between gap-1.5 text-xs sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#4A4A46]">
          <span className="font-medium text-[#141413]">
            Streaming ECG + SpO2 + Infusion Rate to ER Triage
          </span>
          <span aria-hidden="true" className="text-[#C8C5BA]">·</span>
          <span className="font-mono font-medium text-[#1D4ED8]">128 kbps V2X Link</span>
          <span aria-hidden="true" className="text-[#C8C5BA]">·</span>
          <span className="font-mono text-[#6E6D67]">{center.name}</span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] shrink-0">
          {handoffDelayed ? (
            <span
              data-testid="v2x-isolation-status"
              className="inline-flex items-center gap-1.5 font-semibold text-[#B91C1C]"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>V2X_ER_HANDOFF_DELAYED · Contention {medJitterUs.toLocaleString()} µs</span>
            </span>
          ) : active ? (
            <span
              data-testid="v2x-isolation-status"
              className="inline-flex items-center gap-1.5 font-semibold text-[#157347]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QVM_V2X_ER_STREAM_ISOLATED (vCPU 2-3 · RT &lt; 180 µs)</span>
            </span>
          ) : (
            <span data-testid="v2x-isolation-status" className="text-[#6E6D67]">
              V2X Link Armed · Ready for CAM/BSM Dispatch
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
