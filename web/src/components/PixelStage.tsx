import { useEffect, useState } from 'react';
import type { Mood, TimeOfDay } from '../api/types';
import { getSeasonMeta, resolveSeasonSky, type SeasonId } from '../lib/seasons';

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
  tumbler_pot: 3,
  santa_hat: 4,
  rain_umbrella: 5,
  sun_hat: 6,
  knit_beanie: 7,
  party_crown: 8
};

const PARTICLES = Array.from({ length: 16 }, (_, idx) => ({
  id: idx,
  leftPct: ((idx * 17 + 7) % 94) + 3,
  delaySec: ((idx * 3) % 7) * 0.45,
  durSec: 2.8 + (idx % 4) * 0.65
}));

interface PixelStageProps {
  mood: Mood;
  timeOfDay: TimeOfDay;
  owlVisible: boolean;
  equippedCosmetic?: string | null;
  seasonOverride?: SeasonId | 'auto';
  scale?: number;
}

export function PixelStage({
  mood,
  timeOfDay,
  owlVisible,
  equippedCosmetic,
  seasonOverride = 'auto',
  scale = 5
}: PixelStageProps) {
  const [frame, setFrame] = useState(0);
  const [seasonTick, setSeasonTick] = useState(() => Date.now());

  useEffect(() => {
    const ms = mood === 'cooked' ? 180 : 260;
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % 4);
    }, ms);
    return () => window.clearInterval(id);
  }, [mood]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSeasonTick(Date.now());
    }, 12_000);
    return () => window.clearInterval(id);
  }, []);

  const spritePx = 32 * scale;
  const cactusSheetPx = 128 * scale;
  const accSheetW = 288 * scale;
  const cactusRow = MOOD_ROW[mood];

  const bgScale = 3;
  const bgW = 160 * bgScale;
  const bgH = 96 * bgScale;
  const season = getSeasonMeta(seasonOverride, new Date(seasonTick));
  const resolvedTimeOfDay = resolveSeasonSky(season.id, timeOfDay, owlVisible);
  const bgRow = BG_ROW[resolvedTimeOfDay];

  const seasonalAccessory: Record<SeasonId, string> = {
    winter: 'santa_hat',
    spring: 'flower_crown',
    summer: 'sun_hat',
    monsoon: 'rain_umbrella',
    festive: 'party_crown'
  };
  const resolvedCosmetic =
    !equippedCosmetic || equippedCosmetic === 'santa_hat'
      ? seasonalAccessory[season.id]
      : equippedCosmetic;
  const cosCol = resolvedCosmetic ? ACCESSORY_COL[resolvedCosmetic] : undefined;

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
      data-season={season.id}
    >
      <div
        className="pixel-sprite absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'url(/sprites/seasons.png)',
          backgroundRepeat: 'no-repeat',
          backgroundSize: `${bgW}px ${480 * bgScale}px`,
          backgroundPosition: `0px -${season.row * bgH}px`
        }}
      />

      {season.id === 'winter' &&
        PARTICLES.map((p) => (
          <div
            key={p.id}
            aria-hidden="true"
            className="pixel-fall pointer-events-none absolute top-0"
            style={{
              left: `${p.leftPct}%`,
              width: p.id % 3 === 0 ? '6px' : '4px',
              height: p.id % 3 === 0 ? '6px' : '4px',
              backgroundColor: p.id % 2 === 0 ? '#FFF8E7' : '#6EE7F9',
              animationDelay: `${p.delaySec}s`,
              animationDuration: `${p.durSec}s`
            }}
          />
        ))}

      {season.isNewYearWindow && (
        <div className="pointer-events-none absolute top-4 right-12 flex gap-3" aria-hidden="true">
          <span className="pixel-twinkle inline-block w-2 h-2 bg-[#F4C430]" />
          <span className="pixel-twinkle inline-block w-2 h-2 bg-[#FF4F8B]" />
          <span className="pixel-twinkle inline-block w-2 h-2 bg-[#6EE7F9]" />
        </div>
      )}

      {season.id === 'monsoon' &&
        PARTICLES.map((p) => (
          <div
            key={p.id}
            aria-hidden="true"
            className="pixel-fall pointer-events-none absolute top-0"
            style={{
              left: `${p.leftPct}%`,
              width: '2px',
              height: '12px',
              backgroundColor: '#6EE7F9',
              animationDelay: `${p.delaySec * 0.4}s`,
              animationDuration: `${p.durSec * 0.45}s`
            }}
          />
        ))}

      {season.id === 'spring' &&
        PARTICLES.slice(0, 10).map((p) => (
          <div
            key={p.id}
            aria-hidden="true"
            className="pixel-fall pointer-events-none absolute top-0"
            style={{
              left: `${p.leftPct}%`,
              width: '4px',
              height: '4px',
              backgroundColor: p.id % 2 === 0 ? '#FF4F8B' : '#F4C430',
              animationDelay: `${p.delaySec}s`,
              animationDuration: `${p.durSec * 1.2}s`
            }}
          />
        ))}

      {season.id === 'summer' &&
        PARTICLES.slice(0, 10).map((p) => (
          <div
            key={p.id}
            aria-hidden="true"
            className="pixel-rise pointer-events-none absolute bottom-10"
            style={{
              left: `${p.leftPct}%`,
              width: '4px',
              height: '4px',
              backgroundColor: p.id % 2 === 0 ? '#F4C430' : '#6BC25F',
              animationDelay: `${p.delaySec * 0.7}s`,
              animationDuration: `${p.durSec * 0.9}s`
            }}
          />
        ))}

      {season.id === 'festive' &&
        PARTICLES.slice(0, 10).map((p) => (
          <div
            key={p.id}
            aria-hidden="true"
            className="pixel-rise pointer-events-none absolute bottom-12"
            style={{
              left: `${p.leftPct}%`,
              width: '4px',
              height: '4px',
              backgroundColor: p.id % 2 === 0 ? '#F4C430' : '#FF4F8B',
              animationDelay: `${p.delaySec * 0.6}s`,
              animationDuration: `${p.durSec * 0.8}s`
            }}
          />
        ))}

      {owlVisible && resolvedTimeOfDay === 'night' && (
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
          backgroundSize: `${cactusSheetPx}px ${cactusSheetPx}px`,
          backgroundPosition: `-${frame * spritePx}px -${cactusRow * spritePx}px`
        }}
      >
        {cosCol !== undefined && (
          <div
            className="pixel-sprite w-full h-full"
            style={{
              backgroundImage: 'url(/sprites/accessories.png)',
              backgroundRepeat: 'no-repeat',
              backgroundSize: `${accSheetW}px ${spritePx}px`,
              backgroundPosition: `-${cosCol * spritePx}px 0px`
            }}
          />
        )}
      </div>
    </div>
  );
}
