import lexiconData from '../../../lexicon/lexicon.json';
import type {
  AuraLedgerResponse,
  AuthResponse,
  ChatHistoryResponse,
  ChatMessage,
  EmoteEvent,
  EmoteKind,
  EmotesResponse,
  FriendProfile,
  FriendsResponse,
  IngestUsageResponse,
  LeaderboardResponse,
  Mood,
  MuseumResponse,
  PairCodeResponse,
  Receipt,
  ReceiptsListResponse,
  ScreenshotParseResponse,
  SlangIntensity,
  StatsResponse,
  StatusSnapshot,
  TimeOfDay,
  UpdateMeRequest,
  UsageEventInput,
  UserProfile
} from './types';

const STORAGE_KEY = 'spineless_static_demo_v2';

interface DemoState {
  user: UserProfile;
  doomMinutesToday: number;
  scrollMetersToday: number;
  longestSessionMinutes: number;
  lateNightActive: boolean;
  days: StatsResponse['days'];
  topApps: StatsResponse['topApps'];
  ledger: AuraLedgerResponse['entries'];
  messages: ChatMessage[];
  receipts: Receipt[];
  unlockedAchievements: string[];
  unlockedCosmetics: string[];
  friends: FriendProfile[];
  pendingIncoming: FriendProfile[];
  pendingOutgoing: FriendProfile[];
  emotes: EmoteEvent[];
  seenClientEvents: string[];
}

function evaluateMood(
  doomMinutes: number,
  budget: number,
  longest: number,
  lateNight: boolean
): Mood {
  if (doomMinutes >= 240 || lateNight) return 'terminally_online';
  if (doomMinutes >= 120) return 'cooked';
  if (doomMinutes > budget || longest >= 30) return 'mid';
  return 'locked_in';
}

function currentTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'day';
  if (h >= 18 && h < 21) return 'dusk';
  return 'night';
}

function isoDaysAgo(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function initialState(): DemoState {
  const winterNow = new Date().getMonth() === 11 || new Date().getMonth() === 0;
  return {
    user: {
      id: 'demo-user-1',
      handle: 'cactus_enjoyer',
      displayName: 'Alex',
      email: 'demo@spineless.app',
      dailyBudgetMinutes: 60,
      doomApps: [
        'com.instagram.android',
        'com.google.android.youtube',
        'com.reddit.frontpage',
        'com.discord',
        'com.snapchat.android',
        'com.twitter.android'
      ],
      doomDomains: [
        'instagram.com',
        'youtube.com',
        'reddit.com',
        'discord.com',
        'snapchat.com',
        'x.com',
        'jiocinema.com'
      ],
      slangIntensity: 'cooked',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
      equippedCosmetic: winterNow ? 'santa_hat' : 'cowboy_hat',
      onboardingComplete: true,
      notificationsEnabled: true,
      streakDays: 2,
      auraBalance: 680,
      mood: 'locked_in'
    },
    doomMinutesToday: 35,
    scrollMetersToday: 64.0,
    longestSessionMinutes: 15,
    lateNightActive: false,
    days: [
      { date: isoDaysAgo(-6), doomMinutes: 145, scrollMeters: 290.5, mood: 'cooked', auraDelta: -25, lateNightMinutes: 0 },
      { date: isoDaysAgo(-5), doomMinutes: 88, scrollMeters: 175.0, mood: 'mid', auraDelta: -15, lateNightMinutes: 0 },
      { date: isoDaysAgo(-4), doomMinutes: 42, scrollMeters: 84.0, mood: 'locked_in', auraDelta: 50, lateNightMinutes: 0 },
      { date: isoDaysAgo(-3), doomMinutes: 210, scrollMeters: 412.2, mood: 'terminally_online', auraDelta: -35, lateNightMinutes: 22 },
      { date: isoDaysAgo(-2), doomMinutes: 48, scrollMeters: 92.4, mood: 'locked_in', auraDelta: 60, lateNightMinutes: 0 },
      { date: isoDaysAgo(-1), doomMinutes: 39, scrollMeters: 76.8, mood: 'locked_in', auraDelta: 70, lateNightMinutes: 0 },
      { date: isoDaysAgo(0), doomMinutes: 35, scrollMeters: 64.0, mood: 'locked_in', auraDelta: 0, lateNightMinutes: 0 }
    ],
    topApps: [
      { appOrDomain: 'instagram.com', minutes: 355, scrollMeters: 702.5 },
      { appOrDomain: 'youtube.com', minutes: 123, scrollMeters: 251.4 },
      { appOrDomain: 'reddit.com', minutes: 81, scrollMeters: 160.8 },
      { appOrDomain: 'discord.com', minutes: 48, scrollMeters: 80.2 }
    ],
    ledger: [
      { id: 'l-5', delta: -35, reason: 'late_night_scroll', balanceAfter: 680, createdAt: new Date(Date.now() - 3600_000 * 30).toISOString() },
      { id: 'l-4', delta: 70, reason: 'locked_in_streak', balanceAfter: 715, createdAt: new Date(Date.now() - 3600_000 * 50).toISOString() },
      { id: 'l-3', delta: 60, reason: 'locked_in_streak', balanceAfter: 645, createdAt: new Date(Date.now() - 3600_000 * 72).toISOString() }
    ],
    messages: [
      { id: 'm-1', role: 'user', content: 'How am I looking today?', createdAt: new Date(Date.now() - 600_000).toISOString() },
      {
        id: 'm-2',
        role: 'cactus',
        content: 'Locked in at 35m today. Sunglasses stay on if you dodge the 2 AM feed.',
        plainEnglish: 'You stayed under your 60 minute budget today. Avoid late-night scrolling to keep your streak.',
        createdAt: new Date(Date.now() - 590_000).toISOString()
      }
    ],
    receipts: [
      {
        id: 'r-1',
        weekStart: isoDaysAgo(-7),
        weekEnd: isoDaysAgo(-1),
        totalDoomMinutes: 607,
        totalScrollMeters: 1194.9,
        topOffender: 'instagram.com',
        peakHour: 23,
        auraNet: 105,
        verdict: lexiconData.receipts.verdict.mid.cooked,
        roastLines: [
          '607 minutes spent scrolling vertical feeds.',
          '1,195 meters covered without leaving the couch.',
          'instagram.com led the damage at peak hour 23:00.'
        ],
        createdAt: new Date().toISOString()
      }
    ],
    unlockedAchievements: ['first_touch_grass', 'receipt_collector'],
    unlockedCosmetics: [
      'cowboy_hat',
      'santa_hat',
      'rain_umbrella',
      'sun_hat',
      'knit_beanie',
      'party_crown'
    ],
    friends: [
      { id: 'f-1', handle: 'locked_in_maya', displayName: 'Maya', mood: 'locked_in', auraBalance: 920, streakDays: 6, equippedCosmetic: 'flower_crown', status: 'accepted' },
      { id: 'f-2', handle: 'desert_zen', displayName: 'Sam', mood: 'locked_in', auraBalance: 780, streakDays: 4, equippedCosmetic: 'earbuds', status: 'accepted' }
    ],
    pendingIncoming: [
      { id: 'f-3', handle: 'scroll_gremlin', displayName: 'Jordan', mood: 'cooked', auraBalance: 310, streakDays: 0, equippedCosmetic: null, status: 'pending_incoming' }
    ],
    pendingOutgoing: [],
    emotes: [
      { id: 'e-1', fromUserId: 'f-1', fromHandle: 'locked_in_maya', toUserId: 'demo-user-1', kind: 'water', createdAt: new Date(Date.now() - 7200_000).toISOString() }
    ],
    seenClientEvents: []
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    // ignore storage errors
  }
  const s = initialState();
  saveState(s);
  return s;
}

function saveState(s: DemoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // ignore storage errors
  }
}

function buildStatus(s: DemoState): StatusSnapshot {
  const mood = evaluateMood(
    s.doomMinutesToday,
    s.user.dailyBudgetMinutes,
    s.longestSessionMinutes,
    s.lateNightActive
  );
  const intensity = s.user.slangIntensity as SlangIntensity;
  const statusInfo = lexiconData.statuses[mood];
  return {
    mood,
    label: statusInfo.label[intensity],
    tagline: statusInfo.tagline[intensity],
    plainEnglish: statusInfo.plain_english,
    doomMinutesToday: s.doomMinutesToday,
    scrollMetersToday: s.scrollMetersToday,
    dailyBudgetMinutes: s.user.dailyBudgetMinutes,
    longestSessionMinutes: s.longestSessionMinutes,
    lateNightActive: s.lateNightActive,
    auraBalance: s.user.auraBalance,
    auraMax: 1000,
    streakDays: s.user.streakDays,
    timeOfDay: currentTimeOfDay(),
    owlVisible: s.lateNightActive || new Date().getHours() >= 2 && new Date().getHours() < 5,
    equippedCosmetic: s.user.equippedCosmetic,
    updatedAt: new Date().toISOString()
  };
}

export const demoAdapter = {
  authDemo(): AuthResponse {
    const s = loadState();
    const st = buildStatus(s);
    s.user.mood = st.mood;
    saveState(s);
    return {
      accessToken: 'static-demo-access',
      refreshToken: 'static-demo-refresh',
      user: s.user
    };
  },

  getMe(): UserProfile {
    const s = loadState();
    s.user.mood = buildStatus(s).mood;
    return s.user;
  },

  updateMe(patch: UpdateMeRequest): UserProfile {
    const s = loadState();
    if (patch.displayName !== undefined) s.user.displayName = patch.displayName;
    if (patch.dailyBudgetMinutes !== undefined) s.user.dailyBudgetMinutes = patch.dailyBudgetMinutes;
    if (patch.doomApps !== undefined) s.user.doomApps = patch.doomApps;
    if (patch.doomDomains !== undefined) s.user.doomDomains = patch.doomDomains;
    if (patch.slangIntensity !== undefined) s.user.slangIntensity = patch.slangIntensity;
    if (patch.timezone !== undefined) s.user.timezone = patch.timezone;
    if (patch.onboardingComplete !== undefined) s.user.onboardingComplete = patch.onboardingComplete;
    if (patch.notificationsEnabled !== undefined) s.user.notificationsEnabled = patch.notificationsEnabled;
    s.user.mood = buildStatus(s).mood;
    saveState(s);
    return s.user;
  },

  getStatus(): StatusSnapshot {
    return buildStatus(loadState());
  },

  getStats(): StatsResponse {
    const s = loadState();
    const totalDoomMinutes = s.days.reduce((acc, d) => acc + d.doomMinutes, 0);
    const totalScrollMeters = s.days.reduce((acc, d) => acc + d.scrollMeters, 0);
    return {
      days: s.days,
      topApps: s.topApps,
      totalDoomMinutes,
      totalScrollMeters,
      averageDoomMinutes: Math.round(totalDoomMinutes / Math.max(1, s.days.length))
    };
  },

  getAuraLedger(): AuraLedgerResponse {
    const s = loadState();
    return { balance: s.user.auraBalance, entries: s.ledger };
  },

  ingestEvents(events: UsageEventInput[]): IngestUsageResponse {
    const s = loadState();
    let accepted = 0;
    let duplicates = 0;
    let auraDelta = 0;

    for (const ev of events) {
      if (s.seenClientEvents.includes(ev.clientEventId)) {
        duplicates++;
        continue;
      }
      s.seenClientEvents.push(ev.clientEventId);
      accepted++;
      const prevMood = buildStatus(s).mood;
      const mins = Math.max(1, Math.ceil(ev.durationSeconds / 60));
      s.doomMinutesToday += mins;
      s.scrollMetersToday += ev.scrollMeters;
      if (mins > s.longestSessionMinutes) s.longestSessionMinutes = mins;

      const startHour = new Date(ev.startedAt).getHours();
      if (startHour >= 2 && startHour < 5) s.lateNightActive = true;

      const nextMood = buildStatus(s).mood;
      if (nextMood !== prevMood) {
        const penalty = nextMood === 'terminally_online' ? -40 : nextMood === 'cooked' ? -25 : -15;
        auraDelta += penalty;
        s.user.auraBalance = Math.max(0, s.user.auraBalance + penalty);
        s.ledger.unshift({
          id: `l-${Date.now()}-${accepted}`,
          delta: penalty,
          reason: `mood_${nextMood}`,
          balanceAfter: s.user.auraBalance,
          createdAt: new Date().toISOString()
        });
      }

      const todayRow = s.days[s.days.length - 1];
      if (todayRow) {
        todayRow.doomMinutes = s.doomMinutesToday;
        todayRow.scrollMeters = s.scrollMetersToday;
        todayRow.mood = nextMood;
        todayRow.auraDelta += auraDelta;
      }

      const appRow = s.topApps.find((a) => a.appOrDomain === ev.appOrDomain);
      if (appRow) {
        appRow.minutes += mins;
        appRow.scrollMeters = Number((appRow.scrollMeters + ev.scrollMeters).toFixed(1));
      } else {
        s.topApps.push({
          appOrDomain: ev.appOrDomain,
          minutes: mins,
          scrollMeters: Number(ev.scrollMeters.toFixed(1))
        });
      }
      s.topApps.sort((a, b) => b.minutes - a.minutes);
    }

    const totalScroll = s.days.reduce((acc, d) => acc + d.scrollMeters, 0);
    const newAchievements: string[] = [];
    if (totalScroll >= 1000 && !s.unlockedAchievements.includes('kilometer_club')) {
      s.unlockedAchievements.push('kilometer_club');
      newAchievements.push('kilometer_club');
    }

    s.user.mood = buildStatus(s).mood;
    saveState(s);
    return {
      accepted,
      duplicates,
      auraDelta,
      status: buildStatus(s),
      newAchievements
    };
  },

  parseScreenshot(): ScreenshotParseResponse {
    const parsedApps = [
      { appOrDomain: 'youtube.com', minutes: 48 },
      { appOrDomain: 'instagram.com', minutes: 27 }
    ];
    const now = Date.now();
    const res = this.ingestEvents(
      parsedApps.map((p, idx) => ({
        clientEventId: `demo-shot-${now}-${idx}`,
        source: 'screenshot',
        appOrDomain: p.appOrDomain,
        startedAt: new Date(now - p.minutes * 60_000).toISOString(),
        endedAt: new Date(now).toISOString(),
        durationSeconds: p.minutes * 60,
        scrollMeters: p.minutes * 2.4
      }))
    );
    return {
      parsedApps,
      accepted: res.accepted,
      usedFallback: true,
      status: res.status
    };
  },

  listChatMessages(): ChatHistoryResponse {
    return { messages: loadState().messages };
  },

  async streamChat(content: string, onDelta: (chunk: string) => void): Promise<ChatMessage> {
    const s = loadState();
    const snap = buildStatus(s);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString()
    };
    s.messages.push(userMsg);

    const phrases = lexiconData.chat_phrases[snap.mood][s.user.slangIntensity as SlangIntensity];
    const base = phrases[(content.length + snap.doomMinutesToday) % phrases.length] ?? 'Put the phone down.';
    const reply = `${base} (${snap.doomMinutesToday}m / ${snap.dailyBudgetMinutes}m budget, ${Math.round(snap.scrollMetersToday)}m scrolled)`;

    for (const part of reply.split(' ')) {
      onDelta(`${part} `);
      await new Promise((r) => setTimeout(r, 25));
    }

    const cactusMsg: ChatMessage = {
      id: `c-${Date.now() + 1}`,
      role: 'cactus',
      content: reply,
      plainEnglish: `${snap.plainEnglish} Today: ${snap.doomMinutesToday} of ${snap.dailyBudgetMinutes} minutes used.`,
      createdAt: new Date().toISOString()
    };
    s.messages.push(cactusMsg);
    saveState(s);
    return cactusMsg;
  },

  explainMessage(messageId: string): ChatMessage {
    const s = loadState();
    const found = s.messages.find((m) => m.id === messageId);
    if (!found) {
      return {
        id: messageId,
        role: 'cactus',
        content: '',
        plainEnglish: buildStatus(s).plainEnglish,
        createdAt: new Date().toISOString()
      };
    }
    if (!found.plainEnglish) {
      found.plainEnglish = buildStatus(s).plainEnglish;
      saveState(s);
    }
    return found;
  },

  listReceipts(): ReceiptsListResponse {
    return { receipts: loadState().receipts };
  },

  generateReceipt(): Receipt {
    const s = loadState();
    const snap = buildStatus(s);
    const totalDoomMinutes = s.days.reduce((a, b) => a + b.doomMinutes, 0);
    const totalScrollMeters = s.days.reduce((a, b) => a + b.scrollMeters, 0);
    const verdict = lexiconData.receipts.verdict[snap.mood][s.user.slangIntensity as SlangIntensity];
    const rec: Receipt = {
      id: `r-${Date.now()}`,
      weekStart: isoDaysAgo(-6),
      weekEnd: isoDaysAgo(0),
      totalDoomMinutes,
      totalScrollMeters,
      topOffender: s.topApps[0]?.appOrDomain ?? 'tiktok.com',
      peakHour: 23,
      auraNet: s.days.reduce((a, b) => a + b.auraDelta, 0),
      verdict,
      roastLines: [
        `${totalDoomMinutes} minutes burned on tracked feeds this week.`,
        `${Math.round(totalScrollMeters)} meters scrolled by one thumb.`,
        `${s.topApps[0]?.appOrDomain ?? 'tiktok.com'} topped your screen time chart.`
      ],
      createdAt: new Date().toISOString()
    };
    s.receipts.unshift(rec);
    saveState(s);
    return rec;
  },

  getMuseum(): MuseumResponse {
    const s = loadState();
    const intensity = s.user.slangIntensity as SlangIntensity;
    const achKeys = Object.keys(lexiconData.achievements) as Array<keyof typeof lexiconData.achievements>;
    const rewardMap: Record<string, string | null> = {
      first_touch_grass: 'cowboy_hat',
      streak_three: 'earbuds',
      streak_seven: 'flower_crown',
      night_owl_survivor: 'tumbler_pot',
      kilometer_club: null,
      receipt_collector: null
    };
    const achievements = achKeys.map((id) => {
      const entry = lexiconData.achievements[id];
      const unlocked = s.unlockedAchievements.includes(id);
      return {
        id,
        name: entry.name[intensity],
        description: entry.description,
        unlocked,
        unlockedAt: unlocked ? new Date().toISOString() : null,
        unlockLine: unlocked ? entry.unlock_line[intensity] : null,
        rewardCosmetic: rewardMap[id] ?? null
      };
    });

    const allCos = [
      { id: 'cowboy_hat', name: 'Desert Cowboy Hat', slot: 'head' },
      { id: 'sun_hat', name: 'Straw Sun Hat', slot: 'head' },
      { id: 'knit_beanie', name: 'Cozy Knit Beanie', slot: 'head' },
      { id: 'party_crown', name: 'Festive Gold Crown', slot: 'head' },
      { id: 'rain_umbrella', name: 'Monsoon Umbrella', slot: 'umbrella' },
      { id: 'flower_crown', name: 'Bloom Crown', slot: 'head' },
      { id: 'santa_hat', name: 'Winter Santa Hat', slot: 'head' },
      { id: 'earbuds', name: 'Wired Earbuds', slot: 'head' },
      { id: 'tumbler_pot', name: 'Forty Ounce Tumbler Pot', slot: 'pot' }
    ];
    const cosmetics = allCos.map((c) => ({
      ...c,
      unlocked: s.unlockedCosmetics.includes(c.id),
      equipped: s.user.equippedCosmetic === c.id
    }));
    return { achievements, cosmetics };
  },

  equipCosmetic(cosmeticId: string): UserProfile {
    const s = loadState();
    s.user.equippedCosmetic = cosmeticId === 'none' ? null : cosmeticId;
    saveState(s);
    return s.user;
  },

  listFriends(): FriendsResponse {
    const s = loadState();
    return {
      friends: s.friends,
      pendingIncoming: s.pendingIncoming,
      pendingOutgoing: s.pendingOutgoing
    };
  },

  addFriend(handle: string): FriendProfile {
    const s = loadState();
    const clean = handle.replace(/^@/, '').trim();
    const fp: FriendProfile = {
      id: `f-${Date.now()}`,
      handle: clean,
      displayName: clean,
      mood: 'mid',
      auraBalance: 510,
      streakDays: 1,
      equippedCosmetic: null,
      status: 'pending_outgoing'
    };
    s.pendingOutgoing.push(fp);
    saveState(s);
    return fp;
  },

  acceptFriend(friendId: string): FriendProfile {
    const s = loadState();
    const idx = s.pendingIncoming.findIndex((f) => f.id === friendId);
    const found = idx >= 0 ? s.pendingIncoming.splice(idx, 1)[0] : undefined;
    const accepted: FriendProfile = found
      ? { ...found, status: 'accepted' }
      : {
          id: friendId,
          handle: 'friend',
          displayName: 'Friend',
          mood: 'locked_in',
          auraBalance: 500,
          streakDays: 1,
          equippedCosmetic: null,
          status: 'accepted'
        };
    s.friends.push(accepted);
    saveState(s);
    return accepted;
  },

  getLeaderboard(): LeaderboardResponse {
    const s = loadState();
    const all = [
      {
        userId: s.user.id,
        handle: s.user.handle,
        displayName: s.user.displayName,
        auraBalance: s.user.auraBalance,
        streakDays: s.user.streakDays,
        mood: buildStatus(s).mood,
        isSelf: true
      },
      ...s.friends.map((f) => ({
        userId: f.id,
        handle: f.handle,
        displayName: f.displayName,
        auraBalance: f.auraBalance,
        streakDays: f.streakDays,
        mood: f.mood,
        isSelf: false
      }))
    ].sort((a, b) => b.auraBalance - a.auraBalance);

    return {
      period: 'weekly',
      entries: all.map((entry, idx) => ({ ...entry, rank: idx + 1 }))
    };
  },

  listEmotes(): EmotesResponse {
    return { emotes: loadState().emotes };
  },

  sendEmote(toUserId: string, kind: EmoteKind): EmoteEvent {
    const s = loadState();
    const ev: EmoteEvent = {
      id: `e-${Date.now()}`,
      fromUserId: s.user.id,
      fromHandle: s.user.handle,
      toUserId,
      kind,
      createdAt: new Date().toISOString()
    };
    s.emotes.unshift(ev);
    saveState(s);
    return ev;
  },

  createPairCode(): PairCodeResponse {
    return {
      code: 'DEMO26',
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString()
    };
  },

  claimPairCode(): AuthResponse {
    return this.authDemo();
  }
};
