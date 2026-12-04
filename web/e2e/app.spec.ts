import { expect, test } from '@playwright/test';

test('demo login, ingest mood shift, chat streaming, receipts, and leaderboard', async ({ page }) => {
  await page.goto('/');

  await page.getByTestId('demo-login-btn').click();
  await expect(page.getByTestId('mood-badge')).toContainText(/Locked In/i);

  await page.getByLabel('Session minutes').fill('95');
  await page.getByTestId('log-session-btn').click();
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
