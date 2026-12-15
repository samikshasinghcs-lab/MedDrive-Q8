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
  const markerX = active
    ? trackStart + (Math.min(100, Math.max(0, progressPct)) / 100) * trackSpan
    : trackStart;
  const strokeAccent = !active ? '#3B3E44' : handoffDelayed ? '#C45C5C' : '#C6A972';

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
      className={`rounded-[5px] border bg-[#17181B] px-4 py-3 transition-colors ${
        handoffDelayed
          ? 'border-[#C45C5C]/70'
          : active
            ? 'border-[#C6A972]/60'
            : 'border-[#282A2E]'
      }`}
    >
      {/* Top Row: Mission Status + Nearest Trauma Center Selector */}
      <div className="flex flex-col justify-between gap-2.5 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2EFE9]">
            <Radio
              className={`h-3.5 w-3.5 shrink-0 ${
                handoffDelayed ? 'text-[#E58A8A]' : active ? 'text-[#C6A972]' : 'text-[#7E838B]'
              }`}
              aria-hidden="true"
            />
            <span>V2X Crash Dispatch &amp; ER Handoff</span>
          </div>

          <span aria-hidden="true" className="text-[#4F545C]">·</span>

          <span
            data-testid="v2x-phase-label"
            className={`font-mono text-xs font-semibold ${
              handoffDelayed
                ? 'text-[#E58A8A]'
                : active
                  ? stageIdx === 3
                    ? 'text-[#86C4A1]'
                    : 'text-[#C6A972]'
                  : 'text-[#9DA3AC]'
            }`}
          >
            {phase}
          </span>

          {rerouting && (
            <>
              <span aria-hidden="true" className="text-[#4F545C]">·</span>
              <span className="font-mono text-xs font-medium text-[#DEC08A]">
                ADAS vCPU 2-3 Rerouting…
              </span>
            </>
          )}
        </div>

        {/* Nearest Trauma Center Selector */}
        <div
          role="group"
          aria-label="Nearest Trauma Center Selector"
          className="inline-flex flex-col gap-1 rounded-[4px] border border-[#2B2D32] bg-[#111214] p-0.5 sm:flex-row"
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
                className={`inline-flex items-center justify-center gap-1.5 rounded-[3px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-[#D8DCE2] text-[#0E0F10] font-semibold'
                    : 'text-[#9DA3AC] hover:bg-[#1E2024] hover:text-[#F2EFE9]'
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
      <div className="mt-2.5 grid grid-cols-1 items-center gap-3 rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-2 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <svg
            viewBox="0 0 800 50"
            className="h-11 w-full"
            role="img"
            aria-label={`3-Stage V2X Mission Progress: ${phase}, ${Math.round(progressPct)}% complete`}
          >
            <line
              x1={trackStart}
              y1="16"
              x2={trackEnd}
              y2="16"
              stroke="#2C2F35"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1={trackStart}
              y1="16"
              x2={markerX}
              y2="16"
              stroke={strokeAccent}
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {stageNodes.map((node) => {
              const reached = active && stageIdx >= node.idx;
              const nodeColor = !reached
                ? '#4B4F57'
                : handoffDelayed
                  ? '#E58A8A'
                  : node.idx === 3 && stageIdx === 3
                    ? '#86C4A1'
                    : '#C6A972';
              return (
                <g key={node.idx}>
                  <circle
                    cx={node.x}
                    cy="16"
                    r="5.5"
                    fill="#111214"
                    stroke={nodeColor}
                    strokeWidth="2"
                  />
                  {reached && <circle cx={node.x} cy="16" r="2.2" fill={nodeColor} />}
                  <text
                    x={node.x}
                    y="40"
                    textAnchor={node.anchor}
                    fill={reached ? '#F2EFE9' : '#7E838B'}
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
                points={`${markerX},4 ${markerX - 4.5},10.5 ${markerX + 4.5},10.5`}
                fill={handoffDelayed ? '#E58A8A' : '#D8DCE2'}
              />
            )}
          </svg>
        </div>

        {/* Countdown ETA & Distance Counter */}
        <div className="flex items-center justify-between gap-4 border-t border-[#24262A] pt-2 lg:col-span-3 lg:justify-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
          <div>
            <div className="text-[10px] font-medium text-[#7E838B]">ETA Countdown</div>
            <div
              data-testid="v2x-eta-clock"
              className={`font-mono text-base font-bold tabular-nums ${
                handoffDelayed ? 'text-[#E58A8A]' : active ? 'text-[#C6A972]' : 'text-[#F2EFE9]'
              }`}
            >
              {etaDisplay}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-medium text-[#7E838B]">Distance Left</div>
            <div
              data-testid="v2x-distance-km"
              className="font-mono text-base font-bold text-[#F2EFE9] tabular-nums"
            >
              {remainingKm.toFixed(1)}
              <span className="ml-0.5 text-[11px] font-normal text-[#7E838B]">km</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: V2X Telemetry Stream Status & Hypervisor Isolation Proof */}
      <div className="mt-2 flex flex-col justify-between gap-1.5 text-xs sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#9DA3AC]">
          <span className="font-medium text-[#F2EFE9]">
            Streaming ECG + SpO2 + Infusion Rate to ER Triage
          </span>
          <span aria-hidden="true" className="text-[#4F545C]">·</span>
          <span className="font-mono font-medium text-[#D4D8DE]">128 kbps V2X Link</span>
          <span aria-hidden="true" className="text-[#4F545C]">·</span>
          <span className="font-mono text-[#7E838B]">{center.name}</span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[11px] shrink-0">
          {handoffDelayed ? (
            <span
              data-testid="v2x-isolation-status"
              className="inline-flex items-center gap-1.5 font-semibold text-[#E58A8A]"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>V2X_ER_HANDOFF_DELAYED · Contention {medJitterUs.toLocaleString()} µs</span>
            </span>
          ) : active ? (
            <span
              data-testid="v2x-isolation-status"
              className="inline-flex items-center gap-1.5 font-semibold text-[#86C4A1]"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QVM_V2X_ER_STREAM_ISOLATED (vCPU 2-3 · RT &lt; 180 µs)</span>
            </span>
          ) : (
            <span data-testid="v2x-isolation-status" className="text-[#7E838B]">
              V2X Link Armed · Ready for CAM/BSM Dispatch
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
