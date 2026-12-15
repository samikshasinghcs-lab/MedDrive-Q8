import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, XCircle } from 'lucide-react';
import { CODELAB_STEPS, generateCodelabMarkdown } from '../data/codelabData';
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
  const [selectedStepId, setSelectedStepId] = useState<number>(CODELAB_STEPS[0].id);
  const [completed, setCompleted] = useState<Record<number, boolean>>(() => loadStoredState().completed);
  const [answers, setAnswers] = useState<Record<number, number>>(() => loadStoredState().answers);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed, answers }));
    } catch {
      // Ignore storage errors
    }
  }, [completed, answers]);

  const completedCount = CODELAB_STEPS.filter((s) => Boolean(completed[s.id])).length;
  const progressPct = Math.round((completedCount / CODELAB_STEPS.length) * 100);
  const step = CODELAB_STEPS.find((s) => s.id === selectedStepId) ?? CODELAB_STEPS[0];

  const isDone = Boolean(completed[step.id]);
  const selectedAnswer = answers[step.id];
  const answered = typeof selectedAnswer === 'number';
  const isCorrect = answered && selectedAnswer === step.quiz.correctIndex;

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
    <div className="space-y-3">
      {/* Compact Progress Strip */}
      <section className="flex flex-col justify-between gap-3 rounded-[5px] border border-[#282A2E] bg-[#17181B] px-4 py-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#F2EFE9]">
              MedDrive-Q8 5-Step QNX SDP 8.0 + Hypervisor Codelab (~25 min)
            </span>
            <span
              data-testid="codelab-progress"
              className="font-mono font-semibold text-[#86C4A1] tabular-nums"
            >
              {completedCount}/{CODELAB_STEPS.length} Completed ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#24262A]">
            <div
              className="h-full bg-[#6FAF8B] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadMarkdown}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-3 py-1.5 text-xs font-semibold text-[#D8DCE2] transition-colors hover:border-[#C6A972] hover:text-[#F2EFE9] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Export CODELAB.md</span>
        </button>
      </section>

      {/* Master-Detail Split: Zero Excessive Vertical Scrolling */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Step Selector List */}
        <aside className="space-y-1.5 lg:col-span-4">
          {CODELAB_STEPS.map((item) => {
            const active = item.id === step.id;
            const done = Boolean(completed[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedStepId(item.id)}
                className={`flex w-full items-start justify-between gap-2 rounded-[5px] border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#C6A972] bg-[#1E2024]'
                    : 'border-[#282A2E] bg-[#17181B] hover:border-[#3A3D44]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="font-bold text-[#C6A972]">Step {item.id}</span>
                    <span className="text-[#4F545C]">·</span>
                    <span className="text-[#7E838B]">{item.durationMin} min</span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#F2EFE9]">{item.title}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#7E838B]">{item.domainTag}</div>
                </div>
                <span
                  className={`font-mono text-[10px] font-bold shrink-0 ${
                    done ? 'text-[#86C4A1]' : 'text-[#6B7078]'
                  }`}
                >
                  {done ? 'DONE' : 'OPEN'}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Active Step Workbench */}
        <article className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4 lg:col-span-8">
          <div className="flex flex-col justify-between gap-2.5 border-b border-[#24262A] pb-3 sm:flex-row sm:items-start">
            <div>
              <div className="font-mono text-[11px] text-[#C6A972]">
                Step {step.id} · {step.domainTag}
              </div>
              <h2 className="mt-0.5 text-sm font-bold text-[#F2EFE9]">{step.title}</h2>
              <p className="mt-0.5 text-xs text-[#9DA3AC]">{step.subtitle}</p>
            </div>

            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-[4px] border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isDone
                  ? 'border-[#5E9E7A]/50 bg-[#5E9E7A]/12 text-[#86C4A1]'
                  : 'border-[#32353B] bg-[#111214] text-[#D8DCE2]'
              }`}
            >
              <input
                type="checkbox"
                checked={isDone}
                onChange={() => toggleStepComplete(step.id)}
                className="h-3.5 w-3.5 accent-[#6FAF8B]"
              />
              <span>{isDone ? 'Step Completed' : 'Mark Complete'}</span>
            </label>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Left: Objectives & Knowledge Check */}
            <div className="space-y-3 xl:col-span-5">
              <div>
                <h3 className="text-xs font-bold text-[#D8DCE2]">Engineering Objectives</h3>
                <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#9DA3AC]">
                  {step.objectives.map((obj) => (
                    <li key={obj} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#C6A972]" aria-hidden="true" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[4px] border border-[#24262A] bg-[#111214] p-3">
                <div className="text-xs font-bold text-[#F2EFE9]">
                  Knowledge Check — Step {step.id}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#B8BDC4]">{step.quiz.question}</p>
                <div className="mt-2 space-y-1.5">
                  {step.quiz.options.map((opt, idx) => {
                    const chosen = selectedAnswer === idx;
                    const rightOption = idx === step.quiz.correctIndex;
                    let style =
                      'border-[#2B2D32] bg-[#17181B] text-[#D4D8DE] hover:border-[#45484F]';
                    if (answered && chosen && isCorrect) {
                      style = 'border-[#5E9E7A]/60 bg-[#5E9E7A]/15 text-[#86C4A1] font-semibold';
                    } else if (answered && chosen && !isCorrect) {
                      style = 'border-[#C45C5C]/60 bg-[#C45C5C]/15 text-[#E58A8A] font-semibold';
                    } else if (answered && rightOption) {
                      style = 'border-[#5E9E7A]/40 bg-[#5E9E7A]/10 text-[#86C4A1]';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => selectQuizAnswer(step.id, idx, step.quiz.correctIndex)}
                        className={`flex w-full items-start gap-2 rounded-[4px] border px-2.5 py-1.5 text-left text-xs transition-colors ${style}`}
                      >
                        <span className="font-mono text-[11px] text-[#7E838B]">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <div
                    className={`mt-2 flex items-start gap-2 rounded-[4px] border p-2 text-[11px] leading-relaxed ${
                      isCorrect
                        ? 'border-[#5E9E7A]/40 bg-[#5E9E7A]/10 text-[#F2EFE9]'
                        : 'border-[#C45C5C]/40 bg-[#C45C5C]/10 text-[#F2EFE9]'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#86C4A1]" aria-hidden="true" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E58A8A]" aria-hidden="true" />
                    )}
                    <div>
                      <strong className={isCorrect ? 'text-[#86C4A1]' : 'text-[#E58A8A]'}>
                        {isCorrect ? 'Verified.' : 'Review:'}
                      </strong>{' '}
                      {step.quiz.explanation}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Exact Code Diff + Copyable QNX Shell Commands */}
            <div className="space-y-2.5 xl:col-span-7">
              {step.codeDiff && (
                <div className="overflow-hidden rounded-[4px] border border-[#26282D] bg-[#101113]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#222428] bg-[#141518] px-3 py-1.5">
                    <span className="font-mono text-[11px] font-semibold text-[#DEC08A] truncate">
                      Diff · {step.codeDiff.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCommand(`step-${step.id}-diff`, step.codeDiff!.diff)}
                      className="inline-flex items-center gap-1 rounded-[3px] border border-[#32353B] bg-[#1E2024] px-2 py-0.5 font-mono text-[10px] text-[#D8DCE2] transition-colors hover:border-[#C6A972] whitespace-nowrap shrink-0"
                    >
                      {copiedId === `step-${step.id}-diff` ? (
                        <>
                          <Check className="h-3 w-3 text-[#86C4A1]" aria-hidden="true" />
                          <span className="text-[#86C4A1]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Diff</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre
                    data-testid="codelab-code-diff"
                    className="max-h-56 overflow-auto p-3 font-mono text-[11px] leading-5"
                  >
                    {step.codeDiff.diff.split('\n').map((line, i) => {
                      const cls = line.startsWith('+') && !line.startsWith('+++')
                        ? 'text-[#86C4A1]'
                        : line.startsWith('-') && !line.startsWith('---')
                          ? 'text-[#E58A8A]'
                          : line.startsWith('@@')
                            ? 'text-[#C6A972]'
                            : 'text-[#B8BDC4]';
                      return (
                        <div key={i} className={cls}>
                          {line || ' '}
                        </div>
                      );
                    })}
                  </pre>
                </div>
              )}

              <h3 className="text-xs font-bold text-[#D8DCE2]">QNX SDP 8.0 &amp; QEMU Shell Commands</h3>
              {step.commands.map((cmd, idx) => {
                const key = `step-${step.id}-cmd-${idx}`;
                const copied = copiedId === key;
                return (
                  <div
                    key={key}
                    className="overflow-hidden rounded-[4px] border border-[#26282D] bg-[#101113]"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#222428] bg-[#141518] px-3 py-1.5">
                      <span className="text-[11px] font-medium text-[#B8BDC4]">{cmd.label}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCommand(key, cmd.code)}
                        className="inline-flex items-center gap-1 rounded-[3px] border border-[#32353B] bg-[#1E2024] px-2 py-0.5 font-mono text-[10px] text-[#D8DCE2] transition-colors hover:border-[#C6A972] whitespace-nowrap shrink-0"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3 w-3 text-[#86C4A1]" aria-hidden="true" />
                            <span className="text-[#86C4A1]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-5 text-[#ECEAE4]">
                      <code>{cmd.code}</code>
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
