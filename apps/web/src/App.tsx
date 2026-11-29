import { useAppSelector } from './app/store';
import { BatchFactoryPage } from './features/batches/BatchFactoryPage';
import { DashboardBento } from './features/dashboard/components/DashboardBento';
import { FloatingRenderPill } from './features/jobs/FloatingRenderPill';
import { RenderQueueView } from './features/pipeline/components/RenderQueueView';
import { ScriptEditor } from './features/projects/components/ScriptEditor';
import { AutoPublishView } from './features/publish/components/AutoPublishView';
import { PlatformConnect } from './features/publish/components/PlatformConnect';
import { SceneBoard } from './features/scenes/components/SceneBoard';
import { VaultPage } from './features/vault/VaultPage';
import { AppSidebar } from './shared/ui/AppSidebar';
import { CommandPalette } from './shared/ui/CommandPalette';
import { TopBar } from './shared/ui/TopBar';

export function App() {
  const activeProjectId = useAppSelector((state) => state.projects.activeProjectId);
  const activeView = useAppSelector((state) => state.projects.activeView);

  const renderMainContent = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardBento />;
      case 'scripts':
        return <ScriptEditor />;
      case 'queue':
        return <RenderQueueView />;
      case 'publish':
        return <AutoPublishView />;
      case 'batches':
        return <BatchFactoryPage />;
      case 'vault':
        return <VaultPage />;
      case 'settings':
        return <PlatformConnect />;
      case 'studio':
      case 'workspace':
      default:
        return activeProjectId ? (
          <SceneBoard projectId={activeProjectId} />
        ) : (
          <ScriptEditor />
        );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B120D] lg:h-screen lg:flex-row lg:overflow-hidden">
      <AppSidebar />
      <div className="m-3 flex flex-1 flex-col overflow-hidden rounded-3xl bg-[#F5F7F6] shadow-2xl">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">{renderMainContent()}</main>
      </div>
      <CommandPalette />
      <FloatingRenderPill />
    </div>
  );
}

export default App;
