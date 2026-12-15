import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree, Package } from 'lucide-react';
import { REPO_ARTIFACTS } from '../data/repoArtifacts';
import { RepoArtifact } from '../types/workbench';
import { copyToClipboard, downloadTextFile } from '../utils/download';

const CATEGORIES: RepoArtifact['category'][] = [
  'QNX C99 Modules',
  'Open-Source Library',
  'Build & Hypervisor',
  'Host CLI & Docs',
];

export function RepoExporterTab() {
  const [selectedPath, setSelectedPath] = useState<string>(REPO_ARTIFACTS[0].path);
  const [copied, setCopied] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const selectedArtifact = useMemo(
    () => REPO_ARTIFACTS.find((a) => a.path === selectedPath) ?? REPO_ARTIFACTS[0],
    [selectedPath]
  );

  const lines = useMemo(() => selectedArtifact.content.split(/\r?\n/), [selectedArtifact.content]);

  const handleDownloadSingle = (artifact: RepoArtifact) => {
    const filename = artifact.path.split('/').pop() ?? 'artifact.txt';
    downloadTextFile(filename, artifact.content);
    setStatusMessage(`Downloaded ${artifact.path}`);
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleDownloadBundle = () => {
    const bundle = {
      project: 'MedDrive-Q8',
      target: 'QNX SDP 8.0 + QNX Hypervisor (QEMU x86_64 & Raspberry Pi 5 aarch64le)',
      license: 'MIT',
      files: REPO_ARTIFACTS.map((a) => ({
        path: a.path,
        category: a.category,
        content: a.content,
      })),
    };
    downloadTextFile(
      'meddrive-q8-complete-repo.json',
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8'
    );
    setStatusMessage(`Exported full bundle (${REPO_ARTIFACTS.length} files)`);
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleCopyFile = async () => {
    const ok = await copyToClipboard(selectedArtifact.content);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <section className="rounded-lg border border-[#1F2937] bg-[#111827] p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-50">
              QNX 8.0 Repo, Host CLI &amp; Open-Source Exporter
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {REPO_ARTIFACTS.length} ready-to-compile QNX SDP 8.0 C99 modules, MIT-licensed libq8safe.h, Hypervisor configs, and Node.js CI CLI
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statusMessage && (
              <span className="font-mono text-xs text-emerald-400">{statusMessage}</span>
            )}
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
            >
              <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Export All {REPO_ARTIFACTS.length} Artifacts (.json)</span>
            </button>
          </div>
        </div>
      </section>

      {/* Split-Pane File Tree + Viewer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive File Browser */}
        <aside className="rounded-lg border border-[#1F2937] bg-[#111827] p-4 lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-[#1F2937] pb-3">
            <FolderTree className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-100">Repository Artifacts</h2>
          </div>

          <div className="mt-3 space-y-4">
            {CATEGORIES.map((category) => {
              const items = REPO_ARTIFACTS.filter((a) => a.category === category);
              return (
                <div key={category}>
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-400">
                    {category}
                  </div>
                  <div className="space-y-1">
                    {items.map((item) => {
                      const active = item.path === selectedPath;
                      return (
                        <div
                          key={item.path}
                          className={`flex items-center justify-between gap-2 rounded border transition-colors ${
                            active
                              ? 'border-cyan-500/50 bg-cyan-500/10'
                              : 'border-transparent hover:border-[#1F2937] hover:bg-[#090D16]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedPath(item.path)}
                            className={`flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left font-mono text-xs ${
                              active ? 'text-cyan-300 font-semibold' : 'text-slate-300'
                            }`}
                          >
                            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <span className="truncate">{item.path}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadSingle(item)}
                            aria-label={`Download ${item.path}`}
                            className="mr-1.5 rounded p-1.5 text-slate-400 transition-colors hover:bg-[#1F2937] hover:text-cyan-300 shrink-0"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Artifact Preview & Download Pane */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-[#1F2937] bg-[#111827] lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 border-b border-[#1F2937] px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-xs">
                <span
                  data-testid="selected-artifact-path"
                  className="font-mono font-semibold text-slate-100"
                >
                  {selectedArtifact.path}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {lines.length} lines · {(selectedArtifact.content.length / 1024).toFixed(1)} KB
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{selectedArtifact.description}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyFile}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#090D16] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Source</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleDownloadSingle(selectedArtifact)}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download File</span>
              </button>
            </div>
          </div>

          <div className="h-[580px] overflow-auto bg-[#090D16] p-4 font-mono text-xs leading-6">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-[#111827]/70">
                    <td className="w-10 select-none pr-4 text-right text-slate-600 tabular-nums align-top">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre text-slate-200">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
