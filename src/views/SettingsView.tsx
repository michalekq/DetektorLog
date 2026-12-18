import { useState } from 'react';
import {
  Database,
  Download,
  Cog as GearIcon,
  GraduationCap,
  Languages,
  Plus,
  Scale,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { useSettings, type Lang } from '@/lib/i18n';
import { AccountModal, AccountRow } from '@/components/AccountModal';
import { LegalDocsSection } from '@/components/LegalGate';
import { GuideModal } from '@/components/GuideModal';
import { buildBackup, downloadBackup, restoreBackup } from '@/lib/backup';
import {
  addGear,
  gearLabel,
  loadGear,
  removeGear,
  type Gear,
} from '@/lib/gear';

export function SettingsView() {
  const { t, lang, setLang } = useSettings();
  const [accountOpen, setAccountOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');

  const [gearList, setGearList] = useState<Gear[]>(() => loadGear());
  const [det, setDet] = useState('');
  const [coil, setCoil] = useState('');

  const doExport = async () => {
    setBackupBusy(true);
    setBackupMsg('');
    try {
      downloadBackup(await buildBackup());
      setBackupMsg(t('backup.exported'));
    } catch {
      setBackupMsg(t('backup.error'));
    } finally {
      setBackupBusy(false);
    }
  };

  const doImport = async (file: File) => {
    setBackupBusy(true);
    setBackupMsg('');
    try {
      const n = await restoreBackup(file);
      setBackupMsg(t('backup.done').replace('{n}', String(n)));
    } catch {
      setBackupMsg(t('backup.error'));
    } finally {
      setBackupBusy(false);
    }
  };

  const pickFile = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (f) void doImport(f);
    };
    input.click();
  };

  const LANGS: { code: Lang; label: string }[] = [
    { code: 'pl', label: 'Polski' },
    { code: 'en', label: 'English' },
    { code: 'en-US', label: 'English (US)' },
    { code: 'de', label: 'Deutsch' },
    { code: 'uk', label: 'Українська' },
  ];

  return (
    <div className="space-y-4 pb-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">{t('settings.title')}</h1>

      {/* Language */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <Languages className="h-4 w-4" /> {t('welcome.language')}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {LANGS.map(({ code, label }) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              className={`rounded-xl border py-2.5 text-sm font-bold transition active:scale-95 ${
                lang === code
                  ? 'border-gold-500 bg-gold-500/15 text-gold-300'
                  : 'border-ink-600 bg-ink-800 text-neutral-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Account & subscription */}
      <section className="space-y-2 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <UserRound className="h-4 w-4" /> {t('settings.account')}
        </h2>
        <AccountRow onOpen={() => setAccountOpen(true)} />
        <p className="text-[11px] leading-snug text-neutral-400">{t('auth.cloudOnly')}</p>
      </section>

      {/* Backup / restore */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <Database className="h-4 w-4" /> {t('settings.backup')}
        </h2>
        <p className="text-xs text-neutral-400">{t('backup.desc')}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={doExport}
            disabled={backupBusy}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-2.5 text-sm font-extrabold text-ink-950 disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> {t('backup.export')}
          </button>
          <button
            type="button"
            onClick={pickFile}
            disabled={backupBusy}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-ink-600 bg-ink-700 py-2.5 text-sm font-extrabold text-neutral-100 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" /> {t('backup.import')}
          </button>
        </div>
        {backupMsg && (
          <p className="text-[11px] font-semibold leading-snug text-moss-400">{backupMsg}</p>
        )}
      </section>

      {/* Gear profiles */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <GearIcon className="h-4 w-4" /> {t('equip.title')}
        </h2>
        {gearList.length === 0 ? (
          <p className="text-xs text-neutral-400">{t('equip.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {gearList.map((g) => (
              <li
                key={g.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-ink-600 bg-ink-700/60 px-3 py-2.5"
              >
                <span className="min-w-0 truncate text-sm font-bold text-neutral-100">
                  {gearLabel(g)}
                </span>
                <button
                  type="button"
                  aria-label={t('equip.delete')}
                  onClick={() => {
                    removeGear(g.id);
                    setGearList(loadGear());
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/20 text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-2">
          <input
            value={det}
            onChange={(e) => setDet(e.target.value)}
            placeholder={t('equip.detectorPh')}
            className="rounded-xl border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
          />
          <input
            value={coil}
            onChange={(e) => setCoil(e.target.value)}
            placeholder={t('equip.coilPh')}
            className="rounded-xl border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (!det.trim() || !coil.trim()) return;
            addGear(det, coil);
            setGearList(loadGear());
            setDet('');
            setCoil('');
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-gold-600/50 bg-ink-700 py-2.5 text-sm font-extrabold text-gold-300"
        >
          <Plus className="h-4 w-4" /> {t('equip.add')}
        </button>
      </section>

      {/* Guide */}
      <button
        type="button"
        onClick={() => setGuideOpen(true)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 text-left"
      >
        <span className="flex items-center gap-2.5">
          <GraduationCap className="h-5 w-5 text-gold-400" />
          <span className="text-sm font-bold text-neutral-100">{t('guide.open')}</span>
        </span>
      </button>

      {/* Legal documents */}
      <section className="space-y-2 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <Scale className="h-4 w-4" /> {t('settings.docs')}
        </h2>
        <LegalDocsSection />
      </section>

      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
      {guideOpen && <GuideModal onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
