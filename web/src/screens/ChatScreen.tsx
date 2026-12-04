import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import type { ChatMessage } from '../api/types';
import { sfx } from '../lib/sound';

export function ChatScreen() {
  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [plainOpenIds, setPlainOpenIds] = useState<Record<string, boolean>>({});
  const [explainedMap, setExplainedMap] = useState<Record<string, string>>({});

  const historyQuery = useQuery({
    queryKey: ['chat'],
    queryFn: () => apiClient.listChat()
  });

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      setStreamingText('');
      return apiClient.streamChat(text, (chunk) => {
        setStreamingText((prev) => (prev ?? '') + chunk);
      });
    },
    onSuccess: () => {
      setStreamingText(null);
      void qc.invalidateQueries({ queryKey: ['chat'] });
    },
    onError: () => {
      setStreamingText(null);
    }
  });

  async function handleExplain(msg: ChatMessage) {
    sfx.click();
    if (plainOpenIds[msg.id]) {
      setPlainOpenIds((prev) => ({ ...prev, [msg.id]: false }));
      return;
    }
    if (msg.plainEnglish || explainedMap[msg.id]) {
      setPlainOpenIds((prev) => ({ ...prev, [msg.id]: true }));
      return;
    }
    const updated = await apiClient.explainChat(msg.id);
    if (updated.plainEnglish) {
      setExplainedMap((prev) => ({ ...prev, [msg.id]: updated.plainEnglish ?? '' }));
    }
    setPlainOpenIds((prev) => ({ ...prev, [msg.id]: true }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sendMutation.isPending) return;
    sfx.click();
    setInput('');
    sendMutation.mutate(trimmed);
  }

  const messages = historyQuery.data?.messages ?? [];

  return (
    <div className="pixel-panel p-4 flex flex-col h-[540px]">
      <div className="border-b-2 border-[#161616] pb-2 mb-3 flex items-center justify-between">
        <h2 className="font-pixel text-base">Cactus Chat</h2>
        <span className="text-sm text-[#8C7A6B]">Reads live screen time stats</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-1" data-testid="chat-thread">
        {messages.map((msg) => {
          const isCactus = msg.role === 'cactus';
          const showPlain = Boolean(plainOpenIds[msg.id]);
          const plainText = explainedMap[msg.id] ?? msg.plainEnglish;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isCactus ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[82%] p-3 border-2 border-[#161616] ${
                  isCactus ? 'bg-[#FAF0D4]' : 'bg-[#3E8E41] text-[#FFF8E7]'
                }`}
              >
                <div className="font-pixel text-[10px] mb-1 uppercase opacity-75">
                  {isCactus ? 'Cactus' : 'You'}
                </div>
                <p className="text-xl leading-snug">{msg.content}</p>

                {isCactus && (
                  <div className="mt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => void handleExplain(msg)}
                      className="pixel-btn px-2 py-0.5 text-[11px] bg-[#FFF8E7] text-[#161616]"
                      data-testid="explain-msg-btn"
                    >
                      {showPlain ? 'Hide Plain English' : "Explain this, I'm old"}
                    </button>
                    {showPlain && plainText && (
                      <p className="text-base bg-[#FFF8E7] border border-[#161616] p-2 mt-1">
                        {plainText}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {streamingText !== null && (
          <div className="flex flex-col items-start">
            <div className="max-w-[82%] p-3 border-2 border-[#161616] bg-[#FAF0D4]">
              <div className="font-pixel text-[10px] mb-1 uppercase opacity-75">Cactus</div>
              <p className="text-xl leading-snug" data-testid="streaming-bubble">
                {streamingText || '...'}
              </p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-3 pt-3 border-t-2 border-[#161616] flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask the cactus if you are cooked..."
          className="flex-1 border-2 border-[#161616] bg-[#FFF8E7] px-3 py-1.5 text-xl"
          data-testid="chat-input"
        />
        <button
          type="submit"
          disabled={sendMutation.isPending}
          className="pixel-btn px-4 py-1.5 bg-[#2B2D5E] text-[#6EE7F9]"
          data-testid="chat-send-btn"
        >
          Send
        </button>
      </form>
    </div>
  );
}
