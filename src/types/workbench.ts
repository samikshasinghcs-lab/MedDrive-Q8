export type WorkbenchSectionId =
  | 'overview'
  | 'static-analysis'
  | 'hypervisor'
  | 'tracing'
  | 'safety'
  | 'build'
  | 'repository'
  | 'settings';

export type WorkbenchTabId = WorkbenchSectionId;

export type TargetArch = 'x86_64_qemu' | 'aarch64le_rpi5';

export type AccentTheme = 'silver-gold' | 'pure-silver';

export interface WorkbenchSettings {
  projectName: string;
  targetArch: TargetArch;
  deadlineBudgetUs: number;
  strictAsilD: boolean;
  qnxHostPath: string;
  qnxTargetPath: string;
  telemetryRefreshMs: number;
  accentTheme: AccentTheme;
}

export interface BuildRunRecord {
  id: string;
  timestamp: string;
  target: TargetArch;
  profile: 'hardened-rt' | 'debug-instr';
  status: 'idle' | 'running' | 'passed' | 'failed';
  durationSec: number;
  ifsSizeKb: number;
  deployedTarget: string;
  logs: string[];
}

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
  sloggerConfigured: boolean;
  secpolTags: string[];
  libraries: Array<{ name: string; present: boolean; required: boolean }>;
  binaries: Array<{ name: string; perms: string; insecure: boolean; secpolType?: string }>;
  startupCommands: string[];
  diagnostics: MkifsDiagnostic[];
  score: number;
}

export type QnxThreadState =
  | 'STATE_RUNNING'
  | 'STATE_RECEIVE'
  | 'STATE_REPLY'
  | 'STATE_SEND'
  | 'STATE_INTR';

export interface QnxPidinThread {
  pid: number;
  tid: number;
  process: string;
  secpolType: string;
  basePriority: number;
  effectivePriority: number;
  piBoosted: boolean;
  piBoostSource?: string;
  cpu: number;
  state: QnxThreadState;
  ipcChannel: string;
  lastSyscall: string;
}

export interface QnxAbilityRule {
  ability: string;
  domain: 'ROOT' | 'NONROOT' | 'CUSTOM';
  policy: string;
  locked: boolean;
  status: 'DENIED' | 'ALLOWED' | 'ENFORCED';
  lastBlockedAttempt?: string;
}

export interface RogueAccessEvent {
  id: number;
  timestamp: string;
  attackerProc: string;
  attackerUid: number;
  secpolType: string;
  targetPath: string;
  syscall: string;
  errnoCode: 'EPERM' | 'EACCES';
  deniedAbility: string;
  summary: string;
}

export interface QnxTechVerificationRow {
  capability: string;
  qnxApis: string;
  artifactPath: string;
  lineRange: string;
  verificationTarget: {
    section: WorkbenchSectionId;
    subTab?: string;
    payload?: string;
  };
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
  codeDiff?: {
    title: string;
    diff: string;
  };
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

export interface ComplianceRuleMapping {
  qnxRuleId: string;
  misraId: string;
  cweId: string;
  category: string;
  title: string;
  status: 'pass' | 'fail';
  occurrences: number;
  affectedFiles: string[];
}

export interface SafetyRequirementItem {
  id: string;
  standard: string;
  asil: 'ASIL-D' | 'ASIL-C' | 'QM';
  title: string;
  verificationSource: string;
  section: WorkbenchSectionId;
  subTab?: string;
  status: 'verified' | 'action-required' | 'violation';
  evidence: string;
}

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  kind: 'Section' | 'Module' | 'Rule' | 'Requirement' | 'Log' | 'Artifact' | 'Setting';
  section: WorkbenchSectionId;
  subTab?: string;
  payload?: string;
}
