import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { C99_PRESETS } from '../data/c99Sources';
import { auditQnxC99, generateSarifReport } from '../engine/qnxAuditor';
import { useWorkbench } from '../state/WorkbenchContext';
import { downloadTextFile } from '../utils/download';
import { TabEmblemHeader } from './DomainEmblems';

export function StaticAuditorTab() {
  const {
    activeSubTab,
    setActiveSubTab,
    selectedC99Id,
    setSelectedC99Id,
    c99Buffers,
    updateC99Buffer,
    hardenC99File,
    hardenAllC99Files,
    restoreBuggyC99File,
    allAuditResults,
    complianceMatrix,
  } = useWorkbench();

  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'fail'>('all');

  const gutterRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activePreset = useMemo(
    () => C99_PRESETS.find((p) => p.id === selectedC99Id) ?? C99_PRESETS[0],
    [selectedC99Id]
  );

  const code = c99Buffers[selectedC99Id];
  const auditResult = useMemo(
    () => auditQnxC99(code, activePreset.fileName),
    [code, activePreset.fileName]
  );

  const lineCount = useMemo(() => Math.max(1, code.split(/\r?\n/).length), [code]);
  const flaggedLines = useMemo(() => {
    const map = new Map<number, 'critical' | 'high' | 'medium'>();
    for (const f of auditResult.findings) {
      const existing = map.get(f.line);
      if (!existing || f.severity === 'critical') {
        map.set(f.line, f.severity);
      }
    }
    return map;
  }, [auditResult.findings]);

  const handleExportSarif = () => {
    const sarifJson = generateSarifReport(auditResult);
    const outName = `${activePreset.fileName.replace(/\.c$/, '')}.sarif.json`;
    downloadTextFile(outName, sarifJson, 'application/sarif+json;charset=utf-8');
    setExportNotice(`Exported ${outName}`);
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const handleExportFullReport = () => {
    const payload = {
      engine: 'MedDrive-Q8 qnx-lens + MISRA-C:2012 / CWE Auditor',
      modules: allAuditResults,
      complianceMatrix,
    };
    downloadTextFile(
      'meddrive-q8-static-analysis-report.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    setExportNotice('Exported meddrive-q8-static-analysis-report.json');
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const handleEditorScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const scoreColor =
    auditResult.score === 100
      ? 'text-[#86C4A1]'
      : auditResult.score >= 60
        ? 'text-[#DEC08A]'
        : 'text-[#E58A8A]';

  const currentView =
    activeSubTab === 'compliance' || activeSubTab === 'reports' ? activeSubTab : 'auditor';

  const filteredMatrix =
    severityFilter === 'fail'
      ? complianceMatrix.filter((m) => m.status === 'fail')
      : complianceMatrix;

  return (
    <div className="space-y-3">
      <TabEmblemHeader
        emblems={['medical', 'robotics', 'automotive', 'kernel']}
        title="QNX SDP 8.0 Static Analysis, MISRA-C:2012 & CWE Security Auditor"
        subtitle={`Active Module: ${activePreset.fileName} · 10 QNX Real-Time & Sandbox Rules · SARIF 2.1.0 Export`}
      />

      {/* Sub-Navigation & Contextual Quick Actions */}
      <div className="flex flex-col justify-between gap-2.5 border-b border-[#242629] pb-2.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Static Analysis Views"
          className="inline-flex items-center gap-1 rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 self-start"
        >
          {[
            { id: 'auditor', label: 'QNX C99 Auditor' },
            { id: 'compliance', label: 'MISRA-C & CWE Checks' },
            { id: 'reports', label: 'Analysis Reports' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={currentView === tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                currentView === tab.id
                  ? 'bg-[#D8DCE2] text-[#0E0F10]'
                  : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {exportNotice && (
            <span className="font-mono text-[11px] font-semibold text-[#86C4A1]">
              {exportNotice}
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              currentView === 'auditor' ? hardenC99File(selectedC99Id) : hardenAllC99Files()
            }
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {currentView === 'auditor'
                ? 'Apply 1-Click QNX 8.0 Hardening Fix'
                : 'Harden All 4 C99 Modules'}
            </span>
          </button>

          {currentView === 'auditor' && (
            <button
              type="button"
              onClick={() => restoreBuggyC99File(selectedC99Id)}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-2.5 py-1.5 text-xs font-medium text-[#D4D8DE] transition-colors hover:border-[#4F545C] hover:text-[#F2EFE9] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Load Buggy Draft</span>
            </button>
          )}

          <button
            type="button"
            onClick={currentView === 'reports' ? handleExportFullReport : handleExportSarif}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C6A972]/50 bg-[#C6A972]/10 px-3 py-1.5 text-xs font-semibold text-[#DEC08A] transition-colors hover:bg-[#C6A972]/20 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {currentView === 'reports' ? 'Export Full JSON Report' : 'Export SARIF 2.1.0 JSON'}
            </span>
          </button>
        </div>
      </div>

      {currentView === 'auditor' && (
        <>
          {/* Compact 4-File Selector Bar */}
          <div
            role="group"
            aria-label="Pre-loaded QNX C99 Source Files"
            className="flex flex-wrap items-center gap-2"
          >
            {C99_PRESETS.map((preset) => {
              const active = preset.id === selectedC99Id;
              const fileAudit = auditQnxC99(c99Buffers[preset.id], preset.fileName);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedC99Id(preset.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 rounded-[4px] border px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#C6A972] bg-[#1E2024] text-[#F2EFE9] font-semibold'
                      : 'border-[#282A2E] bg-[#17181B] text-[#9DA3AC] hover:border-[#3F434A] hover:text-[#F2EFE9]'
                  }`}
                >
                  <span>{preset.fileName}</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      fileAudit.certified ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
                    }`}
                  >
                    {fileAudit.score}/100
                  </span>
                </button>
              );
            })}
          </div>

          {/* Split-Pane Editor & Diagnostics (Fits 1440x900 with Internal Scroll) */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <section className="flex flex-col overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-7">
              <div className="flex items-center justify-between gap-3 border-b border-[#24262A] bg-[#141518] px-3.5 py-2">
                <div className="flex min-w-0 items-center gap-1.5 text-xs">
                  <span className="font-mono font-semibold text-[#F2EFE9] shrink-0">
                    {activePreset.fileName}
                  </span>
                  <span aria-hidden="true" className="text-[#4F545C] shrink-0">·</span>
                  <span className="truncate text-[#9DA3AC]">{activePreset.domain}</span>
                  <span aria-hidden="true" className="hidden text-[#4F545C] xl:inline shrink-0">·</span>
                  <span className="hidden truncate font-mono font-semibold text-[#C6A972] xl:inline">
                    {activePreset.priority}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#7E838B] tabular-nums whitespace-nowrap shrink-0">
                  C99 · {lineCount} lines
                </span>
              </div>

              <div className="relative flex h-[540px] bg-[#101113] font-mono text-xs leading-6">
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="w-11 shrink-0 select-none overflow-hidden border-r border-[#24262A] bg-[#141518] py-2.5 text-right tabular-nums"
                >
                  {Array.from({ length: lineCount }, (_, idx) => {
                    const ln = idx + 1;
                    const sev = flaggedLines.get(ln);
                    return (
                      <div
                        key={ln}
                        className={`pr-2.5 ${
                          sev === 'critical'
                            ? 'bg-[#C45C5C]/25 text-[#E58A8A] font-semibold'
                            : sev === 'high'
                              ? 'bg-[#C89B54]/20 text-[#DEC08A] font-semibold'
                              : sev === 'medium'
                                ? 'bg-[#D4D8DE]/15 text-[#D4D8DE]'
                                : 'text-[#5A5E66]'
                        }`}
                      >
                        {ln}
                      </div>
                    );
                  })}
                </div>

                <label htmlFor="qnx-c99-editor" className="sr-only">
                  QNX 8.0 C99 Source Editor for {activePreset.fileName}
                </label>
                <textarea
                  id="qnx-c99-editor"
                  ref={textareaRef}
                  value={code}
                  onChange={(e) => updateC99Buffer(selectedC99Id, e.target.value)}
                  onScroll={handleEditorScroll}
                  spellCheck={false}
                  className="h-full w-full resize-none overflow-auto bg-transparent p-2.5 font-mono text-xs leading-6 text-[#ECEAE4] focus:outline-none whitespace-pre"
                />
              </div>
            </section>

            <section className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-5">
              <div className="border-b border-[#24262A] p-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-medium text-[#7E838B]">
                      Live Safety Audit Score
                    </div>
                    <div
                      data-testid="audit-score-display"
                      className={`mt-0.5 font-mono text-2xl font-bold tabular-nums ${scoreColor}`}
                    >
                      {auditResult.score}
                      <span className="text-sm font-normal text-[#7E838B]">/100</span>
                    </div>
                  </div>

                  <div className="text-right">
                    {auditResult.certified ? (
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#86C4A1]">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        <span>100/100 CERTIFIED</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#E58A8A]">
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                        <span>{auditResult.findings.length} VIOLATIONS</span>
                      </div>
                    )}
                    <div className="mt-1 flex items-center justify-end gap-2 font-mono text-[11px] text-[#7E838B] tabular-nums">
                      <span className="text-[#E58A8A]">Crit: {auditResult.counts.critical}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#DEC08A]">High: {auditResult.counts.high}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D4D8DE]">Med: {auditResult.counts.medium}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#24262A]">
                  <div
                    className={`h-full transition-all duration-200 ${
                      auditResult.score === 100
                        ? 'bg-[#6FAF8B]'
                        : auditResult.score >= 60
                          ? 'bg-[#C6A972]'
                          : 'bg-[#C45C5C]'
                    }`}
                    style={{ width: `${auditResult.score}%` }}
                  />
                </div>
              </div>

              <div className="h-[464px] overflow-y-auto p-3.5">
                {auditResult.certified ? (
                  <div className="flex h-full flex-col items-center justify-center rounded-[4px] border border-[#5E9E7A]/35 bg-[#5E9E7A]/10 p-6 text-center">
                    <CheckCircle2 className="h-9 w-9 text-[#86C4A1]" aria-hidden="true" />
                    <h2 className="mt-2.5 text-sm font-bold text-[#F2EFE9]">
                      100/100 CERTIFIED — QNX SDP 8.0 Ready
                    </h2>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#B8BDC4]">
                      All 10 deterministic qnx-lens, MISRA-C:2012, and CWE rules passed for{' '}
                      <span className="font-mono font-semibold text-[#F2EFE9]">
                        {activePreset.fileName}
                      </span>
                      .
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {auditResult.findings.map((finding) => {
                      const sevText =
                        finding.severity === 'critical'
                          ? 'text-[#E58A8A]'
                          : finding.severity === 'high'
                            ? 'text-[#DEC08A]'
                            : 'text-[#D4D8DE]';
                      return (
                        <article
                          key={`${finding.ruleId}-${finding.line}`}
                          className="rounded-[4px] border border-[#26282D] bg-[#111214] p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-mono text-xs">
                              <AlertTriangle
                                className={`h-3.5 w-3.5 shrink-0 ${sevText}`}
                                aria-hidden="true"
                              />
                              <span className={`font-bold ${sevText}`}>{finding.ruleId}</span>
                              <span aria-hidden="true" className="text-[#4F545C]">·</span>
                              <span className="text-[11px] font-semibold text-[#9DA3AC] uppercase">
                                {finding.severity}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#7E838B] tabular-nums">
                              Line {finding.line}
                            </span>
                          </div>

                          <h3 className="mt-1 text-xs font-bold text-[#F2EFE9]">{finding.title}</h3>

                          {finding.snippet && (
                            <pre className="mt-1.5 overflow-x-auto rounded-[3px] border border-[#24262A] bg-[#0B0C0D] px-2.5 py-1 font-mono text-[11px] text-[#D8DCE2]">
                              {finding.snippet}
                            </pre>
                          )}

                          <p className="mt-1.5 text-[11px] leading-relaxed text-[#9DA3AC]">
                            <strong className="text-[#D4D8DE]">Rationale:</strong>{' '}
                            {finding.rationale}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#86C4A1]">
                            <strong className="text-[#86C4A1]">Fix:</strong>{' '}
                            {finding.recommendation}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {currentView === 'compliance' && (
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#24262A] pb-3">
            <div>
              <h1 className="text-sm font-bold text-[#F2EFE9]">
                MISRA-C:2012 &amp; CWE Compliance Rule Matrix
              </h1>
              <p className="mt-0.5 text-xs text-[#7E838B]">
                Live rule traceability across all 4 QNX C99 modules · Pass:{' '}
                {complianceMatrix.filter((m) => m.status === 'pass').length}/
                {complianceMatrix.length}
              </p>
            </div>
            <div
              role="group"
              aria-label="Filter compliance rules"
              className="inline-flex rounded-[4px] border border-[#2B2D32] bg-[#101113] p-0.5 text-xs"
            >
              <button
                type="button"
                aria-pressed={severityFilter === 'all'}
                onClick={() => setSeverityFilter('all')}
                className={`rounded-[3px] px-2.5 py-1 font-semibold ${
                  severityFilter === 'all'
                    ? 'bg-[#D8DCE2] text-[#0E0F10]'
                    : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
                }`}
              >
                All Rules ({complianceMatrix.length})
              </button>
              <button
                type="button"
                aria-pressed={severityFilter === 'fail'}
                onClick={() => setSeverityFilter('fail')}
                className={`rounded-[3px] px-2.5 py-1 font-semibold ${
                  severityFilter === 'fail'
                    ? 'bg-[#C45C5C] text-[#0E0F10]'
                    : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
                }`}
              >
                Failing ({complianceMatrix.filter((m) => m.status === 'fail').length})
              </button>
            </div>
          </div>

          <div className="mt-3 max-h-[540px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#24262A] font-mono text-[11px] text-[#7E838B]">
                  <th className="py-2 pr-3">QNX Rule</th>
                  <th className="py-2 pr-3">MISRA-C:2012</th>
                  <th className="py-2 pr-3">CWE</th>
                  <th className="py-2 pr-3">Rule Verification Requirement</th>
                  <th className="py-2 pr-3">Affected Modules</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222428]">
                {filteredMatrix.map((row) => (
                  <tr key={row.qnxRuleId} className="hover:bg-[#1D1F23]">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#C6A972] whitespace-nowrap">
                      {row.qnxRuleId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#D4D8DE] whitespace-nowrap">
                      {row.misraId}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#B8BDC4] whitespace-nowrap">
                      {row.cweId}
                    </td>
                    <td className="py-2.5 pr-3 text-[#F2EFE9]">{row.title}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#7E838B]">
                      {row.affectedFiles.length === 0 ? 'None' : row.affectedFiles.join(', ')}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold whitespace-nowrap">
                      {row.status === 'pass' ? (
                        <span className="text-[#86C4A1]">PASS</span>
                      ) : (
                        <span className="text-[#E58A8A]">FAIL ({row.occurrences})</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {currentView === 'reports' && (
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
          <div className="flex items-center justify-between border-b border-[#24262A] pb-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-[#C6A972]" aria-hidden="true" />
              <h1 className="text-sm font-bold text-[#F2EFE9]">
                Module-Level Static Analysis Summary
              </h1>
            </div>
            <span className="font-mono text-xs text-[#9DA3AC] tabular-nums">
              {allAuditResults.filter((a) => a.certified).length}/{allAuditResults.length} Modules
              Certified
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {allAuditResults.map((res, idx) => {
              const preset = C99_PRESETS[idx];
              return (
                <article
                  key={res.fileName}
                  className="rounded-[4px] border border-[#26282D] bg-[#111214] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#F2EFE9]">
                      {res.fileName}
                    </span>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        res.certified ? 'text-[#86C4A1]' : 'text-[#E58A8A]'
                      }`}
                    >
                      {res.score}/100
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#7E838B]">
                    {preset.domain} · {preset.priority}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#222428] pt-2.5 font-mono text-[11px]">
                    <span className="text-[#9DA3AC] tabular-nums">
                      Crit {res.counts.critical} · High {res.counts.high} · Med {res.counts.medium}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedC99Id(preset.id);
                        setActiveSubTab('auditor');
                      }}
                      className="font-sans text-xs font-semibold text-[#C6A972] hover:underline"
                    >
                      Open in Editor →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
