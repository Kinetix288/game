import { COUNTRIES, COUNTRY_BY_ID } from '../data/countries';
import {
  ACCENT_PALETTES,
  AccentKey,
  Country,
  CountryMasteryStat,
  CountryResult,
  PlayableQuizMode,
  PlayerProfile,
  QuizConfig,
  Region,
  ThemeMode,
} from '../types/game';
import { getUtcDateKey } from '../utils/prng';

const PROFILES_STORAGE_KEY = 'pinpoint_profiles_v2';
const ACTIVE_PROFILE_KEY = 'pinpoint_active_profile_v2';
const THEME_STORAGE_KEY = 'pinpoint_theme_v1';

export interface RankTier {
  level: number;
  title: string;
  minXp: number;
}

export const RANK_TIERS: RankTier[] = [
  { level: 1, title: 'Wayfarer', minXp: 0 },
  { level: 2, title: 'Scout', minXp: 250 },
  { level: 3, title: 'Navigator', minXp: 700 },
  { level: 4, title: 'Surveyor', minXp: 1500 },
  { level: 5, title: 'Cartographer', minXp: 2800 },
  { level: 6, title: 'Meridian Master', minXp: 5000 },
  { level: 7, title: 'Atlas Laureate', minXp: 8500 },
  { level: 8, title: 'Grand Geographer', minXp: 14000 },
];

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-run', title: 'First Pin Dropped', description: 'Complete your first timed quiz round.' },
  { id: 'perfect-run', title: 'Precision Strike', description: 'Finish a 10+ question round at 100% accuracy.' },
  { id: 'speed-demon', title: 'Speedrunner', description: 'Clear 20+ questions under 45.0s with 90%+ accuracy.' },
  { id: 'world-conqueror', title: 'World Conqueror', description: 'Complete a Full World round.' },
  { id: 'microstate-hunter', title: 'Microstate Hunter', description: 'Hit 10+ distinct microstates on the 1st try.' },
  { id: 'flag-savant', title: 'Flag Savant', description: 'Score 95%+ on any Flag Quiz.' },
  { id: 'silhouette-pro', title: 'Shape Shifter', description: 'Score 90%+ on Country Silhouettes.' },
  { id: 'border-expert', title: 'Border Patrol', description: 'Score 85%+ on Borders & Neighbors.' },
  { id: 'typing-ace', title: 'Speed Typist', description: 'Score 90%+ on a Typed Speed Quiz.' },
  { id: 'sudden-death-15', title: 'Iron Nerve', description: 'Reach a 15+ streak in Sudden Death.' },
  { id: 'daily-streak-3', title: 'Daily Regular', description: 'Reach a 3-day Daily Challenge streak.' },
  { id: 'atlas-master-50', title: 'Half the Globe', description: 'Master 50+ distinct countries at 85%+ accuracy.' },
];

export function getRankForXp(xp: number): {
  current: RankTier;
  next: RankTier | null;
  progressPct: number;
} {
  let current = RANK_TIERS[0];
  let next: RankTier | null = null;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) {
      current = RANK_TIERS[i];
      next = RANK_TIERS[i + 1] ?? null;
    }
  }
  if (!next) {
    return { current, next: null, progressPct: 100 };
  }
  const span = next.minXp - current.minXp;
  const pct = Math.max(0, Math.min(100, Math.round(((xp - current.minXp) / span) * 100)));
  return { current, next, progressPct: pct };
}

export function createBlankProfile(params: {
  nickname: string;
  avatarIso2?: string;
  accentKey?: AccentKey;
}): PlayerProfile {
  return {
    id: `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    nickname: params.nickname.trim().slice(0, 20) || 'Explorer',
    avatarIso2: (params.avatarIso2 || 'ch').toLowerCase(),
    accentKey: params.accentKey || 'sky',
    createdAt: new Date().toISOString(),
    xp: 0,
    totalRounds: 0,
    perfectRounds: 0,
    bestSuddenDeath: 0,
    currentDailyStreak: 0,
    bestDailyStreak: 0,
    lastDailyDateKey: null,
    dailyHistory: [],
    countryStats: {},
    personalBests: {},
    unlockedAchievements: {},
  };
}

export function loadProfilesState(): {
  profiles: PlayerProfile[];
  activeProfileId: string;
} {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    const savedActive = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerProfile[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const validActive = parsed.some((p) => p.id === savedActive)
          ? savedActive!
          : parsed[0].id;
        return { profiles: parsed, activeProfileId: validActive };
      }
    }
  } catch {
    // fallback to fresh profile
  }

  let legacyNick = 'Explorer';
  try {
    legacyNick = localStorage.getItem('pinpoint_nickname_v1') || 'Explorer';
  } catch {
    // ignore
  }
  const starter = createBlankProfile({ nickname: legacyNick, avatarIso2: 'ch', accentKey: 'sky' });
  saveProfilesState([starter], starter.id);
  return { profiles: [starter], activeProfileId: starter.id };
}

export function saveProfilesState(profiles: PlayerProfile[], activeProfileId: string): void {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
  } catch {
    // ignore storage quota errors
  }
}

export function getCountryAccuracy(stat: CountryMasteryStat | undefined): number | null {
  if (!stat || stat.attempts <= 0) return null;
  const totalTries = stat.attempts + stat.misses;
  if (totalTries <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((stat.attempts / totalTries) * 100)));
}

export interface WeakCountryEntry {
  country: Country;
  stat: CountryMasteryStat;
  accuracy: number;
}

/**
 * Returns countries where the player has made mistakes, sorted worst-first.
 */
export function getWeakestCountries(
  profile: PlayerProfile,
  region: Region = 'World'
): WeakCountryEntry[] {
  const entries: WeakCountryEntry[] = [];
  for (const [countryId, stat] of Object.entries(profile.countryStats)) {
    const country = COUNTRY_BY_ID[countryId];
    if (!country) continue;
    if (region !== 'World' && country.region !== region) continue;
    if (stat.misses <= 0) continue;
    const accuracy = getCountryAccuracy(stat) ?? 0;
    entries.push({ country, stat, accuracy });
  }
  return entries.sort((a, b) => {
    if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
    return b.stat.misses - a.stat.misses;
  });
}

function getPreviousUtcDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return getUtcDateKey(dt);
}

export function recordRoundOnProfile(
  profile: PlayerProfile,
  payload: {
    config: QuizConfig;
    results: CountryResult[];
    elapsedMs: number;
    accuracy: number;
    assisted?: boolean;
    suddenDeathStreak?: number;
  }
): {
  updatedProfile: PlayerProfile;
  xpGained: number;
  newlyUnlocked: AchievementDef[];
} {
  const nowIso = new Date().toISOString();
  const nextStats: Record<string, CountryMasteryStat> = { ...profile.countryStats };

  let firstTryCount = 0;
  for (const r of payload.results) {
    const prev = nextStats[r.countryId] ?? {
      attempts: 0,
      firstTryHits: 0,
      misses: 0,
      lastSeenAt: nowIso,
    };
    const isFirst = r.tier === 'first';
    if (isFirst) firstTryCount += 1;
    nextStats[r.countryId] = {
      attempts: prev.attempts + 1,
      firstTryHits: prev.firstTryHits + (isFirst ? 1 : 0),
      misses: prev.misses + Math.max(0, r.attempts - 1),
      lastSeenAt: nowIso,
    };
  }

  // XP Calculation
  let xpGained =
    firstTryCount * 12 + Math.max(0, payload.results.length - firstTryCount) * 5;
  if (payload.results.length >= 10 && payload.accuracy === 100 && !payload.assisted) {
    xpGained += 35;
  }
  if (payload.config.isDaily) {
    xpGained += 30;
  }
  if ((payload.suddenDeathStreak ?? 0) >= 10) {
    xpGained += 25;
  }

  // Personal Bests (skip assisted runs & custom subsets)
  const nextBests = { ...profile.personalBests };
  const isStandardMode =
    payload.config.mode !== 'explore' &&
    payload.config.mode !== 'weakest-drill' &&
    (!payload.config.customIds || payload.config.customIds.length === 0);

  if (isStandardMode && !payload.assisted && payload.results.length > 0) {
    const key = `${payload.config.mode}:${payload.config.region}:${payload.config.length}`;
    const prev = nextBests[key];
    const isSudden =
      payload.config.mode === 'sudden-death-map' ||
      payload.config.mode === 'sudden-death-flags';
    const streak = payload.suddenDeathStreak ?? payload.results.length;

    const isBetter = isSudden
      ? !prev || streak > (prev.streak ?? 0)
      : !prev ||
        payload.accuracy > prev.accuracy ||
        (payload.accuracy === prev.accuracy && payload.elapsedMs < prev.timeMs);

    if (isBetter) {
      nextBests[key] = {
        accuracy: payload.accuracy,
        timeMs: Math.round(payload.elapsedMs),
        streak: isSudden ? streak : undefined,
        updatedAt: nowIso,
      };
    }
  }

  // Daily Streak & History
  let currentDailyStreak = profile.currentDailyStreak;
  let bestDailyStreak = profile.bestDailyStreak;
  let lastDailyDateKey = profile.lastDailyDateKey;
  let dailyHistory = [...profile.dailyHistory];

  if (payload.config.isDaily && payload.config.mode !== 'explore') {
    const todayKey = getUtcDateKey();
    if (lastDailyDateKey !== todayKey) {
      const yesterdayKey = getPreviousUtcDateKey(todayKey);
      currentDailyStreak = lastDailyDateKey === yesterdayKey ? currentDailyStreak + 1 : 1;
      bestDailyStreak = Math.max(bestDailyStreak, currentDailyStreak);
      lastDailyDateKey = todayKey;
    }
    const existingIdx = dailyHistory.findIndex((d) => d.dateKey === todayKey);
    const entry = {
      dateKey: todayKey,
      mode: payload.config.mode as PlayableQuizMode,
      region: payload.config.region,
      accuracy: payload.accuracy,
      timeMs: Math.round(payload.elapsedMs),
    };
    if (existingIdx >= 0) {
      const prevD = dailyHistory[existingIdx];
      if (
        entry.accuracy > prevD.accuracy ||
        (entry.accuracy === prevD.accuracy && entry.timeMs < prevD.timeMs)
      ) {
        dailyHistory[existingIdx] = entry;
      }
    } else {
      dailyHistory = [entry, ...dailyHistory].slice(0, 30);
    }
  }

  const bestSuddenDeath = Math.max(
    profile.bestSuddenDeath,
    payload.suddenDeathStreak ?? 0
  );

  const nextPerfectRounds =
    profile.perfectRounds +
    (payload.results.length >= 10 && payload.accuracy === 100 && !payload.assisted ? 1 : 0);

  // Evaluate Milestone Achievements
  const unlocked = { ...profile.unlockedAchievements };
  const newlyUnlocked: AchievementDef[] = [];

  const tryUnlock = (id: string, condition: boolean) => {
    if (!condition || unlocked[id]) return;
    unlocked[id] = nowIso;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) newlyUnlocked.push(def);
  };

  tryUnlock('first-run', payload.results.length > 0);
  tryUnlock(
    'perfect-run',
    !payload.assisted && payload.results.length >= 10 && payload.accuracy === 100
  );
  tryUnlock(
    'speed-demon',
    !payload.assisted &&
      payload.results.length >= 20 &&
      payload.accuracy >= 90 &&
      payload.elapsedMs <= 45000
  );
  tryUnlock(
    'world-conqueror',
    payload.config.region === 'World' &&
      payload.config.length === 'full' &&
      payload.results.length >= 100
  );

  const microstateHits = COUNTRIES.filter(
    (c) => c.isMicrostate && (nextStats[c.id]?.firstTryHits ?? 0) > 0
  ).length;
  tryUnlock('microstate-hunter', microstateHits >= 10);

  tryUnlock(
    'flag-savant',
    !payload.assisted &&
      (payload.config.mode === 'country-to-flag' || payload.config.mode === 'flag-to-country') &&
      payload.results.length >= 10 &&
      payload.accuracy >= 95
  );
  tryUnlock(
    'silhouette-pro',
    !payload.assisted &&
      payload.config.mode === 'silhouette' &&
      payload.results.length >= 10 &&
      payload.accuracy >= 90
  );
  tryUnlock(
    'border-expert',
    !payload.assisted &&
      payload.config.mode === 'borders' &&
      payload.results.length >= 5 &&
      payload.accuracy >= 85
  );
  tryUnlock(
    'typing-ace',
    !payload.assisted &&
      (payload.config.mode === 'typed-capitals' || payload.config.mode === 'typed-countries') &&
      payload.results.length >= 10 &&
      payload.accuracy >= 90
  );
  tryUnlock('sudden-death-15', bestSuddenDeath >= 15);
  tryUnlock('daily-streak-3', bestDailyStreak >= 3);

  const masteredCount = Object.values(nextStats).filter(
    (s) => s.attempts >= 1 && (getCountryAccuracy(s) ?? 0) >= 85
  ).length;
  tryUnlock('atlas-master-50', masteredCount >= 50);

  const updatedProfile: PlayerProfile = {
    ...profile,
    xp: profile.xp + xpGained,
    totalRounds: profile.totalRounds + 1,
    perfectRounds: nextPerfectRounds,
    bestSuddenDeath,
    currentDailyStreak,
    bestDailyStreak,
    lastDailyDateKey,
    dailyHistory,
    countryStats: nextStats,
    personalBests: nextBests,
    unlockedAchievements: unlocked,
  };

  return { updatedProfile, xpGained, newlyUnlocked };
}

export function exportProfileJson(profile: PlayerProfile): string {
  return JSON.stringify(
    {
      schema: 'pinpoint-profile-v2',
      exportedAt: new Date().toISOString(),
      profile,
    },
    null,
    2
  );
}

export function parseImportedProfileJson(raw: string): PlayerProfile | null {
  try {
    const parsed = JSON.parse(raw) as { schema?: string; profile?: Partial<PlayerProfile> };
    const candidate = parsed.profile ?? (parsed as unknown as Partial<PlayerProfile>);
    if (!candidate || typeof candidate.nickname !== 'string') return null;
    const base = createBlankProfile({
      nickname: candidate.nickname,
      avatarIso2: typeof candidate.avatarIso2 === 'string' ? candidate.avatarIso2 : 'ch',
      accentKey: ACCENT_PALETTES.some((a) => a.key === candidate.accentKey)
        ? (candidate.accentKey as AccentKey)
        : 'sky',
    });
    return {
      ...base,
      xp: typeof candidate.xp === 'number' ? Math.max(0, candidate.xp) : 0,
      totalRounds: typeof candidate.totalRounds === 'number' ? candidate.totalRounds : 0,
      perfectRounds: typeof candidate.perfectRounds === 'number' ? candidate.perfectRounds : 0,
      bestSuddenDeath:
        typeof candidate.bestSuddenDeath === 'number' ? candidate.bestSuddenDeath : 0,
      currentDailyStreak:
        typeof candidate.currentDailyStreak === 'number' ? candidate.currentDailyStreak : 0,
      bestDailyStreak:
        typeof candidate.bestDailyStreak === 'number' ? candidate.bestDailyStreak : 0,
      lastDailyDateKey:
        typeof candidate.lastDailyDateKey === 'string' ? candidate.lastDailyDateKey : null,
      dailyHistory: Array.isArray(candidate.dailyHistory) ? candidate.dailyHistory : [],
      countryStats:
        candidate.countryStats && typeof candidate.countryStats === 'object'
          ? candidate.countryStats
          : {},
      personalBests:
        candidate.personalBests && typeof candidate.personalBests === 'object'
          ? candidate.personalBests
          : {},
      unlockedAchievements:
        candidate.unlockedAchievements && typeof candidate.unlockedAchievements === 'object'
          ? candidate.unlockedAchievements
          : {},
    };
  } catch {
    return null;
  }
}

// ==================== THEME & ACCENT DOM APPLICATION ====================

export function getSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

export function applyThemeAndAccent(theme: ThemeMode, accentKey: AccentKey): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const palette = ACCENT_PALETTES.find((p) => p.key === accentKey) ?? ACCENT_PALETTES[0];
  root.style.setProperty('--accent', theme === 'dark' ? palette.darkHex : palette.lightHex);
  root.style.setProperty('--accent-soft', theme === 'dark' ? palette.darkSoft : palette.lightSoft);
  root.style.setProperty(
    '--accent-contrast',
    theme === 'dark' ? palette.darkContrast : palette.lightContrast
  );

  // Sync browser theme-color meta tag
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#0B0F17' : '#F1F5F9');
  }
}
