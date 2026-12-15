import test from 'node:test';
import assert from 'node:assert/strict';
import { C99_PRESETS } from '../data/c99Sources';
import { MKIFS_HARDENED_BUILD, QVMCONF_HARDENED } from '../data/bootHypervisorPresets';
import { HARDENED_TRACE_LOG } from '../data/tracePresets';
import { REPO_ARTIFACTS } from '../data/repoArtifacts';
import { auditQnxC99 } from './qnxAuditor';
import { parseAndLintMkifsBuild, parseAndLintQvmConf } from './bootHypervisorLinter';
import { parseQnxTrace } from './traceParser';
import {
  buildComplianceMatrix,
  evaluateSafetyRequirements,
  generateCycloneDxSbom,
  searchWorkbench,
} from './safetyCompliance';

test('buildComplianceMatrix maps buggy C99 findings to MISRA/CWE failures and passes on hardened presets', () => {
  const buggyAudits = C99_PRESETS.map((p) => auditQnxC99(p.buggyCode, p.fileName));
  const buggyMatrix = buildComplianceMatrix(buggyAudits);
  assert.equal(buggyMatrix.length, 10);
  assert.ok(buggyMatrix.some((r) => r.status === 'fail' && r.cweId === 'CWE-833'));

  const hardenedAudits = C99_PRESETS.map((p) => auditQnxC99(p.hardenedCode, p.fileName));
  const hardenedMatrix = buildComplianceMatrix(hardenedAudits);
  assert.ok(hardenedMatrix.every((r) => r.status === 'pass' && r.occurrences === 0));
});

test('evaluateSafetyRequirements verifies all 6 ISO 26262 requirements when hardened and isolated', () => {
  const hardenedAudits = C99_PRESETS.map((p) => auditQnxC99(p.hardenedCode, p.fileName));
  const reqs = evaluateSafetyRequirements({
    auditResults: hardenedAudits,
    mkifsResult: parseAndLintMkifsBuild(MKIFS_HARDENED_BUILD),
    qvmResult: parseAndLintQvmConf(QVMCONF_HARDENED),
    traceAnalysis: parseQnxTrace(HARDENED_TRACE_LOG),
    simMode: 'qnx_rt',
    medJitterUs: 92,
    roboLatencyUs: 128,
    deadlineBudgetUs: 200,
  });

  assert.equal(reqs.length, 6);
  assert.ok(reqs.every((r) => r.status === 'verified'));
});

test('generateCycloneDxSbom outputs valid CycloneDX 1.5 JSON for all repository artifacts', () => {
  const raw = generateCycloneDxSbom(REPO_ARTIFACTS, {
    projectName: 'MedDrive-Q8',
    targetArch: 'x86_64_qemu',
    deadlineBudgetUs: 200,
    strictAsilD: true,
    qnxHostPath: '/opt/qnx800/host/linux/x86_64',
    qnxTargetPath: '/opt/qnx800/target/qnx',
    telemetryRefreshMs: 50,
    accentTheme: 'silver-gold',
  });
  const parsed = JSON.parse(raw) as { bomFormat: string; components: unknown[] };
  assert.equal(parsed.bomFormat, 'CycloneDX');
  assert.equal(parsed.components.length, REPO_ARTIFACTS.length);
});

test('searchWorkbench returns matching sections, rules, requirements, artifacts, and logs', () => {
  const hardenedAudits = C99_PRESETS.map((p) => auditQnxC99(p.hardenedCode, p.fileName));
  const reqs = evaluateSafetyRequirements({
    auditResults: hardenedAudits,
    mkifsResult: parseAndLintMkifsBuild(MKIFS_HARDENED_BUILD),
    qvmResult: parseAndLintQvmConf(QVMCONF_HARDENED),
    traceAnalysis: parseQnxTrace(HARDENED_TRACE_LOG),
    simMode: 'qnx_rt',
    medJitterUs: 90,
    roboLatencyUs: 110,
    deadlineBudgetUs: 200,
  });

  const misraHits = searchWorkbench({
    query: 'MISRA',
    auditResults: hardenedAudits,
    requirements: reqs,
    events: [],
    artifacts: REPO_ARTIFACTS,
  });
  assert.ok(misraHits.some((r) => r.section === 'static-analysis'));

  const sbomHits = searchWorkbench({
    query: 'SBOM',
    auditResults: hardenedAudits,
    requirements: reqs,
    events: [],
    artifacts: REPO_ARTIFACTS,
  });
  assert.ok(sbomHits.some((r) => r.section === 'repository'));
});
