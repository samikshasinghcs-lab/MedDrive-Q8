export type WorkbenchTabId =
  | 'mission'
  | 'auditor'
  | 'hypervisor'
  | 'profiler'
  | 'codelab'
  | 'exporter';

export type SimMode = 'unprotected' | 'qnx_rt';

export interface ActiveFaults {
  canFlood: boolean;
  roadShock: boolean;
  arrhythmia: boolean;
  adasSpike: boolean;
}

export type TraumaCenterId = 'st_jude' | 'metro_general';

export type V2xMissionPhase =
  | 'STANDBY'
  | 'CRASH DETECTED (V2X CAM/BSM)'
  | 'EN ROUTE: ACTIVE STABILIZATION'
  | 'TRAUMA ER TELEMETRY HANDOFF';

export interface V2xSimContext {
  active: boolean;
  centerId: TraumaCenterId;
  reroutingTicks: number;
  phase: V2xMissionPhase;
}

export interface KernelEvent {
  id: number;
  timestampMs: number;
  subsystem: 'MEDICAL' | 'ROBOTICS' | 'AUTO' | 'HYPERVISOR' | 'KERNEL' | 'V2X';
  code: string;
  detail: string;
  severity: 'nominal' | 'warning' | 'critical' | 'ipc';
}

export interface TelemetryPoint {
  t: number;
  ecg: number;
  rollErr: number;
  pitchErr: number;
  yawErr: number;
  medJitterUs: number;
  roboLatencyUs: number;
  canMsgRate: number;
  adasCpuPct: number;
}

export type AuditSeverity = 'critical' | 'high' | 'medium';

export interface AuditFinding {
  ruleId: string;
  title: string;
  severity: AuditSeverity;
  line: number;
  snippet: string;
  rationale: string;
  recommendation: string;
}

export interface AuditResult {
  fileName: string;
  score: number;
  certified: boolean;
  findings: AuditFinding[];
  counts: {
    critical: number;
    high: number;
    medium: number;
  };
}

export interface C99PresetFile {
  id: 'medical' | 'robotics' | 'automotive' | 'driver';
  fileName: string;
  domain: string;
  priority: string;
  summary: string;
  buggyCode: string;
  hardenedCode: string;
}

export interface MkifsDiagnostic {
  id: string;
  severity: 'error' | 'warning';
  line: number;
  message: string;
  fix: string;
}

export interface MkifsParsedGraph {
  virtualTarget: string;
  kernelBinary: string;
  instrumentedKernel: boolean;
  libraries: Array<{ name: string; present: boolean; required: boolean }>;
  binaries: Array<{ name: string; perms: string; insecure: boolean }>;
  startupCommands: string[];
  diagnostics: MkifsDiagnostic[];
  score: number;
}

export interface QvmDiagnostic {
  id: string;
  severity: 'error' | 'warning';
  line: number;
  message: string;
  fix: string;
}

export interface QvmGuestSummary {
  name: string;
  role: 'safety' | 'adas';
  vcpus: number[];
  pinned: boolean;
  ramMb: number;
  passThroughs: Array<{ name: string; isolated: boolean }>;
  shmemFlags: string;
  shmemSafe: boolean;
}

export interface QvmParsedResult {
  guests: QvmGuestSummary[];
  diagnostics: QvmDiagnostic[];
  score: number;
  isolationEnforced: boolean;
}

export interface TraceBlock {
  id: string;
  thread: 'med_infusion_mgr' | 'robo_1khz_ctrl' | 'auto_can_gw' | 'adas_ai_guest';
  state: 'THRUNNING' | 'THREADY' | 'THREPLY' | 'INT_ENTR' | 'BLOCKED';
  startUs: number;
  endUs: number;
  durationUs: number;
  eventLabel: string;
  ipcLatencyUs?: number;
  priority: number;
  cpu: number;
}

export interface TraceAnalysis {
  p50Us: number;
  p95Us: number;
  p99Us: number;
  maxUs: number;
  contextSwitches: number;
  deadlineMisses: number;
  totalDurationUs: number;
  ipcSamplesUs: number[];
  blocks: TraceBlock[];
  parsedEventsCount: number;
}

export interface CodelabStep {
  id: number;
  title: string;
  subtitle: string;
  durationMin: number;
  domainTag: string;
  objectives: string[];
  commands: Array<{ label: string; code: string }>;
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface RepoArtifact {
  path: string;
  category: 'QNX C99 Modules' | 'Open-Source Library' | 'Build & Hypervisor' | 'Host CLI & Docs';
  language: 'c' | 'makefile' | 'qnx' | 'bash' | 'javascript' | 'markdown' | 'text';
  description: string;
  content: string;
}
