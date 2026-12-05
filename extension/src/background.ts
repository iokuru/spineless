import { fetchStatus, postClaimPairCode, postDemoAuth, postUsageBatch } from './client';
import { buildUsageEvent, matchDoomDomain, type UsageEventInput } from './tracker';

interface StoredState {
  apiBase: string;
  accessToken: string | null;
  doomDomains: string[];
  queue: UsageEventInput[];
  lastMood: string;
  metersToday: number;
}

const DEFAULT_STATE: StoredState = {
  apiBase: 'http://localhost:8080',
  accessToken: null,
  doomDomains: [
    'instagram.com',
    'youtube.com',
    'snapchat.com',
    'sharechat.com',
    'mojapp.in',
    'x.com',
    'reddit.com',
    'jiocinema.com'
  ],
  queue: [],
  lastMood: 'locked_in',
  metersToday: 0
};

async function loadState(): Promise<StoredState> {
  const raw = await chrome.storage.local.get(DEFAULT_STATE);
  return raw as StoredState;
}

async function flushQueue(): Promise<void> {
  const st = await loadState();
  if (!st.accessToken || st.queue.length === 0) return;
  try {
    const res = await postUsageBatch(st.apiBase, st.accessToken, st.queue);
    await chrome.storage.local.set({
      queue: [],
      lastMood: res.status.mood,
      metersToday: res.status.scrollMetersToday
    });
    await chrome.action.setBadgeText({ text: res.status.mood === 'locked_in' ? 'OK' : '!!' });
  } catch {
    // keep queued events for retry
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void chrome.alarms.create('flush_usage', { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'flush_usage') {
    void flushQueue();
  }
});

interface IncomingMessage {
  type: string;
  hostname?: string;
  startedAt?: number;
  endedAt?: number;
  meters?: number;
  apiBase?: string;
  code?: string;
  doomDomains?: string[];
}

chrome.runtime.onMessage.addListener((msg: IncomingMessage, _sender, sendResponse) => {
  if (msg.type === 'scroll_delta' && msg.hostname && msg.startedAt && msg.endedAt) {
    void (async () => {
      const st = await loadState();
      const matched = matchDoomDomain(msg.hostname ?? '', st.doomDomains);
      if (!matched) {
        sendResponse({ tracked: false });
        return;
      }
      const ev = buildUsageEvent(matched, msg.startedAt ?? Date.now(), msg.endedAt ?? Date.now(), msg.meters ?? 0);
      const nextQueue = [...st.queue, ev].slice(-200);
      await chrome.storage.local.set({ queue: nextQueue });
      await flushQueue();
      sendResponse({ tracked: true });
    })();
    return true;
  }

  if (msg.type === 'demo_connect') {
    void (async () => {
      const st = await loadState();
      const apiBase = msg.apiBase ?? st.apiBase;
      const auth = await postDemoAuth(apiBase);
      const snap = await fetchStatus(apiBase, auth.accessToken);
      await chrome.storage.local.set({
        apiBase,
        accessToken: auth.accessToken,
        doomDomains: auth.user.doomDomains,
        lastMood: snap.mood,
        metersToday: snap.scrollMetersToday
      });
      sendResponse({ ok: true, mood: snap.mood, metersToday: snap.scrollMetersToday });
    })().catch((err: unknown) => {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : 'connect failed' });
    });
    return true;
  }

  if (msg.type === 'claim_pair' && msg.code) {
    void (async () => {
      const st = await loadState();
      const apiBase = msg.apiBase ?? st.apiBase;
      const auth = await postClaimPairCode(apiBase, msg.code ?? '');
      const snap = await fetchStatus(apiBase, auth.accessToken);
      await chrome.storage.local.set({
        apiBase,
        accessToken: auth.accessToken,
        doomDomains: auth.user.doomDomains,
        lastMood: snap.mood,
        metersToday: snap.scrollMetersToday
      });
      sendResponse({ ok: true, mood: snap.mood, metersToday: snap.scrollMetersToday });
    })().catch((err: unknown) => {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : 'pair failed' });
    });
    return true;
  }

  if (msg.type === 'sync_now') {
    void flushQueue().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'update_domains' && msg.doomDomains) {
    void chrome.storage.local.set({ doomDomains: msg.doomDomains }).then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});
