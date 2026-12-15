import { CodelabStep } from '../types/workbench';

export const CODELAB_TITLE =
  'Zero to Deterministic: Building, Partitioning & Auditing a Mixed-Criticality Med-Robo-Auto System on QNX SDP 8.0 + Hypervisor (QEMU)';

export const CODELAB_STEPS: CodelabStep[] = [
  {
    id: 1,
    title: 'Bootstrapping QNX Everywhere (SDP 8.0 + Hypervisor + QEMU)',
    subtitle: 'Source the SDP 8.0 toolchain, verify cross-compilers, and launch a 4-vCPU QEMU x86_64 target.',
    durationMin: 10,
    domainTag: 'QNX SDP 8.0 · QEMU',
    objectives: [
      'Initialize the QNX SDP 8.0 environment variables (QNX_HOST and QNX_TARGET).',
      'Verify qcc cross-compilation targets for QEMU x86_64 and Raspberry Pi 5 (aarch64le).',
      'Boot an instrumented procnto-smp-instr kernel image inside QEMU with 4 dedicated vCPUs.',
    ],
    commands: [
      {
        label: 'Source QNX SDP 8.0 environment & verify qcc targets',
        code: `source ~/qnx800/qnxsdp-env.sh
qcc -V
qcc -Vgcc_ntox86_64 -std=c99 -Wall -Wextra -I./qnx/include -o bin/medical_infusion_resmgr qnx/medical_infusion_resmgr.c
qcc -Vgcc_ntoaarch64le -std=c99 -Wall -Wextra -I./qnx/include -o bin/rpi5/medical_infusion_resmgr qnx/medical_infusion_resmgr.c`,
      },
      {
        label: 'Boot the 4-core QEMU x86_64 image',
        code: `qemu-system-x86_64 -smp 4 -m 3072M -nographic \\
  -kernel ifs/meddrive_q8.ifs \\
  -serial mon:stdio -enable-kvm`,
      },
    ],
    quiz: {
      question: 'Why does MedDrive-Q8 boot procnto-smp-instr instead of the standard procnto-smp kernel during verification?',
      options: [
        'It includes kernel instrumentation hooks required by tracelogger and traceprinter for microsecond IPC profiling.',
        'It disables SMP multicore scheduling so all tasks run on Core 0.',
        'It automatically enables root privileges for every POSIX process.',
        'It replaces QNX Neutrino message passing with Linux pipes.',
      ],
      correctIndex: 0,
      explanation:
        'procnto-smp-instr includes low-overhead kernel trace instrumentation so tracelogger can capture THRUNNING, MSG_SENDV, and INT_ENTR events without distorting hard-RT timing.',
    },
  },
  {
    id: 2,
    title: 'Writing a Deterministic Medical & Robotics Resource Manager with procmgr_ability',
    subtitle: 'Eliminate priority inversion, dynamic heap jitter, and root privilege exposure in C99.',
    durationMin: 15,
    domainTag: 'Medical & Robotics',
    objectives: [
      'Protect shared pump and gimbal state using PTHREAD_PRIO_INHERIT mutex attributes.',
      'Bind hardware IRQs with InterruptAttachEvent + SIGEV_PULSE_INIT (IST pattern) instead of blocking ISRs.',
      'Use CLOCK_MONOTONIC in TimerCreate for the 1 kHz active-stabilization loop and drop root with procmgr_ability().',
    ],
    commands: [
      {
        label: 'Compile all 4 hardened QNX 8.0 C99 modules with libq8safe.h',
        code: `make -C qnx TARGET=x86_64 all
# Or cross-compile for Raspberry Pi 5 (Cortex-A76):
make -C qnx TARGET=aarch64le all`,
      },
      {
        label: 'Verify least-privilege runtime abilities on target',
        code: `pidin -p medical_infusion_resmgr fds
pidin -p robotics_1khz_gimbal sched`,
      },
    ],
    quiz: {
      question: 'Which QNX Neutrino pattern safely handles a high-frequency IMU interrupt without blocking the microkernel?',
      options: [
        'Calling malloc() and printf() inside an InterruptAttach() kernel ISR.',
        'Using InterruptAttachEvent() with SIGEV_PULSE_INIT to wake a prioritized Interrupt Service Thread (IST).',
        'Polling in32() inside a Priority 10 background thread with sleep(1).',
        'Opening the channel with _NTO_CHF_FIXED_PRIORITY.',
      ],
      correctIndex: 1,
      explanation:
        'InterruptAttachEvent() avoids executing custom code in kernel interrupt context, delivering a prioritized pulse to a user-space IST that unmasks the IRQ cleanly.',
    },
  },
  {
    id: 3,
    title: 'Catching Silent IPC Deadlocks & ISR Violations with meddrive-q8',
    subtitle: 'Run the 10-rule deterministic static auditor locally and export SARIF 2.1.0 for CI/CD gates.',
    durationMin: 10,
    domainTag: 'Developer Tooling · CI/CD',
    objectives: [
      'Detect client REPLY-state deadlocks (MsgReceive without matching MsgReply or MsgError).',
      'Catch _NTO_CHF_FIXED_PRIORITY priority-inversion hazards and unchecked mmap_device_io pointers.',
      'Fail pull requests automatically using the standalone Node.js CLI (cli/meddrive-q8.mjs) and SARIF output.',
    ],
    commands: [
      {
        label: 'Run the MedDrive-Q8 Host CLI against C99, .build, and .qvmconf files',
        code: `node cli/meddrive-q8.mjs audit qnx/medical_infusion_resmgr.c --sarif report.sarif.json
node cli/meddrive-q8.mjs lint-build qnx/meddrive_q8.build
node cli/meddrive-q8.mjs lint-qvm qnx/meddrive_hypervisor.qvmconf`,
      },
    ],
    quiz: {
      question: 'What happens to a QNX client thread if a resource manager receives its message via MsgReceive() and exits the branch without calling MsgReply() or MsgError()?',
      options: [
        'The client automatically retries after 1 millisecond.',
        'The client thread remains permanently blocked in the REPLY state (silent IPC deadlock).',
        'QNX Neutrino kills the server process immediately.',
        'The message is rerouted to slogger2.',
      ],
      correctIndex: 1,
      explanation:
        'QNX synchronous IPC blocks the sender in the REPLY state until the server explicitly calls MsgReply() or MsgError(). Missing reply paths are caught by rule QNX-IPC-001.',
    },
  },
  {
    id: 4,
    title: 'Partitioning Automotive ADAS from Safety RTOS in .qvmconf & .build',
    subtitle: 'Build a verified IFS image with mkifs and enforce physical core isolation in QNX Hypervisor.',
    durationMin: 15,
    domainTag: 'Automotive · Hypervisor',
    objectives: [
      'Assemble a minimal bootable Image File System (IFS) containing libc.so, libsocket.so, and hardened permissions (0550).',
      'Pin Safety RTOS vCPUs to physical cores 0–1 (cpu sched 63,r0 / 55,r1) and ADAS Linux Guest to cores 2–3.',
      'Restrict shared memory to read-only (ro) on the ADAS guest and isolate IMU MMIO via SMMU domains.',
    ],
    commands: [
      {
        label: 'Build the QNX IFS boot image with mkifs',
        code: `mkifs -v qnx/meddrive_q8.build ifs/meddrive_q8.ifs
dumpifs -v ifs/meddrive_q8.ifs | head -n 30`,
      },
      {
        label: 'Start the QNX Hypervisor VM with strict .qvmconf partitioning',
        code: `qvm @qnx/meddrive_hypervisor.qvmconf`,
      },
    ],
    quiz: {
      question: 'Why must the ADAS Linux guest mount /dev/shmem/med_telemetry with the read-only (ro) flag in .qvmconf?',
      options: [
        'To prevent a compromised or malfunctioning ADAS guest from corrupting medical infusion telemetry memory.',
        'Because QNX Hypervisor does not support shared memory between guests.',
        'To double the available RAM inside the Linux guest.',
        'So the ADAS guest can execute ThreadCtl(_NTO_TCTL_IO, 0).',
      ],
      correctIndex: 0,
      explanation:
        'Enforcing read-only shared memory on the lower-criticality ADAS guest guarantees spatial isolation (ISO 26262 / IEC 62304 Freedom from Interference).',
    },
  },
  {
    id: 5,
    title: 'Profiling Microsecond IPC Determinism with tracelogger & traceprinter',
    subtitle: 'Capture live kernel events under 98% ADAS load and prove < 200 µs medical/robotics P99 latency.',
    durationMin: 10,
    domainTag: 'Verification & Telemetry',
    objectives: [
      'Capture a 5-second kernel event buffer (.kev) using tracelogger while stressing ADAS vCPUs.',
      'Convert binary kernel events to human-readable microsecond timelines using traceprinter.',
      'Import the trace into MedDrive-Q8 Tab 4 to verify P99 IPC round-trip latency stays under 180 µs with 0 deadline misses.',
    ],
    commands: [
      {
        label: 'Capture kernel trace on target & format with traceprinter',
        code: `tracelogger -s 5 -n 4 -f /tmp/meddrive_rt.kev
traceprinter -f /tmp/meddrive_rt.kev -o /tmp/meddrive_trace.txt
head -n 40 /tmp/meddrive_trace.txt`,
      },
    ],
    quiz: {
      question: 'Under a 98% CPU ADAS perception spike, what confirms true QNX Hypervisor Freedom from Interference in traceprinter output?',
      options: [
        'med_infusion_mgr and robo_1khz_ctrl keep P99 IPC latency under 200 µs with 0 deadline misses on cores 0–1 while adas_ai_guest runs on cores 2–3.',
        'adas_ai_guest preempts Core 0 so AI frames finish before ECG alerts.',
        'Context switches drop to zero because timers are disabled.',
        'Medical infusion latency rises to 14,820 µs.',
      ],
      correctIndex: 0,
      explanation:
        'Hardware-enforced core pinning (r0/r1 vs r2/r3) and priority inheritance guarantee deterministic sub-200 µs execution for medical and robotic loops regardless of ADAS guest saturation.',
    },
  },
];

export function generateCodelabMarkdown(): string {
  const lines: string[] = [
    `# ${CODELAB_TITLE}`,
    '',
    'This hands-on codelab walks through building, sandboxing, partitioning, auditing, and profiling a mixed-criticality autonomous trauma-care unit on **QNX SDP 8.0** and **QNX Hypervisor** targeting QEMU (`x86_64`) and Raspberry Pi 5 (`aarch64le`).',
    '',
  ];

  for (const step of CODELAB_STEPS) {
    lines.push(`## Step ${step.id}: ${step.title}`);
    lines.push(`*Duration: ~${step.durationMin} min | Domain: ${step.domainTag}*`);
    lines.push('');
    lines.push(step.subtitle);
    lines.push('');
    lines.push('### Objectives');
    for (const obj of step.objectives) {
      lines.push(`- ${obj}`);
    }
    lines.push('');
    lines.push('### Commands');
    for (const cmd of step.commands) {
      lines.push(`**${cmd.label}**`);
      lines.push('```bash');
      lines.push(cmd.code);
      lines.push('```');
      lines.push('');
    }
    lines.push('### Knowledge Check');
    lines.push(`**Q:** ${step.quiz.question}`);
    lines.push('');
    step.quiz.options.forEach((opt, idx) => {
      const marker = idx === step.quiz.correctIndex ? ' (Correct)' : '';
      lines.push(`${idx + 1}. ${opt}${marker}`);
    });
    lines.push('');
    lines.push(`> **Rationale:** ${step.quiz.explanation}`);
    lines.push('');
  }

  return lines.join('\n');
}
