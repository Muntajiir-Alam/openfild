import { Film, Link2, Plus, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/store';
import { useDeleteProjectMutation, useGetProjectsQuery } from '../projectsApi';
import { setActiveProjectId, setActiveView } from '../projectsSlice';

const STATUS_BADGE_MAP: Record<string, string> = {
  DRAFT: 'bg-slate-700 text-slate-200',
  ANALYZING: 'bg-amber-500/20 text-amber-300',
  GENERATING: 'bg-indigo-500/20 text-indigo-300',
  REVIEW: 'bg-emerald-500/20 text-emerald-300',
  RENDERING: 'bg-purple-500/20 text-purple-300',
  DONE: 'bg-teal-500/20 text-teal-300',
};

export function ProjectSidebar() {
  const dispatch = useAppDispatch();
  const activeProjectId = useAppSelector((state) => state.projects.activeProjectId);
  const activeView = useAppSelector((state) => state.projects.activeView);
  const { data: projects = [], isLoading } = useGetProjectsQuery();
  const [deleteProject] = useDeleteProjectMutation();

  const handleDelete = async (projectId: string) => {
    await deleteProject(projectId).unwrap();
    if (activeProjectId === projectId) {
      dispatch(setActiveProjectId(null));
    }
  };

  return (
    <aside className="flex w-full flex-col border-b border-slate-800 bg-slate-900/50 lg:w-72 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
        <div className="flex items-center gap-2">
          <Film className="h-5 w-5 text-indigo-400" />
          <span className="text-sm font-semibold tracking-tight text-white">
            AI Video Studio
          </span>
        </div>
        <button
          type="button"
          onClick={() => dispatch(setActiveProjectId(null))}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-3.5 w-3.5" />
          New
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-3">
        <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Projects
        </p>

        {isLoading && <p className="px-2 py-3 text-xs text-slate-400">Loading projects...</p>}

        {!isLoading && projects.length === 0 && (
          <p className="px-2 py-3 text-xs text-slate-500">
            No projects yet. Create one using the script editor.
          </p>
        )}

        {projects.map((project) => {
          const isActive =
            activeView === 'workspace' && project.id === activeProjectId;
          const badgeClass = STATUS_BADGE_MAP[project.status] ?? 'bg-slate-800 text-slate-300';

          return (
            <div
              key={project.id}
              className={`group flex items-center justify-between rounded-xl border px-3 py-2.5 transition ${
                isActive
                  ? 'border-indigo-500/60 bg-indigo-500/10'
                  : 'border-transparent hover:border-slate-800 hover:bg-slate-800/50'
              }`}
            >
              <button
                type="button"
                onClick={() => dispatch(setActiveProjectId(project.id))}
                className="min-w-0 flex-1 text-left"
              >
                <p className="truncate text-sm font-medium text-slate-100">{project.title}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${badgeClass}`}
                  >
                    {project.status}
                  </span>
                  <span className="text-[11px] text-slate-500">{project.aspectRatio}</span>
                </div>
              </button>

              <button
                type="button"
                title="Delete project"
                onClick={() => void handleDelete(project.id)}
                className="ml-2 rounded-lg p-1.5 text-slate-500 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-400 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={() => dispatch(setActiveView('settings'))}
          className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
            activeView === 'settings'
              ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
              : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <Link2 className="h-4 w-4 text-indigo-400" />
          Social Accounts (OAuth)
        </button>
      </div>
    </aside>
  );
}
