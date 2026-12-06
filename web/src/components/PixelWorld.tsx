import { useEffect, useState, type MouseEvent } from 'react';
import type { Mood, MuseumResponse } from '../api/types';
import { detectTimeOfDay, getSeasonMeta, resolveSeasonSky } from '../lib/seasons';
import { sfx } from '../lib/sound';
import { PixelCactusMini, PixelCosmeticIcon } from './PixelCactusMini';
import { PixelIcon } from './PixelIcons';

type AchievementItem = MuseumResponse['achievements'][number];
type CosmeticItem = MuseumResponse['cosmetics'][number];

interface PixelWorldProps {
  mood: Mood;
  equippedCosmetic?: string | null;
  cosmetics: CosmeticItem[];
  achievements: AchievementItem[];
  onEquipCosmetic: (id: string) => void;
  equipPending: boolean;
}

const WORLD_W = 680;
const WORLD_H = 340;
const STEP = 26;

const EMOTES = [
  { id: 'wave', label: 'Wave', bubble: 'Locked in!' },
  { id: 'sip', label: 'Sip', bubble: 'Hydrate up.' },
  { id: 'flex', label: 'Flex', bubble: 'Pure aura.' },
  { id: 'skull', label: 'Skull', bubble: 'Put phone down.' }
];

type InspectItem =
  | { kind: 'cosmetic'; item: CosmeticItem; x: number; y: number }
  | { kind: 'achievement'; item: AchievementItem; x: number; y: number };

export function PixelWorld({
  mood,
  equippedCosmetic,
  cosmetics,
  achievements,
  onEquipCosmetic,
  equipPending
}: PixelWorldProps) {
  const [pos, setPos] = useState({ x: WORLD_W / 2, y: WORLD_H - 72 });
  const [moving, setMoving] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [selected, setSelected] = useState<InspectItem | null>(null);
  const [seasonTick, setSeasonTick] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setSeasonTick(Date.now());
    }, 12_000);
    return () => window.clearInterval(id);
  }, []);

  const season = getSeasonMeta('auto', new Date(seasonTick));
  const bgRowMap = { morning: 0, day: 1, dusk: 2, night: 3 } as const;
  const worldSky = resolveSeasonSky(season.id, detectTimeOfDay(new Date(seasonTick)), false);
  const worldBgY = bgRowMap[worldSky] * 204;

  const cosSlice = cosmetics.slice(0, 8);
  const cosGap = cosSlice.length > 1 ? 560 / (cosSlice.length - 1) : 0;

  const stands: InspectItem[] = [
    ...cosSlice.map((item, idx) => ({
      kind: 'cosmetic' as const,
      item,
      x: Math.round(60 + idx * cosGap),
      y: 122
    })),
    ...achievements.slice(0, 4).map((item, idx) => ({
      kind: 'achievement' as const,
      item,
      x: 128 + idx * 140,
      y: 232
    }))
  ];

  function moveBy(dx: number, dy: number) {
    setMoving(true);
    setPos((prev) => {
      const nx = Math.max(36, Math.min(WORLD_W - 36, prev.x + dx));
      const ny = Math.max(92, Math.min(WORLD_H - 38, prev.y + dy));
      const nearest = stands.find((s) => Math.hypot(s.x - nx, s.y - ny) < 58) ?? null;
      if (nearest) setSelected(nearest);
      return { x: nx, y: ny };
    });
    window.setTimeout(() => setMoving(false), 140);
  }

  function triggerEmote(text: string) {
    sfx.click();
    setBubble(text);
    window.setTimeout(() => {
      setBubble((cur) => (cur === text ? null : cur));
    }, 2200);
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        moveBy(0, -STEP);
      } else if (k === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        moveBy(0, STEP);
      } else if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        moveBy(-STEP, 0);
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        moveBy(STEP, 0);
      } else if (k === 'g') {
        triggerEmote(EMOTES[0]?.bubble ?? 'Locked in!');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleFloorClick(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const clickY = ((e.clientY - rect.top) / rect.height) * WORLD_H;
    const clampedX = Math.max(36, Math.min(WORLD_W - 36, Math.round(clickX)));
    const clampedY = Math.max(92, Math.min(WORLD_H - 38, Math.round(clickY)));
    setMoving(true);
    setPos({ x: clampedX, y: clampedY });
    const nearest = stands.find((s) => Math.hypot(s.x - clampedX, s.y - clampedY) < 62) ?? null;
    if (nearest) {
      sfx.click();
      setSelected(nearest);
    }
    window.setTimeout(() => setMoving(false), 140);
  }

  return (
    <div className="pixel-panel p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-pixel text-sm text-[#F4C430]">2D CACTUS MUSEUM</h3>
          <p className="text-base text-[#F2D7A0]">
            Move with WASD, Arrow Keys, or click any tile to inspect stands.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EMOTES.map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => triggerEmote(em.bubble)}
              className="pixel-btn px-2.5 py-1 bg-[#181A3B] text-[#6EE7F9] text-[10px]"
            >
              {em.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div
          onClick={handleFloorClick}
          className="relative mx-auto border-4 border-[#161616] select-none overflow-hidden"
          style={{
            width: `${WORLD_W}px`,
            height: `${WORLD_H}px`,
            backgroundColor: '#181A3B'
          }}
          data-testid="pixel-world-stage"
        >
          <div
            className="pixel-sprite absolute inset-x-0 top-0 h-20 border-b-4 border-[#161616]"
            style={{
              backgroundImage: 'url(/sprites/seasons.png), url(/sprites/backgrounds.png)',
              backgroundSize: '680px 1020px, 680px 816px',
              backgroundPosition: `0px -${season.row * 204}px, 0px -${worldBgY}px`,
              opacity: 0.9
            }}
          />

          <div
            className="absolute inset-x-0 top-20 bottom-0"
            style={{
              backgroundColor: '#2B2D5E',
              backgroundImage:
                'linear-gradient(#181A3B 2px, transparent 2px), linear-gradient(90deg, #181A3B 2px, transparent 2px)',
              backgroundSize: '34px 34px'
            }}
          />

          <div
            className="absolute left-1/2 -translate-x-1/2 top-24 bottom-3 w-20 bg-[#994224] border-x-4 border-[#F4C430]"
            aria-hidden="true"
          />

          {stands.map((stand) => {
            const unlocked = stand.item.unlocked;
            const isSelected =
              selected?.kind === stand.kind && selected.item.id === stand.item.id;
            const borderCol =
              stand.kind === 'cosmetic'
                ? unlocked
                  ? 'border-[#6EE7F9]'
                  : 'border-[#8C7A6B]'
                : unlocked
                  ? 'border-[#F4C430]'
                  : 'border-[#8C7A6B]';

            return (
              <button
                key={`${stand.kind}-${stand.item.id}`}
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  sfx.click();
                  setPos({ x: stand.x, y: Math.min(WORLD_H - 36, stand.y + 38) });
                  setSelected(stand);
                }}
                style={{ left: `${stand.x - 28}px`, top: `${stand.y - 28}px` }}
                className={`absolute w-14 h-14 bg-[#181A3B] border-4 ${borderCol} flex flex-col items-center justify-center p-1 transition-transform hover:-translate-y-1 ${
                  isSelected ? 'ring-2 ring-[#FFF8E7]' : ''
                }`}
                aria-label={stand.item.name}
              >
                {stand.kind === 'cosmetic' ? (
                  <PixelCosmeticIcon cosmeticId={stand.item.id} scale={1} />
                ) : unlocked ? (
                  <PixelIcon name="crown" size={20} />
                ) : (
                  <PixelIcon name="lock" size={20} />
                )}
              </button>
            );
          })}

          <div
            style={{ left: `${pos.x - 18}px`, top: `${pos.y - 18}px` }}
            className={`absolute z-20 flex flex-col items-center transition-all duration-100 pointer-events-none ${
              moving ? 'pixel-bounce' : ''
            }`}
          >
            {bubble && (
              <div className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FAF0D4] text-[#161616] border-2 border-[#161616] px-2 py-0.5 font-pixel text-[9px]">
                {bubble}
              </div>
            )}
            <div className="p-0.5 bg-[#181A3B]/80 border-2 border-[#6BC25F]">
              <PixelCactusMini mood={mood} />
            </div>
            {equippedCosmetic && equippedCosmetic !== 'none' && (
              <div className="font-pixel text-[8px] text-center text-[#F4C430] bg-[#161616] px-1 mt-0.5">
                {equippedCosmetic.replace('_', ' ')}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => moveBy(-STEP, 0)}
            className="pixel-btn px-2.5 py-1 bg-[#181A3B] text-[#FAF0D4] text-xs"
            aria-label="Move left"
          >
            &lt;
          </button>
          <button
            type="button"
            onClick={() => moveBy(0, -STEP)}
            className="pixel-btn px-2.5 py-1 bg-[#181A3B] text-[#FAF0D4] text-xs"
            aria-label="Move up"
          >
            ^
          </button>
          <button
            type="button"
            onClick={() => moveBy(0, STEP)}
            className="pixel-btn px-2.5 py-1 bg-[#181A3B] text-[#FAF0D4] text-xs"
            aria-label="Move down"
          >
            v
          </button>
          <button
            type="button"
            onClick={() => moveBy(STEP, 0)}
            className="pixel-btn px-2.5 py-1 bg-[#181A3B] text-[#FAF0D4] text-xs"
            aria-label="Move right"
          >
            &gt;
          </button>
        </div>

        {selected ? (
          <div className="pixel-subpanel flex-1 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-pixel text-xs text-[#F4C430]">{selected.item.name}</div>
              <div className="text-base text-[#FAF0D4]">
                {selected.kind === 'cosmetic'
                  ? `Slot: ${selected.item.slot} (${selected.item.unlocked ? 'Unlocked' : 'Locked'})`
                  : selected.item.description}
              </div>
            </div>
            {selected.kind === 'cosmetic' && (
              <button
                type="button"
                disabled={!selected.item.unlocked || selected.item.equipped || equipPending}
                onClick={() => onEquipCosmetic(selected.item.id)}
                className={`pixel-btn px-3 py-1 text-xs ${
                  selected.item.equipped
                    ? 'bg-[#3E8E41] text-[#FFF8E7]'
                    : 'bg-[#F4C430] text-[#161616]'
                }`}
              >
                {selected.item.equipped
                  ? 'Equipped'
                  : selected.item.unlocked
                    ? 'Equip'
                    : 'Locked'}
              </button>
            )}
          </div>
        ) : (
          <div className="text-base text-[#F2D7A0] flex-1">
            Walk up to any pedestal or stand to inspect or equip cosmetics.
          </div>
        )}
      </div>
    </div>
  );
}
