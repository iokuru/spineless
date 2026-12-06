import { useState } from 'react';
import { apiClient } from '../api/client';
import type { SlangIntensity, UserProfile } from '../api/types';
import { PixelStage } from '../components/PixelStage';
import { detectTimeOfDay } from '../lib/seasons';
import { sfx } from '../lib/sound';

const PRESET_DOMAINS = [
  'instagram.com',
  'youtube.com',
  'reddit.com',
  'discord.com',
  'snapchat.com',
  'x.com',
  'jiocinema.com'
];

interface OnboardingScreenProps {
  user: UserProfile;
  onComplete: (updated: UserProfile) => void;
}

const RANDOM_NAMES = [
  'Desert Cactus',
  'Chai & Reels',
  'Prickly Monk',
  'Focus Bloom',
  'Midnight Spine',
  'Metro Scroller'
];

export function OnboardingScreen({ user, onComplete }: OnboardingScreenProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [domains, setDomains] = useState<string[]>(user.doomDomains);
  const [budget, setBudget] = useState<number>(user.dailyBudgetMinutes);
  const [intensity, setIntensity] = useState<SlangIntensity>(user.slangIntensity);
  const [previewCosmetic, setPreviewCosmetic] = useState<string | null | undefined>(
    user.equippedCosmetic
  );
  const [saving, setSaving] = useState(false);

  function randomizeIdentity() {
    sfx.click();
    const pick = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)] ?? 'Desert Cactus';
    const gear = [
      'santa_hat',
      'cowboy_hat',
      'flower_crown',
      'rain_umbrella',
      'sun_hat',
      'knit_beanie',
      'party_crown',
      'earbuds'
    ];
    const nextGear = gear[Math.floor(Math.random() * gear.length)] ?? 'cowboy_hat';
    setDisplayName(pick);
    setPreviewCosmetic(nextGear);
  }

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

  const filledSegments = Math.max(1, Math.min(12, Math.round(budget / 20)));

  return (
    <div className="pixel-panel p-6 max-w-xl mx-auto space-y-5">
      <div className="text-center space-y-1">
        <h2 className="font-pixel text-xl text-[#F4C430]">Set Up Your Cactus</h2>
        <p className="text-base text-[#F2D7A0]">
          Only per-app durations and scroll distance are tracked. Content stays on your device.
        </p>
      </div>

      <div className="pixel-subpanel p-3 text-center space-y-2 border-[#6EE7F9]">
        <PixelStage
          mood="locked_in"
          timeOfDay={detectTimeOfDay()}
          owlVisible={false}
          equippedCosmetic={previewCosmetic}
          scale={4}
        />
        <div className="flex items-center justify-center gap-3">
          <span className="font-pixel text-[10px] text-[#6EE7F9]">@{user.handle}</span>
          <button
            type="button"
            onClick={randomizeIdentity}
            className="pixel-btn px-2.5 py-1 bg-[#2B2D5E] text-[#F4C430] text-[10px]"
          >
            Randomize Look
          </button>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="font-pixel text-xs text-[#F4C430]" htmlFor="onboard-name">
            Display Name
          </label>
          <span className="font-pixel text-[10px] text-[#6BC25F]">
            {displayName.trim().length >= 2 ? 'Ready' : 'Min 2 chars'}
          </span>
        </div>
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

      <div className="space-y-2">
        <label className="font-pixel text-xs text-[#F4C430] block" htmlFor="onboard-budget">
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
        <div className="grid grid-cols-12 gap-1" aria-hidden="true">
          {Array.from({ length: 12 }, (_, idx) => (
            <div
              key={idx}
              className={`h-2.5 border border-[#161616] ${
                idx < filledSegments ? 'bg-[#6BC25F]' : 'bg-[#181A3B]'
              }`}
            />
          ))}
        </div>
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
              className={`pixel-btn py-2 px-1.5 text-[9px] sm:text-xs leading-tight break-words ${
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
