export type ContinentRegion =
  | 'Europe'
  | 'Asia'
  | 'Africa'
  | 'North America'
  | 'South America'
  | 'Oceania';

export type Region = 'World' | ContinentRegion;

export type QuizMode =
  | 'map-countries'
  | 'map-capitals'
  | 'borders'
  | 'country-to-flag'
  | 'flag-to-country'
  | 'silhouette'
  | 'typed-capitals'
  | 'typed-countries'
  | 'weakest-drill'
  | 'sudden-death-map'
  | 'sudden-death-flags'
  | 'explore';

export type PlayableQuizMode = Exclude<QuizMode, 'explore'>;

export type RoundLength = 'full' | 'sprint20';

export type AttemptTier = 'first' | 'second' | 'third' | 'missed';

export type ThemeMode = 'dark' | 'light';

export type AccentKey = 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'cyan';

export interface AccentPalette {
  key: AccentKey;
  label: string;
  darkHex: string;
  lightHex: string;
  darkSoft: string;
  lightSoft: string;
  darkContrast: string;
  lightContrast: string;
}

export const ACCENT_PALETTES: AccentPalette[] = [
  {
    key: 'sky',
    label: 'Atlas Sky',
    darkHex: '#38BDF8',
    lightHex: '#0284C7',
    darkSoft: 'rgba(56, 189, 248, 0.14)',
    lightSoft: 'rgba(2, 132, 199, 0.12)',
    darkContrast: '#0B0F17',
    lightContrast: '#FFFFFF',
  },
  {
    key: 'emerald',
    label: 'Terrain Emerald',
    darkHex: '#10B981',
    lightHex: '#059669',
    darkSoft: 'rgba(16, 185, 129, 0.14)',
    lightSoft: 'rgba(5, 150, 105, 0.12)',
    darkContrast: '#0B0F17',
    lightContrast: '#FFFFFF',
  },
  {
    key: 'amber',
    label: 'Meridian Amber',
    darkHex: '#F59E0B',
    lightHex: '#D97706',
    darkSoft: 'rgba(245, 158, 11, 0.14)',
    lightSoft: 'rgba(217, 119, 6, 0.12)',
    darkContrast: '#0B0F17',
    lightContrast: '#FFFFFF',
  },
  {
    key: 'violet',
    label: 'Zenith Violet',
    darkHex: '#A78BFA',
    lightHex: '#7C3AED',
    darkSoft: 'rgba(167, 139, 250, 0.14)',
    lightSoft: 'rgba(124, 58, 237, 0.12)',
    darkContrast: '#0B0F17',
    lightContrast: '#FFFFFF',
  },
  {
    key: 'rose',
    label: 'Compass Rose',
    darkHex: '#FB7185',
    lightHex: '#E11D48',
    darkSoft: 'rgba(251, 113, 133, 0.14)',
    lightSoft: 'rgba(225, 29, 72, 0.12)',
    darkContrast: '#0B0F17',
    lightContrast: '#FFFFFF',
  },
  {
    key: 'cyan',
    label: 'Tide Cyan',
    darkHex: '#22D3EE',
    lightHex: '#0891B2',
    darkSoft: 'rgba(34, 211, 238, 0.14)',
    lightSoft: 'rgba(8, 145, 178, 0.12)',
    darkContrast: '#0B0F17',
    lightContrast: '#FFFFFF',
  },
];

export interface Country {
  /** World-atlas ISO-3166-1 numeric 3-digit string (e.g. '250'), or 'XKX' for Kosovo */
  id: string;
  /** Lowercase ISO-3166-1 alpha-2 code matching flag-icons (e.g. 'fr') */
  iso2: string;
  /** Canonical display name */
  name: string;
  /** Capital city name */
  capital: string;
  /** Continent region */
  region: ContinentRegion;
  /** Render a circular callout pin with generous touch hitbox */
  isMicrostate?: boolean;
  /** Explicit [longitude, latitude] pin position for microstates or archipelagos */
  pinCoords?: [number, number];
}

export interface CountryResult {
  countryId: string;
  attempts: number;
  tier: AttemptTier;
}

export interface CountryMasteryStat {
  attempts: number;
  firstTryHits: number;
  misses: number;
  lastSeenAt: string;
}

export interface PersonalBestRecord {
  accuracy: number;
  timeMs: number;
  streak?: number;
  updatedAt: string;
}

export interface DailyHistoryEntry {
  dateKey: string;
  mode: PlayableQuizMode;
  region: Region;
  accuracy: number;
  timeMs: number;
}

export interface PlayerProfile {
  id: string;
  nickname: string;
  avatarIso2: string;
  accentKey: AccentKey;
  createdAt: string;
  xp: number;
  totalRounds: number;
  perfectRounds: number;
  bestSuddenDeath: number;
  currentDailyStreak: number;
  bestDailyStreak: number;
  lastDailyDateKey: string | null;
  dailyHistory: DailyHistoryEntry[];
  countryStats: Record<string, CountryMasteryStat>;
  personalBests: Record<string, PersonalBestRecord>;
  unlockedAchievements: Record<string, string>;
}

export interface QuizConfig {
  mode: QuizMode;
  region: Region;
  length: RoundLength;
  seed: string;
  isDaily?: boolean;
  customIds?: string[];
  raceRoomCode?: string;
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  mode: PlayableQuizMode;
  region: Region;
  length: RoundLength;
  accuracy: number;
  timeMs: number;
  seed: string;
  createdAt: string;
}

export interface RacePlayerProgress {
  playerId: string;
  nickname: string;
  ready: boolean;
  solved: number;
  total: number;
  accuracy: number;
  timeMs: number | null;
  finished: boolean;
}

export interface RaceRoomConfig {
  roomCode: string;
  mode: PlayableQuizMode;
  region: Region;
  length: RoundLength;
  seed: string;
}

export type AppView =
  | 'hub'
  | 'play'
  | 'summary'
  | 'leaderboard'
  | 'race-lobby'
  | 'profile';

export const REGIONS: Region[] = [
  'World',
  'Europe',
  'Asia',
  'Africa',
  'North America',
  'South America',
  'Oceania',
];

export const MODE_LABELS: Record<QuizMode, string> = {
  'map-countries': 'Map: Countries',
  'map-capitals': 'Map: Capitals',
  borders: 'Map: Borders & Neighbors',
  'country-to-flag': 'Flags: Pick Flag',
  'flag-to-country': 'Flags: Name Country',
  silhouette: 'Country Silhouettes',
  'typed-capitals': 'Typed: Capitals',
  'typed-countries': 'Typed: Countries',
  'weakest-drill': 'Weakest Countries Drill',
  'sudden-death-map': 'Sudden Death: Map',
  'sudden-death-flags': 'Sudden Death: Flags',
  explore: 'Explore Atlas',
};

export const MODE_SHORT_LABELS: Record<QuizMode, string> = {
  'map-countries': 'Countries',
  'map-capitals': 'Capitals',
  borders: 'Borders',
  'country-to-flag': 'Pick Flag',
  'flag-to-country': 'Name Flag',
  silhouette: 'Silhouettes',
  'typed-capitals': 'Type Capital',
  'typed-countries': 'Type Country',
  'weakest-drill': 'Weakest',
  'sudden-death-map': 'Sudden Death',
  'sudden-death-flags': 'Sudden Death',
  explore: 'Explore',
};
