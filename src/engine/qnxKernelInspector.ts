import {
  ActiveFaults,
  QnxAbilityRule,
  QnxPidinThread,
  RogueAccessEvent,
  SimMode,
} from '../types/workbench';

export interface KernelInspectorSnapshot {
  threads: QnxPidinThread[];
  abilities: QnxAbilityRule[];
  piElevationActive: boolean;
  piSummary: string;
}

const ROGUE_SCENARIOS: Array<Omit<RogueAccessEvent, 'id' | 'timestamp'>> = [
  {
    attackerProc: 'adas_vision_node',
    attackerUid: 100,
    secpolType: 'adas_vm_t',
    targetPath: '/dev/meddrive_infusion',
    syscall: 'write(fd, &override_rate_120ml, 24)',
    errnoCode: 'EPERM',
    deniedAbility: 'meddrive/infusion_override',
    summary:
      'Blocked unauthorized infusion rate write from non-medical secpol type adas_vm_t (missing custom capability meddrive/infusion_override).',
  },
  {
    attackerProc: 'untrusted_diag_cli',
    attackerUid: 1000,
    secpolType: 'diag_unpriv_t',
    targetPath: '/dev/meddrive_infusion',
    syscall: 'devctl(fd, DCMD_INFUSION_SET_RATE, ...)',
    errnoCode: 'EACCES',
    deniedAbility: 'PROCMGR_AID_MEM_PHYS',
    summary:
      'Kernel rejected privileged devctl & physical memory mapping attempt: PROCMGR_AID_MEM_PHYS is permanently locked (PROCMGR_AOP_LOCK).',
  },
  {
    attackerProc: 'can_fuzz_probe',
    attackerUid: 100,
    secpolType: 'can_gw_t',
    targetPath: '/dev/robo_gimbal',
    syscall: 'mmap_device_io(0x100, 0xFE204000)',
    errnoCode: 'EPERM',
    deniedAbility: 'PROCMGR_AID_IO',
    summary:
      'Rejected direct IMU MMIO register access: PROCMGR_AID_IO denied and locked via procmgr_ability() after init.',
  },
];

export function computeQnxKernelSnapshot(params: {
  tick: number;
  mode: SimMode;
  faults: ActiveFaults;
  forcePiBoost: boolean;
  rogueEvents: RogueAccessEvent[];
}): KernelInspectorSnapshot {
  const { tick, mode, faults, forcePiBoost, rogueEvents } = params;
  const phase = tick % 6;

  // Priority inheritance triggers automatically during arrhythmia/CAN traffic or manual trigger
  const highPrioIpcActive =
    forcePiBoost || faults.arrhythmia || faults.canFlood || phase === 1 || phase === 4;
  const piElevationActive = mode === 'qnx_rt' && highPrioIpcActive;

  const lastBlockedByAbility = new Map<string, string>();
  for (const ev of rogueEvents) {
    if (!lastBlockedByAbility.has(ev.deniedAbility)) {
      lastBlockedByAbility.set(
        ev.deniedAbility,
        `${ev.errnoCode} blocked ${ev.attackerProc} (${ev.targetPath})`
      );
    }
  }

  const threads: QnxPidinThread[] = [
    {
      pid: 1,
      tid: 1,
      process: 'procnto-smp-instr',
      secpolType: 'procnto_t',
      basePriority: 255,
      effectivePriority: 255,
      piBoosted: false,
      cpu: 0,
      state: faults.roadShock || phase === 2 ? 'STATE_INTR' : 'STATE_RUNNING',
      ipcChannel: 'kernel/syspage',
      lastSyscall:
        faults.roadShock || phase === 2
          ? 'InterruptAttachEvent(IRQ 42) -> PULSE'
          : 'SchedYield / TraceEvent(THRUNNING)',
    },
    {
      pid: 4102,
      tid: 1,
      process: 'med_infusion_mgr',
      secpolType: 'med_rt_t',
      basePriority: 63,
      effectivePriority: 63,
      piBoosted: false,
      cpu: 0,
      state: highPrioIpcActive
        ? mode === 'qnx_rt'
          ? 'STATE_REPLY'
          : 'STATE_SEND'
        : phase % 2 === 0
          ? 'STATE_RUNNING'
          : 'STATE_RECEIVE',
      ipcChannel: '/dev/meddrive_infusion (chid 1)',
      lastSyscall: highPrioIpcActive
        ? 'MsgSendv(coid_drv, siov[2], riov[2])'
        : 'MsgReceivev(chid 1, rx_iov, 2)',
    },
    {
      pid: 4108,
      tid: 1,
      process: 'lowlevel_imu_drv',
      secpolType: 'imu_drv_t',
      basePriority: 58,
      effectivePriority: piElevationActive ? 63 : 58,
      piBoosted: piElevationActive,
      piBoostSource: piElevationActive ? 'med_infusion_mgr (P63)' : undefined,
      cpu: 0,
      state: faults.roadShock
        ? 'STATE_INTR'
        : highPrioIpcActive
          ? 'STATE_RUNNING'
          : 'STATE_RECEIVE',
      ipcChannel: 'chid 3 · IRQ 42 IST',
      lastSyscall: faults.roadShock
        ? 'InterruptUnmask(42, iid)'
        : piElevationActive
          ? 'MsgReplyv(rcvid, EOK, tx_iov, 2)'
          : 'MsgReceivePulse(chid 3)',
    },
    {
      pid: 4114,
      tid: 1,
      process: 'robo_1khz_ctrl',
      secpolType: 'robo_rt_t',
      basePriority: 55,
      effectivePriority: 55,
      piBoosted: false,
      cpu: 1,
      state:
        faults.roadShock || phase === 0 || phase === 3 ? 'STATE_RUNNING' : 'STATE_RECEIVE',
      ipcChannel: '/dev/robo_gimbal (chid 2)',
      lastSyscall:
        faults.roadShock || phase === 0 || phase === 3
          ? 'MsgSendPulse(coid 2, P55, 1KHZ_TICK)'
          : 'dispatch_block(ctp) [1 kHz monotonic]',
    },
    {
      pid: 4129,
      tid: 1,
      process: 'auto_can_gw',
      secpolType: 'can_gw_t',
      basePriority: 25,
      effectivePriority: piElevationActive ? 63 : 25,
      piBoosted: piElevationActive,
      piBoostSource: piElevationActive ? 'med_infusion_mgr (P63)' : undefined,
      cpu: mode === 'qnx_rt' ? 1 : 0,
      state: highPrioIpcActive
        ? mode === 'qnx_rt'
          ? 'STATE_RUNNING'
          : 'STATE_REPLY'
        : faults.canFlood
          ? 'STATE_SEND'
          : 'STATE_RECEIVE',
      ipcChannel: '/dev/meddrive/can0 (chid 4)',
      lastSyscall: piElevationActive
        ? 'PI Boost 25r -> 63r servicing MsgSendv()'
        : mode === 'unprotected' && highPrioIpcActive
          ? 'INVERSION: Starved at P25 holding IPC'
          : 'dispatch_handler(ctp) [shm_open ring]',
    },
  ];

  const abilities: QnxAbilityRule[] = [
    {
      ability: 'PROCMGR_AID_MEM_PHYS',
      domain: 'ROOT',
      policy: 'PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AOP_LOCK',
      locked: true,
      status: 'DENIED',
      lastBlockedAttempt: lastBlockedByAbility.get('PROCMGR_AID_MEM_PHYS'),
    },
    {
      ability: 'PROCMGR_AID_IO',
      domain: 'ROOT',
      policy: 'PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AOP_LOCK',
      locked: true,
      status: 'DENIED',
      lastBlockedAttempt: lastBlockedByAbility.get('PROCMGR_AID_IO'),
    },
    {
      ability: 'PROCMGR_AID_PUBLIC_CHANNEL',
      domain: 'NONROOT',
      policy: 'PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK',
      locked: true,
      status: 'ALLOWED',
    },
    {
      ability: 'PROCMGR_AID_PRIORITY',
      domain: 'NONROOT',
      policy: 'PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK',
      locked: true,
      status: 'ALLOWED',
    },
    {
      ability: 'meddrive/infusion_override',
      domain: 'CUSTOM',
      policy: 'procmgr_ability_create(..., PROCMGR_ADN_NONROOT | PROCMGR_AOP_DENY) · secpol med_rt_t',
      locked: true,
      status: 'ENFORCED',
      lastBlockedAttempt: lastBlockedByAbility.get('meddrive/infusion_override'),
    },
  ];

  const piSummary =
    mode === 'qnx_rt'
      ? piElevationActive
        ? 'Priority Inheritance ACTIVE: ChannelCreate(0) elevated lowlevel_imu_drv (58→63) & auto_can_gw (25→63) while servicing med_infusion_mgr MsgSendv().'
        : 'ChannelCreate(0) armed: QNX Neutrino message-driven Priority Inheritance ready (zero _NTO_CHF_FIXED_PRIORITY channels).'
      : 'WARNING (Unprotected POSIX): Priority Inheritance disabled — med_infusion_mgr (P63) blocked in STATE_SEND behind P25 auto_can_gw.';

  return {
    threads,
    abilities,
    piElevationActive,
    piSummary,
  };
}

export function createRogueAccessEvent(seq: number, timestampStr?: string): RogueAccessEvent {
  const template = ROGUE_SCENARIOS[seq % ROGUE_SCENARIOS.length];
  return {
    id: seq + 1,
    timestamp: timestampStr ?? new Date().toISOString().slice(11, 19) + ' UTC',
    ...template,
  };
}
