import { useRef, useState } from 'react';
import jsPDF from 'jspdf';
import { Database, Download, FileText, Hammer, ScrollText, Upload } from 'lucide-react';
import { useLicense } from '@/lib/useLicense';
import { useSettings } from '@/lib/i18n';
import { ProLockIcon, PrivacyLock } from '@/components/TopBar';
import { buildBackup, downloadBackup, restoreBackup } from '@/lib/backup';

const CONSERVATION = [
  { titleKey: 'conserve.copper', bodyKey: 'conserve.copperSteps' },
  { titleKey: 'conserve.silver', bodyKey: 'conserve.silverSteps' },
  { titleKey: 'conserve.iron', bodyKey: 'conserve.ironSteps' },
  { titleKey: 'conserve.zinc', bodyKey: 'conserve.zincSteps' },
] as const;

/** Polish characters in jsPDF's built-in Helvetica fail; embed a UTF-8-capable font. */
let robloxFontCache: string | null | undefined;

async function loadPolishFont(doc: jsPDF): Promise<void> {
  if (robloxFontCache !== undefined) {
    if (robloxFontCache) {
      doc.addFileToVFS('Roboto-Regular.ttf', robloxFontCache);
      doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
      doc.setFont('Roboto', 'normal');
    }
    return;
  }
  try {
    const resp = await fetch(
      'https://cdn.jsdelivr.net/npm/roboto-font@0.1.0/fonts/Roboto/roboto-regular-webfont.ttf'
    );
    if (!resp.ok) throw new Error('font fetch failed');
    const buf = await resp.arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    robloxFontCache = btoa(binary);
    doc.addFileToVFS('Roboto-Regular.ttf', robloxFontCache);
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
    doc.setFont('Roboto', 'normal');
  } catch {
    robloxFontCache = null; // fall back to Helvetica (ASCII-safe output)
    doc.setFont('helvetica', 'normal');
  }
}

/** ASCII fallback: replace Polish diacritics when the embedded font fails to load. */
function dateLocale(lang: string): string {
  if (lang === 'de') return 'de-DE';
  if (lang === 'uk') return 'uk-UA';
  if (lang === 'en-US') return 'en-US';
  if (lang === 'en') return 'en-GB';
  return 'pl-PL';
}

function asciiSafe(text: string): string {
  if (robloxFontCache) return text;
  const map: Record<string, string> = {
    ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
    Ą: 'A', Ć: 'C', Ę: 'E', Ł: 'L', Ń: 'N', Ó: 'O', Ś: 'S', Ź: 'Z', Ż: 'Z',
  };
  return text.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => map[ch] ?? ch);
}

export function ToolsView() {
  const { hasFeature, openPricing } = useLicense();
  const { t, lang } = useSettings();
  const toolsAllowed = hasFeature('tools');

  const [wkzName, setWkzName] = useState('');
  const [wkzAddress, setWkzAddress] = useState('');
  const [wkzArea, setWkzArea] = useState('');
  const [consentName, setConsentName] = useState('');
  const [consentArea, setConsentArea] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState('');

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
      window.setTimeout(() => window.location.reload(), 1200);
    } catch {
      setBackupMsg(t('backup.error'));
      setBackupBusy(false);
    }
  };

  const guardProPlus = (fn: () => void) => {
    if (!toolsAllowed) {
      openPricing(t('tools.proplusOnly'));
      return;
    }
    fn();
  };

  const pdfHeader = async (doc: jsPDF, title: string) => {
    await loadPolishFont(doc);
    doc.setFillColor(15, 17, 21);
    doc.rect(0, 0, 210, 30, 'F');
    doc.setTextColor(212, 175, 55);
    doc.setFontSize(16);
    doc.text(asciiSafe('DetektorLog'), 14, 18);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text(asciiSafe(title), 60, 18);
    doc.setTextColor(30, 30, 30);
  };

  const generateWkz = () =>
    guardProPlus(async () => {
      const doc = new jsPDF();
      await pdfHeader(doc, t('tools.wkz'));
      doc.setFontSize(12);
      let y = 50;
      doc.text(asciiSafe(`${t('tools.fullName')}: ${wkzName || '________'}`), 14, y);
      y += 12;
      doc.text(asciiSafe(`${t('tools.address')}: ${wkzAddress || '________'}`), 14, y);
      y += 12;
      doc.text(asciiSafe(`${t('tools.area')}: ${wkzArea || '________'}`), 14, y);
      y += 20;
      doc.setFontSize(10);
      const body = doc.splitTextToSize(
        asciiSafe(t('tools.wkzBody')),
        180
      ) as string[];
      doc.text(body, 14, y);
      y += body.length * 5 + 20;
      doc.text(asciiSafe(`${t('tools.pdfDate')} ${new Date().toLocaleDateString(dateLocale(lang))}`), 14, y);
      doc.text(asciiSafe(`${t('tools.pdfSign')} ________________`), 120, y);
      doc.save(lang === 'pl' ? 'detektorlog-wniosek-wkz.pdf' : 'detektorlog-permit-application.pdf');
    });

  const generateConsent = () =>
    guardProPlus(async () => {
      const doc = new jsPDF();
      await pdfHeader(doc, t('tools.consent'));
      doc.setFontSize(12);
      let y = 50;
      doc.text(asciiSafe(`${t('tools.fullName')} (${t('tools.searcher')}): ${consentName || '________'}`), 14, y);
      y += 12;
      doc.text(asciiSafe(`${t('tools.area')}: ${consentArea || '________'}`), 14, y);
      y += 20;
      doc.setFontSize(10);
      const body = doc.splitTextToSize(
        asciiSafe(t('tools.consentBody')),
        180
      ) as string[];
      doc.text(body, 14, y);
      y += body.length * 5 + 20;
      doc.text(asciiSafe(`${t('tools.pdfDate')} ____________`), 14, y);
      doc.text(asciiSafe(`${t('tools.pdfOwnerSign')} ________________`), 100, y);
      doc.save(
        lang === 'pl'
          ? 'detektorlog-zgoda-wlasciciela.pdf'
          : 'detektorlog-landowner-permission.pdf'
      );
    });

  const docsLockedBanner = (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-center rounded-2xl bg-ink-950/60 pb-3 backdrop-blur-[1px]">
      <span className="pointer-events-none rounded-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 px-3 py-1 text-[11px] font-extrabold text-ink-950">
        {t('tools.lockedPreview')}
      </span>
    </div>
  );

  const docSection = (children: React.ReactNode) => (
    <div className="relative overflow-hidden rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
      {!toolsAllowed && docsLockedBanner}
      <div className={toolsAllowed ? '' : 'pointer-events-none select-none'} aria-hidden={!toolsAllowed}>
        {children}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PrivacyLock />
      <h1 className="text-2xl font-extrabold tracking-tight text-neutral-50">{t('tools.title')}</h1>

      {/* WKZ application (PRO+) — PL only; EN gets a Landowner Permission Form */}
      {lang === 'pl' ? (
        <>
          {docSection(
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
                <FileText className="h-4 w-4" /> {t('tools.wkz')} {!toolsAllowed && <ProLockIcon />}
              </h2>
              <p className="text-xs text-neutral-400">{t('tools.wkzDesc')}</p>
              <input
                value={wkzName}
                onChange={(e) => setWkzName(e.target.value)}
                placeholder={t('tools.fullName')}
                className="w-full rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
              />
              <input
                value={wkzAddress}
                onChange={(e) => setWkzAddress(e.target.value)}
                placeholder={t('tools.address')}
                className="w-full rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
              />
              <textarea
                value={wkzArea}
                onChange={(e) => setWkzArea(e.target.value)}
                rows={2}
                placeholder={t('tools.area')}
                className="w-full resize-none rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
              />
              <button
                type="button"
                onClick={generateWkz}
                className="w-full rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 py-3 text-sm font-extrabold text-ink-950"
              >
                {t('tools.generate')}
              </button>
            </div>
          )}

          {/* Owner consent (PRO+) */}
          {docSection(
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
                <ScrollText className="h-4 w-4" /> {t('tools.consent')} {!toolsAllowed && <ProLockIcon />}
              </h2>
              <p className="text-xs text-neutral-400">{t('tools.consentDesc')}</p>
              <input
                value={consentName}
                onChange={(e) => setConsentName(e.target.value)}
                placeholder={t('tools.fullName')}
                className="w-full rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
              />
              <textarea
                value={consentArea}
                onChange={(e) => setConsentArea(e.target.value)}
                rows={2}
                placeholder={t('tools.area')}
                className="w-full resize-none rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
              />
              <button
                type="button"
                onClick={generateConsent}
                className="w-full rounded-xl bg-moss-600 py-3 text-sm font-extrabold text-white"
              >
                {t('tools.generate')}
              </button>
            </div>
          )}
        </>
      ) : (
        docSection(
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
              <ScrollText className="h-4 w-4" /> {t('tools.landownerForm')} {!toolsAllowed && <ProLockIcon />}
            </h2>
            <p className="text-xs text-neutral-400">{t('tools.landownerDesc')}</p>
            <input
              value={consentName}
              onChange={(e) => setConsentName(e.target.value)}
              placeholder={t('tools.fullName')}
              className="w-full rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
            />
            <textarea
              value={consentArea}
              onChange={(e) => setConsentArea(e.target.value)}
              rows={2}
              placeholder={t('tools.area')}
              className="w-full resize-none rounded-xl border border-ink-600 bg-ink-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder-neutral-500 outline-none focus:border-gold-500"
            />
            <button
              type="button"
              onClick={generateConsent}
              className="w-full rounded-xl bg-moss-600 py-3 text-sm font-extrabold text-white"
            >
              {t('tools.generate')}
            </button>
          </div>
        )
      )}

      {/* Backup / restore — open to everyone */}
      <section className="space-y-3 rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <Database className="h-4 w-4" /> {t('backup.title')}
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
            onClick={() => fileRef.current?.click()}
            disabled={backupBusy}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-ink-600 bg-ink-700 py-2.5 text-sm font-extrabold text-neutral-100 disabled:opacity-50"
          >
            <Upload className="h-4 w-4" /> {t('backup.import')}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void doImport(file);
          }}
        />
        {(backupBusy || backupMsg) && (
          <p className="text-[11px] leading-snug font-semibold text-moss-400">
            {backupBusy ? t('backup.busy') : backupMsg}
          </p>
        )}
      </section>

      {/* Conservation guide — always open for everyone */}
      <section className="rounded-2xl border border-ink-600/60 bg-ink-800/70 p-4 space-y-3">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <Hammer className="h-4 w-4" /> {t('tools.guide')}
        </h2>
        <p className="text-xs leading-relaxed text-neutral-300">{t('conserve.intro')}</p>
        {CONSERVATION.map(({ titleKey, bodyKey }) => (
          <details
            key={titleKey}
            className="rounded-xl border border-ink-600 bg-ink-700/60 px-3.5 py-2.5"
          >
            <summary className="cursor-pointer text-sm font-bold text-neutral-100">
              {t(titleKey)}
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-neutral-300">{t(bodyKey)}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
