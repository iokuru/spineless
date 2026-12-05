import type { Mood } from '../api/types';

const MOOD_ROW: Record<Mood, number> = {
  locked_in: 0,
  mid: 1,
  cooked: 2,
  terminally_online: 3
};

const ACCESSORY_COL: Record<string, number> = {
  cowboy_hat: 0,
  earbuds: 1,
  flower_crown: 2,
  tumbler_pot: 3,
  santa_hat: 4
};

export function PixelCactusMini({ mood }: { mood: Mood }) {
  const row = MOOD_ROW[mood];
  return (
    <div
      aria-hidden="true"
      className="pixel-sprite shrink-0 border-2 border-[#8C7A6B] bg-[#181A3B]"
      style={{
        width: '32px',
        height: '32px',
        backgroundImage: 'url(/sprites/cactus.png)',
        backgroundRepeat: 'no-repeat',
        backgroundSize: '128px 128px',
        backgroundPosition: `0px -${row * 32}px`
      }}
    />
  );
}

export function PixelCosmeticIcon({ cosmeticId }: { cosmeticId: string }) {
  const col = ACCESSORY_COL[cosmeticId] ?? 0;
  return (
    <div
      aria-hidden="true"
      className="pixel-sprite mx-auto border-2 border-[#8C7A6B] bg-[#181A3B]"
      style={{
        width: '64px',
        height: '64px',
        backgroundImage: 'url(/sprites/accessories.png)',
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${160 * 2}px ${32 * 2}px`,
        backgroundPosition: `-${col * 64}px 0px`
      }}
    />
  );
}
