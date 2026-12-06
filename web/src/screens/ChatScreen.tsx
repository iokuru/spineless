import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import type { ChatMessage } from '../api/types';
import { PixelCactusMini } from '../components/PixelCactusMini';
import { sfx } from '../lib/sound';

const QUICK_PROMPTS = [
  'How do I stop doomscrolling?',
  'Tips for late-night phone habits',
  'Am I cooked today?',
  'Roast my scroll distance',
  'How do I recover aura?'
];

export function ChatScreen() {
  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [plainOpenIds, setPlainOpenIds] = useState<Record<string, boolean>>({});
  const [explainedMap, setExplainedMap] = useState<Record<string, string>>({});
  const [voiceOn, setVoiceOn] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: () => apiClient.getStatus()
  });

  const historyQuery = useQuery({
    queryKey: ['chat'],
    queryFn: () => apiClient.listChat()
  });

  function speakText(text: string) {
    if (!voiceOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 1.05;
    window.speechSynthesis.speak(utt);
  }

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      setStreamingText('');
      return apiClient.streamChat(text, (chunk) => {
        setStreamingText((prev) => (prev ?? '') + chunk);
      });
    },
    onSuccess: (saved) => {
      setStreamingText(null);
      speakText(saved.content);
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

  function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sendMutation.isPending) return;
    sfx.click();
    setInput('');
    sendMutation.mutate(trimmed);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendText(input);
  }

  const messages = historyQuery.data?.messages ?? [];
  const mood = statusQuery.data?.mood ?? 'locked_in';
  const moodLabel = statusQuery.data?.label ?? 'Locked In';

  return (
    <div className="pixel-panel overflow-hidden flex flex-col h-[600px] relative">
      <div className="bg-[#181A3B] text-[#FFF8E7] border-b-2 border-[#161616] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div
            className={`p-1 border-2 ${
              streamingText !== null ? 'border-[#6EE7F9] pixel-bounce' : 'border-[#3E8E41]'
            }`}
          >
            <PixelCactusMini mood={mood} />
          </div>
          <div>
            <div className="font-pixel text-sm text-[#F4C430]">
              CACTUS CHAT {streamingText !== null ? '...' : ''}
            </div>
            <div className="text-sm text-[#6EE7F9]">
              Status: {moodLabel} | {statusQuery.data?.doomMinutesToday ?? 0}m scrolled today
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setPrivacyOpen((v) => !v);
            }}
            className="pixel-btn px-2.5 py-1 text-xs bg-[#2B2D5E] text-[#FAF0D4]"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setVoiceOn((v) => !v);
            }}
            className={`pixel-btn px-3 py-1 text-xs ${
              voiceOn ? 'bg-[#6EE7F9] text-[#161616]' : 'bg-[#2B2D5E] text-[#FFF8E7]'
            }`}
          >
            {voiceOn ? 'Voice On' : 'Voice Off'}
          </button>
        </div>
      </div>

      {privacyOpen && (
        <div className="bg-[#2B2D5E] border-b-2 border-[#161616] px-4 py-2.5 text-base text-[#FAF0D4] flex flex-wrap items-center justify-between gap-2">
          <span>
            Privacy scope: chat reads only per-domain duration and scroll meters. Zero feed or message content is recorded.
          </span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(false)}
            className="pixel-btn px-2 py-0.5 text-[10px] bg-[#3E8E41] text-[#FFF8E7]"
          >
            Got It
          </button>
        </div>
      )}

      <div
        className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#181A3B]"
        data-testid="chat-thread"
      >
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
                  isCactus ? 'bg-[#FAF0D4] text-[#161616]' : 'bg-[#6EE7F9] text-[#161616]'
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
            <div className="max-w-[82%] p-3 border-2 border-[#161616] bg-[#FAF0D4] text-[#161616]">
              <div className="font-pixel text-[10px] mb-1 uppercase opacity-75">Cactus</div>
              <p className="text-xl leading-snug" data-testid="streaming-bubble">
                {streamingText || '...'}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-[#2B2D5E] border-t-2 border-[#161616] px-3 pt-2 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sendMutation.isPending}
            onClick={() => sendText(q)}
            className="pixel-btn px-2 py-0.5 text-[11px] bg-[#FAF0D4] text-[#161616]"
          >
            {q}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="bg-[#2B2D5E] p-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask the cactus if you are cooked..."
          maxLength={1000}
          className="flex-1 border-2 border-[#161616] bg-[#181A3B] text-[#FFF8E7] placeholder-[#8C7A6B] px-3 py-1.5 text-xl"
          data-testid="chat-input"
        />
        <button
          type="submit"
          disabled={sendMutation.isPending || !input.trim()}
          className="pixel-btn px-4 py-1.5 bg-[#3E8E41] text-[#FFF8E7]"
          data-testid="chat-send-btn"
        >
          Send
        </button>
      </form>
    </div>
  );
}
