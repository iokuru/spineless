import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import lexiconData from '../../lexicon/lexicon.json';
import { apiClient } from './api/client';
import type { SlangIntensity, UserProfile } from './api/types';
import { PixelCactusMini } from './components/PixelCactusMini';
import { getSeasonMeta } from './lib/seasons';
import { sfx } from './lib/sound';
import { ChatScreen } from './screens/ChatScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { MuseumScreen } from './screens/MuseumScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { ReceiptsScreen } from './screens/ReceiptsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SocialScreen } from './screens/SocialScreen';
import { StatsScreen } from './screens/StatsScreen';

type Tab = 'home' | 'stats' | 'receipts' | 'chat' | 'museum' | 'social' | 'settings';

const PRIMARY_TABS: Array<{ id: Tab; label: string; glyph: string }> = [
  { id: 'home', label: 'Home', glyph: '[+]' },
  { id: 'stats', label: 'Stats', glyph: '[=]' },
  { id: 'receipts', label: 'Receipts', glyph: '[#]' },
  { id: 'chat', label: 'Chat', glyph: '[>]' },
  { id: 'museum', label: 'Museum', glyph: '[*]' },
  { id: 'social', label: 'Friends', glyph: '[@]' }
];

const AMBIENT_FLAKES = Array.from({ length: 14 }, (_, idx) => ({
  id: idx,
  left: `${(idx * 19 + 5) % 96}%`,
  delay: `${(idx % 6) * 0.9}s`,
  duration: `${6 + (idx % 4) * 1.5}s`
}));

function AuthenticatedShell({ onLogout }: { onLogout: () => void }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('home');
  const [forceOnboarding, setForceOnboarding] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiClient.getMe()
  });

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: () => apiClient.getStatus()
  });

  if (meQuery.isLoading || !meQuery.data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="pixel-panel p-6 font-pixel text-sm">Loading profile...</div>
      </div>
    );
  }

  const user = meQuery.data;
  const mood = statusQuery.data?.mood ?? user.mood;
  const season = getSeasonMeta('auto');
  const intensity = user.slangIntensity as SlangIntensity;

  const alerts = [
    mood !== 'locked_in'
      ? lexiconData.notifications[
          mood === 'mid'
            ? 'status_drop_mid'
            : mood === 'cooked'
              ? 'status_drop_cooked'
              : 'status_drop_terminally_online'
        ][intensity]
      : null,
    statusQuery.data?.owlVisible ? lexiconData.notifications.late_night_owl[intensity] : null,
    lexiconData.notifications.emote_poke[intensity]
  ].filter((v): v is string => Boolean(v));

  function handleUserUpdated(updated: UserProfile) {
    qc.setQueryData(['me'], updated);
    setForceOnboarding(false);
  }

  function selectTab(next: Tab) {
    sfx.click();
    setTab(next);
    setDrawerOpen(false);
  }

  if (!user.onboardingComplete || forceOnboarding) {
    return (
      <div className="min-h-screen p-4 md:p-8 dither-bg">
        <OnboardingScreen user={user} onComplete={handleUserUpdated} />
      </div>
    );
  }

  return (
    <div className="min-h-screen dither-bg flex flex-col relative overflow-x-hidden">
      {season.id === 'winter' &&
        AMBIENT_FLAKES.map((f) => (
          <div
            key={f.id}
            aria-hidden="true"
            className="ambient-snow pointer-events-none fixed top-0 z-0 w-1.5 h-1.5 bg-[#FFF8E7] border border-[#161616]"
            style={{ left: f.left, animationDelay: f.delay, animationDuration: f.duration }}
          />
        ))}

      <header className="bg-[#181A3B] text-[#FFF8E7] border-b-2 border-[#161616] sticky top-0 z-40">
        <div className="px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="md:hidden pixel-btn px-2 py-1 bg-[#2B2D5E] text-[#FFF8E7] text-xs"
              aria-label="Toggle navigation"
            >
              MENU
            </button>
            <PixelCactusMini mood={mood} />
            <span className="font-pixel text-base sm:text-lg text-[#F4C430]">SPINELESS</span>
            <span className="hidden sm:inline-block font-pixel text-[10px] px-2 py-0.5 bg-[#2B2D5E] text-[#6EE7F9] border border-[#161616]">
              {season.label.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setBellOpen((v) => !v);
              }}
              className="pixel-btn px-2.5 py-1 bg-[#2B2D5E] text-[#F4C430] text-xs"
              aria-label="Notifications"
            >
              ALERTS ({alerts.length})
            </button>

            <span className="hidden sm:inline-block font-pixel text-xs px-2.5 py-1 bg-[#FAF0D4] text-[#161616] border-2 border-[#161616]">
              @{user.handle}
            </span>

            {bellOpen && (
              <div className="pixel-panel absolute right-0 top-11 w-72 p-3 space-y-2 z-50 text-[#FFF8E7]">
                <div className="font-pixel text-xs border-b-2 border-[#8C7A6B] pb-1 text-[#F4C430]">
                  Cactus Alerts
                </div>
                {alerts.map((msg, idx) => (
                  <div
                    key={idx}
                    className="border-l-4 border-[#C8603A] bg-[#181A3B] text-[#FAF0D4] px-2 py-1.5 text-base"
                  >
                    {msg}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex relative z-10">
        {drawerOpen && (
          <div
            className="fixed inset-0 bg-[#161616]/60 z-30 md:hidden"
            onClick={() => setDrawerOpen(false)}
          />
        )}

        <aside
          className={`${
            drawerOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          } fixed md:static inset-y-0 left-0 z-40 w-56 bg-[#181A3B] text-[#FFF8E7] border-r-2 border-[#161616] p-3 flex flex-col justify-between transition-transform`}
        >
          <nav className="space-y-2 pt-12 md:pt-1" aria-label="Primary">
            {PRIMARY_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`pixel-btn w-full px-3 py-2 text-left text-xs flex items-center gap-2 ${
                    active
                      ? 'bg-[#3E8E41] text-[#FFF8E7]'
                      : 'bg-[#2B2D5E] text-[#FAF0D4]'
                  }`}
                  data-testid={`nav-${item.id}`}
                >
                  <span className="text-[#F4C430]">{item.glyph}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 pt-4 border-t-2 border-[#2B2D5E]">
            <button
              type="button"
              onClick={() => selectTab('settings')}
              className={`pixel-btn w-full px-3 py-2 text-left text-xs ${
                tab === 'settings'
                  ? 'bg-[#3E8E41] text-[#FFF8E7]'
                  : 'bg-[#2B2D5E] text-[#FAF0D4]'
              }`}
              data-testid="nav-settings"
            >
              [*] Settings
            </button>
            <div className="font-pixel text-[10px] text-[#6EE7F9] px-1">
              {apiClient.isStaticMode() ? 'BROWSER DEMO' : 'LIVE API SYNC'}
            </div>
          </div>
        </aside>

        <main className="flex-1 p-4 md:p-6 max-w-5xl w-full mx-auto">
          {tab === 'home' && <HomeScreen />}
          {tab === 'stats' && <StatsScreen />}
          {tab === 'receipts' && <ReceiptsScreen />}
          {tab === 'chat' && <ChatScreen />}
          {tab === 'museum' && <MuseumScreen />}
          {tab === 'social' && <SocialScreen />}
          {tab === 'settings' && (
            <SettingsScreen
              user={user}
              onUserUpdated={handleUserUpdated}
              onLogout={onLogout}
              onReopenOnboarding={() => setForceOnboarding(true)}
            />
          )}
        </main>
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000
    }
  }
});

export function App() {
  const [authed, setAuthed] = useState(apiClient.isAuthenticated());

  useEffect(() => {
    setAuthed(apiClient.isAuthenticated());
  }, []);

  function handleLogout() {
    apiClient.logout();
    queryClient.clear();
    setAuthed(false);
  }

  return (
    <QueryClientProvider client={queryClient}>
      {authed ? (
        <AuthenticatedShell onLogout={handleLogout} />
      ) : (
        <LoginScreen onSuccess={() => setAuthed(true)} />
      )}
    </QueryClientProvider>
  );
}
