import { useMemo, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { buildQnxTechVerificationTable } from '../data/qnxTechMatrix';
import { WorkbenchSectionId } from '../types/workbench';

interface JudgeTourModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: WorkbenchSectionId, subTab?: string, payload?: string) => void;
}

interface TourDomainItem {
  domain: string;
  qnxFeature: string;
  evidence: string;
  targetSection: WorkbenchSectionId;
  targetSubTab?: string;
  tabLabel: string;
}

const TOUR_DOMAINS: TourDomainItem[] = [
  {
    domain: 'QNX 8.0 Internals & Kernel Inspector',
    qnxFeature: 'Live pidin · Priority Inheritance Boost · procmgr_ability() & Rogue Block',
    evidence:
      'Inspect live STATE_RECEIVE/STATE_REPLY/STATE_RUNNING thread states, watch P63 MsgSendv() elevate auto_can_gw (25r→63r), and trigger EPERM/EACCES rogue access blocks.',
    targetSection: 'overview',
    targetSubTab: 'internals',
    tabLabel: 'Open Kernel Inspector',
  },
  {
    domain: 'Overview & Runtime Isolation',
    qnxFeature: 'Priority 63 / 55 Preemptive RTOS · V2X Handoff · CLOCK_MONOTONIC',
    evidence:
      'Executive health dashboard + live ECG infusion governor (< 200 µs) and 1 kHz trauma robotic arm absorbing 4.2G shocks under isolated QNX Hypervisor vCPUs.',
    targetSection: 'overview',
    targetSubTab: 'telemetry',
    tabLabel: 'Open Telemetry Sim',
  },
  {
    domain: 'Static Analysis (qnx-lens + MISRA/CWE)',
    qnxFeature: '10-Rule C99 Auditor · MsgSendv/MsgReceivev · procmgr_ability_create()',
    evidence:
      'Audits native Neutrino IPC, /dev/meddrive_infusion & /dev/robo_gimbal resource managers, InterruptAttachEvent, and shm_open/posix_typed_mem_open rings with 1-click hardening.',
    targetSection: 'static-analysis',
    targetSubTab: 'auditor',
    tabLabel: 'Open Static Analysis',
  },
  {
    domain: 'Hypervisor & Boot Image Builder',
    qnxFeature: 'mkifs .build + slogger2 + [type=med_rt_t] secpol · .qvmconf Partitioning',
    evidence:
      'Validates procnto-smp-instr, slogger2 -s 2048k + waitfor /dev/slog2, inline secpol type tags, disjoint cores (r0-r1 vs r2-r3), SMMU, and read-only ADAS shmem.',
    targetSection: 'hypervisor',
    targetSubTab: 'mkifs',
    tabLabel: 'Open Hypervisor',
  },
  {
    domain: 'Tracing & Safety Validation (ISO 26262)',
    qnxFeature: 'tracelogger / traceprinter Gantt · ASIL-D Matrix · 5-Step QNX Codelab',
    evidence:
      'Compares 14.8 ms POSIX priority inversion vs. 118 µs P99 QNX 8.0 determinism alongside live ISO 26262 requirement compliance and QEMU walkthrough.',
    targetSection: 'tracing',
    targetSubTab: 'profiler',
    tabLabel: 'Open Trace Profiler',
  },
  {
    domain: 'Repository, README & CycloneDX SBOM',
    qnxFeature: '13 MIT-Licensed Artifacts · QNX Tech Table · Host CLI & SBOM',
    evidence:
      'Inspect and export all 4 C99 services, libq8safe.h, Makefile, meddrive_q8.build, .qvmconf, README.md verification table, and CycloneDX 1.5 SBOM.',
    targetSection: 'repository',
    targetSubTab: 'tech-matrix',
    tabLabel: 'Open Tech Matrix',
  },
];

export function JudgeTourModal({ open, onClose, onNavigate }: JudgeTourModalProps) {
  const [modalTab, setModalTab] = useState<'tour' | 'matrix'>('tour');
  const techRows = useMemo(() => buildQnxTechVerificationTable(), []);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judge-tour-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-[6px] border border-[#32353B] bg-[#131416] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-[#242629] bg-[#17181B] px-5 py-3.5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="judge-tour-title" className="text-base font-bold tracking-tight text-[#F2EFE9]">
                60-Second Judge Tour — QNX SDP 8.0 &amp; Hypervisor Verification
              </h2>
              <p className="mt-0.5 text-xs text-[#9DA3AC]">
                Deterministic QNX SDP 8.0 &amp; Hypervisor Safety Verification &amp; Simulation Workbench paired with compile-ready C99 modules, mkifs .build scripts, .qvmconf configs, and Node.js CLI.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Architecture Tour"
              className="rounded-[4px] p-1.5 text-[#7E838B] transition-colors hover:bg-[#23252A] hover:text-[#F2EFE9] shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Judge Tour Views"
            className="mt-3 inline-flex rounded-[4px] border border-[#2C2E33] bg-[#101113] p-0.5 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === 'tour'}
              onClick={() => setModalTab('tour')}
              className={`rounded-[3px] px-3 py-1 font-semibold whitespace-nowrap ${
                modalTab === 'tour'
                  ? 'bg-[#D8DCE2] text-[#0E0F10]'
                  : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
              }`}
            >
              60-Second Walkthrough
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === 'matrix'}
              onClick={() => setModalTab('matrix')}
              className={`rounded-[3px] px-3 py-1 font-semibold whitespace-nowrap ${
                modalTab === 'matrix'
                  ? 'bg-[#D8DCE2] text-[#0E0F10]'
                  : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
              }`}
            >
              QNX-Specific Tech Verification Table
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          {modalTab === 'tour' ? (
            <div className="divide-y divide-[#232529] rounded-[5px] border border-[#282A2E] bg-[#17181B]">
              {TOUR_DOMAINS.map((item) => (
                <div
                  key={item.domain}
                  className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-xs font-bold text-[#F2EFE9]">{item.domain}</span>
                      <span aria-hidden="true" className="text-[#4F545C]">·</span>
                      <span className="font-mono text-[11px] text-[#C6A972]">{item.qnxFeature}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#9DA3AC]">{item.evidence}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.targetSection, item.targetSubTab);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#34373D] bg-[#1E2024] px-3 py-1.5 text-xs font-semibold text-[#D8DCE2] transition-colors hover:border-[#C6A972] hover:text-[#F2EFE9] whitespace-nowrap shrink-0"
                  >
                    <span>{item.tabLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[5px] border border-[#282A2E] bg-[#17181B]">
              <table
                data-testid="judge-tech-verification-table"
                className="w-full border-collapse text-left text-xs"
              >
                <thead>
                  <tr className="border-b border-[#24262A] bg-[#141518] font-mono text-[11px] text-[#7E838B]">
                    <th className="px-3 py-2.5">QNX 8.0 Capability</th>
                    <th className="px-3 py-2.5">Verified APIs &amp; Directives</th>
                    <th className="px-3 py-2.5">Repository File &amp; Lines</th>
                    <th className="px-3 py-2.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222428]">
                  {techRows.map((row) => (
                    <tr key={row.capability} className="hover:bg-[#1D1F23]">
                      <td className="px-3 py-2.5 font-semibold text-[#F2EFE9] align-top">
                        {row.capability}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[#B8BDC4] align-top">
                        {row.qnxApis}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] align-top whitespace-nowrap">
                        <div className="text-[#D4D8DE]">{row.artifactPath}</div>
                        <div className="mt-0.5 font-bold text-[#C6A972]">{row.lineRange}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(
                              row.verificationTarget.section,
                              row.verificationTarget.subTab,
                              row.verificationTarget.payload
                            );
                            onClose();
                          }}
                          className="rounded-[3px] border border-[#34373D] bg-[#1E2024] px-2.5 py-1 text-[11px] font-semibold text-[#D8DCE2] hover:border-[#C6A972] hover:text-[#F2EFE9]"
                        >
                          Inspect →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#242629] bg-[#17181B] px-5 py-3">
          <span className="font-mono text-[11px] text-[#7E838B]">
            Deterministic browser simulation + compile-ready QNX SDP 8.0 C99, mkifs, .qvmconf &amp; CLI export
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] bg-[#D8DCE2] px-3.5 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] whitespace-nowrap"
          >
            Return to Workbench
          </button>
        </div>
      </div>
    </div>
  );
}
