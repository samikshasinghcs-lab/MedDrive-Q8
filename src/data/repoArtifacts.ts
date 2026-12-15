import { RepoArtifact } from '../types/workbench';
import { C99_PRESETS } from './c99Sources';
import { MKIFS_HARDENED_BUILD, QVMCONF_HARDENED } from './bootHypervisorPresets';
import { generateCodelabMarkdown } from './codelabData';
import { generateReadmeMarkdown } from './qnxTechMatrix';

const LIBQ8SAFE_H = `/*
 * libq8safe.h — MIT-Licensed C99 Safety Primitives for QNX SDP 8.0
 * Provides monotonic deadline guards, deterministic watchdogs, and safe pulse helpers.
 *
 * SPDX-License-Identifier: MIT
 */
#ifndef LIBQ8SAFE_H
#define LIBQ8SAFE_H

#include <errno.h>
#include <stdint.h>
#include <string.h>
#include <sys/neutrino.h>
#include <sys/siginfo.h>
#include <time.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    uint64_t start_ns;
    uint64_t budget_ns;
    uint64_t last_elapsed_ns;
    uint32_t overruns;
} q8_deadline_t;

typedef struct {
    char     service_name[32];
    uint64_t period_ns;
    uint64_t last_kick_ns;
    uint64_t kick_count;
} q8_watchdog_t;

static inline uint64_t q8_monotonic_ns(void) {
    struct timespec ts;
    if (clock_gettime(CLOCK_MONOTONIC, &ts) != 0) {
        return 0ULL;
    }
    return ((uint64_t)ts.tv_sec * 1000000000ULL) + (uint64_t)ts.tv_nsec;
}

static inline void q8_deadline_start(q8_deadline_t *dl, uint64_t budget_ns) {
    if (dl == NULL) {
        return;
    }
    dl->start_ns = q8_monotonic_ns();
    dl->budget_ns = budget_ns;
    dl->last_elapsed_ns = 0ULL;
}

static inline int q8_deadline_check(q8_deadline_t *dl) {
    if (dl == NULL) {
        return -EINVAL;
    }
    uint64_t now = q8_monotonic_ns();
    dl->last_elapsed_ns = (now >= dl->start_ns) ? (now - dl->start_ns) : 0ULL;
    if (dl->last_elapsed_ns > dl->budget_ns) {
        dl->overruns++;
        return -ETIME;
    }
    return EOK;
}

static inline void libq8safe_watchdog_init(q8_watchdog_t *wd, const char *name, uint64_t period_ns) {
    if (wd == NULL) {
        return;
    }
    memset(wd, 0, sizeof(*wd));
    if (name != NULL) {
        strncpy(wd->service_name, name, sizeof(wd->service_name) - 1U);
    }
    wd->period_ns = period_ns;
    wd->last_kick_ns = q8_monotonic_ns();
    wd->kick_count = 0ULL;
}

static inline int libq8safe_kick(q8_watchdog_t *wd) {
    if (wd == NULL) {
        return -EINVAL;
    }
    uint64_t now = q8_monotonic_ns();
    uint64_t delta = (now >= wd->last_kick_ns) ? (now - wd->last_kick_ns) : 0ULL;
    wd->last_kick_ns = now;
    wd->kick_count++;
    return (delta <= wd->period_ns) ? EOK : -ETIME;
}

/* Safe pulse initialization macro enforcing explicit QNX Neutrino priority */
#define Q8_SAFE_PULSE_INIT(ev_ptr, coid, prio, code, value) \
    do {                                                    \
        SIGEV_PULSE_INIT((ev_ptr), (coid), (prio), (code), (value)); \
    } while (0)

#ifdef __cplusplus
}
#endif

#endif /* LIBQ8SAFE_H */
`;

const QNX_MAKEFILE = `# MedDrive-Q8 Makefile for QNX SDP 8.0 (QEMU x86_64 & Raspberry Pi 5 aarch64le)
TARGET ?= x86_64

ifeq ($(TARGET),aarch64le)
  QCC_VARIANT = gcc_ntoaarch64le
else
  QCC_VARIANT = gcc_ntox86_64
endif

CC       = qcc -V$(QCC_VARIANT)
CFLAGS   = -std=c99 -O2 -Wall -Wextra -Werror -D_QNX_SOURCE -I./include
LDFLAGS  = # Add -lsocket if linking BSD V2X socket transport
BIN_DIR  = bin/$(TARGET)
IFS_OUT  = ifs/meddrive_q8_$(TARGET).ifs

PROGS = \\
  $(BIN_DIR)/medical_infusion_resmgr \\
  $(BIN_DIR)/robotics_1khz_gimbal \\
  $(BIN_DIR)/automotive_can_gateway \\
  $(BIN_DIR)/lowlevel_imu_driver

.PHONY: all ifs audit clean

all: $(BIN_DIR) $(PROGS)

$(BIN_DIR):
	mkdir -p $(BIN_DIR) ifs

$(BIN_DIR)/%: %.c include/libq8safe.h
	$(CC) $(CFLAGS) -o $@ $< $(LDFLAGS)

ifs: all
	mkifs -v meddrive_q8.build $(IFS_OUT)
	@echo "Built QNX SDP 8.0 IFS image: $(IFS_OUT)"

audit:
	node ../cli/meddrive-q8.mjs audit medical_infusion_resmgr.c
	node ../cli/meddrive-q8.mjs audit robotics_1khz_gimbal.c
	node ../cli/meddrive-q8.mjs audit automotive_can_gateway.c
	node ../cli/meddrive-q8.mjs audit lowlevel_imu_driver.c
	node ../cli/meddrive-q8.mjs lint-build meddrive_q8.build
	node ../cli/meddrive-q8.mjs lint-qvm meddrive_hypervisor.qvmconf

clean:
	rm -rf bin ifs
`;

const RUN_QEMU_SH = `#!/usr/bin/env bash
# MedDrive-Q8 QEMU x86_64 Runner (4-Core Mixed-Criticality Safety + ADAS)
set -euo pipefail

IFS_IMAGE="\${1:-qnx/ifs/meddrive_q8_x86_64.ifs}"

if [[ ! -f "\${IFS_IMAGE}" ]]; then
  echo "IFS image not found at \${IFS_IMAGE}. Build first with: make -C qnx TARGET=x86_64 ifs"
  exit 1
fi

echo "Launching MedDrive-Q8 on QEMU x86_64 (4 vCPUs: Core 0-1 Safety RTOS, Core 2-3 ADAS Guest)..."
exec qemu-system-x86_64 \\
  -smp 4,cores=4,threads=1 \\
  -m 3072M \\
  -cpu host \\
  -enable-kvm \\
  -nographic \\
  -kernel "\${IFS_IMAGE}" \\
  -serial mon:stdio \\
  -netdev user,id=net0 \\
  -device virtio-net-pci,netdev=net0
`;

const HOST_CLI_MJS = `#!/usr/bin/env node
/**
 * MedDrive-Q8 Cross-Platform Host CLI (Linux / macOS / Windows / GitHub Actions CI)
 * Implements the exact 10-rule QNX SDP 8.0 C99 Static Auditor, mkifs .build Linter,
 * and QNX Hypervisor .qvmconf Auditor with SARIF 2.1.0 export.
 *
 * Usage:
 *   node cli/meddrive-q8.mjs audit <file.c> [--sarif out.sarif.json]
 *   node cli/meddrive-q8.mjs lint-build <file.build>
 *   node cli/meddrive-q8.mjs lint-qvm <file.qvmconf>
 */
import fs from 'node:fs';
import path from 'node:path';

function findLine(lines, regex) {
  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) return i + 1;
  }
  return 1;
}

function auditC99(source, fileName) {
  const lines = source.split(/\\r?\\n/);
  const findings = [];

  if (/\\bMsgReceivev?\\s*\\(/.test(source) && !/\\b(MsgReply|MsgReplyv|MsgError)\\s*\\(/.test(source)) {
    findings.push({
      ruleId: 'QNX-IPC-001',
      severity: 'critical',
      line: findLine(lines, /\\bMsgReceivev?\\s*\\(/),
      message: 'MsgReceive/MsgReceivev path without matching MsgReply/MsgReplyv or MsgError leaves client permanently hung in REPLY state.',
    });
  }
  if (/\\bpthread_mutex_init\\s*\\(/.test(source) && !/PTHREAD_PRIO_INHERIT/.test(source)) {
    findings.push({
      ruleId: 'QNX-PRIO-002',
      severity: 'critical',
      line: findLine(lines, /\\bpthread_mutex_init\\s*\\(/),
      message: 'pthread_mutex_init() missing PTHREAD_PRIO_INHERIT in safety-critical service.',
    });
  }
  if (/_NTO_CHF_FIXED_PRIORITY/.test(source)) {
    findings.push({
      ruleId: 'QNX-PRIO-003',
      severity: 'critical',
      line: findLine(lines, /_NTO_CHF_FIXED_PRIORITY/),
      message: 'ChannelCreate() uses _NTO_CHF_FIXED_PRIORITY, disabling priority inheritance.',
    });
  }
  if (/\\bInterruptAttach\\s*\\(/.test(source)) {
    findings.push({
      ruleId: 'QNX-ISR-004',
      severity: 'critical',
      line: findLine(lines, /\\bInterruptAttach\\s*\\(/),
      message: 'Unsafe InterruptAttach() handler detected; migrate to InterruptAttachEvent() + SIGEV_PULSE_INIT.',
    });
  }
  if ((/\\bresmgr_attach\\s*\\(/.test(source) || /\\bmmap_device_io\\s*\\(/.test(source)) && !/\\bprocmgr_ability\\s*\\(/.test(source)) {
    findings.push({
      ruleId: 'QNX-SEC-005',
      severity: 'high',
      line: findLine(lines, /\\b(resmgr_attach|mmap_device_io)\\s*\\(/),
      message: 'Privileged resource manager or driver missing procmgr_ability() least-privilege drop.',
    });
  }
  const hasUncheckedResmgr =
    (/\\bresmgr_attach\\s*\\(/.test(source) && !/if\\s*\\([^)]*resmgr_attach/.test(source) && !/=\\s*resmgr_attach[\\s\\S]{0,140}==\\s*-1/.test(source)) ||
    (/\\bdispatch_block\\s*\\(/.test(source) && !/dispatch_block\\s*\\([^)]*\\)[\\s\\S]{0,80}==\\s*NULL/.test(source));
  if (hasUncheckedResmgr) {
    findings.push({
      ruleId: 'QNX-RESMGR-006',
      severity: 'high',
      line: findLine(lines, /\\b(resmgr_attach|dispatch_block|dispatch_create)\\s*\\(/),
      message: 'Unchecked dispatch_create / resmgr_attach / dispatch_block return value.',
    });
  }
  if (/\\bmmap_device_io\\s*\\(/.test(source) && (!/MAP_DEVICE_FAILED/.test(source) || !/ThreadCtl\\s*\\(\\s*_NTO_TCTL_IO/.test(source))) {
    findings.push({
      ruleId: 'QNX-DRV-007',
      severity: 'critical',
      line: findLine(lines, /\\bmmap_device_io\\s*\\(/),
      message: 'mmap_device_io() requires ThreadCtl(_NTO_TCTL_IO, 0) and explicit MAP_DEVICE_FAILED check.',
    });
  }
  if (/TimerCreate\\s*\\(\\s*CLOCK_REALTIME/.test(source)) {
    findings.push({
      ruleId: 'QNX-TIME-008',
      severity: 'high',
      line: findLine(lines, /CLOCK_REALTIME/),
      message: 'TimerCreate() uses non-monotonic CLOCK_REALTIME instead of CLOCK_MONOTONIC.',
    });
  }
  if (/(while\\s*\\(\\s*1\\s*\\)|for\\s*\\(\\s*;\\s*;\\s*\\))[\\s\\S]*\\b(malloc|calloc)\\s*\\(/.test(source)) {
    findings.push({
      ruleId: 'QNX-MEM-009',
      severity: 'high',
      line: findLine(lines, /\\b(malloc|calloc)\\s*\\(/),
      message: 'Dynamic heap allocation (malloc/calloc) inside deterministic real-time control loop.',
    });
  }
  if (/(while\\s*\\(\\s*1\\s*\\)|for\\s*\\(\\s*;\\s*;\\s*\\))/.test(source) && !/\\blibq8safe_kick\\s*\\(/.test(source)) {
    findings.push({
      ruleId: 'QNX-SAFE-010',
      severity: 'medium',
      line: findLine(lines, /(while\\s*\\(\\s*1\\s*\\)|for\\s*\\(\\s*;\\s*;\\s*\\))/),
      message: 'Missing deterministic watchdog heartbeat libq8safe_kick() inside critical loop.',
    });
  }

  const penalty = findings.reduce(
    (sum, f) => sum + (f.severity === 'critical' ? 22 : f.severity === 'high' ? 14 : 8),
    0
  );
  const score = Math.max(0, 100 - penalty);
  return { fileName, score, findings };
}

function lintBuild(content) {
  const active = content.split(/\\r?\\n/).map((l) => l.replace(/#.*$/, '')).join('\\n');
  const issues = [];
  if (!/procnto-smp-instr/.test(active)) issues.push('Missing instrumented kernel (procnto-smp-instr).');
  if (!/libc\\.so/.test(active)) issues.push('Missing required shared library libc.so.');
  if (!/libsocket\\.so/.test(active)) issues.push('Missing required shared library libsocket.so.');
  if (/perms=0777/.test(active)) issues.push('Insecure world-writable binary permissions (0777).');
  return issues;
}

function lintQvm(content) {
  const active = content.split(/\\r?\\n/).map((l) => l.replace(/#.*$/, '')).join('\\n');
  const issues = [];
  if (!/cpu\\s+sched\\s+\\d+,r\\d+/.test(active)) issues.push('Missing vCPU physical core pinning (cpu sched <prio>,r<core>).');
  if (/vdev\\s+shmem[^\\n]*\\brw\\b/.test(active)) issues.push('Overly permissive read-write (rw) shmem between safety and ADAS guests.');
  if (/system\\s+automotive_adas_linux[\\s\\S]*pass\\s+loc\\s+0xfe204000/.test(active)) issues.push('Safety IMU MMIO pass-through leaked into ADAS Linux guest.');
  return issues;
}

const [cmd, targetPath, flag, outPath] = process.argv.slice(2);
if (!cmd || !targetPath) {
  console.error('Usage: node cli/meddrive-q8.mjs <audit|lint-build|lint-qvm> <file> [--sarif out.json]');
  process.exit(2);
}

const raw = fs.readFileSync(targetPath, 'utf8');
if (cmd === 'audit') {
  const res = auditC99(raw, path.basename(targetPath));
  console.log(\`[MedDrive-Q8] \${res.fileName}: Score \${res.score}/100 (\${res.findings.length} findings)\`);
  for (const f of res.findings) {
    console.log(\`  - [\${f.severity.toUpperCase()}] \${f.ruleId} (line \${f.line}): \${f.message}\`);
  }
  if (flag === '--sarif' && outPath) {
    const sarif = {
      version: '2.1.0',
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      runs: [
        {
          tool: { driver: { name: 'MedDrive-Q8 qnx-lens', version: '1.0.0' } },
          results: res.findings.map((f) => ({
            ruleId: f.ruleId,
            level: f.severity === 'critical' ? 'error' : 'warning',
            message: { text: f.message },
            locations: [{ physicalLocation: { artifactLocation: { uri: res.fileName }, region: { startLine: f.line } } }],
          })),
        },
      ],
    };
    fs.writeFileSync(outPath, JSON.stringify(sarif, null, 2));
    console.log(\`Wrote SARIF 2.1.0 report to \${outPath}\`);
  }
  process.exit(res.findings.length === 0 ? 0 : 1);
} else if (cmd === 'lint-build') {
  const issues = lintBuild(raw);
  console.log(\`[MedDrive-Q8 mkifs] \${issues.length === 0 ? 'PASS (100/100)' : issues.length + ' issues'}\`);
  issues.forEach((i) => console.log('  - ' + i));
  process.exit(issues.length === 0 ? 0 : 1);
} else if (cmd === 'lint-qvm') {
  const issues = lintQvm(raw);
  console.log(\`[MedDrive-Q8 qvmconf] \${issues.length === 0 ? 'PASS (100/100)' : issues.length + ' issues'}\`);
  issues.forEach((i) => console.log('  - ' + i));
  process.exit(issues.length === 0 ? 0 : 1);
}
`;

const MIT_LICENSE = `MIT License

Copyright (c) 2026 MedDrive-Q8 Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

export const REPO_ARTIFACTS: RepoArtifact[] = [
  ...C99_PRESETS.map((preset) => ({
    path: `qnx/${preset.fileName}`,
    category: 'QNX C99 Modules' as const,
    language: 'c' as const,
    description: `Hardened QNX SDP 8.0 C99 module (${preset.domain} · ${preset.priority}).`,
    content: preset.hardenedCode,
  })),
  {
    path: 'qnx/include/libq8safe.h',
    category: 'Open-Source Library',
    language: 'c',
    description:
      'MIT-licensed header-only C99 safety library providing monotonic deadline guards, deterministic watchdog heartbeats, and safe pulse macros.',
    content: LIBQ8SAFE_H,
  },
  {
    path: 'qnx/Makefile',
    category: 'Build & Hypervisor',
    language: 'makefile',
    description:
      'Dual-target QNX SDP 8.0 Makefile supporting QEMU x86_64 (gcc_ntox86_64) and Raspberry Pi 5 (gcc_ntoaarch64le).',
    content: QNX_MAKEFILE,
  },
  {
    path: 'qnx/meddrive_q8.build',
    category: 'Build & Hypervisor',
    language: 'qnx',
    description:
      'Hardened mkifs boot image script featuring procnto-smp-instr, libc.so/libsocket.so, pinned priorities, and least-privilege 0550 permissions.',
    content: MKIFS_HARDENED_BUILD,
  },
  {
    path: 'qnx/meddrive_hypervisor.qvmconf',
    category: 'Build & Hypervisor',
    language: 'qnx',
    description:
      'QNX Hypervisor partitioning configuration isolating vCPU 0-1 (Safety RTOS) from vCPU 2-3 (ADAS Guest) with SMMU and read-only shmem.',
    content: QVMCONF_HARDENED,
  },
  {
    path: 'qnx/run_qemu.sh',
    category: 'Build & Hypervisor',
    language: 'bash',
    description: '4-vCPU QEMU x86_64 launch script for booting the compiled MedDrive-Q8 IFS image.',
    content: RUN_QEMU_SH,
  },
  {
    path: 'cli/meddrive-q8.mjs',
    category: 'Host CLI & Docs',
    language: 'javascript',
    description:
      'Zero-dependency Node.js CLI running the exact 10-rule C99 static audit, .build lint, .qvmconf lint, and SARIF 2.1.0 export in CI/CD.',
    content: HOST_CLI_MJS,
  },
  {
    path: 'README.md',
    category: 'Host CLI & Docs',
    language: 'markdown',
    description:
      'Complete QNX SDP 8.0 repository overview featuring the QNX-Specific Technologies Verification Table with exact file & line mappings.',
    content: generateReadmeMarkdown(),
  },
  {
    path: 'CODELAB.md',
    category: 'Host CLI & Docs',
    language: 'markdown',
    description: 'Complete Markdown export of the 5-step MedDrive-Q8 QNX SDP 8.0 + Hypervisor Codelab.',
    content: generateCodelabMarkdown(),
  },
  {
    path: 'LICENSE',
    category: 'Host CLI & Docs',
    language: 'text',
    description: 'MIT Open-Source License covering libq8safe.h, reference C99 modules, and Host CLI.',
    content: MIT_LICENSE,
  },
];
