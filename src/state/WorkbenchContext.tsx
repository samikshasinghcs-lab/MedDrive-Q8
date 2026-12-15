import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  MKIFS_BUGGY_BUILD,
  MKIFS_HARDENED_BUILD,
  QVMCONF_BUGGY,
  QVMCONF_HARDENED,
} from '../data/bootHypervisorPresets';
import { C99_PRESETS } from '../data/c99Sources';
import { REPO_ARTIFACTS } from '../data/repoArtifacts';
import { BUGGY_TRACE_LOG, HARDENED_TRACE_LOG } from '../data/tracePresets';
import { parseAndLintMkifsBuild, parseAndLintQvmConf } from '../engine/bootHypervisorLinter';
import { auditQnxC99 } from '../engine/qnxAuditor';
import { createRogueAccessEvent } from '../engine/qnxKernelInspector';
import { buildComplianceMatrix, evaluateSafetyRequirements } from '../engine/safetyCompliance';
import { generateKernelEvent, stepTelemetry } from '../engine/simEngine';
import { parseQnxTrace } from '../engine/traceParser';
import { TRAUMA_CENTERS, getV2xMissionPhase } from '../engine/v2xMission';
import {
  ActiveFaults,
  AuditResult,
  BuildRunRecord,
  C99PresetFile,
  ComplianceRuleMapping,
  KernelEvent,
  MkifsParsedGraph,
  QvmParsedResult,
  RogueAccessEvent,
  SafetyRequirementItem,
  SimMode,
  TelemetryPoint,
  TraceAnalysis,
  TraumaCenterId,
  V2xSimContext,
  WorkbenchSectionId,
  WorkbenchSettings,
} from '../types/workbench';

const SETTINGS_STORAGE_KEY = 'meddrive_q8_settings_v2';
const BUFFER_LEN = 90;

const DEFAULT_SETTINGS: WorkbenchSettings = {
  projectName: 'MedDrive-Q8 Trauma Unit',
  targetArch: 'x86_64_qemu',
  deadlineBudgetUs: 200,
  strictAsilD: true,
  qnxHostPath: '/opt/qnx800/host/linux/x86_64',
  qnxTargetPath: '/opt/qnx800/target/qnx',
  telemetryRefreshMs: 55,
  accentTheme: 'silver-gold',
};

function loadSettings(): WorkbenchSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<WorkbenchSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function createInitialHistory(mode: SimMode, faults: ActiveFaults): TelemetryPoint[] {
  const arr: TelemetryPoint[] = [];
  for (let i = 0; i < BUFFER_LEN; i++) {
    arr.push(stepTelemetry(i, mode, faults));
  }
  return arr;
}

export interface WorkbenchContextValue {
  // Navigation & Breadcrumbs
  activeSection: WorkbenchSectionId;
  activeSubTab: string;
  navigateTo: (section: WorkbenchSectionId, subTab?: string, payload?: string) => void;
  setActiveSubTab: (subTab: string) => void;
  judgeTourOpen: boolean;
  setJudgeTourOpen: (open: boolean) => void;

  // Live Runtime & Fault Simulation
  mode: SimMode;
  faults: ActiveFaults;
  history: TelemetryPoint[];
  latestTelemetry: TelemetryPoint;
  events: KernelEvent[];
  v2xActive: boolean;
  centerId: TraumaCenterId;
  missionProgressPct: number;
  remainingSeconds: number;
  reroutingTicks: number;
  handleModeSwitch: (nextMode: SimMode) => void;
  toggleFault: (key: keyof ActiveFaults) => void;
  injectAllFaults: () => void;
  resetFaults: () => void;
  handleTriggerV2xDispatch: () => void;
  handleSelectTraumaCenter: (nextCenterId: TraumaCenterId) => void;

  // QNX 8.0 Kernel Inspector (pidin PI Boost & procmgr_ability Rogue Test)
  forcePiBoost: boolean;
  toggleForcePiBoost: () => void;
  rogueEvents: RogueAccessEvent[];
  simulateRogueAccess: () => void;
  clearRogueEvents: () => void;

  // Static Analysis (C99)
  selectedC99Id: C99PresetFile['id'];
  setSelectedC99Id: (id: C99PresetFile['id']) => void;
  c99Buffers: Record<C99PresetFile['id'], string>;
  updateC99Buffer: (id: C99PresetFile['id'], code: string) => void;
  hardenC99File: (id: C99PresetFile['id']) => void;
  hardenAllC99Files: () => void;
  restoreBuggyC99File: (id: C99PresetFile['id']) => void;
  allAuditResults: AuditResult[];
  complianceMatrix: ComplianceRuleMapping[];

  // Hypervisor & Boot
  buildScript: string;
  setBuildScript: (s: string) => void;
  qvmConfig: string;
  setQvmConfig: (s: string) => void;
  mkifsResult: MkifsParsedGraph;
  qvmResult: QvmParsedResult;
  hardenHypervisorAndBoot: () => void;

  // Tracing & Diagnostics
  traceText: string;
  setTraceText: (s: string) => void;
  traceAnalysis: TraceAnalysis;
  loadHardenedTrace: () => void;
  loadBuggyTrace: () => void;

  // Safety Requirements & Compliance
  safetyRequirements: SafetyRequirementItem[];
  validationPercent: number;

  // Build & Deployment
  buildHistory: BuildRunRecord[];
  isBuilding: boolean;
  triggerBuild: (profile: 'hardened-rt' | 'debug-instr') => void;

  // Repository Selection
  selectedArtifactPath: string;
  setSelectedArtifactPath: (path: string) => void;

  // Settings & Global Quick Action
  settings: WorkbenchSettings;
  updateSettings: (patch: Partial<WorkbenchSettings>) => void;
  resetSettings: () => void;
  isVerifyingAll: boolean;
  lastVerificationMsg: string | null;
  runSystemVerification: () => void;
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

const DEFAULT_SUBTABS: Record<WorkbenchSectionId, string> = {
  overview: 'executive',
  'static-analysis': 'auditor',
  hypervisor: 'mkifs',
  tracing: 'profiler',
  safety: 'compliance',
  build: 'pipeline',
  repository: 'files',
  settings: 'general',
};

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const [activeSection, setActiveSection] = useState<WorkbenchSectionId>('overview');
  const [subTabsBySection, setSubTabsBySection] = useState<Record<WorkbenchSectionId, string>>(DEFAULT_SUBTABS);
  const [judgeTourOpen, setJudgeTourOpen] = useState<boolean>(false);

  // Settings
  const [settings, setSettings] = useState<WorkbenchSettings>(loadSettings);
  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage failures
    }
  }, [settings]);

  // Live Runtime State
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

  // QNX 8.0 Kernel Inspector State
  const [forcePiBoost, setForcePiBoost] = useState<boolean>(false);
  const [rogueEvents, setRogueEvents] = useState<RogueAccessEvent[]>([]);
  const rogueSeqRef = useRef<number>(0);

  // Static Analysis Buffers
  const [selectedC99Id, setSelectedC99Id] = useState<C99PresetFile['id']>('medical');
  const [c99Buffers, setC99Buffers] = useState<Record<C99PresetFile['id'], string>>(() => ({
    medical: C99_PRESETS[0].buggyCode,
    robotics: C99_PRESETS[1].buggyCode,
    automotive: C99_PRESETS[2].buggyCode,
    driver: C99_PRESETS[3].buggyCode,
  }));

  // Hypervisor & Boot
  const [buildScript, setBuildScript] = useState<string>(MKIFS_BUGGY_BUILD);
  const [qvmConfig, setQvmConfig] = useState<string>(QVMCONF_BUGGY);

  // Trace Profiler
  const [traceText, setTraceText] = useState<string>(BUGGY_TRACE_LOG);

  // Repository Selection
  const [selectedArtifactPath, setSelectedArtifactPath] = useState<string>(REPO_ARTIFACTS[0].path);

  // Build & Deployment State
  const [isBuilding, setIsBuilding] = useState<boolean>(false);
  const [buildHistory, setBuildHistory] = useState<BuildRunRecord[]>(() => [
    {
      id: 'BLD-8042',
      timestamp: '08:14:22 UTC',
      target: 'x86_64_qemu',
      profile: 'hardened-rt',
      status: 'passed',
      durationSec: 4.8,
      ifsSizeKb: 18420,
      deployedTarget: 'qemu-system-x86_64 (vCPU 0-3)',
      logs: [
        '[qcc] Compiling medical_infusion_resmgr.c -> bin/med_infusion_mgr (-Vgcc_ntox86_64 -O2 -Wall)',
        '[qcc] Compiling robotics_1khz_gimbal.c -> bin/robo_1khz_ctrl (-Vgcc_ntox86_64 -O2 -lm)',
        '[qcc] Compiling automotive_can_gateway.c -> bin/auto_can_gw (-Vgcc_ntox86_64 -O2)',
        '[qcc] Compiling lowlevel_imu_driver.c -> bin/imu_mmio_drv (-Vgcc_ntox86_64 -O2)',
        '[mkifs] Assembling meddrive_q8.build with procnto-smp-instr -> meddrive_q8.ifs (18,420 KB)',
        '[qvm] Verified Stage-2 SMMU domain safety_dom0 & disjoint core pinning r0-1 / r2-3',
        '[deploy] Target image staged for QEMU x86_64 boot.',
      ],
    },
  ]);

  // Global Quick Verification Action State
  const [isVerifyingAll, setIsVerifyingAll] = useState<boolean>(false);
  const [lastVerificationMsg, setLastVerificationMsg] = useState<string | null>(null);

  // Refs for RAF Loop
  const tickRef = useRef<number>(BUFFER_LEN);
  const eventIdRef = useRef<number>(4);
  const simTimeRef = useRef<number>(1120);
  const modeRef = useRef<SimMode>(mode);
  const faultsRef = useRef<ActiveFaults>(faults);
  const refreshMsRef = useRef<number>(settings.telemetryRefreshMs);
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
    refreshMsRef.current = settings.telemetryRefreshMs;
  }, [settings.telemetryRefreshMs]);

  useEffect(() => {
    v2xRef.current = {
      active: v2xActive,
      centerId,
      reroutingTicks,
      phase: getV2xMissionPhase(v2xActive, missionProgressPct),
    };
    missionStateRef.current = { progressPct: missionProgressPct, centerId };
  }, [v2xActive, centerId, reroutingTicks, missionProgressPct]);

  useEffect(() => {
    let rafId = 0;
    let lastFrameTime = performance.now();
    let frameCounter = 0;

    const loop = (now: number) => {
      const elapsed = now - lastFrameTime;
      if (elapsed >= Math.max(40, refreshMsRef.current)) {
        lastFrameTime = now;
        tickRef.current += 1;
        frameCounter += 1;
        simTimeRef.current += Math.round(elapsed);

        if (v2xRef.current.active) {
          const center = TRAUMA_CENTERS[missionStateRef.current.centerId];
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

        if (frameCounter % 14 === 0) {
          eventIdRef.current += 1;
          const evt = generateKernelEvent(
            eventIdRef.current,
            simTimeRef.current,
            modeRef.current,
            faultsRef.current,
            nextPoint,
            v2xRef.current
          );
          setEvents((prev) => [evt, ...prev].slice(0, 30));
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
    setEvents((prev) => [evt, ...prev].slice(0, 30));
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
    pushImmediateEvent(mode, faults, nextCtx, true);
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
    pushImmediateEvent(mode, faults, nextCtx, v2xActive);
  };

  const toggleForcePiBoost = () => {
    const next = !forcePiBoost;
    setForcePiBoost(next);
    eventIdRef.current += 1;
    simTimeRef.current += 25;
    const evt: KernelEvent = next
      ? mode === 'qnx_rt'
        ? {
            id: eventIdRef.current,
            timestampMs: simTimeRef.current,
            subsystem: 'KERNEL',
            code: 'QNX_PI_BOOST_ELEVATED',
            detail:
              'ChannelCreate(0) elevated auto_can_gw (25r -> 63r) & lowlevel_imu_drv (58r -> 63r) for med_infusion_mgr MsgSendv()',
            severity: 'ipc',
          }
        : {
            id: eventIdRef.current,
            timestampMs: simTimeRef.current,
            subsystem: 'KERNEL',
            code: 'POSIX_PI_DISABLED_STALL',
            detail:
              'Unprotected POSIX mode: med_infusion_mgr (P63) blocked in STATE_SEND behind P25 auto_can_gw',
            severity: 'critical',
          }
      : {
          id: eventIdRef.current,
          timestampMs: simTimeRef.current,
          subsystem: 'KERNEL',
          code: 'QNX_PI_BOOST_RELEASED',
          detail: 'MsgReplyv() completed — auto_can_gw returned to base priority 25r',
          severity: 'nominal',
        };
    setEvents((prev) => [evt, ...prev].slice(0, 30));
  };

  const simulateRogueAccess = () => {
    const seq = rogueSeqRef.current;
    rogueSeqRef.current += 1;
    const rogue = createRogueAccessEvent(seq);
    setRogueEvents((prev) => [rogue, ...prev].slice(0, 8));
    eventIdRef.current += 1;
    simTimeRef.current += 20;
    const evt: KernelEvent = {
      id: eventIdRef.current,
      timestampMs: simTimeRef.current,
      subsystem: 'KERNEL',
      code: 'PROCMGR_ABILITY_DENIED',
      detail: `${rogue.errnoCode}: Blocked ${rogue.attackerProc} (${rogue.secpolType}) -> ${rogue.targetPath} [${rogue.deniedAbility} LOCKED]`,
      severity: 'warning',
    };
    setEvents((prev) => [evt, ...prev].slice(0, 30));
  };

  const clearRogueEvents = () => {
    setRogueEvents([]);
  };

  // Derived Analysis Results
  const allAuditResults = useMemo(
    () => C99_PRESETS.map((p) => auditQnxC99(c99Buffers[p.id], p.fileName)),
    [c99Buffers]
  );

  const complianceMatrix = useMemo(() => buildComplianceMatrix(allAuditResults), [allAuditResults]);
  const mkifsResult = useMemo(() => parseAndLintMkifsBuild(buildScript), [buildScript]);
  const qvmResult = useMemo(() => parseAndLintQvmConf(qvmConfig), [qvmConfig]);
  const traceAnalysis = useMemo(() => parseQnxTrace(traceText), [traceText]);
  const latestTelemetry = history[history.length - 1];

  const safetyRequirements = useMemo(
    () =>
      evaluateSafetyRequirements({
        auditResults: allAuditResults,
        mkifsResult,
        qvmResult,
        traceAnalysis,
        simMode: mode,
        medJitterUs: latestTelemetry.medJitterUs,
        roboLatencyUs: latestTelemetry.roboLatencyUs,
        deadlineBudgetUs: settings.deadlineBudgetUs,
      }),
    [
      allAuditResults,
      mkifsResult,
      qvmResult,
      traceAnalysis,
      mode,
      latestTelemetry.medJitterUs,
      latestTelemetry.roboLatencyUs,
      settings.deadlineBudgetUs,
    ]
  );

  const validationPercent = useMemo(() => {
    const verified = safetyRequirements.filter((r) => r.status === 'verified').length;
    return Math.round((verified / safetyRequirements.length) * 100);
  }, [safetyRequirements]);

  const navigateTo = (section: WorkbenchSectionId, subTab?: string, payload?: string) => {
    setActiveSection(section);
    if (subTab) {
      setSubTabsBySection((prev) => ({ ...prev, [section]: subTab }));
    }
    if (section === 'repository' && payload) {
      setSelectedArtifactPath(payload);
    }
    if (section === 'static-analysis' && payload) {
      const match = C99_PRESETS.find((p) => p.id === payload || p.fileName === payload);
      if (match) setSelectedC99Id(match.id);
    }
  };

  const setActiveSubTab = (subTab: string) => {
    setSubTabsBySection((prev) => ({ ...prev, [activeSection]: subTab }));
  };

  const updateC99Buffer = (id: C99PresetFile['id'], code: string) => {
    setC99Buffers((prev) => ({ ...prev, [id]: code }));
  };

  const hardenC99File = (id: C99PresetFile['id']) => {
    const preset = C99_PRESETS.find((p) => p.id === id);
    if (preset) {
      setC99Buffers((prev) => ({ ...prev, [id]: preset.hardenedCode }));
    }
  };

  const hardenAllC99Files = () => {
    setC99Buffers({
      medical: C99_PRESETS[0].hardenedCode,
      robotics: C99_PRESETS[1].hardenedCode,
      automotive: C99_PRESETS[2].hardenedCode,
      driver: C99_PRESETS[3].hardenedCode,
    });
  };

  const restoreBuggyC99File = (id: C99PresetFile['id']) => {
    const preset = C99_PRESETS.find((p) => p.id === id);
    if (preset) {
      setC99Buffers((prev) => ({ ...prev, [id]: preset.buggyCode }));
    }
  };

  const hardenHypervisorAndBoot = () => {
    setBuildScript(MKIFS_HARDENED_BUILD);
    setQvmConfig(QVMCONF_HARDENED);
  };

  const triggerBuild = (profile: 'hardened-rt' | 'debug-instr') => {
    if (isBuilding) return;
    setIsBuilding(true);
    const runId = `BLD-${8043 + buildHistory.length}`;
    const archLabel =
      settings.targetArch === 'aarch64le_rpi5' ? 'gcc_ntoaarch64le' : 'gcc_ntox86_64';
    const targetName =
      settings.targetArch === 'aarch64le_rpi5'
        ? 'Raspberry Pi 5 (Cortex-A76 aarch64le)'
        : 'qemu-system-x86_64 (vCPU 0-3)';

    window.setTimeout(() => {
      const staticErrors = allAuditResults.reduce((acc, a) => acc + a.counts.critical, 0);
      const passed = !(settings.strictAsilD && staticErrors > 0 && profile === 'hardened-rt');
      const nowStr = new Date().toISOString().slice(11, 19) + ' UTC';
      const newRecord: BuildRunRecord = {
        id: runId,
        timestamp: nowStr,
        target: settings.targetArch,
        profile,
        status: passed ? 'passed' : 'failed',
        durationSec: profile === 'hardened-rt' ? 4.4 : 3.9,
        ifsSizeKb: settings.targetArch === 'aarch64le_rpi5' ? 19140 : 18420,
        deployedTarget: targetName,
        logs: passed
          ? [
              `[env] QNX_HOST=${settings.qnxHostPath} · QNX_TARGET=${settings.qnxTargetPath}`,
              `[qcc] Cross-compiling 4 C99 modules (-V${archLabel} -O2 -I./qnx/include)`,
              `[qnx-lens] Static check complete · strictAsilD=${String(settings.strictAsilD)}`,
              `[mkifs] Built meddrive_q8.ifs (${mkifsResult.kernelBinary}) · score=${mkifsResult.score}/100`,
              `[qvm] Validated hypervisor partition table · isolation=${qvmResult.isolationEnforced ? 'ENFORCED' : 'DRAFT'}`,
              `[deploy] Staged image to ${targetName}`,
            ]
          : [
              `[env] QNX_HOST=${settings.qnxHostPath} · QNX_TARGET=${settings.qnxTargetPath}`,
              `[qnx-lens] BLOCKED: ${staticErrors} critical static safety violations under strict ASIL-D gate.`,
              `[hint] Apply 1-Click QNX 8.0 Hardening in Static Analysis or run debug-instr profile.`,
            ],
      };
      setBuildHistory((prev) => [newRecord, ...prev].slice(0, 8));
      setIsBuilding(false);
    }, 450);
  };

  const runSystemVerification = () => {
    if (isVerifyingAll) return;
    setIsVerifyingAll(true);
    window.setTimeout(() => {
      const verified = safetyRequirements.filter((r) => r.status === 'verified').length;
      setLastVerificationMsg(
        `Safety check complete: ${verified}/${safetyRequirements.length} ISO 26262 gates verified`
      );
      setIsVerifyingAll(false);
      window.setTimeout(() => setLastVerificationMsg(null), 4000);
    }, 350);
  };

  const value: WorkbenchContextValue = {
    activeSection,
    activeSubTab: subTabsBySection[activeSection],
    navigateTo,
    setActiveSubTab,
    judgeTourOpen,
    setJudgeTourOpen,
    mode,
    faults,
    history,
    latestTelemetry,
    events,
    v2xActive,
    centerId,
    missionProgressPct,
    remainingSeconds,
    reroutingTicks,
    handleModeSwitch,
    toggleFault,
    injectAllFaults,
    resetFaults,
    handleTriggerV2xDispatch,
    handleSelectTraumaCenter,
    forcePiBoost,
    toggleForcePiBoost,
    rogueEvents,
    simulateRogueAccess,
    clearRogueEvents,
    selectedC99Id,
    setSelectedC99Id,
    c99Buffers,
    updateC99Buffer,
    hardenC99File,
    hardenAllC99Files,
    restoreBuggyC99File,
    allAuditResults,
    complianceMatrix,
    buildScript,
    setBuildScript,
    qvmConfig,
    setQvmConfig,
    mkifsResult,
    qvmResult,
    hardenHypervisorAndBoot,
    traceText,
    setTraceText,
    traceAnalysis,
    loadHardenedTrace: () => setTraceText(HARDENED_TRACE_LOG),
    loadBuggyTrace: () => setTraceText(BUGGY_TRACE_LOG),
    safetyRequirements,
    validationPercent,
    buildHistory,
    isBuilding,
    triggerBuild,
    selectedArtifactPath,
    setSelectedArtifactPath,
    settings,
    updateSettings: (patch) => setSettings((prev) => ({ ...prev, ...patch })),
    resetSettings: () => setSettings(DEFAULT_SETTINGS),
    isVerifyingAll,
    lastVerificationMsg,
    runSystemVerification,
  };

  return <WorkbenchContext.Provider value={value}>{children}</WorkbenchContext.Provider>;
}

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) {
    throw new Error('useWorkbench must be used inside WorkbenchProvider');
  }
  return ctx;
}
