import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, Gift, Search, Signal } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_META,
  categoryName,
  metalFromVdi,
  terrainName,
  type Category,
  type FindItem,
  type Lang,
} from '@/types';
import { FindPhoto } from '@/components/FindPhoto';
import { VoiceNotePlayer } from '@/components/VoiceNotePlayer';
import { PrivacyLock, PlanCounter, ProLockIcon } from '@/components/TopBar';
import { FieldWidget } from '@/components/TopBar';
import { useLicense } from '@/lib/useLicense';
import { generatePostcard, resolvePhotoUrl } from '@/lib/postcard';
import { getObjectUrl } from '@/lib/db';
import { useSettings } from '@/lib/i18n';

interface CollectionViewProps {
  finds: FindItem[];
  onDelete: (id: string) => void;
  onUpdate: (item: FindItem) => void;
}

const dateFormatter = new Intl.DateTimeFormat('pl-PL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function CollectionView({ finds, onDelete, onUpdate }: CollectionViewProps) {
  const { t, lang } = useSettings();
  const { hasFeature, openPricing } = useLicense();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Category | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [postcardUrl, setPostcardUrl] = useState<string | null>(null);
  const [postcardBusy, setPostcardBusy] = useState(false);
  const postcardAllowed = hasFeature('postcard');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return finds
      .filter((f) => (filter ? f.category === filter : true))
      .filter((f) =>
        q ? f.name.toLowerCase().includes(q) || f.note.toLowerCase().includes(q) : true
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [finds, query, filter]);

  const active = openId ? finds.find((f) => f.id === openId) ?? null : null;

  const handlePostcard = async (item: FindItem) => {
    if (!postcardAllowed) {
      openPricing(t('col.postcardPro'));
      return;
    }
    setPostcardBusy(true);
    try {
      const photoUrl = await resolvePhotoUrl(item);
      const url = await generatePostcard(
        item,
        photoUrl,
        lang as Lang,
        t('postcard.footer'),
        t('postcard.subtitle')
      );
      setPostcardUrl(url);
    } catch {
      // button re-enables
    } finally {
      setPostcardBusy(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <PrivacyLock />
      <FieldWidget />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">{t('col.title')}</h1>
        <PlanCounter />
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('col.searchPh')}
          className="w-full rounded-xl border border-ink-600 bg-ink-800 py-3 pl-11 pr-4 text-base text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <FilterChip label={t('col.all')} active={filter === null} onClick={() => setFilter(null)} />
        {CATEGORIES.map((c) => (
          <FilterChip
            key={c}
            label={categoryName(c, lang as Lang)}
            active={filter === c}
            onClick={() => setFilter(filter === c ? null : c)}
          />
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-600 py-12 text-center">
          <p className="font-semibold text-neutral-300">{t('col.none')}</p>
          <p className="mt-1 text-sm text-neutral-500">
            {finds.length === 0 ? t('col.addFirst') : t('col.noneHint')}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((f) => {
            const metal = metalFromVdi(f.vdi, lang as Lang);
            return (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(f.id)}
                  className="flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border border-ink-600/60 bg-ink-800/70 text-left shadow backdrop-blur transition active:scale-[0.99]"
                >
                  <FindPhoto
                    findId={f.id}
                    photoId={f.photoId}
                    className="h-24 w-24 shrink-0 object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-2 pr-2">
                    <div className="flex items-center gap-2">
                      <span>{CATEGORY_META[f.category].icon}</span>
                      <span className="truncate text-base font-bold text-neutral-50">{f.name}</span>
                    </div>
                    <span className="text-xs text-neutral-400">
                      {dateFormatter.format(new Date(f.createdAt))}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-gold-500/20 px-2 py-0.5 font-mono text-xs font-bold text-gold-300">
                        VDI {f.vdi}
                      </span>
                      <span
                        className="truncate rounded-md px-2 py-0.5 text-xs font-semibold"
                        style={{ backgroundColor: `${metal.color}1f`, color: metal.color }}
                      >
                        {metal.label.split(' / ')[0]}
                      </span>
                      <VoiceNotePlayer audioId={f.audioId} compact />
                    </div>
                  </div>
                  <div className="flex items-center pr-3">
                    <ChevronRight className="h-5 w-5 text-neutral-500" />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {active && (
        <DetailDrawer
          item={active}
          onClose={() => setOpenId(null)}
          onDelete={() => {
            onDelete(active.id);
            setOpenId(null);
          }}
          onUpdate={(item) => {
            onUpdate(item);
            setOpenId(null);
          }}
          onPostcard={() => handlePostcard(active)}
          postcardBusy={postcardBusy}
          postcardAllowed={postcardAllowed}
        />
      )}

      {postcardUrl && (
        <PostcardModal
          url={postcardUrl}
          watermark={false}
          onClose={() => setPostcardUrl(null)}
        />
      )}
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition active:scale-95 ${
        active
          ? 'bg-gold-500 text-ink-950'
          : 'border border-ink-600 bg-ink-800 text-neutral-200'
      }`}
    >
      {label}
    </button>
  );
}

function PostcardModal({
  url,
  watermark,
  onClose,
}: {
  url: string;
  watermark: boolean;
  onClose: () => void;
}) {
  const { t } = useSettings();
  const download = () => {
    const a = document.createElement('a');
    a.href = url;
    a.download = 'detektorlog-pocztowka.png';
    a.click();
  };
  return (
    <div className="fixed inset-0 z-[1500] flex items-center justify-center p-4" role="dialog" aria-modal>
      <button
        type="button"
        aria-label={t('col.close')}
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />
      <div className="relative w-full max-w-sm rounded-2xl border border-gold-500/50 bg-ink-900 p-4 animate-fade-up">
        <img src={url} alt="Pocztówka" className="w-full rounded-xl" />
        {watermark && (
          <p className="mt-2 text-center text-xs text-neutral-400">{t('col.watermarkFree')}</p>
        )}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={download}
            className="flex-1 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3 text-sm font-extrabold text-ink-950"
          >
            {t('col.get')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-ink-600 bg-ink-800 px-4 py-3 text-sm font-bold text-neutral-200"
          >
            {t('col.close')}
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailDrawer({
  item,
  onClose,
  onDelete,
  onUpdate,
  onPostcard,
  postcardBusy,
  postcardAllowed,
}: {
  item: FindItem;
  onClose: () => void;
  onDelete: () => void;
  onUpdate: (item: FindItem) => void;
  onPostcard: () => void;
  postcardBusy: boolean;
  postcardAllowed: boolean;
}) {
  const { t, lang } = useSettings();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState<Category>(item.category);
  const [vdi, setVdi] = useState(item.vdi);
  const [depth, setDepth] = useState(item.depthCm);
  const [terrain, setTerrain] = useState(item.terrain);
  const [note, setNote] = useState(item.note);
  const metal = metalFromVdi(item.vdi, lang as Lang);

  const save = () => {
    onUpdate({
      ...item,
      name: name.trim() || item.name,
      category,
      vdi,
      depthCm: depth,
      terrain,
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-end justify-center" role="dialog" aria-modal>
      <button
        type="button"
        aria-label={t('col.close')}
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
      />
      <div className="relative max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t-2 border-gold-500/60 bg-ink-900 p-5 pb-8 animate-fade-up">
        <div className="sticky -top-5 -mx-5 -mt-5 z-10 flex items-center justify-between bg-ink-900 px-5 pb-3 pt-4">
          <h2 className="text-lg font-extrabold text-neutral-50">
            {editing ? t('col.editTitle') : t('col.details')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('col.close')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-700 text-neutral-200"
          >
            <ChevronRight className="h-5 w-5 rotate-90" />
          </button>
        </div>

        {editing ? (
          <div className="space-y-4 pt-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('col.name')}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-base text-neutral-100 outline-none focus:border-gold-500"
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
                    className={`rounded-full px-4 py-2 text-sm font-bold ${
                      category === c
                        ? 'bg-gold-500 text-ink-950'
                        : 'border border-ink-600 bg-ink-700 text-neutral-200'
                    }`}
                  >
                    {categoryName(c, lang as Lang)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-sm font-medium text-neutral-300">VDI</span>
                <span className="font-mono font-bold text-gold-400">{vdi}</span>
              </div>
              <input
                type="range"
                min={0}
                max={99}
                value={vdi}
                onChange={(e) => setVdi(Number(e.target.value))}
                className="w-full accent-gold-500"
              />
              <p className="mt-1 text-xs font-semibold" style={{ color: metalFromVdi(vdi, lang as Lang).color }}>
                {metalFromVdi(vdi, lang as Lang).label}
              </p>
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-sm font-medium text-neutral-300">{t('col.depth')}</span>
                <span className="font-mono font-bold text-gold-400">{depth} cm</span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                className="w-full accent-moss-500"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('col.terrain')}</span>
              <div className="grid grid-cols-3 gap-2">
                {(['Pole', 'Las', 'Łąka'] as const).map((ter) => (
                  <button
                    key={ter}
                    type="button"
                    onClick={() => setTerrain(ter)}
                    className={`rounded-xl py-2.5 text-sm font-bold ${
                      terrain === ter
                        ? 'bg-moss-600 text-white'
                        : 'border border-ink-600 bg-ink-700 text-neutral-200'
                    }`}
                  >
                    {terrainName(ter, lang as Lang)}
                  </button>
                ))}
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-neutral-300">{t('col.note')}</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-ink-600 bg-ink-800 px-3.5 py-3 text-base text-neutral-100 outline-none focus:border-gold-500"
              />
            </label>
            <button
              type="button"
              onClick={save}
              className="w-full rounded-xl bg-gold-500 py-3.5 text-base font-extrabold text-ink-950 transition active:scale-[0.98]"
            >
              {t('col.saveChanges')}
            </button>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <FindPhoto
              findId={item.id}
              photoId={item.photoId}
              className="h-52 w-full rounded-2xl object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">{CATEGORY_META[item.category].icon}</span>
                <h3 className="text-xl font-extrabold text-neutral-50">{item.name}</h3>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-400">
                <CalendarDays className="h-4 w-4" />
                {dateFormatter.format(new Date(item.createdAt))}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  <Signal className="h-3.5 w-3.5" /> VDI
                </p>
                <p className="mt-0.5 font-mono text-2xl font-extrabold text-gold-400">{item.vdi}</p>
                <p className="text-[11px] font-semibold" style={{ color: metal.color }}>
                  {metal.label}
                </p>
              </div>
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('col.depth')}
                </p>
                <p className="mt-0.5 font-mono text-2xl font-extrabold text-gold-400">
                  {item.depthCm} cm
                </p>
              </div>
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('add.category')}
                </p>
                <p className="mt-0.5 font-bold text-neutral-100">{categoryName(item.category, lang as Lang)}</p>
              </div>
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('col.terrain')}
                </p>
                <p className="mt-0.5 font-bold text-neutral-100">{terrainName(item.terrain, lang as Lang)}</p>
              </div>
            </div>
            {item.note && (
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('col.note')}
                </p>
                <p className="mt-1 leading-relaxed text-neutral-200">{item.note}</p>
              </div>
            )}
            {item.audioId && (
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('col.recording')}
                </p>
                <VoiceNotePlayer audioId={item.audioId} />
              </div>
            )}
            {item.videoId && (
              <div className="rounded-xl border border-ink-600/60 bg-ink-800 p-3.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('col.film')}
                </p>
                <DetailVideo videoId={item.videoId} />
              </div>
            )}
            {item.lat != null && item.lon != null && (
              <div className="rounded-xl border border-moss-600/50 bg-ink-800 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
                  {t('col.location')}
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-moss-500">
                  {item.lat.toFixed(5)}, {item.lon.toFixed(5)}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={onPostcard}
              disabled={postcardBusy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl border py-3.5 text-base font-extrabold transition active:scale-[0.98] disabled:opacity-50 ${
                postcardAllowed
                  ? 'border-gold-500 bg-gold-500/10 text-gold-300'
                  : 'border-ink-600 bg-ink-800 text-neutral-300'
              }`}
            >
              <Gift className="h-5 w-5" />
              {postcardBusy ? t('col.postcardBusy') : t('col.postcard')}
              {!postcardAllowed && <ProLockIcon />}
            </button>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex-1 rounded-xl bg-gold-500 py-3.5 text-base font-extrabold text-ink-950 transition active:scale-[0.98]"
              >
                {t('col.edit')}
              </button>
              {confirmDelete ? (
                <button
                  type="button"
                  onClick={onDelete}
                  className="flex-1 rounded-xl bg-red-600 py-3.5 text-base font-extrabold text-white"
                >
                  {t('col.confirmDelete')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label={t('col.delete')}
                  className="flex items-center justify-center rounded-xl border border-red-500/60 px-4 text-red-400"
                >
                  {t('col.delete')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailVideo({ videoId }: { videoId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    getObjectUrl(videoId).then((u) => {
      if (u) {
        objectUrl = u;
        setUrl(u);
      }
    });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [videoId]);
  if (!url) return <div className="h-40 animate-pulse rounded-xl bg-ink-700" />;
  return <video src={url} controls className="w-full rounded-xl" />;
}
