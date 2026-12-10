import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  Download,
  Edit3,
  Flame,
  Plus,
  Target,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { COUNTRIES } from '../data/countries';
import {
  ACCENT_PALETTES,
  AccentKey,
  MODE_LABELS,
  PlayerProfile,
  QuizMode,
} from '../types/game';
import { formatTimeTenths } from '../utils/prng';
import {
  ACHIEVEMENTS,
  exportProfileJson,
  getRankForXp,
  getWeakestCountries,
  parseImportedProfileJson,
} from '../services/profileStore';
import { FlagBadge } from './FlagBadge';
import { WorldMasteryHeatmap } from './WorldMasteryHeatmap';

interface ProfileViewProps {
  profiles: PlayerProfile[];
  activeProfile: PlayerProfile;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (params: { nickname: string; avatarIso2: string; accentKey: AccentKey }) => void;
  onUpdateProfile: (id: string, patch: { nickname: string; avatarIso2: string; accentKey: AccentKey }) => void;
  onDeleteProfile: (id: string) => void;
  onImportProfile: (profile: PlayerProfile) => void;
  onPracticeWeakest: (countryIds: string[]) => void;
  onBack: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profiles,
  activeProfile,
  onSwitchProfile,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onImportProfile,
  onPracticeWeakest,
  onBack,
}) => {
  const [editorMode, setEditorMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [draftName, setDraftName] = useState('');
  const [draftIso2, setDraftIso2] = useState('ch');
  const [draftAccent, setDraftAccent] = useState<AccentKey>('sky');
  const [flagSearch, setFlagSearch] = useState('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editorMode !== 'closed') {
          setEditorMode('closed');
        } else {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorMode, onBack]);

  const rank = useMemo(() => getRankForXp(activeProfile.xp), [activeProfile.xp]);
  const weakest = useMemo(() => getWeakestCountries(activeProfile, 'World'), [activeProfile]);

  const personalBestList = useMemo(() => {
    return Object.entries(activeProfile.personalBests)
      .map(([key, record]) => {
        const [mode, region, length] = key.split(':');
        return {
          key,
          mode: mode as QuizMode,
          region,
          length,
          record,
        };
      })
      .sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));
  }, [activeProfile.personalBests]);

  const filteredFlags = useMemo(() => {
    const q = flagSearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso2.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [flagSearch]);

  const openCreateModal = () => {
    setDraftName('');
    setDraftIso2('jp');
    setDraftAccent('sky');
    setFlagSearch('');
    setEditorMode('create');
  };

  const openEditModal = () => {
    setDraftName(activeProfile.nickname);
    setDraftIso2(activeProfile.avatarIso2);
    setDraftAccent(activeProfile.accentKey);
    setFlagSearch('');
    setEditorMode('edit');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftName.trim().slice(0, 20) || 'Explorer';
    if (editorMode === 'create') {
      onCreateProfile({ nickname: clean, avatarIso2: draftIso2, accentKey: draftAccent });
    } else if (editorMode === 'edit') {
      onUpdateProfile(activeProfile.id, {
        nickname: clean,
        avatarIso2: draftIso2,
        accentKey: draftAccent,
      });
    }
    setEditorMode('closed');
  };

  const handleExportJson = () => {
    const json = exportProfileJson(activeProfile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pinpoint-${activeProfile.nickname.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setImportMessage('Backup downloaded');
    window.setTimeout(() => setImportMessage(null), 2400);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProfileJson(text);
      if (!parsed) {
        setImportMessage('Invalid Pinpoint profile JSON file.');
      } else {
        onImportProfile(parsed);
        setImportMessage(`Imported profile "${parsed.nickname}"`);
      }
    } catch {
      setImportMessage('Could not read backup file.');
    } finally {
      e.target.value = '';
      window.setTimeout(() => setImportMessage(null), 3200);
    }
  };

  const unlockedCount = Object.keys(activeProfile.unlockedAchievements).length;

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--bg-canvas)] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Hub</span>
          </button>

          <h1
            className="text-base sm:text-lg font-bold text-[var(--text-primary)]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Profile &amp; Mastery
          </h1>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Profile</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-16">
        {/* Multi-Profile Switcher Strip */}
        {profiles.length > 1 && (
          <section aria-label="Switch player profile" className="flex items-center gap-2 overflow-x-auto pb-1">
            <Users className="w-4 h-4 text-[var(--text-muted)] shrink-0 mr-1" />
            {profiles.map((p) => {
              const isActive = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchProfile(p.id)}
                  className={`min-h-[42px] px-3 rounded-xl border inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-surface-elevated)] border-[var(--accent)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FlagBadge iso2={p.avatarIso2} countryName={p.nickname} className="w-5 h-3.5 rounded-[2px]" />
                  <span>{p.nickname}</span>
                </button>
              );
            })}
          </section>
        )}

        {/* Active Profile Hero Card */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <FlagBadge
                iso2={activeProfile.avatarIso2}
                countryName={activeProfile.nickname}
                className="w-16 h-12 rounded-lg shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2
                    className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {activeProfile.nickname}
                  </h2>
                  <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                    Lv.{rank.current.level} · {rank.current.title}
                  </span>
                </div>
                <p className="mt-1 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  {activeProfile.xp.toLocaleString()} XP
                  {rank.next ? ` / ${rank.next.minXp.toLocaleString()} XP to ${rank.next.title}` : ' · Max Rank'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openEditModal}
                className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                title="Export profile & stats as JSON"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                title="Import profile JSON backup"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          {importMessage && (
            <p className="mt-3 text-xs font-medium text-[var(--accent)]">{importMessage}</p>
          )}

          {/* XP Rank Bar */}
          <div className="mt-4 h-1.5 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${rank.progressPct}%` }}
            />
          </div>

          {/* Key Lifetime Metrics */}
          <div className="mt-5 pt-5 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-[var(--text-muted)]">Rounds Played</div>
              <div className="mt-0.5 text-xl font-bold text-[var(--text-primary)]">
                {activeProfile.totalRounds}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-[var(--text-muted)]">Daily Streak</div>
              <div className="mt-0.5 text-xl font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#F59E0B]" />
                <span>{activeProfile.currentDailyStreak}d</span>
                <span className="text-xs font-normal text-[var(--text-muted)]">
                  (Best {activeProfile.bestDailyStreak})
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-[var(--text-muted)]">Best Sudden Death</div>
              <div className="mt-0.5 text-xl font-bold text-[var(--text-primary)]">
                {activeProfile.bestSuddenDeath}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-[var(--text-muted)]">Achievements</div>
              <div className="mt-0.5 text-xl font-bold text-[var(--text-primary)]">
                {unlockedCount}/{ACHIEVEMENTS.length}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive World Mastery Heatmap */}
        <WorldMasteryHeatmap countryStats={activeProfile.countryStats} />

        {/* Two-Column Analytics Row: Most-Missed Countries + Daily History / Personal Bests */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Most-Missed Countries */}
          <section className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Most-Missed Countries
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Auto-tracked from every map, flag, silhouette, border, and typing run
                </p>
              </div>
              {weakest.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPracticeWeakest(weakest.slice(0, 20).map((w) => w.country.id))}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>Practice Weakest ({Math.min(20, weakest.length)})</span>
                </button>
              )}
            </div>

            {weakest.length === 0 ? (
              <div className="py-12 px-6 text-center text-sm text-[var(--text-secondary)]">
                No mistakes logged yet. Play a few rounds and your toughest territories will appear here for targeted practice.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] max-h-[380px] overflow-y-auto">
                {weakest.slice(0, 20).map(({ country, stat, accuracy }) => (
                  <li
                    key={country.id}
                    className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FlagBadge
                        iso2={country.iso2}
                        countryName={country.name}
                        className="w-9 h-6 rounded"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {country.name}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {country.capital} · {country.region}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div
                        className={`text-xs font-bold ${
                          accuracy < 50 ? 'text-[#EF4444]' : 'text-[#F59E0B]'
                        }`}
                      >
                        {accuracy}% acc
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {stat.misses} {stat.misses === 1 ? 'miss' : 'misses'}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Right Column: Personal Bests & Daily History */}
          <div className="lg:col-span-5 space-y-6">
            {/* Personal Bests */}
            <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)]">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Personal Bests
                </h2>
              </div>
              {personalBestList.length === 0 ? (
                <div className="py-8 px-5 text-center text-xs text-[var(--text-secondary)]">
                  Complete any unassisted round to record your personal bests.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)] max-h-56 overflow-y-auto">
                  {personalBestList.slice(0, 12).map((item) => (
                    <li
                      key={item.key}
                      className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {item.region} · {MODE_LABELS[item.mode] ?? item.mode}
                        </div>
                        <div className="text-[var(--text-muted)]">
                          {item.length === 'sprint20' ? '20 Sprint' : 'Full Region'}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        {item.record.streak !== undefined ? (
                          <span className="font-bold text-[var(--accent)]">
                            {item.record.streak} streak
                          </span>
                        ) : (
                          <>
                            <span className="text-[#10B981] font-semibold">
                              {item.record.accuracy}%
                            </span>
                            <span className="text-[var(--text-muted)] mx-1">·</span>
                            <span className="text-[var(--accent)] font-semibold">
                              {formatTimeTenths(item.record.timeMs)}
                            </span>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Daily Challenge History */}
            <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[var(--accent)]" />
                  <span>Daily History</span>
                </h2>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {activeProfile.dailyHistory.length} logged
                </span>
              </div>
              {activeProfile.dailyHistory.length === 0 ? (
                <div className="py-8 px-5 text-center text-xs text-[var(--text-secondary)]">
                  Play today&apos;s Daily Challenge from the Hub to start your streak.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)] max-h-48 overflow-y-auto">
                  {activeProfile.dailyHistory.slice(0, 10).map((d) => (
                    <li
                      key={d.dateKey}
                      className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                    >
                      <span className="text-[var(--text-secondary)]">{d.dateKey}</span>
                      <span className="font-sans text-[var(--text-primary)] truncate">
                        {d.region}
                      </span>
                      <span className="text-[#10B981] shrink-0">
                        {d.accuracy}% · {formatTimeTenths(d.timeMs)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* Milestone Achievements Grid */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--accent)]" />
              <span>Geography Milestones</span>
            </h2>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              {unlockedCount} / {ACHIEVEMENTS.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ACHIEVEMENTS.map((ach) => {
              const unlockedAt = activeProfile.unlockedAchievements[ach.id];
              return (
                <div
                  key={ach.id}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    unlockedAt
                      ? 'bg-[var(--bg-surface-elevated)] border-[var(--accent)]/60'
                      : 'bg-[var(--bg-canvas)]/50 border-[var(--border-subtle)] opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {ach.title}
                    </span>
                    {unlockedAt && <Check className="w-4 h-4 text-[#10B981] shrink-0" />}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {ach.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* ==================== CREATE / EDIT PROFILE MODAL ==================== */}
      {editorMode !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
          onClick={() => setEditorMode('closed')}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 max-h-[90dvh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {editorMode === 'create' ? 'Create Player Profile' : 'Edit Profile'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorMode('closed')}
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Nickname */}
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Nickname</span>
              <input
                type="text"
                required
                maxLength={20}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="e.g. AtlasRunner"
                className="mt-1.5 w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </label>

            {/* Accent Color Swatches */}
            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                Accent Color
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {ACCENT_PALETTES.map((pal) => {
                  const selected = draftAccent === pal.key;
                  return (
                    <button
                      key={pal.key}
                      type="button"
                      onClick={() => setDraftAccent(pal.key)}
                      className={`min-h-[44px] rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${
                        selected
                          ? 'border-[var(--text-primary)] bg-[var(--bg-surface-elevated)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: pal.darkHex }}
                      />
                      <span className="text-[10px] text-[var(--text-secondary)]">
                        {pal.key}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Searchable 196-Country SVG Flag Avatar Picker */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Home Country Flag Avatar
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-primary)]">
                  <FlagBadge iso2={draftIso2} countryName="Selected flag" className="w-6 h-4 rounded-[2px]" />
                  <span className="font-mono uppercase">{draftIso2}</span>
                </span>
              </div>
              <input
                type="text"
                value={flagSearch}
                onChange={(e) => setFlagSearch(e.target.value)}
                placeholder="Filter countries..."
                className="w-full min-h-[40px] px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] mb-2"
              />
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-44 overflow-y-auto p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                {filteredFlags.map((c) => {
                  const active = draftIso2 === c.iso2;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={c.name}
                      onClick={() => setDraftIso2(c.iso2)}
                      className={`p-1.5 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-transparent hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <FlagBadge iso2={c.iso2} countryName={c.name} className="w-10 h-7 rounded-[3px]" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              {editorMode === 'edit' && profiles.length > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProfile(activeProfile.id);
                    setEditorMode('closed');
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#EF4444]/40 text-xs font-semibold text-[#EF4444] hover:bg-[#EF4444]/10 inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <div />
              )}

              <button
                type="submit"
                className="min-h-[46px] px-6 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-bold hover:opacity-90"
              >
                {editorMode === 'create' ? 'Create Profile' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
