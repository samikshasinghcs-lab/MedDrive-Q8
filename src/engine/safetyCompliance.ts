import {
  AuditResult,
  ComplianceRuleMapping,
  KernelEvent,
  MkifsParsedGraph,
  QvmParsedResult,
  RepoArtifact,
  SafetyRequirementItem,
  SearchResultItem,
  SimMode,
  TraceAnalysis,
  WorkbenchSettings,
} from '../types/workbench';

const RULE_STANDARDS_MAP: Array<{
  qnxRuleId: string;
  misraId: string;
  cweId: string;
  category: string;
  title: string;
}> = [
  {
    qnxRuleId: 'QNX-IPC-001',
    misraId: 'MISRA-C:2012 Dir 4.1',
    cweId: 'CWE-833',
    category: 'IPC Determinism',
    title: 'MsgReceive without MsgReply/MsgError deadlock prevention',
  },
  {
    qnxRuleId: 'QNX-PRIO-002',
    misraId: 'MISRA-C:2012 Rule 22.1',
    cweId: 'CWE-662',
    category: 'Concurrency & Scheduling',
    title: 'Mutex PTHREAD_PRIO_INHERIT priority inversion guard',
  },
  {
    qnxRuleId: 'QNX-PRIO-003',
    misraId: 'MISRA-C:2012 Dir 4.11',
    cweId: 'CWE-821',
    category: 'Concurrency & Scheduling',
    title: 'ChannelCreate priority inheritance (_NTO_CHF_FIXED_PRIORITY ban)',
  },
  {
    qnxRuleId: 'QNX-ISR-004',
    misraId: 'MISRA-C:2012 Rule 21.6',
    cweId: 'CWE-479',
    category: 'Interrupt Safety',
    title: 'Async-signal-safe ISR via InterruptAttachEvent',
  },
  {
    qnxRuleId: 'QNX-RT-005',
    misraId: 'MISRA-C:2012 Rule 21.3',
    cweId: 'CWE-400',
    category: 'Real-Time Memory',
    title: 'Zero dynamic heap allocation (malloc/calloc) in control loops',
  },
  {
    qnxRuleId: 'QNX-TIME-006',
    misraId: 'MISRA-C:2012 Dir 4.14',
    cweId: 'CWE-367',
    category: 'Monotonic Timing',
    title: 'CLOCK_MONOTONIC timers instead of CLOCK_REALTIME/sleep',
  },
  {
    qnxRuleId: 'QNX-SEC-007',
    misraId: 'MISRA-C:2012 Dir 4.1',
    cweId: 'CWE-250',
    category: 'Least Privilege',
    title: 'procmgr_ability() privilege drop after hardware init',
  },
  {
    qnxRuleId: 'QNX-DRV-008',
    misraId: 'MISRA-C:2012 Rule 11.4',
    cweId: 'CWE-252',
    category: 'Hardware MMIO',
    title: 'ThreadCtl(_NTO_TCTL_IO) and MAP_DEVICE_FAILED validation',
  },
  {
    qnxRuleId: 'QNX-MEM-009',
    misraId: 'MISRA-C:2012 Rule 21.17',
    cweId: 'CWE-120',
    category: 'Memory Safety',
    title: 'Bounded string operations (no strcpy/sprintf/gets)',
  },
  {
    qnxRuleId: 'QNX-IPC-010',
    misraId: 'MISRA-C:2012 Rule 17.7',
    cweId: 'CWE-252',
    category: 'IPC Determinism',
    title: 'Pulse message payload validation (rcvid == 0 handling)',
  },
];

export function buildComplianceMatrix(auditResults: AuditResult[]): ComplianceRuleMapping[] {
  return RULE_STANDARDS_MAP.map((meta) => {
    const affectedFiles: string[] = [];
    let occurrences = 0;

    for (const res of auditResults) {
      const hits = res.findings.filter((f) => f.ruleId === meta.qnxRuleId);
      if (hits.length > 0) {
        occurrences += hits.length;
        affectedFiles.push(res.fileName);
      }
    }

    return {
      ...meta,
      status: occurrences === 0 ? 'pass' : 'fail',
      occurrences,
      affectedFiles,
    };
  });
}

export function evaluateSafetyRequirements(params: {
  auditResults: AuditResult[];
  mkifsResult: MkifsParsedGraph;
  qvmResult: QvmParsedResult;
  traceAnalysis: TraceAnalysis;
  simMode: SimMode;
  medJitterUs: number;
  roboLatencyUs: number;
  deadlineBudgetUs: number;
}): SafetyRequirementItem[] {
  const {
    auditResults,
    mkifsResult,
    qvmResult,
    traceAnalysis,
    simMode,
    medJitterUs,
    roboLatencyUs,
    deadlineBudgetUs,
  } = params;

  const medAudit = auditResults.find((a) => a.fileName.includes('medical'));
  const drvAudit = auditResults.find((a) => a.fileName.includes('imu'));
  const totalStaticViolations = auditResults.reduce((acc, a) => acc + a.findings.length, 0);
  const runtimeSafe =
    simMode === 'qnx_rt' && medJitterUs <= deadlineBudgetUs && roboLatencyUs <= deadlineBudgetUs;

  return [
    {
      id: 'REQ-MED-01',
      standard: 'ISO 26262-6 / IEC 62304',
      asil: 'ASIL-D',
      title: `Medical ECG/Infusion loop jitter strictly < ${deadlineBudgetUs} µs under load`,
      verificationSource: 'Runtime Simulator & Priority 63 Governor',
      section: 'overview',
      subTab: 'telemetry',
      status: runtimeSafe ? 'verified' : 'violation',
      evidence: runtimeSafe
        ? `QNX Hard-RT active · Medical ${medJitterUs} µs · Robotics ${roboLatencyUs} µs`
        : `Deadline violation: Medical ${medJitterUs.toLocaleString()} µs / Robotics ${roboLatencyUs.toLocaleString()} µs`,
    },
    {
      id: 'REQ-HYP-02',
      standard: 'ISO 26262-6 §7.4.10 (FFI)',
      asil: 'ASIL-D',
      title: 'Freedom from Interference: Disjoint vCPUs (r0-r1 vs r2-r3) & read-only ADAS shmem',
      verificationSource: 'QNX Hypervisor .qvmconf Auditor',
      section: 'hypervisor',
      subTab: 'qvmconf',
      status: qvmResult.isolationEnforced ? 'verified' : 'action-required',
      evidence: qvmResult.isolationEnforced
        ? `100/100 Hypervisor score · SMMU safety_dom0 & RO telemetry enforced`
        : `${qvmResult.diagnostics.length} partitioning defects detected (${qvmResult.score}/100)`,
    },
    {
      id: 'REQ-STATIC-03',
      standard: 'ISO 26262-6 Table 1 / MISRA-C:2012',
      asil: 'ASIL-D',
      title: 'Zero critical/high QNX IPC, priority inversion, ISR, or dynamic memory defects',
      verificationSource: 'qnx-lens 10-Rule C99 Static Auditor',
      section: 'static-analysis',
      subTab: 'auditor',
      status: totalStaticViolations === 0 ? 'verified' : 'action-required',
      evidence:
        totalStaticViolations === 0
          ? `All ${auditResults.length} C99 modules 100/100 CERTIFIED`
          : `${totalStaticViolations} violations across ${auditResults.filter((a) => !a.certified).length}/${auditResults.length} C99 modules (Medical: ${medAudit?.score ?? 0}/100)`,
    },
    {
      id: 'REQ-TRACE-04',
      standard: 'ISO 26262-6 §9 (Timing Verification)',
      asil: 'ASIL-C',
      title: 'Kernel traceprinter P99 IPC round-trip <= 200 µs with zero deadline misses',
      verificationSource: 'traceprinter Latency & Jitter Profiler',
      section: 'tracing',
      subTab: 'profiler',
      status:
        traceAnalysis.deadlineMisses === 0 && traceAnalysis.p99Us <= deadlineBudgetUs
          ? 'verified'
          : 'action-required',
      evidence: `P99: ${traceAnalysis.p99Us.toLocaleString()} µs · Max: ${traceAnalysis.maxUs.toLocaleString()} µs · Misses: ${traceAnalysis.deadlineMisses}`,
    },
    {
      id: 'REQ-BOOT-05',
      standard: 'ISO 26262-8 / Least Privilege',
      asil: 'ASIL-C',
      title: 'Instrumented procnto-smp-instr kernel, required shared libs, and 0550 IFS permissions',
      verificationSource: 'mkifs .build Validator',
      section: 'hypervisor',
      subTab: 'mkifs',
      status: mkifsResult.score === 100 ? 'verified' : 'action-required',
      evidence:
        mkifsResult.score === 100
          ? `100/100 IFS validated · ${mkifsResult.kernelBinary}`
          : `${mkifsResult.diagnostics.length} IFS buildfile issues (${mkifsResult.score}/100)`,
    },
    {
      id: 'REQ-DRV-06',
      standard: 'ISO 26262-5 / Hardware Interface',
      asil: 'ASIL-D',
      title: '6-DOF IMU MMIO driver checks MAP_DEVICE_FAILED and drops privileges',
      verificationSource: 'lowlevel_imu_driver.c Static Audit',
      section: 'static-analysis',
      subTab: 'auditor',
      status: drvAudit?.certified ? 'verified' : 'action-required',
      evidence: drvAudit?.certified
        ? '100/100 CERTIFIED · InterruptAttachEvent & procmgr_ability verified'
        : `Pending hardening (${drvAudit?.score ?? 0}/100 · ${drvAudit?.findings.length ?? 0} findings)`,
    },
  ];
}

export function generateCycloneDxSbom(
  artifacts: RepoArtifact[],
  settings: WorkbenchSettings
): string {
  const sbom = {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    version: 1,
    metadata: {
      timestamp: '2026-12-15T08:00:00Z',
      component: {
        type: 'application',
        name: settings.projectName,
        version: '8.0.0-qnx',
        description:
          'Mixed-Criticality Medical, Robotics & Automotive Safety Workbench for QNX SDP 8.0 & QNX Hypervisor',
        licenses: [{ license: { id: 'MIT' } }],
      },
      properties: [
        { name: 'qnx.sdp.version', value: '8.0' },
        { name: 'qnx.target.arch', value: settings.targetArch },
        { name: 'safety.deadline.budget_us', value: String(settings.deadlineBudgetUs) },
        { name: 'safety.asil.target', value: settings.strictAsilD ? 'ASIL-D' : 'ASIL-C' },
      ],
    },
    components: artifacts.map((art, index) => ({
      type: art.category === 'Open-Source Library' ? 'library' : 'file',
      'bom-ref': `meddrive-q8-comp-${index + 1}`,
      name: art.path,
      version: '1.0.0',
      group: art.category,
      description: art.description,
      licenses: [{ license: { id: 'MIT' } }],
      properties: [
        { name: 'language', value: art.language },
        { name: 'bytes', value: String(art.content.length) },
      ],
    })),
  };

  return JSON.stringify(sbom, null, 2);
}

export function searchWorkbench(params: {
  query: string;
  auditResults: AuditResult[];
  requirements: SafetyRequirementItem[];
  events: KernelEvent[];
  artifacts: RepoArtifact[];
}): SearchResultItem[] {
  const q = params.query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  const staticDestinations: SearchResultItem[] = [
    {
      id: 'sec-overview',
      title: 'Overview — Executive Safety Dashboard',
      subtitle: 'System health, active target, validation progress, critical alerts',
      kind: 'Section',
      section: 'overview',
      subTab: 'executive',
    },
    {
      id: 'sec-telemetry',
      title: 'Overview — Live Telemetry & Fault-Injection Simulator',
      subtitle: 'ECG, 1 kHz robotics arm, CAN-bus, V2X crash dispatch & hypervisor toggle',
      kind: 'Module',
      section: 'overview',
      subTab: 'telemetry',
    },
    {
      id: 'sec-internals',
      title: 'Overview — QNX 8.0 Kernel Inspector (pidin & procmgr_ability)',
      subtitle: 'Live Neutrino thread states, Priority Inheritance MsgSendv boost, secpol & rogue access block',
      kind: 'Module',
      section: 'overview',
      subTab: 'internals',
    },
    {
      id: 'sec-tech-matrix',
      title: 'Repository — QNX-Specific Technologies Verification Table',
      subtitle: 'Maps Native IPC, Resource Managers, procmgr_ability, InterruptAttachEvent, mkifs, qvm, tracelogger to exact lines',
      kind: 'Module',
      section: 'repository',
      subTab: 'tech-matrix',
    },
    {
      id: 'sec-static-auditor',
      title: 'Static Analysis — QNX C99 Auditor (qnx-lens)',
      subtitle: '10-rule live C99 editor, 1-click hardening, SARIF 2.1.0 export',
      kind: 'Section',
      section: 'static-analysis',
      subTab: 'auditor',
    },
    {
      id: 'sec-static-misra',
      title: 'Static Analysis — MISRA-C:2012 & CWE Checks',
      subtitle: 'Compliance rule matrix mapped to live C99 audit findings',
      kind: 'Module',
      section: 'static-analysis',
      subTab: 'compliance',
    },
    {
      id: 'sec-hypervisor-mkifs',
      title: 'Hypervisor — mkifs Boot Image Builder & Validator',
      subtitle: 'IFS boot dependency graph, procnto-smp-instr, shared library checks',
      kind: 'Section',
      section: 'hypervisor',
      subTab: 'mkifs',
    },
    {
      id: 'sec-hypervisor-qvm',
      title: 'Hypervisor — Partitions & Isolation (.qvmconf Auditor)',
      subtitle: '4-core SoC vCPU pinning (r0-r1 vs r2-r3), SMMU, shmem isolation',
      kind: 'Module',
      section: 'hypervisor',
      subTab: 'qvmconf',
    },
    {
      id: 'sec-tracing-profiler',
      title: 'Tracing & Diagnostics — traceprinter Latency Profiler',
      subtitle: 'Microsecond Gantt timeline, P99 IPC RTT, priority inversion detector',
      kind: 'Section',
      section: 'tracing',
      subTab: 'profiler',
    },
    {
      id: 'sec-tracing-logs',
      title: 'Tracing & Diagnostics — Live Kernel Event Logs & Debugger',
      subtitle: 'Filterable real-time Neutrino kernel events and subsystem console',
      kind: 'Module',
      section: 'tracing',
      subTab: 'logs',
    },
    {
      id: 'sec-safety-iso',
      title: 'Safety & Validation — ISO 26262 & ASIL-D Compliance',
      subtitle: 'Safety requirements traceability matrix and validation report export',
      kind: 'Section',
      section: 'safety',
      subTab: 'compliance',
    },
    {
      id: 'sec-safety-codelab',
      title: 'Safety & Validation — 5-Step QNX Validation Codelab',
      subtitle: 'Hands-on QEMU & RPi5 verification steps with knowledge checks',
      kind: 'Module',
      section: 'safety',
      subTab: 'codelab',
    },
    {
      id: 'sec-build',
      title: 'Build & Deployment — Target Build & Execution',
      subtitle: 'Configure x86_64/RPi5 toolchain, run qcc/mkifs build, verify deployment',
      kind: 'Section',
      section: 'build',
    },
    {
      id: 'sec-repo',
      title: 'Repository & Export — Artifacts, Host CLI & CycloneDX SBOM',
      subtitle: '12 QNX C99 modules, libq8safe.h, Makefile, SBOM & validation reports',
      kind: 'Section',
      section: 'repository',
      subTab: 'files',
    },
    {
      id: 'sec-repo-sbom',
      title: 'Repository & Export — SBOM & Compliance Reports',
      subtitle: 'Export CycloneDX 1.5 SBOM, SARIF 2.1.0, and ISO 26262 reports',
      kind: 'Module',
      section: 'repository',
      subTab: 'sbom',
    },
    {
      id: 'sec-settings',
      title: 'Settings — Project, Toolchain Environment & Preferences',
      subtitle: 'Target arch, deadline budget (µs), QNX_HOST/QNX_TARGET paths, theme',
      kind: 'Setting',
      section: 'settings',
    },
  ];

  for (const item of staticDestinations) {
    if (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q)
    ) {
      results.push(item);
    }
  }

  for (const rule of RULE_STANDARDS_MAP) {
    if (
      rule.qnxRuleId.toLowerCase().includes(q) ||
      rule.misraId.toLowerCase().includes(q) ||
      rule.cweId.toLowerCase().includes(q) ||
      rule.title.toLowerCase().includes(q)
    ) {
      results.push({
        id: `rule-${rule.qnxRuleId}`,
        title: `${rule.qnxRuleId} · ${rule.misraId} / ${rule.cweId}`,
        subtitle: rule.title,
        kind: 'Rule',
        section: 'static-analysis',
        subTab: 'compliance',
      });
    }
  }

  for (const req of params.requirements) {
    if (
      req.id.toLowerCase().includes(q) ||
      req.title.toLowerCase().includes(q) ||
      req.standard.toLowerCase().includes(q) ||
      req.asil.toLowerCase().includes(q)
    ) {
      results.push({
        id: `req-${req.id}`,
        title: `${req.id} (${req.asil}) — ${req.title}`,
        subtitle: `${req.standard} · ${req.evidence}`,
        kind: 'Requirement',
        section: 'safety',
        subTab: 'compliance',
      });
    }
  }

  for (const art of params.artifacts) {
    if (
      art.path.toLowerCase().includes(q) ||
      art.description.toLowerCase().includes(q)
    ) {
      results.push({
        id: `art-${art.path}`,
        title: art.path,
        subtitle: `${art.category} · ${art.description}`,
        kind: 'Artifact',
        section: 'repository',
        subTab: 'files',
        payload: art.path,
      });
    }
  }

  for (const ev of params.events.slice(0, 8)) {
    if (
      ev.code.toLowerCase().includes(q) ||
      ev.detail.toLowerCase().includes(q) ||
      ev.subsystem.toLowerCase().includes(q)
    ) {
      results.push({
        id: `log-${ev.id}`,
        title: `${ev.code} (${ev.subsystem})`,
        subtitle: ev.detail,
        kind: 'Log',
        section: 'tracing',
        subTab: 'logs',
      });
    }
  }

  return results.slice(0, 12);
}
