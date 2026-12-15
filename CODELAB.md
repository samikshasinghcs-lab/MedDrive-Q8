# MedDrive-Q8 Codelab: Building, Partitioning & Auditing a Mixed-Criticality Medical, Robotics & Automotive System on QNX SDP 8.0 + Hypervisor

> **Estimated Completion Time:** ~25 minutes  
> **Target Audience:** Embedded, robotics, and automotive developers learning **QNX SDP 8.0** and **QNX Hypervisor**  
> **Execution Paths:** Zero-install **MedDrive-Q8 Live Web Workbench** *or* local **QNX Everywhere SDP 8.0 + QEMU (`x86_64`) / Raspberry Pi 5 (`aarch64le`)**

---

## Table of Contents

1. [Step 1: Architecture & Zero-Install Fault Simulation (5 mins)](#step-1-architecture--zero-install-fault-simulation-5-mins)
2. [Step 2: Writing a Hardened QNX 8.0 Resource Manager & `procmgr_ability()` Policy (6 mins)](#step-2-writing-a-hardened-qnx-80-resource-manager--procmgr_ability-policy-6-mins)
3. [Step 3: Safe User-Space Interrupts & Static Auditing with `qnx-lens` (5 mins)](#step-3-safe-user-space-interrupts--static-auditing-with-qnx-lens-5-mins)
4. [Step 4: Assembling the `mkifs` Boot Image & `.qvmconf` Hypervisor Partition (5 mins)](#step-4-assembling-the-mkifs-boot-image--qvmconf-hypervisor-partition-5-mins)
5. [Step 5: Profiling Microsecond IPC Determinism with `tracelogger` & `traceprinter` (4 mins)](#step-5-profiling-microsecond-ipc-determinism-with-tracelogger--traceprinter-4-mins)

---

## Prerequisites & Dual Learning Path

You can complete every step of this codelab in **either** environment:

- **Path A — Zero-Install Live Web Workbench:** Open the **MedDrive-Q8** web workbench directly in your browser. All simulators, the 10-rule `qnx-lens` C99 static auditor, `mkifs` / `.qvmconf` linters, `traceprinter` profiler, and `pidin` / `procmgr_ability()` kernel inspector execute 100% deterministically on the client.
- **Path B — Local QNX Everywhere (SDP 8.0 + QEMU / Raspberry Pi 5):** Export the 13-file repository bundle from **Repository & Export**, source `qnxsdp-env.sh`, and run the exact `qcc`, `mkifs`, `qvm`, `tracelogger`, and `traceprinter` commands below.

| Mixed-Criticality Domain | QNX Priority / Partition | Real-Time Budget | Primary QNX SDP 8.0 Mechanism |
| :--- | :--- | :--- | :--- |
| **Medical** (`medical_infusion_resmgr`) | Priority **63** · Safety RTOS (`vCPU 0`) | **< 200 µs** strict deadline | `ChannelCreate(0)` + `MsgReceivev`/`MsgReplyv` + `procmgr_ability()` |
| **Robotics** (`robotics_1khz_gimbal`) | Priority **55** · Safety RTOS (`vCPU 1`) | **1 kHz** (1000 µs period) | `TimerCreate(CLOCK_MONOTONIC)` + `InterruptAttachEvent` + Pulses |
| **Low-Level IMU Driver** (`lowlevel_imu_driver`) | Priority **58** · Safety RTOS (`vCPU 0`) | Deterministic IST wakeup | `ThreadCtl(_NTO_TCTL_IO)` + `mmap_device_io` + `posix_typed_mem_open` |
| **Automotive ADAS & V2X** (`auto_can_gw` + Guest VM) | Priority **25** · Isolated Guest (`vCPU 2–3`) | Best-effort / bounded | `qvm` Hypervisor `cpu sched` pinning + SMMU + `vdev shmem ro` |

---

## Step 1: Architecture & Zero-Install Fault Simulation (5 mins)

*Domain: Architecture · Fault Sim · V2X*

An autonomous mobile trauma-care ambulance consolidates three conflicting criticality levels onto one 4-core SoC: a life-critical **Medical Infusion Pump & ECG/SpO2 Governor (Priority 63)**, a **1 kHz Active-Stabilization Trauma Robotic Arm (Priority 55)** compensating for 4.2G road shocks, and an **Automotive V2X / ADAS Perception Stack (Priority 25 / Guest VM)** executing heavy neural inference and emergency routing. On a conventional unprotected POSIX OS, a 98% ADAS perception burst or CAN-bus flood starves medical and robotic loops, inducing multi-millisecond latency spikes and unsafe infusion interlock delays.

### Learning Objectives
- Compare mixed-criticality budgets across Medical (P63, < 200 µs), Robotics (P55, 1 kHz), and Automotive ADAS/V2X (P25, isolated guest VM).
- Reproduce a > 15 ms priority-inversion latency spike in **Overview → Live Telemetry & Fault Sim** under `Unprotected POSIX` mode.
- Trigger **V2X Crash Dispatch → Nearest Trauma ER** and verify that **QNX SDP 8.0 + Hypervisor Hard-RT Mode** isolates ER telemetry bursts inside `vCPU 2–3` while holding Medical & Robotics jitter under `180 µs`.

### Hands-On Walkthrough & Commands

**Zero-Install Web Workbench Walkthrough (`Overview → Live Telemetry & Fault Sim`)**
```bash
# 1. Open Overview -> Live Telemetry & Fault Sim
# 2. Switch the top toggle to "Unprotected POSIX"
# 3. Click "Inject All Faults" (CAN-Bus Flood + 4.2G Road Shock + Arrhythmia + 98% ADAS Spike)
#    and click "Trigger V2X Crash Dispatch -> Nearest Trauma ER"
#    -> Observe Medical jitter spike > 15,000 us and V2X_ER_HANDOFF_DELAYED warning
# 4. Switch to "QNX SDP 8.0 + Hypervisor Hard-RT"
#    -> Observe Medical & Robotics jitter immediately drop < 180 us
#    -> Observe QVM_V2X_ER_STREAM_ISOLATED logged in the live kernel console
# 5. Open Overview -> QNX 8.0 Kernel Inspector and click "Trigger P63 MsgSendv() PI Boost"
#    -> Watch auto_can_gw elevate live from 25r -> 63r (PI BOOSTED)
```

**Optional Local QNX SDP 8.0 Environment Verification**
```bash
source /opt/qnx800/qnxsdp-env.sh
qcc -V
uname -a
```

### Self-Check Quiz (Step 1)
**Question:** When V2X Crash Dispatch rerouting runs alongside a 98% ADAS AI CPU spike, what prevents the Medical Priority 63 infusion governor from missing its 200 µs deadline in QNX SDP 8.0 + Hypervisor Mode?

- **A.** Disjoint physical vCPU pinning (`vCPU 0–1` Safety RTOS vs. `vCPU 2–3` Automotive Guest) combined with preemptive priority scheduling.
- **B.** Disabling the automotive CAN gateway completely during emergency transit.
- **C.** Running all medical, robotic, and AI workloads in a single shared Linux thread pool.
- **D.** Increasing the medical infusion deadline budget from 200 µs to 50 ms.

<details>
<summary>Reveal Answer &amp; Rationale</summary>

**Answer:** **A** — QNX Hypervisor confines ADAS perception and V2X route recalculation strictly to isolated guest vCPUs (`r2–r3`), ensuring Hard-RT Medical (P63) and Robotics (P55) services on `r0–r1` maintain sub-180 µs determinism.
</details>

---

## Step 2: Writing a Hardened QNX 8.0 Resource Manager & `procmgr_ability()` Policy (6 mins)

*Domain: Medical · Neutrino IPC · Security*

In QNX Neutrino, drivers and safety controllers are user-space **POSIX Resource Managers** attached into the pathname space (such as `/dev/meddrive_infusion`). Leaving out `PTHREAD_PRIO_INHERIT`, passing `_NTO_CHF_FIXED_PRIORITY`, forgetting a `MsgReplyv()`/`MsgError()` on an early error return, or continuing to run with root capabilities after startup creates silent IPC deadlocks and privilege-escalation risks.

### Learning Objectives
- Preserve QNX Neutrino message-driven Priority Inheritance by creating channels with `ChannelCreate(0)` and initializing mutexes with `PTHREAD_PRIO_INHERIT`.
- Implement scatter-gather `iov_t` message passing via `MsgReceivev()` / `MsgReplyv()` and custom `io_read`, `io_write`, and `io_devctl` handlers via `resmgr_attach()`.
- Permanently lock down root abilities immediately after initialization with `procmgr_ability(..., PROCMGR_AOP_DENY | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS, ...)` and enforce custom capability `meddrive/infusion_override`.

### Code Diff — `qnx/medical_infusion_resmgr.c` (Buggy Draft vs. Hardened QNX SDP 8.0)

```diff
--- a/qnx/medical_infusion_resmgr.c (UNAUDITED DRAFT)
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
+    MsgReplyv(rcvid, EOK, tx_iov, 2);
```

### Hands-On Commands

**Compile `medical_infusion_resmgr` for QEMU `x86_64` and Raspberry Pi 5 (`aarch64le`)**
```bash
qcc -Vgcc_ntox86_64 -std=c99 -O2 -Wall -Wextra -I./qnx/include \
  -o qnx/bin/x86_64/medical_infusion_resmgr qnx/medical_infusion_resmgr.c

# Cross-compile for Raspberry Pi 5:
qcc -Vgcc_ntoaarch64le -std=c99 -O2 -Wall -Wextra -I./qnx/include \
  -o qnx/bin/aarch64le/medical_infusion_resmgr qnx/medical_infusion_resmgr.c
```

**Inspect live QNX thread states & test rogue access blocking**
```bash
# On target QNX 8.0 shell:
pidin -p medical_infusion_resmgr -F "%a %b %N %p %r %J %S"

# Or in MedDrive-Q8 Web UI:
# Open Overview -> QNX 8.0 Kernel Inspector -> Click "Simulate Rogue Process Access"
# -> Observe EPERM / EACCES blocking unauthorized writes to /dev/meddrive_infusion
```

### Self-Check Quiz (Step 2)
**Question:** Why should a QNX 8.0 safety resource manager pass `PROCMGR_AOP_LOCK` to `procmgr_ability()` immediately after hardware/path attachment?

- **A.** It makes the dropped root abilities immutable so even a compromised thread cannot re-acquire physical memory or I/O privileges later.
- **B.** It disables `MsgReplyv()` for all non-root clients.
- **C.** It pins the process permanently to Core 3.
- **D.** It enables dynamic `malloc()` inside interrupt service routines.

<details>
<summary>Reveal Answer &amp; Rationale</summary>

**Answer:** **A** — `PROCMGR_AOP_LOCK` seals the process ability table permanently after initialization, preventing privilege escalation while preserving only explicitly allowed non-root capabilities.
</details>

---

## Step 3: Safe User-Space Interrupts & Static Auditing with `qnx-lens` (5 mins)

*Domain: Robotics · IST · qnx-lens SARIF*

In `robotics_1khz_gimbal.c`, attaching a custom kernel ISR with `InterruptAttach()` and invoking `malloc()`, `printf()`, or `pthread_mutex_lock()` inside interrupt context violates QNX Neutrino interrupt safety and introduces unbounded kernel latency. Likewise, driving the 1 kHz gimbal control loop from `CLOCK_REALTIME` makes it vulnerable to NTP/PTP wall-clock jumps. Replacing these with `InterruptAttachEvent()` + `SIGEV_PULSE_INIT()` (Interrupt Service Thread pattern) and `CLOCK_MONOTONIC` restores strict determinism—and `qnx-lens` catches these defects automatically before code ever reaches target hardware.

### Learning Objectives
- Understand why `InterruptAttach()` handlers invoking `malloc()` / `printf()` break real-time determinism.
- Migrate `robotics_1khz_gimbal.c` to `InterruptAttachEvent(42, &irq_ev, _NTO_INTR_FLAGS_TRK_MSK)`, `InterruptUnmask()`, `SIGEV_PULSE_INIT()`, and `TimerCreate(CLOCK_MONOTONIC, &timer_ev)`.
- Run the 10-rule `qnx-lens` static auditor in the **Static Analysis** workbench tab and via `node cli/meddrive-q8.mjs`, exporting a **SARIF 2.1.0** report for CI/CD.

### Code Diff — `qnx/robotics_1khz_gimbal.c` (Unsafe Kernel ISR vs. Hardened QNX 8.0 IST)

```diff
--- a/qnx/robotics_1khz_gimbal.c (UNAUDITED DRAFT)
+++ b/qnx/robotics_1khz_gimbal.c (HARDENED QNX SDP 8.0)
@@ -12,26 +12,24 @@
-/* BUG: Blocking malloc/printf/mutex calls inside kernel ISR! */
-static const struct sigevent *imu_irq_handler(void *area, int id) {
-    double *sample = (double *)malloc(sizeof(double));
-    pthread_mutex_lock(&g_imu_mutex);
-    printf("IMU IRQ pitch=%.3f\n", *sample);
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
+libq8safe_kick(wd);
```

### Hands-On Commands

**Run the `qnx-lens` Static Auditor Host CLI & Export SARIF 2.1.0**
```bash
node cli/meddrive-q8.mjs audit qnx/robotics_1khz_gimbal.c --sarif robotics.sarif.json
node cli/meddrive-q8.mjs audit qnx/medical_infusion_resmgr.c --sarif medical.sarif.json
node cli/meddrive-q8.mjs audit qnx/automotive_can_gateway.c --sarif can.sarif.json
node cli/meddrive-q8.mjs audit qnx/lowlevel_imu_driver.c --sarif imu.sarif.json
```

**Web UI Verification (`Static Analysis → QNX C99 Auditor`)**
```bash
# 1. Open Static Analysis -> select robotics_1khz_gimbal.c (20/100)
# 2. Inspect flagged rules: QNX-ISR-004, QNX-TIME-008, QNX-PRIO-002, QNX-SAFE-010
# 3. Click "Apply 1-Click QNX 8.0 Hardening Fix" -> Score reaches 100/100 CERTIFIED
# 4. Click "Export SARIF 2.1.0 JSON" to download the CI-ready SARIF report
```

### Self-Check Quiz (Step 3)
**Question:** Why must the 1 kHz trauma robotic stabilization arm use `CLOCK_MONOTONIC` instead of `CLOCK_REALTIME` in `TimerCreate()`?

- **A.** `CLOCK_MONOTONIC` is immune to NTP/PTP wall-clock adjustments that could stall or double-fire a 1 kHz control loop.
- **B.** `CLOCK_REALTIME` is not supported in QNX SDP 8.0.
- **C.** `CLOCK_MONOTONIC` automatically disables hardware interrupts.
- **D.** `CLOCK_REALTIME` has a minimum resolution of 1 second.

<details>
<summary>Reveal Answer &amp; Rationale</summary>

**Answer:** **A** — Wall-clock jumps during NTP/PTP synchronization can shift `CLOCK_REALTIME` timers forward or backward, violating deterministic 1 kHz robotics control periods.
</details>

---

## Step 4: Assembling the `mkifs` Boot Image & `.qvmconf` Hypervisor Partition (5 mins)

*Domain: mkifs · secpol · QNX Hypervisor*

Next, we assemble a minimal, hardened QNX SDP 8.0 Image File System (IFS) via `meddrive_q8.build` and isolate our two mixed-criticality guests via `meddrive_hypervisor.qvmconf`. In `meddrive_q8.build`, booting the instrumented `procnto-smp-instr` kernel enables low-overhead tracing, `slogger2 -s 2048k &` + `waitfor /dev/slog2` guarantees structured logging readiness before services start, and inline `secpol` type tags (`[type=med_rt_t]`, `[type=robo_rt_t]`, `[type=can_gw_t]`, `[type=imu_drv_t]`) enforce mandatory access control.

### Learning Objectives
- Verify `[virtual=x86_64,bios +compress] boot = { startup-x86 -D8250 ... procnto-smp-instr -v }`, `slogger2 -s 2048k`, `waitfor /dev/slog2`, `libc.so`/`libsocket.so`, `0550` permissions, and inline `secpol` tags in **Hypervisor → mkifs .build Validator**.
- Enforce disjoint physical core pinning (`cpu sched 63,r0` / `55,r1` for `meddrive_safety_rtos` vs. `cpu sched 20,r2` / `20,r3` for `automotive_adas_linux`), exclusive `smmu=safety_dom0` MMIO isolation, and read-only (`ro`) ADAS shared memory in **Hypervisor → .qvmconf Auditor**.

### Code Diff — `qnx/meddrive_hypervisor.qvmconf` (Unpinned Contention vs. Hardened Partition)

```diff
--- a/qnx/meddrive_hypervisor.qvmconf (UNAUDITED DRAFT)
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
+vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry ro
```

### Hands-On Commands

**Lint & Assemble the QNX SDP 8.0 Bootable IFS Image**
```bash
node cli/meddrive-q8.mjs lint-build qnx/meddrive_q8.build
node cli/meddrive-q8.mjs lint-qvm qnx/meddrive_hypervisor.qvmconf

mkifs -v qnx/meddrive_q8.build qnx/ifs/meddrive_q8_x86_64.ifs
dumpifs -v qnx/ifs/meddrive_q8_x86_64.ifs | head -n 30
```

**Launch the QNX Hypervisor Partitioning Config**
```bash
qvm @/etc/qvm/meddrive_hypervisor.qvmconf
```

### Self-Check Quiz (Step 4)
**Question:** In `meddrive_hypervisor.qvmconf`, what is achieved by combining `cpu sched 63,r0 / 55,r1` for Safety RTOS, `cpu sched 20,r2 / 20,r3` for ADAS Linux, and `vdev shmem ... ro` on the ADAS guest?

- **A.** Temporal isolation (disjoint physical cores) and spatial isolation (ADAS cannot overwrite medical shared memory) for ISO 26262 Freedom from Interference.
- **B.** Allowing the ADAS Linux guest to directly write to the physical IMU registers at `0xFE204000`.
- **C.** Disabling `slogger2` and `tracelogger` in the Safety RTOS image.
- **D.** Running both guests time-sliced on Core 0.

<details>
<summary>Reveal Answer &amp; Rationale</summary>

**Answer:** **A** — Disjoint physical core pinning prevents CPU starvation (temporal isolation), while read-only shmem and exclusive SMMU pass-through prevent memory corruption (spatial isolation).
</details>

---

## Step 5: Profiling Microsecond IPC Determinism with `tracelogger` & `traceprinter` (4 mins)

*Domain: tracelogger · QEMU · RPi5*

Finally, we prove hard real-time determinism quantitatively. Because `meddrive_q8.build` boots `procnto-smp-instr`, we can capture a microsecond kernel event log with `tracelogger`, decode it into human-readable thread scheduling and IPC events with `traceprinter`, and load it into **Tracing & Diagnostics → Trace Profiler** to compare an unprotected 14.8 ms priority-inversion spike against our hardened **118 µs P99** QNX 8.0 execution (0 deadline misses).

### Learning Objectives
- Capture a kernel trace on QNX SDP 8.0 (`tracelogger -n1 -f /tmp/meddrive.kev`) and decode it with `traceprinter`.
- Verify P99 IPC round-trip latency <= 200 µs (118 µs verified) and zero deadline misses in the MedDrive-Q8 **Trace Profiler**.
- Cross-compile and boot the complete MedDrive-Q8 image on **QEMU `x86_64`** (`qcc -Vgcc_ntox86_64`) or **Raspberry Pi 5** (`qcc -Vgcc_ntoaarch64le`).

### Hands-On Commands

**Capture & Decode QNX 8.0 Kernel Trace (`tracelogger` + `traceprinter`)**
```bash
# On QNX SDP 8.0 target running procnto-smp-instr:
tracelogger -n1 -f /tmp/meddrive.kev
traceprinter -f /tmp/meddrive.kev -o /tmp/meddrive_trace.txt
head -n 40 /tmp/meddrive_trace.txt
```

**Standard Build & Boot Commands — QEMU `x86_64` & Raspberry Pi 5 (`aarch64le`)**
```bash
# 1. Build all 4 C99 services & IFS for QEMU x86_64:
qcc -Vgcc_ntox86_64 -std=c99 -O2 -Wall -Wextra -I./qnx/include \
  -o qnx/bin/x86_64/medical_infusion_resmgr qnx/medical_infusion_resmgr.c
make -C qnx TARGET=x86_64 ifs

# 2. Boot 4-vCPU QEMU x86_64 target:
qemu-system-x86_64 -smp 4,cores=4,threads=1 -m 3072M -nographic \
  -kernel qnx/ifs/meddrive_q8_x86_64.ifs -serial mon:stdio -enable-kvm

# 3. Cross-compile all 4 C99 services & IFS for Raspberry Pi 5 (Cortex-A76):
qcc -Vgcc_ntoaarch64le -std=c99 -O2 -Wall -Wextra -I./qnx/include \
  -o qnx/bin/aarch64le/medical_infusion_resmgr qnx/medical_infusion_resmgr.c
make -C qnx TARGET=aarch64le ifs
```

### Self-Check Quiz (Step 5)
**Question:** Which kernel trace result proves QNX SDP 8.0 + Hypervisor determinism under a 98% ADAS AI perception spike?

- **A.** `med_infusion_mgr` (P63) and `robo_1khz_ctrl` (P55) sustain P99 IPC round-trip latency <= 200 µs (118 µs verified) with 0 deadline misses on cores 0–1.
- **B.** Priority inversion pushes medical IPC round-trip latency to 14,820 µs with 5 deadline misses.
- **C.** `procnto-smp` runs without instrumentation so `traceprinter` outputs 0 events.
- **D.** `adas_ai_guest` preempts Core 0 during cardiac arrhythmia interrupts.

<details>
<summary>Reveal Answer &amp; Rationale</summary>

**Answer:** **A** — Sub-200 µs P99 IPC latency with zero deadline misses across cores 0–1 while cores 2–3 run saturated ADAS perception proves deterministic Freedom from Interference.
</details>

---

## Summary & Next Steps

You have simulated mixed-criticality priority inversion and V2X trauma-center handoff, hardened a QNX Neutrino POSIX resource manager with `procmgr_ability()` + `PROCMGR_AOP_LOCK`, migrated a 1 kHz robotics arm to `InterruptAttachEvent()` + `CLOCK_MONOTONIC`, validated `mkifs` + `.qvmconf` hypervisor isolation, and verified sub-200 µs IPC determinism with `tracelogger` and `traceprinter`.

To reuse these safety primitives in your own QNX SDP 8.0 projects, export `qnx/include/libq8safe.h` (MIT-licensed), `cli/meddrive-q8.mjs`, and the full CycloneDX 1.5 SBOM from **Repository & Export**.
