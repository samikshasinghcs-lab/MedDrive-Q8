import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Hammer,
  Loader2,
  Play,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useWorkbench } from '../state/WorkbenchContext';
import { TargetArch } from '../types/workbench';
import { TabEmblemHeader } from './DomainEmblems';

export function BuildDeploymentSection() {
  const {
    settings,
    updateSettings,
    buildHistory,
    isBuilding,
    triggerBuild,
    mkifsResult,
    qvmResult,
    allAuditResults,
  } = useWorkbench();

  const [selectedProfile, setSelectedProfile] = useState<'hardened-rt' | 'debug-instr'>('hardened-rt');
  const [selectedBuildId, setSelectedBuildId] = useState<string>(buildHistory[0]?.id ?? '');

  const activeBuild =
    buildHistory.find((b) => b.id === selectedBuildId) ?? buildHistory[0];

  const criticalAuditIssues = allAuditResults.reduce((acc, a) => acc + a.counts.critical, 0);

  return (
    <div className="space-y-3">
      <TabEmblemHeader
        emblems={['kernel', 'automotive']}
        title="QNX SDP 8.0 Cross-Compilation Preflight & IFS Target Pipeline"
        subtitle="qcc -Vgcc_ntox86_64 · qcc -Vgcc_ntoaarch64le · mkifs Image Packaging · QEMU & Raspberry Pi 5"
      />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      {/* Left 5 Cols: Build Configuration & Execution Controls */}
      <section className="space-y-3 lg:col-span-5">
        <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
          <div className="flex items-center gap-2 border-b border-[#24262A] pb-2.5">
            <Hammer className="h-4 w-4 text-[#C6A972]" aria-hidden="true" />
            <h1 className="text-sm font-bold text-[#F2EFE9]">
              QNX SDP 8.0 Preflight Build &amp; Target Configuration
            </h1>
          </div>

          <div className="mt-3 space-y-3 text-xs">
            {/* Target Architecture */}
            <div>
              <span className="block text-[11px] font-semibold text-[#9DA3AC]">
                Target Architecture
              </span>
              <div
                role="group"
                aria-label="Target Architecture Selector"
                className="mt-1.5 grid grid-cols-2 gap-2"
              >
                {(
                  [
                    { id: 'x86_64_qemu', title: 'QEMU x86_64', sub: 'gcc_ntox86_64 · 4 vCPU' },
                    { id: 'aarch64le_rpi5', title: 'Raspberry Pi 5', sub: 'gcc_ntoaarch64le · A76' },
                  ] as Array<{ id: TargetArch; title: string; sub: string }>
                ).map((arch) => {
                  const active = settings.targetArch === arch.id;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateSettings({ targetArch: arch.id })}
                      className={`rounded-[4px] border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-[#C6A972] bg-[#1E2024]'
                          : 'border-[#2B2D32] bg-[#111214] hover:border-[#45484F]'
                      }`}
                    >
                      <div className="font-semibold text-[#F2EFE9]">{arch.title}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#7E838B]">{arch.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Build Profile */}
            <div>
              <span className="block text-[11px] font-semibold text-[#9DA3AC]">
                Compilation &amp; Image Profile
              </span>
              <div
                role="group"
                aria-label="Build Profile Selector"
                className="mt-1.5 grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  aria-pressed={selectedProfile === 'hardened-rt'}
                  onClick={() => setSelectedProfile('hardened-rt')}
                  className={`rounded-[4px] border px-3 py-2 text-left transition-colors ${
                    selectedProfile === 'hardened-rt'
                      ? 'border-[#C6A972] bg-[#1E2024] text-[#F2EFE9]'
                      : 'border-[#2B2D32] bg-[#111214] text-[#9DA3AC]'
                  }`}
                >
                  <div className="font-semibold">Hardened RT (-O2)</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#7E838B]">
                    Enforces ASIL-D gate
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={selectedProfile === 'debug-instr'}
                  onClick={() => setSelectedProfile('debug-instr')}
                  className={`rounded-[4px] border px-3 py-2 text-left transition-colors ${
                    selectedProfile === 'debug-instr'
                      ? 'border-[#C6A972] bg-[#1E2024] text-[#F2EFE9]'
                      : 'border-[#2B2D32] bg-[#111214] text-[#9DA3AC]'
                  }`}
                >
                  <div className="font-semibold">Debug Instrumented</div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#7E838B]">
                    tracelogger symbols
                  </div>
                </button>
              </div>
            </div>

            {/* Pre-Build Readiness Checklist */}
            <div className="rounded-[4px] border border-[#24262A] bg-[#111214] p-3 space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-[#9DA3AC]">Critical C99 Findings</span>
                <span className={criticalAuditIssues === 0 ? 'text-[#86C4A1]' : 'text-[#E58A8A]'}>
                  {criticalAuditIssues}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9DA3AC]">mkifs Boot Score</span>
                <span className={mkifsResult.score === 100 ? 'text-[#86C4A1]' : 'text-[#DEC08A]'}>
                  {mkifsResult.score}/100
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#9DA3AC]">Hypervisor Isolation</span>
                <span className={qvmResult.isolationEnforced ? 'text-[#86C4A1]' : 'text-[#DEC08A]'}>
                  {qvmResult.isolationEnforced ? 'ENFORCED' : 'DRAFT'}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isBuilding}
              onClick={() => {
                triggerBuild(selectedProfile);
                setSelectedBuildId('');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#D8DCE2] px-4 py-2 text-xs font-bold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBuilding ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Running Preflight qcc + mkifs Verification…</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Run Preflight Build &amp; IFS Gate Verification</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Deployment History */}
        <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
          <div className="flex items-center justify-between border-b border-[#24262A] pb-2">
            <h2 className="text-xs font-bold text-[#F2EFE9]">Recent Build &amp; Deployment Runs</h2>
            <span className="font-mono text-[11px] text-[#7E838B] tabular-nums">
              {buildHistory.length} runs
            </span>
          </div>

          <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
            {buildHistory.map((run) => {
              const selected = activeBuild?.id === run.id;
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => setSelectedBuildId(run.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'border-[#C6A972] bg-[#1E2024]'
                      : 'border-[#24262A] bg-[#111214] hover:border-[#3A3D44]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-[#F2EFE9]">{run.id}</span>
                      <span className="text-[10px] text-[#7E838B]">{run.profile}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#7E838B]">
                      {run.deployedTarget} · {run.timestamp}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold shrink-0 ${
                      run.status === 'passed' ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
                    }`}
                  >
                    {run.status === 'passed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{run.status.toUpperCase()}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right 7 Cols: Build Console Output & Deployment Status */}
      <section className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#C6A972]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-[#F2EFE9]">
                Preflight Build Simulation Console — {activeBuild?.id}
              </h2>
              <p className="font-mono text-[11px] text-[#7E838B]">
                Target Profile: {activeBuild?.deployedTarget} · Compile locally via exported qnx/Makefile
              </p>
            </div>
          </div>

          <span
            data-testid="latest-build-status"
            className={`font-mono text-xs font-bold ${
              isBuilding
                ? 'text-[#DEC08A]'
                : activeBuild?.status === 'passed'
                  ? 'text-[#86C4A1]'
                  : 'text-[#E58A8A]'
            }`}
          >
            {isBuilding ? 'RUNNING…' : activeBuild?.status.toUpperCase()}
          </span>
        </div>

        <div className="mt-3 flex-1 rounded-[4px] border border-[#24262A] bg-[#101113] p-3.5 font-mono text-xs leading-6 text-[#ECEAE4] overflow-y-auto min-h-[360px]">
          {activeBuild?.logs.map((line, idx) => (
            <div
              key={`${activeBuild.id}-${idx}`}
              className={
                line.includes('BLOCKED')
                  ? 'text-[#E58A8A] font-semibold'
                  : line.includes('[deploy]')
                    ? 'text-[#86C4A1] font-semibold'
                    : line.includes('[qvm]') || line.includes('[mkifs]')
                      ? 'text-[#DEC08A]'
                      : 'text-[#D8DCE2]'
              }
            >
              {line}
            </div>
          ))}
        </div>

        {/* Target Deployment Readiness Bar */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#24262A] pt-3 sm:grid-cols-3">
          <div className="rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10px] text-[#7E838B]">
              <Cpu className="h-3 w-3 text-[#C6A972]" aria-hidden="true" />
              <span>IFS Image Size</span>
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-[#F2EFE9] tabular-nums">
              {((activeBuild?.ifsSizeKb ?? 0) / 1024).toFixed(2)} MB
            </div>
          </div>
          <div className="rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-2">
            <div className="text-[10px] text-[#7E838B]">Kernel Binary</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-[#D4D8DE]">
              {mkifsResult.kernelBinary}
            </div>
          </div>
          <div className="rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-2">
            <div className="text-[10px] text-[#7E838B]">Deployment Gate</div>
            <div
              className={`mt-0.5 font-mono text-sm font-bold ${
                activeBuild?.status === 'passed' ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
              }`}
            >
              {activeBuild?.status === 'passed' ? 'READY FOR TARGET' : 'BLOCKED BY ASIL-D'}
            </div>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
