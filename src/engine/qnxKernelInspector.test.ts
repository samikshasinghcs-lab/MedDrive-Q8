import test from 'node:test';
import assert from 'node:assert/strict';
import { computeQnxKernelSnapshot, createRogueAccessEvent } from './qnxKernelInspector';

test('QNX kernel inspector elevates server priority to 63 via Priority Inheritance in QNX RT mode', () => {
  const snap = computeQnxKernelSnapshot({
    tick: 1,
    mode: 'qnx_rt',
    faults: { canFlood: false, roadShock: false, arrhythmia: true, adasSpike: false },
    forcePiBoost: false,
    rogueEvents: [],
  });

  assert.equal(snap.piElevationActive, true);
  const canGw = snap.threads.find((t) => t.process === 'auto_can_gw');
  const imuDrv = snap.threads.find((t) => t.process === 'lowlevel_imu_drv');
  assert.ok(canGw);
  assert.ok(imuDrv);
  assert.equal(canGw.basePriority, 25);
  assert.equal(canGw.effectivePriority, 63);
  assert.equal(canGw.piBoosted, true);
  assert.equal(imuDrv.effectivePriority, 63);
});

test('QNX kernel inspector shows starvation without PI boost in Unprotected POSIX mode', () => {
  const snap = computeQnxKernelSnapshot({
    tick: 1,
    mode: 'unprotected',
    faults: { canFlood: true, roadShock: false, arrhythmia: true, adasSpike: true },
    forcePiBoost: true,
    rogueEvents: [],
  });

  assert.equal(snap.piElevationActive, false);
  const canGw = snap.threads.find((t) => t.process === 'auto_can_gw');
  assert.equal(canGw?.effectivePriority, 25);
  assert.equal(canGw?.piBoosted, false);
});

test('Rogue process access simulation is blocked with EPERM/EACCES and binds to locked procmgr_ability rule', () => {
  const ev = createRogueAccessEvent(0, '09:10:00 UTC');
  assert.equal(ev.targetPath, '/dev/meddrive_infusion');
  assert.equal(ev.errnoCode, 'EPERM');
  assert.equal(ev.deniedAbility, 'meddrive/infusion_override');

  const snap = computeQnxKernelSnapshot({
    tick: 2,
    mode: 'qnx_rt',
    faults: { canFlood: false, roadShock: false, arrhythmia: false, adasSpike: false },
    forcePiBoost: false,
    rogueEvents: [ev],
  });

  const customRule = snap.abilities.find((a) => a.ability === 'meddrive/infusion_override');
  assert.ok(customRule);
  assert.equal(customRule.locked, true);
  assert.equal(customRule.status, 'ENFORCED');
  assert.ok(customRule.lastBlockedAttempt?.includes('EPERM'));
});
