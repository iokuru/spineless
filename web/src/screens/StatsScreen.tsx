import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/client';

export function StatsScreen() {
  const statusQuery = useQuery({ queryKey: ['status'], queryFn: () => apiClient.getStatus() });
  const statsQuery = useQuery({ queryKey: ['stats'], queryFn: () => apiClient.getStats(7) });
  const ledgerQuery = useQuery({ queryKey: ['ledger'], queryFn: () => apiClient.getAuraLedger() });

  if (statsQuery.isLoading || !statsQuery.data) {
    return <div className="pixel-panel p-6">Loading stats...</div>;
  }

  const stats = statsQuery.data;
  const budget = statusQuery.data?.dailyBudgetMinutes ?? 60;
  const maxMin = Math.max(budget * 1.5, ...stats.days.map((d) => d.doomMinutes), 60);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="pixel-panel p-3">
          <div className="font-pixel text-[11px] text-[#F4C430]">7-Day Doom</div>
          <div className="font-pixel text-xl text-[#FFF8E7]">{stats.totalDoomMinutes}m</div>
        </div>
        <div className="pixel-panel p-3">
          <div className="font-pixel text-[11px] text-[#F4C430]">Total Scrolled</div>
          <div className="font-pixel text-xl text-[#6EE7F9]">{stats.totalScrollMeters.toFixed(1)}m</div>
        </div>
        <div className="pixel-panel p-3">
          <div className="font-pixel text-[11px] text-[#F4C430]">Daily Avg</div>
          <div className="font-pixel text-xl text-[#FFF8E7]">{stats.averageDoomMinutes}m</div>
        </div>
      </div>

      <div className="pixel-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Seven Day Doom Chart</h3>
          <span className="text-sm text-[#6EE7F9]">Budget: {budget}m</span>
        </div>
        <div className="pixel-subpanel relative h-48 p-3 flex items-end gap-2">
          {stats.days.map((day) => {
            const pct = Math.max(6, Math.round((day.doomMinutes / maxMin) * 100));
            const color =
              day.mood === 'locked_in'
                ? '#6BC25F'
                : day.mood === 'mid'
                  ? '#F4C430'
                  : day.mood === 'cooked'
                    ? '#C8603A'
                    : '#FF4F8B';
            return (
              <div key={day.date} className="flex-1 flex flex-col items-center h-full justify-end">
                <span className="text-xs mb-1 text-[#F2D7A0]">{day.doomMinutes}m</span>
                <div
                  className="w-full border-2 border-[#161616]"
                  style={{ height: `${pct}%`, backgroundColor: color }}
                />
                <span className="text-xs mt-1 text-[#FFF8E7]">{day.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="pixel-panel p-4 space-y-2">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Top Offenders</h3>
          {stats.topApps.map((app) => (
            <div
              key={app.appOrDomain}
              className="flex items-center justify-between border-b border-[#8C7A6B] py-1.5"
            >
              <span>{app.appOrDomain}</span>
              <span className="font-pixel text-xs text-[#6EE7F9]">
                {app.minutes}m / {app.scrollMeters.toFixed(0)}M
              </span>
            </div>
          ))}
        </div>

        <div className="pixel-panel p-4 space-y-2">
          <h3 className="font-pixel text-xs uppercase text-[#F4C430]">Aura Ledger</h3>
          {ledgerQuery.data?.entries.slice(0, 6).map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between border-b border-[#8C7A6B] py-1.5"
            >
              <span className="text-base">{entry.reason.replace(/_/g, ' ')}</span>
              <span
                className={`font-pixel text-xs ${
                  entry.delta >= 0 ? 'text-[#6BC25F]' : 'text-[#FF4F8B]'
                }`}
              >
                {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} ({entry.balanceAfter})
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
