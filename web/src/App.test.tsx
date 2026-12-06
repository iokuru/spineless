import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { apiClient } from './api/client';
import { detectSeason, getSeasonMeta } from './lib/seasons';

describe('Spineless web app', () => {
  beforeEach(() => {
    localStorage.clear();
    apiClient.logout();
  });

  it('detects seasons accurately across the calendar', () => {
    expect(detectSeason(new Date('2026-12-06T10:00:00Z'))).toBe('winter');
    expect(getSeasonMeta('auto', new Date('2026-12-06T10:00:15Z')).id).toBe('winter');
    expect(detectSeason(new Date('2026-03-15T10:00:00Z'))).toBe('spring');
    expect(detectSeason(new Date('2026-05-20T10:00:00Z'))).toBe('summer');
    expect(detectSeason(new Date('2026-08-15T10:00:00Z'))).toBe('monsoon');
    expect(detectSeason(new Date('2026-10-28T10:00:00Z'))).toBe('festive');
  });

  it('logs into demo mode and updates cactus mood when logging doom minutes', async () => {
    render(<App />);

    const demoBtn = await screen.findByTestId('demo-login-btn');
    fireEvent.click(demoBtn);

    const badge = await screen.findByTestId('mood-badge');
    expect(badge).toHaveTextContent(/Locked In/i);

    const minutesInput = screen.getByLabelText('Session minutes');
    fireEvent.change(minutesInput, { target: { value: '95' } });
    fireEvent.click(screen.getByTestId('log-session-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('mood-badge')).toHaveTextContent(/Cooked|Terminally Online/i);
    });
  });

  it('renders receipts, streams chat, and displays leaderboard', async () => {
    await apiClient.loginDemo();
    render(<App />);

    await screen.findByTestId('mood-badge');

    fireEvent.click(screen.getByTestId('nav-receipts'));
    await screen.findByTestId('print-receipt-btn');
    fireEvent.click(screen.getByTestId('print-receipt-btn'));
    const receipts = await screen.findAllByTestId('thermal-receipt');
    expect(receipts.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByTestId('nav-chat'));
    const input = await screen.findByTestId('chat-input');
    fireEvent.change(input, { target: { value: 'status check' } });
    fireEvent.click(screen.getByTestId('chat-send-btn'));

    await waitFor(
      () => {
        expect(screen.getByTestId('chat-thread')).toHaveTextContent('status check');
      },
      { timeout: 3000 }
    );

    const firstCount = screen.getByTestId('chat-thread').textContent ?? '';
    fireEvent.change(input, { target: { value: 'How do I stop doomscrolling?' } });
    fireEvent.click(screen.getByTestId('chat-send-btn'));
    await waitFor(
      () => {
        expect(screen.getByTestId('chat-thread')).toHaveTextContent(/friction|autopilot|timer|habit/i);
      },
      { timeout: 3000 }
    );
    expect(screen.getByTestId('chat-thread').textContent).not.toBe(firstCount);

    fireEvent.click(screen.getByTestId('nav-social'));
    await waitFor(() => {
      expect(screen.getByTestId('leaderboard-table')).toHaveTextContent('Maya');
    });
  });
});
