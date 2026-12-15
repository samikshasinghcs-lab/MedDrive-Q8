import { useState } from 'react';
import { BootHypervisorTab } from './components/BootHypervisorTab';
import { CodelabTab } from './components/CodelabTab';
import { Header } from './components/Header';
import { JudgeTourModal } from './components/JudgeTourModal';
import { MissionControlTab } from './components/MissionControlTab';
import { RepoExporterTab } from './components/RepoExporterTab';
import { StaticAuditorTab } from './components/StaticAuditorTab';
import { TraceProfilerTab } from './components/TraceProfilerTab';
import { WorkbenchTabId } from './types/workbench';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkbenchTabId>('mission');
  const [judgeTourOpen, setJudgeTourOpen] = useState<boolean>(false);

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#141413]">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenJudgeTour={() => setJudgeTourOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === 'mission' && <MissionControlTab />}
        {activeTab === 'auditor' && <StaticAuditorTab />}
        {activeTab === 'hypervisor' && <BootHypervisorTab />}
        {activeTab === 'profiler' && <TraceProfilerTab />}
        {activeTab === 'codelab' && <CodelabTab />}
        {activeTab === 'exporter' && <RepoExporterTab />}
      </main>

      <JudgeTourModal
        open={judgeTourOpen}
        onClose={() => setJudgeTourOpen(false)}
        onNavigate={(tab) => setActiveTab(tab)}
      />
    </div>
  );
}
