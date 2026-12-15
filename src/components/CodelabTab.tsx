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
      <section className="rounded-[6px] border border-[#DFDDD5] bg-[#FFFFFF] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C84B11]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Interactive 5-Step QNX SDP 8.0 + Hypervisor Codelab</span>
            </div>
            <h1 className="mt-1.5 text-lg font-bold leading-snug tracking-tight text-[#141413]">
              {CODELAB_TITLE}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4A4A46]">
              Complete all 5 hands-on engineering modules covering QEMU x86_64 &amp; Raspberry Pi 5 cross-compilation, C99 resource managers, static CI auditing, hypervisor core pinning, and tracelogger determinism verification.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#141413] px-3.5 py-2 text-xs font-semibold text-[#F4F3EF] transition-colors hover:bg-[#2B2B29] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export CODELAB.md</span>
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 border-t border-[#E5E3DB] pt-4">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="font-medium text-[#4A4A46]">Codelab Completion Progress</span>
            <span data-testid="codelab-progress" className="font-bold text-[#157347] tabular-nums">
              {completedCount}/{CODELAB_STEPS.length} Steps Completed ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ECEAE2]">
            <div
              className="h-full bg-[#157347] transition-all duration-200"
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
              className="rounded-[6px] border border-[#DFDDD5] bg-[#FFFFFF] p-5"
            >
              {/* Step Header */}
              <div className="flex flex-col justify-between gap-3 border-b border-[#E5E3DB] pb-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6E6D67]">
                    <span className="font-mono font-bold text-[#C84B11]">Step {step.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#4A4A46]">{step.domainTag}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{step.durationMin} min</span>
                  </div>
                  <h2 className="mt-1 text-base font-bold tracking-tight text-[#141413]">{step.title}</h2>
                  <p className="mt-1 text-xs text-[#4A4A46]">{step.subtitle}</p>
                </div>

                <label
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-[4px] border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isDone
                      ? 'border-[#157347]/40 bg-[#EBF7F0] text-[#157347]'
                      : 'border-[#DCDAD1] bg-[#F9F8F5] text-[#141413] hover:border-[#B5B2A8]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleStepComplete(step.id)}
                    className="h-4 w-4 accent-[#157347]"
                  />
                  <span>{isDone ? 'Step Completed' : 'Mark Step Complete'}</span>
                </label>
              </div>

              {/* Objectives + Commands Grid */}
              <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-5">
                  <h3 className="text-xs font-bold text-[#141413]">Engineering Objectives</h3>
                  <ul className="space-y-2 text-xs leading-relaxed text-[#4A4A46]">
                    {step.objectives.map((obj) => (
                      <li key={obj} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C84B11]" aria-hidden="true" />
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Interactive Knowledge Check */}
                  <div className="rounded-[4px] border border-[#E5E3DB] bg-[#F9F8F5] p-3.5">
                    <div className="text-xs font-bold text-[#141413]">
                      Knowledge Check — Step {step.id}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4A4A46]">
                      {step.quiz.question}
                    </p>
                    <div className="mt-2.5 space-y-1.5">
                      {step.quiz.options.map((opt, idx) => {
                        const chosen = selectedAnswer === idx;
                        const rightOption = idx === step.quiz.correctIndex;
                        let style =
                          'border-[#DCDAD1] bg-[#FFFFFF] text-[#141413] hover:border-[#9E9B91]';
                        if (answered && chosen && isCorrect) {
                          style = 'border-[#157347]/50 bg-[#EBF7F0] text-[#157347] font-semibold';
                        } else if (answered && chosen && !isCorrect) {
                          style = 'border-[#B91C1C]/50 bg-[#FEF2F2] text-[#B91C1C] font-semibold';
                        } else if (answered && rightOption) {
                          style = 'border-[#157347]/40 bg-[#EBF7F0]/70 text-[#157347]';
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => selectQuizAnswer(step.id, idx, step.quiz.correctIndex)}
                            className={`flex w-full items-start gap-2 rounded-[4px] border px-3 py-2 text-left text-xs transition-colors ${style}`}
                          >
                            <span className="font-mono text-[11px] font-semibold text-[#6E6D67]">
                              {String.fromCharCode(65 + idx)}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {answered && (
                      <div
                        className={`mt-2.5 flex items-start gap-2 rounded-[4px] border p-2.5 text-xs leading-relaxed ${
                          isCorrect
                            ? 'border-[#157347]/35 bg-[#EBF7F0] text-[#141413]'
                            : 'border-[#B91C1C]/35 bg-[#FEF2F2] text-[#141413]'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#157347]" aria-hidden="true" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                        )}
                        <div>
                          <strong className={isCorrect ? 'text-[#157347]' : 'text-[#B91C1C]'}>
                            {isCorrect ? 'Correct.' : 'Review QNX Behavior:'}
                          </strong>{' '}
                          {step.quiz.explanation}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Copyable QNX SDP 8.0 Command Blocks (Recessed Matte-Carbon Wells) */}
                <div className="space-y-3 lg:col-span-7">
                  <h3 className="text-xs font-bold text-[#141413]">
                    QNX SDP 8.0 &amp; QEMU Shell Commands
                  </h3>
                  {step.commands.map((cmd, idx) => {
                    const key = `step-${step.id}-cmd-${idx}`;
                    const copied = copiedId === key;
                    return (
                      <div
                        key={key}
                        className="overflow-hidden rounded-[4px] border border-[#2A2C2A] bg-[#151615]"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-[#2A2C2A] bg-[#1C1E1C] px-3.5 py-2">
                          <span className="text-xs font-medium text-[#D4D2C8]">{cmd.label}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyCommand(key, cmd.code)}
                            className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#363834] bg-[#242624] px-2.5 py-1 font-mono text-[11px] text-[#E8E6DF] transition-colors hover:border-[#5B8DEF] hover:text-[#FFFFFF] whitespace-nowrap shrink-0"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3 text-[#34A86B]" aria-hidden="true" />
                                <span className="text-[#34A86B]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="hardware-well overflow-x-auto p-3.5 font-mono text-xs leading-6 text-[#E8E6DF]">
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
