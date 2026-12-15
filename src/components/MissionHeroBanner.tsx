import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { ActiveFaults, SimMode } from '../types/workbench';

interface MissionHeroBannerProps {
  mode: SimMode;
  v2xActive: boolean;
  faults: ActiveFaults;
  medJitterUs: number;
  roboLatencyUs: number;
  adasCpuPct: number;
  rollErr: number;
  deadlineBudgetUs: number;
}

export function MissionHeroBanner({
  mode,
  v2xActive,
  faults,
  medJitterUs,
  roboLatencyUs,
  adasCpuPct,
  rollErr,
  deadlineBudgetUs,
}: MissionHeroBannerProps) {
  const isIsolated = mode === 'qnx_rt';
  const medAlert = medJitterUs > deadlineBudgetUs;
  const roboAlert = roboLatencyUs > deadlineBudgetUs;
  const heartAnimClass = faults.arrhythmia ? 'q8-heart-fast' : 'q8-heart-normal';
  const radarAnimClass = v2xActive || faults.canFlood ? 'q8-radar-wave-fast' : 'q8-radar-wave';
  const linkClass = v2xActive || faults.canFlood || faults.roadShock ? 'q8-pulse-arrow-fast' : 'q8-pulse-arrow';

  // Clamp robotic arm stabilization joint tilt smoothly inside banner
  const armJointAngle = faults.roadShock
    ? Math.max(-14, Math.min(14, rollErr * 3.2))
    : Math.max(-4, Math.min(4, rollErr * 1.6));

  return (
    <section
      aria-label="MedDrive-Q8 Aerospace and Medical Mixed-Criticality System Illustration Banner"
      data-testid="mission-hero-banner"
      className="overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#141619]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] bg-[#17191D] px-4 py-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
          <span className="font-bold text-[#F2EFE9]">
            MedDrive-Q8 Trauma Unit System Overview
          </span>
          <span aria-hidden="true" className="text-[#4F545C]">·</span>
          <span className="font-mono text-[11px] text-[#9DA3AC]">
            V2X Pod · 6-Axis Arm · ECG/Infusion · QNX Hypervisor SoC
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold whitespace-nowrap ${
            isIsolated ? 'text-[#34D399]' : 'text-[#F87171]'
          }`}
        >
          {isIsolated ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QNX HYPERVISOR FIREWALL LOCKED</span>
            </>
          ) : (
            <>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>SHARED POOL · UNISOLATED</span>
            </>
          )}
        </span>
      </div>

      <div className="overflow-x-auto bg-[#0D1014] px-3 py-2.5">
        <svg
          viewBox="0 0 900 220"
          className="h-auto w-full min-w-[680px] lg:min-w-0"
          role="img"
          aria-label="Four-panel vector system banner illustrating an Autonomous Emergency Ambulance with 5.9 GHz V2X Beacon, a 6-Axis Surgical Robotic Arm with cyan inverse-kinematics arcs, an Anatomical Heart with emerald ECG trace and IV droplet, and a QNX Hypervisor 4-Core SoC microchip split by a cyan isolation firewall"
        >
          <defs>
            {/* Subtle dark aerospace grid pattern */}
            <pattern id="hero-grid-pattern" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1A2029" strokeWidth="0.7" />
            </pattern>

            {/* Luminous radial glow gradients (zero CPU blur overhead) */}
            <radialGradient id="glow-amber-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.42" />
              <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glow-cyan-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.42" />
              <stop offset="60%" stopColor="#22D3EE" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glow-emerald-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.42" />
              <stop offset="60%" stopColor="#34D399" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="glow-red-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F87171" stopOpacity="0.48" />
              <stop offset="60%" stopColor="#F87171" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#F87171" stopOpacity="0" />
            </radialGradient>

            {/* Metallic panel gradients */}
            <linearGradient id="pod-body-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#262D38" />
              <stop offset="100%" stopColor="#141820" />
            </linearGradient>
            <linearGradient id="heart-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.12" />
            </linearGradient>
            <linearGradient id="chip-die-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#182230" />
              <stop offset="100%" stopColor="#0F151E" />
            </linearGradient>
            <linearGradient id="firewall-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.2" />
              <stop offset="50%" stopColor="#22D3EE" stopOpacity="1" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.2" />
            </linearGradient>

            {/* Directional flow arrowheads */}
            <marker id="hero-arr-cyan" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#22D3EE" />
            </marker>
            <marker id="hero-arr-emerald" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#34D399" />
            </marker>
            <marker id="hero-arr-amber" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#F59E0B" />
            </marker>
          </defs>

          {/* Subtle blueprint background */}
          <rect x="0" y="0" width="900" height="220" rx="5" fill="#0B0E12" />
          <rect x="0" y="0" width="900" height="220" rx="5" fill="url(#hero-grid-pattern)" opacity="0.75" />

          {/* Animated Data-Pulse Connector Lines between the 4 Modules */}
          <g>
            {/* 1 -> 2: Ambulance V2X/IMU -> Robotic Arm */}
            <path
              d="M 208 110 L 236 110"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="1.8"
              className={linkClass}
              markerEnd="url(#hero-arr-amber)"
            />
            <text x="222" y="99" textAnchor="middle" fill="#FBBF24" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              IMU
            </text>

            {/* 2 -> 3: Robotic Arm -> Heart & ECG */}
            <path
              d="M 434 110 L 462 110"
              fill="none"
              stroke="#22D3EE"
              strokeWidth="1.8"
              className={linkClass}
              markerEnd="url(#hero-arr-cyan)"
            />
            <text x="448" y="99" textAnchor="middle" fill="#67E8F9" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              IPC
            </text>

            {/* 3 -> 4: Heart & ECG -> QNX Hypervisor SoC */}
            <path
              d="M 660 110 L 688 110"
              fill="none"
              stroke="#34D399"
              strokeWidth="1.8"
              className={linkClass}
              markerEnd="url(#hero-arr-emerald)"
            />
            <text x="674" y="99" textAnchor="middle" fill="#6EE7B7" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              P63
            </text>
          </g>

          {/* ===================================================================== */}
          {/* PANEL 1: AUTONOMOUS EMERGENCY AMBULANCE & 5.9 GHz V2X BEACON          */}
          {/* ===================================================================== */}
          <g transform="translate(12, 12)">
            <rect
              x="0"
              y="0"
              width="196"
              height="196"
              rx="6"
              fill="#11151B"
              stroke={v2xActive ? '#F59E0B' : '#262C36'}
              strokeWidth="1.3"
            />
            <text x="12" y="20" fill="#FCD34D" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              01 · V2X TRAUMA POD
            </text>
            <text x="184" y="20" textAnchor="end" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              5.9 GHz
            </text>

            {/* V2X 5.9 GHz Radar Waves */}
            <circle cx="105" cy="64" r="34" fill="url(#glow-amber-rad)" />
            <g transform="translate(110, 56)">
              <path
                d="M -16 -6 A 20 20 0 0 1 16 -6"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.5"
                strokeLinecap="round"
                className={radarAnimClass}
              />
              <path
                d="M -25 -13 A 31 31 0 0 1 25 -13"
                fill="none"
                stroke="#FBBF24"
                strokeOpacity="0.68"
                strokeWidth="1.25"
                strokeLinecap="round"
                className={radarAnimClass}
              />
              <path
                d="M -34 -20 A 42 42 0 0 1 34 -20"
                fill="none"
                stroke="#FDE68A"
                strokeOpacity="0.4"
                strokeWidth="1"
                strokeLinecap="round"
                className={radarAnimClass}
              />
            </g>

            {/* Rooftop Red/Amber Emergency Lightbar & LiDAR Dome */}
            <g>
              <ellipse cx="89" cy="67" rx="13" ry="8" fill="url(#glow-red-rad)" className="q8-beacon-red" />
              <ellipse cx="105" cy="67" rx="13" ry="8" fill="url(#glow-amber-rad)" className="q8-beacon-amber" />
              <rect x="82" y="64" width="14" height="6" rx="2.5" fill="#F87171" className="q8-beacon-red" />
              <rect x="98" y="64" width="14" height="6" rx="2.5" fill="#F59E0B" className="q8-beacon-amber" />
              <rect x="115" y="63" width="12" height="7" rx="3" fill="#22D3EE" fillOpacity="0.78" />
            </g>

            {/* Side-Profile Autonomous Emergency Trauma Pod */}
            <path
              d="M 24 128 L 24 80 Q 24 72 34 72 L 136 72 Q 148 72 155 82 L 172 104 Q 178 112 178 122 L 178 134 Q 178 138 172 138 L 28 138 Q 24 138 24 128 Z"
              fill="url(#pod-body-grad)"
              stroke="#94A3B8"
              strokeWidth="1.4"
            />
            {/* Panoramic Autonomous Sensor Windshield */}
            <path
              d="M 134 79 L 150 79 L 166 102 L 134 102 Z"
              fill="#0E1722"
              stroke="#38BDF8"
              strokeOpacity="0.75"
              strokeWidth="1.1"
            />
            {/* Emergency Stripe */}
            <line x1="25" y1="117" x2="177" y2="117" stroke="#F87171" strokeWidth="2.4" />
            <line x1="25" y1="121" x2="177" y2="121" stroke="#F59E0B" strokeWidth="1.1" opacity="0.85" />

            {/* Hospital Cross Emblem on Ambulance Side */}
            <g transform="translate(68, 84)">
              <rect x="0" y="0" width="26" height="26" rx="4" fill="#18221E" stroke="#34D399" strokeOpacity="0.65" strokeWidth="1" />
              <rect x="10.5" y="5" width="5" height="16" rx="1" fill="#F87171" />
              <rect x="5" y="10.5" width="16" height="5" rx="1" fill="#F87171" />
            </g>

            {/* Headlight Beam */}
            <path d="M 178 122 L 191 116 L 191 130 L 178 128 Z" fill="#FDE68A" fillOpacity="0.25" />

            {/* Road Surface & Wheel Arches */}
            <line x1="14" y1="149" x2="182" y2="149" stroke="#2D3542" strokeWidth="1.2" />
            <circle cx="56" cy="138" r="11" fill="#0B0E12" stroke="#CBD5E1" strokeWidth="2" />
            <circle cx="56" cy="138" r="4.5" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.1" />
            <circle cx="144" cy="138" r="11" fill="#0B0E12" stroke="#CBD5E1" strokeWidth="2" />
            <circle cx="144" cy="138" r="4.5" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.1" />

            {/* Telemetry Caption */}
            <text x="12" y="170" fill="#E2E8F0" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              {v2xActive ? 'V2X DISPATCH: EN ROUTE' : 'AUTONOMOUS TRAUMA POD'}
            </text>
            <text x="12" y="184" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              CAM/BSM · CAN-FD · LiDAR
            </text>
          </g>

          {/* ===================================================================== */}
          {/* PANEL 2: 6-AXIS SURGICAL / TRAUMA ROBOTIC ARM                         */}
          {/* ===================================================================== */}
          <g transform="translate(238, 12)">
            <rect
              x="0"
              y="0"
              width="196"
              height="196"
              rx="6"
              fill="#11151B"
              stroke={roboAlert ? '#F87171' : faults.roadShock ? '#22D3EE' : '#262C36'}
              strokeWidth="1.3"
            />
            <text x="12" y="20" fill="#67E8F9" fontSize="9" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              02 · 6-AXIS TRAUMA ARM
            </text>
            <text x="184" y="20" textAnchor="end" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              1 kHz P55
            </text>

            {/* Glowing Cyan Inverse-Kinematics Target Arcs & Reticle */}
            <g transform="translate(136, 78)">
              <circle cx="0" cy="0" r="34" fill="url(#glow-cyan-rad)" />
              <circle cx="0" cy="0" r="24" fill="none" stroke="#22D3EE" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="4 3" />
              <path d="M -20 -16 A 26 26 0 0 1 22 -12" fill="none" stroke="#22D3EE" strokeOpacity="0.28" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M -20 -16 A 26 26 0 0 1 22 -12" fill="none" stroke="#22D3EE" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M 16 19 A 25 25 0 0 1 -18 17" fill="none" stroke="#38BDF8" strokeOpacity="0.75" strokeWidth="1.3" strokeLinecap="round" />
              <circle cx="0" cy="0" r="3.2" fill="#22D3EE" />
              <line x1="-10" y1="0" x2="10" y2="0" stroke="#67E8F9" strokeOpacity="0.65" strokeWidth="0.9" />
              <line x1="0" y1="-10" x2="0" y2="10" stroke="#67E8F9" strokeOpacity="0.65" strokeWidth="0.9" />
            </g>

            {/* Pedestal Base */}
            <path d="M 28 148 L 88 148 L 80 135 L 36 135 Z" fill="#1E2633" stroke="#64748B" strokeWidth="1.3" />
            <rect x="44" y="125" width="28" height="10" rx="2" fill="#273244" stroke="#94A3B8" strokeWidth="1.1" />

            {/* Articulated 6-Axis Arm Assembly (tilts dynamically with stabilization) */}
            <g transform={`translate(58, 125) rotate(${armJointAngle.toFixed(1)})`}>
              {/* Lower Arm Link (Shoulder -> Elbow) */}
              <path d="M -6 0 L -4 -48 L 4 -48 L 6 0 Z" fill="#263142" stroke="#94A3B8" strokeWidth="1.2" />
              <line x1="0" y1="-6" x2="0" y2="-44" stroke="#22D3EE" strokeOpacity="0.75" strokeWidth="1.4" />
              {/* Shoulder Joint */}
              <circle cx="0" cy="0" r="8" fill="#11161E" stroke="#22D3EE" strokeWidth="1.8" />
              <circle cx="0" cy="0" r="3" fill="#67E8F9" />

              {/* Upper Arm Link (Elbow -> Wrist) */}
              <g transform={`translate(0, -48) rotate(${(52 - armJointAngle * 1.4).toFixed(1)})`}>
                <path d="M -5 0 L -3.5 -58 L 3.5 -58 L 5 0 Z" fill="#2E3B4E" stroke="#CBD5E1" strokeWidth="1.2" />
                <line x1="0" y1="-8" x2="0" y2="-50" stroke="#22D3EE" strokeWidth="1.4" />
                {/* Elbow Joint */}
                <circle cx="0" cy="0" r="7" fill="#11161E" stroke="#22D3EE" strokeWidth="1.8" />
                <circle cx="0" cy="0" r="2.6" fill="#67E8F9" />

                {/* Wrist Gimbal + Dual-Prong Stabilized End-Effector */}
                <g transform="translate(0, -58)">
                  <circle cx="0" cy="0" r="5.5" fill="#11161E" stroke="#67E8F9" strokeWidth="1.6" />
                  <path d="M -3 -5 L -7 -16 L -2 -21" fill="none" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M 3 -5 L 7 -16 L 2 -21" fill="none" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              </g>
            </g>

            {/* Telemetry Caption */}
            <text x="12" y="170" fill="#E2E8F0" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              {faults.roadShock ? 'ACTIVE 4.2G STABILIZING' : 'GIMBAL IK LOCKED'}
            </text>
            <text x="12" y="184" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              Loop: {roboLatencyUs} µs · Roll {rollErr >= 0 ? '+' : ''}{rollErr.toFixed(2)}°
            </text>
          </g>

          {/* ===================================================================== */}
          {/* PANEL 3: ANATOMICAL HEART & LIVE ECG MONITOR + IV DROPLET             */}
          {/* ===================================================================== */}
          <g transform="translate(464, 12)">
            <rect
              x="0"
              y="0"
              width="196"
              height="196"
              rx="6"
              fill="#11151B"
              stroke={medAlert ? '#F87171' : faults.arrhythmia ? '#F59E0B' : '#262C36'}
              strokeWidth="1.3"
            />
            <text x="12" y="20" fill="#6EE7B7" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              03 · ECG &amp; INFUSION
            </text>
            <text x="184" y="20" textAnchor="end" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              P63 &lt;{deadlineBudgetUs}µs
            </text>

            {/* Stylized Anatomical Heart Silhouette */}
            <g transform="translate(56, 68) scale(0.84)">
              <circle cx="0" cy="0" r="38" fill={faults.arrhythmia ? 'url(#glow-red-rad)' : 'url(#glow-emerald-rad)'} />
              <g className={heartAnimClass}>
                {/* Aortic Arch & Superior Vena Cava */}
                <path
                  d="M -6 -34 C -6 -44, 12 -45, 14 -32 M -16 -30 L -14 -40 M 2 -39 L 2 -45 M 8 -38 L 10 -44"
                  fill="none"
                  stroke={faults.arrhythmia ? '#F87171' : '#34D399'}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {/* Main Ventricular & Atrial Contour */}
                <path
                  d="M 0 -24 C -10 -34, -30 -26, -29 -6 C -28 15, -8 29, 3 38 C 14 28, 30 13, 28 -8 C 26 -24, 11 -32, 0 -24 Z"
                  fill="url(#heart-grad)"
                  stroke={faults.arrhythmia ? '#F87171' : '#34D399'}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Internal Coronary Vascular Branch */}
                <path
                  d="M -3 -16 C -1 -4, 4 7, 1 24 M -1 -2 C -9 4, -14 10, -16 15 M 2 5 C 10 9, 15 13, 17 17"
                  fill="none"
                  stroke="#A7F3D0"
                  strokeOpacity="0.65"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </g>
            </g>

            {/* IV Infusion Pump Droplet Icon */}
            <g transform="translate(154, 44)">
              <rect x="-18" y="-6" width="38" height="40" rx="5" fill="#141E1B" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1" />
              <circle cx="1" cy="17" r="15" fill="url(#glow-emerald-rad)" />
              <path
                d="M 1 2 C 1 2, 11 13, 11 19.5 A 10 10 0 1 1 -9 19.5 C -9 13, 1 2, 1 2 Z"
                fill="#34D399"
                fillOpacity="0.24"
                stroke="#6EE7B7"
                strokeWidth="1.5"
              />
              <path d="M 1 13 V 23 M -4 18 H 6" stroke="#ECFDF5" strokeWidth="1.6" strokeLinecap="round" />
            </g>

            {/* Glowing Emerald P-QRS-T ECG Pulse Wave Strip */}
            <g transform="translate(12, 110)">
              <rect x="0" y="0" width="172" height="42" rx="4" fill="#0B1110" stroke="#1E312B" strokeWidth="1" />
              <line x1="0" y1="22" x2="172" y2="22" stroke="#192A25" strokeWidth="0.9" strokeDasharray="3 3" />
              <polyline
                fill="none"
                stroke={faults.arrhythmia ? '#F87171' : '#34D399'}
                strokeOpacity="0.26"
                strokeWidth="5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points="6,24 22,24 28,20 33,24 41,24 45,30 51,6 57,36 62,24 72,24 79,17 87,24 104,24 110,20 115,24 123,24 127,30 133,6 139,36 144,24 154,24 160,17 166,24"
              />
              <polyline
                fill="none"
                stroke={faults.arrhythmia ? '#F87171' : '#34D399'}
                strokeWidth="1.9"
                strokeLinejoin="round"
                strokeLinecap="round"
                points="6,24 22,24 28,20 33,24 41,24 45,30 51,6 57,36 62,24 72,24 79,17 87,24 104,24 110,20 115,24 123,24 127,30 133,6 139,36 144,24 154,24 160,17 166,24"
              />
            </g>

            {/* Telemetry Caption */}
            <text x="12" y="170" fill="#E2E8F0" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              {faults.arrhythmia ? 'ARRHYTHMIA · PUMP CLAMP' : 'P-QRS-T SINUS NOMINAL'}
            </text>
            <text x="12" y="184" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              Jitter: {medJitterUs} µs · PI IPC Guard
            </text>
          </g>

          {/* ===================================================================== */}
          {/* PANEL 4: QNX HYPERVISOR 4-CORE SOC MICROCHIP + CYAN FIREWALL          */}
          {/* ===================================================================== */}
          <g transform="translate(690, 12)">
            <rect
              x="0"
              y="0"
              width="198"
              height="196"
              rx="6"
              fill="#11151B"
              stroke={isIsolated ? '#22D3EE' : '#F87171'}
              strokeWidth="1.3"
            />
            <text x="12" y="20" fill="#67E8F9" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              04 · QNX HYPERVISOR SoC
            </text>
            <text x="186" y="20" textAnchor="end" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              4 vCPUs
            </text>

            {/* Metallic IC Bond Pins (Top, Bottom, Left, Right) */}
            <g stroke="#64748B" strokeWidth="1.6" strokeLinecap="round">
              {[44, 64, 84, 114, 134, 154].map((px) => (
                <g key={px}>
                  <line x1={px} y1="30" x2={px} y2="39" />
                  <line x1={px} y1="145" x2={px} y2="154" />
                </g>
              ))}
              {[58, 78, 106, 126].map((py) => (
                <g key={py}>
                  <line x1="12" y1={py} x2="21" y2={py} />
                  <line x1="177" y1={py} x2="186" y2={py} />
                </g>
              ))}
            </g>

            {/* Microchip Package Substrate */}
            <rect
              x="21"
              y="39"
              width="156"
              height="106"
              rx="6"
              fill="url(#chip-die-grad)"
              stroke="#475569"
              strokeWidth="1.4"
            />

            {/* Left Half: vCPU 0-1 QNX 8.0 Safety */}
            <text x="58" y="53" textAnchor="middle" fill="#6EE7B7" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              QNX 8.0 RT
            </text>
            <rect x="29" y="59" width="58" height="34" rx="3" fill="#0D1715" stroke="#34D399" strokeWidth="1.2" />
            <text x="58" y="74" textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              vCPU 0
            </text>
            <text x="58" y="86" textAnchor="middle" fill="#6EE7B7" fontSize="7.2" fontFamily="IBM Plex Mono, monospace">
              Med P63
            </text>

            <rect x="29" y="100" width="58" height="34" rx="3" fill="#0D1715" stroke="#34D399" strokeWidth="1.2" />
            <text x="58" y="115" textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              vCPU 1
            </text>
            <text x="58" y="127" textAnchor="middle" fill="#6EE7B7" fontSize="7.2" fontFamily="IBM Plex Mono, monospace">
              Robo P55
            </text>

            {/* Right Half: vCPU 2-3 ADAS Guest */}
            <text x="140" y="53" textAnchor="middle" fill="#FCD34D" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              ADAS GUEST
            </text>
            <rect x="111" y="59" width="58" height="34" rx="3" fill="#181510" stroke="#F59E0B" strokeWidth="1.2" />
            <text x="140" y="74" textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              vCPU 2
            </text>
            <text x="140" y="86" textAnchor="middle" fill="#FCD34D" fontSize="7.2" fontFamily="IBM Plex Mono, monospace">
              AI {adasCpuPct}%
            </text>

            <rect x="111" y="100" width="58" height="34" rx="3" fill="#181510" stroke="#F59E0B" strokeWidth="1.2" />
            <text x="140" y="115" textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
              vCPU 3
            </text>
            <text x="140" y="127" textAnchor="middle" fill="#FCD34D" fontSize="7.2" fontFamily="IBM Plex Mono, monospace">
              V2X / CAN
            </text>

            {/* Glowing Cyan Hypervisor Firewall Wall */}
            <g>
              <line
                x1="99"
                y1="42"
                x2="99"
                y2="142"
                stroke={isIsolated ? '#22D3EE' : '#F87171'}
                strokeOpacity="0.24"
                strokeWidth="9"
              />
              <line
                x1="99"
                y1="42"
                x2="99"
                y2="142"
                stroke={isIsolated ? 'url(#firewall-grad)' : '#F87171'}
                strokeWidth="2.8"
                strokeDasharray={isIsolated ? '0' : '4 3'}
              />
              <circle cx="99" cy="92" r="20" fill={isIsolated ? 'url(#glow-cyan-rad)' : 'url(#glow-red-rad)'} />
              <rect
                x="88"
                y="81"
                width="22"
                height="22"
                rx="4"
                fill="#0B131B"
                stroke={isIsolated ? '#22D3EE' : '#F87171'}
                strokeWidth="1.4"
              />
              <text
                x="99"
                y="94.5"
                textAnchor="middle"
                fill={isIsolated ? '#67E8F9' : '#FCA5A5'}
                fontSize="7.5"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
              >
                {isIsolated ? 'QVM' : 'OFF'}
              </text>
            </g>

            {/* Telemetry Caption */}
            <text x="12" y="170" fill="#E2E8F0" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
              {isIsolated ? 'SMMU STAGE-2 ISOLATED' : 'UNPROTECTED SHARED CPU'}
            </text>
            <text x="12" y="184" fill="#94A3B8" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              vCPU 0–1 Safety · 2–3 ADAS
            </text>
          </g>
        </svg>
      </div>
    </section>
  );
}
