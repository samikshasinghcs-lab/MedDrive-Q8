import { ArrowRight, X } from 'lucide-react';
import { WorkbenchTabId } from '../types/workbench';

interface JudgeTourModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: WorkbenchTabId) => void;
}

interface TourDomainItem {
  domain: string;
  qnxFeature: string;
  evidence: string;
  targetTab: WorkbenchTabId;
  tabLabel: string;
}

const TOUR_DOMAINS: TourDomainItem[] = [
  {
    domain: 'Medical & Robotics',
    qnxFeature: 'Priority 63 / 55 Preemptive RTOS · TimerCreate(CLOCK_MONOTONIC) · Pulses',
    evidence:
      'Live ECG infusion governor (< 200 µs deadline) & 1 kHz active-stabilization robotic arm absorbing 4.2G road shocks without deadline misses.',
    targetTab: 'mission',
    tabLabel: 'Open Mission Control',
  },
  {
    domain: 'Automotive & Mobility',
    qnxFeature: 'QNX Hypervisor (.qvmconf) · Physical vCPU Pinning (r0-r1 vs r2-r3) · SMMU',
    evidence:
      'Isolates 98% CPU ADAS Linux guest and 10k msg/s CAN-bus flood so safety-critical medical and robotic vCPUs never experience starvation.',
    targetTab: 'hypervisor',
    tabLabel: 'Open Hypervisor Linter',
  },
  {
    domain: 'Developer Tooling',
    qnxFeature: 'qnx-lens 10-Rule C99 Static Auditor · SARIF 2.1.0 CI/CD · Host CLI',
    evidence:
      'Catches MsgReceive reply deadlocks, _NTO_CHF_FIXED_PRIORITY inversions, and unsafe InterruptAttach ISRs live in browser or via cli/meddrive-q8.mjs.',
    targetTab: 'auditor',
    tabLabel: 'Open C99 Auditor',
  },
  {
    domain: 'Low-Level Drivers',
    qnxFeature: 'resmgr_attach · InterruptAttachEvent · mmap_device_io · procmgr_ability',
    evidence:
      'Authentic C99 6-DOF IMU MMIO driver and resource managers with ThreadCtl(_NTO_TCTL_IO, 0), MAP_DEVICE_FAILED checks, and least-privilege sandboxing.',
    targetTab: 'auditor',
    tabLabel: 'Inspect IMU Driver',
  },
  {
    domain: 'QNX-Specific Tech',
    qnxFeature: 'mkifs .build Validation · procnto-smp-instr · tracelogger & traceprinter',
    evidence:
      'Validates IFS shared-library graphs and parses real traceprinter captures showing 14.8 ms priority inversion vs. 118 µs P99 QNX 8.0 determinism.',
    targetTab: 'profiler',
    tabLabel: 'Open Trace Profiler',
  },
  {
    domain: 'Open-Source Ecosystem',
    qnxFeature: 'MIT-Licensed libq8safe.h · Dual-Target QEMU x86_64 & RPi5 aarch64le Makefile',
    evidence:
      'Header-only C99 monotonic deadline guards, deterministic watchdogs, safe pulse macros, and zero-dependency Node.js CI linter ready for export.',
    targetTab: 'exporter',
    tabLabel: 'Open Repo Exporter',
  },
  {
    domain: 'Best Codelab / Tutorial',
    qnxFeature: 'Interactive 5-Step QEMU + SDP 8.0 Walkthrough with Knowledge Checks',
    evidence:
      'Step-by-step copyable qcc, mkifs, qvm, tracelogger, and traceprinter commands with progress tracking and full CODELAB.md export.',
    targetTab: 'codelab',
    tabLabel: 'Open 5-Step Codelab',
  },
];

export function JudgeTourModal({ open, onClose, onNavigate }: JudgeTourModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judge-tour-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#1F2937] bg-[#090D16] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2937] bg-[#111827] px-6 py-4">
          <div>
            <h2 id="judge-tour-title" className="text-lg font-semibold text-slate-50">
              60-Second Judge Tour — MedDrive-Q8 Architecture Map
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Autonomous mobile trauma-care unit verifying Medical, Robotics, and Automotive mixed-criticality isolation on QNX SDP 8.0 &amp; QNX Hypervisor (QEMU x86_64 &amp; Raspberry Pi 5).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Judge Tour"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-[#1F2937] hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <div className="mb-5 grid grid-cols-1 gap-3 border-b border-[#1F2937] pb-5 sm:grid-cols-3">
            <div className="rounded-md border border-[#1F2937] bg-[#111827] p-3.5">
              <div className="text-xs font-medium text-emerald-400">Step 1 · 20s Demo</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                In Mission Control, switch to Unprotected Mode and inject ADAS AI Spike to watch latency exceed 15,000 µs. Flip to QNX SDP 8.0 + Hypervisor Mode to lock jitter under 180 µs.
              </p>
            </div>
            <div className="rounded-md border border-[#1F2937] bg-[#111827] p-3.5">
              <div className="text-xs font-medium text-cyan-400">Step 2 · 20s Audit</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Open C99 Auditor &amp; Hypervisor Linter to inspect all 10 live QNX rules, apply 1-click hardening to 100/100 CERTIFIED, and export SARIF 2.1.0 JSON.
              </p>
            </div>
            <div className="rounded-md border border-[#1F2937] bg-[#111827] p-3.5">
              <div className="text-xs font-medium text-amber-400">Step 3 · 20s Proof</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Compare 14.8 ms priority inversion vs. 118 µs P99 in Trace Profiler, then download libq8safe.h, Makefile, and cli/meddrive-q8.mjs from Repo Exporter.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#1F2937] rounded-md border border-[#1F2937] bg-[#111827]">
            {TOUR_DOMAINS.map((item) => (
              <div
                key={item.domain}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold text-slate-100">{item.domain}</span>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="font-mono text-xs text-cyan-400">{item.qnxFeature}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.evidence}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(item.targetTab);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
                >
                  <span>{item.tabLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#1F2937] bg-[#111827] px-6 py-3">
          <span className="font-mono text-xs text-slate-400">
            100% deterministic client-side engine · QEMU x86_64 &amp; RPi5 aarch64le targets
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
          >
            Return to Workbench
          </button>
        </div>
      </div>
    </div>
  );
}
