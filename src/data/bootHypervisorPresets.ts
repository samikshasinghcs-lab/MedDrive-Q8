export const MKIFS_BUGGY_BUILD = `# MedDrive-Q8 mkifs Buildfile (UNAUDITED DRAFT — QEMU x86_64)
[virtual=x86_64,bios +compress] boot = {
    startup-x86 -v
    # BUG: Non-instrumented kernel prevents tracelogger / traceprinter verification
    PATH=/proc/boot procnto-smp -v
}

[+script] startup-script = {
    display_msg "Booting MedDrive-Q8 Draft Image..."
    # BUG: Services launched as root (uid=0) with no priority or partition flags
    medical_infusion_resmgr &
    robotics_1khz_gimbal &
    automotive_can_gateway &
    lowlevel_imu_driver &
}

[type=link] /bin/sh=/proc/boot/ksh

# BUG: Missing libc.so and libsocket.so runtime dependencies!
libm.so.3

[data=c]
[perms=0777] medical_infusion_resmgr=bin/medical_infusion_resmgr
[perms=0777] robotics_1khz_gimbal=bin/robotics_1khz_gimbal
[perms=0777] automotive_can_gateway=bin/automotive_can_gateway
[perms=0755] lowlevel_imu_driver=bin/lowlevel_imu_driver
ksh
`;

export const MKIFS_HARDENED_BUILD = `# MedDrive-Q8 Hardened mkifs Buildfile (QNX SDP 8.0 — QEMU x86_64 & RPi5 aarch64le)
[virtual=x86_64,bios +compress] boot = {
    startup-x86 -D8250 -v
    # Instrumented Neutrino microkernel for tracelogger / traceprinter determinism proof
    PATH=/proc/boot:/bin LD_LIBRARY_PATH=/proc/boot:/lib procnto-smp-instr -v -ae
}

[+script] startup-script = {
    procmgr_symlink ../../proc/boot/libc.so.6 /usr/lib/ldqnx-64.so.3
    display_msg "MedDrive-Q8 SDP 8.0 Booting..."
    slogger2 -s 2048k &
    waitfor /dev/slog2 2

    # Launch low-level hardware driver and safety-critical RT services with strict priorities + secpol types
    on -p 58 -C 0 lowlevel_imu_driver &
    on -p 63 -C 0 medical_infusion_resmgr &
    on -p 55 -C 1 robotics_1khz_gimbal &
    on -p 25 -C 1 automotive_can_gateway &
    waitfor /dev/meddrive_infusion 3
    waitfor /dev/robo_gimbal 3
    waitfor /dev/meddrive/can0 3

    # Launch QNX Hypervisor guest for isolated ADAS perception workload
    qvm @/etc/qvm/meddrive_hypervisor.qvmconf &
    reopen /dev/ser1
    [+session] ksh &
}

[type=link] /bin/sh=/proc/boot/ksh
[type=link] /dev/console=/dev/ser1

# Mandatory QNX SDP 8.0 shared libraries
libc.so
libsocket.so
libm.so
libslog2.so

[data=c]
[uid=0 gid=0 perms=0550 type=med_rt_t] medical_infusion_resmgr=bin/medical_infusion_resmgr
[uid=0 gid=0 perms=0550 type=robo_rt_t] robotics_1khz_gimbal=bin/robotics_1khz_gimbal
[uid=100 gid=100 perms=0550 type=can_gw_t] automotive_can_gateway=bin/automotive_can_gateway
[uid=0 gid=0 perms=0550 type=imu_drv_t] lowlevel_imu_driver=bin/lowlevel_imu_driver
[perms=0555] slogger2
[perms=0555] tracelogger
[perms=0555] qvm
[perms=0555] on
[perms=0555] ksh
`;

export const QVMCONF_BUGGY = `# MedDrive-Q8 QNX Hypervisor Config (UNAUDITED DRAFT)
# Guest 1: Safety RTOS (Medical + Robotics)
system meddrive_safety_rtos
ram 512M
# BUG: Missing explicit vCPU pinning (cpu sched) — allows ADAS contention!
cpu 2
load /ifs/meddrive_safety.ifs
pass loc 0xfe204000,0x100
# BUG: Overly permissive read-write shared memory exposed to untrusted ADAS guest
vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry rw

# Guest 2: Automotive ADAS Linux Guest
system automotive_adas_linux
ram 2048M
# BUG: Unpinned vCPUs can preempt physical cores 0-1
cpu 2
load /guests/adas_linux_Image
# BUG: Direct pass-through of safety IMU MMIO into untrusted ADAS guest!
pass loc 0xfe204000,0x100
vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry rw
`;

export const QVMCONF_HARDENED = `# MedDrive-Q8 Hardened QNX Hypervisor Partitioning (.qvmconf)
# Physical SoC: 4 Cores — Core 0-1 Reserved for Hard-RT Safety, Core 2-3 Isolated for ADAS

# Guest 1: QNX 8.0 Safety RTOS (Medical Priority 63 + Robotics Priority 55)
system meddrive_safety_rtos
ram 512M
cpu sched 63,r0
cpu sched 55,r1
load /ifs/meddrive_safety.ifs
# Exclusive IOMMU/SMMU pass-through of IMU & Infusion bus to Safety Guest only
pass loc 0xfe204000,0x100 smmu=safety_dom0
pass loc 0xfe208000,0x100 smmu=safety_dom0
# Safety guest publishes read-only telemetry mirror to ADAS
vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry ro_export

# Guest 2: Automotive ADAS Linux Guest (Perception & Path Planning)
system automotive_adas_linux
ram 2048M
cpu sched 20,r2
cpu sched 20,r3
load /guests/adas_linux_Image
# Isolated virtual CAN & virtio-net only — zero access to medical/robotics MMIO
vdev virtio-net loc 0x1c0a0000 intr gic:44 peer /dev/io-sock
vdev virtio-can loc 0x1c0b0000 intr gic:45
# Read-only shared memory channel prevents ADAS from mutating medical state
vdev shmem loc 0x40000000 hostdev /dev/shmem/med_telemetry ro
`;
