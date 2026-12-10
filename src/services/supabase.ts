import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  LeaderboardEntry,
  PlayableQuizMode,
  PlayerProfile,
  RacePlayerProgress,
  RaceRoomConfig,
  Region,
  RoundLength,
} from '../types/game';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.trim().length > 0 &&
    SUPABASE_ANON_KEY.trim().length > 0
);

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return client;
}

const LOCAL_LB_KEY = 'pinpoint_leaderboards_v1';
const NICKNAME_KEY = 'pinpoint_nickname_v1';
const DAILY_BEST_KEY = 'pinpoint_daily_best_v1';

export function getSavedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNickname(name: string): void {
  try {
    localStorage.setItem(NICKNAME_KEY, name.trim().slice(0, 20));
  } catch {
    // ignore
  }
}

export interface DailyBestRecord {
  dateKey: string;
  accuracy: number;
  timeMs: number;
}

export function getDailyBest(dateKey: string): DailyBestRecord | null {
  try {
    const raw = localStorage.getItem(DAILY_BEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, DailyBestRecord>;
    return parsed[dateKey] ?? null;
  } catch {
    return null;
  }
}

export function saveDailyBest(dateKey: string, accuracy: number, timeMs: number): void {
  try {
    const raw = localStorage.getItem(DAILY_BEST_KEY);
    const parsed: Record<string, DailyBestRecord> = raw ? JSON.parse(raw) : {};
    const prev = parsed[dateKey];
    const isBetter =
      !prev ||
      accuracy > prev.accuracy ||
      (accuracy === prev.accuracy && timeMs < prev.timeMs);
    if (isBetter) {
      parsed[dateKey] = { dateKey, accuracy, timeMs };
      localStorage.setItem(DAILY_BEST_KEY, JSON.stringify(parsed));
    }
  } catch {
    // ignore
  }
}

function readLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as LeaderboardEntry[];
  } catch {
    return [];
  }
}

function writeLocalLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(entries.slice(0, 500)));
  } catch {
    // ignore
  }
}

function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return a.timeMs - b.timeMs;
  });
}

export async function fetchLeaderboard(filter: {
  mode: PlayableQuizMode;
  region: Region;
  length: RoundLength;
}): Promise<{ entries: LeaderboardEntry[]; source: 'supabase' | 'local'; error?: string }> {
  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('leaderboards')
        .select('id, nickname, mode, region, length, accuracy, time_ms, seed, created_at')
        .eq('mode', filter.mode)
        .eq('region', filter.region)
        .eq('length', filter.length)
        .order('accuracy', { ascending: false })
        .order('time_ms', { ascending: true })
        .limit(50);

      if (error) throw error;

      const entries: LeaderboardEntry[] = (data ?? []).map((row) => ({
        id: String(row.id),
        nickname: String(row.nickname),
        mode: row.mode as PlayableQuizMode,
        region: row.region as Region,
        length: row.length as RoundLength,
        accuracy: Number(row.accuracy),
        timeMs: Number(row.time_ms),
        seed: String(row.seed ?? ''),
        createdAt: String(row.created_at),
      }));
      return { entries, source: 'supabase' };
    } catch (err) {
      const local = sortLeaderboard(
        readLocalLeaderboard().filter(
          (e) => e.mode === filter.mode && e.region === filter.region && e.length === filter.length
        )
      );
      return {
        entries: local,
        source: 'local',
        error: err instanceof Error ? err.message : 'Unable to reach Supabase leaderboard.',
      };
    }
  }

  const local = sortLeaderboard(
    readLocalLeaderboard().filter(
      (e) => e.mode === filter.mode && e.region === filter.region && e.length === filter.length
    )
  );
  return { entries: local, source: 'local' };
}

export async function submitLeaderboardScore(payload: {
  nickname: string;
  mode: PlayableQuizMode;
  region: Region;
  length: RoundLength;
  accuracy: number;
  timeMs: number;
  seed: string;
}): Promise<{ entry: LeaderboardEntry; source: 'supabase' | 'local'; error?: string }> {
  const cleanNick = payload.nickname.trim().slice(0, 20) || 'Explorer';
  saveNickname(cleanNick);

  const localEntry: LeaderboardEntry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nickname: cleanNick,
    mode: payload.mode,
    region: payload.region,
    length: payload.length,
    accuracy: payload.accuracy,
    timeMs: Math.round(payload.timeMs),
    seed: payload.seed,
    createdAt: new Date().toISOString(),
  };

  // Always cache locally for offline/personal history
  const existing = readLocalLeaderboard();
  writeLocalLeaderboard([localEntry, ...existing]);

  const sb = getSupabaseClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('leaderboards')
        .insert({
          nickname: cleanNick,
          mode: payload.mode,
          region: payload.region,
          length: payload.length,
          accuracy: payload.accuracy,
          time_ms: Math.round(payload.timeMs),
          seed: payload.seed,
        })
        .select('id, created_at')
        .single();

      if (error) throw error;
      return {
        entry: {
          ...localEntry,
          id: String(data.id),
          createdAt: String(data.created_at),
        },
        source: 'supabase',
      };
    } catch (err) {
      return {
        entry: localEntry,
        source: 'local',
        error: err instanceof Error ? err.message : 'Saved locally (Supabase insert failed).',
      };
    }
  }

  return { entry: localEntry, source: 'local' };
}

// ======================== 1v1 LIVE RACE REALTIME BROADCAST ========================

export interface RaceBroadcastEvents {
  onConfigSync?: (config: RaceRoomConfig) => void;
  onStartCountdown?: (startAtMs: number, config: RaceRoomConfig) => void;
  onOpponentProgress?: (progress: RacePlayerProgress) => void;
  onPresenceChange?: (players: RacePlayerProgress[]) => void;
  onConnectionStatus?: (status: 'connecting' | 'connected' | 'error') => void;
}

export interface RaceChannelController {
  broadcastConfig: (config: RaceRoomConfig) => Promise<void>;
  broadcastStart: (startAtMs: number, config: RaceRoomConfig) => Promise<void>;
  broadcastProgress: (progress: RacePlayerProgress) => Promise<void>;
  updatePresence: (player: RacePlayerProgress) => Promise<void>;
  leave: () => void;
}

export function createRaceChannel(
  roomCode: string,
  playerId: string,
  initialPlayer: RacePlayerProgress,
  events: RaceBroadcastEvents
): RaceChannelController | null {
  const sb = getSupabaseClient();
  if (!sb) return null;

  events.onConnectionStatus?.('connecting');

  const channel: RealtimeChannel = sb.channel(`pinpoint-race-${roomCode.toUpperCase()}`, {
    config: {
      broadcast: { self: false },
      presence: { key: playerId },
    },
  });

  channel.on('broadcast', { event: 'room:config' }, ({ payload }) => {
    if (payload && typeof payload === 'object') {
      events.onConfigSync?.(payload as RaceRoomConfig);
    }
  });

  channel.on('broadcast', { event: 'room:start' }, ({ payload }) => {
    if (payload && typeof payload === 'object' && 'startAtMs' in payload && 'config' in payload) {
      events.onStartCountdown?.(
        Number((payload as { startAtMs: number }).startAtMs),
        (payload as { config: RaceRoomConfig }).config
      );
    }
  });

  channel.on('broadcast', { event: 'race:progress' }, ({ payload }) => {
    if (payload && typeof payload === 'object') {
      events.onOpponentProgress?.(payload as RacePlayerProgress);
    }
  });

  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState<RacePlayerProgress>();
    const players: RacePlayerProgress[] = [];
    for (const key of Object.keys(state)) {
      const list = state[key];
      if (list && list.length > 0) {
        players.push(list[list.length - 1]);
      }
    }
    events.onPresenceChange?.(players);
  });

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      events.onConnectionStatus?.('connected');
      await channel.track(initialPlayer);
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      events.onConnectionStatus?.('error');
    }
  });

  return {
    broadcastConfig: async (config: RaceRoomConfig) => {
      await channel.send({ type: 'broadcast', event: 'room:config', payload: config });
    },
    broadcastStart: async (startAtMs: number, config: RaceRoomConfig) => {
      await channel.send({
        type: 'broadcast',
        event: 'room:start',
        payload: { startAtMs, config },
      });
    },
    broadcastProgress: async (progress: RacePlayerProgress) => {
      await channel.send({ type: 'broadcast', event: 'race:progress', payload: progress });
    },
    updatePresence: async (player: RacePlayerProgress) => {
      await channel.track(player);
    },
    leave: () => {
      channel.unsubscribe();
      sb.removeChannel(channel);
    },
  };
}

/**
 * Optionally mirrors profile & per-country mastery stats to Supabase when configured.
 * Gracefully no-ops in local-only mode.
 */
export async function syncProfileToSupabase(profile: PlayerProfile): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.from('profiles').upsert({
      id: profile.id,
      nickname: profile.nickname,
      avatar_iso2: profile.avatarIso2,
      accent_key: profile.accentKey,
      xp: profile.xp,
      total_rounds: profile.totalRounds,
      best_sudden_death: profile.bestSuddenDeath,
      best_daily_streak: profile.bestDailyStreak,
      payload: profile,
      updated_at: new Date().toISOString(),
    });

    const statRows = Object.entries(profile.countryStats).map(([countryId, st]) => ({
      profile_id: profile.id,
      country_id: countryId,
      attempts: st.attempts,
      first_try_hits: st.firstTryHits,
      misses: st.misses,
      updated_at: st.lastSeenAt,
    }));
    if (statRows.length > 0) {
      await sb.from('country_stats').upsert(statRows);
    }
  } catch {
    // Graceful silent fallback; localStorage remains authoritative
  }
}
