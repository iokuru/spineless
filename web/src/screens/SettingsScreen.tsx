import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import type { SlangIntensity, UserProfile } from '../api/types';
import { PixelIcon } from '../components/PixelIcons';
import { COMPANION_LINKS } from '../lib/links';
import { sfx } from '../lib/sound';

interface SettingsScreenProps {
  user: UserProfile;
  onUserUpdated: (u: UserProfile) => void;
  onLogout: () => void;
  onReopenOnboarding: () => void;
}

export function SettingsScreen({
  user,
  onUserUpdated,
  onLogout,
  onReopenOnboarding
}: SettingsScreenProps) {
  const qc = useQueryClient();
  const [budget, setBudget] = useState(user.dailyBudgetMinutes);
  const [intensity, setIntensity] = useState<SlangIntensity>(user.slangIntensity);
  const [domainsText, setDomainsText] = useState(user.doomDomains.join(', '));
  const [timezone, setTimezone] = useState(user.timezone);
  const [notify, setNotify] = useState(user.notificationsEnabled);
  const [muted, setMuted] = useState(sfx.isMuted());
  const [apiUrl, setApiUrl] = useState(apiClient.getApiBaseUrl());
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.updateMe({
        dailyBudgetMinutes: budget,
        slangIntensity: intensity,
        doomDomains: domainsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        timezone,
        notificationsEnabled: notify
      }),
    onSuccess: (updated) => {
      sfx.unlock();
      apiClient.setApiBaseUrl(apiUrl);
      onUserUpdated(updated);
      setSavedMsg('Settings saved.');
      void qc.invalidateQueries({ queryKey: ['status'] });
      void qc.invalidateQueries({ queryKey: ['museum'] });
    }
  });

  const pairMutation = useMutation({
    mutationFn: () => apiClient.createPairCode(),
    onSuccess: (res) => {
      sfx.unlock();
      setPairCode(res.code);
    }
  });

  function toggleMute() {
    const next = !muted;
    sfx.setMuted(next);
    setMuted(next);
    if (!next) sfx.click();
  }

  function handleExportData() {
    sfx.click();
    const payload = {
      handle: user.handle,
      displayName: user.displayName,
      dailyBudgetMinutes: budget,
      slangIntensity: intensity,
      doomDomains: domainsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      timezone,
      auraBalance: user.auraBalance,
      streakDays: user.streakDays,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spineless-${user.handle}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedMsg('Exported JSON snapshot.');
  }

  const budgetSegments = Math.max(1, Math.min(12, Math.round(budget / 20)));

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <div className="pixel-panel p-5 space-y-4">
        <h2 className="font-pixel text-base text-[#F4C430]">Settings</h2>

        <div className="space-y-2">
          <label className="font-pixel text-xs block text-[#FAF0D4]" htmlFor="set-budget">
            Daily Doom Budget: {budget} min
          </label>
          <input
            id="set-budget"
            type="range"
            min={15}
            max={240}
            step={15}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            className="w-full accent-[#6BC25F]"
          />
          <div className="grid grid-cols-12 gap-1" aria-hidden="true">
            {Array.from({ length: 12 }, (_, idx) => (
              <div
                key={idx}
                className={`h-2.5 border border-[#161616] ${
                  idx < budgetSegments ? 'bg-[#6BC25F]' : 'bg-[#181A3B]'
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <div className="font-pixel text-xs mb-1 text-[#FAF0D4]">Slang Intensity</div>
          <div className="grid grid-cols-3 gap-2">
            {(['normal', 'cooked', 'fully_brainrot'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  sfx.click();
                  setIntensity(lvl);
                }}
                className={`pixel-btn py-2 px-1.5 text-[9px] sm:text-xs leading-tight break-words ${
                  intensity === lvl ? 'bg-[#F4C430] text-[#161616]' : 'bg-[#181A3B] text-[#FAF0D4]'
                }`}
              >
                {lvl.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="font-pixel text-xs block mb-1 text-[#FAF0D4]" htmlFor="set-domains">
            Doom Domains (comma separated)
          </label>
          <input
            id="set-domains"
            type="text"
            value={domainsText}
            onChange={(e) => setDomainsText(e.target.value)}
            className="pixel-input w-full px-3 py-1.5 text-lg"
          />
        </div>

        <div>
          <label className="font-pixel text-xs block mb-1 text-[#FAF0D4]" htmlFor="set-tz">
            Timezone
          </label>
          <input
            id="set-tz"
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="pixel-input w-full px-3 py-1.5 text-lg"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setNotify((v) => !v)}
            className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#FAF0D4] text-xs"
          >
            Notifications: {notify ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#FAF0D4] text-xs"
          >
            8-Bit Sound: {muted ? 'MUTED' : 'ON'}
          </button>
          <button
            type="button"
            onClick={() => sfx.unlock()}
            className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#6EE7F9] text-xs"
          >
            Test SFX
          </button>
          <button
            type="button"
            onClick={onReopenOnboarding}
            className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#FAF0D4] text-xs"
          >
            Picker Wizard
          </button>
          <button
            type="button"
            onClick={handleExportData}
            className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#181A3B] text-[#F4C430] text-xs"
          >
            <PixelIcon name="download" size={14} />
            <span>Export JSON</span>
          </button>
        </div>

        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="pixel-btn px-4 py-2 bg-[#3E8E41] text-[#FFF8E7]"
          >
            Save Changes
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="pixel-btn px-4 py-2 bg-[#FF4F8B] text-[#FFF8E7]"
          >
            Sign Out
          </button>
        </div>

        {savedMsg && <p className="text-[#6BC25F] text-base">{savedMsg}</p>}
      </div>

      <div className="pixel-panel p-5 space-y-3">
        <h3 className="font-pixel text-sm text-[#F4C430]">Same Account on Web, Extension, and Android</h3>
        <p className="text-base text-[#F2D7A0]">
          Point all devices to the same API server URL, then generate a pairing code to link your phone or Chrome extension to @{user.handle}.
        </p>

        <div>
          <label className="font-pixel text-xs block mb-1 text-[#FAF0D4]" htmlFor="set-api-url">
            API Server URL
          </label>
          <input
            id="set-api-url"
            type="url"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://spineless-api.onrender.com"
            className="pixel-input w-full px-3 py-1.5 text-lg"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => pairMutation.mutate()}
            disabled={pairMutation.isPending}
            className="pixel-btn px-3 py-2 bg-[#181A3B] text-[#6EE7F9]"
            data-testid="generate-pair-btn"
          >
            {pairMutation.isPending ? 'Generating...' : 'Generate Pairing Code'}
          </button>

          {pairCode && (
            <span
              className="font-pixel text-base px-3 py-1.5 bg-[#181A3B] text-[#F4C430] border-2 border-[#F4C430]"
              data-testid="pair-code-value"
            >
              {pairCode}
            </span>
          )}
        </div>

        {apiClient.isStaticMode() && (
          <p className="text-sm text-[#FF4F8B]">
            Running in browser-only static demo mode. Set a live API Server URL and sign in again to sync across devices.
          </p>
        )}

        <div className="pixel-subpanel p-3 space-y-2 border-[#8C7A6B]">
          <div className="font-pixel text-[11px] text-[#6EE7F9]">COMPANION APPS &amp; LINKS</div>
          <div className="flex flex-wrap gap-2">
            <a
              href={COMPANION_LINKS.extension}
              target="_blank"
              rel="noreferrer"
              className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#6EE7F9] text-xs"
            >
              Get Chrome Extension
            </a>
            <a
              href={COMPANION_LINKS.android}
              target="_blank"
              rel="noreferrer"
              className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#F4C430] text-xs"
            >
              Get Android App
            </a>
            <a
              href={COMPANION_LINKS.androidApkCi}
              target="_blank"
              rel="noreferrer"
              className="pixel-btn px-3 py-1.5 bg-[#181A3B] text-[#6BC25F] text-xs"
            >
              Android APK Builds
            </a>
          </div>
          <p className="text-sm text-[#F2D7A0]">
            Chrome quick install: open chrome://extensions, enable Developer mode, and load extension/dist.
          </p>
        </div>
      </div>
    </div>
  );
}
