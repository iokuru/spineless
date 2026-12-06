import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { PixelCosmeticIcon } from '../components/PixelCactusMini';
import { PixelConfetti } from '../components/PixelConfetti';
import { PixelWorld } from '../components/PixelWorld';
import { sfx } from '../lib/sound';

export function MuseumScreen() {
  const qc = useQueryClient();
  const [confetti, setConfetti] = useState(false);
  const [viewMode, setViewMode] = useState<'world' | 'catalog'>('world');

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: () => apiClient.getStatus()
  });

  const museumQuery = useQuery({
    queryKey: ['museum'],
    queryFn: () => apiClient.getMuseum()
  });

  const equipMutation = useMutation({
    mutationFn: (id: string) => apiClient.equipCosmetic(id),
    onSuccess: () => {
      sfx.unlock();
      setConfetti(true);
      window.setTimeout(() => setConfetti(false), 1500);
      void qc.invalidateQueries({ queryKey: ['museum'] });
      void qc.invalidateQueries({ queryKey: ['status'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    }
  });

  if (museumQuery.isLoading || !museumQuery.data) {
    return <div className="pixel-panel p-6">Loading museum...</div>;
  }

  const { achievements, cosmetics } = museumQuery.data;

  return (
    <div className="space-y-4">
      <PixelConfetti active={confetti} />

      <div className="pixel-panel p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-pixel text-base text-[#F4C430]">Museum & Wardrobe</h2>
          <p className="text-base text-[#F2D7A0]">
            Explore unlocked badges and cactus gear in 2D or catalog view.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setViewMode('world');
            }}
            className={`pixel-btn px-3 py-1.5 text-xs ${
              viewMode === 'world' ? 'bg-[#3E8E41] text-[#FFF8E7]' : 'bg-[#181A3B] text-[#FAF0D4]'
            }`}
          >
            2D Gallery
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setViewMode('catalog');
            }}
            className={`pixel-btn px-3 py-1.5 text-xs ${
              viewMode === 'catalog'
                ? 'bg-[#3E8E41] text-[#FFF8E7]'
                : 'bg-[#181A3B] text-[#FAF0D4]'
            }`}
          >
            Catalog Grid
          </button>
        </div>
      </div>

      {viewMode === 'world' && (
        <PixelWorld
          mood={statusQuery.data?.mood ?? 'locked_in'}
          equippedCosmetic={statusQuery.data?.equippedCosmetic}
          cosmetics={cosmetics}
          achievements={achievements}
          onEquipCosmetic={(id) => equipMutation.mutate(id)}
          equipPending={equipMutation.isPending}
        />
      )}

      <div className="pixel-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-pixel text-base text-[#F4C430]">Cosmetics Wardrobe</h2>
          <button
            type="button"
            onClick={() => equipMutation.mutate('none')}
            className="pixel-btn px-3 py-1 bg-[#181A3B] text-[#FAF0D4] text-xs"
          >
            Unequip
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {cosmetics.map((cos) => (
            <div
              key={cos.id}
              className={`pixel-subpanel p-3 flex flex-col justify-between gap-2 text-center ${
                cos.unlocked ? '' : 'opacity-65'
              }`}
            >
              <PixelCosmeticIcon cosmeticId={cos.id} />
              <div>
                <div className="font-pixel text-xs text-[#FFF8E7]">{cos.name}</div>
                <div className="text-sm text-[#F2D7A0]">Slot: {cos.slot}</div>
              </div>
              <button
                type="button"
                disabled={!cos.unlocked || cos.equipped || equipMutation.isPending}
                onClick={() => equipMutation.mutate(cos.id)}
                className={`pixel-btn py-1.5 px-2 text-xs ${
                  cos.equipped
                    ? 'bg-[#3E8E41] text-[#FFF8E7]'
                    : cos.unlocked
                      ? 'bg-[#F4C430] text-[#161616]'
                      : 'bg-[#2B2D5E] text-[#8C7A6B]'
                }`}
              >
                {cos.equipped ? 'Equipped' : cos.unlocked ? 'Equip' : 'Locked'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="pixel-panel p-4 space-y-3">
        <h2 className="font-pixel text-base text-[#F4C430]">Achievements</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`pixel-subpanel p-3 space-y-1 ${ach.unlocked ? '' : 'opacity-70'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-xs text-[#FFF8E7]">{ach.name}</span>
                <span
                  className={`font-pixel text-[10px] px-1.5 py-0.5 border border-[#161616] ${
                    ach.unlocked
                      ? 'bg-[#F4C430] text-[#161616]'
                      : 'bg-[#2B2D5E] text-[#F2D7A0]'
                  }`}
                >
                  {ach.unlocked ? 'UNLOCKED' : 'LOCKED'}
                </span>
              </div>
              <p className="text-base text-[#FAF0D4]">{ach.description}</p>
              {ach.unlockLine && (
                <p className="text-sm text-[#6EE7F9]">{ach.unlockLine}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
