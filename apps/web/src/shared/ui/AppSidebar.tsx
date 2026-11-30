import {
  Clapperboard,
  FileText,
  Film,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Palette,
  Plus,
  Search,
  Send,
  Settings,
  Trash2,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useLogoutMutation } from '@/features/auth/authApi';
import { clearCredentials } from '@/features/auth/authSlice';
import { resetWorkspaceSession } from '@/features/auth/resetWorkspace';
import {
  useDeleteProjectMutation,
  useGetProjectsQuery,
} from '@/features/projects/projectsApi';
import {
  StudioView,
  setActiveProjectId,
  setActiveView,
  setCommandPaletteOpen,
} from '@/features/projects/projectsSlice';
import { useGetSocialAccountsQuery } from '@/features/publish/publishApi';

const STATUS_DOT_CLASS: Record<string, string> = {
  DRAFT: 'bg-gray-400',
  ANALYZING: 'bg-amber-400 animate-pulse',
  GENERATING: 'bg-emerald-400 animate-pulse',
  REVIEW: 'bg-emerald-500',
  RENDERING: 'bg-amber-400 animate-pulse',
  DONE: 'bg-[#22C55E]',
};

export function AppSidebar() {
  const dispatch = useAppDispatch();

  const activeProjectId = useAppSelector((state) => state.projects.activeProjectId);
  const activeView = useAppSelector((state) => state.projects.activeView);
  const searchQuery = useAppSelector((state) => state.projects.searchQuery);
  const liveProgressByJobId = useAppSelector((state) => state.jobs.liveProgressByJobId);
  const authUser = useAppSelector((state) => state.auth.user);

  const { data: projects = [] } = useGetProjectsQuery();
  const { data: socialAccounts = [] } = useGetSocialAccountsQuery();
  const [deleteProject] = useDeleteProjectMutation();
  const [logout] = useLogoutMutation();

  const userInitials = authUser?.name
    ? authUser.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : '';

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Stateless token logout fallback
    }
    dispatch(clearCredentials());
    resetWorkspaceSession(dispatch);
    if (window.location.pathname !== '/login') {
      window.history.replaceState({}, '', '/login');
    }
  };

  const activeRenderCount =
    Object.values(liveProgressByJobId).filter(
      (j) => j.status === 'QUEUED' || j.status === 'ACTIVE',
    ).length ||
    projects.filter((p) => p.status === 'RENDERING' || p.status === 'GENERATING').length;

  const connectedCount = socialAccounts.filter((a) => a.isConnected).length;

  const filteredProjects = projects.filter((p) =>
    p.title.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  const handleNavClick = (view: StudioView) => {
    if (view === 'studio' && !activeProjectId && projects[0]) {
      dispatch(setActiveProjectId(projects[0].id));
      return;
    }
    dispatch(setActiveView(view));
  };

  const handleNewProject = () => {
    dispatch(setActiveProjectId(null));
    dispatch(setActiveView('scripts'));
  };

  const handleDeleteProject = async (projectId: string) => {
    await deleteProject(projectId).unwrap();
    if (activeProjectId === projectId) {
      dispatch(setActiveProjectId(null));
      dispatch(setActiveView('dashboard'));
    }
  };

  const navItems: Array<{
    id: StudioView;
    label: string;
    icon: typeof LayoutDashboard;
    badgeCount?: number;
    isNew?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'scripts', label: 'Projects & Scripts', icon: FileText },
    { id: 'studio', label: 'Scene Studio', icon: Clapperboard },
    {
      id: 'queue',
      label: 'Render Queue',
      icon: ListChecks,
      badgeCount: activeRenderCount,
    },
    {
      id: 'publish',
      label: 'Auto-Publish',
      icon: Send,
      isNew: true,
    },
    {
      id: 'batches',
      label: 'Batch Factory',
      icon: Layers,
      isNew: true,
    },
    {
      id: 'vault',
      label: 'Brand & Characters',
      icon: Palette,
    },
  ];

  return (
    <aside
      className="flex w-full shrink-0 flex-col bg-[#0C140F] text-white lg:h-screen lg:w-[260px]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 0% 0%, rgba(34, 197, 94, 0.12), transparent 55%)',
      }}
    >
      {/* Top Brand Logo */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <button
          type="button"
          onClick={() => dispatch(setActiveView('dashboard'))}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center gap-0.5 rounded-lg bg-[#152019] p-1.5 ring-1 ring-white/10">
            <span className="h-3 w-1 rounded-full bg-[#22C55E]" />
            <span className="h-4.5 w-1 rounded-full bg-[#22C55E]" />
            <span className="h-2.5 w-1 rounded-full bg-emerald-300" />
          </span>
          <div>
            <span className="block text-base font-bold tracking-tight text-white">
              StudioFlow
            </span>
            <span className="block text-[10px] font-medium text-gray-400">
              AI Video Automation
            </span>
          </div>
        </button>
      </div>

      {/* Workspace / Channel Switcher Card */}
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#152019] px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              Main Creator Studio
            </p>
            <p className="truncate text-[11px] text-gray-400">
              {connectedCount > 0
                ? `${connectedCount} channel${connectedCount > 1 ? 's' : ''} connected`
                : `${projects.length} project${projects.length === 1 ? '' : 's'} active`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleNewProject}
            title="Create new video project"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#22C55E] text-[#0C140F] shadow-[0_0_16px_rgba(34,197,94,0.5)] transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Search / Command Palette Trigger */}
      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={() => dispatch(setCommandPaletteOpen(true))}
          aria-label="Open global command palette"
          className="flex w-full items-center gap-2 rounded-xl border border-white/5 bg-[#141D17] px-3 py-2 text-left transition hover:border-[#22C55E]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-gray-400" />
          <span className="flex-1 truncate text-xs text-gray-400">
            Search or command...
          </span>
          <kbd className="shrink-0 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-gray-400">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3">
        <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Navigation
        </p>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeView === item.id ||
              (item.id === 'studio' && activeView === 'workspace');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-white/10 text-white shadow-sm'
                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? 'text-[#22C55E]' : 'text-gray-400'
                    }`}
                  />
                  {item.label}
                </span>

                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#22C55E] px-1.5 text-[10px] font-bold text-[#0C140F]">
                    {item.badgeCount}
                  </span>
                )}

                {item.isNew && (
                  <span className="rounded-full bg-[#22C55E]/20 px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                    New
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Project Switcher List */}
        <div className="mt-5">
          <div className="flex items-center justify-between px-2 pb-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              Recent Videos
            </p>
            <span className="text-[10px] text-gray-500">{filteredProjects.length}</span>
          </div>

          {filteredProjects.length === 0 ? (
            <p className="px-2 py-2 text-xs text-gray-500">
              {searchQuery ? 'No matching projects.' : 'No videos created yet.'}
            </p>
          ) : (
            <div className="space-y-1">
              {filteredProjects.slice(0, 6).map((project) => {
                const isSelected =
                  (activeView === 'studio' || activeView === 'workspace') &&
                  activeProjectId === project.id;

                return (
                  <div
                    key={project.id}
                    className={`group flex items-center justify-between rounded-xl px-2.5 py-2 transition ${
                      isSelected
                        ? 'bg-[#121C16] ring-1 ring-[#22C55E]/40'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => dispatch(setActiveProjectId(project.id))}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          STATUS_DOT_CLASS[project.status] ?? 'bg-gray-500'
                        }`}
                      />
                      <span className="truncate text-xs font-medium text-gray-200">
                        {project.title}
                      </span>
                    </button>

                    <button
                      type="button"
                      title="Delete project"
                      onClick={() => void handleDeleteProject(project.id)}
                      className="ml-1 rounded-md p-1 text-gray-500 opacity-0 transition hover:bg-red-500/15 hover:text-red-400 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Pinned Settings & User Profile */}
      <div className="border-t border-white/10 p-3 space-y-2">
        <button
          type="button"
          onClick={() => dispatch(setActiveView('settings'))}
          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
            activeView === 'settings'
              ? 'bg-white/10 text-white'
              : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
          }`}
        >
          <Settings
            className={`h-4 w-4 ${
              activeView === 'settings' ? 'text-[#22C55E]' : 'text-gray-400'
            }`}
          />
          Settings
        </button>

        <div className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-[#121C16] px-3 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#22C55E] to-[#15803D] text-xs font-bold text-[#0C140F]">
            {userInitials || <Film className="h-4 w-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {authUser?.name ?? 'Creator Workspace'}
            </p>
            <p className="truncate text-[10px] text-gray-400">
              {authUser?.email ?? 'Zero-Cost Stack'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-gray-400 transition hover:bg-red-500/15 hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
