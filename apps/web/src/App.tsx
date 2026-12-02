import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from './app/store';
import { AuthView } from './features/auth/AuthView';
import { useGetMeQuery } from './features/auth/authApi';
import { clearCredentials, setAuthUser } from './features/auth/authSlice';
import { resetWorkspaceSession } from './features/auth/resetWorkspace';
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
import { ToastContainer } from './shared/ui/ToastContainer';
import { TopBar } from './shared/ui/TopBar';

export function App() {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector((state) => state.auth.user);
  const sessionStatus = useAppSelector((state) => state.auth.sessionStatus);
  const activeProjectId = useAppSelector((state) => state.projects.activeProjectId);
  const activeView = useAppSelector((state) => state.projects.activeView);

  const {
    data: meData,
    isLoading: isVerifyingSession,
    isError: isSessionInvalid,
  } = useGetMeQuery(undefined, {
    skip: sessionStatus !== 'checking',
  });

  useEffect(() => {
    if (meData) {
      dispatch(setAuthUser(meData));
    }
  }, [dispatch, meData]);

  useEffect(() => {
    if (sessionStatus === 'checking' && isSessionInvalid) {
      dispatch(clearCredentials());
      resetWorkspaceSession(dispatch);
    }
  }, [dispatch, isSessionInvalid, sessionStatus]);

  const effectiveUser = authUser ?? meData ?? null;

  useEffect(() => {
    if (
      effectiveUser &&
      (window.location.pathname === '/login' || window.location.pathname === '/register')
    ) {
      window.history.replaceState({}, '', '/');
    }
  }, [effectiveUser]);

  if (!effectiveUser && (sessionStatus === 'checking' || isVerifyingSession)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B120D] text-white">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#152019] px-5 py-3.5 shadow-xl">
          <Loader2 className="h-5 w-5 animate-spin text-[#22C55E]" />
          <span className="text-sm font-medium text-gray-200">
            Restoring your Openfild session...
          </span>
        </div>
      </div>
    );
  }

  if (!effectiveUser) {
    return <AuthView />;
  }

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
      <ToastContainer />
    </div>
  );
}

export default App;
