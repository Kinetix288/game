import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  RotateCcw,
  Share2,
  Target,
  Trophy,
} from 'lucide-react';
import { COUNTRY_BY_ID } from '../data/countries';
import {
  CountryResult,
  MODE_LABELS,
  PlayableQuizMode,
  QuizConfig,
  RacePlayerProgress,
} from '../types/game';
import { buildChallengeUrl, formatTimeTenths } from '../utils/prng';
import { AchievementDef } from '../services/profileStore';
import {
  isSupabaseConfigured,
  submitLeaderboardScore,
} from '../services/supabase';
import { FlagBadge } from './FlagBadge';

interface SummaryViewProps {
  config: QuizConfig;
  results: CountryResult[];
  elapsedMs: number;
  accuracy: number;
  assisted?: boolean;
  suddenDeathStreak?: number;
  xpGained: number;
  newlyUnlocked: AchievementDef[];
  defaultNickname: string;
  opponentProgress?: RacePlayerProgress | null;
  onPracticeMissed: (missedIds: string[]) => void;
  onPlayAgain: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile: () => void;
  onBackToHub: () => void;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  config,
  results,
  elapsedMs,
  accuracy,
  assisted = false,
  suddenDeathStreak,
  xpGained,
  newlyUnlocked,
  defaultNickname,
  opponentProgress,
  onPracticeMissed,
  onPlayAgain,
  onOpenLeaderboard,
  onOpenProfile,
  onBackToHub,
}) => {
  const [nickname, setNickname] = useState(defaultNickname);
  const [submitting, setSubmitting] = useState(false);
  const [submittedSource, setSubmittedSource] = useState<'supabase' | 'local' | null>(null);
  const [submitNote, setSubmitNote] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [showMissedList, setShowMissedList] = useState(false);

  const isSuddenDeath =
    config.mode === 'sudden-death-map' || config.mode === 'sudden-death-flags';

  const stats = useMemo(() => {
    let first = 0;
    let second = 0;
    let third = 0;
    let missed = 0;
    const missedItems: CountryResult[] = [];

    for (const r of results) {
      if (r.tier === 'first') first++;
      else if (r.tier === 'second') second++;
      else if (r.tier === 'third') third++;
      else missed++;

      if (r.attempts >= 2) {
        missedItems.push(r);
      }
    }
    return { first, second, third, missed, missedItems };
  }, [results]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        onBackToHub();
      } else if (!isTyping && (e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        onPlayAgain();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBackToHub, onPlayAgain]);

  const canSubmitLeaderboard =
    !assisted &&
    config.mode !== 'explore' &&
    config.mode !== 'weakest-drill' &&
    (!config.customIds || config.customIds.length === 0) &&
    results.length > 0;

  const handleLeaderboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitLeaderboard || submitting || submittedSource) return;
    setSubmitting(true);
    setSubmitNote(null);
    const res = await submitLeaderboardScore({
      nickname: nickname.trim() || 'Explorer',
      mode: config.mode as PlayableQuizMode,
      region: config.region,
      length: config.length,
      accuracy,
      timeMs: Math.max(100, elapsedMs),
      seed: config.seed,
    });
    setSubmitting(false);
    setSubmittedSource(res.source);
    if (res.error) setSubmitNote(res.error);
  };

  const handleChallengeFriend = async () => {
    const url = buildChallengeUrl({
      mode: config.mode,
      region: config.region,
      length: config.length,
      seed: config.seed,
    });
    const shareText = isSuddenDeath
      ? `I reached a ${suddenDeathStreak ?? stats.first} streak in Pinpoint Sudden Death (${config.region}). Beat my seed:`
      : `I scored ${accuracy}% in ${formatTimeTenths(elapsedMs)} on Pinpoint (${config.region} · ${MODE_LABELS[config.mode]}). Beat my run:`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Pinpoint Geography Challenge',
          text: shareText,
          url,
        });
        setShareFeedback('Challenge shared');
        window.setTimeout(() => setShareFeedback(null), 2200);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareFeedback('Seeded challenge link copied');
      window.setTimeout(() => setShareFeedback(null), 2200);
    } catch {
      setShareFeedback(url);
    }
  };

  const total = Math.max(1, results.length);

  const raceOutcome = useMemo(() => {
    if (!opponentProgress) return null;
    if (!opponentProgress.finished || opponentProgress.timeMs === null) {
      return {
        status: 'waiting' as const,
        label: `Waiting for ${opponentProgress.nickname} (${opponentProgress.solved}/${opponentProgress.total})...`,
      };
    }
    const iWon =
      accuracy > opponentProgress.accuracy ||
      (accuracy === opponentProgress.accuracy && elapsedMs < opponentProgress.timeMs);
    const isTie =
      accuracy === opponentProgress.accuracy && Math.abs(elapsedMs - opponentProgress.timeMs) < 50;
    if (isTie) return { status: 'tie' as const, label: `Dead heat against ${opponentProgress.nickname}` };
    return iWon
      ? { status: 'win' as const, label: `Victory over ${opponentProgress.nickname}` }
      : { status: 'loss' as const, label: `${opponentProgress.nickname} edged you out` };
  }, [opponentProgress, accuracy, elapsedMs]);

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg-canvas)] flex flex-col justify-between px-4 py-6 sm:py-10 overflow-y-auto">
      <div className="w-full max-w-xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToHub}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Hub</span>
          </button>
          <span className="text-xs font-mono text-[var(--text-muted)]">
            +{xpGained} XP · Seed {config.seed}
          </span>
        </div>

        {/* Main Summary Surface */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-7">
          <div className="text-xs text-[var(--text-secondary)]">
            {config.region} · {MODE_LABELS[config.mode]}
            {config.length === 'sprint20' && !isSuddenDeath ? ' · 20 Sprint' : ''}
            {config.isDaily ? ' · Daily Challenge' : ''}
            {assisted ? ' · Practice (Assisted)' : ''}
          </div>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl font-bold text-[var(--text-primary)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isSuddenDeath
              ? 'Sudden Death Ended'
              : stats.missedItems.length === 0
              ? 'Flawless Run'
              : 'Round Complete'}
          </h1>

          {/* Newly Unlocked Achievements */}
          {newlyUnlocked.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-1.5">
              {newlyUnlocked.map((ach) => (
                <div key={ach.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-[#10B981]">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>Milestone Unlocked: {ach.title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="text-[var(--accent)] hover:underline whitespace-nowrap"
                  >
                    View Profile
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 1v1 Live Race Comparison */}
          {raceOutcome && opponentProgress && (
            <div className="mt-4 pt-4 border-t border-[var(--border-subtle)]">
              <div
                className={`text-sm font-semibold ${
                  raceOutcome.status === 'win'
                    ? 'text-[#10B981]'
                    : raceOutcome.status === 'loss'
                    ? 'text-[#F59E0B]'
                    : 'text-[var(--accent)]'
                }`}
              >
                {raceOutcome.label}
              </div>
              {opponentProgress.finished && opponentProgress.timeMs !== null && (
                <div className="mt-1 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  Opponent: {opponentProgress.accuracy}% · {formatTimeTenths(opponentProgress.timeMs)}
                </div>
              )}
            </div>
          )}

          {/* Hero Speedrun Metrics */}
          <div className="mt-6 grid grid-cols-2 gap-4 py-5 border-y border-[var(--border-subtle)]">
            {isSuddenDeath ? (
              <>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Final Streak</div>
                  <div className="mt-1 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[#F59E0B] inline-flex items-center gap-2">
                    <Flame className="w-7 h-7" />
                    <span>{suddenDeathStreak ?? stats.first}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Survival Time</div>
                  <div className="mt-1 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[var(--accent)]">
                    {formatTimeTenths(elapsedMs)}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Completion Time</div>
                  <div className="mt-1 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[var(--accent)]">
                    {formatTimeTenths(elapsedMs)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[var(--text-secondary)]">Accuracy</div>
                  <div className="mt-1 text-3xl sm:text-4xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {accuracy}%
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Attempt Distribution Bar */}
          {!isSuddenDeath && (
            <div className="mt-5">
              <div className="h-2 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden flex">
                {stats.first > 0 && (
                  <div style={{ width: `${(stats.first / total) * 100}%` }} className="bg-[#10B981]" />
                )}
                {stats.second > 0 && (
                  <div style={{ width: `${(stats.second / total) * 100}%` }} className="bg-[#F59E0B]" />
                )}
                {stats.third > 0 && (
                  <div style={{ width: `${(stats.third / total) * 100}%` }} className="bg-[#F97316]" />
                )}
                {stats.missed > 0 && (
                  <div style={{ width: `${(stats.missed / total) * 100}%` }} className="bg-[#EF4444]" />
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                <div className="flex items-center justify-between sm:block">
                  <span className="text-[#10B981]">1st try</span>
                  <span className="sm:block text-[var(--text-primary)] font-semibold mt-0.5">
                    {stats.first}
                  </span>
                </div>
                <div className="flex items-center justify-between sm:block">
                  <span className="text-[#F59E0B]">2nd try</span>
                  <span className="sm:block text-[var(--text-primary)] font-semibold mt-0.5">
                    {stats.second}
                  </span>
                </div>
                <div className="flex items-center justify-between sm:block">
                  <span className="text-[#F97316]">3rd try</span>
                  <span className="sm:block text-[var(--text-primary)] font-semibold mt-0.5">
                    {stats.third}
                  </span>
                </div>
                <div className="flex items-center justify-between sm:block">
                  <span className="text-[#EF4444]">3+ misses</span>
                  <span className="sm:block text-[var(--text-primary)] font-semibold mt-0.5">
                    {stats.missed}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Expandable Missed Territories Review */}
          {stats.missedItems.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setShowMissedList((v) => !v)}
                className="w-full min-h-[44px] flex items-center justify-between text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <span>
                  Review {stats.missedItems.length} missed{' '}
                  {stats.missedItems.length === 1 ? 'territory' : 'territories'}
                </span>
                {showMissedList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showMissedList && (
                <ul className="mt-2 divide-y divide-[var(--border-subtle)] max-h-56 overflow-y-auto">
                  {stats.missedItems.map((item) => {
                    const c = COUNTRY_BY_ID[item.countryId];
                    if (!c) return null;
                    return (
                      <li
                        key={item.countryId}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <FlagBadge iso2={c.iso2} countryName={c.name} className="w-7 h-5 rounded-[3px]" />
                          <span className="text-[var(--text-primary)] font-medium truncate">
                            {c.name}
                          </span>
                          <span className="text-xs text-[var(--text-muted)] truncate hidden sm:inline">
                            {c.capital}
                          </span>
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)] shrink-0">
                          {item.attempts} tries
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Save Score to Leaderboard */}
          {canSubmitLeaderboard ? (
            <div className="mt-5 pt-5 border-t border-[var(--border-subtle)]">
              {submittedSource ? (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-2 text-[#10B981] font-medium">
                    <Check className="w-4 h-4" />
                    {submittedSource === 'supabase'
                      ? 'Posted to Global Leaderboard'
                      : 'Saved to Local Rankings'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                  >
                    View Rankings
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLeaderboardSubmit} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={20}
                    placeholder="Enter nickname for rankings..."
                    aria-label="Nickname for leaderboard"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Saving...'
                        : isSupabaseConfigured
                        ? 'Post Score'
                        : 'Save Record'}
                    </span>
                  </button>
                </form>
              )}
              {submitNote && <p className="mt-2 text-xs text-[#F59E0B]">{submitNote}</p>}
            </div>
          ) : (
            assisted && (
              <p className="mt-4 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                Hints or Skips were used in this run, so leaderboard submission is paused to keep rankings fair. Mastery stats were still saved to your profile.
              </p>
            )
          )}
        </section>

        {/* Thumb-Friendly Primary Action Stack */}
        <div className="space-y-2.5 pb-safe">
          {stats.missedItems.length > 0 && !isSuddenDeath && (
            <button
              type="button"
              onClick={() => onPracticeMissed(stats.missedItems.map((m) => m.countryId))}
              className="w-full min-h-[48px] px-5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-bold hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <Target className="w-4 h-4" />
              <span>Practice Missed Only ({stats.missedItems.length})</span>
            </button>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleChallengeFriend}
              className="min-h-[46px] px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {shareFeedback ? <Check className="w-4 h-4 text-[#10B981]" /> : <Share2 className="w-4 h-4" />}
              <span>{shareFeedback || 'Challenge a Friend'}</span>
            </button>

            <button
              type="button"
              onClick={onPlayAgain}
              className="min-h-[46px] px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
