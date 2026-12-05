import { useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { AuraBar } from '../components/AuraBar';
import { PixelHearts, PixelIcon } from '../components/PixelIcons';
import { PixelStage } from '../components/PixelStage';
import { ScrollOdometer } from '../components/ScrollOdometer';
import { sfx } from '../lib/sound';

const MOOD_COLORS = {
  locked_in: 'bg-[#3E8E41] text-[#FFF8E7]',
  mid: 'bg-[#F4C430] text-[#161616]',
  cooked: 'bg-[#C8603A] text-[#FFF8E7]',
  terminally_online: 'bg-[#FF4F8B] text-[#FFF8E7]'
} as const;

const INDIA_DOMAINS = [
  'instagram.com',
  'youtube.com',
  'mojapp.in',
  'sharechat.com',
  'snapchat.com',
  'x.com',
  'reddit.com',
  'jiocinema.com'
];

const DOMAIN_BADGE: Record<string, string> = {
  'instagram.com': 'REELS',
  'youtube.com': 'SHORTS',
  'mojapp.in': 'MOJ',
  'sharechat.com': 'SHARE',
  'snapchat.com': 'SNAP',
  'x.com': 'FEED',
  'reddit.com': 'THREAD',
  'jiocinema.com': 'STREAM'
};

export function HomeScreen() {
  const qc = useQueryClient();
  const [explainPlain, setExplainPlain] = useState(false);
  const [logDomain, setLogDomain] = useState('instagram.com');
  const [logMinutes, setLogMinutes] = useState(30);
  const [notice, setNotice] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiClient.getMe()
  });

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: () => apiClient.getStatus()
  });

  const statsQuery = useQuery({
    queryKey: ['stats', 7],
    queryFn: () => apiClient.getStats(7)
  });

  const logMutation = useMutation({
    mutationFn: async (payload?: { domain?: string; minutes?: number }) => {
      const domain = payload?.domain ?? logDomain;
      const minutes = payload?.minutes ?? logMinutes;
      const now = Date.now();
      await apiClient.ingestUsage([
        {
          clientEventId: `web-${now}-${Math.random().toString(36).slice(2, 8)}`,
          source: 'manual',
          appOrDomain: domain,
          startedAt: new Date(now - minutes * 60_000).toISOString(),
          endedAt: new Date(now).toISOString(),
          durationSeconds: minutes * 60,
          scrollMeters: Number((minutes * 2.2).toFixed(1))
        }
      ]);
      return { domain, minutes };
    },
    onSuccess: ({ domain, minutes }) => {
      sfx.damage();
      setNotice(`Logged ${minutes}m on ${domain}.`);
      void qc.invalidateQueries({ queryKey: ['status'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
      void qc.invalidateQueries({ queryKey: ['ledger'] });
      void qc.invalidateQueries({ queryKey: ['museum'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    }
  });

  const screenshotMutation = useMutation({
    mutationFn: async (file: File) => {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('failed to read file'));
        reader.readAsDataURL(file);
      });
      return apiClient.uploadScreenshot(dataUrl, file.type || 'image/png');
    },
    onSuccess: (res) => {
      sfx.click();
      setNotice(
        `Parsed ${res.parsedApps.length} apps (${res.usedFallback ? 'fallback parser' : 'vision'}).`
      );
      void qc.invalidateQueries({ queryKey: ['status'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
    }
  });

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      screenshotMutation.mutate(file);
    }
  }

  if (statusQuery.isLoading || !statusQuery.data) {
    return <div className="pixel-panel p-6 text-center">Loading cactus stage...</div>;
  }

  const snap = statusQuery.data;
  const breakdownMap = new Map(
    (statsQuery.data?.topApps ?? []).map((item) => [item.appOrDomain, item])
  );
  const trackedApps = (meQuery.data?.doomDomains?.length ? meQuery.data.doomDomains : INDIA_DOMAINS).slice(
    0,
    6
  );

  return (
    <div className="space-y-4">
      <div className="pixel-panel p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-pixel text-xs px-2.5 py-1 border-2 border-[#161616] ${MOOD_COLORS[snap.mood]}`}
              data-testid="mood-badge"
            >
              {snap.label}
            </span>
            <span className="font-pixel text-xs px-2 py-1 bg-[#181A3B] text-[#F4C430] border-2 border-[#161616]">
              Streak: {snap.streakDays}d
            </span>
          </div>
          <span className="font-pixel text-xs text-[#6EE7F9]">
            Today: {snap.doomMinutesToday}m / {snap.dailyBudgetMinutes}m
          </span>
        </div>

        <PixelStage
          mood={snap.mood}
          timeOfDay={snap.timeOfDay}
          owlVisible={snap.owlVisible}
          equippedCosmetic={snap.equippedCosmetic}
        />

        <div className="pixel-subpanel p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xl text-[#FFF8E7]" data-testid="cactus-tagline">
            {explainPlain ? snap.plainEnglish : snap.tagline}
          </p>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setExplainPlain((v) => !v);
            }}
            className="pixel-btn px-2.5 py-1 bg-[#FAF0D4] text-[#161616] text-xs shrink-0"
          >
            {explainPlain ? 'Show Cactus Voice' : "Explain this, I'm old"}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <AuraBar balance={snap.auraBalance} max={snap.auraMax} />
          <div className="flex justify-start md:justify-end">
            <ScrollOdometer meters={snap.scrollMetersToday} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="pixel-panel p-4 space-y-3">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Log Doom Session</h3>
          <div className="flex flex-wrap gap-2 items-center">
            <select
              value={logDomain}
              onChange={(e) => setLogDomain(e.target.value)}
              className="pixel-input px-2 py-1 text-lg"
            >
              {INDIA_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={5}
              max={240}
              value={logMinutes}
              onChange={(e) => setLogMinutes(Number(e.target.value))}
              className="pixel-input w-20 px-2 py-1 text-lg"
              aria-label="Session minutes"
            />
            <button
              type="button"
              onClick={() => logMutation.mutate(undefined)}
              disabled={logMutation.isPending}
              className="pixel-btn px-3 py-1.5 bg-[#C8603A] text-[#FFF8E7]"
              data-testid="log-session-btn"
            >
              Log Minutes
            </button>
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-3">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Screen Time Screenshot</h3>
          <p className="text-base text-[#F2D7A0]">
            Upload a phone Screen Time screenshot to import app durations.
          </p>
          <label className="pixel-btn inline-flex items-center gap-2 px-3 py-1.5 bg-[#3E8E41] text-[#FFF8E7]">
            <PixelIcon name="upload" size={14} />
            <span>{screenshotMutation.isPending ? 'Parsing...' : 'Upload Screenshot'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="pixel-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Tracked Doom Feeds</h3>
          <span className="text-sm text-[#6EE7F9]">7-day feed load & spine hearts</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {trackedApps.map((domain) => {
            const entry = breakdownMap.get(domain);
            const mins = entry?.minutes ?? 0;
            const meters = entry?.scrollMeters ?? 0;
            const isCritical = mins >= snap.dailyBudgetMinutes * 2 || mins >= 120;
            const isWarning = !isCritical && mins >= snap.dailyBudgetMinutes;
            const hearts = isCritical ? 1 : isWarning ? 2 : 3;
            const statusClass = isCritical
              ? 'card-critical'
              : isWarning
                ? 'card-warning'
                : 'card-healthy';
            const badge = DOMAIN_BADGE[domain] ?? domain.slice(0, 5).toUpperCase();

            return (
              <div
                key={domain}
                className={`pixel-card p-3 flex flex-col justify-between gap-2.5 ${statusClass}`}
              >
                <div
                  className={`border-2 border-[#161616] h-14 flex items-center justify-center font-pixel text-xs ${
                    isCritical
                      ? 'bg-[#994224] text-[#FFF8E7]'
                      : isWarning
                        ? 'bg-[#C8603A] text-[#FFF8E7]'
                        : 'bg-[#1F4D2B] text-[#6BC25F]'
                  }`}
                >
                  {badge}
                </div>

                <div className="text-center space-y-1">
                  <div className="font-pixel text-[11px] text-[#FFF8E7] truncate">{domain}</div>
                  <PixelHearts filled={hearts} />
                </div>

                <div className="flex items-center justify-between text-base text-[#FAF0D4] border-t-2 border-[#2B2D5E] pt-1.5">
                  <span>{mins}m</span>
                  <span className="text-[#6EE7F9]">{Math.round(meters)}m scroll</span>
                  <span className={isCritical ? 'text-[#FF4F8B]' : 'text-[#6BC25F]'}>
                    {isCritical ? 'HIGH' : isWarning ? 'MID' : 'OK'}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setLogDomain(domain);
                    }}
                    className="pixel-btn flex-1 py-1 text-[10px] bg-[#2B2D5E] text-[#FAF0D4]"
                  >
                    Select
                  </button>
                  <button
                    type="button"
                    disabled={logMutation.isPending}
                    onClick={() => logMutation.mutate({ domain, minutes: 15 })}
                    className="pixel-btn px-2.5 py-1 text-[10px] bg-[#C8603A] text-[#FFF8E7]"
                  >
                    +15m
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {notice && (
        <div className="pixel-panel px-3 py-2 text-[#6EE7F9] text-base">{notice}</div>
      )}
    </div>
  );
}
