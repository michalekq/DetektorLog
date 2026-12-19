import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Crown,
  FolderOpen,
  Map as MapIcon,
  Plus,
  Settings as SettingsIcon,
  Wrench,
} from 'lucide-react';
import type { FindItem } from '@/types';
import { SettingsProvider, useSettings } from '@/lib/i18n';
import { useLicense } from '@/lib/useLicense';
import { LicenseProvider } from '@/lib/license';
import { AuthProvider } from '@/lib/auth';
import { loadFindsOrEmpty, saveFinds } from '@/lib/storage';
import { photoQuota } from '@/lib/plans';
import { deleteBlob } from '@/lib/db';
import { PlanTimer, FieldWidget, PrivacyLock } from '@/components/TopBar';
import { WelcomeGate, hasLaunched, Logo } from '@/components/WelcomeGate';
import { LegalGate, legalAccepted } from '@/components/LegalGate';
import { PricingSheet } from '@/components/PricingSheet';
import { AddFindView } from '@/views/AddFindView';
import { CollectionView } from '@/views/CollectionView';
import { MapView } from '@/views/MapView';
import { StatsView } from '@/views/StatsView';
import { ToolsView } from '@/views/ToolsView';
import { SettingsView } from '@/views/SettingsView';

type Tab = 'add' | 'collection' | 'map' | 'tools' | 'stats' | 'settings';

const NAV: { id: Tab; labelKey: string; icon: React.ReactNode }[] = [
  { id: 'add', labelKey: 'nav.add', icon: <Plus className="h-5 w-5" /> },
  { id: 'collection', labelKey: 'nav.collection', icon: <FolderOpen className="h-5 w-5" /> },
  { id: 'map', labelKey: 'nav.map', icon: <MapIcon className="h-5 w-5" /> },
  { id: 'tools', labelKey: 'nav.tools', icon: <Wrench className="h-5 w-5" /> },
  { id: 'stats', labelKey: 'nav.stats', icon: <BarChart3 className="h-5 w-5" /> },
];

function Shell() {
  const { t, night } = useSettings();
  const { pricingOpen, openPricing } = useLicense();
  const [finds, setFinds] = useState<FindItem[]>(() => loadFindsOrEmpty());
  const [tab, setTab] = useState<Tab>('add');
  const [launched, setLaunched] = useState(() => hasLaunched());
  const [legalOk, setLegalOk] = useState(() => legalAccepted());

  useEffect(() => {
    saveFinds(finds);
  }, [finds]);

  useEffect(() => {
    document.documentElement.classList.toggle('night-mode', night);
  }, [night]);

  const addFind = useCallback((item: FindItem) => {
    setFinds((prev) => [item, ...prev]);
  }, []);

  const deleteFind = useCallback((id: string) => {
    setFinds((prev) => {
      const f = prev.find((x) => x.id === id);
      if (f?.photoId) void deleteBlob(f.photoId);
      if (f?.audioId) void deleteBlob(f.audioId);
      if (f?.videoId) void deleteBlob(f.videoId);
      return prev.filter((x) => x.id !== id);
    });
  }, []);

  const updateFind = useCallback((item: FindItem) => {
    setFinds((prev) => prev.map((f) => (f.id === item.id ? item : f)));
  }, []);

  const quota = useMemo(() => photoQuota('free', finds), [finds]);

  return (
    <div className="min-h-dvh bg-ink-950 text-neutral-100">
      <header className="mx-auto w-full max-w-md px-4 pt-3">
        <div className="flex items-center justify-between">
          <Logo size={30} />
          <PlanTimer />
        </div>
        <div className="mt-2 flex flex-col gap-2">
          <FieldWidget />
          <PrivacyLock />
        </div>
      </header>
      <main className="mx-auto w-full max-w-md px-4 pb-24 pt-3">
        {tab === 'add' && (
          <AddFindView onAdd={addFind} photosUsed={quota.used} photoLimit={quota.limit} />
        )}
        {tab === 'collection' && (
          <CollectionView finds={finds} onDelete={deleteFind} onUpdate={updateFind} />
        )}
        {tab === 'map' && <MapView finds={finds} />}
        {tab === 'tools' && <ToolsView />}
        {tab === 'stats' && <StatsView finds={finds} />}
        {tab === 'settings' && <SettingsView />}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-[900] mx-auto flex max-w-md items-stretch justify-around border-t border-ink-700 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        aria-label="DetektorLog"
      >
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setTab(n.id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold transition ${
              tab === n.id ? 'text-gold-400' : 'text-neutral-400'
            }`}
          >
            {n.icon}
            {t(n.labelKey)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold transition ${
            tab === 'settings' ? 'text-gold-400' : 'text-neutral-400'
          }`}
          aria-label={t('settings.title')}
        >
          <SettingsIcon className="h-5 w-5" />
          {t('settings.title')}
        </button>
        <button
          type="button"
          onClick={() => openPricing()}
          className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-extrabold text-gold-400"
        >
          <Crown className="h-5 w-5" />
          {t('nav.packs')}
        </button>
      </nav>

      {pricingOpen && <PricingSheet />}

      {!legalOk && <LegalGate onAccepted={() => setLegalOk(true)} />}
      {legalOk && !launched && <WelcomeGate onAccepted={() => setLaunched(true)} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <LicenseProvider>
          <Shell />
        </LicenseProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}
