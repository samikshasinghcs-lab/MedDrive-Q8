import { useEffect, useRef, useState } from 'react';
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
import {
  ActiveFaults,
  KernelEvent,
  SimMode,
  TelemetryPoint,
  TraumaCenterId,
  V2xSimContext,
} from '../types/workbench';
import { generateKernelEvent, stepTelemetry } from '../engine/simEngine';
import { TRAUMA_CENTERS, getV2xMissionPhase } from '../engine/v2xMission';
import { V2xDispatchStrip } from './V2xDispatchStrip';

const BUFFER_LEN = 90;

function createInitialHistory(mode: SimMode, faults: ActiveFaults): TelemetryPoint[] {
  const arr: TelemetryPoint[] = [];
  for (let i = 0; i < BUFFER_LEN; i++) {
    arr.push(stepTelemetry(i, mode, faults));
  }
  return arr;
}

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
      const y = height - ((clamped - minVal) / span) * (height - 16) - 8;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function MissionControlTab() {
  const [mode, setMode] = useState<SimMode>('qnx_rt');
  const [faults, setFaults] = useState<ActiveFaults>({
    canFlood: false,
    roadShock: false,
    arrhythmia: false,
    adasSpike: false,
  });

  const [history, setHistory] = useState<TelemetryPoint[]>(() =>
    createInitialHistory('qnx_rt', {
      canFlood: false,
      roadShock: false,
      arrhythmia: false,
      adasSpike: false,
    })
  );

  const [events, setEvents] = useState<KernelEvent[]>(() => [
    {
      id: 1,
      timestampMs: 1020,
      subsystem: 'HYPERVISOR',
      code: 'QVM_VCPU_ISOLATION_HELD',
      detail: 'vCPU 0-1 pinned to QNX 8.0 Safety RTOS · vCPU 2-3 isolated to ADAS Linux Guest',
      severity: 'nominal',
    },
    {
      id: 2,
      timestampMs: 1054,
      subsystem: 'MEDICAL',
      code: 'PRIO_INHERIT_ACTIVE',
      detail: 'P63 med_infusion_mgr initialized with PTHREAD_PRIO_INHERIT · deadline < 200 µs',
      severity: 'ipc',
    },
    {
      id: 3,
      timestampMs: 1088,
      subsystem: 'ROBOTICS',
      code: 'PULSE_DELIVERED',
      detail: '1 kHz CLOCK_MONOTONIC active-stabilization loop locked on Core 1',
      severity: 'ipc',
    },
  ]);

  const [v2xActive, setV2xActive] = useState<boolean>(false);
  const [centerId, setCenterId] = useState<TraumaCenterId>('st_jude');
  const [missionProgressPct, setMissionProgressPct] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(TRAUMA_CENTERS.st_jude.etaSeconds);
  const [reroutingTicks, setReroutingTicks] = useState<number>(0);

  const tickRef = useRef<number>(BUFFER_LEN);
  const eventIdRef = useRef<number>(4);
  const simTimeRef = useRef<number>(1120);
  const modeRef = useRef<SimMode>(mode);
  const faultsRef = useRef<ActiveFaults>(faults);
  const v2xRef = useRef<V2xSimContext>({
    active: false,
    centerId: 'st_jude',
    reroutingTicks: 0,
    phase: 'STANDBY',
  });
  const missionStateRef = useRef<{ progressPct: number; centerId: TraumaCenterId }>({
    progressPct: 0,
    centerId: 'st_jude',
  });

  useEffect(() => {
    modeRef.current = mode;
    faultsRef.current = faults;
  }, [mode, faults]);

  useEffect(() => {
    v2xRef.current = {
      active: v2xActive,
      centerId,
      reroutingTicks,
      phase: getV2xMissionPhase(v2xActive, missionProgressPct),
    };
    missionStateRef.current = { progressPct: missionProgressPct, centerId };
  }, [v2xActive, centerId, reroutingTicks, missionProgressPct]);

  // Smooth deterministic animation loop using requestAnimationFrame throttled to ~22Hz React state updates
  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();
    let frameCounter = 0;

    const loop = (now: number) => {
      const elapsed = now - lastFrameTime;
      if (elapsed >= 45) {
        lastFrameTime = now;
        tickRef.current += 1;
        frameCounter += 1;
        simTimeRef.current += Math.round(elapsed);

        if (v2xRef.current.active) {
          const center = TRAUMA_CENTERS[missionStateRef.current.centerId];
          // Advance mission deterministically (~3 sim seconds per real second for smooth live countdown)
          const simSecDelta = (elapsed / 1000) * 3.0;
          const pctDelta = (simSecDelta / center.etaSeconds) * 100;
          const nextPct = Math.min(100, missionStateRef.current.progressPct + pctDelta);
          missionStateRef.current.progressPct = nextPct;
          setMissionProgressPct(nextPct);
          setRemainingSeconds(center.etaSeconds * (1 - nextPct / 100));
        }

        if (v2xRef.current.reroutingTicks > 0) {
          const nextReroute = Math.max(0, v2xRef.current.reroutingTicks - 1);
          v2xRef.current.reroutingTicks = nextReroute;
          setReroutingTicks(nextReroute);
        }

        const nextPoint = stepTelemetry(
          tickRef.current,
          modeRef.current,
          faultsRef.current,
          v2xRef.current
        );
        setHistory((prev) => [...prev.slice(1), nextPoint]);

        if (frameCounter % 12 === 0) {
          eventIdRef.current += 1;
          const evt = generateKernelEvent(
            eventIdRef.current,
            simTimeRef.current,
            modeRef.current,
            faultsRef.current,
            nextPoint,
            v2xRef.current
          );
          setEvents((prev) => [evt, ...prev].slice(0, 14));
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const pushImmediateEvent = (
    nextMode: SimMode,
    nextFaults: ActiveFaults,
    nextV2x: V2xSimContext = v2xRef.current,
    prioritizeV2x = false
  ) => {
    tickRef.current += 1;
    eventIdRef.current += 1;
    simTimeRef.current += 35;
    const sample = stepTelemetry(tickRef.current, nextMode, nextFaults, nextV2x);
    setHistory((prev) => [...prev.slice(1), sample]);
    const evt = generateKernelEvent(
      eventIdRef.current,
      simTimeRef.current,
      nextMode,
      nextFaults,
      sample,
      nextV2x,
      prioritizeV2x
    );
    setEvents((prev) => [evt, ...prev].slice(0, 14));
  };

  const handleModeSwitch = (nextMode: SimMode) => {
    setMode(nextMode);
    modeRef.current = nextMode;
    pushImmediateEvent(nextMode, faults, v2xRef.current, v2xRef.current.active);
  };

  const toggleFault = (key: keyof ActiveFaults) => {
    const next = { ...faults, [key]: !faults[key] };
    setFaults(next);
    faultsRef.current = next;
    pushImmediateEvent(mode, next);
  };

  const handleTriggerV2xDispatch = () => {
    const center = TRAUMA_CENTERS[centerId];
    const nextActive = !v2xActive;
    const nextReroute = nextActive ? 28 : 0;
    const nextCtx: V2xSimContext = {
      active: nextActive,
      centerId,
      reroutingTicks: nextReroute,
      phase: nextActive ? 'CRASH DETECTED (V2X CAM/BSM)' : 'STANDBY',
    };
    setV2xActive(nextActive);
    setMissionProgressPct(nextActive ? 4 : 0);
    setRemainingSeconds(center.etaSeconds);
    setReroutingTicks(nextReroute);
    missionStateRef.current = { progressPct: nextActive ? 4 : 0, centerId };
    v2xRef.current = nextCtx;
    pushImmediateEvent(mode, faults, nextCtx);
  };

  const handleSelectTraumaCenter = (nextCenterId: TraumaCenterId) => {
    if (nextCenterId === centerId) return;
    const center = TRAUMA_CENTERS[nextCenterId];
    const keptProgress = v2xActive ? Math.min(70, missionProgressPct) : 0;
    const nextReroute = v2xActive ? 32 : 16;
    const nextCtx: V2xSimContext = {
      active: v2xActive,
      centerId: nextCenterId,
      reroutingTicks: nextReroute,
      phase: getV2xMissionPhase(v2xActive, keptProgress),
    };
    setCenterId(nextCenterId);
    setMissionProgressPct(keptProgress);
    setRemainingSeconds(center.etaSeconds * (1 - keptProgress / 100));
    setReroutingTicks(nextReroute);
    missionStateRef.current = { progressPct: keptProgress, centerId: nextCenterId };
    v2xRef.current = nextCtx;
    pushImmediateEvent(mode, faults, nextCtx);
  };

  const injectAllFaults = () => {
    const next: ActiveFaults = {
      canFlood: true,
      roadShock: true,
      arrhythmia: true,
      adasSpike: true,
    };
    setFaults(next);
    faultsRef.current = next;
    pushImmediateEvent(mode, next);
  };

  const resetFaults = () => {
    const next: ActiveFaults = {
      canFlood: false,
      roadShock: false,
      arrhythmia: false,
      adasSpike: false,
    };
    const nextCtx: V2xSimContext = {
      active: false,
      centerId,
      reroutingTicks: 0,
      phase: 'STANDBY',
    };
    setFaults(next);
    setV2xActive(false);
    setMissionProgressPct(0);
    setRemainingSeconds(TRAUMA_CENTERS[centerId].etaSeconds);
    setReroutingTicks(0);
    faultsRef.current = next;
    v2xRef.current = nextCtx;
    missionStateRef.current = { progressPct: 0, centerId };
    pushImmediateEvent(mode, next, nextCtx);
  };

  const latest = history[history.length - 1];
  const medViolation = latest.medJitterUs > 200;
  const roboViolation = latest.roboLatencyUs > 200;
  const anySafetyViolation = medViolation || roboViolation;
  const activeFaultCount = Object.values(faults).filter(Boolean).length;
  const infusionRate = faults.arrhythmia ? (mode === 'qnx_rt' ? 0.0 : 12.5) : 12.5;
  const ecgBpm = faults.arrhythmia ? 168 : 72;

  const ecgPath = buildPolyline(history, (p) => p.ecg, -0.7, 1.5, 420, 118);
  const rollPath = buildPolyline(history, (p) => p.rollErr, -5.5, 5.5, 420, 118);
  const pitchPath = buildPolyline(history, (p) => p.pitchErr, -5.5, 5.5, 420, 118);
  const yawPath = buildPolyline(history, (p) => p.yawErr, -5.5, 5.5, 420, 118);
  const canPath = buildPolyline(history, (p) => p.canMsgRate, 0, 11500, 420, 118);
  const adasPath = buildPolyline(history, (p) => p.adasCpuPct, 0, 105, 420, 118);

  return (
    <div className="space-y-4">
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

      {/* Top Mode & Isolation Governance Strip */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-50">
              Mission Control &amp; Fault-Injection Simulator
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Autonomous Mobile Trauma-Care Unit · Medical (P63) · Robotics (P55) · Automotive ADAS (Isolated Guest)
            </p>
          </div>

          <div
            role="group"
            aria-label="Execution Isolation Mode"
            className="inline-flex flex-col gap-1.5 rounded-md border border-[#1F2937] bg-[#090D16] p-1 sm:flex-row"
          >
            <button
              type="button"
              onClick={() => handleModeSwitch('unprotected')}
              aria-pressed={mode === 'unprotected'}
              className={`inline-flex items-center justify-center gap-2 rounded px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'unprotected'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Unprotected POSIX / Non-Isolated Mode</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeSwitch('qnx_rt')}
              aria-pressed={mode === 'qnx_rt'}
              className={`inline-flex items-center justify-center gap-2 rounded px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'qnx_rt'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QNX SDP 8.0 + Hypervisor Hard-RT Mode</span>
            </button>
          </div>
        </div>

        {/* Fault-Injection Control Bar */}
        <div className="mt-4 border-t border-[#1F2937] pt-3.5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-medium text-slate-300">
                Interactive Fault-Injection Controls
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono text-slate-400 tabular-nums">
                Active Faults: {activeFaultCount}/4 · Safety Envelope:{' '}
                <strong className={anySafetyViolation ? 'text-rose-400' : 'text-emerald-400'}>
                  {anySafetyViolation ? 'VIOLATION DETECTED' : 'DETERMINISTIC PASS (< 200 µs)'}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTriggerV2xDispatch}
                aria-pressed={v2xActive}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  v2xActive
                    ? 'border-cyan-400 bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                }`}
              >
                <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {v2xActive
                    ? 'V2X Crash Dispatch Active (Click to Stand Down)'
                    : 'Trigger V2X Crash Dispatch → Nearest Trauma ER'}
                </span>
              </button>

              <button
                type="button"
                onClick={injectAllFaults}
                className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/25 whitespace-nowrap"
              >
                <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Stress Test: Inject ALL Faults</span>
              </button>

              <button
                type="button"
                onClick={resetFaults}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#090D16] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-100 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => toggleFault('canFlood')}
              aria-pressed={faults.canFlood}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                faults.canFlood
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-600'
              }`}
            >
              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Inject CAN-Bus Flood (10k msg/s)</span>
            </button>

            <button
              type="button"
              onClick={() => toggleFault('roadShock')}
              aria-pressed={faults.roadShock}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                faults.roadShock
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-600'
              }`}
            >
              <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Inject 4.2G Road Shock (Robotic Load)</span>
            </button>

            <button
              type="button"
              onClick={() => toggleFault('arrhythmia')}
              aria-pressed={faults.arrhythmia}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                faults.arrhythmia
                  ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                  : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-600'
              }`}
            >
              <HeartPulse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Inject Patient Arrhythmia Alert (Medical Interrupt)</span>
            </button>

            <button
              type="button"
              onClick={() => toggleFault('adasSpike')}
              aria-pressed={faults.adasSpike}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                faults.adasSpike
                  ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                  : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-600'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Inject ADAS AI Perception Spike (98% CPU)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Safety Violation Banner (Only visible when deadlines actually break) */}
      {anySafetyViolation && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-lg border border-rose-500/50 bg-rose-950/35 px-4 py-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-rose-200">
              <strong className="font-semibold text-rose-100">Real-Time Safety Violation:</strong>{' '}
              Unprotected POSIX scheduling allowed lower-criticality traffic to starve Priority 63 Medical ({latest.medJitterUs.toLocaleString()} µs) and Priority 55 Robotics ({latest.roboLatencyUs.toLocaleString()} µs). Switch to QNX SDP 8.0 + Hypervisor Hard-RT Mode to enforce hardware vCPU partitioning.
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleModeSwitch('qnx_rt')}
            className="rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
          >
            Engage QNX 8.0 Hard-RT Mode
          </button>
        </div>
      )}

      {/* 3-Channel Live Telemetry Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Channel 1: Medical */}
        <article className="flex flex-col rounded-lg border border-[#1F2937] bg-[#111827] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Medical Channel</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Priority 63 · ECG/SpO2 &amp; Infusion Governor · Budget &lt; 200 µs
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 font-mono text-xs font-semibold whitespace-nowrap ${
                medViolation ? 'text-rose-400' : 'text-emerald-400'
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

          <div className="mt-3 grid grid-cols-3 gap-2 border-y border-[#1F2937] py-2.5">
            <div>
              <div className="text-[11px] text-slate-400">Deadline Jitter</div>
              <div
                data-testid="med-jitter-value"
                className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                  medViolation ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {latest.medJitterUs.toLocaleString()}
                <span className="ml-1 text-[11px] font-normal text-slate-400">µs</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Infusion Rate</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-slate-100 tabular-nums">
                {infusionRate.toFixed(1)}
                <span className="ml-1 text-[11px] font-normal text-slate-400">mL/hr</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Heart Rate</div>
              <div
                className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                  faults.arrhythmia ? 'text-amber-400' : 'text-cyan-400'
                }`}
              >
                {ecgBpm}
                <span className="ml-1 text-[11px] font-normal text-slate-400">BPM</span>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded border border-[#1F2937] bg-[#090D16] p-2">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span>LEAD II ECG (mV)</span>
              <span>{faults.arrhythmia ? 'ARRHYTHMIA INTERLOCK' : 'SINUS RHYTHM'}</span>
            </div>
            <svg
              viewBox="0 0 420 118"
              className="h-32 w-full"
              role="img"
              aria-label="Live Patient Lead II ECG Waveform"
            >
              {[24, 59, 94].map((y) => (
                <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#1F2937" strokeWidth="1" />
              ))}
              {[84, 168, 252, 336].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="118" stroke="#1F2937" strokeDasharray="2 3" strokeWidth="1" />
              ))}
              <polyline
                fill="none"
                stroke={medViolation ? '#F43F5E' : '#10B981'}
                strokeWidth="2"
                strokeLinejoin="round"
                points={ecgPath}
              />
            </svg>
          </div>
        </article>

        {/* Channel 2: Robotics */}
        <article className="flex flex-col rounded-lg border border-[#1F2937] bg-[#111827] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Robotics Channel</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Priority 55 · 1 kHz Trauma Arm · CLOCK_MONOTONIC + Pulses
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 font-mono text-xs font-semibold whitespace-nowrap ${
                roboViolation ? 'text-rose-400' : 'text-emerald-400'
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

          <div className="mt-3 grid grid-cols-3 gap-2 border-y border-[#1F2937] py-2.5">
            <div>
              <div className="text-[11px] text-slate-400">1 kHz Loop Latency</div>
              <div
                data-testid="robo-latency-value"
                className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                  roboViolation ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {latest.roboLatencyUs.toLocaleString()}
                <span className="ml-1 text-[11px] font-normal text-slate-400">µs</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Roll Error</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-cyan-400 tabular-nums">
                {latest.rollErr >= 0 ? '+' : ''}
                {latest.rollErr.toFixed(2)}°
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Pitch / Yaw</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200 tabular-nums leading-7">
                {latest.pitchErr.toFixed(1)}° / {latest.yawErr.toFixed(1)}°
              </div>
            </div>
          </div>

          <div className="mt-3 rounded border border-[#1F2937] bg-[#090D16] p-2">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span>3-AXIS STABILIZATION ERROR (±5.0°)</span>
              <span className="flex items-center gap-2">
                <span className="text-cyan-400">Roll</span>
                <span className="text-amber-400">Pitch</span>
                <span className="text-emerald-400">Yaw</span>
              </span>
            </div>
            <svg
              viewBox="0 0 420 118"
              className="h-32 w-full"
              role="img"
              aria-label="Live 3-Axis Robotic Stabilization Error Waveform"
            >
              <line x1="0" y1="59" x2="420" y2="59" stroke="#334155" strokeWidth="1" />
              {[24, 94].map((y) => (
                <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#1F2937" strokeDasharray="3 3" strokeWidth="1" />
              ))}
              <polyline fill="none" stroke="#10B981" strokeWidth="1.5" opacity="0.85" points={yawPath} />
              <polyline fill="none" stroke="#F59E0B" strokeWidth="1.75" opacity="0.9" points={pitchPath} />
              <polyline
                fill="none"
                stroke={roboViolation ? '#F43F5E' : '#06B6D4'}
                strokeWidth="2"
                points={rollPath}
              />
            </svg>
          </div>
        </article>

        {/* Channel 3: Automotive & Hypervisor */}
        <article className="flex flex-col rounded-lg border border-[#1F2937] bg-[#111827] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Automotive &amp; Hypervisor</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Priority 25 CAN Gateway · Isolated ADAS Linux Guest
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 font-mono text-xs font-semibold whitespace-nowrap ${
                mode === 'qnx_rt' ? 'text-cyan-400' : 'text-amber-400'
              }`}
            >
              {mode === 'qnx_rt' ? 'QVM ISOLATED' : 'SHARED UNPINNED'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-y border-[#1F2937] py-2.5">
            <div>
              <div className="text-[11px] text-slate-400">CAN Throughput</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-cyan-400 tabular-nums">
                {latest.canMsgRate.toLocaleString()}
                <span className="ml-1 text-[11px] font-normal text-slate-400">msg/s</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">ADAS vCPU Load</div>
              <div
                className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${
                  latest.adasCpuPct > 85 ? 'text-amber-400' : 'text-slate-100'
                }`}
              >
                {latest.adasCpuPct}
                <span className="ml-0.5 text-[11px] font-normal text-slate-400">%</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">vCPU Pinning</div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200 leading-7">
                {mode === 'qnx_rt' ? 'r0-1 | r2-3' : 'CONTENDED'}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded border border-[#1F2937] bg-[#090D16] p-2">
            <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span>CAN RATE &amp; ADAS GUEST CPU</span>
              <span className="flex items-center gap-2">
                <span className="text-cyan-400">CAN msg/s</span>
                <span className="text-amber-400">ADAS %</span>
              </span>
            </div>
            <svg
              viewBox="0 0 420 118"
              className="h-32 w-full"
              role="img"
              aria-label="Live Automotive CAN-bus Throughput and ADAS Guest vCPU Load"
            >
              {[24, 59, 94].map((y) => (
                <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#1F2937" strokeWidth="1" />
              ))}
              <polyline fill="none" stroke="#06B6D4" strokeWidth="1.8" points={canPath} />
              <polyline fill="none" stroke="#F59E0B" strokeWidth="2" points={adasPath} />
            </svg>
          </div>
        </article>
      </div>

      {/* Bottom Split: vCPU Core Partitioning + Real-Time Kernel Event Console */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Hardware vCPU Allocation Strip */}
        <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              4-Core SoC Partitioning Map
            </h2>
            <span className="font-mono text-xs text-slate-400">
              QEMU x86_64 / RPi5 Cortex-A76
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {[
              {
                core: 'vCPU 0',
                owner: mode === 'qnx_rt' ? 'QNX 8.0 Safety RTOS' : 'Shared POSIX Pool',
                task: 'Medical P63 · IMU Driver P58',
                load: mode === 'qnx_rt' ? (faults.arrhythmia ? 38 : 18) : latest.adasCpuPct,
                isolated: mode === 'qnx_rt',
              },
              {
                core: 'vCPU 1',
                owner: mode === 'qnx_rt' ? 'QNX 8.0 Safety RTOS' : 'Shared POSIX Pool',
                task: 'Robotics 1 kHz P55 · CAN P25',
                load: mode === 'qnx_rt' ? (faults.roadShock ? 46 : 24) : Math.min(99, latest.adasCpuPct + (faults.canFlood ? 8 : 0)),
                isolated: mode === 'qnx_rt',
              },
              {
                core: 'vCPU 2',
                owner: mode === 'qnx_rt' ? 'ADAS Guest VM (Pinned)' : 'Shared POSIX Pool',
                task: 'Perception CNN / Sensor Fusion',
                load: latest.adasCpuPct,
                isolated: false,
              },
              {
                core: 'vCPU 3',
                owner: mode === 'qnx_rt' ? 'ADAS Guest VM (Pinned)' : 'Shared POSIX Pool',
                task: 'Path Planning / VirtIO-CAN',
                load: Math.max(12, latest.adasCpuPct - 6),
                isolated: false,
              },
            ].map((c) => {
              const hot = c.load > 80;
              return (
                <div
                  key={c.core}
                  className="rounded border border-[#1F2937] bg-[#090D16] p-3"
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="font-semibold text-slate-100">{c.core}</span>
                    <span
                      className={`tabular-nums ${
                        c.isolated
                          ? 'text-emerald-400'
                          : hot
                            ? mode === 'qnx_rt'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                            : 'text-cyan-400'
                      }`}
                    >
                      {c.load}%
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-300">{c.owner}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{c.task}</div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1F2937]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        c.isolated
                          ? 'bg-emerald-500'
                          : hot
                            ? mode === 'qnx_rt'
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                            : 'bg-cyan-500'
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
        <section className="flex flex-col rounded-lg border border-[#1F2937] bg-[#111827] p-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-100">
                Real-Time Kernel Event Console
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {mode === 'qnx_rt' ? 'procnto-smp-instr · QVM' : 'POSIX CFS (Non-Isolated)'}
            </span>
          </div>

          <div
            data-testid="kernel-event-console"
            className="mt-3 h-52 overflow-y-auto rounded border border-[#1F2937] bg-[#090D16] p-3 font-mono text-xs"
          >
            <div className="space-y-1.5">
              {events.map((ev) => {
                const colorClass =
                  ev.severity === 'critical'
                    ? 'text-rose-400'
                    : ev.severity === 'warning'
                      ? 'text-amber-400'
                      : ev.severity === 'ipc'
                        ? 'text-cyan-400'
                        : 'text-emerald-400';
                return (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 border-b border-[#1F2937]/60 pb-1.5 last:border-b-0"
                  >
                    <span className="text-slate-500 tabular-nums">
                      [{(ev.timestampMs / 1000).toFixed(3)}s]
                    </span>
                    <span className="text-slate-400">{ev.subsystem}</span>
                    <span className={`font-semibold ${colorClass}`}>{ev.code}</span>
                    <span className="text-slate-300">{ev.detail}</span>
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
