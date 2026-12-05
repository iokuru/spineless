import { useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { AuraBar } from '../components/AuraBar';
import { PixelStage } from '../components/PixelStage';
import { ScrollOdometer } from '../components/ScrollOdometer';
import { getSeasonMeta, type SeasonId } from '../lib/seasons';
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

export function HomeScreen() {
  const qc = useQueryClient();
  const [explainPlain, setExplainPlain] = useState(false);
  const [logDomain, setLogDomain] = useState('instagram.com');
  const [logMinutes, setLogMinutes] = useState(30);
  const [seasonOverride, setSeasonOverride] = useState<SeasonId | 'auto'>('auto');
  const [notice, setNotice] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: () => apiClient.getStatus()
  });

  const logMutation = useMutation({
    mutationFn: async () => {
      const now = Date.now();
      return apiClient.ingestUsage([
        {
          clientEventId: `web-${now}-${Math.random().toString(36).slice(2, 8)}`,
          source: 'manual',
          appOrDomain: logDomain,
          startedAt: new Date(now - logMinutes * 60_000).toISOString(),
          endedAt: new Date(now).toISOString(),
          durationSeconds: logMinutes * 60,
          scrollMeters: Number((logMinutes * 2.2).toFixed(1))
        }
      ]);
    },
    onSuccess: (res) => {
      if (res.auraDelta < 0) sfx.damage();
      else sfx.click();
      setNotice(`Logged ${logMinutes}m on ${logDomain}.`);
      void qc.invalidateQueries({ queryKey: ['status'] });
      void qc.invalidateQueries({ queryKey: ['stats'] });
      void qc.invalidateQueries({ queryKey: ['ledger'] });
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
  const activeSeason = getSeasonMeta(seasonOverride);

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
            <span className="font-pixel text-xs px-2 py-1 bg-[#FAF0D4] border-2 border-[#161616]">
              Streak: {snap.streakDays}d
            </span>
            <select
              aria-label="Season theme"
              value={seasonOverride}
              onChange={(e) => {
                sfx.click();
                setSeasonOverride(e.target.value as SeasonId | 'auto');
              }}
              className="font-pixel text-[11px] px-2 py-1 bg-[#2B2D5E] text-[#6EE7F9] border-2 border-[#161616]"
              data-testid="season-select"
            >
              <option value="auto">Auto ({activeSeason.label})</option>
              <option value="winter">Winter Snow</option>
              <option value="spring">Spring Bloom</option>
              <option value="summer">Summer Heat</option>
              <option value="monsoon">Monsoon Rain</option>
              <option value="festive">Festive Lights</option>
            </select>
          </div>
          <span className="font-pixel text-xs text-[#8C7A6B]">
            Today: {snap.doomMinutesToday}m / {snap.dailyBudgetMinutes}m
          </span>
        </div>

        <PixelStage
          mood={snap.mood}
          timeOfDay={snap.timeOfDay}
          owlVisible={snap.owlVisible}
          equippedCosmetic={snap.equippedCosmetic}
          seasonOverride={seasonOverride}
        />

        <div className="bg-[#FAF0D4] border-2 border-[#161616] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xl" data-testid="cactus-tagline">
            {explainPlain ? snap.plainEnglish : snap.tagline}
          </p>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setExplainPlain((v) => !v);
            }}
            className="pixel-btn px-2.5 py-1 bg-[#FFF8E7] text-xs shrink-0"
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
          <h3 className="font-pixel text-xs uppercase">Log Doom Session</h3>
          <div className="flex flex-wrap gap-2 items-center">
            <select
              value={logDomain}
              onChange={(e) => setLogDomain(e.target.value)}
              className="border-2 border-[#161616] bg-[#FFF8E7] px-2 py-1 text-lg"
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
              className="w-20 border-2 border-[#161616] bg-[#FFF8E7] px-2 py-1 text-lg"
              aria-label="Session minutes"
            />
            <button
              type="button"
              onClick={() => logMutation.mutate()}
              disabled={logMutation.isPending}
              className="pixel-btn px-3 py-1.5 bg-[#C8603A] text-[#FFF8E7]"
              data-testid="log-session-btn"
            >
              Log Minutes
            </button>
          </div>
        </div>

        <div className="pixel-panel p-4 space-y-3">
          <h3 className="font-pixel text-xs uppercase">Screen Time Screenshot</h3>
          <p className="text-base text-[#8C7A6B]">
            Upload a phone Screen Time screenshot to import app durations.
          </p>
          <label className="pixel-btn inline-block px-3 py-1.5 bg-[#2B2D5E] text-[#6EE7F9]">
            {screenshotMutation.isPending ? 'Parsing...' : 'Upload Screenshot'}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {notice && (
        <div className="pixel-panel px-3 py-2 bg-[#FAF0D4] text-base">{notice}</div>
      )}
    </div>
  );
}
