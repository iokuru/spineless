import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { PixelCactusMini } from '../components/PixelCactusMini';
import { PixelIcon } from '../components/PixelIcons';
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

  const rankings = lbQuery.data?.entries ?? [];
  const podiumOrder = [rankings[1], rankings[0], rankings[2]].filter(
    (e): e is NonNullable<typeof e> => Boolean(e)
  );

  return (
    <div className="space-y-4">
      <div className="pixel-panel p-4 space-y-4" data-testid="leaderboard-table">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-pixel text-base text-[#F4C430]">Aura Rankings</h2>
          <span className="text-sm text-[#6EE7F9]">Season Spine Podium</span>
        </div>

        {podiumOrder.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-3 pb-2">
            {podiumOrder.map((entry) => {
              const isFirst = entry.rank === 1;
              const isSecond = entry.rank === 2;
              const heightCls = isFirst ? 'h-20' : isSecond ? 'h-14' : 'h-10';
              const toneBorder = isFirst
                ? 'border-[#F4C430] bg-[#2B2D5E]'
                : isSecond
                  ? 'border-[#FAF0D4] bg-[#181A3B]'
                  : 'border-[#C8603A] bg-[#181A3B]';
              const standColor = isFirst
                ? 'bg-[#F4C430] text-[#161616]'
                : isSecond
                  ? 'bg-[#FAF0D4] text-[#161616]'
                  : 'bg-[#C8603A] text-[#FFF8E7]';

              return (
                <div key={entry.userId} className="flex flex-col items-center text-center gap-1.5">
                  {isFirst && <PixelIcon name="crown" size={20} className="pixel-bounce" />}
                  <div className={`p-2 border-4 ${toneBorder}`}>
                    <PixelCactusMini mood={entry.mood} />
                  </div>
                  <div className="font-pixel text-[10px] text-[#FFF8E7] truncate max-w-full">
                    {entry.displayName}
                  </div>
                  <div className="text-sm text-[#6BC25F]">{entry.auraBalance} AURA</div>
                  <div
                    className={`w-full ${heightCls} border-2 border-[#161616] flex items-center justify-center font-pixel text-sm ${standColor}`}
                  >
                    #{entry.rank}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-2">
          {rankings.map((row) => (
            <div
              key={row.userId}
              className={`pixel-subpanel flex items-center justify-between gap-2 p-2.5 ${
                row.isSelf ? 'border-[#F4C430]' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="font-pixel text-sm w-7 shrink-0 text-[#F4C430]">#{row.rank}</span>
                <PixelCactusMini mood={row.mood} />
                <div className="min-w-0">
                  <div className="font-pixel text-xs text-[#FFF8E7] truncate">
                    {row.displayName} (@{row.handle})
                  </div>
                  <div className="text-sm text-[#F2D7A0]">
                    Mood: {row.mood.replace(/_/g, ' ')} | Streak: {row.streakDays}d
                  </div>
                </div>
              </div>
              <span className="font-pixel text-xs sm:text-sm text-[#6BC25F] shrink-0">
                {row.auraBalance} AURA
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="pixel-panel p-4 space-y-3">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Friends & Emotes</h3>
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="@handle"
              className="pixel-input flex-1 px-2 py-1 text-lg"
            />
            <button type="submit" className="pixel-btn px-3 py-1 bg-[#3E8E41] text-[#FFF8E7]">
              Add
            </button>
          </form>

          {(friendsQuery.data?.pendingIncoming ?? []).map((req) => (
            <div
              key={req.id}
              className="pixel-subpanel flex items-center justify-between p-2 text-[#FAF0D4]"
            >
              <span>@{req.handle} wants to connect</span>
              <button
                type="button"
                onClick={() => acceptMutation.mutate(req.id)}
                className="pixel-btn px-2.5 py-1 bg-[#F4C430] text-[#161616] text-xs"
              >
                Accept
              </button>
            </div>
          ))}

          {(friendsQuery.data?.friends ?? []).map((fr) => (
            <div key={fr.id} className="pixel-subpanel p-2.5 space-y-2">
              <div className="flex justify-between">
                <span className="font-pixel text-xs text-[#FFF8E7]">@{fr.handle}</span>
                <span className="text-sm text-[#6BC25F]">{fr.auraBalance} aura</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EMOTES.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => emoteMutation.mutate({ toUserId: fr.id, kind })}
                    className="pixel-btn px-2 py-0.5 text-[11px] bg-[#2B2D5E] text-[#6EE7F9]"
                  >
                    {kind}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pixel-panel p-4 space-y-2">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Recent Emote Activity</h3>
          {(emotesQuery.data?.emotes ?? []).map((em) => (
            <div key={em.id} className="border-b-2 border-[#181A3B] py-1.5 text-lg text-[#FAF0D4]">
              <span className="font-pixel text-xs text-[#6EE7F9]">@{em.fromHandle}</span> sent{' '}
              <span className="font-pixel text-xs text-[#F4C430]">{em.kind}</span>
            </div>
          ))}
          {socialNotice && <p className="text-base text-[#6BC25F] pt-2">{socialNotice}</p>}
        </div>
      </div>
    </div>
  );
}
