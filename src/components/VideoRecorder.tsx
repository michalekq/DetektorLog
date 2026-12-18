import { useRef, useState } from 'react';
import { Clapperboard, Camera, Square, X } from 'lucide-react';
import { putBlob } from '@/lib/db';
import { useSettings } from '@/lib/i18n';

const MAX_VIDEO_MS = 60000;

interface VideoRecorderProps {
  videoId?: string;
  videoSeconds?: number;
  onSaved: (id: string, seconds: number) => void;
  onRemoved: () => void;
  onError: (msg: string) => void;
}

/** PRO feature: records or picks a short video (max 60 s) for a find. */
export function VideoRecorder({
  videoId,
  videoSeconds,
  onSaved,
  onRemoved,
  onError,
}: VideoRecorderProps) {
  const { t } = useSettings();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tooLong, setTooLong] = useState(false);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // seconds read inside rec.onstop must be current, not the captured render value
  const secondsRef = useRef(0);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const saveBlob = async (blob: Blob, secs: number) => {
    setBusy(true);
    try {
      const id = `${Date.now().toString(36)}-v-${Math.random().toString(36).slice(2, 8)}`;
      await putBlob(id, blob);
      onSaved(id, secs);
    } catch {
      onError(t('add.audioError'));
    } finally {
      setBusy(false);
    }
  };

  const startRecording = async () => {
    onError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: true,
      });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'video/webm' });
        void saveBlob(blob, secondsRef.current);
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setSeconds(0);
      secondsRef.current = 0;
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => {
          const next = s + 1;
          secondsRef.current = next;
          if (next >= MAX_VIDEO_MS / 1000) {
            stopRecording();
            return MAX_VIDEO_MS / 1000;
          }
          return next;
        });
      }, 1000);
    } catch {
      onError(t('add.cameraDenied'));
    }
  };

  const stopRecording = () => {
    stopTimer();
    recorderRef.current?.stop();
    recorderRef.current = null;
    streamRef.current = null;
    setRecording(false);
  };

  const handleFile = async (file: File) => {
    onError('');
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    const duration = await new Promise<number>((resolve) => {
      probe.onloadedmetadata = () => resolve(probe.duration);
      probe.onerror = () => resolve(0);
      probe.src = url;
    });
    URL.revokeObjectURL(url);
    if (duration > MAX_VIDEO_MS / 1000 + 0.5) {
      setTooLong(true);
      return;
    }
    await saveBlob(file, Math.round(duration));
  };

  return (
    <div className="space-y-3">
      {recording ? (
        <div className="flex items-center justify-between rounded-xl border border-red-500/60 bg-ink-700 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="h-3 w-3 animate-pulse-dot rounded-full bg-red-500" />
            <span className="font-mono text-lg font-bold text-red-300">
              {String(seconds).padStart(2, '0')} / 60 s
            </span>
          </div>
          <button
            type="button"
            onClick={stopRecording}
            className="flex items-center gap-2 rounded-full bg-red-500 px-4 py-2 text-sm font-bold text-white"
          >
            <Square className="h-4 w-4" /> {t('add.stop')}
          </button>
        </div>
      ) : videoId ? (
        <div className="flex items-center justify-between rounded-xl border border-gold-600/50 bg-ink-700 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-gold-300">
            <Clapperboard className="h-4 w-4" />
            {t('add.videoSaved')}
            {videoSeconds ? ` • ${videoSeconds} s` : ''}
          </span>
          <button
            type="button"
            onClick={onRemoved}
            aria-label={t('col.delete')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-950/70 text-red-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={startRecording}
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-3 text-sm font-semibold text-neutral-100"
          >
            <Clapperboard className="h-5 w-5 text-gold-400" /> {t('add.recordVideo')}
          </button>
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-3 text-sm font-semibold text-neutral-100"
          >
            <Camera className="h-5 w-5 text-gold-400" /> {t('add.videoCamera')}
          </button>
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-3 text-sm font-semibold text-neutral-100"
          >
            <Clapperboard className="h-5 w-5 text-gold-400" /> {t('add.gallery')}
          </button>
          <input
            ref={galleryRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <input
            ref={cameraRef}
            type="file"
            accept="video/*"
            capture="environment"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </div>
      )}

      {tooLong && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 p-6 backdrop-blur-md"
          role="dialog"
          aria-modal
        >
          <div className="w-full max-w-xs rounded-2xl border border-red-500/70 bg-ink-900 p-5 text-center shadow-2xl animate-fade-up">
            <Clapperboard className="mx-auto h-8 w-8 text-gold-400" />
            <p className="mt-3 text-sm font-semibold leading-relaxed text-neutral-100">
              {t('add.videoTooLong')}
            </p>
            <button
              type="button"
              onClick={() => setTooLong(false)}
              className="mt-4 w-full rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-sm font-extrabold text-ink-950 transition active:scale-95"
            >
              {t('add.ok')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
