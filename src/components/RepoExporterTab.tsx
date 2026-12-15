import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FolderTree,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { buildQnxTechVerificationTable } from '../data/qnxTechMatrix';
import { REPO_ARTIFACTS } from '../data/repoArtifacts';
import { generateCycloneDxSbom } from '../engine/safetyCompliance';
import { useWorkbench } from '../state/WorkbenchContext';
import { RepoArtifact } from '../types/workbench';
import { copyToClipboard, downloadTextFile } from '../utils/download';
import { TabEmblemHeader } from './DomainEmblems';

const CATEGORIES: RepoArtifact['category'][] = [
  'QNX C99 Modules',
  'Open-Source Library',
  'Build & Hypervisor',
  'Host CLI & Docs',
];

export function RepoExporterTab() {
  const {
    activeSubTab,
    setActiveSubTab,
    navigateTo,
    selectedArtifactPath,
    setSelectedArtifactPath,
    settings,
    safetyRequirements,
    allAuditResults,
  } = useWorkbench();

  const [copied, setCopied] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const currentView =
    activeSubTab === 'sbom'
      ? 'sbom'
      : activeSubTab === 'tech-matrix'
        ? 'tech-matrix'
        : 'files';

  const techRows = useMemo(() => buildQnxTechVerificationTable(), []);

  const selectedArtifact = useMemo(
    () => REPO_ARTIFACTS.find((a) => a.path === selectedArtifactPath) ?? REPO_ARTIFACTS[0],
    [selectedArtifactPath]
  );

  const lines = useMemo(() => selectedArtifact.content.split(/\r?\n/), [selectedArtifact.content]);
  const sbomJson = useMemo(() => generateCycloneDxSbom(REPO_ARTIFACTS, settings), [settings]);

  const notify = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleDownloadSingle = (artifact: RepoArtifact) => {
    const filename = artifact.path.split('/').pop() ?? 'artifact.txt';
    downloadTextFile(filename, artifact.content);
    notify(`Downloaded ${artifact.path}`);
  };

  const handleDownloadBundle = () => {
    const bundle = {
      project: settings.projectName,
      target: settings.targetArch,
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
    notify(`Exported full bundle (${REPO_ARTIFACTS.length} files)`);
  };

  const handleDownloadSbom = () => {
    downloadTextFile(
      'meddrive-q8-sbom.cdx.json',
      sbomJson,
      'application/vnd.cyclonedx+json;charset=utf-8'
    );
    notify('Exported meddrive-q8-sbom.cdx.json');
  };

  const handleDownloadCompliancePack = () => {
    downloadTextFile(
      'meddrive-q8-compliance-pack.json',
      JSON.stringify({ settings, safetyRequirements, auditResults: allAuditResults }, null, 2),
      'application/json;charset=utf-8'
    );
    notify('Exported meddrive-q8-compliance-pack.json');
  };

  const handleCopyFile = async () => {
    const ok = await copyToClipboard(selectedArtifact.content);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-3">
      <TabEmblemHeader
        emblems={['kernel', 'medical', 'robotics', 'automotive']}
        title="Compile-Ready QNX SDP 8.0 Repository, libq8safe.h & CycloneDX SBOM"
        subtitle="Authentic C99 Resource Managers · Makefile · mkifs .build · .qvmconf · Host Node.js Static Audit CLI"
      />

      {/* Sub-Tabs & Export Actions */}
      <div className="flex flex-col justify-between gap-2.5 border-b border-[#242629] pb-2.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Repository and Export Views"
          className="inline-flex rounded-[4px] border border-[#282A2E] bg-[#131416] p-0.5 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'files'}
            onClick={() => setActiveSubTab('files')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'files'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Repository Artifacts ({REPO_ARTIFACTS.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'tech-matrix'}
            onClick={() => setActiveSubTab('tech-matrix')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'tech-matrix'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>QNX 8.0 Tech Verification</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={currentView === 'sbom'}
            onClick={() => setActiveSubTab('sbom')}
            className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              currentView === 'sbom'
                ? 'bg-[#D8DCE2] text-[#0E0F10]'
                : 'text-[#9DA3AC] hover:text-[#F2EFE9]'
            }`}
          >
            <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>CycloneDX SBOM &amp; Reports</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusMessage && (
            <span className="font-mono text-[11px] font-semibold text-[#86C4A1]">
              {statusMessage}
            </span>
          )}
          <button
            type="button"
            onClick={handleDownloadSbom}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C6A972]/50 bg-[#C6A972]/10 px-3 py-1.5 text-xs font-semibold text-[#DEC08A] transition-colors hover:bg-[#C6A972]/20 whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export SBOM (.cdx.json)</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] whitespace-nowrap"
          >
            <Package className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export All {REPO_ARTIFACTS.length} Artifacts (.json)</span>
          </button>
        </div>
      </div>

      {currentView === 'files' ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Interactive File Browser */}
          <aside className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5 lg:col-span-4">
            <div className="border-b border-[#24262A] pb-2 text-xs font-bold text-[#F2EFE9]">
              Project File Tree
            </div>

            <div className="mt-2.5 max-h-[560px] space-y-3 overflow-y-auto pr-1">
              {CATEGORIES.map((category) => {
                const items = REPO_ARTIFACTS.filter((a) => a.category === category);
                return (
                  <div key={category}>
                    <div className="mb-1 text-[10px] font-bold tracking-wide text-[#7E838B] uppercase">
                      {category}
                    </div>
                    <div className="space-y-0.5">
                      {items.map((item) => {
                        const active = item.path === selectedArtifact.path;
                        return (
                          <div
                            key={item.path}
                            className={`flex items-center justify-between gap-1.5 rounded-[4px] border transition-colors ${
                              active
                                ? 'border-[#C6A972] bg-[#1E2024]'
                                : 'border-transparent hover:border-[#2C2F35] hover:bg-[#131416]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedArtifactPath(item.path)}
                              className={`flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left font-mono text-xs ${
                                active ? 'font-semibold text-[#F2EFE9]' : 'text-[#B8BDC4]'
                              }`}
                            >
                              <FileCode2
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  active ? 'text-[#C6A972]' : 'text-[#6B7078]'
                                }`}
                                aria-hidden="true"
                              />
                              <span className="truncate">{item.path}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadSingle(item)}
                              aria-label={`Download ${item.path}`}
                              className="mr-1 rounded-[3px] p-1 text-[#7E838B] transition-colors hover:bg-[#282B31] hover:text-[#F2EFE9] shrink-0"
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
          <section className="flex flex-col overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-8">
            <div className="flex flex-col justify-between gap-2.5 border-b border-[#24262A] bg-[#141518] px-4 py-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs">
                  <span
                    data-testid="selected-artifact-path"
                    className="font-mono font-bold text-[#F2EFE9]"
                  >
                    {selectedArtifact.path}
                  </span>
                  <span aria-hidden="true" className="text-[#4F545C]">·</span>
                  <span className="font-mono text-[#7E838B] tabular-nums">
                    {lines.length} lines · {(selectedArtifact.content.length / 1024).toFixed(1)} KB
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#9DA3AC]">{selectedArtifact.description}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyFile}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-2.5 py-1.5 text-xs font-semibold text-[#D8DCE2] transition-colors hover:border-[#4F545C] whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#86C4A1]" aria-hidden="true" />
                      <span className="text-[#86C4A1]">Copied</span>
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
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#D8DCE2] px-3 py-1.5 text-xs font-semibold text-[#0E0F10] transition-colors hover:bg-[#EAEDF0] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download File</span>
                </button>
              </div>
            </div>

            <div className="h-[545px] overflow-auto bg-[#101113] p-3.5 font-mono text-xs leading-6">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={idx} className="hover:bg-[#191B1F]">
                      <td className="w-10 select-none pr-3.5 text-right text-[#5A5E66] tabular-nums align-top">
                        {idx + 1}
                      </td>
                      <td className="whitespace-pre text-[#ECEAE4]">{line || ' '}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : currentView === 'tech-matrix' ? (
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] pb-3">
            <div>
              <h1 className="text-sm font-bold text-[#F2EFE9]">
                QNX-Specific Technologies Verification Table
              </h1>
              <p className="mt-0.5 text-xs text-[#9DA3AC]">
                Exact mapping from QNX SDP 8.0 &amp; Hypervisor kernel capabilities to verified repository files and line numbers (also exported in README.md).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedArtifactPath('README.md');
                setActiveSubTab('files');
              }}
              className="rounded-[4px] border border-[#C6A972]/50 bg-[#C6A972]/10 px-3 py-1.5 text-xs font-semibold text-[#DEC08A] hover:bg-[#C6A972]/20 whitespace-nowrap"
            >
              View README.md Source
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table
              data-testid="repo-tech-verification-table"
              className="w-full border-collapse text-left text-xs"
            >
              <thead>
                <tr className="border-b border-[#24262A] font-mono text-[11px] text-[#7E838B]">
                  <th className="py-2 pr-3">QNX 8.0 Capability</th>
                  <th className="py-2 pr-3">Neutrino / Hypervisor APIs &amp; Directives</th>
                  <th className="py-2 pr-3">Repository File</th>
                  <th className="py-2 pr-3">Verified Lines</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222428]">
                {techRows.map((row) => (
                  <tr key={row.capability} className="hover:bg-[#1D1F23]">
                    <td className="py-2.5 pr-3 font-semibold text-[#F2EFE9]">{row.capability}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#B8BDC4]">
                      {row.qnxApis}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-[#D4D8DE] whitespace-nowrap">
                      {row.artifactPath}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] font-bold text-[#C6A972] whitespace-nowrap">
                      {row.lineRange}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (row.verificationTarget.section === 'repository' && row.verificationTarget.payload) {
                            setSelectedArtifactPath(row.verificationTarget.payload);
                            setActiveSubTab('files');
                          } else {
                            navigateTo(
                              row.verificationTarget.section,
                              row.verificationTarget.subTab,
                              row.verificationTarget.payload
                            );
                          }
                        }}
                        className="rounded-[3px] border border-[#34373D] bg-[#1E2024] px-2.5 py-1 text-[11px] font-semibold text-[#D8DCE2] hover:border-[#C6A972] hover:text-[#F2EFE9]"
                      >
                        Inspect File →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <section className="space-y-3 lg:col-span-4">
            <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4 space-y-3">
              <h1 className="text-sm font-bold text-[#F2EFE9]">Export &amp; Compliance Bundles</h1>
              <p className="text-xs leading-relaxed text-[#9DA3AC]">
                Deterministic, audit-ready exports for QNX CI/CD pipelines, ISO 26262 safety assessors, and supply-chain verification.
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleDownloadSbom}
                  className="flex w-full items-center justify-between rounded-[4px] border border-[#32353B] bg-[#1E2024] px-3 py-2.5 text-left text-xs font-semibold text-[#F2EFE9] hover:border-[#C6A972]"
                >
                  <span>CycloneDX 1.5 SBOM (.cdx.json)</span>
                  <Download className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCompliancePack}
                  className="flex w-full items-center justify-between rounded-[4px] border border-[#32353B] bg-[#1E2024] px-3 py-2.5 text-left text-xs font-semibold text-[#F2EFE9] hover:border-[#C6A972]"
                >
                  <span>ISO 26262 + Static Audit Pack (.json)</span>
                  <Download className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBundle}
                  className="flex w-full items-center justify-between rounded-[4px] border border-[#32353B] bg-[#1E2024] px-3 py-2.5 text-left text-xs font-semibold text-[#F2EFE9] hover:border-[#C6A972]"
                >
                  <span>Complete QNX Source Bundle ({REPO_ARTIFACTS.length} files)</span>
                  <Download className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          <section className="flex flex-col overflow-hidden rounded-[5px] border border-[#282A2E] bg-[#17181B] lg:col-span-8">
            <div className="flex items-center justify-between border-b border-[#24262A] bg-[#141518] px-4 py-2.5">
              <span className="font-mono text-xs font-bold text-[#F2EFE9]">
                meddrive-q8-sbom.cdx.json (CycloneDX 1.5 Preview)
              </span>
              <span className="font-mono text-[11px] text-[#7E838B] tabular-nums">
                {REPO_ARTIFACTS.length} components · MIT License
              </span>
            </div>
            <pre className="h-[520px] overflow-auto bg-[#101113] p-4 font-mono text-xs leading-5 text-[#ECEAE4]">
              <code>{sbomJson}</code>
            </pre>
          </section>
        </div>
      )}
    </div>
  );
}
