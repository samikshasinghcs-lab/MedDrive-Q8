import { useState } from 'react';
import { Check, RotateCcw, Settings } from 'lucide-react';
import { useWorkbench } from '../state/WorkbenchContext';
import { AccentTheme, TargetArch } from '../types/workbench';

export function SettingsSection() {
  const { settings, updateSettings, resetSettings } = useWorkbench();
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const flashSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b border-[#242629] pb-2.5">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-[#C6A972]" aria-hidden="true" />
          <h1 className="text-sm font-bold text-[#F2EFE9]">
            Project Configuration, QNX Environment &amp; Workbench Preferences
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#86C4A1]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Saved</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              resetSettings();
              flashSaved();
            }}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#32353B] bg-[#1E2024] px-3 py-1.5 text-xs font-semibold text-[#D4D8DE] transition-colors hover:border-[#4F545C] hover:text-[#F2EFE9]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Project & Safety Parameters */}
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4 space-y-3.5 lg:col-span-6">
          <h2 className="border-b border-[#24262A] pb-2 text-xs font-bold text-[#F2EFE9]">
            Project &amp; Safety Envelope
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="setting-project-name" className="block text-[11px] font-semibold text-[#9DA3AC]">
                Project Name
              </label>
              <input
                id="setting-project-name"
                type="text"
                value={settings.projectName}
                onChange={(e) => {
                  updateSettings({ projectName: e.target.value });
                  flashSaved();
                }}
                className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 text-xs text-[#F2EFE9] focus:border-[#C6A972] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="setting-target-arch" className="block text-[11px] font-semibold text-[#9DA3AC]">
                  Active Hardware Target
                </label>
                <select
                  id="setting-target-arch"
                  value={settings.targetArch}
                  onChange={(e) => {
                    updateSettings({ targetArch: e.target.value as TargetArch });
                    flashSaved();
                  }}
                  className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 font-mono text-xs text-[#F2EFE9] focus:border-[#C6A972] focus:outline-none"
                >
                  <option value="x86_64_qemu">QEMU x86_64 (4 vCPUs)</option>
                  <option value="aarch64le_rpi5">Raspberry Pi 5 (aarch64le)</option>
                </select>
              </div>

              <div>
                <label htmlFor="setting-deadline" className="block text-[11px] font-semibold text-[#9DA3AC]">
                  Real-Time Deadline Budget (µs)
                </label>
                <input
                  id="setting-deadline"
                  type="number"
                  min={80}
                  max={1000}
                  step={10}
                  value={settings.deadlineBudgetUs}
                  onChange={(e) => {
                    const num = Math.max(80, Math.min(1000, Number(e.target.value) || 200));
                    updateSettings({ deadlineBudgetUs: num });
                    flashSaved();
                  }}
                  className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 font-mono text-xs text-[#F2EFE9] tabular-nums focus:border-[#C6A972] focus:outline-none"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-2.5">
              <div>
                <div className="font-semibold text-[#F2EFE9]">Strict ISO 26262 ASIL-D Build Gate</div>
                <div className="mt-0.5 text-[11px] text-[#7E838B]">
                  Block hardened production IFS builds when critical static C99 violations exist
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.strictAsilD}
                onChange={(e) => {
                  updateSettings({ strictAsilD: e.target.checked });
                  flashSaved();
                }}
                className="h-4 w-4 accent-[#C6A972]"
              />
            </label>
          </div>
        </section>

        {/* QNX Environment & UI Preferences */}
        <section className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-4 space-y-3.5 lg:col-span-6">
          <h2 className="border-b border-[#24262A] pb-2 text-xs font-bold text-[#F2EFE9]">
            QNX SDP 8.0 Environment &amp; Interface Preferences
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="setting-qnx-host" className="block text-[11px] font-semibold text-[#9DA3AC]">
                QNX_HOST Path
              </label>
              <input
                id="setting-qnx-host"
                type="text"
                value={settings.qnxHostPath}
                onChange={(e) => {
                  updateSettings({ qnxHostPath: e.target.value });
                  flashSaved();
                }}
                className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 font-mono text-xs text-[#F2EFE9] focus:border-[#C6A972] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="setting-qnx-target" className="block text-[11px] font-semibold text-[#9DA3AC]">
                QNX_TARGET Path
              </label>
              <input
                id="setting-qnx-target"
                type="text"
                value={settings.qnxTargetPath}
                onChange={(e) => {
                  updateSettings({ qnxTargetPath: e.target.value });
                  flashSaved();
                }}
                className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 font-mono text-xs text-[#F2EFE9] focus:border-[#C6A972] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="setting-refresh" className="block text-[11px] font-semibold text-[#9DA3AC]">
                  Telemetry Sampling Interval (ms)
                </label>
                <select
                  id="setting-refresh"
                  value={settings.telemetryRefreshMs}
                  onChange={(e) => {
                    updateSettings({ telemetryRefreshMs: Number(e.target.value) });
                    flashSaved();
                  }}
                  className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 font-mono text-xs text-[#F2EFE9] focus:border-[#C6A972] focus:outline-none"
                >
                  <option value={45}>45 ms (High-Rate Scope)</option>
                  <option value={55}>55 ms (Balanced Default)</option>
                  <option value={100}>100 ms (Low CPU Overhead)</option>
                </select>
              </div>

              <div>
                <label htmlFor="setting-accent" className="block text-[11px] font-semibold text-[#9DA3AC]">
                  Metallic Accent Finish
                </label>
                <select
                  id="setting-accent"
                  value={settings.accentTheme}
                  onChange={(e) => {
                    updateSettings({ accentTheme: e.target.value as AccentTheme });
                    flashSaved();
                  }}
                  className="mt-1 w-full rounded-[4px] border border-[#2C2F35] bg-[#101113] px-3 py-2 text-xs text-[#F2EFE9] focus:border-[#C6A972] focus:outline-none"
                >
                  <option value="silver-gold">Charcoal, Silver &amp; Champagne-Gold</option>
                  <option value="pure-silver">Charcoal &amp; Brushed Silver</option>
                </select>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
