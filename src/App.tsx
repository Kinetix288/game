import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivePlayView } from './components/ActivePlayView';
import { HubView } from './components/HubView';
import { LeaderboardView } from './components/LeaderboardView';
import { OfflineBanner } from './components/OfflineBanner';
import { ProfileView } from './components/ProfileView';
import { RaceLobbyView } from './components/RaceLobbyView';
import { SummaryView } from './components/SummaryView';
import { COUNTRIES } from './data/countries';
import {
  AccentKey,
  AppView,
  CountryResult,
  PlayableQuizMode,
  PlayerProfile,
  QuizConfig,
  QuizMode,
  RacePlayerProgress,
  RaceRoomConfig,
  Region,
  RoundLength,
  ThemeMode,
} from './types/game';
import {
  generateRandomSeed,
  getUtcDateKey,
  parseUrlLaunchParams,
} from './utils/prng';
import {
  AchievementDef,
  applyThemeAndAccent,
  createBlankProfile,
  getSavedTheme,
  getWeakestCountries,
  loadProfilesState,
  recordRoundOnProfile,
  saveProfilesState,
  saveTheme,
} from './services/profileStore';
import {
  createRaceChannel,
  RaceChannelController,
  saveDailyBest,
  syncProfileToSupabase,
} from './services/supabase';
import { soundEngine } from './utils/sound';

interface SummaryPayload {
  config: QuizConfig;
  results: CountryResult[];
  elapsedMs: number;
  accuracy: number;
  assisted: boolean;
  suddenDeathStreak?: number;
  xpGained: number;
  newlyUnlocked: AchievementDef[];
}

export default function App() {
  const launchParams = useMemo(() => parseUrlLaunchParams(), []);

  // Multi-Profile & Theme State
  const initialProfiles = useMemo(() => loadProfilesState(), []);
  const [profiles, setProfiles] = useState<PlayerProfile[]>(initialProfiles.profiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(initialProfiles.activeProfileId);
  const [theme, setTheme] = useState<ThemeMode>(() => getSavedTheme());

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0],
    [profiles, activeProfileId]
  );

  // Sync Dark/Light theme class + active profile accent CSS custom properties
  useEffect(() => {
    applyThemeAndAccent(theme, activeProfile.accentKey);
    saveTheme(theme);
  }, [theme, activeProfile.accentKey]);

  // Persist profiles whenever changed
  useEffect(() => {
    saveProfilesState(profiles, activeProfileId);
  }, [profiles, activeProfileId]);

  const [view, setView] = useState<AppView>(() => {
    if (launchParams.roomCode) return 'race-lobby';
    if (launchParams.challenge) return 'play';
    return 'hub';
  });

  const [selectedRegion, setSelectedRegion] = useState<Region>(
    launchParams.challenge?.region ?? 'World'
  );
  const [selectedMode, setSelectedMode] = useState<QuizMode>(
    launchParams.challenge?.mode ?? 'map-countries'
  );
  const [selectedLength, setSelectedLength] = useState<RoundLength>(
    launchParams.challenge?.length ?? 'full'
  );
  const [activeConfig, setActiveConfig] = useState<QuizConfig>(
    launchParams.challenge ?? {
      mode: 'map-countries',
      region: 'World',
      length: 'full',
      seed: generateRandomSeed(),
    }
  );
  const [summaryData, setSummaryData] = useState<SummaryPayload | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());

  // 1v1 Live Race State
  const localPlayerId = useMemo(
    () => `p-${Math.random().toString(36).slice(2, 10)}`,
    []
  );
  const raceChannelRef = useRef<RaceChannelController | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const [activeRoom, setActiveRoom] = useState<RaceRoomConfig | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [localPlayer, setLocalPlayer] = useState<RacePlayerProgress | null>(null);
  const [connectedPlayers, setConnectedPlayers] = useState<RacePlayerProgress[]>([]);
  const [opponentProgress, setOpponentProgress] = useState<RacePlayerProgress | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'error'
  >('idle');
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);

  const clearUrlParams = useCallback(() => {
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const leaveRaceRoom = useCallback(() => {
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    raceChannelRef.current?.leave();
    raceChannelRef.current = null;
    setActiveRoom(null);
    setIsHost(false);
    setLocalPlayer(null);
    setConnectedPlayers([]);
    setOpponentProgress(null);
    setConnectionStatus('idle');
    setCountdownSeconds(null);
  }, []);

  useEffect(() => {
    return () => {
      leaveRaceRoom();
    };
  }, [leaveRaceRoom]);

  const handleToggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  }, []);

  const handleToggleTheme = useCallback(() => {
    soundEngine.playClick();
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Profile Management Handlers
  const handleCreateProfile = useCallback(
    (params: { nickname: string; avatarIso2: string; accentKey: AccentKey }) => {
      soundEngine.playClick();
      const created = createBlankProfile(params);
      setProfiles((prev) => [...prev, created]);
      setActiveProfileId(created.id);
      syncProfileToSupabase(created);
    },
    []
  );

  const handleUpdateProfile = useCallback(
    (id: string, patch: { nickname: string; avatarIso2: string; accentKey: AccentKey }) => {
      soundEngine.playClick();
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, ...patch };
          syncProfileToSupabase(updated);
          return updated;
        })
      );
    },
    []
  );

  const handleDeleteProfile = useCallback(
    (id: string) => {
      soundEngine.playClick();
      setProfiles((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((p) => p.id !== id);
        if (activeProfileId === id) {
          setActiveProfileId(next[0].id);
        }
        return next;
      });
    },
    [activeProfileId]
  );

  const handleImportProfile = useCallback((imported: PlayerProfile) => {
    soundEngine.playCorrectFirst();
    setProfiles((prev) => [...prev, imported]);
    setActiveProfileId(imported.id);
    syncProfileToSupabase(imported);
  }, []);

  // Launch Quiz Handler (including auto-built Weakest Countries Drill)
  const handleStartQuiz = useCallback(
    (override?: QuizConfig) => {
      soundEngine.playClick();
      let cfg: QuizConfig = override ?? {
        mode: selectedMode,
        region: selectedRegion,
        length: selectedLength,
        seed: generateRandomSeed(),
      };

      if (cfg.mode === 'weakest-drill' && (!cfg.customIds || cfg.customIds.length === 0)) {
        const weakInRegion = getWeakestCountries(activeProfile, cfg.region);
        const weakGlobal = weakInRegion.length > 0 ? weakInRegion : getWeakestCountries(activeProfile, 'World');
        if (weakGlobal.length > 0) {
          cfg = {
            ...cfg,
            region: weakInRegion.length > 0 ? cfg.region : 'World',
            customIds: weakGlobal.slice(0, 20).map((w) => w.country.id),
          };
        } else {
          // Brand-new profile warm-up: curated challenging microstates & smaller nations
          const microIds = COUNTRIES.filter(
            (c) =>
              c.isMicrostate &&
              (cfg.region === 'World' || c.region === cfg.region)
          )
            .slice(0, 15)
            .map((c) => c.id);
          if (microIds.length > 0) {
            cfg = { ...cfg, customIds: microIds };
          }
        }
      }

      setActiveConfig(cfg);
      setSummaryData(null);
      setView('play');
    },
    [selectedMode, selectedRegion, selectedLength, activeProfile]
  );

  const handleQuizComplete = useCallback(
    (payload: {
      config: QuizConfig;
      results: CountryResult[];
      elapsedMs: number;
      accuracy: number;
      assisted: boolean;
      suddenDeathStreak?: number;
    }) => {
      if (payload.config.isDaily) {
        saveDailyBest(getUtcDateKey(), payload.accuracy, payload.elapsedMs);
      }

      const { updatedProfile, xpGained, newlyUnlocked } = recordRoundOnProfile(
        activeProfile,
        payload
      );

      setProfiles((prev) =>
        prev.map((p) => (p.id === activeProfile.id ? updatedProfile : p))
      );
      syncProfileToSupabase(updatedProfile);

      setSummaryData({
        ...payload,
        xpGained,
        newlyUnlocked,
      });
      setView('summary');
    },
    [activeProfile]
  );

  const handlePracticeMissed = useCallback(
    (missedIds: string[]) => {
      if (!summaryData || missedIds.length === 0) return;
      soundEngine.playClick();
      setActiveConfig({
        mode: summaryData.config.mode,
        region: summaryData.config.region,
        length: 'full',
        seed: generateRandomSeed(),
        customIds: missedIds,
      });
      setSummaryData(null);
      setView('play');
    },
    [summaryData]
  );

  const handlePlayAgain = useCallback(() => {
    if (!summaryData) return;
    soundEngine.playClick();
    const keepDaily = Boolean(summaryData.config.isDaily);
    setActiveConfig({
      ...summaryData.config,
      customIds:
        summaryData.config.mode === 'weakest-drill'
          ? summaryData.config.customIds
          : undefined,
      raceRoomCode: undefined,
      seed: keepDaily ? summaryData.config.seed : generateRandomSeed(),
    });
    setSummaryData(null);
    setView('play');
  }, [summaryData]);

  const handleBackToHub = useCallback(() => {
    soundEngine.playClick();
    if (activeRoom) {
      leaveRaceRoom();
    }
    clearUrlParams();
    setView('hub');
  }, [activeRoom, leaveRaceRoom, clearUrlParams]);

  // ==================== 1v1 LIVE RACE HANDLERS ====================
  const beginCountdownAndLaunch = useCallback((startAtMs: number, cfg: RaceRoomConfig) => {
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
    }
    setActiveRoom(cfg);
    setOpponentProgress((prev) =>
      prev ? { ...prev, solved: 0, accuracy: 100, timeMs: null, finished: false } : null
    );

    const tick = () => {
      const remaining = Math.ceil((startAtMs - Date.now()) / 1000);
      if (remaining <= 0) {
        if (countdownTimerRef.current) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdownSeconds(null);
        soundEngine.playCountdownTick(true);
        setActiveConfig({
          mode: cfg.mode,
          region: cfg.region,
          length: cfg.length,
          seed: cfg.seed,
          raceRoomCode: cfg.roomCode,
        });
        setSummaryData(null);
        setView('play');
      } else {
        setCountdownSeconds((prev) => {
          if (prev !== remaining) {
            soundEngine.playCountdownTick(false);
          }
          return remaining;
        });
      }
    };

    tick();
    countdownTimerRef.current = window.setInterval(tick, 150);
  }, []);

  const handleCreateOrJoinRoom = useCallback(
    (params: {
      roomCode: string;
      nickname: string;
      isHost: boolean;
      config: RaceRoomConfig;
    }) => {
      leaveRaceRoom();
      setActiveRoom(params.config);
      setIsHost(params.isHost);

      const initialMe: RacePlayerProgress = {
        playerId: localPlayerId,
        nickname: params.nickname,
        ready: params.isHost,
        solved: 0,
        total: 0,
        accuracy: 100,
        timeMs: null,
        finished: false,
      };
      setLocalPlayer(initialMe);
      setConnectedPlayers([initialMe]);

      const controller = createRaceChannel(params.roomCode, localPlayerId, initialMe, {
        onConnectionStatus: (st) => setConnectionStatus(st),
        onConfigSync: (remoteCfg) => setActiveRoom(remoteCfg),
        onStartCountdown: (startAtMs, remoteCfg) =>
          beginCountdownAndLaunch(startAtMs, remoteCfg),
        onOpponentProgress: (progress) => {
          if (progress.playerId !== localPlayerId) {
            setOpponentProgress(progress);
          }
        },
        onPresenceChange: (players) => {
          setConnectedPlayers(players);
          const opp = players.find((p) => p.playerId !== localPlayerId) ?? null;
          setOpponentProgress((prev) => {
            if (!opp) return null;
            return prev && prev.playerId === opp.playerId
              ? {
                  ...opp,
                  solved: Math.max(prev.solved, opp.solved),
                  finished: prev.finished || opp.finished,
                  timeMs: prev.timeMs ?? opp.timeMs,
                }
              : opp;
          });
          if (params.isHost && players.length > 1) {
            controller?.broadcastConfig(params.config);
          }
        },
      });

      raceChannelRef.current = controller;
    },
    [leaveRaceRoom, localPlayerId, beginCountdownAndLaunch]
  );

  const handleUpdateRoomConfig = useCallback((nextCfg: RaceRoomConfig) => {
    setActiveRoom(nextCfg);
    raceChannelRef.current?.broadcastConfig(nextCfg);
  }, []);

  const handleToggleReady = useCallback(() => {
    setLocalPlayer((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ready: !prev.ready };
      raceChannelRef.current?.updatePresence(updated);
      return updated;
    });
  }, []);

  const handleStartRaceCountdown = useCallback(() => {
    if (!activeRoom || !raceChannelRef.current) return;
    const syncedConfig: RaceRoomConfig = {
      ...activeRoom,
      seed: `race-${activeRoom.roomCode}-${generateRandomSeed()}`,
    };
    const startAtMs = Date.now() + 3100;
    raceChannelRef.current.broadcastStart(startAtMs, syncedConfig);
    beginCountdownAndLaunch(startAtMs, syncedConfig);
  }, [activeRoom, beginCountdownAndLaunch]);

  const handleBroadcastProgress = useCallback(
    (progress: {
      solved: number;
      total: number;
      accuracy: number;
      timeMs: number | null;
      finished: boolean;
    }) => {
      if (!raceChannelRef.current || !localPlayer) return;
      const payload: RacePlayerProgress = {
        ...localPlayer,
        solved: progress.solved,
        total: progress.total,
        accuracy: progress.accuracy,
        timeMs: progress.timeMs,
        finished: progress.finished,
      };
      setLocalPlayer(payload);
      raceChannelRef.current.broadcastProgress(payload);
    },
    [localPlayer]
  );

  const leaderboardInitialMode: PlayableQuizMode =
    selectedMode === 'explore' || selectedMode === 'weakest-drill'
      ? 'map-countries'
      : selectedMode;

  return (
    <>
      {view === 'hub' && (
        <HubView
          activeProfile={activeProfile}
          theme={theme}
          selectedRegion={selectedRegion}
          selectedMode={selectedMode}
          selectedLength={selectedLength}
          muted={muted}
          onToggleTheme={handleToggleTheme}
          onSelectRegion={setSelectedRegion}
          onSelectMode={setSelectedMode}
          onSelectLength={setSelectedLength}
          onToggleMute={handleToggleMute}
          onStartQuiz={handleStartQuiz}
          onOpenProfile={() => {
            soundEngine.playClick();
            setView('profile');
          }}
          onOpenLeaderboard={() => {
            soundEngine.playClick();
            setView('leaderboard');
          }}
          onOpenRaceLobby={() => {
            soundEngine.playClick();
            setView('race-lobby');
          }}
        />
      )}

      {view === 'play' && (
        <ActivePlayView
          config={activeConfig}
          muted={muted}
          bestSuddenDeath={activeProfile.bestSuddenDeath}
          onToggleMute={handleToggleMute}
          onExit={handleBackToHub}
          onRegionChangeExplore={(nextRegion) => {
            setSelectedRegion(nextRegion);
            setActiveConfig((prev) => ({ ...prev, region: nextRegion }));
          }}
          onComplete={handleQuizComplete}
          opponentProgress={activeConfig.raceRoomCode ? opponentProgress : null}
          onBroadcastProgress={activeConfig.raceRoomCode ? handleBroadcastProgress : undefined}
        />
      )}

      {view === 'summary' && summaryData && (
        <SummaryView
          config={summaryData.config}
          results={summaryData.results}
          elapsedMs={summaryData.elapsedMs}
          accuracy={summaryData.accuracy}
          assisted={summaryData.assisted}
          suddenDeathStreak={summaryData.suddenDeathStreak}
          xpGained={summaryData.xpGained}
          newlyUnlocked={summaryData.newlyUnlocked}
          defaultNickname={activeProfile.nickname}
          opponentProgress={summaryData.config.raceRoomCode ? opponentProgress : null}
          onPracticeMissed={handlePracticeMissed}
          onPlayAgain={handlePlayAgain}
          onOpenLeaderboard={() => {
            soundEngine.playClick();
            setView('leaderboard');
          }}
          onOpenProfile={() => {
            soundEngine.playClick();
            setView('profile');
          }}
          onBackToHub={handleBackToHub}
        />
      )}

      {view === 'profile' && (
        <ProfileView
          profiles={profiles}
          activeProfile={activeProfile}
          onSwitchProfile={(id) => {
            soundEngine.playClick();
            setActiveProfileId(id);
          }}
          onCreateProfile={handleCreateProfile}
          onUpdateProfile={handleUpdateProfile}
          onDeleteProfile={handleDeleteProfile}
          onImportProfile={handleImportProfile}
          onPracticeWeakest={(countryIds) => {
            handleStartQuiz({
              mode: 'weakest-drill',
              region: 'World',
              length: 'full',
              seed: generateRandomSeed(),
              customIds: countryIds,
            });
          }}
          onBack={handleBackToHub}
        />
      )}

      {view === 'leaderboard' && (
        <LeaderboardView
          initialMode={
            summaryData &&
            summaryData.config.mode !== 'explore' &&
            summaryData.config.mode !== 'weakest-drill'
              ? (summaryData.config.mode as PlayableQuizMode)
              : leaderboardInitialMode
          }
          initialRegion={summaryData ? summaryData.config.region : selectedRegion}
          initialLength={summaryData ? summaryData.config.length : selectedLength}
          onBack={handleBackToHub}
        />
      )}

      {view === 'race-lobby' && (
        <RaceLobbyView
          initialRoomCode={launchParams.roomCode}
          defaultNickname={activeProfile.nickname}
          initialMode={leaderboardInitialMode}
          initialRegion={selectedRegion}
          initialLength={selectedLength}
          connectedPlayers={connectedPlayers}
          connectionStatus={connectionStatus}
          activeRoom={activeRoom}
          isHost={isHost}
          localPlayerId={localPlayerId}
          countdownSeconds={countdownSeconds}
          onCreateOrJoinRoom={handleCreateOrJoinRoom}
          onUpdateRoomConfig={handleUpdateRoomConfig}
          onToggleReady={handleToggleReady}
          onStartRaceCountdown={handleStartRaceCountdown}
          onLeaveRoom={leaveRaceRoom}
          onLaunchSeededSolo={(cfg) => {
            handleStartQuiz({
              mode: cfg.mode,
              region: cfg.region,
              length: cfg.length,
              seed: cfg.seed,
            });
          }}
          onBack={handleBackToHub}
        />
      )}

      <OfflineBanner />
    </>
  );
}
