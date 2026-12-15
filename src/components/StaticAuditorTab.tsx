import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { C99_PRESETS } from '../data/c99Sources';
import { auditQnxC99, generateSarifReport } from '../engine/qnxAuditor';
import { C99PresetFile } from '../types/workbench';
import { downloadTextFile } from '../utils/download';

export function StaticAuditorTab() {
  const [selectedId, setSelectedId] = useState<C99PresetFile['id']>('medical');
  const [buffers, setBuffers] = useState<Record<C99PresetFile['id'], string>>(() => ({
    medical: C99_PRESETS[0].buggyCode,
    robotics: C99_PRESETS[1].buggyCode,
    automotive: C99_PRESETS[2].buggyCode,
    driver: C99_PRESETS[3].buggyCode,
  }));
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const gutterRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activePreset = useMemo(
    () => C99_PRESETS.find((p) => p.id === selectedId) ?? C99_PRESETS[0],
    [selectedId]
  );

  const code = buffers[selectedId];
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

  const handleCodeChange = (nextCode: string) => {
    setBuffers((prev) => ({ ...prev, [selectedId]: nextCode }));
  };

  const applyHardeningFix = () => {
    setBuffers((prev) => ({ ...prev, [selectedId]: activePreset.hardenedCode }));
  };

  const restoreBuggyDraft = () => {
    setBuffers((prev) => ({ ...prev, [selectedId]: activePreset.buggyCode }));
  };

  const handleExportSarif = () => {
    const sarifJson = generateSarifReport(auditResult);
    const outName = `${activePreset.fileName.replace(/\.c$/, '')}.sarif.json`;
    downloadTextFile(outName, sarifJson, 'application/sarif+json;charset=utf-8');
    setExportNotice(`Exported ${outName}`);
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const handleEditorScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const scoreColor =
    auditResult.score === 100
      ? 'text-emerald-400'
      : auditResult.score >= 60
        ? 'text-amber-400'
        : 'text-rose-400';

  return (
    <div className="space-y-4">
      {/* Header & File Selector Toolbar */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-50">
              QNX 8.0 C99 Static Auditor (qnx-lens Engine)
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              10-rule deterministic Neutrino IPC, ISR, privilege, and real-time memory analyzer · Edits re-audit live
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={applyHardeningFix}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap"
            >
              <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Apply 1-Click QNX 8.0 Hardening Fix</span>
            </button>

            <button
              type="button"
              onClick={restoreBuggyDraft}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-slate-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Load Buggy Draft</span>
            </button>

            <button
              type="button"
              onClick={handleExportSarif}
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Export SARIF 2.1.0 JSON</span>
            </button>
          </div>
        </div>

        {/* 4 Pre-Loaded QNX 8.0 C99 Source Selector Controls */}
        <div
          role="group"
          aria-label="Pre-loaded QNX C99 Source Files"
          className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#1F2937] pt-3.5"
        >
          {C99_PRESETS.map((preset) => {
            const active = preset.id === selectedId;
            const fileAudit = auditQnxC99(buffers[preset.id], preset.fileName);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedId(preset.id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 font-mono text-xs transition-colors whitespace-nowrap ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-[#1F2937] bg-[#090D16] text-slate-300 hover:border-slate-600'
                }`}
              >
                <span>{preset.fileName}</span>
                <span
                  className={`tabular-nums ${
                    fileAudit.certified ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {fileAudit.score}/100
                </span>
              </button>
            );
          })}

          {exportNotice && (
            <span className="ml-auto font-mono text-xs text-emerald-400">
              {exportNotice}
            </span>
          )}
        </div>
      </section>

      {/* Split-Pane Workbench */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Pane: Editable C99 Code Editor with Line Numbers */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-[#1F2937] bg-[#111827] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-x-2 text-xs">
              <span className="font-mono font-semibold text-slate-100">{activePreset.fileName}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">{activePreset.domain}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="font-mono text-cyan-400">{activePreset.priority}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              C99 · {lineCount} lines
            </span>
          </div>

          <div className="relative flex h-[540px] bg-[#090D16] font-mono text-xs leading-6">
            {/* Synchronized Line Numbers */}
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-12 shrink-0 select-none overflow-hidden border-r border-[#1F2937] bg-[#0B101C] py-3 text-right tabular-nums"
            >
              {Array.from({ length: lineCount }, (_, idx) => {
                const ln = idx + 1;
                const sev = flaggedLines.get(ln);
                return (
                  <div
                    key={ln}
                    className={`pr-2.5 ${
                      sev === 'critical'
                        ? 'bg-rose-500/20 text-rose-400 font-semibold'
                        : sev === 'high'
                          ? 'bg-amber-500/15 text-amber-400 font-semibold'
                          : sev === 'medium'
                            ? 'bg-cyan-500/15 text-cyan-400'
                            : 'text-slate-600'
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
              onChange={(e) => handleCodeChange(e.target.value)}
              onScroll={handleEditorScroll}
              spellCheck={false}
              className="h-full w-full resize-none overflow-auto bg-transparent p-3 font-mono text-xs leading-6 text-slate-200 focus:outline-none whitespace-pre"
            />
          </div>
        </section>

        {/* Right Pane: Live Audit Score & Diagnostics */}
        <section className="flex flex-col rounded-lg border border-[#1F2937] bg-[#111827] lg:col-span-5">
          {/* Audit Score Header */}
          <div className="border-b border-[#1F2937] p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-400">Live Safety Audit Score</div>
                <div
                  data-testid="audit-score-display"
                  className={`mt-1 font-mono text-3xl font-bold tabular-nums ${scoreColor}`}
                >
                  {auditResult.score}
                  <span className="text-base font-normal text-slate-400">/100</span>
                </div>
              </div>

              <div className="text-right">
                {auditResult.certified ? (
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-400">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>100/100 CERTIFIED</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-rose-400">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    <span>{auditResult.findings.length} VIOLATIONS</span>
                  </div>
                )}
                <div className="mt-1.5 flex items-center justify-end gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                  <span className="text-rose-400">Critical: {auditResult.counts.critical}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-400">High: {auditResult.counts.high}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-400">Medium: {auditResult.counts.medium}</span>
                </div>
              </div>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#090D16]">
              <div
                className={`h-full transition-all duration-200 ${
                  auditResult.score === 100
                    ? 'bg-emerald-500'
                    : auditResult.score >= 60
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${auditResult.score}%` }}
              />
            </div>
          </div>

          {/* Diagnostics List */}
          <div className="h-[445px] overflow-y-auto p-4">
            {auditResult.certified ? (
              <div className="flex h-full flex-col items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-950/20 p-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-emerald-400" aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold text-emerald-300">
                  100/100 CERTIFIED — QNX SDP 8.0 Ready
                </h2>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-300">
                  All 10 deterministic qnx-lens safety rules passed for{' '}
                  <span className="font-mono text-slate-100">{activePreset.fileName}</span>. Zero IPC deadlocks, zero priority inversions, zero unsafe ISRs, and verified least-privilege sandboxing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {auditResult.findings.map((finding) => {
                  const sevText =
                    finding.severity === 'critical'
                      ? 'text-rose-400'
                      : finding.severity === 'high'
                        ? 'text-amber-400'
                        : 'text-cyan-400';
                  return (
                    <article
                      key={`${finding.ruleId}-${finding.line}`}
                      className="rounded-md border border-[#1F2937] bg-[#090D16] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${sevText}`} aria-hidden="true" />
                          <span className={`font-semibold ${sevText}`}>{finding.ruleId}</span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-400 uppercase">{finding.severity}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          Line {finding.line}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-xs font-semibold text-slate-100">
                        {finding.title}
                      </h3>

                      {finding.snippet && (
                        <pre className="mt-2 overflow-x-auto rounded border border-[#1F2937] bg-[#111827] px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                          {finding.snippet}
                        </pre>
                      )}

                      <p className="mt-2 text-xs leading-relaxed text-slate-400">
                        <strong className="font-medium text-slate-300">QNX Rationale:</strong>{' '}
                        {finding.rationale}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-emerald-300/90">
                        <strong className="font-medium text-emerald-300">Recommended Fix:</strong>{' '}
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
    </div>
  );
}
