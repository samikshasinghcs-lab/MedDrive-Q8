import { Cpu, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ActiveFaults, SimMode, TraumaCenterId } from '../types/workbench';

interface SystemArchitectureDiagramProps {
  mode: SimMode;
  v2xActive: boolean;
  centerId: TraumaCenterId;
  medJitterUs: number;
  roboLatencyUs: number;
  adasCpuPct: number;
  canMsgRate: number;
  faults: ActiveFaults;
  deadlineBudgetUs: number;
}

export function SystemArchitectureDiagram({
  mode,
  v2xActive,
  centerId,
  medJitterUs,
  roboLatencyUs,
  adasCpuPct,
  canMsgRate,
  faults,
  deadlineBudgetUs,
}: SystemArchitectureDiagramProps) {
  const isIsolated = mode === 'qnx_rt';
  const medViolation = medJitterUs > deadlineBudgetUs;
  const roboViolation = roboLatencyUs > deadlineBudgetUs;
  const anyViolation = medViolation || roboViolation;
  const contentionBleed = !isIsolated && (faults.adasSpike || faults.canFlood || v2xActive || anyViolation);

  const rtStroke = anyViolation ? '#C45C5C' : isIsolated ? '#6FAF8B' : '#C89B54';
  const rtText = anyViolation ? '#E58A8A' : isIsolated ? '#86C4A1' : '#DEC08A';
  const adasStroke = !isIsolated && contentionBleed ? '#C45C5C' : '#C6A972';
  const v2xArrowClass = v2xActive || faults.canFlood ? 'q8-pulse-arrow-fast' : 'q8-pulse-arrow';
  const rtArrowClass = faults.arrhythmia || faults.roadShock ? 'q8-pulse-arrow-fast' : 'q8-pulse-arrow';

  return (
    <section
      aria-label="System Architecture and V2X Trauma-Ambulance Dataflow"
      data-testid="system-architecture-diagram"
      className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-4 py-3"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
          <div className="inline-flex items-center gap-1.5 font-bold text-[#F2EFE9]">
            <Cpu className="h-3.5 w-3.5 shrink-0 text-[#C6A972]" aria-hidden="true" />
            <span>System Architecture &amp; V2X Trauma-Ambulance Isolation</span>
          </div>
          <span aria-hidden="true" className="text-[#4F545C]">·</span>
          <span className="font-mono text-[11px] text-[#9DA3AC]">
            Deterministic QNX SDP 8.0 &amp; Hypervisor Verification Model
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold whitespace-nowrap ${
            isIsolated ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
          }`}
        >
          {isIsolated ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QVM ISOLATION: vCPU 0–1 vs. vCPU 2–3</span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>UNPROTECTED SHARED POOL</span>
            </>
          )}
        </span>
      </div>

      <div className="mt-2.5 overflow-x-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5">
        <svg
          viewBox="0 0 960 250"
          className="h-auto w-full min-w-[740px]"
          role="img"
          aria-label="SVG System Architecture Diagram showing V2X Crash Sensor and CAN-Bus triggering Nearest Trauma ER Routing on vCPU 2-3 ADAS Guest while QNX Hypervisor hardware-isolates vCPU 0-1 QNX SDP 8.0 Hard-RT running Medical Priority 63 and 1 kHz Robotics Priority 55"
        >
          <defs>
            <marker
              id="q8-arrow-gold"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#C6A972" />
            </marker>
            <marker
              id="q8-arrow-sage"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#6FAF8B" />
            </marker>
            <marker
              id="q8-arrow-red"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#E58A8A" />
            </marker>
          </defs>

          {/* Left Column: External Vehicle & Trauma-Care Sensors */}
          <rect
            x="12"
            y="14"
            width="178"
            height="94"
            rx="4"
            fill="#17191C"
            stroke={v2xActive || faults.canFlood ? '#C6A972' : '#35383F'}
            strokeWidth="1.4"
          />
          <text
            x="24"
            y="34"
            fill="#DEC08A"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            V2X CRASH &amp; CAN-BUS
          </text>
          <text x="24" y="51" fill="#D4D8DE" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            CAM/BSM Crash Sensor
          </text>
          <text x="24" y="66" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            CAN-FD: {canMsgRate.toLocaleString()} msg/s
          </text>
          <text
            x="24"
            y="84"
            fill={v2xActive ? '#DEC08A' : '#86C4A1'}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            {v2xActive ? '● CRASH DISPATCH LIVE' : '○ V2X TRIGGER ARMED'}
          </text>
          <text x="24" y="99" fill="#7E838B" fontSize="8" fontFamily="IBM Plex Mono, monospace">
            Routes to ADAS vCPU 2–3
          </text>

          <rect
            x="12"
            y="140"
            width="178"
            height="96"
            rx="4"
            fill="#17191C"
            stroke={anyViolation ? '#C45C5C' : '#35383F'}
            strokeWidth="1.4"
          />
          <text
            x="24"
            y="160"
            fill="#86C4A1"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            TRAUMA BAY SENSORS
          </text>
          <text x="24" y="177" fill="#D4D8DE" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            Lead II ECG &amp; SpO2
          </text>
          <text x="24" y="192" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            Infusion Pump Interlock
          </text>
          <text x="24" y="207" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            6-DOF IMU (IRQ 42 IST)
          </text>
          <text x="24" y="224" fill="#7E838B" fontSize="8" fontFamily="IBM Plex Mono, monospace">
            MMIO 0xFE204000 → vCPU 0–1
          </text>

          {/* Animated Flow Arrows: Left Sensors -> Center Partitions */}
          {/* V2X Crash / CAN-Bus -> vCPU 2-3 (ADAS Guest) */}
          <path
            d="M 190 62 L 214 62 L 214 188 L 238 188"
            fill="none"
            stroke="#C6A972"
            strokeWidth="1.8"
            className={v2xArrowClass}
            markerEnd="url(#q8-arrow-gold)"
          />
          {/* Trauma Sensors -> vCPU 0-1 (Hard-RT QNX) */}
          <path
            d="M 190 184 L 204 184 L 204 58 L 238 58"
            fill="none"
            stroke={anyViolation ? '#E58A8A' : '#6FAF8B'}
            strokeWidth="1.8"
            className={rtArrowClass}
            markerEnd={anyViolation ? 'url(#q8-arrow-red)' : 'url(#q8-arrow-sage)'}
          />

          {/* Center Upper Partition: vCPU 0-1 QNX SDP 8.0 Hard-RT */}
          <rect
            x="240"
            y="12"
            width="494"
            height="96"
            rx="5"
            fill="#15171A"
            stroke={rtStroke}
            strokeWidth="1.5"
            strokeDasharray={isIsolated ? '0' : '6 4'}
          />
          <text
            x="254"
            y="29"
            fill={rtText}
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            vCPU 0–1 · QNX SDP 8.0 HARD-RT (procnto-smp-instr)
          </text>
          <text
            x="720"
            y="29"
            textAnchor="end"
            fill={rtText}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            {anyViolation ? 'DEADLINE BREACH' : `BUDGET < ${deadlineBudgetUs} µs`}
          </text>

          {/* Medical Prio 63 Card */}
          <rect
            x="254"
            y="38"
            width="224"
            height="60"
            rx="4"
            fill="#101113"
            stroke={medViolation ? '#C45C5C' : '#35483E'}
            strokeWidth="1.2"
          />
          <text
            x="265"
            y="54"
            fill="#F2EFE9"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Medical ECG/Infusion (Prio 63)
          </text>
          <text x="265" y="69" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            /dev/meddrive_infusion · PI IPC
          </text>
          <text
            x="265"
            y="86"
            fill={medViolation ? '#E58A8A' : '#86C4A1'}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Jitter: {medJitterUs.toLocaleString()} µs · {medViolation ? 'LOCKOUT RISK' : 'SAFE PASS'}
          </text>

          {/* Robotics Prio 55 Card */}
          <rect
            x="492"
            y="38"
            width="228"
            height="60"
            rx="4"
            fill="#101113"
            stroke={roboViolation ? '#C45C5C' : '#35483E'}
            strokeWidth="1.2"
          />
          <text
            x="503"
            y="54"
            fill="#F2EFE9"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            1 kHz Robotic Arm (Prio 55)
          </text>
          <text x="503" y="69" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            /dev/robo_gimbal · CLOCK_MONOTONIC
          </text>
          <text
            x="503"
            y="86"
            fill={roboViolation ? '#E58A8A' : '#86C4A1'}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Loop: {roboLatencyUs.toLocaleString()} µs · {roboViolation ? 'GIMBAL DRIFT' : 'STABILIZED'}
          </text>

          {/* Hardware Isolation Barrier: QNX Hypervisor (qvm) */}
          <rect
            x="240"
            y="115"
            width="494"
            height="22"
            rx="3"
            fill={isIsolated ? '#1D2025' : '#2A1618'}
            stroke={isIsolated ? '#D8DCE2' : '#C45C5C'}
            strokeWidth="1.3"
            strokeDasharray={isIsolated ? '0' : '5 3'}
          />
          <text
            x="487"
            y="129.5"
            textAnchor="middle"
            fill={isIsolated ? '#F2EFE9' : '#E58A8A'}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            {isIsolated
              ? 'QNX HYPERVISOR (qvm) · SMMU STAGE-2 HARDWARE ISOLATION · READ-ONLY SHMEM'
              : 'UNPROTECTED POSIX SCHEDULER — NO HYPERVISOR WALL (CPU CONTENTION BLEED)'}
          </text>

          {/* Unprotected Contention Bleed Arrows (only when Unprotected + active load) */}
          {contentionBleed && (
            <g>
              <path
                d="M 366 144 L 366 106"
                fill="none"
                stroke="#E58A8A"
                strokeWidth="2"
                className="q8-pulse-arrow-fast"
                markerEnd="url(#q8-arrow-red)"
              />
              <path
                d="M 606 144 L 606 106"
                fill="none"
                stroke="#E58A8A"
                strokeWidth="2"
                className="q8-pulse-arrow-fast"
                markerEnd="url(#q8-arrow-red)"
              />
            </g>
          )}

          {/* Center Lower Partition: vCPU 2-3 ADAS Guest VM */}
          <rect
            x="240"
            y="144"
            width="494"
            height="94"
            rx="5"
            fill="#15171A"
            stroke={adasStroke}
            strokeWidth="1.5"
            strokeDasharray={isIsolated ? '0' : '6 4'}
          />
          <text
            x="254"
            y="161"
            fill="#DEC08A"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            vCPU 2–3 · ADAS LINUX GUEST VM (Mixed-Criticality)
          </text>
          <text
            x="720"
            y="161"
            textAnchor="end"
            fill={isIsolated ? '#C6A972' : '#E58A8A'}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            {isIsolated ? 'PINNED r2–r3 · ZERO RT IMPACT' : 'SHARED POOL CONTENTION'}
          </text>

          {/* Nearest Trauma ER Routing Card */}
          <rect
            x="254"
            y="170"
            width="224"
            height="58"
            rx="4"
            fill="#101113"
            stroke={v2xActive ? '#C6A972' : '#35383F'}
            strokeWidth="1.2"
          />
          <text
            x="265"
            y="186"
            fill="#F2EFE9"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Nearest Trauma ER Routing
          </text>
          <text x="265" y="201" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            {centerId === 'st_jude' ? 'St. Jude Trauma (4.2 km)' : 'Metro General ER (6.8 km)'}
          </text>
          <text
            x="265"
            y="217"
            fill={v2xActive ? '#DEC08A' : '#9DA3AC'}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            {v2xActive ? 'ACTIVE V2X ROUTE + REROUTE' : 'STANDBY FOR CAM/BSM ALERT'}
          </text>

          {/* ADAS Perception & VirtIO-CAN Card */}
          <rect
            x="492"
            y="170"
            width="228"
            height="58"
            rx="4"
            fill="#101113"
            stroke={adasCpuPct > 85 ? '#C6A972' : '#35383F'}
            strokeWidth="1.2"
          />
          <text
            x="503"
            y="186"
            fill="#F2EFE9"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            ADAS Perception &amp; CAN Gateway
          </text>
          <text x="503" y="201" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            Prio 25 · shm_open / VirtIO-CAN
          </text>
          <text
            x="503"
            y="217"
            fill={adasCpuPct > 85 ? '#DEC08A' : '#D4D8DE'}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            Guest vCPU Load: {adasCpuPct}%
          </text>

          {/* Animated Flow Arrows: Center Partitions -> Right Level-1 Trauma ER */}
          {/* RO Telemetry from vCPU 0-1 -> Trauma ER */}
          <path
            d="M 734 62 L 758 62 L 758 104 L 780 104"
            fill="none"
            stroke={anyViolation ? '#E58A8A' : '#6FAF8B'}
            strokeWidth="1.8"
            className={rtArrowClass}
            markerEnd={anyViolation ? 'url(#q8-arrow-red)' : 'url(#q8-arrow-sage)'}
          />
          {/* V2X Routing & Handoff from vCPU 2-3 -> Trauma ER */}
          <path
            d="M 734 190 L 758 190 L 758 150 L 780 150"
            fill="none"
            stroke={contentionBleed ? '#E58A8A' : '#C6A972'}
            strokeWidth="1.8"
            className={v2xArrowClass}
            markerEnd={contentionBleed ? 'url(#q8-arrow-red)' : 'url(#q8-arrow-gold)'}
          />

          {/* Right Column: Nearest Level-1 Trauma ER Triage */}
          <rect
            x="782"
            y="58"
            width="166"
            height="136"
            rx="5"
            fill="#17191C"
            stroke={v2xActive ? (isIsolated ? '#6FAF8B' : '#C45C5C') : '#35383F'}
            strokeWidth="1.5"
          />
          <text
            x="865"
            y="80"
            textAnchor="middle"
            fill="#F2EFE9"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            LEVEL-1 TRAUMA ER
          </text>
          <text
            x="865"
            y="98"
            textAnchor="middle"
            fill="#DEC08A"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            {centerId === 'st_jude' ? 'St. Jude Trauma ER' : 'Metro General ER'}
          </text>
          <line x1="798" y1="110" x2="932" y2="110" stroke="#282B30" strokeWidth="1" />
          <text
            x="865"
            y="128"
            textAnchor="middle"
            fill="#D4D8DE"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            128 kbps V2X Link
          </text>
          <text
            x="865"
            y="144"
            textAnchor="middle"
            fill="#9DA3AC"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            ECG + SpO2 + Infusion
          </text>
          <text
            x="865"
            y="160"
            textAnchor="middle"
            fill="#9DA3AC"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            ER Triage Pre-Alert
          </text>
          <text
            x="865"
            y="181"
            textAnchor="middle"
            fill={v2xActive ? (isIsolated ? '#86C4A1' : '#E58A8A') : '#7E838B'}
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            {v2xActive
              ? isIsolated
                ? 'QVM STREAM ISOLATED'
                : 'HANDOFF DELAYED'
              : 'LINK STANDBY'}
          </text>
        </svg>
      </div>
    </section>
  );
}
