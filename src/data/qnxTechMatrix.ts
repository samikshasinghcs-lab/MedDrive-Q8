import { QnxTechVerificationRow } from '../types/workbench';
import { MKIFS_HARDENED_BUILD, QVMCONF_HARDENED } from './bootHypervisorPresets';
import { C99_PRESETS } from './c99Sources';

function findLineRange(content: string, startRegex: RegExp, endRegex?: RegExp): string {
  const lines = content.split(/\r?\n/);
  let start = 1;
  for (let i = 0; i < lines.length; i++) {
    if (startRegex.test(lines[i])) {
      start = i + 1;
      break;
    }
  }
  if (!endRegex) {
    return `L${start}`;
  }
  let end = start;
  for (let i = start - 1; i < lines.length; i++) {
    if (endRegex.test(lines[i])) {
      end = i + 1;
      break;
    }
  }
  return end > start ? `L${start}–L${end}` : `L${start}`;
}

export function buildQnxTechVerificationTable(): QnxTechVerificationRow[] {
  const med = C99_PRESETS.find((p) => p.id === 'medical')!.hardenedCode;
  const robo = C99_PRESETS.find((p) => p.id === 'robotics')!.hardenedCode;
  const auto = C99_PRESETS.find((p) => p.id === 'automotive')!.hardenedCode;
  const drv = C99_PRESETS.find((p) => p.id === 'driver')!.hardenedCode;

  return [
    {
      capability: 'Native Synchronous IPC & Priority Inheritance',
      qnxApis: 'ChannelCreate(0), ConnectAttach(), MsgSendv/MsgReceivev/MsgReplyv (iov_t), MsgSendPulse()',
      artifactPath: 'qnx/medical_infusion_resmgr.c',
      lineRange: `${findLineRange(med, /handle_native_ipc_transaction/, /MsgReplyv\(rcvid/)}, ${findLineRange(med, /ChannelCreate\(0\)/, /ConnectAttach\(/)}`,
      verificationTarget: { section: 'repository', subTab: 'files', payload: 'qnx/medical_infusion_resmgr.c' },
    },
    {
      capability: 'Custom POSIX Resource Managers (/dev/meddrive_infusion & /dev/robo_gimbal)',
      qnxApis: 'resmgr_attach(), iofunc_func_init(), iofunc_attr_init(), io_read/io_write/io_devctl, dispatch_block()',
      artifactPath: 'qnx/robotics_1khz_gimbal.c',
      lineRange: `${findLineRange(robo, /io_read_gimbal/, /io_devctl_gimbal/)}, ${findLineRange(robo, /resmgr_attach\(/, /dispatch_handler\(/)}`,
      verificationTarget: { section: 'repository', subTab: 'files', payload: 'qnx/robotics_1khz_gimbal.c' },
    },
    {
      capability: 'procmgr_ability() Least-Privilege Sandbox + PROCMGR_AOP_LOCK + Custom Capability',
      qnxApis: 'procmgr_ability_create("meddrive/infusion_override"), PROCMGR_AOP_LOCK, PROCMGR_AID_MEM_PHYS',
      artifactPath: 'qnx/medical_infusion_resmgr.c',
      lineRange: findLineRange(med, /enforce_qnx8_security_policy/, /PROCMGR_AID_EOL/),
      verificationTarget: { section: 'repository', subTab: 'files', payload: 'qnx/medical_infusion_resmgr.c' },
    },
    {
      capability: 'Zero-Copy Shared & Typed Memory Rings (ADAS LIDAR / CAN)',
      qnxApis: 'shm_open("/meddrive_adas_ring"), posix_typed_mem_open("/memory/below4G"), mmap(), MsgSendv()',
      artifactPath: 'qnx/automotive_can_gateway.c',
      lineRange: findLineRange(auto, /map_zero_copy_adas_ring/, /forward_brake_msgv/),
      verificationTarget: { section: 'repository', subTab: 'files', payload: 'qnx/automotive_can_gateway.c' },
    },
    {
      capability: 'User-Space Interrupt Handling (IST) & Hardware MMIO',
      qnxApis: 'ThreadCtl(_NTO_TCTL_IO), mmap_device_io(), InterruptAttachEvent(_NTO_INTR_FLAGS_TRK_MSK), InterruptUnmask()',
      artifactPath: 'qnx/lowlevel_imu_driver.c',
      lineRange: findLineRange(drv, /ThreadCtl\(_NTO_TCTL_IO/, /InterruptAttachEvent\(/),
      verificationTarget: { section: 'repository', subTab: 'files', payload: 'qnx/lowlevel_imu_driver.c' },
    },
    {
      capability: 'mkifs Boot Image + slogger2 + Inline secpol Type Tags',
      qnxApis: 'procnto-smp-instr, startup-x86 -D8250, slogger2 -s 2048k, waitfor /dev/slog2, [type=med_rt_t]',
      artifactPath: 'qnx/meddrive_q8.build',
      lineRange: `${findLineRange(MKIFS_HARDENED_BUILD, /\[virtual=x86_64/, /waitfor \/dev\/slog2/)}, ${findLineRange(MKIFS_HARDENED_BUILD, /type=med_rt_t/, /type=imu_drv_t/)}`,
      verificationTarget: { section: 'hypervisor', subTab: 'mkifs' },
    },
    {
      capability: 'QNX Hypervisor (qvm) Partitioning & tracelogger Determinism Proof',
      qnxApis: 'cpu sched 63,r0 / 55,r1 vs 20,r2-r3, smmu=safety_dom0, vdev shmem ro, tracelogger/traceprinter',
      artifactPath: 'qnx/meddrive_hypervisor.qvmconf',
      lineRange: findLineRange(QVMCONF_HARDENED, /system meddrive_safety_rtos/, /vdev shmem.*ro\b/),
      verificationTarget: { section: 'hypervisor', subTab: 'qvmconf' },
    },
  ];
}

export function generateReadmeMarkdown(): string {
  const rows = buildQnxTechVerificationTable();
  const tableLines = rows
    .map(
      (r) =>
        `| ${r.capability} | \`${r.qnxApis}\` | \`${r.artifactPath}\` | \`${r.lineRange}\` |`
    )
    .join('\n');

  return `# MedDrive-Q8 — Deterministic QNX SDP 8.0 & Hypervisor Safety Verification & Simulation Workbench

MedDrive-Q8 is a **Deterministic QNX SDP 8.0 & Hypervisor Safety Verification & Simulation Workbench** paired with **compile-ready QNX 8.0 C99 source modules, \`mkifs\` \`.build\` scripts, \`.qvmconf\` hypervisor configurations, and a cross-platform Node.js static audit CLI**. It verifies, audits, profiles, and exports an autonomous mobile trauma-care architecture where **Medical (Priority 63, < 200 µs)**, **Robotics (Priority 55, 1 kHz active stabilization)**, and **Automotive ADAS (Priority 25, isolated Guest VM)** coexist deterministically on **QNX SDP 8.0 + QNX Hypervisor** targeting QEMU \`x86_64\` and Raspberry Pi 5 \`aarch64le\`.

## QNX-Specific Technologies Verification Table

| QNX 8.0 Capability | QNX Neutrino / Hypervisor APIs & Directives | Repository File | Verified Lines |
| :--- | :--- | :--- | :--- |
${tableLines}

## Build & Run on QNX SDP 8.0

\`\`\`bash
# 1. Source QNX SDP 8.0 environment
source /opt/qnx800/qnxsdp-env.sh

# 2. Run zero-dependency CI static audit + mkifs/qvmconf linters
make -C qnx audit

# 3. Cross-compile all 4 C99 services & assemble instrumented IFS boot image
make -C qnx TARGET=x86_64 ifs

# 4. Boot 4-vCPU QEMU x86_64 target
bash qnx/run_qemu.sh qnx/ifs/meddrive_q8_x86_64.ifs
\`\`\`

## License

MIT License — see \`LICENSE\` and \`qnx/include/libq8safe.h\`.
`;
}
