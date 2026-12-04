import { pixelsToMeters } from './tracker';

let lastY = window.scrollY;
let accPixels = 0;
let startedAt = Date.now();

function flushDelta(): void {
  const meters = pixelsToMeters(accPixels);
  const now = Date.now();
  const elapsedMs = now - startedAt;
  if (meters <= 0 && elapsedMs < 5000) return;

  accPixels = 0;
  const prevStart = startedAt;
  startedAt = now;

  void chrome.runtime
    .sendMessage({
      type: 'scroll_delta',
      hostname: window.location.hostname,
      startedAt: prevStart,
      endedAt: now,
      meters
    })
    .catch(() => undefined);
}

window.addEventListener(
  'scroll',
  () => {
    const curY = window.scrollY;
    accPixels += Math.abs(curY - lastY);
    lastY = curY;
  },
  { passive: true }
);

window.setInterval(flushDelta, 15_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushDelta();
  }
});
