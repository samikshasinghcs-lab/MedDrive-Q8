import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQnxTrace } from './traceParser';
import { generateKernelEvent, stepTelemetry } from './simEngine';
import {
  TRAUMA_CENTERS,
  computeRemainingKm,
  formatEtaClock,
  getV2xMissionPhase,
} from './v2xMission';
import { BUGGY_TRACE_LOG, HARDENED_TRACE_LOG } from '../data/tracePresets';

test('traceprinter parser detects >14ms spike and deadline misses in buggy trace', () => {
  const res = parseQnxTrace(BUGGY_TRACE_LOG);
  assert.ok(res.parsedEventsCount > 15);
  assert.ok(res.maxUs >= 14800, `Expected maxUs >= 14800, got ${res.maxUs}`);
  assert.ok(res.deadlineMisses >= 4, `Expected >=4 deadline misses, got ${res.deadlineMisses}`);
  assert.ok(res.contextSwitches > 0);
  assert.equal(res.blocks.length, res.parsedEventsCount);
});

test('traceprinter parser verifies 118us P99 and 0 deadline misses in hardened QNX 8.0 trace', () => {
  const res = parseQnxTrace(HARDENED_TRACE_LOG);
  assert.equal(res.deadlineMisses, 0);
  assert.equal(res.p99Us, 118);
  assert.ok(res.maxUs <= 180);
  assert.ok(res.p50Us > 0 && res.p50Us <= res.p95Us && res.p95Us <= res.p99Us);
});

test('simEngine enforces < 180us jitter in QNX RT mode and > 15000us spike in Unprotected mode under ADAS spike', () => {
  const faults = { canFlood: false, roadShock: false, arrhythmia: false, adasSpike: true };
  const unprotected = stepTelemetry(40, 'unprotected', faults);
  assert.ok(unprotected.medJitterUs > 15000, `Expected unprotected jitter > 15000, got ${unprotected.medJitterUs}`);

  const hardened = stepTelemetry(40, 'qnx_rt', faults);
  assert.ok(hardened.medJitterUs < 180, `Expected QNX RT medical jitter < 180, got ${hardened.medJitterUs}`);
  assert.ok(hardened.roboLatencyUs < 180, `Expected QNX RT robo latency < 180, got ${hardened.roboLatencyUs}`);
});

test('V2X Crash Dispatch enforces hypervisor isolation in QNX RT mode and logs delay in Unprotected mode', () => {
  assert.equal(formatEtaClock(TRAUMA_CENTERS.st_jude.etaSeconds), '04:12');
  assert.equal(formatEtaClock(TRAUMA_CENTERS.metro_general.etaSeconds), '06:45');
  assert.equal(computeRemainingKm(4.2, 50), 2.1);
  assert.equal(getV2xMissionPhase(false, 0), 'STANDBY');
  assert.equal(getV2xMissionPhase(true, 10), 'CRASH DETECTED (V2X CAM/BSM)');
  assert.equal(getV2xMissionPhase(true, 50), 'EN ROUTE: ACTIVE STABILIZATION');
  assert.equal(getV2xMissionPhase(true, 96), 'TRAUMA ER TELEMETRY HANDOFF');

  const faults = { canFlood: true, roadShock: true, arrhythmia: false, adasSpike: true };
  const v2x = {
    active: true,
    centerId: 'metro_general' as const,
    reroutingTicks: 20,
    phase: 'EN ROUTE: ACTIVE STABILIZATION' as const,
  };

  const qnxSample = stepTelemetry(50, 'qnx_rt', faults, v2x);
  assert.ok(qnxSample.medJitterUs < 180, `QNX RT med jitter must stay < 180us, got ${qnxSample.medJitterUs}`);
  assert.ok(qnxSample.roboLatencyUs < 180, `QNX RT robo latency must stay < 180us, got ${qnxSample.roboLatencyUs}`);
  const qnxEvt = generateKernelEvent(10, 2000, 'qnx_rt', faults, qnxSample, v2x);
  assert.equal(qnxEvt.code, 'QVM_V2X_ER_STREAM_ISOLATED');

  const unpSample = stepTelemetry(50, 'unprotected', faults, v2x);
  assert.ok(unpSample.medJitterUs > 20000, `Unprotected V2X + faults should compound latency > 20000us, got ${unpSample.medJitterUs}`);
  const unpEvt = generateKernelEvent(10, 2000, 'unprotected', faults, unpSample, v2x);
  assert.equal(unpEvt.code, 'V2X_ER_HANDOFF_DELAYED');
});
