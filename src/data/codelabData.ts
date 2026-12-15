import { CodelabStep } from '../types/workbench';

export const CODELAB_TITLE =
  'MedDrive-Q8 Codelab: Building, Partitioning & Auditing a Mixed-Criticality Medical, Robotics & Automotive System on QNX SDP 8.0 + Hypervisor';

export const CODELAB_STEPS: CodelabStep[] = [
  {
    id: 1,
    title: 'Architecture & Zero-Install Fault Simulation',
    subtitle:
      'Understand why an autonomous trauma-care ambulance requires hard real-time isolation across Medical (Priority 63), 1 kHz Robotics Stabilization (Priority 55), and Automotive V2X/ADAS (Priority 25 / isolated guest VM), then reproduce priority inversion and V2X ER handoff live.',
    durationMin: 5,
    domainTag: 'Architecture · Fault Sim · V2X',
    objectives: [
      'Compare mixed-criticality budgets: Medical ECG/Infusion Governor (P63, < 200 µs), 1 kHz Trauma Robotic Arm (P55, 1000 µs period), and Automotive ADAS/V2X Guest VM (P25, vCPU 2–3).',
      'Reproduce a > 15 ms priority-inversion latency spike in Overview -> Live Telemetry & Fault Sim by switching to Unprotected POSIX Mode and injecting CAN-Bus Flood + 4.2G Road Shock + ADAS AI Spike (98% CPU).',
      'Switch to QNX SDP 8.0 + Hypervisor Hard-RT Mode and click Trigger V2X Crash Dispatch -> Nearest Trauma ER to verify ER telemetry streaming stays isolated while Medical & Robotics jitter remains < 180 µs.',
    ],
    commands: [
      {
        label: 'Zero-Install Web Workbench Walkthrough (Overview -> Live Telemetry & Fault Sim)',
        code: `# 1. Open Overview -> Live Telemetry & Fault Sim
# 2. Select "Unprotected POSIX" mode
# 3. Click "Inject All Faults" + "Trigger V2X Crash Dispatch -> Nearest Trauma ER"
#    -> Observe Medical jitter > 15,000 us and V2X_ER_HANDOFF_DELAYED warning
# 4. Toggle "QNX SDP 8.0 + Hypervisor Hard-RT" mode
#    -> Observe Medical & Robotics drop below 180 us and QVM_V2X_ER_STREAM_ISOLATED
# 5. Open Overview -> QNX 8.0 Kernel Inspector to watch live pidin PI boost (25r -> 63r)`,
      },
      {
        label: 'Optional Local QNX SDP 8.0 Environment Verification',
        code: `source /opt/qnx800/qnxsdp-env.sh
qcc -V
uname -a`,
      },
    ],
    quiz: {
      question:
        'When V2X Crash Dispatch rerouting runs alongside a 98% ADAS AI CPU spike, what prevents the Medical Priority 63 infusion governor from missing its 200 µs deadline in QNX SDP 8.0 + Hypervisor Mode?',
      options: [
        'Disjoint physical vCPU pinning (vCPU 0–1 Safety RTOS vs. vCPU 2–3 Automotive Guest) combined with preemptive priority scheduling.',
        'Disabling the automotive CAN gateway completely during emergency transit.',
        'Running all medical, robotic, and AI workloads in a single shared Linux thread pool.',
        'Increasing the medical infusion deadline budget from 200 µs to 50 ms.',
      ],
      correctIndex: 0,
      explanation:
        'QNX Hypervisor confines ADAS perception and V2X route recalculation strictly to isolated guest vCPUs (r2–r3), ensuring Hard-RT Medical (P63) and Robotics (P55) services on r0–r1 maintain sub-180 µs determinism.',
    },
  },
  {
    id: 2,
    title: 'Writing a Hardened QNX 8.0 Resource Manager & procmgr_ability() Policy',
    subtitle:
      'Convert an unsafe POSIX draft into a hardened QNX Neutrino POSIX Resource Manager (/dev/meddrive_infusion) using ChannelCreate(0), MsgReceivev()/MsgReplyv(), resmgr_attach(), and locked procmgr_ability() sandboxing.',
    durationMin: 6,
    domainTag: 'Medical · Neutrino IPC · Security',
    objectives: [
      'Preserve QNX Neutrino message-driven Priority Inheritance by creating channels with ChannelCreate(0) (never _NTO_CHF_FIXED_PRIORITY) and mutexes with PTHREAD_PRIO_INHERIT.',
      'Implement zero-copy scatter-gather IPC using iov_t vectors with MsgReceivev()/MsgReplyv() and custom io_read / io_write / io_devctl handlers on /dev/meddrive_infusion.',
      'Lock down root privileges permanently after initialization using procmgr_ability(..., PROCMGR_AOP_DENY | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS, ...) and custom capability meddrive/infusion_override.',
    ],
    codeDiff: {
      title: 'qnx/medical_infusion_resmgr.c (Buggy Draft vs. Hardened QNX SDP 8.0)',
      diff: `--- a/qnx/medical_infusion_resmgr.c (UNAUDITED DRAFT)
+++ b/qnx/medical_infusion_resmgr.c (HARDENED QNX SDP 8.0)
@@ -28,25 +28,39 @@
-    pthread_mutex_init(&g_pump_lock, NULL);
-    resmgr_attach(dpp, &rattr, "/dev/meddrive_infusion",
-                  _FTYPE_ANY, 0, &connect_funcs, &io_funcs, &attr);
-    /* BUG: malloc inside RT loop & early continue without MsgReply/MsgError */
-    double *audit_buf = (double *)malloc(sizeof(double) * 16);
-    if (msg.ecg_bpm > 150U) { continue; }
+    /* Preserve Priority Inheritance: ChannelCreate(0) + PTHREAD_PRIO_INHERIT */
+    int chid = ChannelCreate(0);
+    pthread_mutexattr_setprotocol(&mattr, PTHREAD_PRIO_INHERIT);
+    pthread_mutex_init(&g_pump_lock, &mattr);
+
+    io_funcs.read   = io_read_infusion;
+    io_funcs.write  = io_write_infusion;
+    io_funcs.devctl = io_devctl_infusion;
+    if (resmgr_attach(dpp, &rattr, "/dev/meddrive_infusion",
+                      _FTYPE_ANY, 0, &connect_funcs, &io_funcs, &attr) == -1) {
+        return EXIT_FAILURE;
+    }
+
+    /* Custom capability + immutable least-privilege sandbox */
+    procmgr_ability_create("meddrive/infusion_override", PROCMGR_ADN_NONROOT | PROCMGR_AOP_DENY);
+    procmgr_ability(
+        0,
+        PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS,
+        PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_IO,
+        PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PUBLIC_CHANNEL,
+        PROCMGR_AID_EOL
+    );
+
+    /* Scatter-gather iov_t IPC: every rcvid > 0 terminates with MsgReplyv or MsgError */
+    int rcvid = MsgReceivev(chid, rx_iov, 2, NULL);
+    if (hdr.ecg_bpm > 150U) { MsgError(rcvid, EPERM); return; }
+    MsgReplyv(rcvid, EOK, tx_iov, 2);`,
    },
    commands: [
      {
        label: 'Compile medical_infusion_resmgr for QEMU x86_64 and Raspberry Pi 5 (aarch64le)',
        code: `qcc -Vgcc_ntox86_64 -std=c99 -O2 -Wall -Wextra -I./qnx/include \\
  -o qnx/bin/x86_64/medical_infusion_resmgr qnx/medical_infusion_resmgr.c

# Cross-compile for Raspberry Pi 5:
qcc -Vgcc_ntoaarch64le -std=c99 -O2 -Wall -Wextra -I./qnx/include \\
  -o qnx/bin/aarch64le/medical_infusion_resmgr qnx/medical_infusion_resmgr.c`,
      },
      {
        label: 'Inspect live QNX thread states & test rogue access blocking',
        code: `# On target QNX 8.0 shell:
pidin -p medical_infusion_resmgr -F "%a %b %N %p %r %J %S"
# Or in MedDrive-Q8 Web UI:
# Open Overview -> QNX 8.0 Kernel Inspector -> Click "Simulate Rogue Process Access"`,
      },
    ],
    quiz: {
      question:
        'Why should a QNX 8.0 safety resource manager pass PROCMGR_AOP_LOCK to procmgr_ability() immediately after hardware/path attachment?',
      options: [
        'It makes the dropped root abilities immutable so even a compromised thread cannot re-acquire physical memory or I/O privileges later.',
        'It disables MsgReplyv() for all non-root clients.',
        'It pins the process permanently to Core 3.',
        'It enables dynamic malloc() inside interrupt service routines.',
      ],
      correctIndex: 0,
      explanation:
        'PROCMGR_AOP_LOCK seals the process ability table permanently after initialization, preventing privilege escalation while preserving only explicitly allowed non-root capabilities.',
    },
  },
  {
    id: 3,
    title: 'Safe User-Space Interrupts & Static Auditing with qnx-lens',
    subtitle:
      'Replace unsafe kernel ISRs (InterruptAttach + malloc/printf) and CLOCK_REALTIME in robotics_1khz_gimbal.c with InterruptAttachEvent + SIGEV_PULSE_INIT + CLOCK_MONOTONIC, then audit and export SARIF 2.1.0.',
    durationMin: 5,
    domainTag: 'Robotics · IST · qnx-lens SARIF',
    objectives: [
      'Understand why calling malloc(), printf(), or pthread_mutex_lock() inside InterruptAttach() executes in kernel context and breaks hard real-time determinism.',
      'Refactor robotics_1khz_gimbal.c to use InterruptAttachEvent(42, &irq_ev, _NTO_INTR_FLAGS_TRK_MSK), SIGEV_PULSE_INIT(), InterruptUnmask(), and TimerCreate(CLOCK_MONOTONIC, &timer_ev).',
      'Run the deterministic 10-rule qnx-lens static auditor in Static Analysis (1-Click Hardening) and via the zero-dependency Host CLI (node cli/meddrive-q8.mjs) with SARIF 2.1.0 output.',
    ],
    codeDiff: {
      title: 'qnx/robotics_1khz_gimbal.c (Unsafe Kernel ISR vs. Hardened QNX 8.0 IST)',
      diff: `--- a/qnx/robotics_1khz_gimbal.c (UNAUDITED DRAFT)
+++ b/qnx/robotics_1khz_gimbal.c (HARDENED QNX SDP 8.0)
@@ -12,26 +12,24 @@
-/* BUG: Blocking malloc/printf/mutex calls inside kernel ISR! */
-static const struct sigevent *imu_irq_handler(void *area, int id) {
-    double *sample = (double *)malloc(sizeof(double));
-    pthread_mutex_lock(&g_imu_mutex);
-    printf("IMU IRQ pitch=%.3f\\n", *sample);
-    free(sample);
-    pthread_mutex_unlock(&g_imu_mutex);
-    return NULL;
-}
-InterruptAttach(42, imu_irq_handler, NULL, 0, 0);
-TimerCreate(CLOCK_REALTIME, &ev);
+/* SAFE IST PATTERN: InterruptAttachEvent + SIGEV_PULSE_INIT + CLOCK_MONOTONIC */
+struct sigevent irq_ev;
+SIGEV_PULSE_INIT(&irq_ev, coid, 56, PULSE_CODE_IMU_IRQ, 0);
+g_irq_id = InterruptAttachEvent(IMU_IRQ_VECTOR, &irq_ev, _NTO_INTR_FLAGS_TRK_MSK);
+
+struct sigevent timer_ev;
+SIGEV_PULSE_INIT(&timer_ev, coid, 55, PULSE_CODE_1KHZ_TICK, 0);
+int tid = TimerCreate(CLOCK_MONOTONIC, &timer_ev);
+
+/* Inside prioritized user-space pulse handler (zero heap allocation): */
+if (code == PULSE_CODE_IMU_IRQ && g_irq_id >= 0) {
+    InterruptUnmask(IMU_IRQ_VECTOR, g_irq_id);
+}
+compute_pid_stabilization(&g_gimbal);
+libq8safe_kick(wd);`,
    },
    commands: [
      {
        label: 'Run the qnx-lens Static Auditor CLI & Export SARIF 2.1.0 for GitHub/CI',
        code: `node cli/meddrive-q8.mjs audit qnx/robotics_1khz_gimbal.c --sarif robotics.sarif.json
node cli/meddrive-q8.mjs audit qnx/medical_infusion_resmgr.c --sarif medical.sarif.json
node cli/meddrive-q8.mjs audit qnx/automotive_can_gateway.c --sarif can.sarif.json
node cli/meddrive-q8.mjs audit qnx/lowlevel_imu_driver.c --sarif imu.sarif.json`,
      },
      {
        label: 'Web UI Verification (Static Analysis -> QNX C99 Auditor)',
        code: `# 1. Open Static Analysis -> select robotics_1khz_gimbal.c (20/100)
# 2. Review QNX-ISR-004, QNX-TIME-008, QNX-PRIO-002, QNX-SAFE-010 findings
# 3. Click "Apply 1-Click QNX 8.0 Hardening Fix" -> Score jumps to 100/100 CERTIFIED
# 4. Click "Export SARIF 2.1.0 JSON" to download CI-ready SARIF findings`,
      },
    ],
    quiz: {
      question:
        'Why must the 1 kHz trauma robotic stabilization arm use CLOCK_MONOTONIC instead of CLOCK_REALTIME in TimerCreate()?',
      options: [
        'CLOCK_MONOTONIC is immune to NTP/PTP wall-clock adjustments that could stall or double-fire a 1 kHz control loop.',
        'CLOCK_REALTIME is not supported in QNX SDP 8.0.',
        'CLOCK_MONOTONIC automatically disables hardware interrupts.',
        'CLOCK_REALTIME has a minimum resolution of 1 second.',
      ],
      correctIndex: 0,
      explanation:
        'Wall-clock jumps during NTP/PTP synchronization can shift CLOCK_REALTIME timers forward or backward, violating deterministic 1 kHz robotics control periods.',
    },
  },
  {
    id: 4,
    title: 'Assembling the mkifs Boot Image & .qvmconf Hypervisor Partition',
    subtitle:
      'Validate meddrive_q8.build (procnto-smp-instr, slogger2, shared libraries, inline secpol type tags) and meddrive_hypervisor.qvmconf (disjoint vCPU 0–1 vs. vCPU 2–3 pinning, SMMU, and read-only ADAS shmem).',
    durationMin: 5,
    domainTag: 'mkifs · secpol · QNX Hypervisor',
    objectives: [
      'Configure [virtual=x86_64,bios +compress] boot = { startup-x86 -D8250 ... procnto-smp-instr -v } and [+script] startup-script with slogger2 -s 2048k & waitfor /dev/slog2.',
      'Enforce 0550 binary permissions, mandatory libc.so / libsocket.so shared libraries, and inline secpol tags ([type=med_rt_t], [type=robo_rt_t], [type=can_gw_t], [type=imu_drv_t]).',
      'Partition the 4-core SoC in meddrive_hypervisor.qvmconf using cpu sched 63,r0 / 55,r1 (Safety RTOS) vs. cpu sched 20,r2 / 20,r3 (ADAS Linux Guest) with smmu=safety_dom0 and read-only shmem.',
    ],
    codeDiff: {
      title: 'qnx/meddrive_hypervisor.qvmconf (Unpinned Contention vs. Hardened Partition)',
      diff: `--- a/qnx/meddrive_hypervisor.qvmconf (UNAUDITED DRAFT)
+++ b/qnx/meddrive_hypervisor.qvmconf (HARDENED QNX HYPERVISOR)
@@ -2,16 +2,18 @@
 system meddrive_safety_rtos
 ram 512M
-cpu 2
-pass loc 0xfe204000,0x100
-vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry rw
+cpu sched 63,r0
+cpu sched 55,r1
+pass loc 0xfe204000,0x100 smmu=safety_dom0
+vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry ro_export
 
 system automotive_adas_linux
 ram 2048M
-cpu 2
-pass loc 0xfe204000,0x100
-vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry rw
+cpu sched 20,r2
+cpu sched 20,r3
+vdev virtio-can loc 0x1c0b0000 intr gic:45
+vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry ro`,
    },
    commands: [
      {
        label: 'Lint & Assemble the QNX SDP 8.0 Bootable IFS Image',
        code: `node cli/meddrive-q8.mjs lint-build qnx/meddrive_q8.build
node cli/meddrive-q8.mjs lint-qvm qnx/meddrive_hypervisor.qvmconf

mkifs -v qnx/meddrive_q8.build qnx/ifs/meddrive_q8_x86_64.ifs
dumpifs -v qnx/ifs/meddrive_q8_x86_64.ifs | head -n 30`,
      },
      {
        label: 'Launch QNX Hypervisor Partitioning Config',
        code: `qvm @/etc/qvm/meddrive_hypervisor.qvmconf`,
      },
    ],
    quiz: {
      question:
        'In meddrive_hypervisor.qvmconf, what is achieved by combining "cpu sched 63,r0 / 55,r1" for Safety RTOS, "cpu sched 20,r2 / 20,r3" for ADAS Linux, and "vdev shmem ... ro" on the ADAS guest?',
      options: [
        'Temporal isolation (disjoint physical cores) and spatial isolation (ADAS cannot overwrite medical shared memory) for ISO 26262 Freedom from Interference.',
        'Allowing the ADAS Linux guest to directly write to the physical IMU registers at 0xFE204000.',
        'Disabling slogger2 and tracelogger in the Safety RTOS image.',
        'Running both guests time-sliced on Core 0.',
      ],
      correctIndex: 0,
      explanation:
        'Disjoint physical core pinning prevents CPU starvation (temporal isolation), while read-only shmem and exclusive SMMU pass-through prevent memory corruption (spatial isolation).',
    },
  },
  {
    id: 5,
    title: 'Profiling Microsecond IPC Determinism with tracelogger & traceprinter',
    subtitle:
      'Capture a live QNX 8.0 kernel trace (.kev), decode it with traceprinter, verify sub-200 µs P99 IPC round-trip latency in the Trace Profiler, and build/boot on QEMU x86_64 or Raspberry Pi 5.',
    durationMin: 4,
    domainTag: 'tracelogger · QEMU · RPi5',
    objectives: [
      'Capture a kernel event buffer on the instrumented procnto-smp-instr kernel via tracelogger -n1 -f /tmp/meddrive.kev.',
      'Decode binary kernel events with traceprinter and verify P99 IPC round-trip latency <= 118 µs (0 deadline misses) in Tracing & Diagnostics -> Trace Profiler.',
      'Build and boot the complete MedDrive-Q8 image on QEMU x86_64 (qcc -Vgcc_ntox86_64) or cross-compile for Raspberry Pi 5 (qcc -Vgcc_ntoaarch64le).',
    ],
    commands: [
      {
        label: 'Capture & Decode QNX 8.0 Kernel Trace (tracelogger + traceprinter)',
        code: `# On QNX SDP 8.0 target running procnto-smp-instr:
tracelogger -n1 -f /tmp/meddrive.kev
traceprinter -f /tmp/meddrive.kev -o /tmp/meddrive_trace.txt
head -n 40 /tmp/meddrive_trace.txt`,
      },
      {
        label: 'Full Build & Boot Commands — QEMU x86_64 & Raspberry Pi 5 (aarch64le)',
        code: `# Build all 4 C99 services & IFS for QEMU x86_64:
make -C qnx TARGET=x86_64 ifs
qemu-system-x86_64 -smp 4,cores=4,threads=1 -m 3072M -nographic \\
  -kernel qnx/ifs/meddrive_q8_x86_64.ifs -serial mon:stdio -enable-kvm

# Cross-compile all 4 C99 services & IFS for Raspberry Pi 5 (Cortex-A76):
qcc -Vgcc_ntoaarch64le -std=c99 -O2 -Wall -Wextra -I./qnx/include \\
  -o qnx/bin/aarch64le/medical_infusion_resmgr qnx/medical_infusion_resmgr.c
make -C qnx TARGET=aarch64le ifs`,
      },
    ],
    quiz: {
      question:
        'Which kernel trace result proves QNX SDP 8.0 + Hypervisor determinism under a 98% ADAS AI perception spike?',
      options: [
        'med_infusion_mgr (P63) and robo_1khz_ctrl (P55) sustain P99 IPC round-trip latency <= 200 µs (118 µs verified) with 0 deadline misses on cores 0–1.',
        'Priority inversion pushes medical IPC round-trip latency to 14,820 µs with 5 deadline misses.',
        'procnto-smp runs without instrumentation so traceprinter outputs 0 events.',
        'adas_ai_guest preempts Core 0 during cardiac arrhythmia interrupts.',
      ],
      correctIndex: 0,
      explanation:
        'Sub-200 µs P99 IPC latency with zero deadline misses across cores 0–1 while cores 2–3 run saturated ADAS perception proves deterministic Freedom from Interference.',
    },
  },
];

export function generateCodelabMarkdown(): string {
  const totalMin = CODELAB_STEPS.reduce((sum, s) => sum + s.durationMin, 0);
  const lines: string[] = [
    `# ${CODELAB_TITLE}`,
    '',
    `> **Estimated Completion Time:** ~${totalMin} minutes  `,
    '> **Target Audience:** Embedded, robotics, and automotive developers learning **QNX SDP 8.0** and **QNX Hypervisor**  ',
    '> **Execution Paths:** Zero-install **MedDrive-Q8 Live Web Workbench** *or* local **QNX Everywhere SDP 8.0 + QEMU (`x86_64`) / Raspberry Pi 5 (`aarch64le`)**',
    '',
    '## Table of Contents',
    '',
  ];

  for (const step of CODELAB_STEPS) {
    const slug = `step-${step.id}-${step.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${step.durationMin}-mins`;
    lines.push(
      `${step.id}. [Step ${step.id}: ${step.title} (${step.durationMin} mins)](#${slug})`
    );
  }
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const step of CODELAB_STEPS) {
    lines.push(`## Step ${step.id}: ${step.title} (${step.durationMin} mins)`);
    lines.push(`*Domain: ${step.domainTag}*`);
    lines.push('');
    lines.push(step.subtitle);
    lines.push('');
    lines.push('### Learning Objectives');
    for (const obj of step.objectives) {
      lines.push(`- ${obj}`);
    }
    lines.push('');

    if (step.codeDiff) {
      lines.push(`### Code Diff — ${step.codeDiff.title}`);
      lines.push('```diff');
      lines.push(step.codeDiff.diff);
      lines.push('```');
      lines.push('');
    }

    lines.push('### Hands-On Commands & Workbench Steps');
    for (const cmd of step.commands) {
      lines.push(`**${cmd.label}**`);
      lines.push('```bash');
      lines.push(cmd.code);
      lines.push('```');
      lines.push('');
    }

    lines.push(`### Self-Check Quiz (Step ${step.id})`);
    lines.push(`**Question:** ${step.quiz.question}`);
    lines.push('');
    step.quiz.options.forEach((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      lines.push(`- **${letter}.** ${opt}`);
    });
    lines.push('');
    const correctLetter = String.fromCharCode(65 + step.quiz.correctIndex);
    lines.push('<details>');
    lines.push('<summary>Reveal Answer &amp; Rationale</summary>');
    lines.push('');
    lines.push(`**Answer:** **${correctLetter}** — ${step.quiz.explanation}`);
    lines.push('</details>');
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}
