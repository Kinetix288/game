import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Play, Share2, Swords, Users } from 'lucide-react';
import {
  MODE_LABELS,
  PlayableQuizMode,
  RacePlayerProgress,
  RaceRoomConfig,
  Region,
  REGIONS,
  RoundLength,
} from '../types/game';
import {
  buildChallengeUrl,
  buildRoomUrl,
  generateRandomSeed,
  generateRoomCode,
} from '../utils/prng';
import { isSupabaseConfigured, saveNickname } from '../services/supabase';

interface RaceLobbyViewProps {
  initialRoomCode?: string;
  defaultNickname: string;
  initialMode: PlayableQuizMode;
  initialRegion: Region;
  initialLength: RoundLength;
  connectedPlayers: RacePlayerProgress[];
  connectionStatus: 'idle' | 'connecting' | 'connected' | 'error';
  activeRoom: RaceRoomConfig | null;
  isHost: boolean;
  localPlayerId: string;
  countdownSeconds: number | null;
  onCreateOrJoinRoom: (params: {
    roomCode: string;
    nickname: string;
    isHost: boolean;
    config: RaceRoomConfig;
  }) => void;
  onUpdateRoomConfig: (config: RaceRoomConfig) => void;
  onToggleReady: () => void;
  onStartRaceCountdown: () => void;
  onLeaveRoom: () => void;
  onLaunchSeededSolo: (config: RaceRoomConfig) => void;
  onBack: () => void;
}

const RACE_MODES: PlayableQuizMode[] = [
  'map-countries',
  'map-capitals',
  'borders',
  'country-to-flag',
  'flag-to-country',
  'silhouette',
  'typed-capitals',
  'typed-countries',
];

export const RaceLobbyView: React.FC<RaceLobbyViewProps> = ({
  initialRoomCode,
  defaultNickname,
  initialMode,
  initialRegion,
  initialLength,
  connectedPlayers,
  connectionStatus,
  activeRoom,
  isHost,
  localPlayerId,
  countdownSeconds,
  onCreateOrJoinRoom,
  onUpdateRoomConfig,
  onToggleReady,
  onStartRaceCountdown,
  onLeaveRoom,
  onLaunchSeededSolo,
  onBack,
}) => {
  const safeInitial = RACE_MODES.includes(initialMode) ? initialMode : 'map-countries';
  const [nickname, setNickname] = useState(defaultNickname || 'Player');
  const [joinCode, setJoinCode] = useState(initialRoomCode ?? '');
  const [mode, setMode] = useState<PlayableQuizMode>(safeInitial);
  const [region, setRegion] = useState<Region>(initialRegion);
  const [length, setLength] = useState<RoundLength>(initialLength);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeRoom) onLeaveRoom();
        else onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRoom, onLeaveRoom, onBack]);

  const handleCreateRoom = () => {
    const cleanNick = nickname.trim().slice(0, 20) || 'Player';
    saveNickname(cleanNick);
    const code = generateRoomCode();
    const cfg: RaceRoomConfig = {
      roomCode: code,
      mode,
      region,
      length,
      seed: `race-${code}-${generateRandomSeed()}`,
    };
    onCreateOrJoinRoom({ roomCode: code, nickname: cleanNick, isHost: true, config: cfg });
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (code.length !== 4) return;
    const cleanNick = nickname.trim().slice(0, 20) || 'Player';
    saveNickname(cleanNick);
    const cfg: RaceRoomConfig = {
      roomCode: code,
      mode,
      region,
      length,
      seed: `race-${code}`,
    };
    onCreateOrJoinRoom({ roomCode: code, nickname: cleanNick, isHost: false, config: cfg });
  };

  const handleShareInvite = async (url: string, label: string) => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Pinpoint 1v1 Geography Race',
          text: activeRoom
            ? `Join my 1v1 Pinpoint race room (${activeRoom.roomCode}):`
            : 'Race my exact seeded Pinpoint run:',
          url,
        });
        setCopiedMsg('Invite shared');
        window.setTimeout(() => setCopiedMsg(null), 2200);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMsg(label);
      window.setTimeout(() => setCopiedMsg(null), 2200);
    } catch {
      setCopiedMsg(url);
    }
  };

  const localPlayer = connectedPlayers.find((p) => p.playerId === localPlayerId);

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg-canvas)] flex flex-col">
      <header className="sticky top-0 z-20 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              if (activeRoom) onLeaveRoom();
              else onBack();
            }}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{activeRoom ? 'Leave Room' : 'Back'}</span>
          </button>

          <h1
            className="text-base sm:text-lg font-bold text-[var(--text-primary)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            1v1 Live Race
          </h1>

          <span className="text-xs font-mono text-[var(--text-muted)]">
            {isSupabaseConfigured ? 'Realtime' : 'Seeded Link'}
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {!isSupabaseConfigured ? (
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)]">
                Connect Supabase for Live 1v1 Rooms
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                Real-time 4-letter race rooms sync opponent progress over Supabase Realtime Broadcast channels. Add{' '}
                <code className="font-mono text-xs text-[var(--accent)]">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono text-xs text-[var(--accent)]">VITE_SUPABASE_ANON_KEY</code> (see{' '}
                <code className="font-mono text-xs text-[var(--text-primary)]">SUPABASE_SETUP.md</code>) to enable live head-to-head rooms.
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                Play an Async Seeded 1v1 Right Now
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Generate a deterministic seeded match link—both players get the exact same question order without needing a backend.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PlayableQuizMode)}
                  className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                >
                  {RACE_MODES.map((m) => (
                    <option key={m} value={m}>
                      {MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value as Region)}
                  className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  value={length}
                  onChange={(e) => setLength(e.target.value as RoundLength)}
                  className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                >
                  <option value="sprint20">20-Question Sprint</option>
                  <option value="full">Full Region</option>
                </select>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const seed = `vs-${generateRandomSeed()}`;
                    const url = buildChallengeUrl({ mode, region, length, seed });
                    handleShareInvite(url, 'Seeded match link copied');
                  }}
                  className="flex-1 min-h-[46px] px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center justify-center gap-2"
                >
                  {copiedMsg ? <Check className="w-4 h-4 text-[#10B981]" /> : <Share2 className="w-4 h-4" />}
                  <span>{copiedMsg || 'Copy Seeded Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = generateRoomCode();
                    onLaunchSeededSolo({
                      roomCode: code,
                      mode,
                      region,
                      length,
                      seed: `vs-${code}`,
                    });
                  }}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-bold hover:opacity-90 inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Seeded Run</span>
                </button>
              </div>
            </div>
          </section>
        ) : !activeRoom ? (
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Your Nickname</span>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={20}
                placeholder="Enter display name..."
                className="mt-1.5 w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Create a Room</h2>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PlayableQuizMode)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                >
                  {RACE_MODES.map((m) => (
                    <option key={m} value={m}>
                      {MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value as Region)}
                    className="min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    value={length}
                    onChange={(e) => setLength(e.target.value as RoundLength)}
                    className="min-h-[44px] px-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)]"
                  >
                    <option value="sprint20">20 Sprint</option>
                    <option value="full">Full</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleCreateRoom}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-bold hover:opacity-90 inline-flex items-center justify-center gap-2"
                >
                  <Swords className="w-4 h-4" />
                  <span>Create 4-Letter Room</span>
                </button>
              </div>

              <form
                onSubmit={handleJoinRoom}
                className="space-y-3 sm:border-l sm:border-[var(--border-subtle)] sm:pl-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">Join a Room</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Enter the 4-letter code shared by your opponent.
                  </p>
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))
                    }
                    placeholder="ABCD"
                    maxLength={4}
                    className="w-full min-h-[52px] px-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-center font-mono text-2xl font-bold tracking-[0.35em] text-[var(--text-primary)] uppercase focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joinCode.trim().length !== 4}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-bold disabled:opacity-40 transition-opacity"
                >
                  Join Room
                </button>
              </form>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
              <div>
                <div className="text-xs text-[var(--text-secondary)]">Room Code</div>
                <div className="mt-1 font-mono text-4xl font-bold tracking-[0.25em] text-[var(--accent)]">
                  {activeRoom.roomCode}
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleShareInvite(buildRoomUrl(activeRoom.roomCode), 'Room link copied')
                }
                className="min-h-[46px] px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {copiedMsg ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedMsg || 'Share Room Link'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
              {isHost ? (
                <>
                  <select
                    value={activeRoom.mode}
                    onChange={(e) =>
                      onUpdateRoomConfig({
                        ...activeRoom,
                        mode: e.target.value as PlayableQuizMode,
                      })
                    }
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    {RACE_MODES.map((m) => (
                      <option key={m} value={m}>
                        {MODE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={activeRoom.region}
                    onChange={(e) =>
                      onUpdateRoomConfig({
                        ...activeRoom,
                        region: e.target.value as Region,
                      })
                    }
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    value={activeRoom.length}
                    onChange={(e) =>
                      onUpdateRoomConfig({
                        ...activeRoom,
                        length: e.target.value as RoundLength,
                      })
                    }
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    <option value="sprint20">20 Sprint</option>
                    <option value="full">Full Region</option>
                  </select>
                </>
              ) : (
                <div className="sm:col-span-3 text-sm text-[var(--text-secondary)]">
                  Match: <strong className="text-[var(--text-primary)]">{activeRoom.region}</strong> ·{' '}
                  {MODE_LABELS[activeRoom.mode]} ·{' '}
                  {activeRoom.length === 'sprint20' ? '20 Sprint' : 'Full Region'}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-2.5">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Players in Room ({connectedPlayers.length}/2)
                </span>
                <span>
                  {connectionStatus === 'connecting'
                    ? 'Connecting...'
                    : connectionStatus === 'error'
                    ? 'Connection error'
                    : 'Channel synced'}
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {connectedPlayers.map((p) => (
                  <div
                    key={p.playerId}
                    className="px-4 py-3 flex items-center justify-between text-sm"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {p.nickname}
                      {p.playerId === localPlayerId ? ' (You)' : ''}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        p.ready ? 'text-[#10B981]' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {p.ready ? 'Ready' : 'Waiting'}
                    </span>
                  </div>
                ))}
                {connectedPlayers.length < 2 && (
                  <div className="px-4 py-3 text-xs text-[var(--text-muted)]">
                    Waiting for opponent to join with code {activeRoom.roomCode}...
                  </div>
                )}
              </div>
            </div>

            {countdownSeconds !== null ? (
              <div className="py-4 text-center">
                <div className="text-xs text-[var(--text-secondary)]">Race starting in</div>
                <div className="mt-1 font-mono text-5xl font-bold text-[var(--accent)] tabular-nums">
                  {countdownSeconds}
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onToggleReady}
                  className={`flex-1 min-h-[48px] px-4 rounded-xl border text-sm font-semibold transition-colors ${
                    localPlayer?.ready
                      ? 'border-[#10B981] bg-[#10B981]/10 text-[#10B981]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                  }`}
                >
                  {localPlayer?.ready ? 'Ready ✓' : 'Mark Ready'}
                </button>

                {isHost && (
                  <button
                    type="button"
                    disabled={connectedPlayers.length < 2}
                    onClick={onStartRaceCountdown}
                    className="flex-1 min-h-[48px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-bold hover:opacity-90 disabled:opacity-40 inline-flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start 1v1 Race</span>
                  </button>
                )}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
