import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { PixelCactusMini } from '../components/PixelCactusMini';
import type { EmoteKind } from '../api/types';
import { sfx } from '../lib/sound';

const EMOTES: EmoteKind[] = ['water', 'bonk', 'grass', 'skull'];

export function SocialScreen() {
  const qc = useQueryClient();
  const [handleInput, setHandleInput] = useState('');
  const [socialNotice, setSocialNotice] = useState<string | null>(null);

  const lbQuery = useQuery({
    queryKey: ['leaderboard'],
    queryFn: () => apiClient.getLeaderboard()
  });
  const friendsQuery = useQuery({
    queryKey: ['friends'],
    queryFn: () => apiClient.listFriends()
  });
  const emotesQuery = useQuery({
    queryKey: ['emotes'],
    queryFn: () => apiClient.listEmotes()
  });

  const addMutation = useMutation({
    mutationFn: (handle: string) => apiClient.addFriend(handle),
    onSuccess: (fp) => {
      sfx.click();
      setHandleInput('');
      setSocialNotice(`Sent friend request to @${fp.handle}.`);
      void qc.invalidateQueries({ queryKey: ['friends'] });
    },
    onError: (err) => {
      setSocialNotice(err instanceof Error ? err.message : 'Request failed');
    }
  });

  const acceptMutation = useMutation({
    mutationFn: (id: string) => apiClient.acceptFriend(id),
    onSuccess: () => {
      sfx.unlock();
      void qc.invalidateQueries({ queryKey: ['friends'] });
      void qc.invalidateQueries({ queryKey: ['leaderboard'] });
    }
  });

  const emoteMutation = useMutation({
    mutationFn: ({ toUserId, kind }: { toUserId: string; kind: EmoteKind }) =>
      apiClient.sendEmote(toUserId, kind),
    onSuccess: (ev) => {
      sfx.click();
      setSocialNotice(`Sent ${ev.kind} emote.`);
      void qc.invalidateQueries({ queryKey: ['emotes'] });
    }
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!handleInput.trim()) return;
    addMutation.mutate(handleInput.trim());
  }

  return (
    <div className="space-y-4">
      <div className="pixel-panel p-4 space-y-3" data-testid="leaderboard-table">
        <h2 className="font-pixel text-base">Aura Rankings</h2>
        <div className="space-y-2">
          {(lbQuery.data?.entries ?? []).map((row) => (
            <div
              key={row.userId}
              className={`flex flex-wrap items-center justify-between gap-2 border-2 border-[#161616] p-2.5 ${
                row.isSelf ? 'bg-[#FAF0D4]' : 'bg-[#FFF8E7]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-pixel text-sm w-7">#{row.rank}</span>
                <PixelCactusMini mood={row.mood} />
                <div>
                  <div className="font-pixel text-xs">
                    {row.displayName} (@{row.handle})
                  </div>
                  <div className="text-sm text-[#8C7A6B]">
                    Mood: {row.mood.replace(/_/g, ' ')} | Streak: {row.streakDays}d
                  </div>
                </div>
              </div>
              <span className="font-pixel text-sm text-[#3E8E41]">{row.auraBalance} AURA</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="pixel-panel p-4 space-y-3">
          <h3 className="font-pixel text-xs uppercase">Friends & Emotes</h3>
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="@handle"
              className="flex-1 border-2 border-[#161616] bg-[#FFF8E7] px-2 py-1 text-lg"
            />
            <button type="submit" className="pixel-btn px-3 py-1 bg-[#3E8E41] text-[#FFF8E7]">
              Add
            </button>
          </form>

          {(friendsQuery.data?.pendingIncoming ?? []).map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between border-2 border-[#161616] bg-[#FAF0D4] p-2"
            >
              <span>@{req.handle} wants to connect</span>
              <button
                type="button"
                onClick={() => acceptMutation.mutate(req.id)}
                className="pixel-btn px-2.5 py-1 bg-[#F4C430] text-xs"
              >
                Accept
              </button>
            </div>
          ))}

          {(friendsQuery.data?.friends ?? []).map((fr) => (
            <div
              key={fr.id}
              className="border-2 border-[#161616] bg-[#FFF8E7] p-2.5 space-y-2"
            >
              <div className="flex justify-between">
                <span className="font-pixel text-xs">@{fr.handle}</span>
                <span className="text-sm text-[#8C7A6B]">{fr.auraBalance} aura</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EMOTES.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => emoteMutation.mutate({ toUserId: fr.id, kind })}
                    className="pixel-btn px-2 py-0.5 text-[11px] bg-[#FAF0D4]"
                  >
                    {kind}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pixel-panel p-4 space-y-2">
          <h3 className="font-pixel text-xs uppercase">Recent Emote Activity</h3>
          {(emotesQuery.data?.emotes ?? []).map((em) => (
            <div key={em.id} className="border-b-2 border-[#D9B675] py-1.5 text-lg">
              <span className="font-pixel text-xs">@{em.fromHandle}</span> sent{' '}
              <span className="font-pixel text-xs text-[#C8603A]">{em.kind}</span>
            </div>
          ))}
          {socialNotice && <p className="text-base text-[#1F4D2B] pt-2">{socialNotice}</p>}
        </div>
      </div>
    </div>
  );
}
