import { AuditFinding, AuditResult } from '../types/workbench';

function findFirstMatchLine(lines: string[], pattern: RegExp): { line: number; snippet: string } {
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) {
      return { line: i + 1, snippet: lines[i].trim() };
    }
  }
  return { line: 1, snippet: lines[0]?.trim() ?? '' };
}

function stripComments(source: string): string {
  // Preserve line count so line indices remain aligned
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
}

export function auditQnxC99(source: string, fileName: string): AuditResult {
  const rawLines = source.split(/\r?\n/);
  const clean = stripComments(source);
  const cleanLines = clean.split(/\r?\n/);
  const findings: AuditFinding[] = [];

  // QNX-IPC-001: MsgReceive/MsgReceivev path without matching MsgReply/MsgReplyv or MsgError
  if (/\bMsgReceivev?\s*\(/.test(clean)) {
    const hasReply = /\b(MsgReply|MsgReplyv|MsgError)\s*\(/.test(clean);
    if (!hasReply) {
      const m = findFirstMatchLine(cleanLines, /\bMsgReceivev?\s*\(/);
      findings.push({
        ruleId: 'QNX-IPC-001',
        title: 'Silent IPC Deadlock: Missing MsgReply / MsgError',
        severity: 'critical',
        line: m.line,
        snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
        rationale:
          'QNX Neutrino MsgSend()/MsgSendv() blocks the caller in the REPLY state until the server explicitly invokes MsgReply()/MsgReplyv() or MsgError(). Missing reply paths permanently hang safety-critical clients.',
        recommendation:
          'Ensure every non-pulse rcvid (> 0) path terminates with MsgReplyv(rcvid, EOK, ...) or MsgError(rcvid, errno).',
      });
    }
  }

  // QNX-PRIO-002: pthread_mutex_init without PTHREAD_PRIO_INHERIT
  if (/\bpthread_mutex_init\s*\(/.test(clean) && !/\bPTHREAD_PRIO_INHERIT\b/.test(clean)) {
    const m = findFirstMatchLine(cleanLines, /\bpthread_mutex_init\s*\(/);
    findings.push({
      ruleId: 'QNX-PRIO-002',
      title: 'Priority Inversion Risk: Mutex Missing PTHREAD_PRIO_INHERIT',
      severity: 'critical',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'Initializing a mutex with NULL or default attributes allows a lower-priority thread holding the lock to starve Priority-63 medical or Priority-55 robotics threads.',
      recommendation:
        'Configure pthread_mutexattr_setprotocol(&mattr, PTHREAD_PRIO_INHERIT) before calling pthread_mutex_init().',
    });
  }

  // QNX-PRIO-003: ChannelCreate using _NTO_CHF_FIXED_PRIORITY
  if (/\b_NTO_CHF_FIXED_PRIORITY\b/.test(clean)) {
    const m = findFirstMatchLine(cleanLines, /\b_NTO_CHF_FIXED_PRIORITY\b/);
    findings.push({
      ruleId: 'QNX-PRIO-003',
      title: 'Disabled Priority Floating: _NTO_CHF_FIXED_PRIORITY Flag',
      severity: 'critical',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'Passing _NTO_CHF_FIXED_PRIORITY to ChannelCreate() disables QNX Neutrino IPC priority inheritance, causing high-priority emergency callers to queue behind Priority-25 gateway traffic.',
      recommendation:
        'Remove _NTO_CHF_FIXED_PRIORITY and use ChannelCreate(_NTO_CHF_UNBLOCK | _NTO_CHF_DISCONNECT).',
    });
  }

  // QNX-ISR-004: InterruptAttach with blocking/unsafe calls or non-event ISR
  if (/\bInterruptAttach\s*\(/.test(clean)) {
    const hasUnsafeInFile = /\b(malloc|free|printf|pthread_mutex_lock)\s*\(/.test(clean);
    const m = findFirstMatchLine(
      cleanLines,
      hasUnsafeInFile ? /\b(InterruptAttach|malloc|printf|pthread_mutex_lock)\s*\(/ : /\bInterruptAttach\s*\(/
    );
    findings.push({
      ruleId: 'QNX-ISR-004',
      title: 'Unsafe Kernel ISR Handler via InterruptAttach()',
      severity: 'critical',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'Executing malloc(), free(), printf(), or pthread_mutex_lock() inside an InterruptAttach() kernel ISR violates QNX Neutrino interrupt safety and induces unbounded kernel latency.',
      recommendation:
        'Replace InterruptAttach() with InterruptAttachEvent() + SIGEV_PULSE_INIT() to defer processing to a prioritized Interrupt Service Thread (IST).',
    });
  }

  // QNX-SEC-005: Resource manager / driver missing procmgr_ability() least-privilege drop
  const isPrivilegedService =
    /\bresmgr_attach\s*\(/.test(clean) ||
    /\bmmap_device_io\s*\(/.test(clean) ||
    /\bInterruptAttach(Event)?\s*\(/.test(clean);
  if (isPrivilegedService && !/\bprocmgr_ability\s*\(/.test(clean)) {
    const m = findFirstMatchLine(cleanLines, /\b(resmgr_attach|mmap_device_io|InterruptAttach)\s*\(/);
    findings.push({
      ruleId: 'QNX-SEC-005',
      title: 'Excessive Root Privileges: Missing procmgr_ability() Sandbox',
      severity: 'high',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'QNX resource managers and device drivers started as root retain full kernel capabilities unless explicitly dropped via procmgr_ability() after initialization.',
      recommendation:
        'Call procmgr_ability(0, PROCMGR_ADN_ROOT | PROCMGR_AOP_DENY | PROCMGR_AOP_LOCK | PROCMGR_AID_MEM_PHYS, PROCMGR_AID_EOL) immediately after hardware/path attachment.',
    });
  }

  // QNX-RESMGR-006: dispatch_create / resmgr_attach / dispatch_block missing error handling
  const uncheckedDispatchCreate =
    /\bdispatch_create\s*\(/.test(clean) &&
    !/dispatch_create\w*\s*\([^)]*\)\s*;[\s\S]{0,80}==\s*NULL/.test(clean) &&
    !/if\s*\(\s*!?\s*\w+\s*==\s*NULL/.test(clean);
  const uncheckedResmgrAttach =
    /\bresmgr_attach\s*\(/.test(clean) &&
    !/if\s*\([^)]*resmgr_attach/.test(clean) &&
    !/resmgr_attach\s*\([\s\S]{0,160}\)\s*;[\s\S]{0,90}==\s*-1/.test(clean);
  const uncheckedDispatchBlock =
    /\bdispatch_block\s*\(/.test(clean) &&
    !/dispatch_block\s*\([^)]*\)\s*;[\s\S]{0,90}==\s*NULL/.test(clean);

  if (uncheckedDispatchCreate || uncheckedResmgrAttach || uncheckedDispatchBlock) {
    const targetRegex = uncheckedResmgrAttach
      ? /\bresmgr_attach\s*\(/
      : uncheckedDispatchBlock
        ? /\bdispatch_block\s*\(/
        : /\bdispatch_create\s*\(/;
    const m = findFirstMatchLine(cleanLines, targetRegex);
    findings.push({
      ruleId: 'QNX-RESMGR-006',
      title: 'Unchecked Resource Manager Lifecycle Call',
      severity: 'high',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'Ignoring NULL or -1 returns from dispatch_create(), resmgr_attach(), or dispatch_block() can silently dereference a NULL dispatch context under resource pressure.',
      recommendation:
        'Check dispatch_create() != NULL, resmgr_attach() != -1, and dispatch_block() != NULL (retrying only on EINTR).',
    });
  }

  // QNX-DRV-007: mmap_device_io missing MAP_DEVICE_FAILED check or ThreadCtl(_NTO_TCTL_IO, 0)
  if (/\bmmap_device_io\s*\(/.test(clean)) {
    const hasMapCheck = /\bMAP_DEVICE_FAILED\b/.test(clean);
    const hasThreadCtlIo = /ThreadCtl\s*\(\s*_NTO_TCTL_IO\s*,/.test(clean);
    if (!hasMapCheck || !hasThreadCtlIo) {
      const m = findFirstMatchLine(cleanLines, /\bmmap_device_io\s*\(/);
      findings.push({
        ruleId: 'QNX-DRV-007',
        title: 'Unsafe MMIO Mapping: Missing _NTO_TCTL_IO or MAP_DEVICE_FAILED Check',
        severity: 'critical',
        line: m.line,
        snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
        rationale:
          'Direct hardware register access in QNX SDP 8.0 requires ThreadCtl(_NTO_TCTL_IO, 0) privilege acquisition and verifying mmap_device_io() != (uintptr_t)MAP_DEVICE_FAILED before in32/out32.',
        recommendation:
          'Call ThreadCtl(_NTO_TCTL_IO, 0) first and verify reg_base != (uintptr_t)MAP_DEVICE_FAILED before dereferencing MMIO registers.',
      });
    }
  }

  // QNX-TIME-008: CLOCK_REALTIME used instead of CLOCK_MONOTONIC in TimerCreate
  if (/TimerCreate\s*\(\s*CLOCK_REALTIME\b/.test(clean)) {
    const m = findFirstMatchLine(cleanLines, /TimerCreate\s*\(\s*CLOCK_REALTIME\b/);
    findings.push({
      ruleId: 'QNX-TIME-008',
      title: 'Non-Monotonic Real-Time Timer (CLOCK_REALTIME)',
      severity: 'high',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'CLOCK_REALTIME can step backward or forward during NTP/PTP clock synchronization, causing 1 kHz surgical/robotics control loops to stall or double-fire.',
      recommendation:
        'Use TimerCreate(CLOCK_MONOTONIC, &ev) so control loop periods are immune to wall-clock adjustments.',
    });
  }

  // QNX-MEM-009: Dynamic heap allocation (malloc/calloc) inside deterministic loop
  const loopMatch = clean.match(/(while\s*\(\s*1\s*\)|for\s*\(\s*;\s*;\s*\))[\s\S]*/);
  if (loopMatch && /\b(malloc|calloc)\s*\(/.test(loopMatch[0])) {
    const loopStartLine = findFirstMatchLine(cleanLines, /(while\s*\(\s*1\s*\)|for\s*\(\s*;\s*;\s*\))/).line;
    let allocLine = loopStartLine;
    for (let i = loopStartLine - 1; i < cleanLines.length; i++) {
      if (/\b(malloc|calloc)\s*\(/.test(cleanLines[i])) {
        allocLine = i + 1;
        break;
      }
    }
    findings.push({
      ruleId: 'QNX-MEM-009',
      title: 'Non-Deterministic Heap Allocation Inside Control Loop',
      severity: 'high',
      line: allocLine,
      snippet: rawLines[allocLine - 1]?.trim() ?? '',
      rationale:
        'Calling malloc() or calloc() inside a real-time loop introduces lock contention, heap fragmentation, and unbounded worst-case execution time (WCET).',
      recommendation:
        'Pre-allocate bounded static ring buffers or stack frames during startup before entering the real-time loop.',
    });
  }

  // QNX-SAFE-010: Missing deterministic watchdog heartbeat libq8safe_kick() in critical loop
  if (loopMatch && !/\blibq8safe_kick\s*\(/.test(clean)) {
    const m = findFirstMatchLine(cleanLines, /(while\s*\(\s*1\s*\)|for\s*\(\s*;\s*;\s*\))/);
    findings.push({
      ruleId: 'QNX-SAFE-010',
      title: 'Missing Deterministic Watchdog Heartbeat (libq8safe_kick)',
      severity: 'medium',
      line: m.line,
      snippet: rawLines[m.line - 1]?.trim() ?? m.snippet,
      rationale:
        'Safety-critical QNX loops must emit a monotonic watchdog heartbeat each cycle so hardware/supervisor watchdogs can trigger a fail-safe interlock on stall.',
      recommendation:
        'Include "libq8safe.h", initialize a q8_watchdog_t via libq8safe_watchdog_init(), and call libq8safe_kick(&wd) every cycle.',
    });
  }

  const severityRank: Record<AuditFinding['severity'], number> = {
    critical: 0,
    high: 1,
    medium: 2,
  };
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.line - b.line);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    high: findings.filter((f) => f.severity === 'high').length,
    medium: findings.filter((f) => f.severity === 'medium').length,
  };

  const penalty = counts.critical * 22 + counts.high * 14 + counts.medium * 8;
  const score = Math.max(0, 100 - penalty);

  return {
    fileName,
    score,
    certified: findings.length === 0,
    findings,
    counts,
  };
}

export function generateSarifReport(result: AuditResult): string {
  const sarif = {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [
      {
        tool: {
          driver: {
            name: 'MedDrive-Q8 qnx-lens Static Auditor',
            version: '1.0.0',
            informationUri: 'https://qnx.com/developers/docs/8.0/',
            rules: result.findings.map((f) => ({
              id: f.ruleId,
              shortDescription: { text: f.title },
              fullDescription: { text: f.rationale },
              help: { text: f.recommendation },
              properties: { severity: f.severity },
            })),
          },
        },
        results: result.findings.map((f) => ({
          ruleId: f.ruleId,
          level: f.severity === 'critical' ? 'error' : f.severity === 'high' ? 'warning' : 'note',
          message: { text: `${f.title}: ${f.rationale}` },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: `qnx/${result.fileName}` },
                region: {
                  startLine: f.line,
                  snippet: { text: f.snippet },
                },
              },
            },
          ],
        })),
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}
