const apiInput = document.getElementById('api-url') as HTMLInputElement;
const domainsInput = document.getElementById('domains') as HTMLInputElement;
const statusEl = document.getElementById('status') as HTMLDivElement;
const connectBtn = document.getElementById('connect-btn') as HTMLButtonElement;
const syncBtn = document.getElementById('sync-btn') as HTMLButtonElement;

async function refreshUI(): Promise<void> {
  const st = await chrome.storage.local.get({
    apiBase: 'http://localhost:8080',
    accessToken: null,
    doomDomains: ['tiktok.com', 'instagram.com', 'youtube.com', 'reddit.com', 'x.com'],
    lastMood: 'locked_in',
    metersToday: 0,
    queue: []
  });
  apiInput.value = String(st.apiBase);
  domainsInput.value = (st.doomDomains as string[]).join(', ');
  const connected = st.accessToken ? 'Connected' : 'Disconnected';
  const queued = (st.queue as unknown[]).length;
  statusEl.textContent = `${connected} | Mood: ${String(st.lastMood)} | ${Number(st.metersToday).toFixed(1)}m | Queued: ${queued}`;
}

connectBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage(
    { type: 'demo_connect', apiBase: apiInput.value.trim() },
    () => {
      void refreshUI();
    }
  );
});

syncBtn.addEventListener('click', () => {
  const doomDomains = domainsInput.value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  chrome.runtime.sendMessage({ type: 'update_domains', doomDomains }, () => {
    chrome.runtime.sendMessage({ type: 'sync_now' }, () => {
      void refreshUI();
    });
  });
});

void refreshUI();
