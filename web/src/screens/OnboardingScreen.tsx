import { useState } from 'react';
import { apiClient } from '../api/client';
import type { SlangIntensity, UserProfile } from '../api/types';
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
    <div className="pixel-panel p-5 max-w-xl mx-auto space-y-5">
      <div>
        <h2 className="font-pixel text-lg">Configure Your Doom Budget</h2>
        <p className="text-base text-[#8C7A6B]">
          Only per-app durations and scroll distance are tracked. Content stays on your device.
        </p>
      </div>

      <div>
        <div className="font-pixel text-xs mb-2">Pick Doom Domains</div>
        <div className="flex flex-wrap gap-2">
          {PRESET_DOMAINS.map((d) => {
            const active = domains.includes(d);
            return (
              <button
                key={d}
                type="button"
                onClick={() => toggleDomain(d)}
                className={`pixel-btn px-3 py-1.5 text-xs ${
                  active ? 'bg-[#C8603A] text-[#FFF8E7]' : 'bg-[#FAF0D4] text-[#161616]'
                }`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="font-pixel text-xs block mb-1" htmlFor="onboard-budget">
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
          className="w-full accent-[#3E8E41]"
        />
      </div>

      <div>
        <div className="font-pixel text-xs mb-2">Slang Intensity</div>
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
                intensity === lvl ? 'bg-[#2B2D5E] text-[#6EE7F9]' : 'bg-[#FAF0D4] text-[#161616]'
              }`}
            >
              {lvl.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handleFinish}
        disabled={saving || domains.length === 0}
        className="pixel-btn w-full py-2.5 bg-[#3E8E41] text-[#FFF8E7]"
      >
        {saving ? 'Saving...' : 'Lock In Settings'}
      </button>
    </div>
  );
}
