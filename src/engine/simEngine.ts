import { ActiveFaults, KernelEvent, SimMode, TelemetryPoint, V2xSimContext } from '../types/workbench';

function computeEcgSample(phaseSec: number, arrhythmia: boolean, distorted: boolean): number {
  const bpm = arrhythmia ? 168 : 72;
  const period = 60 / bpm;
  const cycle = (phaseSec % period) / period;

  // Deterministic P-QRS-T synthetic physiological waveform
  let mv = 0.0;
  // P wave
  mv += 0.14 * Math.exp(-Math.pow((cycle - 0.16) / 0.032, 2));
  // Q dip
  mv -= 0.18 * Math.exp(-Math.pow((cycle - 0.27) / 0.012, 2));
  // R spike
  const rAmp = arrhythmia ? 1.32 : 1.08;
  mv += rAmp * Math.exp(-Math.pow((cycle - 0.3) / 0.014, 2));
  // S dip
  mv -= 0.28 * Math.exp(-Math.pow((cycle - 0.335) / 0.013, 2));
  // T wave
  mv += 0.26 * Math.exp(-Math.pow((cycle - 0.54) / 0.055, 2));

  if (arrhythmia) {
    // Premature ventricular complex flutter
    mv += 0.22 * Math.sin(phaseSec * 42) * Math.exp(-Math.pow((cycle - 0.72) / 0.04, 2));
  }
  if (distorted) {
    // Sample dropout / staircase jitter when RT deadline misses
    mv = Math.round(mv * 3.5) / 3.5 + 0.18 * Math.sin(phaseSec * 73);
  }
  return Number(mv.toFixed(3));
}

export function stepTelemetry(
  tick: number,
  mode: SimMode,
  faults: ActiveFaults,
  v2x?: V2xSimContext
): TelemetryPoint {
  const phaseSec = tick * 0.033;
  const wave = Math.sin(tick * 0.31) * 0.5 + Math.cos(tick * 0.17) * 0.5;

  const v2xActive = Boolean(v2x?.active);
  const v2xRerouting = Boolean(v2x && v2x.reroutingTicks > 0);
  const v2xCanBoost = v2xActive ? (v2xRerouting ? 1850 : 620) : 0;
  const v2xAdasBoost = v2xActive ? (v2xRerouting ? 34 : 14) : 0;

  const canMsgRate = Math.round(
    (faults.canFlood ? 10040 + wave * 320 : 840 + wave * 45) + v2xCanBoost
  );
  const adasCpuPct = Math.min(
    99,
    Math.round((faults.adasSpike ? 97.5 + wave * 1.5 : 34 + wave * 4) + v2xAdasBoost)
  );

  let medJitterUs: number;
  let roboLatencyUs: number;
  let rollErr: number;
  let pitchErr: number;
  let yawErr: number;

  if (mode === 'qnx_rt') {
    // QNX SDP 8.0 + Hypervisor pins vCPU 0-1 for Safety RTOS; ADAS, CAN & V2X ER streams cannot starve Medical/Robotics
    const medBase = 68 + (faults.arrhythmia ? 34 : 0) + (faults.roadShock ? 8 : 0) + (v2xActive ? 4 : 0);
    medJitterUs = Math.round(Math.min(176, medBase + Math.abs(wave) * 24));

    const roboBase = 92 + (faults.roadShock ? 48 : 0) + (faults.canFlood ? 6 : 0) + (v2xActive ? 3 : 0);
    roboLatencyUs = Math.round(Math.min(179, roboBase + Math.abs(Math.sin(tick * 0.29)) * 22));

    // Active 1 kHz gimbal aggressively damps even 4.2G road shocks (< 0.45 deg residual)
    const dampAmp = faults.roadShock ? 0.38 : 0.08;
    rollErr = Number((Math.sin(tick * 0.45) * dampAmp).toFixed(3));
    pitchErr = Number((Math.cos(tick * 0.37) * dampAmp * 0.9).toFixed(3));
    yawErr = Number((Math.sin(tick * 0.23 + 1.1) * dampAmp * 0.65).toFixed(3));
  } else {
    // Unprotected POSIX / Non-Isolated Mode: ADAS AI spike, CAN flood & V2X reroute bursts starve Medical/Robotics
    const adasPenalty = faults.adasSpike ? 15640 : 0;
    const canPenalty = faults.canFlood ? 9280 : 0;
    const shockPenalty = faults.roadShock ? 3140 : 0;
    const arrPenalty = faults.arrhythmia ? 1850 : 0;
    const v2xPenalty = v2xActive ? (v2xRerouting ? 6840 : 3420) : 0;

    const highContention = faults.adasSpike || faults.canFlood || v2xActive;
    medJitterUs = Math.round(
      240 + adasPenalty + canPenalty * 0.85 + arrPenalty + v2xPenalty + Math.abs(wave) * (highContention ? 1680 : 95)
    );
    roboLatencyUs = Math.round(
      310 + adasPenalty * 0.96 + canPenalty * 0.9 + shockPenalty + v2xPenalty * 0.92 + Math.abs(Math.cos(tick * 0.27)) * (highContention ? 1920 : 120)
    );

    const unstable = faults.adasSpike || faults.canFlood || faults.roadShock || v2xActive;
    const errScale =
      (faults.roadShock ? 3.8 : 0.35) +
      (faults.adasSpike ? 2.6 : 0) +
      (faults.canFlood ? 1.8 : 0) +
      (v2xActive ? (v2xRerouting ? 1.45 : 0.85) : 0);
    rollErr = Number((Math.sin(tick * 0.52) * errScale + (unstable ? Math.sin(tick * 1.9) * 0.9 : 0)).toFixed(3));
    pitchErr = Number((Math.cos(tick * 0.44) * errScale * 0.92 + (unstable ? Math.cos(tick * 1.7) * 0.8 : 0)).toFixed(3));
    yawErr = Number((Math.sin(tick * 0.31 + 0.8) * errScale * 0.72).toFixed(3));
  }

  const distortedEcg = mode === 'unprotected' && (medJitterUs > 2000 || faults.adasSpike || faults.canFlood || v2xActive);
  const ecg = computeEcgSample(phaseSec, faults.arrhythmia, distortedEcg);

  return {
    t: tick,
    ecg,
    rollErr,
    pitchErr,
    yawErr,
    medJitterUs,
    roboLatencyUs,
    canMsgRate,
    adasCpuPct,
  };
}

export function generateKernelEvent(
  eventId: number,
  timestampMs: number,
  mode: SimMode,
  faults: ActiveFaults,
  latest: TelemetryPoint,
  v2x?: V2xSimContext,
  prioritizeV2x = false
): KernelEvent {
  const v2xActive = Boolean(v2x?.active);
  const v2xRerouting = Boolean(v2x && v2x.reroutingTicks > 0);
  const erName = v2x?.centerId === 'metro_general' ? 'Metro General ER' : 'St. Jude Level-1 Trauma';

  if (mode === 'qnx_rt') {
    if (v2xActive && (prioritizeV2x || v2xRerouting || eventId % 2 === 0)) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'V2X',
        code: 'QVM_V2X_ER_STREAM_ISOLATED',
        detail: v2xRerouting
          ? `ADAS vCPU 2-3 rerouting to ${erName} (${latest.adasCpuPct}% load) · Safety vCPU 0-1 held at ${latest.medJitterUs} µs`
          : `128 kbps V2X ER triage stream (${erName}) isolated to vCPU 2-3 · Med ${latest.medJitterUs} µs · Robo ${latest.roboLatencyUs} µs`,
        severity: 'nominal',
      };
    }
    if (faults.adasSpike && eventId % 3 === 0) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'HYPERVISOR',
        code: 'QVM_VCPU_ISOLATION_HELD',
        detail: `vCPU 2-3 ADAS load ${latest.adasCpuPct}% contained · vCPU 0-1 jitter ${latest.medJitterUs} µs`,
        severity: 'nominal',
      };
    }
    if (faults.arrhythmia && eventId % 2 === 0) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'MEDICAL',
        code: 'PRIO_INHERIT_ACTIVE',
        detail: `P63 Arrhythmia interlock replied in ${latest.medJitterUs} µs (budget < 200 µs)`,
        severity: 'ipc',
      };
    }
    if (faults.roadShock) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'ROBOTICS',
        code: 'PULSE_DELIVERED',
        detail: `1 kHz CLOCK_MONOTONIC IST damped 4.2G shock · loop ${latest.roboLatencyUs} µs`,
        severity: 'ipc',
      };
    }
    if (faults.canFlood) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'AUTO',
        code: 'QVM_VCPU_ISOLATION_HELD',
        detail: `CAN flood (${latest.canMsgRate.toLocaleString()} msg/s) bounded to P25 · zero RT bleed`,
        severity: 'nominal',
      };
    }
    return {
      id: eventId,
      timestampMs,
      subsystem: 'KERNEL',
      code: 'PULSE_DELIVERED',
      detail: `Neutrino microkernel deterministic · Med ${latest.medJitterUs} µs · Robo ${latest.roboLatencyUs} µs`,
      severity: 'nominal',
    };
  }

  // Unprotected POSIX mode events
  if (v2xActive && (prioritizeV2x || v2xRerouting || eventId % 2 === 0)) {
    return {
      id: eventId,
      timestampMs,
      subsystem: 'V2X',
      code: 'V2X_ER_HANDOFF_DELAYED',
      detail: `Unisolated V2X ${v2xRerouting ? 'reroute burst' : 'ER stream'} (${erName}) compounded contention · Med ${latest.medJitterUs.toLocaleString()} µs`,
      severity: 'critical',
    };
  }

  if (faults.adasSpike || faults.canFlood) {
    const cycle = eventId % 3;
    if (cycle === 0) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'KERNEL',
        code: 'PRIORITY_INVERSION_DETECTED',
        detail: `Unpinned ADAS (${latest.adasCpuPct}% CPU) preempted P63 med_infusion_mgr on Core 0`,
        severity: 'critical',
      };
    }
    if (cycle === 1) {
      return {
        id: eventId,
        timestampMs,
        subsystem: 'ROBOTICS',
        code: `DEADLINE_MISS_${Math.max(14820, latest.roboLatencyUs)}us`,
        detail: `1 kHz gimbal control loop starved · residual error ${Math.abs(latest.rollErr).toFixed(2)}°`,
        severity: 'critical',
      };
    }
    return {
      id: eventId,
      timestampMs,
      subsystem: 'MEDICAL',
      code: 'MEDICAL_LOCKOUT_RISK',
      detail: `Infusion safety governor exceeded 200 µs ceiling (${latest.medJitterUs.toLocaleString()} µs)`,
      severity: 'critical',
    };
  }

  if (faults.roadShock || faults.arrhythmia) {
    return {
      id: eventId,
      timestampMs,
      subsystem: faults.arrhythmia ? 'MEDICAL' : 'ROBOTICS',
      code: `DEADLINE_MISS_${latest.medJitterUs}us`,
      detail: `Unprotected POSIX mutex contention delayed safety response`,
      severity: 'warning',
    };
  }

  return {
    id: eventId,
    timestampMs,
    subsystem: 'KERNEL',
    code: 'POSIX_BEST_EFFORT_TICK',
    detail: `Non-isolated scheduler active · Med jitter ${latest.medJitterUs} µs (exceeds 200 µs target)`,
    severity: 'warning',
  };
}
