import { Volume2 } from 'lucide-react';
import { useGetVoicesQuery } from '../audioApi';

interface VoiceSelectorProps {
  value: string;
  onChange: (voiceId: string) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function VoiceSelector({
  value,
  onChange,
  disabled = false,
  compact = false,
}: VoiceSelectorProps) {
  const { data: voices = [], isLoading } = useGetVoicesQuery();

  return (
    <div className="flex items-center gap-2">
      {compact && <Volume2 className="h-4 w-4 shrink-0 text-[#15803D]" />}
      <select
        value={value}
        disabled={disabled || isLoading}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Voice preset"
        className={
          compact
            ? 'rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3.5 py-2 text-xs font-medium text-[#111827] focus:border-[#22C55E] focus:outline-none disabled:opacity-50'
            : 'w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2.5 text-sm text-[#111827] focus:border-[#22C55E] focus:outline-none disabled:opacity-50'
        }
      >
        {voices.length === 0 ? (
          <option value={value}>{isLoading ? 'Loading voices...' : value}</option>
        ) : (
          voices.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.name} · {voice.language}
            </option>
          ))
        )}
      </select>
    </div>
  );
}
