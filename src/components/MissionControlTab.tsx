import {
  Activity,
  AlertTriangle,
  Cpu,
  Flame,
  HeartPulse,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { useWorkbench } from '../state/WorkbenchContext';
import { TelemetryPoint } from '../types/workbench';
import { MissionHeroBanner } from './MissionHeroBanner';
import { SystemArchitectureDiagram } from './SystemArchitectureDiagram';
import {
  AutomotiveV2xIllustration,
  MedicalHeartIllustration,
  RoboticArmIllustration,
} from './TelemetryCardIllustrations';
import { V2xDispatchStrip } from './V2xDispatchStrip';

function buildPolyline(
  points: TelemetryPoint[],
  accessor: (p: TelemetryPoint) => number,
  minVal: number,
  maxVal: number,
  width: number,
  height: number
): string {
  if (points.length === 0) return '';
  const span = maxVal - minVal || 1;
  return points
    .map((pt, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * width;
      const clamped = Math.max(minVal, Math.min(maxVal, accessor(pt)));
      const y = height - ((clamped - minVal) / span) * (height - 14) - 7;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function MissionControlTab() {
  const {
    mode,
    faults,
    history,
    latestTelemetry: latest,
    events,
    v2xActive,
    centerId,
    missionProgressPct,
    remainingSeconds,
    reroutingTicks,
    settings,
    handleModeSwitch,
    toggleFault,
    injectAllFaults,
    resetFaults,
    handleTriggerV2xDispatch,
    handleSelectTraumaCenter,
  } = useWorkbench();

  const medViolation = latest.medJitterUs > settings.deadlineBudgetUs;
  const roboViolation = latest.roboLatencyUs > settings.deadlineBudgetUs;
  const anySafetyViolation = medViolation || roboViolation;
  const activeFaultCount = Object.values(faults).filter(Boolean).length;
  const infusionRate = faults.arrhythmia ? (mode === 'qnx_rt' ? 0.0 : 12.5) : 12.5;
  const ecgBpm = faults.arrhythmia ? 168 : 72;

  const ecgPath = buildPolyline(history, (p) => p.ecg, -0.7, 1.5, 420, 100);
  const rollPath = buildPolyline(history, (p) => p.rollErr, -5.5, 5.5, 420, 100);
  const pitchPath = buildPolyline(history, (p) => p.pitchErr, -5.5, 5.5, 420, 100);
  const yawPath = buildPolyline(history, (p) => p.yawErr, -5.5, 5.5, 420, 100);
  const canPath = buildPolyline(history, (p) => p.canMsgRate, 0, 11500, 420, 100);
  const adasPath = buildPolyline(history, (p) => p.adasCpuPct, 0, 105, 420, 100);

  return (
    <div className="space-y-3">
      {/* Hero & Mission Control 4-Subsystem Vector Illustration Banner */}
      <MissionHeroBanner
        mode={mode}
        v2xActive={v2xActive}
        faults={faults}
        medJitterUs={latest.medJitterUs}
        roboLatencyUs={latest.roboLatencyUs}
        adasCpuPct={latest.adasCpuPct}
        rollErr={latest.rollErr}
        deadlineBudgetUs={settings.deadlineBudgetUs}
      />

      {/* Custom Inline SVG System Architecture & V2X Trauma-Ambulance Diagram */}
      <SystemArchitectureDiagram
        mode={mode}
        v2xActive={v2xActive}
        centerId={centerId}
        medJitterUs={latest.medJitterUs}
        roboLatencyUs={latest.roboLatencyUs}
        adasCpuPct={latest.adasCpuPct}
        canMsgRate={latest.canMsgRate}
        faults={faults}
        deadlineBudgetUs={settings.deadlineBudgetUs}
      />

      {/* Compact SVG V2X Crash Dispatch & Nearest Trauma-Center Handoff Strip */}
      <V2xDispatchStrip
        active={v2xActive}
        centerId={centerId}
        progressPct={missionProgressPct}
        remainingSeconds={remainingSeconds}
        rerouting={reroutingTicks > 0}
        mode={mode}
        medJitterUs={latest.medJitterUs}
        onSelectCenter={handleSelectTraumaCenter}
      />

      {/* Compact Fault-Injection Governance Panel */}
      <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-semibold text-[#F2EFE9]">Fault-Injection Controls</span>
            <span aria-hidden="true" className="text-[#4F545C]">·</span>
            <span className="font-mono text-[#9DA3AC] tabular-nums">
              Active Faults: {activeFaultCount}/4 · Envelope:{' '}
              <strong className={anySafetyViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'}>
                {anySafetyViolation
                  ? 'VIOLATION DETECTED'
                  : `DETERMINISTIC PASS (< ${settings.deadlineBudgetUs} µs)`}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              <span>
                {v2xActive
                  ? 'V2X Crash Dispatch Active (Stand Down)'
                  : 'Trigger V2X Crash Dispatch → Nearest Trauma ER'}
              </span>
            </button>

            <button
              type="button"
              onClick={injectAllFaults}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C45C5C]/50 bg-[#C45C5C]/12 px-2.5 py-1.5 text-xs font-semibold text-[#E58A8A] transition-colors hover:bg-[#C45C5C]/25 whitespace-nowrap"
            >
              <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Stress Test: Inject ALL Faults</span>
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
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => toggleFault('canFlood')}
            aria-pressed={faults.canFlood}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              faults.canFlood
                ? 'border-[#C89B54] bg-[#C89B54]/15 font-semibold text-[#DEC08A]'
                : 'border-[#2B2D32] bg-[#111214] text-[#B8BDC4] hover:border-[#45484F] hover:text-[#F2EFE9]'
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Inject CAN-Bus Flood (10k msg/s)</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFault('roadShock')}
            aria-pressed={faults.roadShock}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              faults.roadShock
                ? 'border-[#C89B54] bg-[#C89B54]/15 font-semibold text-[#DEC08A]'
                : 'border-[#2B2D32] bg-[#111214] text-[#B8BDC4] hover:border-[#45484F] hover:text-[#F2EFE9]'
            }`}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Inject 4.2G Road Shock (Robotic Load)</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFault('arrhythmia')}
            aria-pressed={faults.arrhythmia}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              faults.arrhythmia
                ? 'border-[#C45C5C] bg-[#C45C5C]/15 font-semibold text-[#E58A8A]'
                : 'border-[#2B2D32] bg-[#111214] text-[#B8BDC4] hover:border-[#45484F] hover:text-[#F2EFE9]'
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Inject Patient Arrhythmia Alert</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFault('adasSpike')}
            aria-pressed={faults.adasSpike}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              faults.adasSpike
                ? 'border-[#C45C5C] bg-[#C45C5C]/15 font-semibold text-[#E58A8A]'
                : 'border-[#2B2D32] bg-[#111214] text-[#B8BDC4] hover:border-[#45484F] hover:text-[#F2EFE9]'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Inject ADAS AI Perception Spike (98% CPU)</span>
          </button>
        </div>
      </section>

      {/* Safety Violation Banner */}
      {anySafetyViolation && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-2.5 rounded-[5px] border border-[#C45C5C]/70 bg-[#C45C5C]/10 px-4 py-2.5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E58A8A]" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-[#F2EFE9]">
              <strong className="font-semibold text-[#E58A8A]">Real-Time Safety Violation:</strong>{' '}
              Unprotected POSIX scheduling starved Priority 63 Medical ({latest.medJitterUs.toLocaleString()} µs) and Priority 55 Robotics ({latest.roboLatencyUs.toLocaleString()} µs).
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleModeSwitch('qnx_rt')}
            className="rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] whitespace-nowrap shrink-0"
          >
            Engage QNX 8.0 Hard-RT Mode
          </button>
        </div>
      )}

      {/* 3-Channel Live Oscilloscope Telemetry Grid */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        {/* Channel 1: Medical */}
        <article className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-[#F2EFE9]">Medical Channel</h2>
              <p className="mt-0.5 text-[11px] text-[#7E838B]">
                P63 · ECG/SpO2 &amp; Infusion · &lt; {settings.deadlineBudgetUs} µs
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold whitespace-nowrap ${
                medViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
              }`}
            >
              {medViolation ? (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>LOCKOUT RISK</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>SAFE PASS</span>
                </>
              )}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-[#24262A] py-2">
            <div>
              <div className="text-[10px] text-[#7E838B]">Deadline Jitter</div>
              <div
                data-testid="med-jitter-value"
                className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                  medViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
                }`}
              >
                {latest.medJitterUs.toLocaleString()}
                <span className="ml-0.5 text-[10px] font-normal text-[#7E838B]">µs</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7E838B]">Infusion Rate</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#F2EFE9] tabular-nums">
                {infusionRate.toFixed(1)}
                <span className="ml-0.5 text-[10px] font-normal text-[#7E838B]">mL/hr</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7E838B]">Heart Rate</div>
              <div
                className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                  faults.arrhythmia ? 'text-[#DEC08A]' : 'text-[#D4D8DE]'
                }`}
              >
                {ecgBpm}
                <span className="ml-0.5 text-[10px] font-normal text-[#7E838B]">BPM</span>
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <MedicalHeartIllustration
              arrhythmia={faults.arrhythmia}
              violation={medViolation}
              bpm={ecgBpm}
            />
            <div className="min-w-0 flex-1 rounded-[4px] border border-[#24262A] bg-[#101113] p-2">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#7E838B]">
                <span>LEAD II ECG (mV)</span>
                <span>{faults.arrhythmia ? 'ARRHYTHMIA INTERLOCK' : 'SINUS RHYTHM'}</span>
              </div>
              <svg
                viewBox="0 0 420 100"
                className="h-20 w-full"
                role="img"
                aria-label="Live Patient Lead II ECG Waveform"
              >
                {[20, 50, 80].map((y) => (
                  <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#222428" strokeWidth="1" />
                ))}
                {[84, 168, 252, 336].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="100" stroke="#222428" strokeDasharray="2 3" strokeWidth="1" />
                ))}
                <polyline
                  fill="none"
                  stroke={medViolation ? '#E58A8A' : '#34D399'}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  points={ecgPath}
                />
              </svg>
            </div>
          </div>
        </article>

        {/* Channel 2: Robotics */}
        <article className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-[#F2EFE9]">Robotics Channel</h2>
              <p className="mt-0.5 text-[11px] text-[#7E838B]">
                P55 · 1 kHz Trauma Arm · CLOCK_MONOTONIC
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold whitespace-nowrap ${
                roboViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
              }`}
            >
              {roboViolation ? (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>GIMBAL DRIFT</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>STABILIZED</span>
                </>
              )}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-[#24262A] py-2">
            <div>
              <div className="text-[10px] text-[#7E838B]">1 kHz Loop</div>
              <div
                data-testid="robo-latency-value"
                className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                  roboViolation ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
                }`}
              >
                {latest.roboLatencyUs.toLocaleString()}
                <span className="ml-0.5 text-[10px] font-normal text-[#7E838B]">µs</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7E838B]">Roll Error</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#D4D8DE] tabular-nums">
                {latest.rollErr >= 0 ? '+' : ''}
                {latest.rollErr.toFixed(2)}°
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7E838B]">Pitch / Yaw</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-[#F2EFE9] tabular-nums leading-6">
                {latest.pitchErr.toFixed(1)}° / {latest.yawErr.toFixed(1)}°
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <RoboticArmIllustration
              roadShock={faults.roadShock}
              violation={roboViolation}
              rollErr={latest.rollErr}
              pitchErr={latest.pitchErr}
            />
            <div className="min-w-0 flex-1 rounded-[4px] border border-[#24262A] bg-[#101113] p-2">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#7E838B]">
                <span>3-AXIS ERROR (±5.0°)</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[#22D3EE]">Roll</span>
                  <span className="text-[#C6A972]">Pitch</span>
                  <span className="text-[#34D399]">Yaw</span>
                </span>
              </div>
              <svg
                viewBox="0 0 420 100"
                className="h-20 w-full"
                role="img"
                aria-label="Live 3-Axis Robotic Stabilization Error Waveform"
              >
                <line x1="0" y1="50" x2="420" y2="50" stroke="#2D3036" strokeWidth="1" />
                {[20, 80].map((y) => (
                  <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#222428" strokeDasharray="3 3" strokeWidth="1" />
                ))}
                <polyline fill="none" stroke="#34D399" strokeWidth="1.4" opacity="0.85" points={yawPath} />
                <polyline fill="none" stroke="#C6A972" strokeWidth="1.6" opacity="0.95" points={pitchPath} />
                <polyline
                  fill="none"
                  stroke={roboViolation ? '#E58A8A' : '#22D3EE'}
                  strokeWidth="1.8"
                  points={rollPath}
                />
              </svg>
            </div>
          </div>
        </article>

        {/* Channel 3: Automotive & Hypervisor */}
        <article className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-[#F2EFE9]">Automotive &amp; Hypervisor</h2>
              <p className="mt-0.5 text-[11px] text-[#7E838B]">
                P25 CAN Gateway · Isolated ADAS Linux Guest
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold whitespace-nowrap ${
                mode === 'qnx_rt' ? 'text-[#C6A972]' : 'text-[#E58A8A]'
              }`}
            >
              {mode === 'qnx_rt' ? 'QVM ISOLATED' : 'SHARED UNPINNED'}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 border-y border-[#24262A] py-2">
            <div>
              <div className="text-[10px] text-[#7E838B]">CAN Throughput</div>
              <div className="mt-0.5 font-mono text-base font-bold text-[#D4D8DE] tabular-nums">
                {latest.canMsgRate.toLocaleString()}
                <span className="ml-0.5 text-[10px] font-normal text-[#7E838B]">msg/s</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7E838B]">ADAS vCPU</div>
              <div
                className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                  latest.adasCpuPct > 85 ? 'text-[#DEC08A]' : 'text-[#F2EFE9]'
                }`}
              >
                {latest.adasCpuPct}
                <span className="ml-0.5 text-[10px] font-normal text-[#7E838B]">%</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#7E838B]">vCPU Pinning</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-[#F2EFE9] leading-6">
                {mode === 'qnx_rt' ? 'r0-1 | r2-3' : 'CONTENDED'}
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <AutomotiveV2xIllustration
              v2xActive={v2xActive}
              canFlood={faults.canFlood}
              isolated={mode === 'qnx_rt'}
            />
            <div className="min-w-0 flex-1 rounded-[4px] border border-[#24262A] bg-[#101113] p-2">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#7E838B]">
                <span>CAN RATE &amp; ADAS CPU</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[#D4D8DE]">CAN</span>
                  <span className="text-[#F59E0B]">ADAS %</span>
                </span>
              </div>
              <svg
                viewBox="0 0 420 100"
                className="h-20 w-full"
                role="img"
                aria-label="Live Automotive CAN-bus Throughput and ADAS Guest vCPU Load"
              >
                {[20, 50, 80].map((y) => (
                  <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#222428" strokeWidth="1" />
                ))}
                <polyline fill="none" stroke="#D4D8DE" strokeWidth="1.6" points={canPath} />
                <polyline fill="none" stroke="#F59E0B" strokeWidth="1.8" points={adasPath} />
              </svg>
            </div>
          </div>
        </article>
      </div>

      {/* Bottom Split: 4-Core SoC Partitioning + Real-Time Kernel Event Console */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-[#F2EFE9]">4-Core SoC Partitioning Map</h2>
            <span className="font-mono text-[11px] text-[#7E838B]">
              {settings.targetArch === 'aarch64le_rpi5' ? 'RPi5 Cortex-A76' : 'QEMU x86_64'}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {[
              {
                core: 'vCPU 0',
                owner: mode === 'qnx_rt' ? 'QNX 8.0 Safety RTOS' : 'Shared POSIX Pool',
                task: 'Medical P63 · IMU P58',
                load: mode === 'qnx_rt' ? (faults.arrhythmia ? 38 : 18) : latest.adasCpuPct,
                isolated: mode === 'qnx_rt',
              },
              {
                core: 'vCPU 1',
                owner: mode === 'qnx_rt' ? 'QNX 8.0 Safety RTOS' : 'Shared POSIX Pool',
                task: 'Robotics 1 kHz P55 · CAN',
                load:
                  mode === 'qnx_rt'
                    ? faults.roadShock
                      ? 46
                      : 24
                    : Math.min(99, latest.adasCpuPct + (faults.canFlood ? 8 : 0)),
                isolated: mode === 'qnx_rt',
              },
              {
                core: 'vCPU 2',
                owner: mode === 'qnx_rt' ? 'ADAS Guest VM (Pinned)' : 'Shared POSIX Pool',
                task: 'Perception CNN / Fusion',
                load: latest.adasCpuPct,
                isolated: false,
              },
              {
                core: 'vCPU 3',
                owner: mode === 'qnx_rt' ? 'ADAS Guest VM (Pinned)' : 'Shared POSIX Pool',
                task: 'Path Planning / VirtIO',
                load: Math.max(12, latest.adasCpuPct - 6),
                isolated: false,
              },
            ].map((c) => {
              const hot = c.load > 80;
              return (
                <div
                  key={c.core}
                  className="rounded-[4px] border border-[#24262A] bg-[#111214] p-2.5"
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-[#F2EFE9]">{c.core}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        c.isolated
                          ? 'text-[#86C4A1]'
                          : hot
                            ? mode === 'qnx_rt'
                              ? 'text-[#DEC08A]'
                              : 'text-[#E58A8A]'
                            : 'text-[#D4D8DE]'
                      }`}
                    >
                      {c.load}%
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#D4D8DE]">{c.owner}</div>
                  <div className="text-[10px] text-[#7E838B]">{c.task}</div>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-[2px] bg-[#24262A]">
                    <div
                      className={`h-full ${
                        c.isolated
                          ? 'bg-[#6FAF8B]'
                          : hot
                            ? mode === 'qnx_rt'
                              ? 'bg-[#C6A972]'
                              : 'bg-[#C45C5C]'
                            : 'bg-[#B8BDC4]'
                      }`}
                      style={{ width: `${Math.min(100, c.load)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Real-Time Kernel Event Console */}
        <section className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
              <h2 className="text-xs font-bold text-[#F2EFE9]">
                Deterministic Kernel Event Console (Simulation)
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#7E838B]">
              {mode === 'qnx_rt' ? 'Model: procnto-smp-instr · QVM' : 'Model: POSIX CFS (Unisolated)'}
            </span>
          </div>

          <div
            data-testid="kernel-event-console"
            className="mt-2.5 h-44 overflow-y-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5 font-mono text-[11px]"
          >
            <div className="space-y-1.5">
              {events.map((ev) => {
                const colorClass =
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
                    className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-[#1E2024] pb-1 last:border-b-0"
                  >
                    <span className="text-[#6B7078] tabular-nums">
                      [{(ev.timestampMs / 1000).toFixed(3)}s]
                    </span>
                    <span className="text-[#9DA3AC]">{ev.subsystem}</span>
                    <span className={`font-semibold ${colorClass}`}>{ev.code}</span>
                    <span className="text-[#E4E1DA]">{ev.detail}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
