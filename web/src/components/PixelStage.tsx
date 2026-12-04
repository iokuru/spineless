import { useEffect, useState } from 'react';
import type { Mood, TimeOfDay } from '../api/types';

const MOOD_ROW: Record<Mood, number> = {
  locked_in: 0,
  mid: 1,
  cooked: 2,
  terminally_online: 3
};

const BG_ROW: Record<TimeOfDay, number> = {
  morning: 0,
  day: 1,
  dusk: 2,
  night: 3
};

const ACCESSORY_COL: Record<string, number> = {
  cowboy_hat: 0,
  earbuds: 1,
  flower_crown: 2,
  tumbler_pot: 3
};

interface PixelStageProps {
  mood: Mood;
  timeOfDay: TimeOfDay;
  owlVisible: boolean;
  equippedCosmetic?: string | null;
  scale?: number;
}

export function PixelStage({
  mood,
  timeOfDay,
  owlVisible,
  equippedCosmetic,
  scale = 5
}: PixelStageProps) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const ms = mood === 'cooked' ? 180 : 260;
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % 4);
    }, ms);
    return () => window.clearInterval(id);
  }, [mood]);

  const spritePx = 32 * scale;
  const sheetPx = 128 * scale;
  const cactusRow = MOOD_ROW[mood];
  const bgRow = BG_ROW[timeOfDay];

  const bgScale = 3;
  const bgW = 160 * bgScale;
  const bgH = 96 * bgScale;

  const cosCol = equippedCosmetic ? ACCESSORY_COL[equippedCosmetic] : undefined;

  return (
    <div
      className="relative overflow-hidden border-2 border-[#161616] mx-auto select-none"
      style={{
        width: `${bgW}px`,
        maxWidth: '100%',
        height: `${bgH}px`,
        backgroundImage: 'url(/sprites/backgrounds.png)',
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${bgW}px ${384 * bgScale}px`,
        backgroundPosition: `0px -${bgRow * bgH}px`,
        imageRendering: 'pixelated'
      }}
      data-testid="pixel-stage"
      data-mood={mood}
    >
      {owlVisible && (
        <div
          aria-label="3 AM owl"
          className="pixel-sprite absolute top-6 left-7"
          style={{
            width: `${16 * 3}px`,
            height: `${16 * 3}px`,
            backgroundImage: 'url(/sprites/owl.png)',
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${64 * 3}px ${16 * 3}px`,
            backgroundPosition: `-${frame * 16 * 3}px 0px`
          }}
        />
      )}

      <div
        className="pixel-sprite absolute left-1/2 bottom-4 -translate-x-1/2"
        style={{
          width: `${spritePx}px`,
          height: `${spritePx}px`,
          backgroundImage: 'url(/sprites/cactus.png)',
          backgroundRepeat: 'no-repeat',
          backgroundSize: `${sheetPx}px ${sheetPx}px`,
          backgroundPosition: `-${frame * spritePx}px -${cactusRow * spritePx}px`
        }}
      >
        {cosCol !== undefined && (
          <div
            className="pixel-sprite w-full h-full"
            style={{
              backgroundImage: 'url(/sprites/accessories.png)',
              backgroundRepeat: 'no-repeat',
              backgroundSize: `${sheetPx}px ${spritePx}px`,
              backgroundPosition: `-${cosCol * spritePx}px 0px`
            }}
          />
        )}
      </div>
    </div>
  );
}
