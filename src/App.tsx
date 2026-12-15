import { useState } from 'react';
import { BootHypervisorTab } from './components/BootHypervisorTab';
import { BuildDeploymentSection } from './components/BuildDeploymentSection';
import { JudgeTourModal } from './components/JudgeTourModal';
import { OverviewSection } from './components/OverviewSection';
import { RepoExporterTab } from './components/RepoExporterTab';
import { SafetyValidationSection } from './components/SafetyValidationSection';
import { SettingsSection } from './components/SettingsSection';
import { Sidebar } from './components/Sidebar';
import { StaticAuditorTab } from './components/StaticAuditorTab';
import { TopBar } from './components/TopBar';
import { TraceProfilerTab } from './components/TraceProfilerTab';
import { WorkbenchProvider, useWorkbench } from './state/WorkbenchContext';

function WorkbenchShell() {
  const { activeSection, judgeTourOpen, setJudgeTourOpen, navigateTo } = useWorkbench();
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  return (
    <div className="flex min-h-screen bg-[#0E0F10] text-[#F2EFE9] lg:h-screen lg:overflow-hidden">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />

        <main className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-5">
          <div className="mx-auto max-w-[1400px]">
            {activeSection === 'overview' && <OverviewSection />}
            {activeSection === 'static-analysis' && <StaticAuditorTab />}
            {activeSection === 'hypervisor' && <BootHypervisorTab />}
            {activeSection === 'tracing' && <TraceProfilerTab />}
            {activeSection === 'safety' && <SafetyValidationSection />}
            {activeSection === 'build' && <BuildDeploymentSection />}
            {activeSection === 'repository' && <RepoExporterTab />}
            {activeSection === 'settings' && <SettingsSection />}
          </div>
        </main>
      </div>

      <JudgeTourModal
        open={judgeTourOpen}
        onClose={() => setJudgeTourOpen(false)}
        onNavigate={(section, subTab, payload) => navigateTo(section, subTab, payload)}
      />
    </div>
  );
}

export default function App() {
  return (
    <WorkbenchProvider>
      <WorkbenchShell />
    </WorkbenchProvider>
  );
}
