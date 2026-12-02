import { Loader2, Play, Square, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch } from '@/app/store';
import { pushToast } from '@/shared/ui/toastSlice';
import { useGetVoicesQuery, usePreviewVoiceMutation } from '../audioApi';

interface VoiceSelectorProps {
  value: string;
  onChange: (voiceId: string) => void;
  disabled?: boolean;
  compact?: boolean;
  showPreview?: boolean;
  allowEmptyOption?: string;
}

const LANGUAGE_LABELS: Record<string, string> = {
  'hi-IN': 'Hindi (हिंदी)',
  'en-US': 'English (US)',
  'en-IN': 'English (India)',
  'en-GB': 'English (UK)',
  'en-AU': 'English (Australia)',
  'ur-PK': 'Urdu (اردو)',
  'bn-IN': 'Bengali (বাংলা)',
  'ta-IN': 'Tamil (தமிழ்)',
  'te-IN': 'Telugu (తెలుగు)',
};

export function VoiceSelector({
  value,
  onChange,
  disabled = false,
  compact = false,
  showPreview = true,
  allowEmptyOption,
}: VoiceSelectorProps) {
  const dispatch = useAppDispatch();
  const { data: voices = [], isLoading } = useGetVoicesQuery();
  const [previewVoice, { isLoading: isSynthesizing }] = usePreviewVoiceMutation();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const groupedVoices = useMemo(() => {
    const groups = new Map<string, typeof voices>();
    for (const v of voices) {
      const list = groups.get(v.language) ?? [];
      list.push(v);
      groups.set(v.language, list);
    }
    return Array.from(groups.entries());
  }, [voices]);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingVoiceId(null);
  };

  const handleTogglePreview = async () => {
    const targetVoice = value.trim();
    if (!targetVoice) return;

    if (playingVoiceId === targetVoice) {
      stopPreview();
      return;
    }

    stopPreview();
    try {
      const res = await previewVoice({ voiceId: targetVoice }).unwrap();
      const audio = new Audio(res.audioUrl);
      audioRef.current = audio;
      setPlayingVoiceId(targetVoice);
      audio.onended = () => setPlayingVoiceId(null);
      audio.onerror = () => {
        setPlayingVoiceId(null);
        dispatch(
          pushToast({
            title: 'Voice preview playback error',
            message: 'Unable to play preview clip in browser.',
            variant: 'error',
          }),
        );
      };
      await audio.play();
    } catch {
      setPlayingVoiceId(null);
      dispatch(
        pushToast({
          title: 'Voice preview unavailable',
          message: 'Check API TTS provider connection to preview live voices.',
          variant: 'error',
        }),
      );
    }
  };

  const isPlayingCurrent = Boolean(value && playingVoiceId === value);

  return (
    <div className="flex items-center gap-1.5">
      {compact && <Volume2 className="h-4 w-4 shrink-0 text-[#15803D]" />}
      <select
        value={value}
        disabled={disabled || isLoading}
        onChange={(e) => {
          stopPreview();
          onChange(e.target.value);
        }}
        aria-label="Voice preset"
        className={
          compact
            ? 'max-w-[230px] rounded-full border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#22C55E] focus:outline-none disabled:opacity-50'
            : 'w-full rounded-xl border border-[#E6EBE8] bg-[#F5F7F6] px-3 py-2.5 text-sm text-[#111827] focus:border-[#22C55E] focus:outline-none disabled:opacity-50'
        }
      >
        {allowEmptyOption && <option value="">{allowEmptyOption}</option>}
        {voices.length === 0 ? (
          <option value={value}>{isLoading ? 'Loading voices...' : value || 'Default'}</option>
        ) : (
          groupedVoices.map(([lang, items]) => (
            <optgroup key={lang} label={LANGUAGE_LABELS[lang] ?? lang}>
              {items.map((voice) => (
                <option key={voice.id} value={voice.id}>
                  {voice.name} · {voice.gender}
                </option>
              ))}
            </optgroup>
          ))
        )}
      </select>

      {showPreview && value && (
        <button
          type="button"
          onClick={() => void handleTogglePreview()}
          disabled={disabled || isSynthesizing}
          title={isPlayingCurrent ? 'Stop voice preview' : 'Listen to voice preview'}
          aria-label={isPlayingCurrent ? 'Stop voice preview' : 'Play voice preview'}
          className={`inline-flex shrink-0 items-center justify-center rounded-full border transition ${
            compact ? 'h-8 w-8' : 'h-9 w-9'
          } ${
            isPlayingCurrent
              ? 'border-[#22C55E] bg-[#0D1710] text-[#22C55E]'
              : 'border-[#E6EBE8] bg-[#F5F7F6] text-[#111827] hover:border-[#22C55E] hover:bg-[#DCEADF] hover:text-[#15803D]'
          } disabled:opacity-50`}
        >
          {isSynthesizing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#22C55E]" />
          ) : isPlayingCurrent ? (
            <Square className="h-3 w-3 fill-current" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );
}
