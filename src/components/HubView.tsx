import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  Flag,
  Flame,
  GitBranch,
  Globe2,
  Keyboard,
  MapPin,
  Moon,
  Play,
  Shapes,
  Sun,
  Swords,
  Target,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getRegionCounts } from '../data/countries';
import {
  MODE_LABELS,
  PlayerProfile,
  QuizConfig,
  QuizMode,
  Region,
  REGIONS,
  RoundLength,
  ThemeMode,
} from '../types/game';
import { formatTimeTenths, getDailyChallengeConfig, getUtcDateKey } from '../utils/prng';
import { getRankForXp, getWeakestCountries } from '../services/profileStore';
import { BrandMark } from './BrandMark';
import { FlagBadge } from './FlagBadge';
import { HubMapBackdrop } from './HubMapBackdrop';
import { PWAInstallButton } from './PWAInstallButton';

interface HubViewProps {
  activeProfile: PlayerProfile;
  theme: ThemeMode;
  selectedRegion: Region;
  selectedMode: QuizMode;
  selectedLength: RoundLength;
  muted: boolean;
  onToggleTheme: () => void;
  onSelectRegion: (region: Region) => void;
  onSelectMode: (mode: QuizMode) => void;
  onSelectLength: (length: RoundLength) => void;
  onToggleMute: () => void;
  onStartQuiz: (config?: QuizConfig) => void;
  onOpenProfile: () => void;
  onOpenLeaderboard: () => void;
  onOpenRaceLobby: () => void;
}

type ModeCategory = 'map' | 'drills';

interface ModeOption {
  id: QuizMode;
  category: ModeCategory;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}

const MODE_OPTIONS: ModeOption[] = [
  // Map Modes
  {
    id: 'map-countries',
    category: 'map',
    title: 'Map: Countries',
    subtitle: 'Locate nations on the vector map',
    icon: Globe2,
  },
  {
    id: 'map-capitals',
    category: 'map',
    title: 'Map: Capitals',
    subtitle: 'Pin each country from its capital',
    icon: MapPin,
  },
  {
    id: 'borders',
    category: 'map',
    title: 'Borders & Neighbors',
    subtitle: 'Tap every land-bordering neighbor',
    icon: GitBranch,
  },
  {
    id: 'sudden-death-map',
    category: 'map',
    title: 'Sudden Death: Map',
    subtitle: 'Endless streak — one miss ends it',
    icon: Flame,
  },
  {
    id: 'explore',
    category: 'map',
    title: 'Explore Atlas',
    subtitle: 'Untimed map sandbox & lookup',
    icon: Compass,
  },
  // Flag, Silhouette, Typing & Mastery Drills
  {
    id: 'country-to-flag',
    category: 'drills',
    title: 'Flags: Pick Flag',
    subtitle: 'Country name to 4 large SVG flags',
    icon: Flag,
  },
  {
    id: 'flag-to-country',
    category: 'drills',
    title: 'Flags: Name Country',
    subtitle: 'Hero vector flag to 4 choices',
    icon: Flag,
  },
  {
    id: 'silhouette',
    category: 'drills',
    title: 'Country Silhouettes',
    subtitle: 'Recognize isolated vector outlines',
    icon: Shapes,
  },
  {
    id: 'typed-capitals',
    category: 'drills',
    title: 'Typed: Capitals',
    subtitle: 'Fast keyboard capital speedrun',
    icon: Keyboard,
  },
  {
    id: 'typed-countries',
    category: 'drills',
    title: 'Typed: Countries',
    subtitle: 'Type the country from capital & flag',
    icon: Keyboard,
  },
  {
    id: 'weakest-drill',
    category: 'drills',
    title: 'Weakest Countries Drill',
    subtitle: 'Auto-built from your mistake history',
    icon: Target,
  },
  {
    id: 'sudden-death-flags',
    category: 'drills',
    title: 'Sudden Death: Flags',
    subtitle: 'Endless flag streak — one miss ends it',
    icon: Flame,
  },
];

export const HubView: React.FC<HubViewProps> = ({
  activeProfile,
  theme,
  selectedRegion,
  selectedMode,
  selectedLength,
  muted,
  onToggleTheme,
  onSelectRegion,
  onSelectMode,
  onSelectLength,
  onToggleMute,
  onStartQuiz,
  onOpenProfile,
  onOpenLeaderboard,
  onOpenRaceLobby,
}) => {
  const initialCat: ModeCategory =
    MODE_OPTIONS.find((m) => m.id === selectedMode)?.category ?? 'map';
  const [modeCategory, setModeCategory] = useState<ModeCategory>(initialCat);

  const regionCounts = useMemo(() => getRegionCounts(), []);
  const todayKey = useMemo(() => getUtcDateKey(), []);
  const dailyConfig = useMemo(() => getDailyChallengeConfig(), []);
  const dailyTodayEntry = useMemo(
    () => activeProfile.dailyHistory.find((d) => d.dateKey === todayKey) ?? null,
    [activeProfile.dailyHistory, todayKey]
  );
  const rank = useMemo(() => getRankForXp(activeProfile.xp), [activeProfile.xp]);
  const weakestCount = useMemo(
    () => getWeakestCountries(activeProfile, selectedRegion).length,
    [activeProfile, selectedRegion]
  );

  const visibleModes = useMemo(
    () => MODE_OPTIONS.filter((m) => m.category === modeCategory),
    [modeCategory]
  );

  const regionCount = regionCounts[selectedRegion];
  const isSudden =
    selectedMode === 'sudden-death-map' || selectedMode === 'sudden-death-flags';
  const supportsSprint =
    selectedMode !== 'explore' &&
    selectedMode !== 'weakest-drill' &&
    !isSudden &&
    regionCount > 20;
  const effectiveLength: RoundLength = supportsSprint ? selectedLength : 'full';

  const startLabel = useMemo(() => {
    if (selectedMode === 'explore') return `Explore ${selectedRegion}`;
    if (selectedMode === 'weakest-drill') {
      return weakestCount > 0
        ? `Drill ${Math.min(20, weakestCount)} Weakest`
        : `Start Tricky Warm-Up`;
    }
    if (isSudden) return `Start Sudden Death (${selectedRegion})`;
    if (selectedMode === 'borders') {
      const count = effectiveLength === 'sprint20' ? 10 : Math.min(20, regionCount);
      return `Start Borders · ${count} Rounds`;
    }
    const q = effectiveLength === 'sprint20' ? 20 : regionCount;
    return `Start ${selectedRegion} · ${q} Questions`;
  }, [selectedMode, selectedRegion, weakestCount, isSudden, effectiveLength, regionCount]);

  return (
    <div className="relative min-h-[100dvh] w-full bg-[var(--bg-canvas)] flex flex-col">
      {/* Subtle Cartographic Vector World Map + Graticule Backdrop */}
      <HubMapBackdrop />

      {/* ==================== CLEAN 3-ZONE TOP BAR ==================== */}
      <header className="sticky top-0 z-30 bg-[var(--bg-canvas)]/82 backdrop-blur-md border-b border-[var(--border-subtle)] pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <BrandMark size="md" />

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => onStartQuiz(dailyConfig)}
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectMode('explore');
                onStartQuiz({
                  mode: 'explore',
                  region: selectedRegion,
                  length: 'full',
                  seed: 'explore',
                });
              }}
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Explore
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Leaderboards
            </button>
            <button
              type="button"
              onClick={onOpenRaceLobby}
              className="hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              1v1 Race
            </button>
          </nav>

          {/* Zone 3: Active Profile Trigger + Theme / Sound / PWA Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light cartographic theme' : 'Switch to dark slate theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
              title={muted ? 'Unmute sounds' : 'Mute sounds'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[44px] px-2.5 sm:px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 hover:border-[var(--accent)] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              title="Profile & Mastery Stats"
            >
              <FlagBadge
                iso2={activeProfile.avatarIso2}
                countryName={activeProfile.nickname}
                className="w-6 h-4 rounded-[3px]"
              />
              <span className="hidden sm:inline text-xs font-semibold text-[var(--text-primary)] max-w-[100px] truncate">
                {activeProfile.nickname}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-36 md:pb-14">
        {/* Daily Challenge & Profile Mastery Banner */}
        <section
          aria-label="Daily Challenge"
          className="rounded-2xl bg-[var(--bg-surface)]/90 backdrop-blur-sm border border-[var(--border-subtle)] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>Daily Challenge</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{todayKey} UTC</span>
              {activeProfile.currentDailyStreak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#F59E0B]">
                    {activeProfile.currentDailyStreak}d streak
                  </span>
                </>
              )}
              {dailyTodayEntry && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#10B981]">
                    Best {dailyTodayEntry.accuracy}% in {formatTimeTenths(dailyTodayEntry.timeMs)}
                  </span>
                </>
              )}
            </div>

            <h1
              className="mt-1.5 text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {dailyConfig.region} — {MODE_LABELS[dailyConfig.mode]}
            </h1>

            <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
              {rank.current.title} (Lv.{rank.current.level}) · {activeProfile.xp.toLocaleString()} XP ·{' '}
              <button
                type="button"
                onClick={onOpenProfile}
                className="text-[var(--accent)] hover:underline font-medium"
              >
                Open Mastery Heatmap &amp; Stats
              </button>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onStartQuiz(dailyConfig)}
            className="min-h-[46px] px-5 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-sm font-bold hover:opacity-90 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{dailyTodayEntry ? 'Replay Daily' : 'Play Daily'}</span>
          </button>
        </section>

        {/* Two-Column Desktop Configurator / Single-Column Mobile Stack */}
        <div className="mt-6 sm:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Left 6 cols: Region Picker */}
          <section className="lg:col-span-6">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Choose Region</h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                {regionCounts.World} territories
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {REGIONS.map((region) => {
                const active = selectedRegion === region;
                const count = regionCounts[region];
                return (
                  <button
                    key={region}
                    type="button"
                    onClick={() => onSelectRegion(region)}
                    className={`min-h-[64px] p-3.5 rounded-xl border text-left transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] backdrop-blur-xs ${
                      region === 'World' ? 'col-span-2 sm:col-span-3' : ''
                    } ${
                      active
                        ? 'bg-[var(--bg-surface-elevated)] border-[var(--accent)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface)]/90 border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm sm:text-base font-semibold truncate">{region}</span>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right 6 cols: Mode Category Tabs, Modes, Sprint Toggle & Launch */}
          <section className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Choose Mode</h2>
              <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    setModeCategory('map');
                    if (MODE_OPTIONS.find((m) => m.id === selectedMode)?.category !== 'map') {
                      onSelectMode('map-countries');
                    }
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    modeCategory === 'map'
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Map Modes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModeCategory('drills');
                    if (MODE_OPTIONS.find((m) => m.id === selectedMode)?.category !== 'drills') {
                      onSelectMode('country-to-flag');
                    }
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    modeCategory === 'drills'
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Flags &amp; Drills
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleModes.map((item) => {
                const Icon = item.icon;
                const active = selectedMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectMode(item.id)}
                    className={`w-full min-h-[60px] px-3.5 py-2.5 rounded-xl border flex items-center gap-3 text-left transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] backdrop-blur-xs ${
                      active
                        ? 'bg-[var(--bg-surface-elevated)] border-[var(--accent)]'
                        : 'bg-[var(--bg-surface)]/90 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {item.id === 'weakest-drill' && weakestCount > 0
                          ? `${weakestCount} missed territories ready`
                          : item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {supportsSprint && (
              <div>
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Round Length
                </div>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => onSelectLength('full')}
                    className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      selectedLength === 'full'
                        ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {selectedMode === 'borders'
                      ? `Standard (${Math.min(20, regionCount)})`
                      : `Full (${regionCount})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLength('sprint20')}
                    className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      selectedLength === 'sprint20'
                        ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {selectedMode === 'borders' ? 'Quick 10' : '20 Sprint'}
                  </button>
                </div>
              </div>
            )}

            {/* Desktop Primary Launch CTA */}
            <div className="hidden md:block pt-1">
              <button
                type="button"
                onClick={() => onStartQuiz()}
                className="w-full min-h-[50px] px-5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-bold hover:opacity-92 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{startLabel}</span>
              </button>
              <p className="mt-2.5 text-center text-xs text-[var(--text-muted)]">
                Shortcuts: 1–4 pick answer · H hint · R restart · Esc exit
              </p>
            </div>
          </section>
        </div>
      </main>

      {/* ==================== MOBILE THUMB-REACH BOTTOM DOCK ==================== */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--bg-canvas)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-3 pt-2.5 pb-safe">
        <button
          type="button"
          onClick={() => onStartQuiz()}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-bold active:scale-[0.98] transition-transform flex items-center justify-center gap-2 mb-2"
        >
          <Play className="w-4 h-4 fill-current" />
          <span className="truncate">{startLabel}</span>
        </button>

        <nav className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => {
              onSelectMode('explore');
              onStartQuiz({
                mode: 'explore',
                region: selectedRegion,
                length: 'full',
                seed: 'explore',
              });
            }}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Compass className="w-4 h-4" />
            <span>Explore</span>
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <User className="w-4 h-4" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Trophy className="w-4 h-4" />
            <span>Rankings</span>
          </button>
          <button
            type="button"
            onClick={onOpenRaceLobby}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Swords className="w-4 h-4" />
            <span>1v1 Race</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
