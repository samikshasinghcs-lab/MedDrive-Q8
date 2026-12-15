import { useEffect, useState } from 'react';
import { BookOpen, Check, CheckCircle2, Copy, Download, XCircle } from 'lucide-react';
import { CODELAB_STEPS, CODELAB_TITLE, generateCodelabMarkdown } from '../data/codelabData';
import { copyToClipboard, downloadTextFile } from '../utils/download';

const STORAGE_KEY = 'meddrive_q8_codelab_v1';

interface StoredCodelabState {
  completed: Record<number, boolean>;
  answers: Record<number, number>;
}

function loadStoredState(): StoredCodelabState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { completed: {}, answers: {} };
    const parsed = JSON.parse(raw) as StoredCodelabState;
    return {
      completed: parsed.completed ?? {},
      answers: parsed.answers ?? {},
    };
  } catch {
    return { completed: {}, answers: {} };
  }
}

export function CodelabTab() {
  const [completed, setCompleted] = useState<Record<number, boolean>>(() => loadStoredState().completed);
  const [answers, setAnswers] = useState<Record<number, number>>(() => loadStoredState().answers);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed, answers }));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [completed, answers]);

  const completedCount = CODELAB_STEPS.filter((s) => Boolean(completed[s.id])).length;
  const progressPct = Math.round((completedCount / CODELAB_STEPS.length) * 100);

  const toggleStepComplete = (stepId: number) => {
    setCompleted((prev) => ({ ...prev, [stepId]: !prev[stepId] }));
  };

  const selectQuizAnswer = (stepId: number, optionIndex: number, correctIndex: number) => {
    setAnswers((prev) => ({ ...prev, [stepId]: optionIndex }));
    if (optionIndex === correctIndex) {
      setCompleted((prev) => ({ ...prev, [stepId]: true }));
    }
  };

  const handleCopyCommand = async (key: string, code: string) => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 2000);
    }
  };

  const handleDownloadMarkdown = () => {
    downloadTextFile('CODELAB.md', generateCodelabMarkdown(), 'text/markdown;charset=utf-8');
  };

  return (
    <div className="space-y-5">
      {/* Codelab Header & Progress Bar */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Interactive 5-Step QNX SDP 8.0 + Hypervisor Codelab</span>
            </div>
            <h1 className="mt-1.5 text-lg font-semibold leading-snug tracking-tight text-slate-50">
              {CODELAB_TITLE}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Complete all 5 hands-on engineering modules covering QEMU x86_64 &amp; Raspberry Pi 5 cross-compilation, C99 resource managers, static CI auditing, hypervisor core pinning, and tracelogger determinism verification.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export CODELAB.md</span>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 border-t border-[#1F2937] pt-4">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-slate-300">Codelab Completion Progress</span>
            <span data-testid="codelab-progress" className="font-semibold text-emerald-400 tabular-nums">
              {completedCount}/{CODELAB_STEPS.length} Steps Completed ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#090D16]">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* 5 Step Cards */}
      <div className="space-y-4">
        {CODELAB_STEPS.map((step) => {
          const isDone = Boolean(completed[step.id]);
          const selectedAnswer = answers[step.id];
          const answered = typeof selectedAnswer === 'number';
          const isCorrect = answered && selectedAnswer === step.quiz.correctIndex;

          return (
            <article
              key={step.id}
              className="rounded-lg border border-[#1F2937] bg-[#111827] p-5"
            >
              {/* Step Header */}
              <div className="flex flex-col justify-between gap-3 border-b border-[#1F2937] pb-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                    <span className="font-mono font-semibold text-cyan-400">Step {step.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{step.domainTag}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{step.durationMin} min</span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-50">{step.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">{step.subtitle}</p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#1F2937] bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 hover:border-slate-500">
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleStepComplete(step.id)}
                    className="h-4 w-4 accent-emerald-500"
                  />
                  <span>{isDone ? 'Step Completed' : 'Mark Step Complete'}</span>
                </label>
              </div>

              {/* Objectives + Commands Grid */}
              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-5">
                  <h3 className="text-xs font-semibold text-slate-300">Engineering Objectives</h3>
                  <ul className="space-y-2 text-xs leading-relaxed text-slate-300">
                    {step.objectives.map((obj) => (
                      <li key={obj} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" aria-hidden="true" />
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Interactive Knowledge Check */}
                  <div className="rounded-md border border-[#1F2937] bg-[#090D16] p-3.5">
                    <div className="text-xs font-semibold text-slate-100">
                      Knowledge Check — Step {step.id}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {step.quiz.question}
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                      {step.quiz.options.map((opt, idx) => {
                        const chosen = selectedAnswer === idx;
                        const rightOption = idx === step.quiz.correctIndex;
                        let style =
                          'border-[#1F2937] bg-[#111827] text-slate-300 hover:border-slate-500';
                        if (answered && chosen && isCorrect) {
                          style = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                        } else if (answered && chosen && !isCorrect) {
                          style = 'border-rose-500/60 bg-rose-500/15 text-rose-200';
                        } else if (answered && rightOption) {
                          style = 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300';
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => selectQuizAnswer(step.id, idx, step.quiz.correctIndex)}
                            className={`flex w-full items-start gap-2 rounded border px-3 py-2 text-left text-xs transition-colors ${style}`}
                          >
                            <span className="font-mono text-[11px] text-slate-400">
                              {String.fromCharCode(65 + idx)}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`mt-2.5 flex items-start gap-2 rounded border p-2.5 text-xs leading-relaxed ${
                          isCorrect
                            ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200'
                            : 'border-rose-500/40 bg-rose-950/25 text-rose-200'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                        )}
                        <div>
                          <strong>{isCorrect ? 'Correct.' : 'Review QNX Behavior:'}</strong>{' '}
                          {step.quiz.explanation}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Copyable QNX SDP 8.0 Command Blocks */}
                <div className="space-y-3 lg:col-span-7">
                  <h3 className="text-xs font-semibold text-slate-300">
                    QNX SDP 8.0 &amp; QEMU Shell Commands
                  </h3>
                  {step.commands.map((cmd, idx) => {
                    const key = `step-${step.id}-cmd-${idx}`;
                    const copied = copiedId === key;
                    return (
                      <div
                        key={key}
                        className="overflow-hidden rounded-md border border-[#1F2937] bg-[#090D16]"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-[#1F2937] bg-[#0D1320] px-3.5 py-2">
                          <span className="text-xs font-medium text-slate-300">{cmd.label}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyCommand(key, cmd.code)}
                            className="inline-flex items-center gap-1.5 rounded border border-[#1F2937] bg-[#111827] px-2.5 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                                <span className="text-emerald-400">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-6 text-cyan-200">
                          <code>{cmd.code}</code>
                        </pre>
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
