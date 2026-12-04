import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from './api/client';
import type { UserProfile } from './api/types';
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

const NAV_TABS: Array<{ id: Tab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'stats', label: 'Stats' },
  { id: 'receipts', label: 'Receipts' },
  { id: 'chat', label: 'Chat' },
  { id: 'museum', label: 'Museum' },
  { id: 'social', label: 'Friends' },
  { id: 'settings', label: 'Settings' }
];

function AuthenticatedShell({ onLogout }: { onLogout: () => void }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('home');
  const [forceOnboarding, setForceOnboarding] = useState(false);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiClient.getMe()
  });

  if (meQuery.isLoading || !meQuery.data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="pixel-panel p-6 font-pixel text-sm">Loading profile...</div>
      </div>
    );
  }

  const user = meQuery.data;

  function handleUserUpdated(updated: UserProfile) {
    qc.setQueryData(['me'], updated);
    setForceOnboarding(false);
  }

  if (!user.onboardingComplete || forceOnboarding) {
    return (
      <div className="min-h-screen p-4 md:p-8 dither-bg">
        <OnboardingScreen user={user} onComplete={handleUserUpdated} />
      </div>
    );
  }

  return (
    <div className="min-h-screen dither-bg pb-12">
      <header className="bg-[#FAF0D4] border-b-2 border-[#161616] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-pixel text-lg text-[#1F4D2B]">SPINELESS</span>
            <span className="text-sm px-2 py-0.5 bg-[#F2D7A0] border border-[#161616]">
              @{user.handle}
            </span>
          </div>
          <nav className="flex flex-wrap gap-1.5" aria-label="Primary">
            {NAV_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setTab(item.id);
                }}
                className={`pixel-btn px-2.5 py-1 text-xs ${
                  tab === item.id
                    ? 'bg-[#3E8E41] text-[#FFF8E7]'
                    : 'bg-[#FFF8E7] text-[#161616]'
                }`}
                data-testid={`nav-${item.id}`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6">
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
