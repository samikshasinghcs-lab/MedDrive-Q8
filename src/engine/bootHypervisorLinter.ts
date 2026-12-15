import {
  MkifsDiagnostic,
  MkifsParsedGraph,
  QvmDiagnostic,
  QvmGuestSummary,
  QvmParsedResult,
} from '../types/workbench';

function findLineNumber(lines: string[], pattern: RegExp): number {
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) return i + 1;
  }
  return 1;
}

export function parseAndLintMkifsBuild(script: string): MkifsParsedGraph {
  const lines = script.split(/\r?\n/);
  const activeScript = lines
    .map((line) => line.replace(/#.*$/, ''))
    .join('\n');
  const diagnostics: MkifsDiagnostic[] = [];

  const virtualMatch = activeScript.match(/\[virtual=([^\]]+)\]/);
  const virtualTarget = virtualMatch ? virtualMatch[1].split(/\s+/)[0] : 'unknown';

  const kernelMatch = activeScript.match(/\b(procnto-[\w-]+)\b/);
  const kernelBinary = kernelMatch ? kernelMatch[1] : 'missing';
  const instrumentedKernel = kernelBinary === 'procnto-smp-instr';

  if (!instrumentedKernel) {
    diagnostics.push({
      id: 'MKIFS-KERN-001',
      severity: 'error',
      line: findLineNumber(lines, /^\s*[^#]*\bprocnto-/),
      message: `Kernel "${kernelBinary}" is not instrumented; tracelogger & traceprinter verification will fail.`,
      fix: 'Replace with procnto-smp-instr -v -ae to enable microsecond kernel event tracing.',
    });
  }

  const requiredLibs = ['libc.so', 'libsocket.so', 'libm.so'];
  const libraries = requiredLibs.map((lib) => {
    const escaped = lib.replace('.', '\\.');
    const present = new RegExp(`(^|\\s)${escaped}(\\.\\d+)?(\\s|$)`, 'm').test(activeScript);
    return { name: lib, present, required: lib !== 'libm.so' };
  });

  if (/\blibslog2\.so\b/.test(activeScript)) {
    libraries.push({ name: 'libslog2.so', present: true, required: false });
  }

  for (const lib of libraries) {
    if (!lib.present && lib.required) {
      diagnostics.push({
        id: lib.name === 'libc.so' ? 'MKIFS-LIB-002' : 'MKIFS-LIB-003',
        severity: 'error',
        line: findLineNumber(lines, /libm\.so|\[data=c\]/),
        message: `Required QNX SDP 8.0 shared library "${lib.name}" is missing from the IFS buildfile.`,
        fix: `Add "${lib.name}" to the shared library section so C99 resource managers can link at boot.`,
      });
    }
  }

  // Parse binaries, permissions, and inline secpol security policy tags ([type=med_rt_t])
  const binaries: Array<{ name: string; perms: string; insecure: boolean; secpolType?: string }> = [];
  const secpolTags: string[] = [];
  const binaryRegex = /(?:\[([^\]]*)\]\s+)?(medical_infusion_resmgr|robotics_1khz_gimbal|automotive_can_gateway|lowlevel_imu_driver)=[^\s]+/g;
  let match: RegExpExecArray | null;
  while ((match = binaryRegex.exec(script)) !== null) {
    const attrs = match[1] ?? '';
    const permsMatch = attrs.match(/perms=(\d+)/);
    const typeMatch = attrs.match(/type=([\w-]+)/);
    const perms = permsMatch ? permsMatch[1] : '0755';
    const secpolType = typeMatch ? typeMatch[1] : undefined;
    if (secpolType) {
      secpolTags.push(secpolType);
    }
    const name = match[2];
    const insecure = perms === '0777' || perms.endsWith('7') || perms.endsWith('6');
    binaries.push({ name, perms, insecure, secpolType });
    if (insecure) {
      diagnostics.push({
        id: `MKIFS-PERM-${name.slice(0, 4).toUpperCase()}`,
        severity: 'error',
        line: findLineNumber(lines, new RegExp(name)),
        message: `Binary "${name}" has overly permissive mode ${perms} (world-writable/executable).`,
        fix: `Restrict to [uid=0 gid=0 perms=0550 type=med_rt_t] (or non-root uid=100 for automotive gateway).`,
      });
    }
  }

  if (binaries.length > 0 && secpolTags.length === 0) {
    diagnostics.push({
      id: 'MKIFS-SECPOL-006',
      severity: 'warning',
      line: findLineNumber(lines, /\[data=c\]/),
      message: 'IFS binaries lack QNX 8.0 inline secpol security policy type tags (e.g. [type=med_rt_t]).',
      fix: 'Annotate critical binaries with inline secpol type tags: [uid=0 gid=0 perms=0550 type=med_rt_t].',
    });
  }

  // Parse [+script] startup commands
  const startupCommands: string[] = [];
  let sloggerConfigured = false;
  const scriptBlock = script.match(/\[\+script\][^{]*\{([\s\S]*?)\}/);
  if (scriptBlock) {
    const cmdLines = scriptBlock[1]
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));
    startupCommands.push(...cmdLines);

    const hasPriorityLaunch = cmdLines.some((c) => /^on\s+-p\s+\d+/.test(c));
    if (!hasPriorityLaunch) {
      diagnostics.push({
        id: 'MKIFS-PRIO-004',
        severity: 'warning',
        line: findLineNumber(lines, /\[\+script\]/),
        message: 'Startup script launches real-time services without explicit priority or core affinity (on -p <prio> -C <core>).',
        fix: 'Launch safety services with "on -p 63 -C 0 medical_infusion_resmgr &" and "on -p 55 -C 1 robotics_1khz_gimbal &".',
      });
    }

    const hasSlogger = cmdLines.some((c) => /\bslogger2\b/.test(c));
    const hasWaitforSlog2 = cmdLines.some((c) => /waitfor\s+\/dev\/slog2/.test(c));
    sloggerConfigured = hasSlogger && hasWaitforSlog2;
    if (!sloggerConfigured) {
      diagnostics.push({
        id: 'MKIFS-SLOG-007',
        severity: 'warning',
        line: findLineNumber(lines, /\[\+script\]/),
        message: 'Startup script missing deterministic slogger2 daemon and "waitfor /dev/slog2" readiness synchronization.',
        fix: 'Add "slogger2 -s 2048k &" followed by "waitfor /dev/slog2 2" before starting safety resource managers.',
      });
    }
  } else {
    diagnostics.push({
      id: 'MKIFS-SCRIPT-005',
      severity: 'error',
      line: 1,
      message: 'Missing [+script] startup-script block in mkifs buildfile.',
      fix: 'Define a [+script] startup-script = { ... } block to initialize slogger2 and MedDrive services.',
    });
  }

  const penalty = diagnostics.reduce((acc, d) => acc + (d.severity === 'error' ? 20 : 12), 0);
  const score = Math.max(0, 100 - penalty);

  return {
    virtualTarget,
    kernelBinary,
    instrumentedKernel,
    sloggerConfigured,
    secpolTags,
    libraries,
    binaries,
    startupCommands,
    diagnostics,
    score,
  };
}

export function parseAndLintQvmConf(config: string): QvmParsedResult {
  const lines = config.split(/\r?\n/);
  const diagnostics: QvmDiagnostic[] = [];
  const guests: QvmGuestSummary[] = [];

  // Split by "system <name>" sections
  const sections: Array<{ name: string; startLine: number; body: string }> = [];
  let current: { name: string; startLine: number; bodyLines: string[] } | null = null;

  lines.forEach((raw, idx) => {
    const sysMatch = raw.trim().match(/^system\s+([\w-]+)/);
    if (sysMatch) {
      if (current) {
        sections.push({
          name: current.name,
          startLine: current.startLine,
          body: current.bodyLines.join('\n'),
        });
      }
      current = { name: sysMatch[1], startLine: idx + 1, bodyLines: [raw] };
    } else if (current) {
      current.bodyLines.push(raw);
    }
  });
  if (current) {
    const finalized = current as { name: string; startLine: number; bodyLines: string[] };
    sections.push({
      name: finalized.name,
      startLine: finalized.startLine,
      body: finalized.bodyLines.join('\n'),
    });
  }

  for (const sec of sections) {
    const role: 'safety' | 'adas' = /adas|linux/i.test(sec.name) ? 'adas' : 'safety';
    const ramMatch = sec.body.match(/^\s*ram\s+(\d+)M/m);
    const ramMb = ramMatch ? Number.parseInt(ramMatch[1], 10) : 0;

    // Parse cpu sched <prio>,r<core>
    const pinnedCores: number[] = [];
    const schedRegex = /^\s*cpu\s+sched\s+\d+,r(\d+)/gm;
    let m: RegExpExecArray | null;
    while ((m = schedRegex.exec(sec.body)) !== null) {
      pinnedCores.push(Number.parseInt(m[1], 10));
    }
    const pinned = pinnedCores.length > 0;
    if (!pinned) {
      const cpuLine = findLineNumber(lines.slice(sec.startLine - 1), /^\s*cpu\b/) + sec.startLine - 1;
      diagnostics.push({
        id: `QVM-CPU-${role.toUpperCase()}`,
        severity: 'error',
        line: cpuLine,
        message: `Guest "${sec.name}" lacks physical core pinning (cpu sched <prio>,r<core>).`,
        fix:
          role === 'safety'
            ? 'Pin Safety RTOS to dedicated cores: "cpu sched 63,r0" and "cpu sched 55,r1".'
            : 'Pin ADAS Guest to isolated cores: "cpu sched 20,r2" and "cpu sched 20,r3".',
      });
    }

    // Parse pass loc directives
    const passThroughs: Array<{ name: string; isolated: boolean }> = [];
    const passRegex = /^\s*pass\s+loc\s+([^\s#]+)(.*)$/gm;
    while ((m = passRegex.exec(sec.body)) !== null) {
      const loc = m[1];
      const rest = m[2] ?? '';
      const hasSmmu = /smmu=/.test(rest);
      const isSafetyMmioInAdas = role === 'adas' && /0xfe20/i.test(loc);
      passThroughs.push({ name: loc, isolated: hasSmmu && !isSafetyMmioInAdas });

      if (isSafetyMmioInAdas) {
        const pLine = findLineNumber(lines.slice(sec.startLine - 1), new RegExp(`pass\\s+loc\\s+${loc}`)) + sec.startLine - 1;
        diagnostics.push({
          id: 'QVM-PASS-002',
          severity: 'error',
          line: pLine,
          message: `Safety IMU MMIO (${loc}) is passed directly into untrusted ADAS guest "${sec.name}"!`,
          fix: 'Remove direct MMIO pass-through from ADAS guest; expose virtio-can / virtio-net only.',
        });
      } else if (!hasSmmu) {
        const pLine = findLineNumber(lines.slice(sec.startLine - 1), new RegExp(`pass\\s+loc\\s+${loc}`)) + sec.startLine - 1;
        diagnostics.push({
          id: 'QVM-SMMU-003',
          severity: 'warning',
          line: pLine,
          message: `Pass-through device "${loc}" in "${sec.name}" lacks an explicit SMMU isolation domain (smmu=...).`,
          fix: `Append "smmu=safety_dom0" to enforce hardware DMA isolation.`,
        });
      }
    }

    // Parse shmem flags
    const shmemMatch = sec.body.match(/^\s*vdev\s+shmem\s+[^\n]*\s+(rw|ro_export|ro)\s*$/m);
    const shmemFlags = shmemMatch ? shmemMatch[1] : 'none';
    const shmemSafe = shmemFlags !== 'rw';
    if (!shmemSafe) {
      const sLine = findLineNumber(lines.slice(sec.startLine - 1), /vdev\s+shmem/) + sec.startLine - 1;
      diagnostics.push({
        id: `QVM-SHMEM-${role.toUpperCase()}`,
        severity: 'error',
        line: sLine,
        message: `Guest "${sec.name}" mounts shared memory with overly permissive "rw" access.`,
        fix:
          role === 'adas'
            ? 'Restrict ADAS guest shmem to read-only ("ro") to prevent medical telemetry tampering.'
            : 'Use "ro_export" on the Safety RTOS publisher side.',
      });
    }

    guests.push({
      name: sec.name,
      role,
      vcpus: pinned ? pinnedCores : role === 'safety' ? [0, 1] : [0, 1, 2, 3],
      pinned,
      ramMb,
      passThroughs,
      shmemFlags,
      shmemSafe,
    });
  }

  // Check for overlapping physical cores between guests
  if (guests.length >= 2 && guests[0].pinned && guests[1].pinned) {
    const overlap = guests[0].vcpus.filter((c) => guests[1].vcpus.includes(c));
    if (overlap.length > 0) {
      diagnostics.push({
        id: 'QVM-OVERLAP-004',
        severity: 'error',
        line: 1,
        message: `Physical core contention detected on core(s) ${overlap.join(', ')} between Safety and ADAS guests.`,
        fix: 'Assign disjoint physical cores: r0,r1 to Safety RTOS and r2,r3 to ADAS Guest.',
      });
    }
  }

  const penalty = diagnostics.reduce((acc, d) => acc + (d.severity === 'error' ? 22 : 12), 0);
  const score = Math.max(0, 100 - penalty);

  return {
    guests,
    diagnostics,
    score,
    isolationEnforced: diagnostics.filter((d) => d.severity === 'error').length === 0,
  };
}
