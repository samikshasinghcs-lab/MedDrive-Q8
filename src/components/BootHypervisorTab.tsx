import { AlertTriangle, CheckCircle2, Cpu, Layers, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  MKIFS_BUGGY_BUILD,
  MKIFS_HARDENED_BUILD,
  QVMCONF_BUGGY,
  QVMCONF_HARDENED,
} from '../data/bootHypervisorPresets';
import { useWorkbench } from '../state/WorkbenchContext';
import { TabEmblemHeader } from './DomainEmblems';

export function BootHypervisorTab() {
  const {
    activeSubTab,
    setActiveSubTab,
    buildScript,
    setBuildScript,
    qvmConfig,
    setQvmConfig,
    mkifsResult,
    qvmResult,
    hardenHypervisorAndBoot,
  } = useWorkbench();

  const subTab = activeSubTab === 'qvmconf' ? 'qvmconf' : 'mkifs';

  return (
    <div className="space-y-3">
      <TabEmblemHeader
        emblems={['kernel', 'automotive', 'medical', 'robotics']}
        title="QNX Hypervisor (.qvmconf) Partitioning & mkifs IFS Boot Image Builder"
        subtitle="Stage-2 SMMU Hardware Isolation · Disjoint vCPU Pinning (r0–r1 vs. r2–r3) · Instrumented procnto-smp-instr"
      />

      {/* Sub-Navigation & Quick Hardening Bar */}
      <div className="flex flex-col justify-between gap-2.5 border-b border-[#242629] pb-2.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Hypervisor and Boot Views"
          className="inline-flex rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'mkifs'}
            onClick={() => setActiveSubTab('mkifs')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'mkifs'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>mkifs .build Validator</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'qvmconf'}
            onClick={() => setActiveSubTab('qvmconf')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'qvmconf'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>QNX Hypervisor .qvmconf Auditor</span>
          </button>
        </div>

        <button
          type="button"
          onClick={hardenHypervisorAndBoot}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C6A972]/50 bg-[#C6A972]/10 px-3 py-1.5 text-xs font-semibold text-[#DEC08A] transition-colors hover:bg-[#C6A972]/20 whitespace-nowrap self-start lg:self-auto"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Load Hardened Boot + QVM Production Config</span>
        </button>
      </div>

      {subTab === 'mkifs' ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Editable mkifs .build Editor */}
          <section className="flex flex-col overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] bg-[#141518] px-3.5 py-2">
              <span className="font-mono text-xs font-semibold text-[#F2EFE9]">
                meddrive_q8.build
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={buildScript === MKIFS_BUGGY_BUILD}
                  onClick={() => setBuildScript(MKIFS_BUGGY_BUILD)}
                  className={`rounded-[3px] border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    buildScript === MKIFS_BUGGY_BUILD
                      ? 'border-[#C45C5C]/60 bg-[#C45C5C]/15 text-[#E58A8A]'
                      : 'border-[#2D3036] bg-[#1B1D21] text-[#9DA3AC] hover:text-[#F2EFE9]'
                  }`}
                >
                  Buggy Draft
                </button>
                <button
                  type="button"
                  aria-pressed={buildScript === MKIFS_HARDENED_BUILD}
                  onClick={() => setBuildScript(MKIFS_HARDENED_BUILD)}
                  className={`rounded-[3px] border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    buildScript === MKIFS_HARDENED_BUILD
                      ? 'border-[#5E9E7A]/60 bg-[#5E9E7A]/15 text-[#86C4A1]'
                      : 'border-[#2D3036] bg-[#1B1D21] text-[#9DA3AC] hover:text-[#F2EFE9]'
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
              className="h-[545px] w-full resize-none bg-[#101113] p-3.5 font-mono text-xs leading-6 text-[#ECEAE4] focus:outline-none whitespace-pre overflow-auto"
            />
          </section>

          {/* Visual SVG Boot Dependency & Privilege Graph + Diagnostics */}
          <section className="flex flex-col gap-3 lg:col-span-6">
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-[#F2EFE9]">
                    Boot Dependency &amp; Privilege Graph
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-[#7E838B]">
                    Target: {mkifsResult.virtualTarget} · Kernel: {mkifsResult.kernelBinary} ·{' '}
                    {mkifsResult.sloggerConfigured ? 'slogger2 OK' : 'slogger2 missing'} ·{' '}
                    secpol: {mkifsResult.secpolTags.length}/4
                  </p>
                </div>
                <span
                  data-testid="mkifs-score"
                  className={`font-mono text-base font-bold tabular-nums ${
                    mkifsResult.score === 100 ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
                  }`}
                >
                  {mkifsResult.score}/100
                </span>
              </div>

              <div className="mt-2.5 overflow-x-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5">
                <svg
                  data-testid="mkifs-boot-graph"
                  viewBox="0 0 640 278"
                  className="h-auto w-full min-w-[460px] lg:min-w-0"
                  role="img"
                  aria-label="Visual Boot Dependency and Privilege Graph for QNX mkifs Image"
                >
                  <defs>
                    <marker
                      id="mkifs-arrow"
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" fill="#7E838B" />
                    </marker>
                  </defs>

                  {/* Boot Chain Connectors */}
                  <line
                    x1="126"
                    y1="58"
                    x2="152"
                    y2="58"
                    stroke="#7E838B"
                    strokeWidth="1.5"
                    markerEnd="url(#mkifs-arrow)"
                  />
                  <line
                    x1="336"
                    y1="58"
                    x2="360"
                    y2="58"
                    stroke="#7E838B"
                    strokeWidth="1.5"
                    markerEnd="url(#mkifs-arrow)"
                  />
                  {/* Distribution Bus to IFS Binaries */}
                  <line x1="245" y1="98" x2="245" y2="128" stroke="#5A5E66" strokeWidth="1.5" />
                  <line x1="84" y1="128" x2="558" y2="128" stroke="#5A5E66" strokeWidth="1.5" />
                  {[84, 242, 400, 558].map((bx) => (
                    <line
                      key={bx}
                      x1={bx}
                      y1="128"
                      x2={bx}
                      y2="154"
                      stroke="#7E838B"
                      strokeWidth="1.4"
                      markerEnd="url(#mkifs-arrow)"
                    />
                  ))}

                  {/* Node 1: Startup Bootloader */}
                  <rect x="10" y="20" width="116" height="76" rx="4" fill="#181A1D" stroke="#B8BDC4" strokeWidth="1.3" />
                  <text x="68" y="44" textAnchor="middle" fill="#F2EFE9" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    startup-x86
                  </text>
                  <text x="68" y="63" textAnchor="middle" fill="#D4D8DE" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                    {mkifsResult.virtualTarget}
                  </text>
                  <text x="68" y="81" textAnchor="middle" fill="#7E838B" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                    Stage-1 Boot
                  </text>

                  {/* Node 2: QNX Neutrino Microkernel + slogger2 */}
                  <rect
                    x="156"
                    y="16"
                    width="180"
                    height="82"
                    rx="4"
                    fill="#181A1D"
                    stroke={mkifsResult.instrumentedKernel ? '#6FAF8B' : '#C45C5C'}
                    strokeWidth="1.5"
                  />
                  <text x="246" y="39" textAnchor="middle" fill="#F2EFE9" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    {mkifsResult.kernelBinary}
                  </text>
                  <text
                    x="246"
                    y="58"
                    textAnchor="middle"
                    fill={mkifsResult.instrumentedKernel ? '#86C4A1' : '#E58A8A'}
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {mkifsResult.instrumentedKernel ? 'INSTRUMENTED PASS' : 'NO TRACE HOOKS'}
                  </text>
                  <line x1="172" y1="68" x2="320" y2="68" stroke="#26292E" strokeWidth="1" />
                  <text
                    x="246"
                    y="85"
                    textAnchor="middle"
                    fill={mkifsResult.sloggerConfigured ? '#DEC08A' : '#E58A8A'}
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {mkifsResult.sloggerConfigured ? 'slogger2 · /dev/slog2 OK' : 'slogger2 MISSING'}
                  </text>

                  {/* Node 3: Shared Libraries */}
                  <rect x="364" y="14" width="266" height="92" rx="4" fill="#181A1D" stroke="#383B42" strokeWidth="1.3" />
                  <text x="378" y="32" fill="#D4D8DE" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    SHARED LIBRARIES &amp; RUNTIME
                  </text>
                  {mkifsResult.libraries.slice(0, 4).map((lib, idx) => (
                    <g key={lib.name} transform={`translate(378, ${50 + idx * 15})`}>
                      <text
                        x="0"
                        y="0"
                        fill={lib.present ? '#86C4A1' : '#E58A8A'}
                        fontSize="9.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="500"
                      >
                        {lib.present ? '✓' : '✕'} {lib.name} {lib.present ? '· PRESENT' : '(MISSING)'}
                      </text>
                    </g>
                  ))}

                  {/* Section Label for IFS Binaries */}
                  <text x="10" y="121" fill="#9DA3AC" fontSize="9" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    IFS SERVICES · PERMS &amp; SECPOL
                  </text>
                  {mkifsResult.binaries.map((bin, idx) => {
                    const x = 10 + idx * 158;
                    const shortName = bin.name
                      .replace('_resmgr', '')
                      .replace('_gateway', '')
                      .replace('_driver', '');
                    return (
                      <g key={bin.name} transform={`translate(${x}, 158)`}>
                        <rect
                          x="0"
                          y="0"
                          width="148"
                          height="108"
                          rx="4"
                          fill="#181A1D"
                          stroke={bin.insecure ? '#C45C5C' : '#6FAF8B'}
                          strokeWidth="1.3"
                        />
                        <text x="12" y="23" fill="#F2EFE9" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                          {shortName.length > 18 ? `${shortName.slice(0, 17)}…` : shortName}
                        </text>
                        <text x="12" y="43" fill="#B8BDC4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                          perms={bin.perms}
                        </text>
                        <text
                          x="12"
                          y="61"
                          fill={bin.secpolType ? '#DEC08A' : '#7E838B'}
                          fontSize="9"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {bin.secpolType ? `type=${bin.secpolType}` : 'no secpol tag'}
                        </text>
                        <line x1="12" y1="74" x2="136" y2="74" stroke="#26292E" strokeWidth="1" />
                        <text
                          x="12"
                          y="93"
                          fill={bin.insecure ? '#E58A8A' : '#86C4A1'}
                          fontSize="9"
                          fontFamily="IBM Plex Mono, monospace"
                          fontWeight="700"
                        >
                          {bin.insecure
                            ? `INSECURE ${bin.perms}`
                            : bin.perms === '0550'
                              ? 'HARDENED 0550'
                              : `PERMS ${bin.perms}`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
              <h3 className="text-xs font-bold text-[#F2EFE9]">
                Buildfile Diagnostics ({mkifsResult.diagnostics.length})
              </h3>
              <div className="mt-2.5 h-56 space-y-2 overflow-y-auto">
                {mkifsResult.diagnostics.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-[4px] border border-[#5E9E7A]/35 bg-[#5E9E7A]/10 p-3 text-xs text-[#86C4A1]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Verified QEMU x86_64 / RPi5 production IFS buildfile. Instrumented kernel, shared libraries, and 0550 permissions validated.
                    </span>
                  </div>
                ) : (
                  mkifsResult.diagnostics.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-[4px] border border-[#24262A] bg-[#111214] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className={d.severity === 'error' ? 'font-bold text-[#E58A8A]' : 'font-bold text-[#DEC08A]'}>
                          {d.id}
                        </span>
                        <span className="text-[#7E838B] tabular-nums">Line {d.line}</span>
                      </div>
                      <p className="mt-1 text-[#F2EFE9]">{d.message}</p>
                      <p className="mt-1 text-[#86C4A1]">Fix: {d.fix}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Editable .qvmconf Editor */}
          <section className="flex flex-col overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] bg-[#141518] px-3.5 py-2">
              <span className="font-mono text-xs font-semibold text-[#F2EFE9]">
                meddrive_hypervisor.qvmconf
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={qvmConfig === QVMCONF_BUGGY}
                  onClick={() => setQvmConfig(QVMCONF_BUGGY)}
                  className={`rounded-[3px] border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    qvmConfig === QVMCONF_BUGGY
                      ? 'border-[#C45C5C]/60 bg-[#C45C5C]/15 text-[#E58A8A]'
                      : 'border-[#2D3036] bg-[#1B1D21] text-[#9DA3AC] hover:text-[#F2EFE9]'
                  }`}
                >
                  Buggy Draft
                </button>
                <button
                  type="button"
                  aria-pressed={qvmConfig === QVMCONF_HARDENED}
                  onClick={() => setQvmConfig(QVMCONF_HARDENED)}
                  className={`rounded-[3px] border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    qvmConfig === QVMCONF_HARDENED
                      ? 'border-[#5E9E7A]/60 bg-[#5E9E7A]/15 text-[#86C4A1]'
                      : 'border-[#2D3036] bg-[#1B1D21] text-[#9DA3AC] hover:text-[#F2EFE9]'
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
              className="h-[545px] w-full resize-none bg-[#101113] p-3.5 font-mono text-xs leading-6 text-[#ECEAE4] focus:outline-none whitespace-pre overflow-auto"
            />
          </section>

          {/* Visual 4-Core SoC & Memory Isolation Diagram + Diagnostics */}
          <section className="flex flex-col gap-3 lg:col-span-6">
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-[#F2EFE9]">
                    4-Core SoC &amp; Memory Isolation Diagram
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-[#7E838B]">
                    QNX Hypervisor Type-1 Partitioning · Freedom from Interference
                  </p>
                </div>
                <span
                  data-testid="qvm-score"
                  className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
                    qvmResult.isolationEnforced ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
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

              <div className="mt-2.5 overflow-x-auto rounded-[4px] border border-[#24262A] bg-[#101113] p-2.5">
                <svg
                  data-testid="qvm-soc-diagram"
                  viewBox="0 0 640 278"
                  className="h-auto w-full min-w-[460px] lg:min-w-0"
                  role="img"
                  aria-label="Visual 4-Core SoC and QNX Hypervisor Memory Isolation Diagram"
                >
                  {/* Guest 1: QNX 8.0 Safety RTOS */}
                  <rect
                    x="10"
                    y="12"
                    width="276"
                    height="164"
                    rx="4"
                    fill="#181A1D"
                    stroke={qvmResult.isolationEnforced ? '#6FAF8B' : '#C45C5C'}
                    strokeWidth="1.5"
                  />
                  <text x="24" y="33" fill="#86C4A1" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    GUEST 1: QNX 8.0 SAFETY RTOS
                  </text>
                  <text x="24" y="50" fill="#B8BDC4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                    Medical P63 · Robotics 1 kHz P55 · 512M
                  </text>

                  <rect x="24" y="62" width="118" height="42" rx="3" fill="#101113" stroke="#6FAF8B" strokeWidth="1.2" />
                  <text x="83" y="80" textAnchor="middle" fill="#F2EFE9" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    Core 0 (r0)
                  </text>
                  <text x="83" y="96" textAnchor="middle" fill="#86C4A1" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                    {qvmResult.guests[0]?.pinned ? 'PINNED P63' : 'UNPINNED!'}
                  </text>

                  <rect x="154" y="62" width="118" height="42" rx="3" fill="#101113" stroke="#6FAF8B" strokeWidth="1.2" />
                  <text x="213" y="80" textAnchor="middle" fill="#F2EFE9" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    Core 1 (r1)
                  </text>
                  <text x="213" y="96" textAnchor="middle" fill="#86C4A1" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                    {qvmResult.guests[0]?.pinned ? 'PINNED P55' : 'UNPINNED!'}
                  </text>

                  <text x="24" y="125" fill="#E4E1DA" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                    MMIO 0xFE204000: {qvmResult.isolationEnforced ? 'SMMU safety_dom0' : 'UNISOLATED'}
                  </text>
                  <text x="24" y="143" fill="#B8BDC4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                    shmem: {qvmResult.guests[0]?.shmemFlags ?? 'none'}
                  </text>
                  <text
                    x="24"
                    y="162"
                    fill={qvmResult.isolationEnforced ? '#86C4A1' : '#E58A8A'}
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    FFI Partition: {qvmResult.isolationEnforced ? 'HARDWARE ISOLATED' : 'CONTENTION RISK'}
                  </text>

                  {/* Center Hypervisor Hardware Isolation Barrier */}
                  <line
                    x1="320"
                    y1="12"
                    x2="320"
                    y2="176"
                    stroke={qvmResult.isolationEnforced ? '#D8DCE2' : '#C45C5C'}
                    strokeWidth="2.5"
                    strokeDasharray={qvmResult.isolationEnforced ? '0' : '6 4'}
                  />
                  <rect
                    x="295"
                    y="68"
                    width="50"
                    height="44"
                    rx="3"
                    fill="#101113"
                    stroke={qvmResult.isolationEnforced ? '#D8DCE2' : '#C45C5C'}
                    strokeWidth="1.4"
                  />
                  <text
                    x="320"
                    y="87"
                    textAnchor="middle"
                    fill={qvmResult.isolationEnforced ? '#F2EFE9' : '#E58A8A'}
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                  >
                    {qvmResult.isolationEnforced ? 'LOCK' : 'LEAK'}
                  </text>
                  <text
                    x="320"
                    y="102"
                    textAnchor="middle"
                    fill={qvmResult.isolationEnforced ? '#86C4A1' : '#E58A8A'}
                    fontSize="8"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {qvmResult.isolationEnforced ? 'RO' : 'RW'}
                  </text>

                  {/* Guest 2: ADAS Linux Guest */}
                  <rect
                    x="354"
                    y="12"
                    width="276"
                    height="164"
                    rx="4"
                    fill="#181A1D"
                    stroke={qvmResult.isolationEnforced ? '#C6A972' : '#C45C5C'}
                    strokeWidth="1.5"
                  />
                  <text x="368" y="33" fill="#DEC08A" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    GUEST 2: ADAS LINUX GUEST
                  </text>
                  <text x="368" y="50" fill="#B8BDC4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
                    V2X ER Routing · VirtIO-CAN · 2048M
                  </text>

                  <rect
                    x="368"
                    y="62"
                    width="118"
                    height="42"
                    rx="3"
                    fill="#101113"
                    stroke={qvmResult.guests[1]?.pinned ? '#C6A972' : '#C45C5C'}
                    strokeWidth="1.2"
                  />
                  <text x="427" y="80" textAnchor="middle" fill="#F2EFE9" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    Core 2 (r2)
                  </text>
                  <text
                    x="427"
                    y="96"
                    textAnchor="middle"
                    fill={qvmResult.guests[1]?.pinned ? '#DEC08A' : '#E58A8A'}
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {qvmResult.guests[1]?.pinned ? 'PINNED P20' : 'CONTENDS r0-1'}
                  </text>

                  <rect
                    x="498"
                    y="62"
                    width="118"
                    height="42"
                    rx="3"
                    fill="#101113"
                    stroke={qvmResult.guests[1]?.pinned ? '#C6A972' : '#C45C5C'}
                    strokeWidth="1.2"
                  />
                  <text x="557" y="80" textAnchor="middle" fill="#F2EFE9" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    Core 3 (r3)
                  </text>
                  <text
                    x="557"
                    y="96"
                    textAnchor="middle"
                    fill={qvmResult.guests[1]?.pinned ? '#DEC08A' : '#E58A8A'}
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {qvmResult.guests[1]?.pinned ? 'PINNED P20' : 'CONTENDS r0-1'}
                  </text>

                  <text
                    x="368"
                    y="125"
                    fill={qvmResult.guests[1]?.passThroughs.length ? '#E58A8A' : '#86C4A1'}
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="600"
                  >
                    {qvmResult.guests[1]?.passThroughs.length
                      ? 'VIOLATION: Safety IMU MMIO Passed!'
                      : 'VirtIO Only (Zero Safety MMIO)'}
                  </text>
                  <text
                    x="368"
                    y="143"
                    fill={qvmResult.guests[1]?.shmemSafe ? '#86C4A1' : '#E58A8A'}
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    shmem: {qvmResult.guests[1]?.shmemFlags ?? 'none'}{' '}
                    {qvmResult.guests[1]?.shmemSafe ? '(RO SAFE)' : '(RW BREACH)'}
                  </text>
                  <text x="368" y="162" fill="#9DA3AC" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                    AI &amp; V2X bursts strictly contained
                  </text>

                  {/* Base Layer: QNX Neutrino Microkernel + Hypervisor */}
                  <rect x="10" y="194" width="620" height="70" rx="4" fill="#181A1D" stroke="#C6A972" strokeWidth="1.3" />
                  <text x="320" y="221" textAnchor="middle" fill="#F2EFE9" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="700">
                    QNX SDP 8.0 NEUTRINO MICROKERNEL + QNX HYPERVISOR (qvm)
                  </text>
                  <text x="320" y="244" textAnchor="middle" fill="#B8BDC4" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
                    Hardware MMU / SMMU Stage-2 Isolation · Preemptive RT Scheduler · 4 Physical Cores
                  </text>
                </svg>
              </div>
            </div>

            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
              <h3 className="text-xs font-bold text-[#F2EFE9]">
                Hypervisor Partitioning Diagnostics ({qvmResult.diagnostics.length})
              </h3>
              <div className="mt-2.5 h-56 space-y-2 overflow-y-auto">
                {qvmResult.diagnostics.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-[4px] border border-[#5E9E7A]/35 bg-[#5E9E7A]/10 p-3 text-xs text-[#86C4A1]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Hardware-enforced spatial and temporal isolation verified. Disjoint physical cores (r0-r1 vs r2-r3), SMMU safety domain, and read-only ADAS shmem passed.
                    </span>
                  </div>
                ) : (
                  qvmResult.diagnostics.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-[4px] border border-[#24262A] bg-[#111214] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#E58A8A]">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{d.id}</span>
                        </span>
                        <span className="text-[#7E838B] tabular-nums">Line {d.line}</span>
                      </div>
                      <p className="mt-1 text-[#F2EFE9]">{d.message}</p>
                      <p className="mt-1 text-[#86C4A1]">Fix: {d.fix}</p>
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
