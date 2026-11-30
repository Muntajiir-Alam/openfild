import { ProjectDTO, SceneDTO } from '@studio/shared-types';
import { Bot, Layers, Sliders } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAppSelector } from '@/app/store';
import { AgentCopilotPanel } from './AgentCopilotPanel';
import { AssetPackDrawer } from './AssetPackDrawer';
import { ClipInspector } from './ClipInspector';
import { VibeAndPaletteBar } from './VibeAndPaletteBar';

interface TimelineInspectorPanelProps {
  project: ProjectDTO;
  scenes: SceneDTO[];
}

export function TimelineInspectorPanel({
  project,
  scenes,
}: TimelineInspectorPanelProps) {
  const present = useAppSelector((state) => state.timeline.present);
  const selectedWidgetId = useAppSelector((state) => state.timeline.selectedWidgetId);
  const [activeTab, setActiveTab] = useState<'copilot' | 'inspector' | 'widgets'>(
    'copilot',
  );

  useEffect(() => {
    if (selectedWidgetId) {
      setActiveTab('inspector');
    }
  }, [selectedWidgetId]);

  if (!present) return null;

  const widgetCount = present.widgetTrack?.length ?? 0;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6EBE8] bg-white shadow-sm">
      {/* Tab Bar */}
      <div className="flex items-center gap-1 border-b border-[#E6EBE8] bg-[#F5F7F6] p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('copilot')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
            activeTab === 'copilot'
              ? 'bg-[#0F1712] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Bot className="h-3.5 w-3.5 text-[#22C55E]" />
          Copilot
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('inspector')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
            activeTab === 'inspector'
              ? 'bg-[#0F1712] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 text-[#22C55E]" />
          Inspector
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('widgets')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
            activeTab === 'widgets'
              ? 'bg-[#0F1712] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111827]'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-[#22C55E]" />
          Widgets
          {widgetCount > 0 && (
            <span className="rounded-full bg-[#22C55E] px-1.5 text-[9px] font-bold text-[#0C140F]">
              {widgetCount}
            </span>
          )}
        </button>
      </div>

      <VibeAndPaletteBar scenes={scenes} />

      {activeTab === 'copilot' ? (
        <AgentCopilotPanel project={project} />
      ) : activeTab === 'widgets' ? (
        <AssetPackDrawer onWidgetAdded={() => setActiveTab('inspector')} />
      ) : (
        <ClipInspector project={project} scenes={scenes} />
      )}
    </div>
  );
}
