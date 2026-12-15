import test from 'node:test';
import assert from 'node:assert/strict';
import { auditQnxC99, generateSarifReport } from './qnxAuditor';
import { C99_PRESETS } from '../data/c99Sources';

test('auditor catches expected rules in all 4 buggy QNX 8.0 C99 presets', () => {
  const medical = C99_PRESETS.find((p) => p.id === 'medical')!;
  const medRes = auditQnxC99(medical.buggyCode, medical.fileName);
  const medRules = new Set(medRes.findings.map((f) => f.ruleId));
  assert.ok(medRules.has('QNX-IPC-001'), 'medical buggy should trigger QNX-IPC-001');
  assert.ok(medRules.has('QNX-PRIO-002'), 'medical buggy should trigger QNX-PRIO-002');
  assert.ok(medRules.has('QNX-SEC-005'), 'medical buggy should trigger QNX-SEC-005');
  assert.ok(medRules.has('QNX-RESMGR-006'), 'medical buggy should trigger QNX-RESMGR-006');
  assert.ok(medRules.has('QNX-MEM-009'), 'medical buggy should trigger QNX-MEM-009');
  assert.ok(medRules.has('QNX-SAFE-010'), 'medical buggy should trigger QNX-SAFE-010');
  assert.equal(medRes.certified, false);
  assert.ok(medRes.score < 50);

  const robotics = C99_PRESETS.find((p) => p.id === 'robotics')!;
  const roboRes = auditQnxC99(robotics.buggyCode, robotics.fileName);
  const roboRules = new Set(roboRes.findings.map((f) => f.ruleId));
  assert.ok(roboRules.has('QNX-ISR-004'), 'robotics buggy should trigger QNX-ISR-004');
  assert.ok(roboRules.has('QNX-TIME-008'), 'robotics buggy should trigger QNX-TIME-008');
  assert.ok(roboRules.has('QNX-PRIO-002'), 'robotics buggy should trigger QNX-PRIO-002');
  assert.ok(roboRules.has('QNX-SAFE-010'), 'robotics buggy should trigger QNX-SAFE-010');

  const auto = C99_PRESETS.find((p) => p.id === 'automotive')!;
  const autoRes = auditQnxC99(auto.buggyCode, auto.fileName);
  const autoRules = new Set(autoRes.findings.map((f) => f.ruleId));
  assert.ok(autoRules.has('QNX-PRIO-003'), 'automotive buggy should trigger QNX-PRIO-003');
  assert.ok(autoRules.has('QNX-RESMGR-006'), 'automotive buggy should trigger QNX-RESMGR-006');
  assert.ok(autoRules.has('QNX-SEC-005'), 'automotive buggy should trigger QNX-SEC-005');
  assert.ok(autoRules.has('QNX-MEM-009'), 'automotive buggy should trigger QNX-MEM-009');

  const drv = C99_PRESETS.find((p) => p.id === 'driver')!;
  const drvRes = auditQnxC99(drv.buggyCode, drv.fileName);
  const drvRules = new Set(drvRes.findings.map((f) => f.ruleId));
  assert.ok(drvRules.has('QNX-DRV-007'), 'driver buggy should trigger QNX-DRV-007');
  assert.ok(drvRules.has('QNX-SEC-005'), 'driver buggy should trigger QNX-SEC-005');
  assert.ok(drvRules.has('QNX-SAFE-010'), 'driver buggy should trigger QNX-SAFE-010');
});

test('all 4 hardened QNX 8.0 C99 presets achieve 100/100 CERTIFIED', () => {
  for (const preset of C99_PRESETS) {
    const res = auditQnxC99(preset.hardenedCode, preset.fileName);
    assert.equal(
      res.findings.length,
      0,
      `${preset.fileName} hardened had unexpected findings: ${res.findings.map((f) => f.ruleId).join(', ')}`
    );
    assert.equal(res.score, 100);
    assert.equal(res.certified, true);
  }
});

test('SARIF 2.1.0 report generates valid JSON schema with findings', () => {
  const medical = C99_PRESETS[0];
  const res = auditQnxC99(medical.buggyCode, medical.fileName);
  const sarif = JSON.parse(generateSarifReport(res));
  assert.equal(sarif.version, '2.1.0');
  assert.equal(sarif.runs.length, 1);
  assert.equal(sarif.runs[0].results.length, res.findings.length);
  assert.equal(sarif.runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri, `qnx/${medical.fileName}`);
});

test('all hardened C99 modules use only authentic QNX SDP 8.0 APIs and headers', () => {
  const combined = C99_PRESETS.map((p) => p.hardenedCode).join('\n');
  const requiredTokens = [
    '<sys/neutrino.h>',
    '<sys/iofunc.h>',
    '<sys/dispatch.h>',
    '<sys/procmgr.h>',
    '<hw/inout.h>',
    'ChannelCreate(',
    'ConnectAttach(',
    'ConnectClientInfo(',
    'MsgSendv(',
    'MsgReceivev(',
    'MsgReplyv(',
    'MsgSendPulse(',
    'resmgr_attach(',
    'procmgr_ability(',
    'InterruptAttachEvent(',
    'mmap_device_io(',
    'CLOCK_MONOTONIC',
  ];
  for (const token of requiredTokens) {
    assert.ok(combined.includes(token), `Missing required QNX SDP 8.0 API/header: ${token}`);
  }
  assert.ok(!combined.includes('PROCMGR_AID_DEFAULT_DENY'), 'Non-existent macro PROCMGR_AID_DEFAULT_DENY must not appear');
  assert.ok(!combined.includes('ConnectClientInfoExt('), 'Mismatched ConnectClientInfoExt(&cinfo) signature must not appear');
});

