import { TraumaCenterId, V2xMissionPhase } from '../types/workbench';

export interface TraumaCenterConfig {
  id: TraumaCenterId;
  name: string;
  shortLabel: string;
  distanceKm: number;
  etaSeconds: number;
  etaLabel: string;
}

export const TRAUMA_CENTERS: Record<TraumaCenterId, TraumaCenterConfig> = {
  st_jude: {
    id: 'st_jude',
    name: 'St. Jude Level-1 Trauma',
    shortLabel: 'St. Jude Level-1 Trauma (4.2 km • 4m 12s)',
    distanceKm: 4.2,
    etaSeconds: 252,
    etaLabel: '4m 12s',
  },
  metro_general: {
    id: 'metro_general',
    name: 'Metro General ER',
    shortLabel: 'Metro General ER (6.8 km • 6m 45s)',
    distanceKm: 6.8,
    etaSeconds: 405,
    etaLabel: '6m 45s',
  },
};

export function getV2xMissionPhase(active: boolean, progressPct: number): V2xMissionPhase {
  if (!active) return 'STANDBY';
  if (progressPct < 18) return 'CRASH DETECTED (V2X CAM/BSM)';
  if (progressPct < 92) return 'EN ROUTE: ACTIVE STABILIZATION';
  return 'TRAUMA ER TELEMETRY HANDOFF';
}

export function getV2xStageIndex(active: boolean, progressPct: number): 0 | 1 | 2 | 3 {
  if (!active) return 0;
  if (progressPct < 18) return 1;
  if (progressPct < 92) return 2;
  return 3;
}

export function formatEtaClock(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(remainingSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeRemainingKm(totalKm: number, progressPct: number): number {
  const clampedPct = Math.max(0, Math.min(100, progressPct));
  return Number((totalKm * (1 - clampedPct / 100)).toFixed(2));
}
