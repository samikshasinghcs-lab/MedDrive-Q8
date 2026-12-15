import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Download,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useWorkbench } from '../state/WorkbenchContext';
import { downloadTextFile } from '../utils/download';
import { CodelabTab } from './CodelabTab';
import { TabEmblemHeader } from './DomainEmblems';

export function SafetyValidationSection() {
  const {
    activeSubTab,
    setActiveSubTab,
    navigateTo,
    safetyRequirements,
    validationPercent,
    hardenAllC99Files,
    hardenHypervisorAndBoot,
    loadHardenedTrace,
    handleModeSwitch,
    settings,
  } = useWorkbench();

  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const currentView = activeSubTab === 'codelab' ? 'codelab' : 'compliance';

  const verifiedCount = safetyRequirements.filter((r) => r.status === 'verified').length;
  const violationCount = safetyRequirements.filter((r) => r.status === 'violation').length;

  const handleExportValidationReport = () => {
    const report = {
      project: settings.projectName,
      standard: 'ISO 26262-6 / IEC 62304 Mixed-Criticality Safety Case',
      asilTarget: settings.strictAsilD ? 'ASIL-D' : 'ASIL-C',
      targetArch: settings.targetArch,
      deadlineBudgetUs: settings.deadlineBudgetUs,
      validationPercent,
      requirements: safetyRequirements,
    };
    downloadTextFile(
      'meddrive-q8-iso26262-validation-report.json',
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8'
    );
    setExportNotice('Exported ISO 26262 validation report');
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const handleRemediateAll = () => {
    handleModeSwitch('qnx_rt');
    hardenAllC99Files();
    hardenHypervisorAndBoot();
    loadHardenedTrace();
  };

  return (
    <div className="space-y-3">
      <TabEmblemHeader
        emblems={['medical', 'robotics', 'automotive', 'kernel']}
        title="ISO 26262 ASIL-D / IEC 62304 Safety Case & 5-Step QNX Codelab"
        subtitle="Freedom-from-Interference Verification Matrix · Interactive Hands-On QNX SDP 8.0 Walkthrough"
      />

      {/* Sub-Tabs & Contextual Safety Actions */}
      <div className="flex flex-col justify-between gap-2.5 border-b border-[#242629] pb-2.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Safety and Validation Views"
          className="inline-flex rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'compliance'}
            onClick={() => setActiveSubTab('compliance')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'compliance'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>ISO 26262 &amp; ASIL-D Matrix</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'codelab'}
            onClick={() => setActiveSubTab('codelab')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'codelab'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>5-Step QNX Validation Codelab</span>
          </button>
        </div>

        {currentView === 'compliance' && (
          <div className="flex flex-wrap items-center gap-2">
            {exportNotice && (
              <span className="font-mono text-[11px] font-semibold text-[#86C4A1]">
                {exportNotice}
              </span>
            )}
            <button
              type="button"
              onClick={handleRemediateAll}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] whitespace-nowrap"
            >
              <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Verify &amp; Harden All Safety Gates</span>
            </button>
            <button
              type="button"
              onClick={handleExportValidationReport}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C6A972]/50 bg-[#C6A972]/10 px-3 py-1.5 text-xs font-semibold text-[#DEC08A] transition-colors hover:bg-[#C6A972]/20 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Export Validation Report</span>
            </button>
          </div>
        )}
      </div>

      {currentView === 'codelab' ? (
        <CodelabTab />
      ) : (
        <div className="space-y-3">
          {/* 4-Metric Compliance Overview Row */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-2.5">
              <div className="text-[11px] text-[#7E838B]">Target Integrity Level</div>
              <div className="mt-1 font-mono text-lg font-bold text-[#C6A972]">
                {settings.strictAsilD ? 'ASIL-D' : 'ASIL-C'}
              </div>
              <div className="text-[11px] text-[#9DA3AC]">ISO 26262-6 · IEC 62304</div>
            </div>
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-2.5">
              <div className="text-[11px] text-[#7E838B]">Overall Compliance</div>
              <div
                data-testid="safety-validation-pct"
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  validationPercent === 100 ? 'text-[#86C4A1]' : 'text-[#DEC08A]'
                }`}
              >
                {validationPercent}%
              </div>
              <div className="text-[11px] text-[#9DA3AC]">
                {verifiedCount}/{safetyRequirements.length} requirements verified
              </div>
            </div>
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-2.5">
              <div className="text-[11px] text-[#7E838B]">Active Safety Violations</div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  violationCount > 0 ? 'text-[#E58A8A]' : 'text-[#86C4A1]'
                }`}
              >
                {violationCount}
              </div>
              <div className="text-[11px] text-[#9DA3AC]">
                Deadline envelope &lt; {settings.deadlineBudgetUs} µs
              </div>
            </div>
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-2.5">
              <div className="text-[11px] text-[#7E838B]">Freedom from Interference</div>
              <div className="mt-1 font-mono text-lg font-bold text-[#F2EFE9]">
                QNX Type-1 QVM
              </div>
              <div className="text-[11px] text-[#9DA3AC]">Spatial &amp; Temporal Partitioning</div>
            </div>
          </div>

          {/* Live Requirements Traceability Table */}
          <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
            <div className="flex items-center justify-between border-b border-[#24262A] pb-2.5">
              <h1 className="text-sm font-bold text-[#F2EFE9]">
                Safety Requirements Traceability Matrix (Live Verification)
              </h1>
              <span className="font-mono text-[11px] text-[#7E838B]">
                Evaluated deterministically from live workbench state
              </span>
            </div>

            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#24262A] font-mono text-[11px] text-[#7E838B]">
                    <th className="py-2 pr-3">Req ID</th>
                    <th className="py-2 pr-3">ASIL</th>
                    <th className="py-2 pr-3">Safety Requirement &amp; Standard</th>
                    <th className="py-2 pr-3">Live Verification Evidence</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222428]">
                  {safetyRequirements.map((req) => (
                    <tr key={req.id} className="hover:bg-[#1D1F23]">
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#C6A972] whitespace-nowrap">
                        {req.id}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#D4D8DE] whitespace-nowrap">
                        {req.asil}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#F2EFE9]">{req.title}</div>
                        <div className="mt-0.5 text-[11px] text-[#7E838B]">
                          {req.standard} · {req.verificationSource}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-[#B8BDC4]">
                        {req.evidence}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        {req.status === 'verified' ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#86C4A1]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>VERIFIED</span>
                          </span>
                        ) : req.status === 'violation' ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#E58A8A]">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>VIOLATION</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#DEC08A]">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>ACTION REQ</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigateTo(req.section, req.subTab)}
                          className="inline-flex items-center gap-1 rounded-[3px] border border-[#32353B] bg-[#1E2024] px-2.5 py-1 text-[11px] font-semibold text-[#D8DCE2] hover:border-[#C6A972] hover:text-[#F2EFE9]"
                        >
                          <span>Inspect</span>
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
