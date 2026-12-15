import { ReactNode } from 'react';

export type DomainEmblemKind = 'medical' | 'robotics' | 'automotive' | 'kernel';

interface EmblemProps {
  className?: string;
  size?: number;
}

/** Custom inline SVG emblem: Medical Cross + Anatomical Heart Silhouette */
export function MedicalCrossHeartEmblem({ className = '', size = 24 }: EmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="28" height="28" rx="6" fill="#131917" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1.2" />
      {/* Heart Silhouette */}
      <path
        d="M16 24.4C15.5 24 8.2 19.2 8.2 13.5C8.2 10.6 10.3 8.5 12.9 8.5C14.5 8.5 15.5 9.3 16 10.3C16.5 9.3 17.5 8.5 19.1 8.5C21.7 8.5 23.8 10.6 23.8 13.5C23.8 19.2 16.5 24 16 24.4Z"
        fill="#34D399"
        fillOpacity="0.16"
        stroke="#34D399"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Medical Cross inside Heart */}
      <path d="M16 12.2V18.8M12.7 15.5H19.3" stroke="#A7F3D0" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Custom inline SVG emblem: Articulated Robotic Gripper Arm */
export function RoboticGripperEmblem({ className = '', size = 24 }: EmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="28" height="28" rx="6" fill="#11181C" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.2" />
      {/* Base & Shoulder */}
      <path d="M7 25H16" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10.5 25L12.5 17.5L19.5 12.5" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Joints */}
      <circle cx="12.5" cy="17.5" r="2.1" fill="#11181C" stroke="#67E8F9" strokeWidth="1.4" />
      <circle cx="19.5" cy="12.5" r="2" fill="#11181C" stroke="#67E8F9" strokeWidth="1.4" />
      {/* Surgical Gripper Prongs */}
      <path d="M21.2 11.2L24.5 9.4M21.4 13.4L25 14.5" stroke="#E2E8F0" strokeWidth="1.5" strokeLinecap="round" />
      {/* IK Stabilization Arc */}
      <path d="M21 6.8A8.5 8.5 0 0 1 26.2 12" stroke="#22D3EE" strokeOpacity="0.6" strokeWidth="1.1" strokeDasharray="2 2" strokeLinecap="round" />
    </svg>
  );
}

/** Custom inline SVG emblem: Autonomous Trauma Vehicle + 5.9 GHz Radar */
export function AutonomousCarRadarEmblem({ className = '', size = 24 }: EmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="28" height="28" rx="6" fill="#1B1712" stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="1.2" />
      {/* V2X Radar Arcs */}
      <path d="M12.2 9.8A5.4 5.4 0 0 1 19.8 9.8" stroke="#F59E0B" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M9.8 7.6A8.6 8.6 0 0 1 22.2 7.6" stroke="#F59E0B" strokeOpacity="0.55" strokeWidth="1.1" strokeLinecap="round" />
      {/* Vehicle Body */}
      <path
        d="M7.5 16.2L9.8 12.6H21.2L24.5 16.2V21.2H7.5V16.2Z"
        fill="#F59E0B"
        fillOpacity="0.14"
        stroke="#FCD34D"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Emergency Red Beacon */}
      <rect x="14.2" y="10.8" width="3.6" height="1.8" rx="0.8" fill="#F87171" />
      {/* Wheels */}
      <circle cx="11.2" cy="21.8" r="2.2" fill="#111214" stroke="#E2E8F0" strokeWidth="1.3" />
      <circle cx="20.8" cy="21.8" r="2.2" fill="#111214" stroke="#E2E8F0" strokeWidth="1.3" />
    </svg>
  );
}

/** Custom inline SVG emblem: QNX Multi-Core Microchip + Kernel Lock */
export function MicrochipKernelLockEmblem({ className = '', size = 24 }: EmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="28" height="28" rx="6" fill="#12161B" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.2" />
      {/* Chip Pins */}
      <path
        d="M11.5 6.5V9M16 6.5V9M20.5 6.5V9M11.5 23V25.5M16 23V25.5M20.5 23V25.5M6.5 11.5H9M6.5 16H9M6.5 20.5H9M23 11.5H25.5M23 16H25.5M23 20.5H25.5"
        stroke="#94A3B8"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      {/* Die Package */}
      <rect x="9" y="9" width="14" height="14" rx="2.5" fill="#17202A" stroke="#38BDF8" strokeWidth="1.3" />
      {/* Padlock inside Chip */}
      <path d="M13.8 15V13.6A2.2 2.2 0 0 1 18.2 13.6V15" stroke="#BAE6FD" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="12.8" y="15" width="6.4" height="4.8" rx="1.2" fill="#38BDF8" fillOpacity="0.3" stroke="#E0F2FE" strokeWidth="1.1" />
    </svg>
  );
}

export function DomainEmblem({
  kind,
  size = 24,
  className = '',
}: {
  kind: DomainEmblemKind;
  size?: number;
  className?: string;
}) {
  switch (kind) {
    case 'medical':
      return <MedicalCrossHeartEmblem size={size} className={className} />;
    case 'robotics':
      return <RoboticGripperEmblem size={size} className={className} />;
    case 'automotive':
      return <AutonomousCarRadarEmblem size={size} className={className} />;
    case 'kernel':
      return <MicrochipKernelLockEmblem size={size} className={className} />;
  }
}

interface TabEmblemHeaderProps {
  emblems: DomainEmblemKind[];
  title: string;
  subtitle: string;
  rightSlot?: ReactNode;
}

/** Crisp compact domain identity strip for Tabs 2-6 with custom vector emblems */
export function TabEmblemHeader({
  emblems,
  title,
  subtitle,
  rightSlot,
}: TabEmblemHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-2.5 rounded-[5px] border border-[#282A2E] bg-[#141619] px-3.5 py-2.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
          {emblems.map((kind) => (
            <DomainEmblem key={kind} kind={kind} size={28} />
          ))}
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-[#F2EFE9]">{title}</div>
          <div className="truncate font-mono text-[11px] text-[#9DA3AC]">{subtitle}</div>
        </div>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}
