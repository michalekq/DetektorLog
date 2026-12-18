import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { getObjectUrl } from '@/lib/db';

interface VoiceNotePlayerProps {
  audioId?: string;
  compact?: boolean;
}

export function VoiceNotePlayer({ audioId, compact }: VoiceNotePlayerProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!audioId) {
      setUrl(null);
      return;
    }
    getObjectUrl(audioId).then((u) => {
      if (!alive) return;
      if (u) {
        setUrl(u);
        urlRef.current = u;
      } else {
        setError(true);
      }
    });
    return () => {
      alive = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, [audioId]);

  if (!audioId) return null;

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(() => setError(true));
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        disabled={!url || error}
        aria-label={playing ? 'Zatrzymaj nagranie' : 'Odtwórz notatkę głosową'}
        className={`flex items-center justify-center rounded-full bg-amber-500 text-field-950 transition active:scale-95 disabled:opacity-40 ${
          compact ? 'h-9 w-9' : 'h-11 w-11'
        }`}
      >
        {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 translate-x-[1px]" />}
      </button>
      {!compact && (
        <span className="text-sm font-medium text-amber-300">Notatka głosowa</span>
      )}
      {error && <span className="text-xs text-red-400">Nie udało się odtworzyć</span>}
      {url && (
        <audio
          ref={audioRef}
          src={url}
          onEnded={() => setPlaying(false)}
          onPause={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
          className="hidden"
        />
      )}
    </div>
  );
}
