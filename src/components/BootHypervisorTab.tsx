import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, Layers, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  MKIFS_BUGGY_BUILD,
  MKIFS_HARDENED_BUILD,
  QVMCONF_BUGGY,
  QVMCONF_HARDENED,
} from '../data/bootHypervisorPresets';
import { parseAndLintMkifsBuild, parseAndLintQvmConf } from '../engine/bootHypervisorLinter';

type SubTab = 'mkifs' | 'qvmconf';

export function BootHypervisorTab() {
  const [subTab, setSubTab] = useState<SubTab>('mkifs');
  const [buildScript, setBuildScript] = useState<string>(MKIFS_BUGGY_BUILD);
  const [qvmConfig, setQvmConfig] = useState<string>(QVMCONF_BUGGY);

  const mkifsResult = useMemo(() => parseAndLintMkifsBuild(buildScript), [buildScript]);
  const qvmResult = useMemo(() => parseAndLintQvmConf(qvmConfig), [qvmConfig]);

  return (
    <div className="space-y-4">
      {/* Sub-Tab Selector & Preset Toggles */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-50">
              mkifs Boot Image &amp; QNX Hypervisor (.qvmconf) Linter
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Static validation of QNX SDP 8.0 IFS boot dependencies, kernel instrumentation, and hardware-enforced hypervisor partitioning
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Boot and Hypervisor Sub-Tools"
            className="inline-flex rounded-md border border-[#1F2937] bg-[#090D16] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'mkifs'}
              onClick={() => setSubTab('mkifs')}
              className={`inline-flex items-center gap-2 rounded px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'mkifs'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>mkifs .build Validator</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'qvmconf'}
              onClick={() => setSubTab('qvmconf')}
              className={`inline-flex items-center gap-2 rounded px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === 'qvmconf'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>QNX Hypervisor .qvmconf Auditor</span>
            </button>
          </div>
        </div>
      </section>

      {subTab === 'mkifs' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Editable mkifs .build Editor */}
          <section className="flex flex-col overflow-hidden rounded-lg border border-[#1F2937] bg-[#111827] lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-4 py-3">
              <span className="font-mono text-xs font-semibold text-slate-100">
                meddrive_q8.build
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={buildScript === MKIFS_BUGGY_BUILD}
                  onClick={() => setBuildScript(MKIFS_BUGGY_BUILD)}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                    buildScript === MKIFS_BUGGY_BUILD
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                      : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Buggy Draft
                </button>
                <button
                  type="button"
                  aria-pressed={buildScript === MKIFS_HARDENED_BUILD}
                  onClick={() => setBuildScript(MKIFS_HARDENED_BUILD)}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                    buildScript === MKIFS_HARDENED_BUILD
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Hardened QEMU / RPi5 Production
                </button>
              </div>
            </div>

            <label htmlFor="mkifs-build-editor" className="sr-only">
              mkifs Buildfile Editor
            </label>
            <textarea
              id="mkifs-build-editor"
              value={buildScript}
              onChange={(e) => setBuildScript(e.target.value)}
              spellCheck={false}
              className="h-[490px] w-full resize-none bg-[#090D16] p-4 font-mono text-xs leading-6 text-slate-200 focus:outline-none whitespace-pre overflow-auto"
            />
          </section>

          {/* Visual SVG Boot Dependency & Privilege Graph + Diagnostics */}
          <section className="flex flex-col gap-4 lg:col-span-6">
            <div className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Boot Dependency &amp; Privilege Graph
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    Target: {mkifsResult.virtualTarget} · Kernel: {mkifsResult.kernelBinary}
                  </p>
                </div>
                <span
                  data-testid="mkifs-score"
                  className={`font-mono text-lg font-bold tabular-nums ${
                    mkifsResult.score === 100 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {mkifsResult.score}/100
                </span>
              </div>

              <div className="mt-3 rounded border border-[#1F2937] bg-[#090D16] p-3">
                <svg
                  viewBox="0 0 580 235"
                  className="h-56 w-full"
                  role="img"
                  aria-label="Visual Boot Dependency and Privilege Graph for QNX mkifs Image"
                >
                  {/* Connectors */}
                  <line x1="125" y1="54" x2="185" y2="54" stroke="#334155" strokeWidth="1.5" />
                  <line x1="355" y1="54" x2="405" y2="54" stroke="#334155" strokeWidth="1.5" />
                  <line x1="270" y1="84" x2="270" y2="128" stroke="#334155" strokeWidth="1.5" />

                  {/* Bootloader Node */}
                  <rect x="10" y="24" width="115" height="60" rx="6" fill="#111827" stroke="#06B6D4" strokeWidth="1.2" />
                  <text x="67" y="47" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily="monospace" fontWeight="600">
                    startup-x86
                  </text>
                  <text x="67" y="65" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    {mkifsResult.virtualTarget}
                  </text>

                  {/* Kernel Node */}
                  <rect
                    x="185"
                    y="24"
                    width="170"
                    height="60"
                    rx="6"
                    fill="#111827"
                    stroke={mkifsResult.instrumentedKernel ? '#10B981' : '#F43F5E'}
                    strokeWidth="1.5"
                  />
                  <text x="270" y="47" textAnchor="middle" fill="#F8FAFC" fontSize="10.5" fontFamily="monospace" fontWeight="600">
                    {mkifsResult.kernelBinary}
                  </text>
                  <text
                    x="270"
                    y="66"
                    textAnchor="middle"
                    fill={mkifsResult.instrumentedKernel ? '#10B981' : '#F43F5E'}
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {mkifsResult.instrumentedKernel ? 'INSTRUMENTED PASS' : 'NO TRACE HOOKS'}
                  </text>

                  {/* Shared Libraries Node */}
                  <rect x="405" y="14" width="165" height="90" rx="6" fill="#111827" stroke="#1F2937" strokeWidth="1.2" />
                  <text x="418" y="32" fill="#94A3B8" fontSize="9" fontFamily="monospace" fontWeight="600">
                    SHARED LIBRARIES
                  </text>
                  {mkifsResult.libraries.slice(0, 4).map((lib, idx) => (
                    <g key={lib.name} transform={`translate(418, ${48 + idx * 14})`}>
                      <text
                        x="0"
                        y="0"
                        fill={lib.present ? '#10B981' : '#F43F5E'}
                        fontSize="9.5"
                        fontFamily="monospace"
                      >
                        {lib.present ? '✓' : '✕'} {lib.name} {!lib.present ? '(MISSING)' : ''}
                      </text>
                    </g>
                  ))}

                  {/* Binaries Row */}
                  <text x="14" y="122" fill="#94A3B8" fontSize="9" fontFamily="monospace" fontWeight="600">
                    IFS BINARIES &amp; FILE PERMISSIONS
                  </text>
                  {mkifsResult.binaries.map((bin, idx) => {
                    const x = 10 + idx * 142;
                    return (
                      <g key={bin.name} transform={`translate(${x}, 134)`}>
                        <rect
                          x="0"
                          y="0"
                          width="134"
                          height="86"
                          rx="6"
                          fill="#111827"
                          stroke={bin.insecure ? '#F43F5E' : '#10B981'}
                          strokeWidth="1.2"
                        />
                        <text x="10" y="22" fill="#E2E8F0" fontSize="9" fontFamily="monospace" fontWeight="600">
                          {bin.name.replace('_resmgr', '').replace('_gateway', '').replace('_driver', '')}
                        </text>
                        <text x="10" y="42" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                          perms={bin.perms}
                        </text>
                        <text
                          x="10"
                          y="66"
                          fill={bin.insecure ? '#F43F5E' : '#10B981'}
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="600"
                        >
                          {bin.insecure ? 'INSECURE 0777' : 'HARDENED 0550'}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* mkifs Diagnostics */}
            <div className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
              <h3 className="text-sm font-semibold text-slate-100">
                Buildfile Diagnostics ({mkifsResult.diagnostics.length})
              </h3>
              <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                {mkifsResult.diagnostics.length === 0 ? (
                  <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Verified QEMU x86_64 / RPi5 production IFS buildfile. Instrumented kernel, shared libraries, priority launchers, and 0550 permissions validated.
                    </span>
                  </div>
                ) : (
                  mkifsResult.diagnostics.map((d) => (
                    <div
                      key={d.id}
                      className="rounded border border-[#1F2937] bg-[#090D16] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className={d.severity === 'error' ? 'text-rose-400 font-semibold' : 'text-amber-400 font-semibold'}>
                          {d.id}
                        </span>
                        <span className="text-slate-500 tabular-nums">Line {d.line}</span>
                      </div>
                      <p className="mt-1 text-slate-200">{d.message}</p>
                      <p className="mt-1 text-emerald-300/90">Fix: {d.fix}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Editable .qvmconf Editor */}
          <section className="flex flex-col overflow-hidden rounded-lg border border-[#1F2937] bg-[#111827] lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-4 py-3">
              <span className="font-mono text-xs font-semibold text-slate-100">
                meddrive_hypervisor.qvmconf
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={qvmConfig === QVMCONF_BUGGY}
                  onClick={() => setQvmConfig(QVMCONF_BUGGY)}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                    qvmConfig === QVMCONF_BUGGY
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                      : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Buggy Draft
                </button>
                <button
                  type="button"
                  aria-pressed={qvmConfig === QVMCONF_HARDENED}
                  onClick={() => setQvmConfig(QVMCONF_HARDENED)}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                    qvmConfig === QVMCONF_HARDENED
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Hardened QVM Isolation
                </button>
              </div>
            </div>

            <label htmlFor="qvmconf-editor" className="sr-only">
              QNX Hypervisor qvmconf Editor
            </label>
            <textarea
              id="qvmconf-editor"
              value={qvmConfig}
              onChange={(e) => setQvmConfig(e.target.value)}
              spellCheck={false}
              className="h-[490px] w-full resize-none bg-[#090D16] p-4 font-mono text-xs leading-6 text-slate-200 focus:outline-none whitespace-pre overflow-auto"
            />
          </section>

          {/* Visual 4-Core SoC & Memory Isolation Diagram + Diagnostics */}
          <section className="flex flex-col gap-4 lg:col-span-6">
            <div className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    4-Core SoC &amp; Memory Isolation Diagram
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    QNX Hypervisor Type-1 Partitioning · Freedom from Interference
                  </p>
                </div>
                <span
                  data-testid="qvm-score"
                  className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
                    qvmResult.isolationEnforced ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {qvmResult.isolationEnforced ? (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{qvmResult.score}/100</span>
                </span>
              </div>

              <div className="mt-3 rounded border border-[#1F2937] bg-[#090D16] p-3">
                <svg
                  viewBox="0 0 580 240"
                  className="h-56 w-full"
                  role="img"
                  aria-label="Visual 4-Core SoC and QNX Hypervisor Memory Isolation Diagram"
                >
                  {/* Guest 1: Safety RTOS */}
                  <rect
                    x="12"
                    y="12"
                    width="255"
                    height="136"
                    rx="6"
                    fill="#111827"
                    stroke={qvmResult.isolationEnforced ? '#10B981' : '#F43F5E'}
                    strokeWidth="1.5"
                  />
                  <text x="24" y="32" fill="#10B981" fontSize="10" fontFamily="monospace" fontWeight="700">
                    GUEST 1: QNX 8.0 SAFETY RTOS
                  </text>
                  <text x="24" y="48" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    Medical P63 · Robotics 1 kHz P55 · RAM 512M
                  </text>
                  <rect x="24" y="60" width="108" height="36" rx="4" fill="#090D16" stroke="#10B981" strokeWidth="1" />
                  <text x="78" y="76" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontFamily="monospace" fontWeight="600">
                    Core 0 (r0)
                  </text>
                  <text x="78" y="89" textAnchor="middle" fill="#10B981" fontSize="8.5" fontFamily="monospace">
                    {qvmResult.guests[0]?.pinned ? 'PINNED P63' : 'UNPINNED!'}
                  </text>

                  <rect x="144" y="60" width="108" height="36" rx="4" fill="#090D16" stroke="#10B981" strokeWidth="1" />
                  <text x="198" y="76" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontFamily="monospace" fontWeight="600">
                    Core 1 (r1)
                  </text>
                  <text x="198" y="89" textAnchor="middle" fill="#10B981" fontSize="8.5" fontFamily="monospace">
                    {qvmResult.guests[0]?.pinned ? 'PINNED P55' : 'UNPINNED!'}
                  </text>

                  <text x="24" y="116" fill="#CBD5E1" fontSize="8.5" fontFamily="monospace">
                    MMIO 0xFE204000: {qvmResult.isolationEnforced ? 'SMMU safety_dom0' : 'UNISOLATED'}
                  </text>
                  <text x="24" y="132" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    shmem: {qvmResult.guests[0]?.shmemFlags ?? 'none'}
                  </text>

                  {/* Isolation Wall */}
                  <line
                    x1="290"
                    y1="12"
                    x2="290"
                    y2="148"
                    stroke={qvmResult.isolationEnforced ? '#06B6D4' : '#F43F5E'}
                    strokeWidth="2.5"
                    strokeDasharray={qvmResult.isolationEnforced ? '0' : '5 4'}
                  />
                  <rect
                    x="269"
                    y="62"
                    width="42"
                    height="36"
                    rx="4"
                    fill="#090D16"
                    stroke={qvmResult.isolationEnforced ? '#06B6D4' : '#F43F5E'}
                  />
                  <text
                    x="290"
                    y="78"
                    textAnchor="middle"
                    fill={qvmResult.isolationEnforced ? '#06B6D4' : '#F43F5E'}
                    fontSize="8"
                    fontFamily="monospace"
                    fontWeight="700"
                  >
                    {qvmResult.isolationEnforced ? 'LOCK' : 'LEAK'}
                  </text>
                  <text
                    x="290"
                    y="90"
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="7.5"
                    fontFamily="monospace"
                  >
                    {qvmResult.isolationEnforced ? 'RO' : 'RW'}
                  </text>

                  {/* Guest 2: ADAS Linux Guest */}
                  <rect
                    x="313"
                    y="12"
                    width="255"
                    height="136"
                    rx="6"
                    fill="#111827"
                    stroke={qvmResult.isolationEnforced ? '#F59E0B' : '#F43F5E'}
                    strokeWidth="1.5"
                  />
                  <text x="325" y="32" fill="#F59E0B" fontSize="10" fontFamily="monospace" fontWeight="700">
                    GUEST 2: ADAS LINUX GUEST
                  </text>
                  <text x="325" y="48" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    Perception AI · VirtIO-CAN · RAM 2048M
                  </text>

                  <rect
                    x="325"
                    y="60"
                    width="108"
                    height="36"
                    rx="4"
                    fill="#090D16"
                    stroke={qvmResult.guests[1]?.pinned ? '#F59E0B' : '#F43F5E'}
                    strokeWidth="1"
                  />
                  <text x="379" y="76" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontFamily="monospace" fontWeight="600">
                    Core 2 (r2)
                  </text>
                  <text
                    x="379"
                    y="89"
                    textAnchor="middle"
                    fill={qvmResult.guests[1]?.pinned ? '#F59E0B' : '#F43F5E'}
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    {qvmResult.guests[1]?.pinned ? 'PINNED P20' : 'CONTENDS r0-1'}
                  </text>

                  <rect
                    x="445"
                    y="60"
                    width="108"
                    height="36"
                    rx="4"
                    fill="#090D16"
                    stroke={qvmResult.guests[1]?.pinned ? '#F59E0B' : '#F43F5E'}
                    strokeWidth="1"
                  />
                  <text x="499" y="76" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontFamily="monospace" fontWeight="600">
                    Core 3 (r3)
                  </text>
                  <text
                    x="499"
                    y="89"
                    textAnchor="middle"
                    fill={qvmResult.guests[1]?.pinned ? '#F59E0B' : '#F43F5E'}
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    {qvmResult.guests[1]?.pinned ? 'PINNED P20' : 'CONTENDS r0-1'}
                  </text>

                  <text
                    x="325"
                    y="116"
                    fill={qvmResult.guests[1]?.passThroughs.length ? '#F43F5E' : '#10B981'}
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    {qvmResult.guests[1]?.passThroughs.length
                      ? 'VIOLATION: Safety IMU MMIO Passed!'
                      : 'Isolated VirtIO Only (Zero Safety MMIO)'}
                  </text>
                  <text
                    x="325"
                    y="132"
                    fill={qvmResult.guests[1]?.shmemSafe ? '#10B981' : '#F43F5E'}
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    shmem: {qvmResult.guests[1]?.shmemFlags ?? 'none'}{' '}
                    {qvmResult.guests[1]?.shmemSafe ? '(SAFE)' : '(RW BREACH)'}
                  </text>

                  {/* Bottom QNX Hypervisor Microkernel Bar */}
                  <rect x="12" y="166" width="556" height="58" rx="6" fill="#111827" stroke="#06B6D4" strokeWidth="1.2" />
                  <text x="290" y="191" textAnchor="middle" fill="#06B6D4" fontSize="11" fontFamily="monospace" fontWeight="700">
                    QNX SDP 8.0 NEUTRINO MICROKERNEL + QNX HYPERVISOR (qvm)
                  </text>
                  <text x="290" y="209" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    Hardware MMU / SMMU Stage-2 Isolation · Priority-Driven Preemptive Scheduler · 4 Physical Cores
                  </text>
                </svg>
              </div>
            </div>

            {/* QVM Diagnostics */}
            <div className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
              <h3 className="text-sm font-semibold text-slate-100">
                Hypervisor Partitioning Diagnostics ({qvmResult.diagnostics.length})
              </h3>
              <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                {qvmResult.diagnostics.length === 0 ? (
                  <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Hardware-enforced spatial and temporal isolation verified. Disjoint physical cores (r0-r1 vs r2-r3), SMMU safety domain, and read-only ADAS telemetry shmem passed.
                    </span>
                  </div>
                ) : (
                  qvmResult.diagnostics.map((d) => (
                    <div
                      key={d.id}
                      className="rounded border border-[#1F2937] bg-[#090D16] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="inline-flex items-center gap-1.5 text-rose-400 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{d.id}</span>
                        </span>
                        <span className="text-slate-500 tabular-nums">Line {d.line}</span>
                      </div>
                      <p className="mt-1 text-slate-200">{d.message}</p>
                      <p className="mt-1 text-emerald-300/90">Fix: {d.fix}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
