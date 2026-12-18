import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, Square, Trash2, Video } from 'lucide-react';
import { getObjectUrl, putBlob } from '@/lib/db';

interface VideoRecorderProps {
  videoId?: string;
  labels: {
    title: string;
    record: string;
    gallery: string;
    start: string;
    stop: string;
    recording: string;
    remove: string;
    unsupported: string;
    saved: string;
  };
  onChange: (id: string | undefined) => void;
  onError: (message: string) => void;
  onRequestAccess: () => boolean;
}

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function VideoRecorder({
  videoId,
  labels,
  onChange,
  onError,
  onRequestAccess,
}: VideoRecorderProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    streamRef.current = stream;
    if (previewRef.current) previewRef.current.srcObject = stream;
  }, [stream]);

  useEffect(() => {
    cameraInputRef.current?.setAttribute('capture', 'camcorder');
  }, []);

  useEffect(() => {
    let objectUrl: string | null = null;
    if (!videoId) {
      setPreviewUrl(null);
      return undefined;
    }
    void getObjectUrl(videoId).then((url) => {
      if (url) {
        objectUrl = url;
        setPreviewUrl(url);
      }
    });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [videoId]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  };

  const saveVideo = async (blob: Blob) => {
    setBusy(true);
    try {
      const id = newId();
      await putBlob(id, blob);
      onChange(id);
    } catch {
      onError(labels.unsupported);
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async () => {
    if (!onRequestAccess()) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: true,
      });
      setStream(nextStream);
      onError('');
    } catch {
      cameraInputRef.current?.click();
    }
  };

  const startRecording = () => {
    if (!stream || typeof MediaRecorder === 'undefined') return;
    const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']
      .find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
      void saveVideo(blob);
      setRecording(false);
      stopStream();
    };
    recorder.onerror = () => {
      setRecording(false);
      stopStream();
      onError(labels.unsupported);
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const handleFile = (file: File | undefined) => {
    if (file) void saveVideo(file);
  };

  return (
    <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
        <Video className="h-4 w-4" /> {labels.title}
      </h2>
      <input
        ref={cameraInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {stream ? (
        <div className="space-y-2">
          <video ref={previewRef} autoPlay muted playsInline className="h-48 w-full rounded-xl bg-black object-cover" />
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={busy}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold transition active:scale-[0.98] ${
              recording ? 'bg-red-600 text-white' : 'bg-moss-600 text-white'
            } disabled:opacity-50`}
          >
            {recording ? <Square className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
            {recording ? labels.stop : labels.start}
          </button>
          {recording && <p className="text-center text-xs font-semibold text-red-300">{labels.recording}</p>}
        </div>
      ) : videoId && previewUrl ? (
        <div className="relative overflow-hidden rounded-xl">
          <video src={previewUrl} controls className="max-h-64 w-full rounded-xl bg-black" />
          <div className="mt-2 flex items-center gap-2 text-xs font-semibold text-moss-400">
            <Check className="h-4 w-4" /> {labels.saved}
          </div>
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label={labels.remove}
            className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-ink-950/80 text-red-400 backdrop-blur"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void startCamera()}
            disabled={busy}
            className="flex flex-col items-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-4 text-sm font-semibold text-neutral-100 transition active:scale-[0.98] disabled:opacity-50"
          >
            <Camera className="h-6 w-6 text-gold-400" /> {labels.record}
          </button>
          <button
            type="button"
            onClick={() => {
              if (onRequestAccess()) galleryInputRef.current?.click();
            }}
            disabled={busy}
            className="flex flex-col items-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-4 text-sm font-semibold text-neutral-100 transition active:scale-[0.98] disabled:opacity-50"
          >
            <ImageIcon className="h-6 w-6 text-gold-400" /> {labels.gallery}
          </button>
        </div>
      )}
    </section>
  );
}
