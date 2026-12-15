interface MedicalHeartIllustrationProps {
  arrhythmia: boolean;
  violation: boolean;
  bpm: number;
}

/** Glowing animated vector Heart & Emergency Cross illustration beside the ECG waveform */
export function MedicalHeartIllustration({
  arrhythmia,
  violation,
  bpm,
}: MedicalHeartIllustrationProps) {
  const strokeColor = violation || arrhythmia ? '#F87171' : '#34D399';
  const pulseClass = arrhythmia ? 'q8-heart-fast' : 'q8-heart-normal';

  return (
    <div
      data-testid="medical-heart-illustration"
      data-pulse-mode={arrhythmia ? 'fast' : 'normal'}
      className="flex h-24 w-[96px] shrink-0 flex-col items-center justify-center rounded-[4px] border border-[#24262A] bg-[#0B0E11] px-1.5 py-1"
    >
      <svg
        viewBox="0 0 88 76"
        className="h-[68px] w-full"
        role="img"
        aria-label={`Animated heart and emergency cross indicator at ${bpm} BPM${arrhythmia ? ', accelerated arrhythmia pulse' : ''}`}
      >
        <defs>
          <radialGradient id="card-heart-rad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="44" cy="39" r="32" fill="url(#card-heart-rad)" />

        {/* Subtle circular ECG radar ring */}
        <circle
          cx="44"
          cy="38"
          r="31"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.18"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Animated Heart Silhouette + Emergency Cross */}
        <g transform="translate(44, 39)">
          <g className={pulseClass}>
            <path
              d="M 0 -14 C -8 -23, -24 -18, -24 -4 C -24 11, -7 21, 0 27 C 7 21, 24 11, 24 -4 C 24 -18, 8 -23, 0 -14 Z"
              fill={strokeColor}
              fillOpacity="0.18"
              stroke={strokeColor}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            {/* Emergency Cross inside Heart */}
            <rect x="-2.4" y="-7.5" width="4.8" height="17" rx="1" fill="#F8FAFC" />
            <rect x="-8.5" y="-1.4" width="17" height="4.8" rx="1" fill="#F8FAFC" />
          </g>
        </g>

        {/* Small BPM Readout */}
        <text
          x="44"
          y="73"
          textAnchor="middle"
          fill={arrhythmia ? '#FCA5A5' : '#6EE7B7'}
          fontSize="8.5"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="700"
        >
          {arrhythmia ? 'FAST ' : ''}
          {bpm} BPM
        </text>
      </svg>
    </div>
  );
}

interface RoboticArmIllustrationProps {
  roadShock: boolean;
  violation: boolean;
  rollErr: number;
  pitchErr: number;
}

/** Animated vector Articulated Robotic Arm whose joints visibly tilt/counter-stabilize under 4.2G Road Shock */
export function RoboticArmIllustration({
  roadShock,
  violation,
  rollErr,
  pitchErr,
}: RoboticArmIllustrationProps) {
  // Base chassis shakes under road shock; arm shoulder & elbow counter-rotate to hold surgical tool level
  const chassisTilt = roadShock ? Math.max(-14, Math.min(14, rollErr * 4.5 + (rollErr >= 0 ? 5.5 : -5.5))) : rollErr * 1.4;
  const shoulderCounter = -chassisTilt * 1.15 + Math.max(-8, Math.min(8, pitchErr * 1.8));
  const elbowCounter = 54 + chassisTilt * 0.7 - pitchErr * 1.4;
  const wristLevel = -(chassisTilt + shoulderCounter + elbowCounter);
  const accent = violation ? '#F87171' : '#22D3EE';

  return (
    <div
      data-testid="robotics-arm-illustration"
      data-shock-active={roadShock ? 'true' : 'false'}
      className="flex h-24 w-[96px] shrink-0 flex-col items-center justify-center rounded-[4px] border border-[#24262A] bg-[#0B0E11] px-1.5 py-1"
    >
      <svg
        viewBox="0 0 92 78"
        className="h-[70px] w-full"
        role="img"
        aria-label={`Animated articulated robotic arm${roadShock ? ' counter-stabilizing 4.2G road shock' : ' stabilized on 1 kHz loop'}`}
      >
        <defs>
          <radialGradient id="card-arm-rad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.38" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* IK Target Horizon Reference */}
        <line x1="8" y1="24" x2="84" y2="24" stroke="#22D3EE" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="3 3" />
        <g transform="translate(67, 24)">
          <circle cx="0" cy="0" r="16" fill="url(#card-arm-rad)" />
          <path d="M -8 -7 A 11 11 0 0 1 9 -5" fill="none" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="0" cy="0" r="2.2" fill={accent} />
        </g>

        {/* Shock Wave Indicator when 4.2G Road Shock is active */}
        {roadShock && (
          <path
            d="M 10 66 L 16 61 L 22 69 L 28 62 L 34 67"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Base & Articulated Arm Assembly */}
        <g transform={`translate(28, 60) rotate(${chassisTilt.toFixed(1)})`}>
          {/* Base Mount */}
          <path d="M -14 6 L 14 6 L 10 -1 L -10 -1 Z" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.2" />

          {/* Shoulder Pivot + Lower Link */}
          <g transform={`rotate(${shoulderCounter.toFixed(1)})`}>
            <path d="M -3.5 0 L -2.5 -28 L 2.5 -28 L 3.5 0 Z" fill="#253244" stroke="#CBD5E1" strokeWidth="1.1" />
            <line x1="0" y1="-3" x2="0" y2="-25" stroke={accent} strokeWidth="1.2" />
            <circle cx="0" cy="0" r="4.5" fill="#0B0E11" stroke={accent} strokeWidth="1.6" />

            {/* Elbow Pivot + Forearm Link */}
            <g transform={`translate(0, -28) rotate(${elbowCounter.toFixed(1)})`}>
              <path d="M -3 0 L -2 -30 L 2 -30 L 3 0 Z" fill="#2E3D52" stroke="#E2E8F0" strokeWidth="1.1" />
              <line x1="0" y1="-4" x2="0" y2="-26" stroke={accent} strokeWidth="1.2" />
              <circle cx="0" cy="0" r="3.8" fill="#0B0E11" stroke={accent} strokeWidth="1.5" />

              {/* Wrist Gimbal & Surgical Gripper */}
              <g transform={`translate(0, -30) rotate(${wristLevel.toFixed(1)})`}>
                <circle cx="0" cy="0" r="3" fill="#0B0E11" stroke="#67E8F9" strokeWidth="1.4" />
                <path d="M 3 -2 L 10 -5 M 3 2 L 10 5" stroke="#F8FAFC" strokeWidth="1.5" strokeLinecap="round" />
              </g>
            </g>
          </g>
        </g>

        <text
          x="46"
          y="75"
          textAnchor="middle"
          fill={roadShock ? '#FCD34D' : '#67E8F9'}
          fontSize="7.8"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="700"
        >
          {roadShock ? '4.2G COUNTER-IK' : 'IK GIMBAL LOCK'}
        </text>
      </svg>
    </div>
  );
}

interface AutomotiveV2xIllustrationProps {
  v2xActive: boolean;
  canFlood: boolean;
  isolated: boolean;
}

/** Vector Ambulance + Hospital Emergency Pin (+) with animated V2X signal rings */
export function AutomotiveV2xIllustration({
  v2xActive,
  canFlood,
  isolated,
}: AutomotiveV2xIllustrationProps) {
  const signalClass = v2xActive || canFlood ? 'q8-radar-wave-fast' : 'q8-radar-wave';
  const linkAccent = v2xActive ? (isolated ? '#F59E0B' : '#F87171') : '#94A3B8';

  return (
    <div
      data-testid="automotive-v2x-illustration"
      data-v2x-active={v2xActive ? 'true' : 'false'}
      className="flex h-24 w-[96px] shrink-0 flex-col items-center justify-center rounded-[4px] border border-[#24262A] bg-[#0B0E11] px-1.5 py-1"
    >
      <svg
        viewBox="0 0 92 78"
        className="h-[70px] w-full"
        role="img"
        aria-label={`Autonomous ambulance and hospital emergency pin${v2xActive ? ' with active V2X signal rings' : ''}`}
      >
        <defs>
          <radialGradient id="card-v2x-rad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={linkAccent} stopOpacity="0.34" />
            <stop offset="100%" stopColor={linkAccent} stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="72" cy="23" r="18" fill="url(#card-v2x-rad)" />

        {/* Animated V2X Signal Rings from Ambulance Beacon toward Hospital Pin */}
        <g transform="translate(36, 28)">
          <path
            d="M 4 -10 A 12 12 0 0 1 13 -1"
            fill="none"
            stroke={linkAccent}
            strokeWidth="1.5"
            strokeLinecap="round"
            className={v2xActive ? signalClass : ''}
            opacity={v2xActive ? 1 : 0.45}
          />
          <path
            d="M 8 -15 A 19 19 0 0 1 20 -1"
            fill="none"
            stroke={linkAccent}
            strokeWidth="1.3"
            strokeLinecap="round"
            className={v2xActive ? signalClass : ''}
            opacity={v2xActive ? 0.8 : 0.25}
          />
          {v2xActive && (
            <path
              d="M 12 -20 A 26 26 0 0 1 27 -1"
              fill="none"
              stroke="#FCD34D"
              strokeWidth="1.1"
              strokeLinecap="round"
              className={signalClass}
            />
          )}
        </g>

        {/* Hospital Emergency Pin (+) on Right */}
        <g transform="translate(72, 23)">
          <path
            d="M 0 -14 C -7.5 -14, -12 -8.5, -12 -2 C -12 5.5, 0 15, 0 15 C 0 15, 12 5.5, 12 -2 C 12 -8.5, 7.5 -14, 0 -14 Z"
            fill={v2xActive ? '#34D399' : '#1E293B'}
            fillOpacity={v2xActive ? '0.22' : '0.85'}
            stroke={v2xActive ? '#34D399' : '#64748B'}
            strokeWidth="1.4"
          />
          <rect x="-1.6" y="-6.8" width="3.2" height="10" rx="0.6" fill="#F87171" />
          <rect x="-5" y="-3.4" width="10" height="3.2" rx="0.6" fill="#F87171" />
        </g>

        {/* Dashed Route Track */}
        <path
          d="M 48 56 Q 62 56 72 41"
          fill="none"
          stroke={linkAccent}
          strokeWidth="1.2"
          strokeDasharray="3 3"
          className={v2xActive ? 'q8-pulse-arrow-fast' : ''}
        />

        {/* Mini Autonomous Ambulance Side Profile */}
        <g transform="translate(6, 33)">
          {/* Lightbar */}
          <rect x="15" y="-3" width="6" height="3" rx="1" fill="#F87171" className={v2xActive ? 'q8-beacon-red' : ''} />
          <rect x="22" y="-3" width="6" height="3" rx="1" fill="#F59E0B" className={v2xActive ? 'q8-beacon-amber' : ''} />
          {/* Body */}
          <path
            d="M 2 22 L 2 4 Q 2 1 6 1 L 31 1 Q 36 1 39 6 L 44 13 Q 46 16 46 20 L 46 23 L 2 23 Z"
            fill="#1E2633"
            stroke="#CBD5E1"
            strokeWidth="1.2"
          />
          {/* Cross */}
          <rect x="13" y="7" width="3" height="9" rx="0.6" fill="#F87171" />
          <rect x="10" y="10" width="9" height="3" rx="0.6" fill="#F87171" />
          {/* Windshield */}
          <path d="M 30 4 L 36 4 L 41 12 L 30 12 Z" fill="#0E1722" stroke="#38BDF8" strokeWidth="0.9" />
          {/* Wheels */}
          <circle cx="12" cy="23" r="4.2" fill="#0B0E11" stroke="#E2E8F0" strokeWidth="1.3" />
          <circle cx="36" cy="23" r="4.2" fill="#0B0E11" stroke="#E2E8F0" strokeWidth="1.3" />
        </g>

        <text
          x="46"
          y="75"
          textAnchor="middle"
          fill={v2xActive ? '#FCD34D' : '#94A3B8'}
          fontSize="7.8"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="700"
        >
          {v2xActive ? 'V2X 5.9GHz LIVE' : 'V2X ER STANDBY'}
        </text>
      </svg>
    </div>
  );
}
