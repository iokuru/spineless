import type {
  AuthResponse,
  IngestUsageResponse,
  StatusSnapshot,
  UsageEventInput
} from './tracker';

export async function postDemoAuth(apiBase: string): Promise<AuthResponse> {
  const res = await fetch(`${apiBase}/v1/auth/demo`, { method: 'POST' });
  if (!res.ok) throw new Error(`auth failed: ${res.status}`);
  return (await res.json()) as AuthResponse;
}

export async function postUsageBatch(
  apiBase: string,
  accessToken: string,
  events: UsageEventInput[]
): Promise<IngestUsageResponse> {
  const res = await fetch(`${apiBase}/v1/usage/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({ events })
  });
  if (!res.ok) throw new Error(`ingest failed: ${res.status}`);
  return (await res.json()) as IngestUsageResponse;
}

export async function fetchStatus(apiBase: string, accessToken: string): Promise<StatusSnapshot> {
  const res = await fetch(`${apiBase}/v1/status`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) throw new Error(`status failed: ${res.status}`);
  return (await res.json()) as StatusSnapshot;
}
