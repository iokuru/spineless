import { useState } from 'react';
import { apiClient } from '../api/client';
import type { SlangIntensity, UserProfile } from '../api/types';
import { PixelStage } from '../components/PixelStage';
import { sfx } from '../lib/sound';

const PRESET_DOMAINS = [
  'instagram.com',
  'youtube.com',
  'snapchat.com',
  'sharechat.com',
  'mojapp.in',
  'x.com',
  'reddit.com',
  'jiocinema.com'
];

interface OnboardingScreenProps {
  user: UserProfile;
  onComplete: (updated: UserProfile) => void;
}

export function OnboardingScreen({ user, onComplete }: OnboardingScreenProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [domains, setDomains] = useState<string[]>(user.doomDomains);
  const [budget, setBudget] = useState<number>(user.dailyBudgetMinutes);
  const [intensity, setIntensity] = useState<SlangIntensity>(user.slangIntensity);
  const [saving, setSaving] = useState(false);

  function toggleDomain(domain: string) {
    sfx.click();
    setDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  }

  async function handleFinish() {
    sfx.unlock();
    setSaving(true);
    try {
      const updated = await apiClient.updateMe({
        displayName: displayName.trim() || user.displayName,
        doomDomains: domains,
        dailyBudgetMinutes: budget,
        slangIntensity: intensity,
        onboardingComplete: true
      });
      onComplete(updated);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pixel-panel p-6 max-w-xl mx-auto space-y-5">
      <div className="text-center space-y-1">
        <h2 className="font-pixel text-xl text-[#F4C430]">Set Up Your Cactus</h2>
        <p className="text-base text-[#F2D7A0]">
          Only per-app durations and scroll distance are tracked. Content stays on your device.
        </p>
      </div>

      <div className="pixel-subpanel p-3 text-center">
        <PixelStage
          mood="locked_in"
          timeOfDay="night"
          owlVisible={false}
          equippedCosmetic={user.equippedCosmetic}
          scale={4}
        />
      </div>

      <div>
        <label className="font-pixel text-xs text-[#F4C430] block mb-1" htmlFor="onboard-name">
          Display Name
        </label>
        <input
          id="onboard-name"
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="pixel-input w-full px-3 py-1.5 text-lg"
        />
      </div>

      <div>
        <div className="font-pixel text-xs text-[#F4C430] mb-2">Pick Doom Domains</div>
        <div className="flex flex-wrap gap-2">
          {PRESET_DOMAINS.map((d) => {
            const active = domains.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleDomain(d)}
                className={`pixel-btn px-3 py-1.5 text-xs ${
                  active ? 'bg-[#3E8E41] text-[#FFF8E7]' : 'bg-[#181A3B] text-[#FAF0D4]'
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="font-pixel text-xs text-[#F4C430] block mb-1" htmlFor="onboard-budget">
          Daily Doom Budget: {budget} min
        </label>
        <input
          id="onboard-budget"
          type="range"
          min={15}
          max={240}
          step={15}
          value={budget}
          onChange={(e) => setBudget(Number(e.target.value))}
          className="w-full accent-[#6BC25F]"
        />
      </div>

      <div>
        <div className="font-pixel text-xs text-[#F4C430] mb-2">Slang Intensity</div>
        <div className="grid grid-cols-3 gap-2">
          {(['normal', 'cooked', 'fully_brainrot'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                sfx.click();
                setIntensity(lvl);
              }}
              className={`pixel-btn py-2 px-2 text-xs ${
                intensity === lvl ? 'bg-[#6EE7F9] text-[#161616]' : 'bg-[#181A3B] text-[#FAF0D4]'
              }`}
            >
              {lvl.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleFinish()}
        disabled={saving || domains.length === 0}
        className="pixel-btn w-full py-2.5 bg-[#3E8E41] text-[#FFF8E7]"
      >
        {saving ? 'Saving...' : 'Complete Setup'}
      </button>
    </div>
  );
}
