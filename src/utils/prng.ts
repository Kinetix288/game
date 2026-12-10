import { PlayableQuizMode, QuizConfig, QuizMode, Region, REGIONS, RoundLength } from '../types/game';

/**
 * Deterministic 32-bit hash (FNV-1a variant) converting any string seed to an unsigned 32-bit integer.
 */
export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Mulberry32 seeded PRNG: fast, deterministic, uniform [0, 1).
 */
export function createMulberry32(seedStr: string): () => number {
  let a = hashStringToSeed(seedStr) || 0x9e3779b9;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic Fisher-Yates shuffle powered by Mulberry32.
 */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const arr = [...items];
  const rand = createMulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a short readable random seed string for new rounds.
 */
export function generateRandomSeed(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Generates a 4-letter room code for 1v1 live races (unambiguous uppercase letters).
 */
export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Returns today's UTC date string (YYYY-MM-DD) for the global Daily Challenge.
 */
export function getUtcDateKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deterministically picks today's Daily Challenge configuration from UTC YYYY-MM-DD
 * so every player worldwide receives the exact same challenge and question order.
 */
export function getDailyChallengeConfig(date = new Date()): QuizConfig {
  const dateKey = getUtcDateKey(date);
  const rand = createMulberry32(`daily-meta-${dateKey}`);
  const dailyModes: PlayableQuizMode[] = [
    'map-countries',
    'map-capitals',
    'country-to-flag',
    'flag-to-country',
  ];
  const dailyRegions: Region[] = ['World', 'Europe', 'Asia', 'Africa', 'North America', 'South America'];
  const mode = dailyModes[Math.floor(rand() * dailyModes.length)];
  const region = dailyRegions[Math.floor(rand() * dailyRegions.length)];
  const length: RoundLength = region === 'South America' ? 'full' : 'sprint20';
  return {
    mode,
    region,
    length,
    seed: `daily-${dateKey}`,
    isDaily: true,
  };
}

/**
 * Builds a shareable seeded challenge URL.
 */
export function buildChallengeUrl(config: {
  mode: QuizMode;
  region: Region;
  length: RoundLength;
  seed: string;
}): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('mode', config.mode);
  url.searchParams.set('region', config.region);
  url.searchParams.set('length', config.length);
  url.searchParams.set('seed', config.seed);
  return url.toString();
}

/**
 * Builds a shareable 1v1 room invite URL.
 */
export function buildRoomUrl(roomCode: string): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('room', roomCode.toUpperCase());
  return url.toString();
}

const VALID_MODES: QuizMode[] = [
  'map-countries',
  'map-capitals',
  'borders',
  'flag-to-country',
  'country-to-flag',
  'silhouette',
  'typed-capitals',
  'typed-countries',
  'weakest-drill',
  'sudden-death-map',
  'sudden-death-flags',
  'explore',
];

/**
 * Parses deep-linked challenge or room parameters from window.location.search.
 */
export function parseUrlLaunchParams(): {
  challenge?: QuizConfig;
  roomCode?: string;
} {
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room');
  if (room && /^[A-Za-z]{4}$/.test(room.trim())) {
    return { roomCode: room.trim().toUpperCase() };
  }

  const mode = params.get('mode') as QuizMode | null;
  const region = params.get('region') as Region | null;
  const seed = params.get('seed');
  const length = (params.get('length') as RoundLength | null) ?? 'full';

  if (mode && VALID_MODES.includes(mode) && region && REGIONS.includes(region)) {
    return {
      challenge: {
        mode,
        region,
        length: length === 'sprint20' ? 'sprint20' : 'full',
        seed: seed || generateRandomSeed(),
        isDaily: Boolean(seed && seed.startsWith('daily-')),
      },
    };
  }
  return {};
}

export function formatTimeTenths(ms: number): string {
  const totalSeconds = Math.max(0, ms) / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(1).padStart(4, '0')}s`;
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = (totalSeconds % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${secs}`;
}
