import React, { useEffect, useState } from 'react';
import { ArrowLeft, Trophy } from 'lucide-react';
import {
  LeaderboardEntry,
  MODE_LABELS,
  PlayableQuizMode,
  Region,
  REGIONS,
  RoundLength,
} from '../types/game';
import { formatTimeTenths } from '../utils/prng';
import { fetchLeaderboard, isSupabaseConfigured } from '../services/supabase';

interface LeaderboardViewProps {
  initialMode: PlayableQuizMode;
  initialRegion: Region;
  initialLength: RoundLength;
  onBack: () => void;
}

const RANKED_MODES: PlayableQuizMode[] = [
  'map-countries',
  'map-capitals',
  'borders',
  'country-to-flag',
  'flag-to-country',
  'silhouette',
  'typed-capitals',
  'typed-countries',
  'sudden-death-map',
  'sudden-death-flags',
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  initialMode,
  initialRegion,
  initialLength,
  onBack,
}) => {
  const safeInitial = RANKED_MODES.includes(initialMode) ? initialMode : 'map-countries';
  const [mode, setMode] = useState<PlayableQuizMode>(safeInitial);
  const [region, setRegion] = useState<Region>(initialRegion);
  const [length, setLength] = useState<RoundLength>(initialLength);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [source, setSource] = useState<'supabase' | 'local'>(
    isSupabaseConfigured ? 'supabase' : 'local'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetchLeaderboard({ mode, region, length }).then((res) => {
      if (!active) return;
      setEntries(res.entries);
      setSource(res.source);
      setError(res.error ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [mode, region, length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg-canvas)] flex flex-col">
      <header className="sticky top-0 z-20 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <h1
            className="text-base sm:text-lg font-bold text-[var(--text-primary)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Leaderboards
          </h1>

          <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">
            {source === 'supabase' ? 'Global' : 'Local'}
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as PlayableQuizMode)}
            aria-label="Filter by mode"
            className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            {RANKED_MODES.map((m) => (
              <option key={m} value={m}>
                {MODE_LABELS[m]}
              </option>
            ))}
          </select>

          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as Region)}
            aria-label="Filter by region"
            className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setLength('full')}
              className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                length === 'full'
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Full Region
            </button>
            <button
              type="button"
              onClick={() => setLength('sprint20')}
              className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                length === 'sprint20'
                  ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              20 Sprint
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span>Sorted by highest accuracy, then fastest completion time.</span>
          {source === 'local' && (
            <span className="text-[var(--text-muted)]">
              Stored locally — connect Supabase via SUPABASE_SETUP.md for global rankings
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-[var(--bg-surface)] border border-[#F59E0B]/40 px-4 py-3 text-xs text-[#F59E0B]">
            {error} — showing cached local records.
          </div>
        )}

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-sm text-[var(--text-secondary)]">
              Loading rankings...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <Trophy className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-3 opacity-50" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No scores recorded yet
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Complete a {region} ({MODE_LABELS[mode]}) run and submit your nickname to claim #1.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                    <th className="py-3 pl-4 pr-2 w-12">#</th>
                    <th className="py-3 px-2">Player</th>
                    <th className="py-3 px-2 text-right">Accuracy</th>
                    <th className="py-3 px-2 text-right">Time</th>
                    <th className="py-3 pl-2 pr-4 text-right hidden sm:table-cell">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {entries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-[var(--bg-surface-elevated)] transition-colors"
                    >
                      <td className="py-3 pl-4 pr-2 font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-2 font-medium text-[var(--text-primary)] max-w-[160px] truncate">
                        {entry.nickname}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-[#10B981]">
                        {entry.accuracy}%
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-[var(--accent)] font-semibold">
                        {formatTimeTenths(entry.timeMs)}
                      </td>
                      <td className="py-3 pl-2 pr-4 text-right font-mono tabular-nums text-xs text-[var(--text-muted)] hidden sm:table-cell">
                        {new Date(entry.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
