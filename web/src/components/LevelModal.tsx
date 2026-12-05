import { useState } from 'react';
import type { Mood, MuseumResponse, UserProfile } from '../api/types';
import { computeLevelInfo } from '../lib/level';
import { sfx } from '../lib/sound';
import { PixelCactusMini } from './PixelCactusMini';
import { PixelIcon } from './PixelIcons';

type AchievementItem = MuseumResponse['achievements'][number];

interface ProfileModalProps {
  user: UserProfile;
  mood: Mood;
  streakDays: number;
  achievements: AchievementItem[];
  onClose: () => void;
  onOpenMuseum: () => void;
}

export function ProfileModal({
  user,
  mood,
  streakDays,
  achievements,
  onClose,
  onOpenMuseum
}: ProfileModalProps) {
  const [celebrating, setCelebrating] = useState(false);
  const lvl = computeLevelInfo(user.auraBalance, streakDays);
  const pct = Math.min(100, Math.round((lvl.xpInLevel / lvl.xpPerLevel) * 100));
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161616]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Spine Profile"
    >
      {celebrating ? (
        <div className="pixel-panel max-w-md w-full p-6 text-center space-y-5 border-[#F4C430] bg-[#181A3B]">
          <div className="flex justify-center gap-3 items-center">
            <PixelIcon name="crown" size={24} className="pixel-bounce" />
            <h2 className="font-pixel text-xl text-[#F4C430]">RANK UPGRADE</h2>
            <PixelIcon name="crown" size={24} className="pixel-bounce" />
          </div>

          <div className="flex justify-center">
            <div className="p-3 bg-[#2B2D5E] border-4 border-[#6EE7F9] pixel-bounce">
              <PixelCactusMini mood={mood} />
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-pixel text-4xl text-[#6BC25F] drop-shadow-[3px_3px_0_#161616]">
              LV.{lvl.level}
            </div>
            <div className="font-pixel text-xs text-[#6EE7F9]">{lvl.title.toUpperCase()}</div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="pixel-subpanel p-3 border-[#6BC25F]">
              <div className="font-pixel text-[10px] text-[#6BC25F]">AURA POOL</div>
              <div className="text-lg text-[#FFF8E7]">{user.auraBalance} pts</div>
            </div>
            <div className="pixel-subpanel p-3 border-[#F4C430]">
              <div className="font-pixel text-[10px] text-[#F4C430]">LOCKED STREAK</div>
              <div className="text-lg text-[#FFF8E7]">{streakDays} days</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setCelebrating(false);
            }}
            className="pixel-btn w-full py-2.5 bg-[#3E8E41] text-[#FFF8E7]"
          >
            Continue
          </button>
        </div>
      ) : (
        <div className="pixel-panel max-w-lg w-full p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b-2 border-[#161616] pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-[#181A3B] border-2 border-[#6EE7F9]">
                <PixelCactusMini mood={mood} />
              </div>
              <div>
                <h2 className="font-pixel text-sm text-[#FFF8E7]">{user.displayName}</h2>
                <div className="text-base text-[#6EE7F9]">@{user.handle}</div>
                <div className="font-pixel text-[11px] text-[#F4C430] mt-0.5">
                  LV.{lvl.level} {lvl.title}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn px-2.5 py-1 bg-[#181A3B] text-[#FAF0D4] text-xs"
            >
              Close
            </button>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-pixel text-[10px] text-[#F2D7A0]">
              <span>RANK PROGRESS</span>
              <span>
                {lvl.xpInLevel} / {lvl.xpPerLevel} XP
              </span>
            </div>
            <div className="h-4 bg-[#181A3B] border-2 border-[#161616] p-0.5">
              <div className="h-full bg-[#6BC25F]" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="pixel-subpanel p-2.5">
              <div className="font-pixel text-sm text-[#6BC25F]">{user.auraBalance}</div>
              <div className="text-sm text-[#F2D7A0]">Aura Points</div>
            </div>
            <div className="pixel-subpanel p-2.5">
              <div className="font-pixel text-sm text-[#F4C430]">{streakDays}d</div>
              <div className="text-sm text-[#F2D7A0]">Locked Streak</div>
            </div>
            <div className="pixel-subpanel p-2.5">
              <div className="font-pixel text-sm text-[#6EE7F9]">
                {unlockedCount}/{achievements.length}
              </div>
              <div className="text-sm text-[#F2D7A0]">Badges</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                sfx.unlock();
                setCelebrating(true);
              }}
              className="pixel-btn px-3 py-2 bg-[#F4C430] text-[#161616] text-xs"
            >
              Rank Banner
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onClose();
                onOpenMuseum();
              }}
              className="pixel-btn px-3 py-2 bg-[#3E8E41] text-[#FFF8E7] text-xs"
            >
              Open 2D Museum
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
