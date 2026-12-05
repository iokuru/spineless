import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { PixelCosmeticIcon } from '../components/PixelCactusMini';
import { PixelConfetti } from '../components/PixelConfetti';
import { sfx } from '../lib/sound';

export function MuseumScreen() {
  const qc = useQueryClient();
  const [confetti, setConfetti] = useState(false);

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

      <div className="pixel-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-pixel text-base">Cosmetics Wardrobe</h2>
          <button
            type="button"
            onClick={() => equipMutation.mutate('none')}
            className="pixel-btn px-3 py-1 bg-[#FAF0D4] text-xs"
          >
            Unequip
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {cosmetics.map((cos) => (
            <div
              key={cos.id}
              className={`border-2 border-[#161616] p-3 flex flex-col justify-between gap-2 text-center ${
                cos.unlocked ? 'bg-[#FAF0D4]' : 'bg-[#D9B675] opacity-70'
              }`}
            >
              <PixelCosmeticIcon cosmeticId={cos.id} />
              <div>
                <div className="font-pixel text-xs">{cos.name}</div>
                <div className="text-sm text-[#8C7A6B]">Slot: {cos.slot}</div>
              </div>
              <button
                type="button"
                disabled={!cos.unlocked || cos.equipped || equipMutation.isPending}
                onClick={() => equipMutation.mutate(cos.id)}
                className={`pixel-btn py-1.5 px-2 text-xs ${
                  cos.equipped ? 'bg-[#3E8E41] text-[#FFF8E7]' : 'bg-[#FFF8E7] text-[#161616]'
                }`}
              >
                {cos.equipped ? 'Equipped' : cos.unlocked ? 'Equip' : 'Locked'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="pixel-panel p-4 space-y-3">
        <h2 className="font-pixel text-base">Achievements</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`border-2 border-[#161616] p-3 space-y-1 ${
                ach.unlocked ? 'bg-[#FAF0D4]' : 'bg-[#D9B675] opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-xs">{ach.name}</span>
                <span
                  className={`font-pixel text-[10px] px-1.5 py-0.5 border border-[#161616] ${
                    ach.unlocked ? 'bg-[#F4C430]' : 'bg-[#FFF8E7]'
                  }`}
                >
                  {ach.unlocked ? 'UNLOCKED' : 'LOCKED'}
                </span>
              </div>
              <p className="text-base">{ach.description}</p>
              {ach.unlockLine && (
                <p className="text-sm text-[#1F4D2B]">{ach.unlockLine}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
