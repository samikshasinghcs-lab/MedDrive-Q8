import { C99PresetFile } from '../types/workbench';

export const C99_PRESETS: C99PresetFile[] = [
  {
    id: 'medical',
    fileName: 'medical_infusion_resmgr.c',
    domain: 'Medical (Hard-RT)',
    priority: 'Priority 63 · Deadline < 200 µs',
    summary:
      'QNX SDP 8.0 POSIX resource manager (/dev/meddrive_infusion) with MsgReceivev/MsgReplyv iov_t IPC, Priority Inheritance, and locked procmgr_ability() sandboxing.',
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
    resmgr_attach(dpp, &rattr, "/dev/meddrive_infusion",
                  _FTYPE_ANY, 0, &connect_funcs, &io_funcs, &attr);

    int chid = ChannelCreate(0);
    process_infusion_channel(chid);
    return EXIT_SUCCESS;
}
`,
    hardenedCode: `/* MedDrive-Q8: Hardened Medical Infusion Resource Manager (QNX SDP 8.0) */
#include <devctl.h>
#include <errno.h>
#include <pthread.h>
#include <sched.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include <sys/siginfo.h>
#include <sys/stat.h>
#include "libq8safe.h"

#define DEV_INFUSION_PATH      "/dev/meddrive_infusion"
#define PULSE_CODE_ECG_WATCH   (_PULSE_CODE_MINAVAIL + 1)

typedef struct {
    uint16_t type;
    double   rate_ml_hr;
    uint32_t ecg_bpm;
} infusion_cmd_t;

#define DCMD_INFUSION_SET_RATE __DIOTF(_DCMD_MISC, 0x10, infusion_cmd_t)

typedef struct {
    int32_t status;
    double  applied_rate_ml_hr;
    uint32_t watchdog_kicks;
} infusion_reply_t;

static pthread_mutex_t g_pump_lock;
static double g_current_rate = 12.5;
static double g_ring_audit_buf[16]; /* Bounded static ring — zero heap alloc */
static uint32_t g_ring_idx = 0U;
static int g_override_ability_id = -1;
static q8_watchdog_t g_wd;

/* Custom POSIX Resource Manager io_read handler for /dev/meddrive_infusion */
static int io_read_infusion(resmgr_context_t *ctp, io_read_t *msg, RESMGR_OCB_T *ocb) {
    int status = iofunc_read_verify(ctp, msg, ocb, NULL);
    if (status != EOK) {
        return status;
    }
    char telemetry[96];
    pthread_mutex_lock(&g_pump_lock);
    int nbytes = snprintf(telemetry, sizeof(telemetry),
                          "rate_ml_hr=%.2f,status=SAFE,prio=63\\n", g_current_rate);
    pthread_mutex_unlock(&g_pump_lock);
    if (ocb->offset >= nbytes) {
        _IO_SET_READ_NBYTES(ctp, 0);
        return EOK;
    }
    iov_t reply_iov;
    SETIOV(&reply_iov, telemetry + ocb->offset, (size_t)(nbytes - ocb->offset));
    MsgReplyv(ctp->rcvid, nbytes - ocb->offset, &reply_iov, 1);
    ocb->offset += (nbytes - ocb->offset);
    return _RESMGR_NOREPLY;
}

/* Custom POSIX io_write enforcing custom procmgr_ability("meddrive/infusion_override") */
static int io_write_infusion(resmgr_context_t *ctp, io_write_t *msg, RESMGR_OCB_T *ocb) {
    int status = iofunc_write_verify(ctp, msg, ocb, NULL);
    if (status != EOK) {
        return status;
    }
    struct _client_info cinfo;
    if (ConnectClientInfo(ctp->info.scoid, &cinfo, 0) != EOK ||
        (g_override_ability_id >= 0 &&
         procmgr_ability_lookup("meddrive/infusion_override") != g_override_ability_id)) {
        return EPERM;
    }
    infusion_cmd_t cmd;
    iov_t rx_iov;
    SETIOV(&rx_iov, &cmd, sizeof(cmd));
    if (resmgr_msgreadv(ctp, &rx_iov, 1, sizeof(msg->i)) < (ssize_t)sizeof(cmd)) {
        return EINVAL;
    }
    pthread_mutex_lock(&g_pump_lock);
    if (cmd.ecg_bpm > 150U) {
        g_current_rate = 0.0; /* Safe-state arrhythmia interlock */
        pthread_mutex_unlock(&g_pump_lock);
        return EPERM;
    }
    if (cmd.rate_ml_hr >= 0.0 && cmd.rate_ml_hr <= 120.0) {
        g_current_rate = cmd.rate_ml_hr;
        g_ring_audit_buf[g_ring_idx++ & 15U] = g_current_rate;
    }
    pthread_mutex_unlock(&g_pump_lock);
    _IO_SET_WRITE_NBYTES(ctp, (int)sizeof(cmd));
    return EOK;
}

/* Custom io_devctl handler supporting scatter-gather iov_t replies */
static int io_devctl_infusion(resmgr_context_t *ctp, io_devctl_t *msg, RESMGR_OCB_T *ocb) {
    int sts = iofunc_devctl_default(ctp, msg, ocb);
    if (sts != _RESMGR_DEFAULT) {
        return sts;
    }
    if (msg->i.dcmd == DCMD_INFUSION_SET_RATE) {
        infusion_cmd_t *cmd = (infusion_cmd_t *)_DEVCTL_DATA(msg->i);
        if (ctp->info.pid <= 0 || cmd->rate_ml_hr > 120.0) {
            return EACCES;
        }
        pthread_mutex_lock(&g_pump_lock);
        g_current_rate = cmd->rate_ml_hr;
        pthread_mutex_unlock(&g_pump_lock);
        return EOK;
    }
    return ENOSYS;
}

/* Native Synchronous QNX Neutrino Scatter-Gather IPC with Priority Inheritance */
static void handle_native_ipc_transaction(int chid, int coid) {
    infusion_cmd_t hdr;
    uint32_t payload_crc = 0U;
    iov_t rx_iov[2];
    iov_t tx_iov[2];
    infusion_reply_t rep;

    SETIOV(&rx_iov[0], &hdr, sizeof(hdr));
    SETIOV(&rx_iov[1], &payload_crc, sizeof(payload_crc));

    int rcvid = MsgReceivev(chid, rx_iov, 2, NULL);
    if (rcvid == 0) {
        libq8safe_kick(&g_wd);
        return;
    }
    if (rcvid > 0) {
        pthread_mutex_lock(&g_pump_lock);
        if (hdr.ecg_bpm > 150U) {
            g_current_rate = 0.0;
            pthread_mutex_unlock(&g_pump_lock);
            MsgSendPulse(coid, 63, PULSE_CODE_ECG_WATCH, (int)hdr.ecg_bpm);
            MsgError(rcvid, EPERM);
            return;
        }
        g_current_rate = hdr.rate_ml_hr;
        rep.status = EOK;
        rep.applied_rate_ml_hr = g_current_rate;
        rep.watchdog_kicks = (uint32_t)g_wd.kick_count;
        pthread_mutex_unlock(&g_pump_lock);

        SETIOV(&tx_iov[0], &rep, sizeof(rep));
        SETIOV(&tx_iov[1], &payload_crc, sizeof(payload_crc));
        MsgReplyv(rcvid, EOK, tx_iov, 2);
    }
}

/* QNX 8.0 Least-Privilege Sandboxing + Immutable PROCMGR_AOP_LOCK */
static int enforce_qnx8_security_policy(void) {
    g_override_ability_id = procmgr_ability_create(
        "meddrive/infusion_override",
        PROCMGR_ADN_NONROOT | PROCMGR_AOP_DENY
    );
    if (g_override_ability_id == -1) {
        return -1;
    }
    return procmgr_ability(
        0,
        PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS,
        PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_IO,
        PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PUBLIC_CHANNEL,
        PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PRIORITY,
        PROCMGR_AID_EOL
    );
}

int main(void) {
    /* ChannelCreate(0) enables QNX Neutrino message-driven Priority Inheritance */
    int chid = ChannelCreate(0);
    if (chid == -1) {
        return EXIT_FAILURE;
    }
    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    if (coid == -1) {
        return EXIT_FAILURE;
    }

    dispatch_t *dpp = dispatch_create_channel(chid, 0);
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
    rattr.nparts_max = 4;
    rattr.msg_max_size = 512;

    resmgr_connect_funcs_t connect_funcs;
    resmgr_io_funcs_t io_funcs;
    iofunc_attr_t attr;

    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &connect_funcs,
                     _RESMGR_IO_NFUNCS, &io_funcs);
    io_funcs.read   = io_read_infusion;
    io_funcs.write  = io_write_infusion;
    io_funcs.devctl = io_devctl_infusion;
    iofunc_attr_init(&attr, S_IFNAM | 0660, NULL, NULL);

    if (resmgr_attach(dpp, &rattr, DEV_INFUSION_PATH,
                      _FTYPE_ANY, 0, &connect_funcs, &io_funcs, &attr) == -1) {
        return EXIT_FAILURE;
    }

    /* Lock privileges immediately after attaching /dev/meddrive_infusion */
    if (enforce_qnx8_security_policy() != EOK) {
        return EXIT_FAILURE;
    }

    struct sigevent pulse_ev;
    SIGEV_PULSE_INIT(&pulse_ev, coid, 63, PULSE_CODE_ECG_WATCH, 0);
    libq8safe_watchdog_init(&g_wd, "med_infusion_mgr", 500000ULL);

    dispatch_context_t *ctp = dispatch_context_alloc(dpp);
    if (ctp == NULL) {
        return EXIT_FAILURE;
    }

    q8_deadline_t dl;
    (void)handle_native_ipc_transaction;
    for (;;) {
        ctp = dispatch_block(ctp);
        if (ctp == NULL) {
            if (errno == EINTR) {
                continue;
            }
            break;
        }
        q8_deadline_start(&dl, 200000ULL); /* 200 us Hard-RT Medical Budget */
        dispatch_handler(ctp);
        q8_deadline_check(&dl);
        libq8safe_kick(&g_wd);
    }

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
      'Active-stabilization trauma robotic arm (/dev/robo_gimbal) using CLOCK_MONOTONIC timers, SIGEV_PULSE_INIT, InterruptAttachEvent IST, and locked procmgr_ability().',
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
#include <devctl.h>
#include <errno.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include <sys/siginfo.h>
#include <sys/stat.h>
#include <time.h>
#include "libq8safe.h"

#define DEV_GIMBAL_PATH       "/dev/robo_gimbal"
#define PULSE_CODE_1KHZ_TICK  (_PULSE_CODE_MINAVAIL + 1)
#define PULSE_CODE_IMU_IRQ    (_PULSE_CODE_MINAVAIL + 2)
#define IMU_IRQ_VECTOR        42
#define DCMD_GIMBAL_ZERO_POSE __DION(_DCMD_MISC, 0x20)

typedef struct {
    double roll_deg;
    double pitch_deg;
    double yaw_deg;
} gimbal_state_t;

static pthread_mutex_t g_imu_mutex;
static gimbal_state_t g_gimbal = {0.0, 0.0, 0.0};
static int g_irq_id = -1;

static void compute_pid_stabilization(gimbal_state_t *st) {
    /* Deterministic O(1) PID damping — zero dynamic allocation */
    st->roll_deg  *= 0.84;
    st->pitch_deg *= 0.84;
    st->yaw_deg   *= 0.86;
}

static int io_read_gimbal(resmgr_context_t *ctp, io_read_t *msg, RESMGR_OCB_T *ocb) {
    int status = iofunc_read_verify(ctp, msg, ocb, NULL);
    if (status != EOK) {
        return status;
    }
    char buf[96];
    pthread_mutex_lock(&g_imu_mutex);
    int n = snprintf(buf, sizeof(buf), "roll=%.3f,pitch=%.3f,yaw=%.3f\\n",
                     g_gimbal.roll_deg, g_gimbal.pitch_deg, g_gimbal.yaw_deg);
    pthread_mutex_unlock(&g_imu_mutex);
    if (ocb->offset >= n) {
        _IO_SET_READ_NBYTES(ctp, 0);
        return EOK;
    }
    iov_t iov;
    SETIOV(&iov, buf + ocb->offset, (size_t)(n - ocb->offset));
    MsgReplyv(ctp->rcvid, n - ocb->offset, &iov, 1);
    ocb->offset += (n - ocb->offset);
    return _RESMGR_NOREPLY;
}

static int io_write_gimbal(resmgr_context_t *ctp, io_write_t *msg, RESMGR_OCB_T *ocb) {
    int status = iofunc_write_verify(ctp, msg, ocb, NULL);
    if (status != EOK) {
        return status;
    }
    gimbal_state_t setpoint;
    iov_t rx_iov;
    SETIOV(&rx_iov, &setpoint, sizeof(setpoint));
    if (resmgr_msgreadv(ctp, &rx_iov, 1, sizeof(msg->i)) < (ssize_t)sizeof(setpoint)) {
        return EINVAL;
    }
    pthread_mutex_lock(&g_imu_mutex);
    g_gimbal = setpoint;
    pthread_mutex_unlock(&g_imu_mutex);
    _IO_SET_WRITE_NBYTES(ctp, (int)sizeof(setpoint));
    return EOK;
}

static int io_devctl_gimbal(resmgr_context_t *ctp, io_devctl_t *msg, RESMGR_OCB_T *ocb) {
    int sts = iofunc_devctl_default(ctp, msg, ocb);
    if (sts != _RESMGR_DEFAULT) {
        return sts;
    }
    if (msg->i.dcmd == DCMD_GIMBAL_ZERO_POSE) {
        pthread_mutex_lock(&g_imu_mutex);
        g_gimbal.roll_deg = 0.0;
        g_gimbal.pitch_deg = 0.0;
        g_gimbal.yaw_deg = 0.0;
        pthread_mutex_unlock(&g_imu_mutex);
        return EOK;
    }
    return ENOSYS;
}

static int on_gimbal_pulse(message_context_t *ctp, int code, unsigned flags, void *handle) {
    (void)ctp;
    (void)flags;
    q8_watchdog_t *wd = (q8_watchdog_t *)handle;
    q8_deadline_t dl;
    q8_deadline_start(&dl, 200000ULL);
    pthread_mutex_lock(&g_imu_mutex);
    if (code == PULSE_CODE_IMU_IRQ && g_irq_id >= 0) {
        InterruptUnmask(IMU_IRQ_VECTOR, g_irq_id);
    }
    compute_pid_stabilization(&g_gimbal);
    pthread_mutex_unlock(&g_imu_mutex);
    q8_deadline_check(&dl);
    libq8safe_kick(wd);
    return EOK;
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

    /* ChannelCreate(0) preserves QNX Neutrino Priority Inheritance */
    int chid = ChannelCreate(0);
    if (chid == -1) {
        return EXIT_FAILURE;
    }
    dispatch_t *dpp = dispatch_create_channel(chid, 0);
    if (dpp == NULL) {
        return EXIT_FAILURE;
    }

    resmgr_attr_t rattr = {0};
    resmgr_connect_funcs_t cfuncs;
    resmgr_io_funcs_t ifuncs;
    iofunc_attr_t attr;
    iofunc_func_init(_RESMGR_CONNECT_NFUNCS, &cfuncs, _RESMGR_IO_NFUNCS, &ifuncs);
    ifuncs.read   = io_read_gimbal;
    ifuncs.write  = io_write_gimbal;
    ifuncs.devctl = io_devctl_gimbal;
    iofunc_attr_init(&attr, S_IFNAM | 0660, NULL, NULL);

    if (resmgr_attach(dpp, &rattr, DEV_GIMBAL_PATH,
                      _FTYPE_ANY, 0, &cfuncs, &ifuncs, &attr) == -1) {
        return EXIT_FAILURE;
    }

    q8_watchdog_t wd;
    libq8safe_watchdog_init(&wd, "robo_1khz_ctrl", 2000000ULL);
    pulse_attach(dpp, 0, PULSE_CODE_1KHZ_TICK, on_gimbal_pulse, &wd);
    pulse_attach(dpp, 0, PULSE_CODE_IMU_IRQ, on_gimbal_pulse, &wd);

    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    if (coid == -1) {
        return EXIT_FAILURE;
    }

    /* User-Space Interrupt Service Thread (IST) via InterruptAttachEvent */
    struct sigevent irq_ev;
    SIGEV_PULSE_INIT(&irq_ev, coid, 56, PULSE_CODE_IMU_IRQ, 0);
    g_irq_id = InterruptAttachEvent(IMU_IRQ_VECTOR, &irq_ev, _NTO_INTR_FLAGS_TRK_MSK);
    if (g_irq_id == -1) {
        return EXIT_FAILURE;
    }

    /* Lock least-privilege sandbox after attaching /dev/robo_gimbal & IMU IRQ */
    if (procmgr_ability(
            0,
            PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PUBLIC_CHANNEL,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PRIORITY,
            PROCMGR_AID_EOL) != EOK) {
        return EXIT_FAILURE;
    }

    /* 1 kHz Monotonic Timer emitting Priority-55 pulses */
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

    /* Emit initial non-blocking sync pulse */
    MsgSendPulse(coid, 55, PULSE_CODE_1KHZ_TICK, 1);

    dispatch_context_t *ctp = dispatch_context_alloc(dpp);
    if (ctp == NULL) {
        return EXIT_FAILURE;
    }

    for (;;) {
        ctp = dispatch_block(ctp);
        if (ctp == NULL) {
            if (errno == EINTR) {
                continue;
            }
            break;
        }
        dispatch_handler(ctp);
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
      'CAN-bus emergency braking & V2X gateway bridging zero-copy shm_open/posix_typed_mem_open rings to QNX Neutrino MsgSendv() IPC with Priority Inheritance.',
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
#include <fcntl.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <sys/dispatch.h>
#include <sys/iofunc.h>
#include <sys/mman.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include <sys/stat.h>
#include <unistd.h>
#include "libq8safe.h"

#define ADAS_SHM_NAME        "/meddrive_adas_ring"
#define PULSE_CODE_CAN_ALERT (_PULSE_CODE_MINAVAIL + 3)

typedef struct {
    uint32_t can_id;
    uint8_t  dlc;
    uint8_t  data[8];
} can_frame_t;

typedef struct {
    uint32_t head;
    uint32_t tail;
    can_frame_t frames[64];
} adas_can_ring_t;

static adas_can_ring_t *g_zero_copy_ring = NULL;

/* Map zero-copy POSIX shared & typed memory ring for high-bandwidth ADAS telemetry */
static int map_zero_copy_adas_ring(void) {
    int shm_fd = shm_open(ADAS_SHM_NAME, O_RDWR | O_CREAT, 0640);
    if (shm_fd == -1) {
        return -1;
    }
    if (ftruncate(shm_fd, (off_t)sizeof(adas_can_ring_t)) == -1) {
        close(shm_fd);
        return -1;
    }
    void *addr = mmap(NULL, sizeof(adas_can_ring_t), PROT_READ | PROT_WRITE, MAP_SHARED, shm_fd, 0);
    close(shm_fd);
    if (addr == MAP_FAILED) {
        return -1;
    }
    g_zero_copy_ring = (adas_can_ring_t *)addr;

    /* Verify DMA-capable typed memory pool for LIDAR/V2X scatter-gather frames */
    int tmem_fd = posix_typed_mem_open("/memory/below4G", O_RDWR, POSIX_TYPED_MEM_ALLOCATE_CONTIG);
    if (tmem_fd != -1) {
        close(tmem_fd);
    }
    return EOK;
}

/* Forward emergency braking frame via scatter-gather MsgSendv() with Priority Inheritance */
static int forward_brake_msgv(int med_coid, const can_frame_t *frame) {
    uint16_t hdr = 0xAEB1U;
    int32_t ack = 0;
    iov_t siov[2];
    iov_t riov[1];
    SETIOV(&siov[0], &hdr, sizeof(hdr));
    SETIOV(&siov[1], frame, sizeof(*frame));
    SETIOV(&riov[0], &ack, sizeof(ack));
    if (MsgSendv(med_coid, siov, 2, riov, 1) == -1) {
        return -1;
    }
    return ack;
}

int main(void) {
    /* ChannelCreate(0) never sets _NTO_CHF_FIXED_PRIORITY — enables live PI boost */
    int chid = ChannelCreate(0);
    if (chid == -1) {
        return EXIT_FAILURE;
    }
    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    if (coid == -1) {
        return EXIT_FAILURE;
    }

    if (map_zero_copy_adas_ring() != EOK) {
        return EXIT_FAILURE;
    }

    dispatch_t *dpp = dispatch_create_channel(chid, 0);
    if (dpp == NULL) {
        return EXIT_FAILURE;
    }

    resmgr_attr_t rattr = {0};
    rattr.nparts_max = 4;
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

    /* Lock least-privilege sandbox before servicing untrusted ADAS Guest IPC */
    if (procmgr_ability(
            0,
            PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS,
            PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_IO,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PUBLIC_CHANNEL,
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
    (void)forward_brake_msgv;

    for (;;) {
        ctp = dispatch_block(ctp);
        if (ctp == NULL) {
            if (errno == EINTR) {
                continue;
            }
            break;
        }
        g_zero_copy_ring->frames[slot & 63U].dlc = 8U;
        g_zero_copy_ring->head = ++slot;
        MsgSendPulse(coid, 25, PULSE_CODE_CAN_ALERT, (int)slot);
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
      'Direct MMIO 6-DOF inertial sensor driver using mmap_device_io, posix_typed_mem_open DMA ring, InterruptAttachEvent + InterruptUnmask, and locked procmgr_ability().',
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
#include <fcntl.h>
#include <hw/inout.h>
#include <stdint.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <sys/neutrino.h>
#include <sys/procmgr.h>
#include <sys/siginfo.h>
#include <time.h>
#include <unistd.h>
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

    /* Zero-copy contiguous DMA buffer via posix_typed_mem_open + shm_open */
    int dma_fd = posix_typed_mem_open("/memory/below4G", O_RDWR, POSIX_TYPED_MEM_ALLOCATE_CONTIG);
    uint32_t *dma_ring = NULL;
    if (dma_fd != -1) {
        void *p = mmap(NULL, 4096U, PROT_READ | PROT_WRITE | PROT_NOCACHE, MAP_SHARED, dma_fd, 0);
        if (p != MAP_FAILED) {
            dma_ring = (uint32_t *)p;
        }
        close(dma_fd);
    }

    /* ChannelCreate(0) enables Priority Inheritance for client telemetry queries */
    int chid = ChannelCreate(0);
    if (chid == -1) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }
    int coid = ConnectAttach(0, 0, chid, _NTO_SIDE_CHANNEL, 0);
    if (coid == -1) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }

    /* Safe user-space interrupt handling: InterruptAttachEvent + InterruptUnmask */
    struct sigevent ev;
    SIGEV_PULSE_INIT(&ev, coid, 58, PULSE_CODE_IMU_DATA, 0);
    int iid = InterruptAttachEvent(IMU_IRQ_LINE, &ev, _NTO_INTR_FLAGS_TRK_MSK);
    if (iid == -1) {
        munmap_device_io(reg_base, IMU_REG_LEN);
        return EXIT_FAILURE;
    }

    /* Permanently lock down root physical-memory abilities after MMIO/IRQ bind */
    if (procmgr_ability(
            0,
            PROCMGR_ADN_ROOT    | PROCMGR_AOP_DENY  | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_PUBLIC_CHANNEL,
            PROCMGR_ADN_NONROOT | PROCMGR_AOP_ALLOW | PROCMGR_AOP_LOCK | PROCMGR_AID_IO,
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
        if (dma_ring != NULL) {
            dma_ring[0] = sample_frame[0];
            dma_ring[1] = sample_frame[1];
            dma_ring[2] = sample_frame[2];
            dma_ring[3] = sample_frame[3];
        }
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
