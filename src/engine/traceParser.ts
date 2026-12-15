import { TraceAnalysis, TraceBlock } from '../types/workbench';

type TrackedThread = TraceBlock['thread'];

const VALID_THREADS: TrackedThread[] = [
  'med_infusion_mgr',
  'robo_1khz_ctrl',
  'auto_can_gw',
  'adas_ai_guest',
];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function normalizeThread(name: string): TrackedThread {
  if (VALID_THREADS.includes(name as TrackedThread)) {
    return name as TrackedThread;
  }
  if (/med|infusion/i.test(name)) return 'med_infusion_mgr';
  if (/robo|gimbal/i.test(name)) return 'robo_1khz_ctrl';
  if (/can|auto/i.test(name)) return 'auto_can_gw';
  return 'adas_ai_guest';
}

interface ParsedRow {
  tUs: number;
  cpu: number;
  prio: number;
  proc: TrackedThread;
  event: string;
  latencyUs?: number;
  deadlineMiss: boolean;
  rawDetail: string;
}

export function parseQnxTrace(traceText: string): TraceAnalysis {
  const lines = traceText.split(/\r?\n/);
  const rows: ParsedRow[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;

    const tMatch = line.match(/\bt=(\d+)/);
    const procMatch = line.match(/\bproc=([\w-]+)/);
    const evtMatch = line.match(/\bevent=([A-Z0-9_]+)/);
    if (!tMatch || !procMatch || !evtMatch) continue;

    const cpuMatch = line.match(/\bcpu=(\d+)/);
    const prioMatch = line.match(/\bprio=(\d+)/);
    const latMatch = line.match(/\blatency_us=(\d+)/);

    rows.push({
      tUs: Number.parseInt(tMatch[1], 10),
      cpu: cpuMatch ? Number.parseInt(cpuMatch[1], 10) : 0,
      prio: prioMatch ? Number.parseInt(prioMatch[1], 10) : 20,
      proc: normalizeThread(procMatch[1]),
      event: evtMatch[1],
      latencyUs: latMatch ? Number.parseInt(latMatch[1], 10) : undefined,
      deadlineMiss: /DEADLINE_MISS/.test(line),
      rawDetail: line,
    });
  }

  rows.sort((a, b) => a.tUs - b.tUs);

  const ipcSamplesUs: number[] = [];
  let deadlineMisses = 0;
  let contextSwitches = 0;
  const blocks: TraceBlock[] = [];

  for (let i = 0; i < rows.length; i++) {
    const cur = rows[i];
    const next = rows[i + 1];

    if (i > 0 && rows[i - 1].proc !== cur.proc) {
      contextSwitches++;
    }

    if (typeof cur.latencyUs === 'number') {
      ipcSamplesUs.push(cur.latencyUs);
      if (cur.deadlineMiss || ((cur.proc === 'med_infusion_mgr' || cur.proc === 'robo_1khz_ctrl') && cur.latencyUs > 200)) {
        deadlineMisses++;
      }
    } else if (cur.deadlineMiss) {
      deadlineMisses++;
    }

    const rawDelta = next ? Math.max(15, next.tUs - cur.tUs) : 60;
    const state: TraceBlock['state'] =
      cur.event === 'INT_ENTR' || cur.event === 'INT_EXIT'
        ? 'INT_ENTR'
        : cur.event === 'THREPLY' || cur.event === 'MSG_REPLYV'
          ? 'THREPLY'
          : cur.event === 'THREADY'
            ? 'THREADY'
            : cur.event === 'MSG_SENDV' && cur.proc !== 'adas_ai_guest' && next && next.proc === 'adas_ai_guest'
              ? 'BLOCKED'
              : 'THRUNNING';

    blocks.push({
      id: `blk-${i}`,
      thread: cur.proc,
      state,
      startUs: cur.tUs,
      endUs: cur.tUs + rawDelta,
      durationUs: rawDelta,
      eventLabel: cur.event,
      ipcLatencyUs: cur.latencyUs,
      priority: cur.prio,
      cpu: cur.cpu,
    });
  }

  const sortedIpc = [...ipcSamplesUs].sort((a, b) => a - b);
  const totalDurationUs =
    blocks.length > 0 ? Math.max(...blocks.map((b) => b.endUs)) : 1000;

  return {
    p50Us: percentile(sortedIpc, 50),
    p95Us: percentile(sortedIpc, 95),
    p99Us: percentile(sortedIpc, 99),
    maxUs: sortedIpc.length > 0 ? sortedIpc[sortedIpc.length - 1] : 0,
    contextSwitches,
    deadlineMisses,
    totalDurationUs,
    ipcSamplesUs,
    blocks,
    parsedEventsCount: rows.length,
  };
}
