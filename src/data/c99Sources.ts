import { C99PresetFile } from '../types/workbench';

export const C99_PRESETS: C99PresetFile[] = [
  {
    id: 'medical',
    fileName: 'medical_infusion_resmgr.c',
    domain: 'Medical (Hard-RT)',
    priority: 'Priority 63 · Deadline < 200 µs',
    summary:
      'QNX SDP 8.0 infusion-pump safety governor & ECG/SpO2 resource manager (/dev/meddrive/infusion).',
    buggyCode: `/* MedDrive-Q8: Medical Infusion Pump Resource Manager (UNAUDITED DRAFT) */
#include <errno.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>

typedef struct {
    uint16_t type;
    double   rate_ml_hr;
    uint32_t ecg_bpm;
} infusion_cmd_t;

static pthread_mutex_t g_pump_lock;
static double g_current_rate = 12.5;

static void process_infusion_channel(int chid) {
    infusion_cmd_t msg;
    int rcvid;

    while (1) {
        rcvid = MsgReceive(chid, &msg, sizeof(msg), NULL);
        if (rcvid == 0) {
            continue;
        }
        double *audit_buf = (double *)malloc(sizeof(double) * 16);
        pthread_mutex_lock(&g_pump_lock);
        if (msg.rate_ml_hr > 0.0 && msg.rate_ml_hr <= 120.0) {
            g_current_rate = msg.rate_ml_hr;
        }
        pthread_mutex_unlock(&g_pump_lock);
        if (audit_buf != NULL) {
            free(audit_buf);
        }
        /* BUG: Early return on arrhythmia alert without MsgReply or MsgError */
        if (msg.ecg_bpm > 150U) {
            continue;
        }
    }
}

int main(void) {
    dispatch_t *dpp = dispatch_create();
    resmgr_attr_t rattr = {0};
    resmgr_connect_funcs_t connect_funcs;
    resmgr_io_funcs_t io_funcs;
    iofunc_attr_t attr;

    /* BUG: No PTHREAD_PRIO_INHERIT on mutex protecting Priority-63 pump state */
    pthread_mutex_init(&g_pump_lock, NULL);

    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &connect_funcs,
                     _RESMGR_IO_NFUNCS, &io_funcs);
    iofunc_attr_init(&attr, S_IFNAM | 0660, NULL, NULL);

    /* BUG: Unchecked resmgr_attach & running as root without procmgr_ability() */
    resmgr_attach(dpp, &rattr, "/dev/meddrive/infusion",
                  _FTYPE_ANY, 0, &connect_funcs, &io_funcs, &attr);

    int chid = ChannelCreate(0);
    process_infusion_channel(chid);
    return EXIT_SUCCESS;
}
`,
    hardenedCode: `/* MedDrive-Q8: Hardened Medical Infusion Pump Resource Manager (QNX SDP 8.0) */
#include <errno.h>
#include <pthread.h>
#include <sched.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include "libq8safe.h"

typedef struct {
    uint16_t type;
    double   rate_ml_hr;
    uint32_t ecg_bpm;
} infusion_cmd_t;

typedef struct {
    int32_t status;
    double  applied_rate_ml_hr;
} infusion_reply_t;

static pthread_mutex_t g_pump_lock;
static double g_current_rate = 12.5;
static double g_ring_audit_buf[16]; /* Deterministic static allocation */
static uint32_t g_ring_idx = 0U;

static int drop_root_abilities(void) {
    return procmgr_ability(
        0,
        PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AID_EOL,
        PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AID_PRIORITY,
        PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AID_CLOCKPERIOD,
        PROCMGR_AID_EOL
    );
}

static void process_infusion_channel(int chid, q8_watchdog_t *wd) {
    infusion_cmd_t msg;
    infusion_reply_t rep;
    q8_deadline_t dl;

    for (;;) {
        int rcvid = MsgReceive(chid, &msg, sizeof(msg), NULL);
        if (rcvid < 0) {
            continue;
        }
        if (rcvid == 0) {
            libq8safe_kick(wd);
            continue;
        }

        q8_deadline_start(&dl, 200000ULL); /* 200 us strict medical budget */
        pthread_mutex_lock(&g_pump_lock);
        if (msg.ecg_bpm > 150U) {
            g_current_rate = 0.0; /* Safe-state infusion interlock */
            rep.status = EPERM;
            rep.applied_rate_ml_hr = 0.0;
            pthread_mutex_unlock(&g_pump_lock);
            MsgError(rcvid, EPERM);
            libq8safe_kick(wd);
            continue;
        }

        if (msg.rate_ml_hr >= 0.0 && msg.rate_ml_hr <= 120.0) {
            g_current_rate = msg.rate_ml_hr;
            g_ring_audit_buf[g_ring_idx++ & 15U] = g_current_rate;
        }
        rep.status = EOK;
        rep.applied_rate_ml_hr = g_current_rate;
        pthread_mutex_unlock(&g_pump_lock);

        MsgReply(rcvid, EOK, &rep, sizeof(rep));
        q8_deadline_check(&dl);
        libq8safe_kick(wd);
    }
}

int main(void) {
    dispatch_t *dpp = dispatch_create();
    if (dpp == NULL) {
        return EXIT_FAILURE;
    }

    pthread_mutexattr_t mattr;
    pthread_mutexattr_init(&mattr);
    pthread_mutexattr_setprotocol(&mattr, PTHREAD_PRIO_INHERIT);
    if (pthread_mutex_init(&g_pump_lock, &mattr) != EOK) {
        return EXIT_FAILURE;
    }
    pthread_mutexattr_destroy(&mattr);

    resmgr_attr_t rattr = {0};
    resmgr_connect_funcs_t connect_funcs;
    resmgr_io_funcs_t io_funcs;
    iofunc_attr_t attr;

    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &connect_funcs,
                     _RESMGR_IO_NFUNCS, &io_funcs);
    iofunc_attr_init(&attr, S_IFNAM | 0660, NULL, NULL);

    int id = resmgr_attach(dpp, &rattr, "/dev/meddrive/infusion",
                           _FTYPE_ANY, 0, &connect_funcs, &io_funcs, &attr);
    if (id == -1) {
        return EXIT_FAILURE;
    }

    if (drop_root_abilities() != EOK) {
        return EXIT_FAILURE;
    }

    int chid = ChannelCreate(_NTO_CHF_UNBLOCK | _NTO_CHF_DISCONNECT);
    if (chid == -1) {
        return EXIT_FAILURE;
    }

    q8_watchdog_t wd;
    libq8safe_watchdog_init(&wd, "med_infusion_mgr", 500000ULL);
    process_infusion_channel(chid, &wd);
    return EXIT_SUCCESS;
}
`,
  },
  {
    id: 'robotics',
    fileName: 'robotics_1khz_gimbal.c',
    domain: 'Robotics (1 kHz Hard-RT)',
    priority: 'Priority 55 · 1000 µs Period',
    summary:
      'Active-stabilization trauma robotic arm compensating for 4.2G road shocks via monotonic timers and pulses.',
    buggyCode: `/* MedDrive-Q8: 1 kHz Active-Stabilization Robotic Arm (UNAUDITED DRAFT) */
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/neutrino.h>
#include <sys/siginfo.h>
#include <time.h>

static pthread_mutex_t g_imu_mutex;
static volatile double g_pitch_deg = 0.0;

/* BUG: Blocking malloc/printf/mutex calls inside kernel ISR! */
static const struct sigevent *imu_irq_handler(void *area, int id) {
    (void)area;
    (void)id;
    double *sample = (double *)malloc(sizeof(double));
    pthread_mutex_lock(&g_imu_mutex);
    if (sample != NULL) {
        *sample = g_pitch_deg * 0.98;
        printf("IMU IRQ pitch=%.3f\\n", *sample);
        free(sample);
    }
    pthread_mutex_unlock(&g_imu_mutex);
    return NULL;
}

int main(void) {
    struct sigevent ev;
    timer_t tid;
    struct _itimer itime;

    pthread_mutex_init(&g_imu_mutex, NULL);

    /* BUG: Legacy InterruptAttach executing user handler in kernel context */
    InterruptAttach(42, imu_irq_handler, NULL, 0, 0);

    int chid = ChannelCreate(0);
    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    SIGEV_PULSE_INIT(&ev, coid, 55, _PULSE_CODE_MINAVAIL, 0);

    /* BUG: CLOCK_REALTIME jumps on NTP/PTP updates and breaks 1 kHz determinism */
    TimerCreate(CLOCK_REALTIME, &ev);
    itime.nsec = 1000000ULL;
    itime.interval_nsec = 1000000ULL;
    TimerSettime(tid, 0, &itime, NULL);

    struct _pulse pulse;
    while (1) {
        MsgReceivePulse(chid, &pulse, sizeof(pulse), NULL);
        /* BUG: No watchdog kick inside 1 kHz deterministic loop */
        g_pitch_deg *= 0.92;
    }
    return 0;
}
`,
    hardenedCode: `/* MedDrive-Q8: Hardened 1 kHz Active-Stabilization Robotic Arm (QNX SDP 8.0) */
#include <errno.h>
#include <pthread.h>
#include <stdint.h>
#include <stdlib.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include <sys/siginfo.h>
#include <time.h>
#include "libq8safe.h"

#define PULSE_CODE_1KHZ_TICK (_PULSE_CODE_MINAVAIL + 1)
#define PULSE_CODE_IMU_IRQ   (_PULSE_CODE_MINAVAIL + 2)
#define IMU_IRQ_VECTOR       42

typedef struct {
    double roll_deg;
    double pitch_deg;
    double yaw_deg;
} gimbal_state_t;

static pthread_mutex_t g_imu_mutex;
static gimbal_state_t g_gimbal = {0.0, 0.0, 0.0};

static void compute_pid_stabilization(gimbal_state_t *st) {
    /* Deterministic O(1) PID damping — zero heap allocation */
    st->roll_deg  *= 0.84;
    st->pitch_deg *= 0.84;
    st->yaw_deg   *= 0.86;
}

int main(void) {
    if (ThreadCtl(_NTO_TCTL_IO, 0) == -1) {
        return EXIT_FAILURE;
    }

    pthread_mutexattr_t mattr;
    pthread_mutexattr_init(&mattr);
    pthread_mutexattr_setprotocol(&mattr, PTHREAD_PRIO_INHERIT);
    if (pthread_mutex_init(&g_imu_mutex, &mattr) != EOK) {
        return EXIT_FAILURE;
    }
    pthread_mutexattr_destroy(&mattr);

    int chid = ChannelCreate(_NTO_CHF_UNBLOCK);
    if (chid == -1) {
        return EXIT_FAILURE;
    }
    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    if (coid == -1) {
        return EXIT_FAILURE;
    }

    /* IST Pattern: InterruptAttachEvent + SIGEV_PULSE_INIT (never blocks kernel) */
    struct sigevent irq_ev;
    SIGEV_PULSE_INIT(&irq_ev, coid, 56, PULSE_CODE_IMU_IRQ, 0);
    int irq_id = InterruptAttachEvent(IMU_IRQ_VECTOR, &irq_ev, _NTO_INTR_FLAGS_TRK_MSK);
    if (irq_id == -1) {
        return EXIT_FAILURE;
    }

    /* Drop root privileges after hardware IRQ binding */
    if (procmgr_ability(
            0,
            PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AID_EOL,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AID_PRIORITY,
            PROCMGR_AID_EOL) != EOK) {
        return EXIT_FAILURE;
    }

    /* 1 kHz Monotonic Timer */
    struct sigevent timer_ev;
    SIGEV_PULSE_INIT(&timer_ev, coid, 55, PULSE_CODE_1KHZ_TICK, 0);
    int tid = TimerCreate(CLOCK_MONOTONIC, &timer_ev);
    if (tid == -1) {
        return EXIT_FAILURE;
    }

    struct _itimer itime = {.nsec = 1000000ULL, .interval_nsec = 1000000ULL};
    if (TimerSettime(tid, 0, &itime, NULL) == -1) {
        return EXIT_FAILURE;
    }

    q8_watchdog_t wd;
    q8_deadline_t dl;
    libq8safe_watchdog_init(&wd, "robo_1khz_ctrl", 2000000ULL);

    struct _pulse pulse;
    for (;;) {
        if (MsgReceivePulse(chid, &pulse, sizeof(pulse), NULL) == -1) {
            continue;
        }
        q8_deadline_start(&dl, 200000ULL);
        pthread_mutex_lock(&g_imu_mutex);
        if (pulse.code == PULSE_CODE_IMU_IRQ) {
            InterruptUnmask(IMU_IRQ_VECTOR, irq_id);
        }
        compute_pid_stabilization(&g_gimbal);
        pthread_mutex_unlock(&g_imu_mutex);
        q8_deadline_check(&dl);
        libq8safe_kick(&wd);
    }

    return EXIT_SUCCESS;
}
`,
  },
  {
    id: 'automotive',
    fileName: 'automotive_can_gateway.c',
    domain: 'Automotive (Mixed-Criticality)',
    priority: 'Priority 25 · Hypervisor Isolated',
    summary:
      'CAN-bus emergency braking gateway bridging isolated ADAS Guest VM to safety telemetry channel.',
    buggyCode: `/* MedDrive-Q8: Automotive CAN-Bus Gateway (UNAUDITED DRAFT) */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/neutrino.h>

typedef struct {
    uint32_t can_id;
    uint8_t  dlc;
    uint8_t  data[8];
} can_frame_t;

int main(void) {
    /* BUG: _NTO_CHF_FIXED_PRIORITY disables QNX Neutrino priority inheritance! */
    int chid = ChannelCreate(_NTO_CHF_FIXED_PRIORITY);

    dispatch_t *dpp = dispatch_create();
    resmgr_attr_t rattr = {0};
    resmgr_connect_funcs_t cfuncs;
    resmgr_io_funcs_t ifuncs;
    iofunc_attr_t attr;

    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &cfuncs, _RESMGR_IO_NFUNCS, &ifuncs);
    iofunc_attr_init(&attr, S_IFNAM | 0666, NULL, NULL);

    /* BUG: Unchecked resmgr_attach and no procmgr_ability drop */
    resmgr_attach(dpp, &rattr, "/dev/meddrive/can0",
                  _FTYPE_ANY, 0, &cfuncs, &ifuncs, &attr);

    dispatch_context_t *ctp = dispatch_context_alloc(dpp);
    while (1) {
        /* BUG: Unchecked dispatch_block return value */
        ctp = dispatch_block(ctp);
        can_frame_t *frame = (can_frame_t *)calloc(1, sizeof(can_frame_t));
        dispatch_handler(ctp);
        free(frame);
    }

    (void)chid;
    return 0;
}
`,
    hardenedCode: `/* MedDrive-Q8: Hardened Automotive CAN-Bus Gateway (QNX SDP 8.0) */
#include <errno.h>
#include <stdint.h>
#include <stdlib.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include "libq8safe.h"

typedef struct {
    uint32_t can_id;
    uint8_t  dlc;
    uint8_t  data[8];
} can_frame_t;

static can_frame_t g_can_ring[64]; /* Static bounded CAN RX ring */

int main(void) {
    /* Allow QNX Neutrino priority floating / inheritance — no FIXED_PRIORITY */
    int chid = ChannelCreate(_NTO_CHF_UNBLOCK | _NTO_CHF_DISCONNECT);
    if (chid == -1) {
        return EXIT_FAILURE;
    }

    dispatch_t *dpp = dispatch_create_channel(chid, 0);
    if (dpp == NULL) {
        return EXIT_FAILURE;
    }

    resmgr_attr_t rattr = {0};
    rattr.nparts_max = 2;
    rattr.msg_max_size = 512;

    resmgr_connect_funcs_t cfuncs;
    resmgr_io_funcs_t ifuncs;
    iofunc_attr_t attr;

    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &cfuncs, _RESMGR_IO_NFUNCS, &ifuncs);
    iofunc_attr_init(&attr, S_IFNAM | 0660, NULL, NULL);

    if (resmgr_attach(dpp, &rattr, "/dev/meddrive/can0",
                      _FTYPE_ANY, 0, &cfuncs, &ifuncs, &attr) == -1) {
        return EXIT_FAILURE;
    }

    /* Drop root abilities before servicing untrusted ADAS Guest IPC */
    if (procmgr_ability(
            0,
            PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AID_EOL,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AID_PRIORITY,
            PROCMGR_AID_EOL) != EOK) {
        return EXIT_FAILURE;
    }

    dispatch_context_t *ctp = dispatch_context_alloc(dpp);
    if (ctp == NULL) {
        return EXIT_FAILURE;
    }

    q8_watchdog_t wd;
    libq8safe_watchdog_init(&wd, "auto_can_gw", 5000000ULL);
    uint32_t slot = 0U;

    for (;;) {
        ctp = dispatch_block(ctp);
        if (ctp == NULL) {
            if (errno == EINTR) {
                continue;
            }
            break;
        }
        g_can_ring[slot++ & 63U].dlc = 8U;
        dispatch_handler(ctp);
        libq8safe_kick(&wd);
    }

    return EXIT_SUCCESS;
}
`,
  },
  {
    id: 'driver',
    fileName: 'lowlevel_imu_driver.c',
    domain: 'Low-Level Driver (MMIO)',
    priority: 'Priority 58 · Hardware I/O',
    summary:
      'Direct MMIO 6-DOF inertial sensor driver using mmap_device_io, ThreadCtl(_NTO_TCTL_IO), and InterruptAttachEvent.',
    buggyCode: `/* MedDrive-Q8: Low-Level 6-DOF IMU MMIO Driver (UNAUDITED DRAFT) */
#include <hw/inout.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <sys/neutrino.h>

#define IMU_PHYS_BASE 0xFE204000ULL
#define IMU_REG_LEN   0x100U

int main(void) {
    /* BUG: Missing ThreadCtl(_NTO_TCTL_IO, 0) before hardware I/O */
    /* BUG: Unchecked mmap_device_io return value (no MAP_DEVICE_FAILED check) */
    uintptr_t reg_base = mmap_device_io(IMU_REG_LEN, IMU_PHYS_BASE);

    while (1) {
        uint32_t accel_x = in32(reg_base + 0x04U);
        uint32_t accel_y = in32(reg_base + 0x08U);
        uint32_t *scratch = (uint32_t *)malloc(sizeof(uint32_t) * 4);
        if (scratch != NULL) {
            scratch[0] = accel_x ^ accel_y;
            free(scratch);
        }
        /* BUG: Missing watchdog heartbeat inside hardware polling loop */
    }
    return 0;
}
`,
    hardenedCode: `/* MedDrive-Q8: Hardened Low-Level 6-DOF IMU MMIO Driver (QNX SDP 8.0) */
#include <errno.h>
#include <hw/inout.h>
#include <stdint.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include <sys/siginfo.h>
#include <time.h>
#include "libq8safe.h"

#define IMU_PHYS_BASE       0xFE204000ULL
#define IMU_REG_LEN         0x100U
#define IMU_IRQ_LINE        42
#define PULSE_CODE_IMU_DATA (_PULSE_CODE_MINAVAIL + 4)

int main(void) {
    /* Required QNX Neutrino I/O privilege acquisition */
    if (ThreadCtl(_NTO_TCTL_IO, 0) == -1) {
        return EXIT_FAILURE;
    }

    uintptr_t reg_base = mmap_device_io(IMU_REG_LEN, IMU_PHYS_BASE);
    if (reg_base == (uintptr_t)MAP_DEVICE_FAILED) {
        return EXIT_FAILURE;
    }

    int chid = ChannelCreate(_NTO_CHF_UNBLOCK);
    if (chid == -1) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }
    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    if (coid == -1) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }

    struct sigevent ev;
    SIGEV_PULSE_INIT(&ev, coid, 58, PULSE_CODE_IMU_DATA, 0);
    int iid = InterruptAttachEvent(IMU_IRQ_LINE, &ev, _NTO_INTR_FLAGS_TRK_MSK);
    if (iid == -1) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }

    /* Drop unneeded root abilities while retaining mapped I/O handle */
    if (procmgr_ability(
            0,
            PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AID_EOL,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AID_IO,
            PROCMGR_AID_EOL) != EOK) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }

    q8_watchdog_t wd;
    libq8safe_watchdog_init(&wd, "lowlevel_imu_drv", 1000000ULL);

    struct _pulse pulse;
    uint32_t sample_frame[4] = {0U, 0U, 0U, 0U};

    for (;;) {
        if (MsgReceivePulse(chid, &pulse, sizeof(pulse), NULL) == -1) {
            continue;
        }
        sample_frame[0] = in32(reg_base + 0x04U);
        sample_frame[1] = in32(reg_base + 0x08U);
        sample_frame[2] = in32(reg_base + 0x0CU);
        sample_frame[3] = sample_frame[0] ^ sample_frame[1] ^ sample_frame[2];
        out32(reg_base + 0x10U, 0x1U); /* Clear IMU IRQ latch */
        InterruptUnmask(IMU_IRQ_LINE, iid);
        libq8safe_kick(&wd);
    }

    munmap_device_io(reg_base, IMU_REG_LEN);
    return EXIT_SUCCESS;
}
`,
  },
];
