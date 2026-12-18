import { useState, useEffect } from 'react';
import {
  BarChart3,
  Crown,
  Hammer,
  Map,
  PlusCircle,
  Settings as SettingsIcon,
  SquareStack,
} from 'lucide-react';
import type { FindItem } from '@/types';
import { saveFinds, loadFindsOrEmpty } from '@/lib/storage';
import { LicenseProvider } from '@/lib/license';
import { useLicense } from '@/lib/useLicense';
import { photoQuota } from '@/lib/plans';
import { SettingsProvider, useSettings } from '@/lib/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import { syncSubscription } from '@/lib/syncSubscription';
import { NightModeToggle } from '@/components/TopBar';
import { PricingSheet } from '@/components/PricingSheet';
import { WelcomeGate, SplashGate, hasLaunched } from '@/components/WelcomeGate';
import { AddFindView } from '@/views/AddFindView';
import { CollectionView } from '@/views/CollectionView';
import { MapView } from '@/views/MapView';
import { StatsView } from '@/views/StatsView';
import { ToolsView } from '@/views/ToolsView';
import { SettingsView } from '@/views/SettingsView';

type Tab = 'add' | 'collection' | 'map' | 'tools' | 'stats' | 'settings';

function loadInitialFinds(): FindItem[] {
  try {
    return loadFindsOrEmpty();
  } catch {
    return [];
  }
}

function Shell() {
  const { t } = useSettings();
  const { openPricing, plan } = useLicense();
  const { userId, email, ready } = useAuth();
  const [firstLaunch, setFirstLaunch] = useState(() => !hasLaunched());
  const [entered, setEntered] = useState(false);
  const [tab, setTab] = useState<Tab>('collection');
  const [finds, setFinds] = useState<FindItem[]>(loadInitialFinds);

  useEffect(() => {
    if (ready && userId && email) void syncSubscription(userId, email);
  }, [ready, userId, email]);

  const quota = photoQuota(plan, finds);

  const addFind = (item: FindItem) =>
    setFinds((prev) => {
      saveFinds([item, ...prev]);
      return [item, ...prev];
    });
  const deleteFind = (id: string) =>
    setFinds((prev) => {
      const next = prev.filter((f) => f.id !== id);
      saveFinds(next);
      return next;
    });
  const updateFind = (item: FindItem) =>
    setFinds((prev) => {
      const next = prev.map((f) => (f.id === item.id ? item : f));
      saveFinds(next);
      return next;
    });

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'add', label: t('nav.add'), icon: <PlusCircle className="h-6 w-6" /> },
    { id: 'collection', label: t('nav.collection'), icon: <SquareStack className="h-6 w-6" /> },
    { id: 'map', label: t('nav.map'), icon: <Map className="h-6 w-6" /> },
    { id: 'tools', label: t('nav.tools'), icon: <Hammer className="h-6 w-6" /> },
    { id: 'stats', label: t('nav.stats'), icon: <BarChart3 className="h-6 w-6" /> },
    { id: 'settings', label: t('settings.open'), icon: <SettingsIcon className="h-6 w-6" /> },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-ink-950">
      {/* Top bar: night mode (language switch lives in Settings) */}
      <div className="fixed inset-x-0 top-0 z-[950] mx-auto flex max-w-md items-center justify-end gap-2 bg-ink-950/90 px-4 py-2 backdrop-blur">
        <NightModeToggle />
      </div>
      <div className="h-12" />

      <main className="flex-1 overflow-y-auto px-4 pb-24">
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
        className="fixed inset-x-0 bottom-0 z-[900] mx-auto max-w-md border-t border-ink-600 bg-ink-900/95 backdrop-blur"
        aria-label={t('nav.mainMenu')}
      >
        <div className="grid grid-cols-7">
          {TABS.map(({ id, label, icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-bold transition ${
                  active ? 'text-gold-400' : 'text-neutral-400'
                }`}
              >
                <span className={active ? 'drop-shadow-[0_0_8px_rgba(212,175,55,0.5)]' : ''}>
                  {icon}
                </span>
                {label}
                <span
                  className={`h-0.5 w-6 rounded-full transition ${
                    active ? 'bg-gold-400' : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => openPricing()}
            className="flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-extrabold uppercase tracking-wide"
          >
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 text-ink-950 ${
                plan !== 'free' ? 'opacity-50' : 'shadow-lg shadow-gold-500/30'
              }`}
            >
              <Crown className="h-4 w-4" />
            </span>
            {t('nav.packs')}
          </button>
        </div>
      </nav>

      <PricingSheet />
      {!entered &&
        (firstLaunch ? (
          <WelcomeGate
            onAccepted={() => {
              setFirstLaunch(false);
              setEntered(true);
            }}
          />
        ) : (
          <SplashGate onStart={() => setEntered(true)} />
        ))}
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <LicenseProvider>
          <Shell />
        </LicenseProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
