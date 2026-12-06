import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import lexiconData from '../../lexicon/lexicon.json';
import { apiClient } from './api/client';
import type { SlangIntensity, UserProfile } from './api/types';
import { GuideModal } from './components/GuideModal';
import { ProfileModal } from './components/LevelModal';
import { PixelCactusMini } from './components/PixelCactusMini';
import { PixelIcon, type PixelIconName } from './components/PixelIcons';
import { computeLevelInfo } from './lib/level';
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

const PRIMARY_TABS: Array<{ id: Tab; label: string; icon: PixelIconName }> = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'stats', label: 'Stats', icon: 'stats' },
  { id: 'receipts', label: 'Receipts', icon: 'receipts' },
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'museum', label: 'Museum', icon: 'museum' },
  { id: 'social', label: 'Friends', icon: 'friends' }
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
  const [alertsCleared, setAlertsCleared] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiClient.getMe()
  });

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: () => apiClient.getStatus()
  });

  const museumQuery = useQuery({
    queryKey: ['museum'],
    queryFn: () => apiClient.getMuseum()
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
  const streakDays = statusQuery.data?.streakDays ?? user.streakDays;
  const levelInfo = computeLevelInfo(user.auraBalance, streakDays);
  const season = getSeasonMeta('auto');
  const intensity = user.slangIntensity as SlangIntensity;

  const alerts: Array<{ text: string; tone: 'critical' | 'warning' | 'info' }> = [];
  if (mood !== 'locked_in') {
    const line =
      lexiconData.notifications[
        mood === 'mid'
          ? 'status_drop_mid'
          : mood === 'cooked'
            ? 'status_drop_cooked'
            : 'status_drop_terminally_online'
      ][intensity];
    alerts.push({ text: line, tone: mood === 'mid' ? 'warning' : 'critical' });
  }
  if (statusQuery.data?.owlVisible) {
    alerts.push({ text: lexiconData.notifications.late_night_owl[intensity], tone: 'critical' });
  }
  alerts.push({ text: lexiconData.notifications.emote_poke[intensity], tone: 'info' });
  const visibleAlerts = alertsCleared ? [] : alerts;

  function handleUserUpdated(updated: UserProfile) {
    qc.setQueryData(['me'], updated);
    setForceOnboarding(false);
  }

  function selectTab(next: Tab) {
    sfx.click();
    setTab(next);
    setDrawerOpen(false);
    setBellOpen(false);
    document.documentElement.scrollTop = 0;
  }

  if (!user.onboardingComplete || forceOnboarding) {
    return (
      <div className="min-h-screen p-4 md:p-8 dither-bg">
        <OnboardingScreen user={user} onComplete={handleUserUpdated} />
      </div>
    );
  }

  return (
    <div className="min-h-screen dither-bg flex flex-col relative overflow-x-clip">
      {season.id === 'winter' &&
        AMBIENT_FLAKES.map((f) => (
          <div
            key={f.id}
            aria-hidden="true"
            className="ambient-snow pointer-events-none fixed top-0 z-0 w-1.5 h-1.5 bg-[#FFF8E7] border border-[#161616]"
            style={{ left: f.left, animationDelay: f.delay, animationDuration: f.duration }}
          />
        ))}

      <header className="bg-[#181A3B] text-[#FFF8E7] border-b-4 border-[#8C7A6B] sticky top-0 z-40">
        <div className="px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="md:hidden pixel-btn px-2 py-1 bg-[#2B2D5E] text-[#FFF8E7] text-xs"
              aria-label="Toggle navigation"
            >
              MENU
            </button>
            <div className="hidden sm:block">
              <PixelCactusMini mood={mood} />
            </div>
            <span className="font-pixel text-sm sm:text-base text-[#F4C430]">SPINELESS</span>
            <span className="hidden sm:inline-block font-pixel text-[10px] px-2 py-1 bg-[#2B2D5E] text-[#6EE7F9] border-2 border-[#161616]">
              {season.label.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 relative shrink-0">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setBellOpen(false);
                setGuideOpen(true);
              }}
              className="px-2 py-1 bg-[#2B2D5E] border-2 border-[#161616] hover:border-[#6EE7F9] font-pixel text-[10px] text-[#6EE7F9] whitespace-nowrap"
              aria-label="Open Guide"
            >
              ?<span className="hidden sm:inline"> Guide</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setBellOpen((v) => !v);
              }}
              className="relative p-1.5 bg-[#2B2D5E] border-2 border-[#161616] hover:border-[#F4C430]"
              aria-label="Notifications"
            >
              <PixelIcon
                name="bell"
                size={20}
                className={visibleAlerts.length > 0 ? 'bell-ring' : ''}
              />
              {visibleAlerts.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 bg-[#FF4F8B] text-[#FFF8E7] font-pixel text-[9px] flex items-center justify-center border border-[#161616]">
                  {visibleAlerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setBellOpen(false);
                setProfileOpen(true);
              }}
              className="flex items-center gap-2 px-2 py-1 bg-[#2B2D5E] border-2 border-[#8C7A6B] hover:border-[#F4C430]"
              aria-label="Open Profile"
            >
              <PixelCactusMini mood={mood} />
              <div className="hidden sm:block text-left leading-tight">
                <div className="font-pixel text-[10px] text-[#FFF8E7]">@{user.handle}</div>
                <div className="font-pixel text-[9px] text-[#F4C430]">LV.{levelInfo.level}</div>
              </div>
            </button>

            {bellOpen && (
              <div className="pixel-panel absolute right-0 top-12 w-72 p-3 space-y-2 z-50 text-[#FFF8E7]">
                <div className="flex items-center justify-between border-b-2 border-[#8C7A6B] pb-1.5">
                  <span className="font-pixel text-[11px] text-[#F4C430]">Cactus Alerts</span>
                  {visibleAlerts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAlertsCleared(true)}
                      className="font-pixel text-[9px] text-[#6EE7F9] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {visibleAlerts.length === 0 ? (
                  <div className="text-base text-[#8C7A6B] py-2 text-center">No unread alerts.</div>
                ) : (
                  visibleAlerts.map((item, idx) => (
                    <div
                      key={idx}
                      className={`border-l-4 bg-[#181A3B] text-[#FAF0D4] px-2 py-1.5 text-base ${
                        item.tone === 'critical'
                          ? 'border-[#FF4F8B]'
                          : item.tone === 'warning'
                            ? 'border-[#F4C430]'
                            : 'border-[#6EE7F9]'
                      }`}
                    >
                      {item.text}
                    </div>
                  ))
                )}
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
          } fixed md:sticky md:top-[58px] md:h-[calc(100vh-58px)] inset-y-0 left-0 z-40 w-56 bg-[#181A3B] text-[#FFF8E7] border-r-4 border-[#8C7A6B] p-3 flex flex-col justify-between transition-transform`}
        >
          <nav className="space-y-1.5 pt-12 md:pt-1" aria-label="Primary">
            {PRIMARY_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`w-full px-3 py-2.5 text-left font-pixel text-[11px] flex items-center gap-3 border-4 transition-colors ${
                    active
                      ? 'bg-[#2B2D5E] text-[#6EE7F9] border-[#6EE7F9]'
                      : 'bg-transparent text-[#FAF0D4] border-transparent hover:bg-[#2B2D5E]/60 hover:border-[#8C7A6B]'
                  }`}
                  data-testid={`nav-${item.id}`}
                >
                  <PixelIcon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 pt-4 border-t-2 border-[#2B2D5E]">
            <button
              type="button"
              onClick={() => selectTab('settings')}
              className={`w-full px-3 py-2.5 text-left font-pixel text-[11px] flex items-center gap-3 border-4 transition-colors ${
                tab === 'settings'
                  ? 'bg-[#2B2D5E] text-[#6EE7F9] border-[#6EE7F9]'
                  : 'bg-transparent text-[#FAF0D4] border-transparent hover:bg-[#2B2D5E]/60 hover:border-[#8C7A6B]'
              }`}
              data-testid="nav-settings"
            >
              <PixelIcon name="settings" size={18} />
              <span>Settings</span>
            </button>
            <div className="font-pixel text-[9px] text-[#6EE7F9] px-2">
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

      {profileOpen && (
        <ProfileModal
          user={user}
          mood={mood}
          streakDays={streakDays}
          achievements={museumQuery.data?.achievements ?? []}
          onClose={() => setProfileOpen(false)}
          onOpenMuseum={() => selectTab('museum')}
        />
      )}

      {guideOpen && <GuideModal onClose={() => setGuideOpen(false)} />}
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
