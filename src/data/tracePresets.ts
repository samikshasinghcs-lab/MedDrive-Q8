export const BUGGY_TRACE_LOG = `# QNX traceprinter v8.0 — Unprotected POSIX / Non-Isolated Capture (Priority Inversion + 14.8ms Spike)
# Format: t=<us> cpu=<id> prio=<p> proc=<name> class=<cls> event=<evt> [detail]
t=0      cpu=0 prio=63 proc=med_infusion_mgr  class=THREAD  event=THRUNNING   state=active
t=62     cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_SENDV   rcvid=0x104 target=pump_io
t=110    cpu=0 prio=25 proc=auto_can_gw       class=THREAD  event=THRUNNING   lock=g_pump_lock_held
t=165    cpu=0 prio=18 proc=adas_ai_guest     class=THREAD  event=THRUNNING   vcpu=unpinned_spike_98pct
t=14985  cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x104 latency_us=14923 DEADLINE_MISS
t=15040  cpu=0 prio=55 proc=robo_1khz_ctrl    class=INT     event=INT_ENTR    irq=42
t=15410  cpu=0 prio=55 proc=robo_1khz_ctrl    class=INT     event=INT_EXIT    irq=42 isr_malloc_stall=370us
t=15460  cpu=0 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_SENDV   rcvid=0x105 target=gimbal_act
t=15520  cpu=0 prio=18 proc=adas_ai_guest     class=THREAD  event=THRUNNING   vcpu=unpinned_preempt
t=24180  cpu=0 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_REPLYV  rcvid=0x105 latency_us=8720 DEADLINE_MISS
t=24220  cpu=0 prio=25 proc=auto_can_gw       class=COMM    event=MSG_SENDV   rcvid=0x106 can_flood=10000mps
t=24290  cpu=0 prio=25 proc=auto_can_gw       class=COMM    event=MSG_RECEIVEV rcvid=0x106
t=26840  cpu=0 prio=25 proc=auto_can_gw       class=COMM    event=MSG_REPLYV  rcvid=0x106 latency_us=2620
t=26900  cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_SENDV   rcvid=0x107 target=ecg_alert
t=26950  cpu=0 prio=18 proc=adas_ai_guest     class=THREAD  event=THRUNNING   vcpu=ai_inference_burst
t=38120  cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x107 latency_us=11220 DEADLINE_MISS
t=38190  cpu=0 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_SENDV   rcvid=0x108 target=gimbal_act
t=40480  cpu=0 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_REPLYV  rcvid=0x108 latency_us=2290 DEADLINE_MISS
t=40520  cpu=0 prio=63 proc=med_infusion_mgr  class=THREAD  event=THREPLY     rcvid=0x107
t=41100  cpu=0 prio=63 proc=med_infusion_mgr  class=KER_CALL event=MSG_SENDV  rcvid=0x109 target=pump_io
t=41880  cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x109 latency_us=780 DEADLINE_MISS
`;

export const HARDENED_TRACE_LOG = `# QNX traceprinter v8.0 — Hardened QNX SDP 8.0 + Hypervisor (118us P99 Deterministic)
# vCPU 0-1: QNX 8.0 Safety RTOS (Pinned) | vCPU 2-3: ADAS Guest (Isolated)
t=0      cpu=0 prio=63 proc=med_infusion_mgr  class=THREAD  event=THRUNNING   vcpu=0_pinned
t=18     cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_SENDV   rcvid=0x201 target=pump_io
t=54     cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_RECEIVEV rcvid=0x201 prio_inherit=active
t=96     cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x201 latency_us=78
t=110    cpu=2 prio=20 proc=adas_ai_guest     class=THREAD  event=THRUNNING   vcpu=2_isolated_98pct
t=140    cpu=1 prio=55 proc=robo_1khz_ctrl    class=INT     event=INT_ENTR    irq=42 sigev_pulse=1
t=149    cpu=1 prio=55 proc=robo_1khz_ctrl    class=INT     event=INT_EXIT    irq=42 ist_handover=9us
t=165    cpu=1 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_SENDV   rcvid=0x202 target=gimbal_act
t=256    cpu=1 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_REPLYV  rcvid=0x202 latency_us=91
t=280    cpu=1 prio=25 proc=auto_can_gw       class=COMM    event=MSG_SENDV   rcvid=0x203 can_flood=isolated
t=388    cpu=1 prio=25 proc=auto_can_gw       class=COMM    event=MSG_REPLYV  rcvid=0x203 latency_us=108
t=420    cpu=0 prio=63 proc=med_infusion_mgr  class=KER_CALL event=MSG_SENDV  rcvid=0x204 target=ecg_alert
t=504    cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x204 latency_us=84
t=540    cpu=1 prio=55 proc=robo_1khz_ctrl    class=THREAD  event=THREADY     period=1000us
t=560    cpu=1 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_SENDV   rcvid=0x205 target=gimbal_act
t=678    cpu=1 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_REPLYV  rcvid=0x205 latency_us=118
t=710    cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_SENDV   rcvid=0x206 target=pump_io
t=792    cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x206 latency_us=82
t=830    cpu=1 prio=25 proc=auto_can_gw       class=COMM    event=MSG_SENDV   rcvid=0x207 target=aeb_bus
t=942    cpu=1 prio=25 proc=auto_can_gw       class=COMM    event=MSG_REPLYV  rcvid=0x207 latency_us=112
t=980    cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_SENDV   rcvid=0x208 target=pump_io
t=1066   cpu=0 prio=63 proc=med_infusion_mgr  class=COMM    event=MSG_REPLYV  rcvid=0x208 latency_us=86
t=1100   cpu=1 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_SENDV   rcvid=0x209 target=gimbal_act
t=1205   cpu=1 prio=55 proc=robo_1khz_ctrl    class=COMM    event=MSG_REPLYV  rcvid=0x209 latency_us=105
t=1240   cpu=2 prio=20 proc=adas_ai_guest     class=THREAD  event=THRUNNING   vcpu=2_isolated_98pct
t=1650   cpu=0 prio=63 proc=med_infusion_mgr  class=THREAD  event=THREPLY     rcvid=0x208
`;
