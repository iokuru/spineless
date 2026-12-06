import type { ChatMessage, SlangIntensity, StatusSnapshot } from './types';

interface CoachReply {
  content: string;
  plainEnglish: string;
}

type Intent =
  | 'addiction'
  | 'sleep'
  | 'focus'
  | 'aura_guide'
  | 'roast_apps'
  | 'status'
  | 'greeting'
  | 'general';

function classifyIntent(prompt: string): Intent {
  const q = prompt.toLowerCase().trim();
  if (/^(hi|hello|hey|yo|sup|hola)\b/.test(q) && q.split(/\s+/).length <= 4) {
    return 'greeting';
  }
  if (/sleep|night|bed|insomnia|midnight|owl|tired|late/.test(q)) {
    return 'sleep';
  }
  if (/focus|study|work|concentrat|procrast|exam|deep|distract|pomodoro|productiv/.test(q)) {
    return 'focus';
  }
  if (/addict|habit|doomscroll|doom scroll|stop|quit|crav|reduce|control|limit|dopamine|phone usage|screen time|improve|better|overwhelmed|bored/.test(q)) {
    return 'addiction';
  }
  if (/aura|recover|streak|how.*work|guide|museum|receipt|budget|earn|level|reward/.test(q)) {
    return 'aura_guide';
  }
  if (/roast|distance|meter|top|app|worst|instagram|youtube|reddit|discord|snap/.test(q)) {
    return 'roast_apps';
  }
  if (/cooked|looking|status|how am i|check|today|doing|score|mood/.test(q)) {
    return 'status';
  }
  return 'general';
}

function pickFresh(candidates: CoachReply[], seed: number, recentTexts: Set<string>): CoachReply {
  const start = Math.abs(seed) % candidates.length;
  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[(start + i) % candidates.length];
    if (item && !recentTexts.has(item.content)) {
      return item;
    }
  }
  return candidates[start] ?? candidates[0] ?? {
    content: 'Take a five-minute screen break, drink water, and step away from infinite feeds.',
    plainEnglish: 'Pause scrolling for five minutes and reset offline.'
  };
}

function stableHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function buildCoachReply(opts: {
  prompt: string;
  snap: StatusSnapshot;
  topApp: string;
  intensity: SlangIntensity;
  history: ChatMessage[];
}): CoachReply {
  const { prompt, snap, topApp, intensity, history } = opts;
  const intent = classifyIntent(prompt);
  const leftMin = Math.max(0, snap.dailyBudgetMinutes - snap.doomMinutesToday);
  const overMin = Math.max(0, snap.doomMinutesToday - snap.dailyBudgetMinutes);
  const meters = Math.round(snap.scrollMetersToday);
  const recentTexts = new Set(
    history.filter((m) => m.role === 'cactus').slice(-10).map((m) => m.content)
  );
  const toneNote =
    intensity === 'fully_brainrot'
      ? 'Keep the feeds starved.'
      : intensity === 'cooked'
        ? 'No autopilot scrolling today.'
        : 'Small steady boundaries win.';
  const seed = stableHash(prompt) + history.length;

  const pools: Record<Intent, CoachReply[]> = {
    greeting: [
      {
        content: `Hey! Right now you are ${snap.label} (${snap.doomMinutesToday}m / ${snap.dailyBudgetMinutes}m). Ask me how to curb ${topApp}, improve sleep habits, or protect your ${snap.streakDays}d streak.`,
        plainEnglish: `Greeting with current status: ${snap.doomMinutesToday} of ${snap.dailyBudgetMinutes} minutes used.`
      },
      {
        content: `Desert check-in ready (${snap.auraBalance} Aura). Want practical ways to stop doomscrolling or a breakdown of your ${meters}m scrolled today?`,
        plainEnglish: `Ready to help with focus strategies or inspect your ${meters} meters scrolled today.`
      }
    ],
    addiction: [
      {
        content: `Break the loop by adding friction to ${topApp}: log out after use, switch your screen to grayscale after 9 PM, and keep a 10-minute offline substitute ready (water, stretch, or notebook). You still have ${leftMin}m left today.`,
        plainEnglish: `Practical tip: add friction before opening ${topApp}, use grayscale at night, and swap cravings for a 10-minute offline action. (${leftMin}m remaining.)`
      },
      {
        content: `Most phone addiction is reflex, not desire. Move ${topApp} off your home screen, silence non-human badges, and decide before unlocking what single task you are opening it for. ${toneNote}`,
        plainEnglish: `Practical tip: hide ${topApp} from your home screen, mute automated alerts, and state your reason before unlocking.`
      },
      {
        content: `Rule of three to stop doomscrolling: put your charger outside reach, set a 10-minute timer before opening infinite feeds, and close the app as soon as you feel restless. (${snap.doomMinutesToday}m / ${snap.dailyBudgetMinutes}m used.)`,
        plainEnglish: `Keep the charger away from your seat, cap sessions at 10 minutes, and exit as soon as scrolling stops feeling intentional.`
      }
    ],
    sleep: [
      {
        content: `Late-night feeds cut deep sleep and wake the 2 AM Owl. Park your phone across the room 30 minutes before bed and avoid opening ${topApp} after midnight to protect tomorrow's focus and ${snap.streakDays}d streak.`,
        plainEnglish: `Keep your phone away from bed 30 minutes before sleep so late-night scrolling does not hurt rest or energy tomorrow.`
      },
      {
        content: `If you catch yourself scrolling past midnight for stress relief, plug the charger in now and switch to low audio or five slow breaths. Dodging the 02:00-05:00 window also guards your ${snap.auraBalance} Aura.`,
        plainEnglish: `Replace late-night video feeds with audio or quiet breathing outside the bedroom to sleep earlier.`
      },
      {
        content: `Bedtime scrolling stretches because autoplay hides clock cues. Enable grayscale or bedtime Do Not Disturb by 11 PM and review today's ${meters}m scrolled in the morning instead.`,
        plainEnglish: `Schedule grayscale or Do Not Disturb before sleep so autoplay loops cannot push bedtime back.`
      }
    ],
    focus: [
      {
        content: `Scrolling ${topApp} between work blocks leaves attention fractured for 20 minutes. Place the phone face-down in another room for one 35-minute focus sprint, then check Spineless (${snap.doomMinutesToday}m / ${snap.dailyBudgetMinutes}m) on your break.`,
        plainEnglish: `Separate work from feeds with 35-minute phone-free focus blocks to avoid attention residue.`
      },
      {
        content: `When procrastination tempts a feed check, shrink the target to five minutes on your hardest task before touching ${topApp}. Momentum beats willpower every time.`,
        plainEnglish: `Spend five minutes starting the task first; momentum lowers the urge to distract yourself.`
      },
      {
        content: `Batch social checks into two deliberate 15-minute windows instead of constant grazing. Keeping sessions bounded preserves both concentration and your ${snap.streakDays}d streak.`,
        plainEnglish: `Check feeds only during two planned breaks each day rather than opening apps repeatedly.`
      }
    ],
    aura_guide: [
      {
        content: `To recover Aura (${snap.auraBalance} / 1000): close today under your ${snap.dailyBudgetMinutes}m budget (+40 daily Aura), dodge the 02:00-05:00 Owl window, and grow your streak (${snap.streakDays}d) to unlock hats and the Rain Umbrella in Museum.`,
        plainEnglish: `Stay under your ${snap.dailyBudgetMinutes}m daily budget and avoid scrolling between 2 AM and 5 AM to gain Aura and unlock accessories.`
      },
      {
        content: `Use Receipts weekly to spot which domain and peak hour drain your focus, then tighten that habit in Settings. Consistency builds Aura faster than zero-scroll sprints.`,
        plainEnglish: `Review Receipts weekly to identify peak scrolling hours and adjust budgets or tracked domains in Settings.`
      }
    ],
    roast_apps: [
      {
        content: `Your thumb has traveled ${meters}m today across ${snap.doomMinutesToday}m of feed time, with ${topApp} leading the pack. That is roughly ${Math.max(1, Math.round(meters / 25))} city crosswalks without leaving your seat.`,
        plainEnglish: `${meters} meters scrolled across ${snap.doomMinutesToday} minutes today, mostly on ${topApp}.`
      },
      {
        content: `${topApp} is chewing up the budget right now (${snap.doomMinutesToday}m used, ${leftMin > 0 ? `${leftMin}m left` : `${overMin}m over`}). Put a hard cap on your next ${topApp} visit before ${meters}m doubles.`,
        plainEnglish: `${topApp} is your top time sink today with ${snap.doomMinutesToday} minutes logged.`
      }
    ],
    status: [
      {
        content:
          snap.mood === 'locked_in'
            ? `Solid control today: ${snap.doomMinutesToday}m used out of ${snap.dailyBudgetMinutes}m (${meters}m scrolled) with a ${snap.streakDays}d streak. Stay clear of ${topApp} before bed to lock in +40 Aura.`
            : overMin > 0
              ? `Heads up: you are ${overMin}m over your ${snap.dailyBudgetMinutes}m budget (${meters}m scrolled). Close ${topApp} right now and go analog for the rest of the evening so tomorrow resets clean.`
              : `Status reads ${snap.label} with ${leftMin}m left under budget (${meters}m scrolled). Close ${topApp} now to preserve your ${snap.auraBalance} Aura.`,
        plainEnglish: `${snap.plainEnglish} (${snap.doomMinutesToday}m of ${snap.dailyBudgetMinutes}m budget, ${meters}m scrolled.)`
      },
      {
        content:
          snap.mood === 'locked_in'
            ? `Clean meters (${meters}m scrolled) and ${leftMin}m still in reserve against your ${snap.dailyBudgetMinutes}m limit. Guard the evening hours and keep ${snap.auraBalance} Aura rising.`
            : `Careful with ${topApp}: ${snap.doomMinutesToday}m logged today pushed mood to ${snap.label}. Step away from the screen for 15 minutes right now to break the momentum.`,
        plainEnglish: `Current mood is ${snap.label} with ${snap.doomMinutesToday} minutes used and ${meters} meters scrolled.`
      },
      {
        content: `Budget scoreboard: ${snap.doomMinutesToday}m / ${snap.dailyBudgetMinutes}m, top offender ${topApp}, streak at ${snap.streakDays}d. Lock the phone for the next hour if you want to stay ahead.`,
        plainEnglish: `${snap.doomMinutesToday} of ${snap.dailyBudgetMinutes} minutes spent today, led by ${topApp}.`
      }
    ],
    general: [
      {
        content: `Good habit check: ask whether opening ${topApp} serves a clear purpose or just fills idle seconds. With ${snap.doomMinutesToday}m used of ${snap.dailyBudgetMinutes}m today, pause for two breaths before your next scroll.`,
        plainEnglish: `Pause before opening feeds to distinguish intentional use from autopilot habit. (${snap.doomMinutesToday}m / ${snap.dailyBudgetMinutes}m used.)`
      },
      {
        content: `Digital wellbeing works best through environment design: turn off autoplay, keep ${topApp} off page one, and log intentional offline breaks. You currently sit at ${snap.auraBalance} Aura (${snap.streakDays}d streak).`,
        plainEnglish: `Disable autoplay and move distracting apps off your main screen to make focus effortless.`
      },
      {
        content: `Track patterns rather than guilt: check Stats for your 7-day trend, prune one noisy app from notifications today, and protect ${leftMin > 0 ? `your last ${leftMin}m budget` : 'tonight sleep window'}.`,
        plainEnglish: `Use Stats and Settings to reduce triggers gradually instead of relying only on willpower.`
      }
    ]
  };

  return pickFresh(pools[intent], seed, recentTexts);
}
