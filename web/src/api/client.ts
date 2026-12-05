import { demoAdapter } from './demoAdapter';
import type {
  AuraLedgerResponse,
  AuthResponse,
  ChatHistoryResponse,
  ChatMessage,
  ClaimPairRequest,
  EmoteEvent,
  EmoteKind,
  EmotesResponse,
  FriendProfile,
  FriendsResponse,
  IngestUsageResponse,
  LeaderboardResponse,
  MuseumResponse,
  PairCodeResponse,
  Receipt,
  ReceiptsListResponse,
  ScreenshotParseResponse,
  StatsResponse,
  StatusSnapshot,
  UpdateMeRequest,
  UsageEventInput,
  UserProfile
} from './types';

const TOKEN_KEY = 'spineless_access_token';
const REFRESH_KEY = 'spineless_refresh_token';
const MODE_KEY = 'spineless_static_mode';
const API_BASE_KEY = 'spineless_api_base';

const DEFAULT_API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

class ApiClient {
  private accessToken: string | null =
    typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null;
  private refreshToken: string | null =
    typeof window !== 'undefined' ? localStorage.getItem(REFRESH_KEY) : null;
  private apiBase: string =
    typeof window !== 'undefined'
      ? (localStorage.getItem(API_BASE_KEY) ?? DEFAULT_API_BASE)
      : DEFAULT_API_BASE;
  private staticMode: boolean =
    (import.meta.env.VITE_STATIC_DEMO === 'true' && !this.apiBase) ||
    (typeof window !== 'undefined' && localStorage.getItem(MODE_KEY) === 'true');

  getApiBaseUrl(): string {
    return this.apiBase;
  }

  setApiBaseUrl(url: string): void {
    const clean = url.trim().replace(/\/+$/, '');
    this.apiBase = clean;
    if (typeof window !== 'undefined') {
      if (clean) {
        localStorage.setItem(API_BASE_KEY, clean);
      } else {
        localStorage.removeItem(API_BASE_KEY);
      }
    }
  }

  isAuthenticated(): boolean {
    return Boolean(this.accessToken);
  }

  isStaticMode(): boolean {
    return this.staticMode;
  }

  private saveTokens(auth: AuthResponse, isStatic: boolean): void {
    this.accessToken = auth.accessToken;
    this.refreshToken = auth.refreshToken;
    this.staticMode = isStatic;
    if (typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, auth.accessToken);
      localStorage.setItem(REFRESH_KEY, auth.refreshToken);
      localStorage.setItem(MODE_KEY, String(isStatic));
    }
  }

  private shouldUseStaticDemo(): boolean {
    if (this.apiBase) return false;
    if (import.meta.env.VITE_STATIC_DEMO === 'true') return true;
    if (typeof window === 'undefined') return false;
    const h = window.location.hostname;
    return h.endsWith('.vercel.app') || h.endsWith('.netlify.app');
  }

  logout(): void {
    const rt = this.refreshToken;
    const wasStatic = this.staticMode;
    this.accessToken = null;
    this.refreshToken = null;
    this.staticMode = false;
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
      localStorage.removeItem(MODE_KEY);
    }
    if (rt && !wasStatic) {
      void fetch(`${this.apiBase}/v1/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt })
      }).catch(() => undefined);
    }
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init?.headers as Record<string, string> | undefined)
    };
    if (this.accessToken) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    }

    let res = await fetch(`${this.apiBase}${path}`, { ...init, headers });
    if (res.status === 401 && this.refreshToken) {
      const ref = await fetch(`${this.apiBase}/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken })
      });
      if (ref.ok) {
        const auth = (await ref.json()) as AuthResponse;
        this.saveTokens(auth, false);
        headers.Authorization = `Bearer ${auth.accessToken}`;
        res = await fetch(`${this.apiBase}${path}`, { ...init, headers });
      }
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  async loginDemo(): Promise<AuthResponse> {
    if (this.shouldUseStaticDemo()) {
      const auth = demoAdapter.authDemo();
      this.saveTokens(auth, true);
      return auth;
    }
    try {
      const res = await fetch(`${this.apiBase}/v1/auth/demo`, { method: 'POST' });
      if (!res.ok) throw new Error('demo endpoint failed');
      const auth = (await res.json()) as AuthResponse;
      this.saveTokens(auth, false);
      return auth;
    } catch {
      const auth = demoAdapter.authDemo();
      this.saveTokens(auth, true);
      return auth;
    }
  }

  async createPairCode(): Promise<PairCodeResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.createPairCode());
    return this.request<PairCodeResponse>('/v1/auth/pair', { method: 'POST' });
  }

  async claimPairCode(code: string): Promise<AuthResponse> {
    if (this.shouldUseStaticDemo()) {
      const auth = demoAdapter.claimPairCode();
      this.saveTokens(auth, true);
      return auth;
    }
    const payload: ClaimPairRequest = { code, deviceName: 'Web Browser', platform: 'web' };
    const auth = await this.request<AuthResponse>('/v1/auth/pair/claim', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    this.saveTokens(auth, false);
    return auth;
  }

  async loginGoogle(idToken: string): Promise<AuthResponse> {
    const auth = await this.request<AuthResponse>('/v1/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken, deviceName: 'Web Browser', platform: 'web' })
    });
    this.saveTokens(auth, false);
    return auth;
  }

  getMe(): Promise<UserProfile> {
    if (this.staticMode) return Promise.resolve(demoAdapter.getMe());
    return this.request<UserProfile>('/v1/me');
  }

  updateMe(patch: UpdateMeRequest): Promise<UserProfile> {
    if (this.staticMode) return Promise.resolve(demoAdapter.updateMe(patch));
    return this.request<UserProfile>('/v1/me', { method: 'PATCH', body: JSON.stringify(patch) });
  }

  getStatus(): Promise<StatusSnapshot> {
    if (this.staticMode) return Promise.resolve(demoAdapter.getStatus());
    return this.request<StatusSnapshot>('/v1/status');
  }

  getStats(days = 7): Promise<StatsResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.getStats());
    return this.request<StatsResponse>(`/v1/stats?days=${days}`);
  }

  getAuraLedger(): Promise<AuraLedgerResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.getAuraLedger());
    return this.request<AuraLedgerResponse>('/v1/aura/ledger');
  }

  ingestUsage(events: UsageEventInput[]): Promise<IngestUsageResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.ingestEvents(events));
    return this.request<IngestUsageResponse>('/v1/usage/events', {
      method: 'POST',
      body: JSON.stringify({ events })
    });
  }

  uploadScreenshot(imageBase64: string, mimeType: string): Promise<ScreenshotParseResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.parseScreenshot());
    return this.request<ScreenshotParseResponse>('/v1/usage/screenshot', {
      method: 'POST',
      body: JSON.stringify({
        imageBase64,
        mimeType,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      })
    });
  }

  listChat(): Promise<ChatHistoryResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.listChatMessages());
    return this.request<ChatHistoryResponse>('/v1/chat/messages');
  }

  async streamChat(content: string, onDelta: (chunk: string) => void): Promise<ChatMessage> {
    if (this.staticMode) {
      return demoAdapter.streamChat(content, onDelta);
    }

    const res = await fetch(`${this.apiBase}/v1/chat/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {})
      },
      body: JSON.stringify({ content })
    });
    if (!res.ok || !res.body) {
      throw new Error(`chat failed: ${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let doneMsg: ChatMessage | null = null;
    let currentEvent = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trimEnd();
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          const rawData = line.slice(5).trim();
          if (currentEvent === 'delta') {
            const parsed = JSON.parse(rawData) as { chunk: string };
            onDelta(parsed.chunk);
          } else if (currentEvent === 'done') {
            doneMsg = JSON.parse(rawData) as ChatMessage;
          }
        }
      }
    }

    if (!doneMsg) {
      throw new Error('stream ended without message payload');
    }
    return doneMsg;
  }

  explainChat(messageId: string): Promise<ChatMessage> {
    if (this.staticMode) return Promise.resolve(demoAdapter.explainMessage(messageId));
    return this.request<ChatMessage>('/v1/chat/explain', {
      method: 'POST',
      body: JSON.stringify({ messageId })
    });
  }

  listReceipts(): Promise<ReceiptsListResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.listReceipts());
    return this.request<ReceiptsListResponse>('/v1/receipts');
  }

  generateReceipt(): Promise<Receipt> {
    if (this.staticMode) return Promise.resolve(demoAdapter.generateReceipt());
    return this.request<Receipt>('/v1/receipts/generate', { method: 'POST' });
  }

  getMuseum(): Promise<MuseumResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.getMuseum());
    return this.request<MuseumResponse>('/v1/museum');
  }

  equipCosmetic(cosmeticId: string): Promise<UserProfile> {
    if (this.staticMode) return Promise.resolve(demoAdapter.equipCosmetic(cosmeticId));
    return this.request<UserProfile>(`/v1/cosmetics/${encodeURIComponent(cosmeticId)}/equip`, {
      method: 'POST'
    });
  }

  listFriends(): Promise<FriendsResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.listFriends());
    return this.request<FriendsResponse>('/v1/friends');
  }

  addFriend(handle: string): Promise<FriendProfile> {
    if (this.staticMode) return Promise.resolve(demoAdapter.addFriend(handle));
    return this.request<FriendProfile>('/v1/friends', {
      method: 'POST',
      body: JSON.stringify({ handle })
    });
  }

  acceptFriend(friendId: string): Promise<FriendProfile> {
    if (this.staticMode) return Promise.resolve(demoAdapter.acceptFriend(friendId));
    return this.request<FriendProfile>(`/v1/friends/${encodeURIComponent(friendId)}/accept`, {
      method: 'POST'
    });
  }

  getLeaderboard(): Promise<LeaderboardResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.getLeaderboard());
    return this.request<LeaderboardResponse>('/v1/leaderboard');
  }

  listEmotes(): Promise<EmotesResponse> {
    if (this.staticMode) return Promise.resolve(demoAdapter.listEmotes());
    return this.request<EmotesResponse>('/v1/emotes');
  }

  sendEmote(toUserId: string, kind: EmoteKind): Promise<EmoteEvent> {
    if (this.staticMode) return Promise.resolve(demoAdapter.sendEmote(toUserId, kind));
    return this.request<EmoteEvent>('/v1/emotes', {
      method: 'POST',
      body: JSON.stringify({ toUserId, kind })
    });
  }
}

export const apiClient = new ApiClient();
