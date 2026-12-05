import { expect, test } from '@playwright/test';

test('login, ingest mood shift, chat streaming, receipts, and leaderboard', async ({ page, request }) => {
  await page.goto('/');

  await page.getByTestId('demo-login-btn').click();
  await expect(page.getByTestId('mood-badge')).toContainText(/Locked In/i);

  if (process.env.E2E_BASE_URL) {
    const token = await page.evaluate(() => localStorage.getItem('spineless_access_token'));
    expect(token).toBeTruthy();

    const now = Date.now();
    const res = await request.post(`${process.env.E2E_BASE_URL}/v1/usage/events`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        events: [
          {
            clientEventId: `ext-ci-${now}`,
            source: 'extension',
            appOrDomain: 'instagram.com',
            startedAt: new Date(now - 95 * 60_000).toISOString(),
            endedAt: new Date(now).toISOString(),
            durationSeconds: 95 * 60,
            scrollMeters: 210.5
          }
        ]
      }
    });
    expect(res.ok()).toBeTruthy();
    await page.reload();
  } else {
    await page.getByLabel('Session minutes').fill('95');
    await page.getByTestId('log-session-btn').click();
  }

  await expect(page.getByTestId('mood-badge')).toContainText(/Cooked|Terminally Online/i);

  await page.getByTestId('nav-chat').click();
  await page.getByTestId('chat-input').fill('am i cooked');
  await page.getByTestId('chat-send-btn').click();
  await expect(page.getByTestId('chat-thread')).toContainText('am i cooked');
  await expect(page.getByTestId('explain-msg-btn').last()).toBeVisible();

  await page.getByTestId('nav-receipts').click();
  await page.getByTestId('print-receipt-btn').click();
  await expect(page.getByTestId('thermal-receipt').first()).toBeVisible();

  await page.getByTestId('nav-social').click();
  await expect(page.getByTestId('leaderboard-table')).toContainText('Maya');
});
