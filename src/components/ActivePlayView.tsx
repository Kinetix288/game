import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Lightbulb,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BORDER_NEIGHBORS } from '../data/atlas';
import { COUNTRIES, COUNTRY_BY_ID, getCountriesByRegion } from '../data/countries';
import {
  AttemptTier,
  Country,
  CountryResult,
  MODE_SHORT_LABELS,
  QuizConfig,
  RacePlayerProgress,
  Region,
  REGIONS,
} from '../types/game';
import { formatTimeTenths } from '../utils/prng';
import {
  buildChoiceOptions,
  buildQuizQueue,
  computeAccuracy,
  getAttemptTier,
} from '../utils/quizEngine';
import { soundEngine } from '../utils/sound';
import { matchesCountryTarget } from '../utils/textMatch';
import { CountrySilhouette } from './CountrySilhouette';
import { FlagBadge } from './FlagBadge';
import { WorldMap, WorldMapHandle } from './WorldMap';

interface ActivePlayViewProps {
  config: QuizConfig;
  muted: boolean;
  bestSuddenDeath: number;
  onToggleMute: () => void;
  onExit: () => void;
  onRegionChangeExplore?: (nextRegion: Region) => void;
  onComplete: (payload: {
    config: QuizConfig;
    results: CountryResult[];
    elapsedMs: number;
    accuracy: number;
    assisted: boolean;
    suddenDeathStreak?: number;
  }) => void;
  opponentProgress?: RacePlayerProgress | null;
  onBroadcastProgress?: (progress: {
    solved: number;
    total: number;
    accuracy: number;
    timeMs: number | null;
    finished: boolean;
  }) => void;
}

export const ActivePlayView: React.FC<ActivePlayViewProps> = ({
  config,
  muted,
  bestSuddenDeath,
  onToggleMute,
  onExit,
  onRegionChangeExplore,
  onComplete,
  opponentProgress,
  onBroadcastProgress,
}) => {
  const isExplore = config.mode === 'explore';
  const isBorders = config.mode === 'borders';
  const isSilhouette = config.mode === 'silhouette';
  const isTyped = config.mode === 'typed-capitals' || config.mode === 'typed-countries';
  const isSuddenDeath =
    config.mode === 'sudden-death-map' || config.mode === 'sudden-death-flags';
  const isMapSurface =
    config.mode === 'map-countries' ||
    config.mode === 'map-capitals' ||
    config.mode === 'weakest-drill' ||
    config.mode === 'sudden-death-map' ||
    isBorders ||
    isExplore;
  const isFlagSurface =
    config.mode === 'country-to-flag' ||
    config.mode === 'flag-to-country' ||
    config.mode === 'sudden-death-flags';

  const canUseAssist = !isExplore && !isSuddenDeath && !config.raceRoomCode;

  const mapRef = useRef<WorldMapHandle | null>(null);
  const typedInputRef = useRef<HTMLInputElement | null>(null);
  const regionPool = useMemo(() => getCountriesByRegion(config.region), [config.region]);
  const queue = useMemo(() => (isExplore ? [] : buildQuizQueue(config)), [config, isExplore]);
  const activeCountryIds = useMemo(() => new Set(regionPool.map((c) => c.id)), [regionPool]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [results, setResults] = useState<CountryResult[]>([]);
  const [solvedTiers, setSolvedTiers] = useState<Record<string, AttemptTier>>({});
  const [wrongFlashId, setWrongFlashId] = useState<string | null>(null);
  const [wrongFeedbackName, setWrongFeedbackName] = useState<string | null>(null);
  const [disabledOptionIds, setDisabledOptionIds] = useState<Set<string>>(new Set());
  const [justSolvedId, setJustSolvedId] = useState<string | null>(null);
  const [usedAssist, setUsedAssist] = useState(false);
  const [hintClue, setHintClue] = useState<string | null>(null);
  const [suddenDeathFailedTarget, setSuddenDeathFailedTarget] = useState<Country | null>(null);

  // Borders & Neighbors mode sub-state (found neighbors for current anchor country)
  const [foundNeighbors, setFoundNeighbors] = useState<Set<string>>(new Set());

  // Typed Speed Quiz state
  const [typedValue, setTypedValue] = useState('');
  const [typedHintChars, setTypedHintChars] = useState(0);
  const [typedShake, setTypedShake] = useState(false);

  // Explore mode state
  const [selectedExploreCountry, setSelectedExploreCountry] = useState<Country | null>(null);
  const [exploreQuery, setExploreQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Precision timer (starts on player's very first interaction)
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [finished, setFinished] = useState(false);

  const wrongTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);

  const resetRound = useCallback(() => {
    if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    setCurrentIndex(0);
    setWrongAttempts(0);
    setResults([]);
    setSolvedTiers({});
    setWrongFlashId(null);
    setWrongFeedbackName(null);
    setDisabledOptionIds(new Set());
    setJustSolvedId(null);
    setUsedAssist(false);
    setHintClue(null);
    setSuddenDeathFailedTarget(null);
    setFoundNeighbors(new Set());
    setTypedValue('');
    setTypedHintChars(0);
    setTypedShake(false);
    setStartedAt(null);
    setElapsedMs(0);
    setFinished(false);
    mapRef.current?.resetView();
  }, []);

  useEffect(() => {
    resetRound();
    setSelectedExploreCountry(null);
    setExploreQuery('');
  }, [config, resetRound]);

  // Auto-focus typing input when advancing in Typed Speed Quiz
  useEffect(() => {
    if (isTyped && !finished) {
      window.setTimeout(() => typedInputRef.current?.focus(), 20);
    }
  }, [isTyped, currentIndex, finished]);

  // High-precision rAF timer
  useEffect(() => {
    if (startedAt === null || finished || isExplore) return;
    let rafId = 0;
    const tick = () => {
      setElapsedMs(performance.now() - startedAt);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [startedAt, finished, isExplore]);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const currentTarget = !isExplore && currentIndex < queue.length ? queue[currentIndex] : null;
  const isRevealedPulse = !isExplore && !isSuddenDeath && wrongAttempts >= 3;
  const accuracy = computeAccuracy(results, wrongAttempts);

  // Expected land neighbors for current anchor in Borders & Neighbors mode
  const currentBorderTargetIds = useMemo(() => {
    if (!isBorders || !currentTarget) return [];
    return (BORDER_NEIGHBORS[currentTarget.id] ?? []).filter((id) => activeCountryIds.has(id));
  }, [isBorders, currentTarget, activeCountryIds]);

  // Auto-focus map nicely around the anchor country in Borders mode
  useEffect(() => {
    if (isBorders && currentTarget) {
      mapRef.current?.focusCountry(currentTarget.id, config.region === 'World' ? 3.2 : 1.75);
    }
  }, [isBorders, currentTarget, config.region]);

  // Choice options for Flag Quiz, Sudden Death Flags, and Country Silhouettes
  const choiceOptions = useMemo(() => {
    if ((!isFlagSurface && !isSilhouette) || !currentTarget) return [];
    return buildChoiceOptions(currentTarget, regionPool, COUNTRIES, config.seed, currentIndex);
  }, [isFlagSurface, isSilhouette, currentTarget, regionPool, config.seed, currentIndex]);

  const finishRoundNow = useCallback(
    (
      finalResults: CountryResult[],
      finalElapsedMs: number,
      finalAccuracy: number,
      assistedFlag: boolean,
      streakOverride?: number
    ) => {
      setFinished(true);
      setElapsedMs(finalElapsedMs);
      soundEngine.playFinish();
      onComplete({
        config,
        results: finalResults,
        elapsedMs: finalElapsedMs,
        accuracy: finalAccuracy,
        assisted: assistedFlag,
        suddenDeathStreak: streakOverride,
      });
    },
    [config, onComplete]
  );

  const advanceQuestion = useCallback(
    (
      nextResults: CountryResult[],
      nextAccuracy: number,
      currentElapsed: number,
      assistedFlag: boolean,
      delayMs = 0
    ) => {
      const isLast = currentIndex + 1 >= queue.length;
      onBroadcastProgress?.({
        solved: nextResults.length,
        total: queue.length,
        accuracy: nextAccuracy,
        timeMs: isLast ? currentElapsed : null,
        finished: isLast,
      });

      const doMove = () => {
        setJustSolvedId(null);
        setWrongAttempts(0);
        setWrongFlashId(null);
        setWrongFeedbackName(null);
        setDisabledOptionIds(new Set());
        setHintClue(null);
        setFoundNeighbors(new Set());
        setTypedValue('');
        setTypedHintChars(0);

        if (isLast) {
          finishRoundNow(
            nextResults,
            currentElapsed,
            nextAccuracy,
            assistedFlag,
            isSuddenDeath ? nextResults.length : undefined
          );
        } else {
          setCurrentIndex((i) => i + 1);
        }
      };

      if (delayMs > 0) {
        advanceTimerRef.current = window.setTimeout(doMove, delayMs);
      } else {
        doMove();
      }
    },
    [currentIndex, queue.length, onBroadcastProgress, finishRoundNow, isSuddenDeath]
  );

  // Main selection handler for Map, Borders, Flags, Silhouettes, and Sudden Death
  const handleSelectCountry = useCallback(
    (selected: Country) => {
      if (isExplore) {
        soundEngine.playClick();
        setSelectedExploreCountry(selected);
        return;
      }
      if (finished || !currentTarget || justSolvedId || suddenDeathFailedTarget) return;

      // Ignore already-solved territories
      if (isMapSurface && !isBorders && solvedTiers[selected.id]) return;
      if ((isFlagSurface || isSilhouette) && disabledOptionIds.has(selected.id)) return;
      if (isBorders && (selected.id === currentTarget.id || foundNeighbors.has(selected.id))) {
        return;
      }

      const now = performance.now();
      const effectiveStart = startedAt ?? now;
      if (startedAt === null) setStartedAt(now);
      const currentElapsed = now - effectiveStart;

      // ---- BORDERS & NEIGHBORS MODE ----
      if (isBorders) {
        const isValidNeighbor = currentBorderTargetIds.includes(selected.id);
        if (isValidNeighbor) {
          const nextFound = new Set(foundNeighbors);
          nextFound.add(selected.id);
          setFoundNeighbors(nextFound);
          setWrongFlashId(null);
          setWrongFeedbackName(null);

          const allFound = currentBorderTargetIds.every((id) => nextFound.has(id));
          if (!allFound) {
            soundEngine.playCorrectFirst();
            return;
          }

          const tier = getAttemptTier(wrongAttempts);
          if (tier === 'first') soundEngine.playCorrectFirst();
          else soundEngine.playCorrectRetry();

          const nextResults: CountryResult[] = [
            ...results,
            { countryId: currentTarget.id, attempts: wrongAttempts + 1, tier },
          ];
          const nextAccuracy = computeAccuracy(nextResults, 0);
          setResults(nextResults);
          setJustSolvedId(currentTarget.id);
          advanceQuestion(nextResults, nextAccuracy, currentElapsed, usedAssist, 320);
        } else {
          const nextWrong = wrongAttempts + 1;
          setWrongAttempts(nextWrong);
          setWrongFlashId(selected.id);
          setWrongFeedbackName(`${selected.name} does not border ${currentTarget.name}`);
          if (nextWrong === 3) soundEngine.playReveal();
          else soundEngine.playMiss();

          if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
          wrongTimerRef.current = window.setTimeout(() => setWrongFlashId(null), 380);
        }
        return;
      }

      // ---- STANDARD MAP, FLAG, SILHOUETTE & SUDDEN DEATH ----
      if (selected.id === currentTarget.id) {
        const tier = getAttemptTier(wrongAttempts);
        const attemptsForThis = wrongAttempts + 1;

        if (tier === 'first') soundEngine.playCorrectFirst();
        else soundEngine.playCorrectRetry();

        const nextResults: CountryResult[] = [
          ...results,
          { countryId: currentTarget.id, attempts: attemptsForThis, tier },
        ];
        const nextAccuracy = computeAccuracy(nextResults, 0);

        setResults(nextResults);
        if (isMapSurface && !isSuddenDeath) {
          setSolvedTiers((prev) => ({ ...prev, [currentTarget.id]: tier }));
        } else if (isSuddenDeath && isMapSurface) {
          setSolvedTiers((prev) => ({ ...prev, [currentTarget.id]: 'first' }));
        }

        if (isFlagSurface || isSilhouette) {
          setJustSolvedId(selected.id);
          advanceQuestion(nextResults, nextAccuracy, currentElapsed, usedAssist, 175);
        } else {
          advanceQuestion(nextResults, nextAccuracy, currentElapsed, usedAssist, 0);
        }
      } else {
        // ---- SUDDEN DEATH: 1 MISS ENDS THE RUN IMMEDIATELY ----
        if (isSuddenDeath) {
          soundEngine.playReveal();
          setWrongFlashId(selected.id);
          setWrongFeedbackName(`Wrong: ${selected.name} · Target was ${currentTarget.name}`);
          setSuddenDeathFailedTarget(currentTarget);

          const streakAchieved = results.length;
          const finalResults: CountryResult[] = [
            ...results,
            { countryId: currentTarget.id, attempts: 2, tier: 'missed' },
          ];
          const finalAcc = computeAccuracy(finalResults, 0);

          advanceTimerRef.current = window.setTimeout(() => {
            finishRoundNow(finalResults, currentElapsed, finalAcc, false, streakAchieved);
          }, 950);
          return;
        }

        // Standard miss
        const nextWrong = wrongAttempts + 1;
        setWrongAttempts(nextWrong);
        setWrongFlashId(selected.id);
        setWrongFeedbackName(
          config.mode === 'map-capitals'
            ? `${selected.name} (${selected.capital})`
            : selected.name
        );

        if (isFlagSurface || isSilhouette) {
          setDisabledOptionIds((prev) => new Set(prev).add(selected.id));
        }

        if (nextWrong === 3) soundEngine.playReveal();
        else soundEngine.playMiss();

        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = window.setTimeout(() => setWrongFlashId(null), 380);
      }
    },
    [
      isExplore,
      finished,
      currentTarget,
      justSolvedId,
      suddenDeathFailedTarget,
      isMapSurface,
      isBorders,
      isFlagSurface,
      isSilhouette,
      isSuddenDeath,
      solvedTiers,
      disabledOptionIds,
      foundNeighbors,
      currentBorderTargetIds,
      startedAt,
      wrongAttempts,
      results,
      usedAssist,
      config.mode,
      advanceQuestion,
      finishRoundNow,
    ]
  );

  // ---- TYPED SPEED QUIZ HANDLERS ----
  const handleTypedChange = (val: string) => {
    setTypedValue(val);
    if (!currentTarget || finished || justSolvedId) return;

    const now = performance.now();
    const effectiveStart = startedAt ?? now;
    if (startedAt === null && val.trim().length > 0) {
      setStartedAt(now);
    }

    const field = config.mode === 'typed-capitals' ? 'capital' : 'name';
    if (matchesCountryTarget(val, currentTarget, field)) {
      const tier = getAttemptTier(wrongAttempts);
      if (tier === 'first') soundEngine.playCorrectFirst();
      else soundEngine.playCorrectRetry();

      const nextResults: CountryResult[] = [
        ...results,
        { countryId: currentTarget.id, attempts: wrongAttempts + 1, tier },
      ];
      const nextAccuracy = computeAccuracy(nextResults, 0);
      setResults(nextResults);
      setJustSolvedId(currentTarget.id);
      advanceQuestion(nextResults, nextAccuracy, now - effectiveStart, usedAssist, 170);
    }
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTarget || finished || justSolvedId || !typedValue.trim()) return;
    const now = performance.now();
    if (startedAt === null) setStartedAt(now);

    const field = config.mode === 'typed-capitals' ? 'capital' : 'name';
    if (matchesCountryTarget(typedValue, currentTarget, field)) {
      handleTypedChange(typedValue);
      return;
    }

    const nextWrong = wrongAttempts + 1;
    setWrongAttempts(nextWrong);
    soundEngine.playMiss();
    setTypedShake(true);
    window.setTimeout(() => setTypedShake(false), 240);
  };

  // ---- OPTIONAL HINT & SKIP CONTROLS ----
  const handleHint = useCallback(() => {
    if (!canUseAssist || !currentTarget || finished || justSolvedId) return;
    soundEngine.playClick();
    setUsedAssist(true);

    if (isTyped) {
      const answer = config.mode === 'typed-capitals' ? currentTarget.capital : currentTarget.name;
      const nextChars = Math.min(answer.length, typedHintChars + 2);
      setTypedHintChars(nextChars);
      setHintClue(`Starts with: ${answer.slice(0, nextChars)}...`);
      typedInputRef.current?.focus();
    } else if (isBorders) {
      const missing = currentBorderTargetIds
        .filter((id) => !foundNeighbors.has(id))
        .map((id) => COUNTRY_BY_ID[id]?.name)
        .filter(Boolean);
      if (missing.length > 0) {
        setHintClue(`Remaining neighbor clue: starts with "${missing[0]!.slice(0, 2)}..."`);
      }
    } else if (config.mode === 'map-capitals') {
      setHintClue(`Country: ${currentTarget.name} (${currentTarget.region})`);
    } else if (isMapSurface) {
      setHintClue(`Capital: ${currentTarget.capital} · Region: ${currentTarget.region}`);
      mapRef.current?.focusCountry(currentTarget.id, currentTarget.isMicrostate ? 3.4 : 2.1);
    } else {
      setHintClue(`Capital: ${currentTarget.capital} · Region: ${currentTarget.region}`);
    }
  }, [
    canUseAssist,
    currentTarget,
    finished,
    justSolvedId,
    isTyped,
    isBorders,
    isMapSurface,
    config.mode,
    typedHintChars,
    currentBorderTargetIds,
    foundNeighbors,
  ]);

  const handleSkip = useCallback(() => {
    if (!canUseAssist || !currentTarget || finished || justSolvedId) return;
    soundEngine.playReveal();
    setUsedAssist(true);

    const now = performance.now();
    const effectiveStart = startedAt ?? now;
    if (startedAt === null) setStartedAt(now);

    const nextResults: CountryResult[] = [
      ...results,
      { countryId: currentTarget.id, attempts: 4, tier: 'missed' },
    ];
    const nextAccuracy = computeAccuracy(nextResults, 0);
    setResults(nextResults);

    if (isMapSurface && !isBorders) {
      setSolvedTiers((prev) => ({ ...prev, [currentTarget.id]: 'missed' }));
    }
    setWrongFeedbackName(
      `Skipped: ${currentTarget.name} (${currentTarget.capital})`
    );
    advanceQuestion(nextResults, nextAccuracy, now - effectiveStart, true, 160);
  }, [
    canUseAssist,
    currentTarget,
    finished,
    justSolvedId,
    startedAt,
    results,
    isMapSurface,
    isBorders,
    advanceQuestion,
  ]);

  // Desktop keyboard shortcuts: 1-4 (Flags/Silhouettes), H (Hint), R (Restart), Esc (Exit)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (isExplore && selectedExploreCountry) {
          setSelectedExploreCountry(null);
          return;
        }
        e.preventDefault();
        onExit();
        return;
      }

      if (isTypingInput || e.metaKey || e.ctrlKey || e.altKey) return;

      // Number keys 1-4 for ultra-fast desktop Flag Quiz & Silhouette Quiz answers
      if ((isFlagSurface || isSilhouette) && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = choiceOptions[idx];
        if (opt && !disabledOptionIds.has(opt.id)) {
          e.preventDefault();
          handleSelectCountry(opt);
        }
        return;
      }

      if ((e.key === 'h' || e.key === 'H') && canUseAssist) {
        e.preventDefault();
        handleHint();
        return;
      }

      if ((e.key === 'r' || e.key === 'R') && !isExplore && !config.raceRoomCode) {
        e.preventDefault();
        soundEngine.playClick();
        resetRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    onExit,
    resetRound,
    isExplore,
    selectedExploreCountry,
    config.raceRoomCode,
    isFlagSurface,
    isSilhouette,
    choiceOptions,
    disabledOptionIds,
    handleSelectCountry,
    canUseAssist,
    handleHint,
  ]);

  // Compute pulsing target IDs for the map
  const pulsingMapIds = useMemo(() => {
    const set = new Set<string>();
    if (suddenDeathFailedTarget) {
      set.add(suddenDeathFailedTarget.id);
      return set;
    }
    if (!isRevealedPulse || !currentTarget) return set;
    if (isBorders) {
      for (const id of currentBorderTargetIds) {
        if (!foundNeighbors.has(id)) set.add(id);
      }
    } else {
      set.add(currentTarget.id);
    }
    return set;
  }, [
    suddenDeathFailedTarget,
    isRevealedPulse,
    currentTarget,
    isBorders,
    currentBorderTargetIds,
    foundNeighbors,
  ]);

  // Combined solved map colors (for Borders mode, highlight currently found neighbors emerald)
  const mapSolvedTiers = useMemo(() => {
    if (!isBorders) return solvedTiers;
    const map: Record<string, AttemptTier> = {};
    for (const id of foundNeighbors) {
      map[id] = 'first';
    }
    return map;
  }, [isBorders, solvedTiers, foundNeighbors]);

  // Explore search matches
  const exploreMatches = useMemo(() => {
    if (!isExplore || !exploreQuery.trim()) return [];
    const q = exploreQuery.trim().toLowerCase();
    return regionPool
      .filter(
        (c) => c.name.toLowerCase().includes(q) || c.capital.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [isExplore, exploreQuery, regionPool]);

  const opponentPct =
    opponentProgress && opponentProgress.total > 0
      ? Math.min(100, Math.round((opponentProgress.solved / opponentProgress.total) * 100))
      : 0;

  // Target Headline Text for top floating HUD
  const hudPromptTitle = useMemo(() => {
    if (!currentTarget) return '';
    if (isBorders) {
      return `Neighbors of ${currentTarget.name} (${foundNeighbors.size}/${currentBorderTargetIds.length})`;
    }
    if (config.mode === 'map-capitals') return currentTarget.capital;
    if (config.mode === 'flag-to-country' || config.mode === 'sudden-death-flags') {
      return 'Identify this flag';
    }
    if (isSilhouette) return 'Identify this outline';
    if (config.mode === 'typed-capitals') return `Capital of ${currentTarget.name}`;
    if (config.mode === 'typed-countries') return `Country with capital ${currentTarget.capital}`;
    return currentTarget.name;
  }, [
    currentTarget,
    isBorders,
    foundNeighbors.size,
    currentBorderTargetIds.length,
    config.mode,
    isSilhouette,
  ]);

  return (
    <div className="relative w-full h-[100dvh] bg-[var(--bg-canvas)] overflow-hidden flex flex-col">
      {/* ==================== TOP FLOATING HUD ==================== */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-30 pt-safe px-3 sm:px-5 pt-2.5">
        <div className="pointer-events-auto mx-auto max-w-4xl rounded-xl bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-subtle)] overflow-hidden">
          {/* 1v1 Live Opponent Progress Bar */}
          {opponentProgress && (
            <div className="w-full bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)]">
              <div className="h-1 w-full bg-[var(--border-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${opponentPct / 100})` }}
                />
              </div>
              <div className="flex items-center justify-between px-3 py-1 text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                <span className="truncate">
                  vs. <strong className="text-[var(--text-primary)]">{opponentProgress.nickname}</strong>
                </span>
                <span className="whitespace-nowrap shrink-0">
                  {opponentProgress.finished && opponentProgress.timeMs !== null
                    ? `Finished ${formatTimeTenths(opponentProgress.timeMs)} · ${opponentProgress.accuracy}%`
                    : `${opponentProgress.solved}/${opponentProgress.total} · ${opponentProgress.accuracy}%`}
                </span>
              </div>
            </div>
          )}

          {isExplore ? (
            <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-2">
              <button
                type="button"
                onClick={onExit}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors shrink-0"
                aria-label="Exit to hub"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={exploreQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
                  onChange={(e) => setExploreQuery(e.target.value)}
                  placeholder={`Search ${config.region} countries or capitals...`}
                  className="w-full min-h-[40px] pl-9 pr-8 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                {exploreQuery && (
                  <button
                    type="button"
                    onClick={() => setExploreQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                {searchFocused && exploreMatches.length > 0 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
                    {exploreMatches.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSelectedExploreCountry(c);
                          setExploreQuery('');
                          setSearchFocused(false);
                          mapRef.current?.focusCountry(c.id);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-surface-elevated)] border-b border-[var(--border-subtle)] last:border-b-0 transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <FlagBadge iso2={c.iso2} countryName={c.name} className="w-7 h-5 rounded-[3px]" />
                          <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {c.name}
                          </span>
                        </span>
                        <span className="text-xs text-[var(--text-secondary)] truncate">{c.capital}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <select
                value={config.region}
                onChange={(e) => onRegionChangeExplore?.(e.target.value as Region)}
                aria-label="Select region"
                className="min-h-[40px] px-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] shrink-0"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] leading-none">
                  <span className="truncate">{config.region}</span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">{MODE_SHORT_LABELS[config.mode]}</span>
                  {config.isDaily && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--accent)] whitespace-nowrap">Daily</span>
                    </>
                  )}
                  {isSuddenDeath && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#EF4444] whitespace-nowrap font-medium">1 miss = out</span>
                    </>
                  )}
                </div>

                {currentTarget && (
                  <div className="mt-1 flex items-baseline gap-2.5 min-w-0">
                    <p
                      className="text-base sm:text-xl font-bold text-[var(--text-primary)] truncate leading-tight"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {hudPromptTitle}
                    </p>
                    {isRevealedPulse && (
                      <span className="text-xs font-medium text-[#EF4444] whitespace-nowrap shrink-0">
                        Tap red target
                      </span>
                    )}
                    {!isRevealedPulse && wrongFeedbackName && (
                      <span className="hidden sm:inline text-xs text-[var(--text-secondary)] truncate">
                        {wrongFeedbackName}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Crisp Tabular Telemetry */}
              <div className="flex items-center gap-3 sm:gap-5 font-mono tabular-nums shrink-0">
                {isSuddenDeath ? (
                  <>
                    <div className="text-right">
                      <div className="text-[10px] text-[var(--text-muted)] leading-none">Streak</div>
                      <div className="mt-0.5 text-sm sm:text-base font-bold text-[#F59E0B] inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" />
                        <span>{results.length}</span>
                      </div>
                    </div>
                    <div className="text-right hidden sm:block">
                      <div className="text-[10px] text-[var(--text-muted)] leading-none">Best</div>
                      <div className="mt-0.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {Math.max(bestSuddenDeath, results.length)}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-right">
                      <div className="text-[10px] text-[var(--text-muted)] leading-none">Done</div>
                      <div className="mt-0.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {results.length}/{queue.length}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[var(--text-muted)] leading-none">Acc</div>
                      <div className="mt-0.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {accuracy}%
                      </div>
                    </div>
                  </>
                )}

                <div className="text-right min-w-[54px] sm:min-w-[64px]">
                  <div className="text-[10px] text-[var(--text-muted)] leading-none">Time</div>
                  <div
                    className={`mt-0.5 text-sm sm:text-base font-bold ${
                      startedAt === null ? 'text-[var(--text-secondary)]' : 'text-[var(--accent)]'
                    }`}
                  >
                    {formatTimeTenths(elapsedMs)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Optional Hint / Mobile Wrong-Tap Strip */}
          {!isExplore && (hintClue || (wrongFeedbackName && (wrongAttempts > 0 || suddenDeathFailedTarget))) && (
            <div className="px-3.5 py-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 text-xs flex items-center justify-between gap-2">
              <span className="truncate text-[var(--text-primary)]">
                {hintClue || wrongFeedbackName}
              </span>
              {hintClue && (
                <span className="text-[11px] font-mono text-[var(--accent)] shrink-0">Hint</span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ==================== MAIN CANVAS ==================== */}
      <main className="flex-1 w-full h-full relative overflow-hidden">
        {isMapSurface ? (
          <WorldMap
            ref={mapRef}
            region={config.region}
            activeCountryIds={activeCountryIds}
            solvedTiers={mapSolvedTiers}
            pulsingTargetIds={pulsingMapIds}
            anchorCountryId={isBorders && currentTarget ? currentTarget.id : null}
            wrongFlashId={wrongFlashId}
            selectedCountryId={selectedExploreCountry?.id ?? null}
            isExploreMode={isExplore}
            onSelectCountry={handleSelectCountry}
          />
        ) : isFlagSurface ? (
          /* OVERSIZED PURE-SVG VECTOR FLAG QUIZ (Country->Flag, Flag->Country, Sudden Death Flags) */
          <div className="w-full h-full flex flex-col items-center justify-center px-4 sm:px-6 pt-24 pb-24 overflow-y-auto">
            {currentTarget && (
              <div className="w-full max-w-5xl mx-auto flex flex-col items-center">
                {config.mode === 'flag-to-country' || config.mode === 'sudden-death-flags' ? (
                  <div className="mb-6 sm:mb-9 flex flex-col items-center w-full">
                    <div className="w-full max-w-[300px] sm:max-w-[380px] md:max-w-[440px] p-2.5 sm:p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <FlagBadge
                        iso2={currentTarget.iso2}
                        countryName="Mystery vector flag"
                        className="w-full aspect-[4/3] h-auto rounded-xl"
                      />
                    </div>
                    <p className="mt-3 text-xs sm:text-sm text-[var(--text-secondary)]">
                      {suddenDeathFailedTarget
                        ? `Correct answer: ${suddenDeathFailedTarget.name}`
                        : isRevealedPulse
                        ? `Tap the highlighted answer: ${currentTarget.name}`
                        : startedAt === null
                        ? 'Select the country (or press 1–4) — timer starts on first input'
                        : `${config.region} · ${currentTarget.region}`}
                    </p>
                  </div>
                ) : (
                  <div className="mb-6 sm:mb-9 text-center max-w-2xl">
                    <h2
                      className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {currentTarget.name}
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                      {isRevealedPulse
                        ? 'Tap the pulsing flag to continue'
                        : startedAt === null
                        ? 'Pick the matching flag (or press 1–4) — timer starts on first input'
                        : `Capital: ${currentTarget.capital}`}
                    </p>
                  </div>
                )}

                {/* Responsive Grid: 2 cols mobile, 4 cols desktop — Oversized Crisp Vector Flags */}
                <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {choiceOptions.map((option, idx) => {
                    const isDisabled = disabledOptionIds.has(option.id);
                    const isTarget = option.id === currentTarget.id;
                    const isPulsing = (isRevealedPulse || Boolean(suddenDeathFailedTarget)) && isTarget;
                    const isJustSolved = justSolvedId === option.id;

                    let borderClass = 'border-[var(--border-subtle)] hover:border-[var(--accent)]';
                    let bgClass = 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)]';

                    if (isJustSolved) {
                      const tier = getAttemptTier(wrongAttempts);
                      borderClass =
                        tier === 'first'
                          ? 'border-[#10B981]'
                          : tier === 'second'
                          ? 'border-[#F59E0B]'
                          : tier === 'third'
                          ? 'border-[#F97316]'
                          : 'border-[#EF4444]';
                      bgClass = 'bg-[var(--bg-surface-elevated)]';
                    } else if (isPulsing) {
                      borderClass = 'border-[#EF4444] ring-2 ring-[#EF4444]/40';
                      bgClass = 'bg-[#EF4444]/10';
                    } else if (isDisabled) {
                      borderClass = 'border-[var(--border-subtle)] opacity-35';
                      bgClass = 'bg-[var(--bg-surface)]';
                    }

                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleSelectCountry(option)}
                        className={`relative rounded-2xl border transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${borderClass} ${bgClass} ${
                          config.mode === 'country-to-flag'
                            ? 'p-2.5 sm:p-3 flex flex-col items-center justify-center'
                            : 'px-3.5 py-4 sm:py-6 flex flex-col items-center justify-center min-h-[72px] sm:min-h-[88px] text-center'
                        }`}
                      >
                        {/* Subtle desktop keyboard shortcut keycap */}
                        <span className="hidden md:inline-flex items-center justify-center absolute top-2 left-2.5 text-[10px] font-mono text-[var(--text-muted)]">
                          {idx + 1}
                        </span>

                        {config.mode === 'country-to-flag' ? (
                          <>
                            <FlagBadge
                              iso2={option.iso2}
                              countryName={option.name}
                              className="w-full aspect-[4/3] h-auto rounded-lg"
                            />
                            {isDisabled && (
                              <span className="mt-2 text-xs text-[var(--text-secondary)] truncate max-w-full">
                                {option.name}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="text-sm sm:text-base font-semibold text-[var(--text-primary)] leading-snug">
                              {option.name}
                            </span>
                            {isDisabled && (
                              <span className="mt-1 text-xs text-[var(--text-secondary)]">
                                {option.capital}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : isSilhouette ? (
          /* COUNTRY OUTLINE / SILHOUETTE QUIZ */
          <div className="w-full h-full flex flex-col items-center justify-center px-4 sm:px-6 pt-24 pb-24 overflow-y-auto">
            {currentTarget && (
              <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
                <CountrySilhouette
                  countryId={currentTarget.id}
                  countryName={currentTarget.name}
                  isRevealed={isRevealedPulse}
                  isSolved={justSolvedId === currentTarget.id}
                />

                <p className="mt-3 mb-6 text-xs sm:text-sm text-[var(--text-secondary)]">
                  {isRevealedPulse
                    ? `Tap the highlighted answer: ${currentTarget.name}`
                    : startedAt === null
                    ? 'Match this border outline (or press 1–4)'
                    : `Region: ${currentTarget.region}`}
                </p>

                <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  {choiceOptions.map((option, idx) => {
                    const isDisabled = disabledOptionIds.has(option.id);
                    const isTarget = option.id === currentTarget.id;
                    const isPulsing = isRevealedPulse && isTarget;
                    const isJustSolved = justSolvedId === option.id;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleSelectCountry(option)}
                        className={`relative min-h-[72px] sm:min-h-[84px] px-4 py-4 rounded-xl border text-center flex flex-col items-center justify-center transition-all active:scale-[0.98] ${
                          isJustSolved
                            ? 'border-[#10B981] bg-[var(--bg-surface-elevated)]'
                            : isPulsing
                            ? 'border-[#EF4444] bg-[#EF4444]/10 ring-2 ring-[#EF4444]/40'
                            : isDisabled
                            ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] opacity-35'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface-elevated)]'
                        }`}
                      >
                        <span className="hidden md:inline-flex absolute top-2 left-2.5 text-[10px] font-mono text-[var(--text-muted)]">
                          {idx + 1}
                        </span>
                        <span className="text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                          {option.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* TYPED CAPITAL OR COUNTRY SPEED QUIZ */
          <div className="w-full h-full flex flex-col items-center justify-center px-4 sm:px-6 pt-24 pb-24 overflow-y-auto">
            {currentTarget && (
              <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center">
                <div className="w-48 sm:w-64 p-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] mb-6">
                  <FlagBadge
                    iso2={currentTarget.iso2}
                    countryName={currentTarget.name}
                    className="w-full aspect-[4/3] h-auto rounded-lg"
                  />
                </div>

                <div className="text-xs text-[var(--text-secondary)]">
                  {config.mode === 'typed-capitals' ? 'Type the capital of' : 'Type the country for capital'}
                </div>
                <h2
                  className="mt-1.5 text-3xl sm:text-4xl font-bold text-[var(--text-primary)]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {config.mode === 'typed-capitals' ? currentTarget.name : currentTarget.capital}
                </h2>

                <form onSubmit={handleTypedSubmit} className="mt-6 w-full space-y-3">
                  <input
                    ref={typedInputRef}
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    value={typedValue}
                    onChange={(e) => handleTypedChange(e.target.value)}
                    placeholder={
                      config.mode === 'typed-capitals'
                        ? 'Type capital city...'
                        : 'Type country name...'
                    }
                    className={`w-full min-h-[54px] px-4 rounded-xl bg-[var(--bg-surface)] border text-center text-lg font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-colors ${
                      justSolvedId
                        ? 'border-[#10B981]'
                        : typedShake
                        ? 'border-[#EF4444] animate-shake'
                        : 'border-[var(--border-strong)] focus:border-[var(--accent)]'
                    }`}
                  />
                  <p className="text-xs text-[var(--text-muted)]">
                    Accents optional · Exact answers advance automatically
                  </p>
                </form>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== EXPLORE MODE INFO SHEET / CARD ==================== */}
      {isExplore && selectedExploreCountry && (
        <aside
          aria-label="Country information"
          className="fixed z-30 left-0 right-0 bottom-0 md:left-auto md:right-5 md:bottom-20 md:w-[360px] rounded-t-2xl md:rounded-xl bg-[var(--bg-surface)] border-t md:border border-[var(--border-subtle)] p-4 sm:p-5 pb-safe md:pb-5"
        >
          <div className="md:hidden w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mb-3.5" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <FlagBadge
                iso2={selectedExploreCountry.iso2}
                countryName={selectedExploreCountry.name}
                className="w-16 h-12 rounded-md"
              />
              <div className="min-w-0">
                <h2
                  className="text-lg font-bold text-[var(--text-primary)] leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {selectedExploreCountry.name}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {selectedExploreCountry.region}
                  {selectedExploreCountry.isMicrostate ? ' · Pin target' : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedExploreCountry(null)}
              className="min-h-[44px] min-w-[44px] -mt-1.5 -mr-2 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors shrink-0"
              aria-label="Close country details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4 pt-3.5 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Capital</div>
              <div className="mt-0.5 font-medium text-[var(--text-primary)]">
                {selectedExploreCountry.capital}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Land Neighbors</div>
              <div className="mt-0.5 font-mono text-[var(--text-secondary)]">
                {(BORDER_NEIGHBORS[selectedExploreCountry.id] ?? []).length}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* ==================== THUMB-FRIENDLY BOTTOM CONTROLS BAR ==================== */}
      {!(isExplore && selectedExploreCountry) && (
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 px-3 sm:px-5 pb-safe pb-3">
          <div className="mx-auto max-w-4xl flex items-center justify-between gap-2">
            {/* Left cluster: Exit + Restart */}
            <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-subtle)] p-1">
              <button
                type="button"
                onClick={onExit}
                className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap"
                title="Exit (Esc)"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Exit</span>
              </button>

              {!isExplore && !config.raceRoomCode && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    resetRound();
                  }}
                  className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap"
                  title="Restart round (R)"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span className="hidden sm:inline">Restart</span>
                </button>
              )}
            </div>

            {/* Right cluster: Optional Hint / Skip + Map Reset + Sound */}
            <div className="pointer-events-auto flex items-center gap-1 rounded-xl bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-subtle)] p-1">
              {canUseAssist && (
                <>
                  <button
                    type="button"
                    onClick={handleHint}
                    className="min-h-[44px] px-2.5 sm:px-3 flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap"
                    title="Show hint (H)"
                  >
                    <Lightbulb className="w-4 h-4" />
                    <span>Hint</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="min-h-[44px] px-2.5 sm:px-3 flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[#F59E0B] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap"
                    title="Skip question"
                  >
                    <SkipForward className="w-4 h-4" />
                    <span className="hidden sm:inline">Skip</span>
                  </button>
                </>
              )}

              {isMapSurface && (
                <>
                  <button
                    type="button"
                    onClick={() => mapRef.current?.zoomOut()}
                    className="hidden md:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                    aria-label="Zoom out"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => mapRef.current?.zoomIn()}
                    className="hidden md:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                    aria-label="Zoom in"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      mapRef.current?.resetView();
                    }}
                    className="min-h-[44px] px-2.5 sm:px-3 flex items-center gap-1.5 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap"
                    title="Reset map view"
                  >
                    <LocateFixed className="w-4 h-4" />
                    <span className="hidden sm:inline">Reset View</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
                title={muted ? 'Unmute sounds' : 'Mute sounds'}
              >
                {muted ? <VolumeX className="w-4 h-4 opacity-60" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
