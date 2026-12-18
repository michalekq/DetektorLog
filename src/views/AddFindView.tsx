import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crosshair,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import {
  CATEGORIES,
  TERRAINS,
  categoryName,
  metalFromVdi,
  metalExamples,
  terrainName,
  type Category,
  type FindItem,
  type Terrain,
} from '@/types';
import { putBlob, getObjectUrl } from '@/lib/db';
import { getCurrentPosition, type GeoPosition } from '@/lib/geo';
import { FieldWidget, PrivacyLock, ProLockIcon } from '@/components/TopBar';
import { VdiSlider } from '@/components/VdiSlider';
import { VideoRecorder } from '@/components/VideoRecorder';
import { SpeechDictation } from '@/components/SpeechDictation';
import { useLicense } from '@/lib/useLicense';
import { useSettings } from '@/lib/i18n';
import {
  addGear,
  gearLabel,
  loadActiveGearId,
  loadGear,
  saveActiveGearId,
  type Gear,
} from '@/lib/gear';

const MAX_VIDEO_S = 60;

interface AddFindViewProps {
  onAdd: (item: FindItem) => void;
  photosUsed: number;
  photoLimit: number | null;
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AddFindView({ onAdd, photosUsed, photoLimit }: AddFindViewProps) {
  const { t, lang } = useSettings();
  const { hasFeature, openPricing } = useLicense();
  const videoAllowed = hasFeature('video');
  const quotaFull = photoLimit != null && photosUsed >= photoLimit;

  const [videoId, setVideoId] = useState<string | undefined>();
  const [videoSeconds, setVideoSeconds] = useState<number | undefined>();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('Moneta');
  const [vdi, setVdi] = useState(50);
  const [depth, setDepth] = useState(10);
  const [terrain, setTerrain] = useState<Terrain>('Pole');
  const [note, setNote] = useState('');
  const [photoId, setPhotoId] = useState<string | undefined>();
  const [audioId, setAudioId] = useState<string | undefined>();
  const [audioSeconds, setAudioSeconds] = useState<number | undefined>();
  const [gps, setGps] = useState<GeoPosition | null>(null);
  const [gearList, setGearList] = useState<Gear[]>(() => loadGear());
  const [gearId, setGearId] = useState<string | undefined>(() => loadActiveGearId() ?? undefined);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const metal = metalFromVdi(vdi);

  const handlePhoto = async (file: File) => {
    if (quotaFull) {
      openPricing(t('add.limit'));
      return;
    }
    try {
      const id = newId();
      await putBlob(id, file);
      setPhotoId(id);
    } catch {
      setError(t('add.photoError'));
    }
  };

  const fetchGps = async () => {
    setGpsLoading(true);
    setGpsError(null);
    try {
      setGps(await getCurrentPosition());
    } catch (e) {
      setGpsError(e instanceof Error ? e.message : t('add.gpsError'));
    } finally {
      setGpsLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setCategory('Moneta');
    setVdi(50);
    setDepth(10);
    setTerrain('Pole');
    setNote('');
    setPhotoId(undefined);
    setAudioId(undefined);
    setAudioSeconds(undefined);
    setVideoId(undefined);
    setVideoSeconds(undefined);
    setGps(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (quotaFull) {
      openPricing(t('add.limit'));
      return;
    }
    if (!name.trim()) {
      setError(t('add.nameRequired'));
      return;
    }
    const now = new Date().toISOString();
    const item: FindItem = {
      id: newId(),
      name: name.trim(),
      category,
      vdi,
      depthCm: depth,
      terrain,
      note: note.trim(),
      photoId,
      audioId,
      audioDuration: audioSeconds,
      videoId,
      lat: gps?.lat,
      lon: gps?.lon,
      gearId,
      createdAt: now,
      updatedAt: now,
    };
    onAdd(item);
    resetForm();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-6">
      <PrivacyLock />
      <FieldWidget />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">{t('add.title')}</h1>
        {photoLimit != null && (
          <span
            className={`shrink-0 rounded-xl border px-3 py-2 text-sm font-bold ${
              quotaFull
                ? 'border-red-500/60 bg-red-500/10 text-red-300'
                : 'border-ink-600 bg-ink-800 text-neutral-100'
            }`}
          >
            {t('add.photoQuota')}: {photosUsed} / {photoLimit}
          </span>
        )}
      </div>

      {quotaFull && (
        <div className="rounded-xl border border-gold-500/50 bg-gold-500/10 p-4">
          <p className="text-sm font-semibold text-gold-300">{t('add.photoLimitFull')}</p>
          <button
            type="button"
            onClick={() => openPricing()}
            className="mt-2.5 w-full rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-sm font-extrabold text-ink-950"
          >
            {t('plan.unlock')}
          </button>
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-moss-500 bg-moss-600/20 px-3 py-2.5 text-sm font-semibold text-moss-500">
          <Check className="h-5 w-5" /> {t('add.saved')}
        </div>
      )}

      {/* Photo */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gold-400">{t('add.photo')}</h2>
        {photoId ? (
          <div className="relative overflow-hidden rounded-xl">
            <PhotoPreview photoId={photoId} />
            <button
              type="button"
              onClick={() => setPhotoId(undefined)}
              aria-label={t('col.delete')}
              className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-ink-950/80 text-red-400 backdrop-blur"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex flex-col items-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-4 text-sm font-semibold text-neutral-100 transition active:scale-[0.98]"
            >
              <Camera className="h-6 w-6 text-gold-400" /> {t('add.camera')}
            </button>
            <button
              type="button"
              onClick={() => galleryRef.current?.click()}
              className="flex flex-col items-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-4 text-sm font-semibold text-neutral-100 transition active:scale-[0.98]"
            >
              <ImageIcon className="h-6 w-6 text-gold-400" /> {t('add.gallery')}
            </button>
          </div>
        )}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handlePhoto(e.target.files[0])}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handlePhoto(e.target.files[0])}
        />
      </section>

      {/* Voice note — live speech-to-text, appended to the note field */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gold-400">{t('add.voice')}</h2>
        <SpeechDictation
          label={recording ? t('add.dictating') : t('add.record')}
          stopLabel={t('add.stop')}
          unsupportedText={t('add.speechUnsupported')}
          onError={setError}
          onText={(chunk) => {
            setNote((prev) => (prev ? `${prev} ${chunk.trim()}` : chunk.trim()));
            setRecording(true);
          }}
        />
        {recording && (
          <p className="text-[11px] text-neutral-400">{t('add.dictating')}</p>
        )}
      </section>

      {/* Video (PRO / PRO+) */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gold-400">
          {t('add.video')}
          {!videoAllowed && <ProLockIcon className="ml-2 align-middle" />}
        </h2>
        {videoAllowed ? (
          <VideoRecorder
            videoId={videoId}
            videoSeconds={videoSeconds}
            onSaved={(id, secs) => {
              setVideoId(id);
              setVideoSeconds(secs);
            }}
            onRemoved={() => {
              setVideoId(undefined);
              setVideoSeconds(undefined);
            }}
            onError={(msg) => setError(msg || null)}
          />
        ) : (
          <button
            type="button"
            onClick={() => openPricing(t('add.videoPro'))}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-ink-600 bg-ink-700 py-3.5 text-sm font-semibold text-neutral-100"
          >
            {t('add.recordVideo')}
          </button>
        )}
      </section>

      {/* Name + category */}
      <section className="space-y-4 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gold-400">{t('add.category')}</h2>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('add.name')}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('add.namePh')}
            className="w-full rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-3 text-base text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
          />
        </label>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('add.category')}</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
                  category === c
                    ? 'bg-gold-500 text-ink-950'
                    : 'border border-ink-600 bg-ink-700 text-neutral-200'
                }`}
              >
                {categoryName(c, lang)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Signal + terrain */}
      <section className="space-y-4 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gold-400">{t('add.signal')}</h2>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-sm font-medium text-neutral-300">{t('add.vdi')}</span>
            <span className="font-mono text-lg font-bold text-gold-400">{vdi}</span>
          </div>
          <VdiSlider value={vdi} onChange={setVdi} />
          <div
            className="mt-3 rounded-xl border px-3 py-2"
            style={{ borderColor: `${metal.color}55`, backgroundColor: `${metal.color}14` }}
          >
            <p className="text-sm font-bold" style={{ color: metal.color }}>
              {metal.label}
            </p>
            <p className="text-[11px] text-neutral-400">{metalExamples(vdi, lang)}</p>
          </div>
        </div>
        <label className="block">
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="text-sm font-medium text-neutral-300">{t('add.depth')}</span>
            <span className="font-mono text-lg font-bold text-gold-400">{depth} cm</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            className="w-full accent-moss-500"
            aria-label={t('add.depth')}
          />
        </label>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('add.terrain')}</span>
          <div className="grid grid-cols-3 gap-2">
            {TERRAINS.map((ter) => (
              <button
                key={ter}
                type="button"
                onClick={() => setTerrain(ter)}
                className={`rounded-xl py-2.5 text-sm font-bold transition active:scale-95 ${
                  terrain === ter
                    ? 'bg-moss-600 text-white'
                    : 'border border-ink-600 bg-ink-700 text-neutral-200'
                }`}
              >
                {terrainName(ter, lang)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* GPS + date */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <h2 className="text-xs font-bold uppercase tracking-wider text-gold-400">{t('add.gps')}</h2>
        <button
          type="button"
          onClick={fetchGps}
          disabled={gpsLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3.5 text-sm font-extrabold text-ink-950 shadow-lg shadow-gold-500/20 transition active:scale-[0.98] disabled:opacity-50"
        >
          <Crosshair className={`h-5 w-5 ${gpsLoading ? 'animate-spin' : ''}`} />
          {gpsLoading ? t('add.locating') : t('add.getGps')}
        </button>
        {gps && (
          <div className="rounded-xl border border-moss-600 bg-ink-700 px-3.5 py-3">
            <p className="font-mono text-sm font-semibold text-moss-500">
              {gps.lat.toFixed(5)}, {gps.lon.toFixed(5)}
            </p>
            <p className="mt-0.5 text-xs text-neutral-400">
              {t('add.accuracy')}: ±{Math.round(gps.accuracy)} m
            </p>
          </div>
        )}
        {gpsError && (
          <p className="rounded-xl border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
            {gpsError}
          </p>
        )}
        <p className="text-xs text-neutral-400">{t('add.autoTime')}</p>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('equip.choose')}</span>
          {gearList.length === 0 ? (
            <p className="text-xs text-neutral-500">{t('equip.empty')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setGearId(undefined);
                  saveActiveGearId(null);
                }}
                className={`rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                  gearId == null
                    ? 'bg-moss-600 text-white'
                    : 'border border-ink-600 bg-ink-700 text-neutral-200'
                }`}
              >
                {t('equip.none')}
              </button>
              {gearList.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGearId(g.id);
                    saveActiveGearId(g.id);
                  }}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                    gearId === g.id
                      ? 'bg-moss-600 text-white'
                      : 'border border-ink-600 bg-ink-700 text-neutral-200'
                  }`}
                >
                  {gearLabel(g)}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Note */}
      <section className="rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 backdrop-blur">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gold-400">
            {t('add.note')}
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder={t('add.notePh')}
            className="w-full resize-none rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-3 text-base text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
          />
        </label>
      </section>

      {error && (
        <p className="rounded-xl border border-red-500/50 bg-red-500/10 px-3.5 py-2.5 text-sm font-medium text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-moss-600 py-4 text-base font-extrabold text-white shadow-lg shadow-moss-600/30 transition active:scale-[0.98]"
      >
        <Check className="h-5 w-5" /> {t('add.save')}
      </button>
    </form>
  );
}

function PhotoPreview({ photoId }: { photoId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    getObjectUrl(photoId).then((u) => {
      if (u) {
        objectUrl = u;
        setUrl(u);
      }
    });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photoId]);
  if (!url) return <div className="h-40 animate-pulse rounded-xl bg-ink-700" />;
  return <img src={url} alt="Podgląd znaleziska" className="h-40 w-full rounded-xl object-cover" />;
}
