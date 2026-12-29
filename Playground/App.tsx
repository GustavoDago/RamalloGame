// tslint:disable
/* eslint-disable */
import {
  Activity,
  FastForward,
  Home,
  Info,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {DrawerTab, ManagementDrawer} from './components/ManagementDrawer';
import {SimSpeed} from './components/TrafficAndWeather3D';
import {GRID_SCALE, getConfig} from './constants';
import {Game} from './Game';
import {createInitialInputSnapshot, type InputSnapshot} from './input';
import type {
  LogisticsSnapshot,
  LogisticsVehicleAgent,
  VehiclePhase,
} from './logisticsTypes';
import {
  BUILD_TOOLS,
  COUT_ZONE_DEFS,
  COUT_ZONE_ORDER,
  advanceMonth,
  applyLogisticsEfficiency,
  applyTileAction,
  attachModule,
  buildHoverInfo,
  computeMonthlyBudget,
  computeSimScore,
  countActiveCoutExceptions,
  createInitialSimState,
  executeLocalWork,
  formatMonthLabel,
  getActiveCoutExceptionTiles,
  getAnchorForTile,
  getTile,
  negotiateHcdConsensus,
  proposeParcelRezoning,
  resolveExpediente,
  setMunicipalPolicyStance,
  toggleDualModuleMode,
  unlockSynergy,
  voteOrdinance,
} from './simulation';
import {
  AnchorId,
  CameraTargetRequest,
  CollapseReason,
  CoutZone,
  DualMode,
  ExpedienteOption,
  FiscalRegime,
  HoverTileInfo,
  LayerMode,
  ModuleId,
  MunicipalPolicyStance,
  RamalloSimState,
  TileData,
  ToolId,
  VictoryArchetype,
} from './types';
import BackgroundMusic from './utils/BackgroundMusic';
import {GameState, MenuOverlay, gameAudio} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

const VICTORY_ARCHETYPE_META: Record<
  VictoryArchetype,
  {title: string; badge: string; desc: string; border: string; accent: string}
> = {
  polo_k: {
    title: 'ARQUETIPO 2040: POLO K',
    badge: 'Hiper-Nodo Industrial & Cómputo 500 kV',
    desc: 'Ramallo lideró la industrialización verde de escala continental con acero CBAM, puerto electrificado y cómputo 500 kV bajo auditoría SCADA sin ceder soberanía.',
    border: '#f59e0b',
    accent: '#fde68a',
  },
  polo_r: {
    title: 'ARQUETIPO 2040: POLO r',
    badge: 'Biorregión Ferro-Solar, Bioeconomía & Geoparque',
    desc: 'Consolidaste una biorregión resiliente e inmune a La Niña: bioenergía del sur, agro-robótica, ferrocarril limpio, COOSPRAL circular y geoturismo en armonía con A° Las Hermanas.',
    border: '#10b981',
    accent: '#6ee7b7',
  },
  hibrida_soberana: {
    title: 'ARQUETIPO 2040: HÍBRIDA SOBERANA',
    badge: 'Equilibrio Energético, Hídrico y Doble Llave',
    desc: 'Alcanzaste el balance maestro entre 500 kV y bioeconomía distribuida, con Doble Llave multiescalar activa, Fondo Soberano robusto y plena protección territorial.',
    border: '#38bdf8',
    accent: '#7dd3fc',
  },
};

const COLLAPSE_REASON_META: Record<
  CollapseReason,
  {title: string; badge: string; desc: string}
> = {
  intervencion_fiscal: {
    title: 'COLAPSO: INTERVENCIÓN FISCAL',
    badge: 'Crisis de Caja y Riesgo Institucional (100%)',
    desc: 'La deuda flotante, el déficit crónico o las excepciones territoriales dispararon el Riesgo de Intervención al 100%, provocando la intervención provincial del municipio.',
  },
  captura_corporativa: {
    title: 'COLAPSO: CAPTURA CORPORATIVA',
    badge: 'Pérdida de Soberanía Regulatoria',
    desc: 'El peso de los enclaves corporativos y el crowding-out 500 kV superaron la capacidad institucional sin auditoría SCADA (M4.3-E3) ni Doble Llave (M5.3-PAL).',
  },
  colapso_hidrico_ambiental: {
    title: 'COLAPSO HÍDRICO-AMBIENTAL',
    badge: 'Fractura de Cuenca / Paraná / A° Las Hermanas',
    desc: 'El estrés hídrico, la pérdida de capacidad de enfriamiento del Paraná o la degradación de áreas protegidas y A° Las Hermanas forzaron el cierre de emergencia.',
  },
  obsolescencia_2033: {
    title: 'COLAPSO: OBSOLESCENCIA 2033',
    badge: 'Estancamiento Post-Inflexión Tecnológica',
    desc: 'Ramallo llegó al punto de quiebre de 2033 sin reconvertir sus anclas productivas ni su capital técnico EEST, perdiendo competitividad y base fiscal.',
  },
};

const PHASE_ROMAN: Record<1 | 2 | 3, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
};

const VEHICLE_PHASE_META: Record<
  VehiclePhase,
  {label: string; barColor: string; badgeBg: string; badgeBorder: string; badgeText: string}
> = {
  en_route_to_pickup: {
    label: 'Yendo a cargar',
    barColor: '#94a3b8',
    badgeBg: '#1e293b',
    badgeBorder: '#64748b',
    badgeText: '#e2e8f0',
  },
  loading: {
    label: 'Cargando',
    barColor: '#22d3ee',
    badgeBg: '#064e3b',
    badgeBorder: '#34d399',
    badgeText: '#a7f3d0',
  },
  en_route_to_dropoff: {
    label: 'En viaje',
    barColor: '#38bdf8',
    badgeBg: '#0c4a6e',
    badgeBorder: '#38bdf8',
    badgeText: '#bae6fd',
  },
  unloading: {
    label: 'Descargando',
    barColor: '#f59e0b',
    badgeBg: '#451a03',
    badgeBorder: '#fbbf24',
    badgeText: '#fde68a',
  },
};

function getDaysInMonth(simMonth: number, year: number): number {
  const calMonth = (((simMonth - 1) % 12) + 12) % 12 + 1;
  return new Date(year, calMonth, 0).getDate();
}

const DAILY_MS_BY_SPEED: Record<1 | 2 | 3, number> = {
  1: 850,
  2: 420,
  3: 200,
};

function resolveAnchorIdForTile(
  state: RamalloSimState,
  tile: TileData,
): AnchorId | null {
  const direct = getAnchorForTile(tile);
  if (direct) return direct;

  const byAttachment = state.modularAttachments.find(
    (att) =>
      tile.gx >= att.placedGx &&
      tile.gx < att.placedGx + GRID_SCALE &&
      tile.gz >= att.placedGz &&
      tile.gz < att.placedGz + GRID_SCALE,
  );
  if (byAttachment) return byAttachment.anchorId;

  return null;
}

// Input-following touch detector (keeps keyboard active every frame on every device)
const isCoarsePointer = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ?? false);

function useTouchMode(): boolean {
  const [usingTouch, setUsingTouch] = useState(isCoarsePointer);
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      setUsingTouch(isTouch);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        e.isComposing ||
        el?.isContentEditable ||
        el?.closest?.('input, textarea, select')
      ) {
        return;
      }
      setUsingTouch(false);
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);
  return usingTouch;
}

export default function App() {
  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const usingTouch = useTouchMode();

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, 4);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [gameKey, setGameKey] = useState(0);

  // --- SIMULATION & UI STATE ---
  const [simState, setSimState] = useState<RamalloSimState>(() =>
    createInitialSimState(),
  );
  const simStateRef = useRef(simState);
  simStateRef.current = simState;

  const [treasuryFlash, setTreasuryFlash] = useState<{
    delta: number;
    nonce: number;
  } | null>(null);
  const treasuryFlashTimerRef = useRef<number | null>(null);

  const triggerTreasuryFlash = useCallback((delta: number) => {
    if (delta === 0) return;
    setTreasuryFlash({delta, nonce: Date.now()});
    if (treasuryFlashTimerRef.current) {
      window.clearTimeout(treasuryFlashTimerRef.current);
    }
    treasuryFlashTimerRef.current = window.setTimeout(() => {
      setTreasuryFlash(null);
    }, 2200);
  }, []);

  const [activeTool, setActiveTool] = useState<ToolId>('inspect');
  const [layerMode, setLayerMode] = useState<LayerMode>('territorial');
  const [showTraffic, setShowTraffic] = useState(true);
  const [showWeather, setShowWeather] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const lastRunningSpeedRef = useRef<1 | 2 | 3>(1);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const dayOfMonthRef = useRef(1);
  const setDayOfMonthSynced = useCallback((day: number) => {
    dayOfMonthRef.current = day;
    setDayOfMonth(day);
  }, []);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null,
  );
  const [followVehicleId, setFollowVehicleId] = useState<string | null>(null);
  const [logisticsSnapshot, setLogisticsSnapshot] =
    useState<LogisticsSnapshot | null>(null);
  const logisticsSnapshotRef = useRef<LogisticsSnapshot | null>(null);
  const lastEcoSyncRef = useRef<{
    factor: number;
    deliveries: number;
    timeMs: number;
  }>({factor: 1.0, deliveries: 0, timeMs: 0});
  const lastVehicleClickMsRef = useRef(0);

  const selectedVehicle = useMemo(
    () =>
      selectedVehicleId
        ? (logisticsSnapshot?.vehicles.find((v) => v.id === selectedVehicleId) ??
          null)
        : null,
    [selectedVehicleId, logisticsSnapshot],
  );

  // Safely clear followVehicleId / selectedVehicleId if vehicle despawns
  useEffect(() => {
    if (!selectedVehicleId) {
      if (followVehicleId !== null) setFollowVehicleId(null);
      return;
    }
    if (followVehicleId && followVehicleId !== selectedVehicleId) {
      setFollowVehicleId(null);
    }
    if (
      logisticsSnapshot &&
      !logisticsSnapshot.vehicles.some((v) => v.id === selectedVehicleId) &&
      performance.now() - lastVehicleClickMsRef.current > 500
    ) {
      setFollowVehicleId(null);
      setSelectedVehicleId(null);
    }
  }, [selectedVehicleId, followVehicleId, logisticsSnapshot]);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('sinergias');
  const [selectedLocalityId, setSelectedLocalityId] = useState('ramallo');
  const [selectedAnchorId, setSelectedAnchorId] =
    useState<AnchorId>('lm_ind_park');
  const [selectedTileCoords, setSelectedTileCoords] = useState<{
    gx: number;
    gz: number;
  } | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverTileInfo | null>(null);
  const [toastMsg, setToastMsg] = useState<{
    text: string;
    tone: 'good' | 'warn' | 'info';
  } | null>(null);

  // Overlays (never mutate gameState.status when pausing via Game Menu!)
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isExpedienteOpen, setIsExpedienteOpen] = useState(false);

  // Audio & Assist toggles (inside Game Menu only)
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);

  // Camera Jump & Zoom commands
  const [cameraRequest, setCameraRequest] =
    useState<CameraTargetRequest | null>(null);
  const zoomCommandRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const coutExceptionCursorRef = useRef(0);

  const showToast = useCallback(
    (text: string, tone: 'good' | 'warn' | 'info' = 'info') => {
      setToastMsg({text, tone});
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToastMsg(null);
      }, 3000);
    },
    [],
  );

  useEffect(() => {
    document.documentElement.lang = 'es';
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (treasuryFlashTimerRef.current) {
        window.clearTimeout(treasuryFlashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  // Win / Defeat SFX stingers
  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).canHandleBackKey = [
      'PLAYING',
      'PAUSED',
    ].includes(gameState.status);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: (window as CustomWindow).canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // --- RUN CONTROL ---
  const startRun = useCallback(
    (level: number, score: number) => {
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      setSimState(createInitialSimState());
      setActiveTool('inspect');
      setLayerMode('territorial');
      setSimSpeed(1);
      lastRunningSpeedRef.current = 1;
      setDayOfMonthSynced(1);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsExpedienteOpen(false);
      setIsDrawerOpen(false);
      setDrawerTab('sinergias');
      setSelectedLocalityId('ramallo');
      setSelectedAnchorId('lm_ind_park');
      setSelectedTileCoords(null);
      setSelectedVehicleId(null);
      setFollowVehicleId(null);
      setLogisticsSnapshot(null);
      logisticsSnapshotRef.current = null;
      lastEcoSyncRef.current = {factor: 1.0, deliveries: 0, timeMs: 0};
      setHoverInfo(null);
      setCameraRequest({gx: 48, gz: 36, zoom: 58, nonce: Date.now()});
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level,
        score,
      }));
      setGameKey((prev) => prev + 1);

      if (sdk) {
        sdk.startGame();
      }
      gameAudio.playConfirmSelect();
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // Sync numeric score & level (1..4) and 2040 Victory/Collapse states
  const syncScoreAndStatus = useCallback(
    (nextSim: RamalloSimState, won?: boolean, lost?: boolean) => {
      const score = computeSimScore(nextSim);
      const completedObjs = nextSim.objectives.filter((o) => o.completed).length;
      const lvl = Math.max(1, Math.min(4, completedObjs + 1));
      const isWon = Boolean(won || nextSim.victoryArchetype !== null);
      const isLost = Boolean(
        !isWon &&
          (lost ||
            nextSim.collapseReason !== null ||
            nextSim.interventionRisk >= 100),
      );
      setGameState((prev) => ({
        ...prev,
        score,
        level: isWon ? 4 : lvl,
        status: isWon ? 'VICTORY' : isLost ? 'GAME_OVER' : prev.status,
      }));
    },
    [],
  );

  // --- MONTHLY (+1M) AND QUARTERLY (+3M) TURN PROGRESSION ---
  const handleAdvanceMonth = useCallback(() => {
    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen
    ) {
      return;
    }
    const prev = simStateRef.current;
    if (prev.pendingExpediente && !prev.postponedExpediente) {
      setIsExpedienteOpen(true);
      return;
    }
    const snap = logisticsSnapshotRef.current;
    const syncedPrev = snap
      ? applyLogisticsEfficiency(
          prev,
          snap.globalEfficiencyFactor,
          snap.totalDeliveries,
        )
      : prev;
    if (snap) {
      lastEcoSyncRef.current = {
        factor: snap.globalEfficiencyFactor,
        deliveries: snap.totalDeliveries,
        timeMs: performance.now(),
      };
    }
    const res = advanceMonth(syncedPrev, assistOn);
    simStateRef.current = res.state;
    setSimState(res.state);
    setDayOfMonthSynced(1);

    triggerTreasuryFlash(res.state.lastTreasuryDelta);

    if (res.objectiveJustCompleted) {
      gameAudio.playLevelUpStinger();
      showToast('¡Hito de Mandato completado!', 'good');
    } else if (res.state.lastTreasuryDelta >= 0) {
      gameAudio.playCoinPickup();
    } else {
      gameAudio.playCrispClick();
    }

    if (res.state.pendingExpediente && !res.state.postponedExpediente) {
      setIsExpedienteOpen(true);
    }
    if (res.won || res.lost) {
      setSimSpeed(0);
    }
    syncScoreAndStatus(res.state, res.won, res.lost);
  }, [
    assistOn,
    isGameMenuOpen,
    isHowToPlayOpen,
    setDayOfMonthSynced,
    showToast,
    syncScoreAndStatus,
    triggerTreasuryFlash,
  ]);

  const handleAdvanceQuarter = useCallback(() => {
    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      isHowToPlayOpen
    ) {
      return;
    }
    const prev = simStateRef.current;
    if (prev.pendingExpediente && !prev.postponedExpediente) {
      setIsExpedienteOpen(true);
      return;
    }
    const snap = logisticsSnapshotRef.current;
    let current = snap
      ? applyLogisticsEfficiency(
          prev,
          snap.globalEfficiencyFactor,
          snap.totalDeliveries,
        )
      : prev;
    if (snap) {
      lastEcoSyncRef.current = {
        factor: snap.globalEfficiencyFactor,
        deliveries: snap.totalDeliveries,
        timeMs: performance.now(),
      };
    }
    let monthsAdvanced = 0;
    let anyWon = false;
    let anyLost = false;
    let anyObjectiveCompleted = false;

    for (let i = 0; i < 3; i++) {
      const step = advanceMonth(current, assistOn);
      current = step.state;
      monthsAdvanced += 1;
      if (step.objectiveJustCompleted) anyObjectiveCompleted = true;
      if (step.won) {
        anyWon = true;
        break;
      }
      if (step.lost) {
        anyLost = true;
        break;
      }
      if (current.pendingExpediente && !current.postponedExpediente) {
        break;
      }
    }

    simStateRef.current = current;
    setSimState(current);
    setDayOfMonthSynced(1);

    const totalDelta = current.treasury - prev.treasury;
    triggerTreasuryFlash(totalDelta);

    if (anyObjectiveCompleted) {
      gameAudio.playLevelUpStinger();
      showToast(
        `+${monthsAdvanced}M: ¡Hito de Mandato completado!`,
        'good',
      );
    } else if (
      current.pendingExpediente &&
      !current.postponedExpediente
    ) {
      gameAudio.playCrispClick();
      showToast(
        `Trimestre pausado tras ${monthsAdvanced}m por Expediente`,
        'info',
      );
    } else if (totalDelta >= 0) {
      gameAudio.playCoinPickup();
      showToast(
        `Trimestre (+${monthsAdvanced}m) liquidado: +${totalDelta} M CR`,
        'good',
      );
    } else {
      gameAudio.playCrispClick();
      showToast(
        `Trimestre (+${monthsAdvanced}m): ${totalDelta} M CR`,
        'warn',
      );
    }

    if (current.pendingExpediente && !current.postponedExpediente) {
      setIsExpedienteOpen(true);
    }
    if (anyWon || anyLost) {
      setSimSpeed(0);
    }
    syncScoreAndStatus(current, anyWon, anyLost);
  }, [
    assistOn,
    isGameMenuOpen,
    isHowToPlayOpen,
    setDayOfMonthSynced,
    showToast,
    syncScoreAndStatus,
    triggerTreasuryFlash,
  ]);

  // Continuous daily clock tied directly to simSpeed (0 = paused, 1/2/3 = daily cadence)
  useEffect(() => {
    if (
      gameState.status !== 'PLAYING' ||
      simSpeed === 0 ||
      isGameMenuOpen ||
      isHowToPlayOpen ||
      isExpedienteOpen ||
      simState.victoryArchetype ||
      simState.collapseReason
    ) {
      return;
    }
    const ms = DAILY_MS_BY_SPEED[simSpeed];
    const id = window.setInterval(() => {
      const sim = simStateRef.current;
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        sim.victoryArchetype ||
        sim.collapseReason ||
        (sim.pendingExpediente && !sim.postponedExpediente)
      ) {
        return;
      }
      const daysInMonth = getDaysInMonth(sim.month, sim.year);
      if (dayOfMonthRef.current < daysInMonth) {
        setDayOfMonthSynced(dayOfMonthRef.current + 1);
      } else {
        setDayOfMonthSynced(1);
        handleAdvanceMonth();
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [
    simSpeed,
    gameState.status,
    isGameMenuOpen,
    isHowToPlayOpen,
    isExpedienteOpen,
    simState.victoryArchetype,
    simState.collapseReason,
    handleAdvanceMonth,
    setDayOfMonthSynced,
  ]);

  // Keyboard shortcuts: Escape toggles Game Menu / closes modals; Space advances 1 month
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest?.('input, textarea, select')) return;

      if (e.key === 'Escape') {
        if (isHowToPlayOpen) {
          setIsHowToPlayOpen(false);
          return;
        }
        if (isExpedienteOpen) {
          setIsExpedienteOpen(false);
          setSimState((p) => ({...p, postponedExpediente: true}));
          return;
        }
        if (activeTool !== 'inspect') {
          setActiveTool('inspect');
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen((v) => !v);
        } else if (gameStateRef.current.status === 'START') {
          exitChat({}).catch(() => {});
        }
      } else if (
        (e.key === ' ' || e.code === 'Space') &&
        gameStateRef.current.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isHowToPlayOpen &&
        !isExpedienteOpen
      ) {
        e.preventDefault();
        handleAdvanceMonth();
      } else if (
        (e.key === 'p' || e.key === 'P') &&
        gameStateRef.current.status === 'PLAYING' &&
        !isGameMenuOpen &&
        !isHowToPlayOpen &&
        !isExpedienteOpen
      ) {
        e.preventDefault();
        gameAudio.playCrispClick();
        setSimSpeed((prev) => {
          if (prev !== 0) {
            lastRunningSpeedRef.current = prev;
            return 0;
          }
          return lastRunningSpeedRef.current;
        });
      } else if (e.key === '+' || e.key === '=') {
        zoomCommandRef.current = -1;
      } else if (e.key === '-' || e.key === '_') {
        zoomCommandRef.current = 1;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTool,
    exitChat,
    handleAdvanceMonth,
    isExpedienteOpen,
    isGameMenuOpen,
    isHowToPlayOpen,
  ]);

  // --- MAP INTERACTIONS ---
  const handleTileHover = useCallback(
    (gx: number | null, gz: number | null) => {
      if (gx === null || gz === null) {
        setHoverInfo(null);
        return;
      }
      setHoverInfo(buildHoverInfo(simState, gx, gz, activeTool));
    },
    [simState, activeTool],
  );

  const handleVehicleClick = useCallback((vehicle: LogisticsVehicleAgent) => {
    gameAudio.playCrispClick();
    lastVehicleClickMsRef.current = performance.now();
    setSelectedVehicleId(vehicle.id);
    setFollowVehicleId((prev) => (prev && prev !== vehicle.id ? null : prev));
  }, []);

  const handleCancelFollowVehicle = useCallback(() => {
    setFollowVehicleId((prev) => (prev === null ? null : null));
  }, []);

  const handleLogisticsSnapshot = useCallback((snap: LogisticsSnapshot) => {
    logisticsSnapshotRef.current = snap;
    setLogisticsSnapshot(snap);

    const now = performance.now();
    const last = lastEcoSyncRef.current;
    const deltaFactor = Math.abs(snap.globalEfficiencyFactor - last.factor);
    const deltaDeliveries = Math.abs(snap.totalDeliveries - last.deliveries);
    if (
      now - last.timeMs >= 2500 &&
      (deltaFactor >= 0.005 || deltaDeliveries >= 5)
    ) {
      lastEcoSyncRef.current = {
        factor: snap.globalEfficiencyFactor,
        deliveries: snap.totalDeliveries,
        timeMs: now,
      };
      setSimState((prev) => {
        const next = applyLogisticsEfficiency(
          prev,
          snap.globalEfficiencyFactor,
          snap.totalDeliveries,
        );
        simStateRef.current = next;
        return next;
      });
    }
  }, []);

  const handleTileClick = useCallback(
    (gx: number, gz: number) => {
      setSelectedVehicleId(null);
      setFollowVehicleId(null);
      const tile = getTile(simState.tiles, gx, gz);
      if (!tile) return;

      if (activeTool === 'inspect') {
        gameAudio.playCrispClick();
        if (tile.coutZone) {
          setSelectedTileCoords({gx, gz});
        } else {
          setSelectedTileCoords(null);
        }
        if (tile.localityId) {
          setSelectedLocalityId(tile.localityId);
        }

        // SimCity 5 direct-to-slots anchor inspection!
        const anchorId = resolveAnchorIdForTile(simState, tile);
        if (anchorId) {
          setSelectedAnchorId(anchorId);
          setDrawerTab('sinergias');
          setIsDrawerOpen(true);
          return;
        }

        if (tile.localityId || tile.coutZone) {
          setDrawerTab('territorio');
          setIsDrawerOpen(true);
        } else if (tile.terrain === 'parana' || tile.terrain === 'island') {
          setDrawerTab('clima');
          setIsDrawerOpen(true);
        }
        return;
      }

      const res = applyTileAction(simState, gx, gz, activeTool);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        showToast(res.message, 'warn');
        return;
      }
      const delta = res.state.treasury - simState.treasury;
      simStateRef.current = res.state;
      gameAudio.playConfirmSelect();
      setSimState(res.state);
      triggerTreasuryFlash(delta);
      syncScoreAndStatus(res.state);
      showToast(res.message, 'good');
    },
    [activeTool, simState, showToast, syncScoreAndStatus, triggerTreasuryFlash],
  );

  const handleRightClickCancel = useCallback(() => {
    if (activeTool !== 'inspect') {
      setActiveTool('inspect');
      gameAudio.playCrispClick();
    }
  }, [activeTool]);

  const handleJumpToCoords = useCallback(
    (gx: number, gz: number, zoom = 26) => {
      setCameraRequest({gx, gz, zoom, nonce: Date.now()});
    },
    [],
  );

  const handleExecuteWork = useCallback(
    (localityId: string, workId: string) => {
      const res = executeLocalWork(simState, localityId, workId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        showToast(res.message, 'warn');
        return;
      }
      const delta = res.state.treasury - simState.treasury;
      simStateRef.current = res.state;
      gameAudio.playLevelUpStinger();
      setSimState(res.state);
      triggerTreasuryFlash(delta);
      const completedWork = res.state.localities
        .find((l) => l.id === localityId)
        ?.works.find((w) => w.id === workId);
      if (completedWork) {
        handleJumpToCoords(completedWork.gx, completedWork.gz, 22);
      }
      syncScoreAndStatus(res.state);
      showToast(res.message, 'good');
    },
    [
      simState,
      handleJumpToCoords,
      showToast,
      syncScoreAndStatus,
      triggerTreasuryFlash,
    ],
  );

  const handleUnlockSynergy = useCallback(
    (synergyId: string) => {
      const res = unlockSynergy(simState, synergyId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        showToast(res.message, 'warn');
        return;
      }
      const delta = res.state.treasury - simState.treasury;
      simStateRef.current = res.state;
      gameAudio.playPowerupChime();
      setSimState(res.state);
      triggerTreasuryFlash(delta);
      const syn = res.state.synergies.find((s) => s.id === synergyId);
      if (syn) {
        handleJumpToCoords(syn.gx, syn.gz, 24);
      }
      syncScoreAndStatus(res.state);
      showToast(`Sinergia 1.er orden activada: ${res.message}`, 'good');
    },
    [
      simState,
      handleJumpToCoords,
      showToast,
      syncScoreAndStatus,
      triggerTreasuryFlash,
    ],
  );

  const handleAttachModule = useCallback(
    (
      moduleId: ModuleId,
      dualMode?: DualMode,
      targetCoords?: [number, number],
    ) => {
      const prev = simStateRef.current;
      const res = attachModule(prev, moduleId, dualMode, targetCoords);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        showToast(res.message, 'warn');
        return;
      }
      const delta = res.state.treasury - prev.treasury;
      simStateRef.current = res.state;
      gameAudio.playPowerupChime();
      setSimState(res.state);
      triggerTreasuryFlash(delta);
      const placed = res.state.modularAttachments.find(
        (a) => a.moduleId === moduleId,
      );
      if (placed) {
        handleJumpToCoords(placed.placedGx, placed.placedGz, 22);
      }
      syncScoreAndStatus(res.state);
      showToast(res.message, 'good');
    },
    [handleJumpToCoords, showToast, syncScoreAndStatus, triggerTreasuryFlash],
  );

  const handleToggleDualMode = useCallback(
    (moduleId: ModuleId, mode: DualMode) => {
      if (moduleId !== 'M6.1-TRN' && moduleId !== 'M6.2-ZEE') return;
      const prev = simStateRef.current;
      const res = toggleDualModuleMode(prev, moduleId, mode);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        showToast(res.message, 'warn');
        return;
      }
      simStateRef.current = res.state;
      setSimState(res.state);
      gameAudio.playConfirmSelect();
      showToast(res.message, 'info');
    },
    [showToast],
  );

  const handleVoteOrdinance = useCallback(
    (ordId: string) => {
      const res = voteOrdinance(simState, ordId);
      const delta = res.state.treasury - simState.treasury;
      simStateRef.current = res.state;
      setSimState(res.state);
      if (delta !== 0) triggerTreasuryFlash(delta);
      if (res.approved) {
        gameAudio.playConfirmSelect();
        showToast(`HCD: ${res.message}`, 'good');
        syncScoreAndStatus(res.state);
      } else {
        gameAudio.playErrorBuzz();
        showToast(`HCD: ${res.message}`, 'warn');
        syncScoreAndStatus(res.state);
      }
    },
    [simState, showToast, syncScoreAndStatus, triggerTreasuryFlash],
  );

  const handleProposeRezoning = useCallback(
    (gx: number, gz: number, targetZone: CoutZone) => {
      const prev = simStateRef.current;
      const res = proposeParcelRezoning(prev, gx, gz, targetZone);
      const delta = res.state.treasury - prev.treasury;
      simStateRef.current = res.state;
      setSimState(res.state);
      if (delta !== 0) triggerTreasuryFlash(delta);
      if (res.approved) {
        gameAudio.playConfirmSelect();
        showToast(`HCD: ${res.message}`, 'good');
      } else {
        gameAudio.playErrorBuzz();
        showToast(`HCD: ${res.message}`, 'warn');
      }
      syncScoreAndStatus(res.state);
    },
    [showToast, syncScoreAndStatus, triggerTreasuryFlash],
  );

  const handleNegotiateConsensus = useCallback(
    (blockId: 'comercial' | 'vecinal' | 'laboral') => {
      const prev = simStateRef.current;
      const res = negotiateHcdConsensus(prev, blockId);
      if (!res.ok) {
        gameAudio.playErrorBuzz();
        showToast(res.message, 'warn');
        return;
      }
      const delta = res.state.treasury - prev.treasury;
      simStateRef.current = res.state;
      setSimState(res.state);
      if (delta !== 0) triggerTreasuryFlash(delta);
      gameAudio.playConfirmSelect();
      showToast(`HCD: ${res.message}`, 'good');
    },
    [showToast, triggerTreasuryFlash],
  );

  const handleJumpNextCoutException = useCallback(() => {
    const list = getActiveCoutExceptionTiles(simStateRef.current.tiles);
    if (list.length === 0) return;
    const idx = coutExceptionCursorRef.current % list.length;
    coutExceptionCursorRef.current = (idx + 1) % list.length;
    const tile = list[idx];
    setActiveTool('inspect');
    setLayerMode('cout');
    setSelectedTileCoords({gx: tile.gx, gz: tile.gz});
    if (tile.localityId) setSelectedLocalityId(tile.localityId);
    setDrawerTab('territorio');
    setIsDrawerOpen(true);
    handleJumpToCoords(tile.gx, tile.gz, 22);
    gameAudio.playCrispClick();
    showToast(
      `Excepción COUT ${idx + 1}/${list.length} en (${tile.gx},${tile.gz})`,
      'warn',
    );
  }, [handleJumpToCoords, showToast]);

  const handleResolveExpediente = useCallback(
    (opt: ExpedienteOption) => {
      const prev = simStateRef.current;
      const next = resolveExpediente(prev, opt);
      simStateRef.current = next;
      setSimState(next);
      setIsExpedienteOpen(false);
      if (opt.costDelta) {
        triggerTreasuryFlash(opt.costDelta);
      }
      gameAudio.playConfirmSelect();
      syncScoreAndStatus(next);
      showToast(
        simSpeed > 0
          ? 'Expediente firmado · Reloj reanudado'
          : 'Expediente firmado y archivado',
        'info',
      );
    },
    [simSpeed, showToast, syncScoreAndStatus, triggerTreasuryFlash],
  );

  const handleChangeFiscalRegime = useCallback((regime: FiscalRegime) => {
    gameAudio.playCrispClick();
    setSimState((prev) => {
      const next = {...prev, fiscalRegime: regime};
      next.budget = computeMonthlyBudget(next);
      return next;
    });
  }, []);

  const handleChangePolicyStance = useCallback(
    (stance: MunicipalPolicyStance) => {
      gameAudio.playConfirmSelect();
      setSimState((prev) => {
        const next = setMunicipalPolicyStance(prev, stance);
        simStateRef.current = next;
        return next;
      });
      const label =
        stance === 'austeridad'
          ? 'Austeridad'
          : stance === 'equilibrio'
            ? 'Equilibrio'
            : 'Expansión Social';
      showToast(`Política municipal ajustada: ${label}`, 'info');
    },
    [showToast],
  );

  const handleChangeRate = useCallback(
    (
      field: 'rateCommerce' | 'rateTsu' | 'rateRuralRoad' | 'rateTruckWeight',
      val: number,
    ) => {
      setSimState((prev) => {
        const next = {...prev, [field]: val};
        next.budget = computeMonthlyBudget(next);
        return next;
      });
    },
    [],
  );

  const handleChangeBudgetField = useCallback(
    (
      field:
        | 'urbanMaintBudget'
        | 'ruralMaintBudget'
        | 'hospitalSuppliesBudget'
        | 'staffAdmin'
        | 'staffHospital'
        | 'staffTemp',
      val: number,
    ) => {
      setSimState((prev) => {
        const next = {...prev, [field]: val};
        next.budget = computeMonthlyBudget(next);
        return next;
      });
    },
    [],
  );

  const isScenePaused =
    isGameMenuOpen ||
    isHowToPlayOpen ||
    isExpedienteOpen ||
    gameState.status !== 'PLAYING';

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;

  const completedObjectives = useMemo(
    () => simState.objectives.filter((o) => o.completed).length,
    [simState.objectives],
  );
  const unlockedSynergiesCount = useMemo(
    () => simState.synergies.filter((s) => s.unlocked).length,
    [simState.synergies],
  );
  const activeModulesCount = useMemo(
    () =>
      simState.modularAttachments.filter((a) => a.status === 'active').length,
    [simState.modularAttachments],
  );
  const activeCoutExceptionsCount = useMemo(
    () => countActiveCoutExceptions(simState.tiles),
    [simState.tiles],
  );
  const esNum = useMemo(() => new Intl.NumberFormat('es'), []);

  const rkLabel =
    simState.rkSpectrum <= -20
      ? 'Polo r'
      : simState.rkSpectrum >= 20
        ? 'Polo K'
        : 'Híbrida';
  const rkColors =
    simState.rkSpectrum <= -20
      ? {bg: '#064e3b', bd: '#10b981', fg: '#a7f3d0'}
      : simState.rkSpectrum >= 20
        ? {bg: '#451a03', bd: '#f59e0b', fg: '#fde68a'}
        : {bg: '#0c4a6e', bd: '#38bdf8', fg: '#bae6fd'};

  const hasCriticalAlert =
    simState.thermalClosed ||
    simState.corporateCaptureRisk >= 60 ||
    simState.watershedStressIndex >= 65 ||
    simState.interventionRisk >= 65;

  const victoryMeta = simState.victoryArchetype
    ? VICTORY_ARCHETYPE_META[simState.victoryArchetype]
    : null;
  const collapseMeta = simState.collapseReason
    ? COLLAPSE_REASON_META[simState.collapseReason]
    : COLLAPSE_REASON_META.intervencion_fiscal;
  const daysInCurrentMonth = getDaysInMonth(simState.month, simState.year);
  const monthProgressPct = Math.min(
    100,
    Math.max(0, (dayOfMonth / daysInCurrentMonth) * 100),
  );
  const dayLabel = String(dayOfMonth).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col text-white font-sans select-none"
      style={{backgroundColor: '#020617'}}>
      <BackgroundMusic
        url={getConfig('backgroundMusicUrl')}
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume')}
      />

      {/* ==================== TOP STRATEGY 2040 HUD HEADER ==================== */}
      {gameState.status === 'PLAYING' && (
        <header
          className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1 border-b shrink-0 z-30"
          style={{
            backgroundColor: '#020617',
            borderBottomColor: '#334155',
            overflowWrap: 'break-word',
          }}>
          {/* Left Strategy 2040 Readouts */}
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            {/* Date + Phase Badge with Daily Progress Bar */}
            <span
              className="relative overflow-hidden px-1.5 pt-0.5 pb-1 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap text-sky-300 flex items-center gap-1"
              style={{backgroundColor: '#0f172a', borderColor: '#475569'}}
              title={`Día ${dayOfMonth} de ${daysInCurrentMonth} · ${simSpeed === 0 ? 'Pausado (P)' : `Avance ${simSpeed}×`}`}>
              <span className="font-mono">
                {dayLabel} {formatMonthLabel(simState.month, simState.year)}
              </span>
              <span
                className="px-1 rounded text-[9px] font-extrabold"
                style={{
                  backgroundColor:
                    simState.strategyPhase === 3
                      ? '#581c87'
                      : simState.strategyPhase === 2
                        ? '#78350f'
                        : '#075985',
                  color: '#f8fafc',
                }}>
                Fase {PHASE_ROMAN[simState.strategyPhase]}
              </span>
              <span className="max-[420px]:hidden text-slate-300">
                · {simState.paranaLevel.toFixed(1).replace('.', ',')}m
              </span>
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[2px]"
                style={{backgroundColor: '#1e293b'}}>
                <span
                  className="block h-full transition-all duration-150"
                  style={{
                    width: `${monthProgressPct}%`,
                    backgroundColor: simSpeed === 0 ? '#f43f5e' : '#38bdf8',
                  }}
                />
              </span>
            </span>

            {/* Treasury + Monthly Net + Cash Flash */}
            <span
              className="px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors duration-300"
              style={{
                backgroundColor: treasuryFlash
                  ? treasuryFlash.delta > 0
                    ? '#052e22'
                    : '#4c0519'
                  : '#0f172a',
                borderColor: treasuryFlash
                  ? treasuryFlash.delta > 0
                    ? '#34d399'
                    : '#fb7185'
                  : '#475569',
                color: '#fde68a',
              }}>
              {esNum.format(simState.treasury)} M{' '}
              <span
                className={
                  simState.budget.netBalance >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }>
                ({simState.budget.netBalance >= 0 ? '+' : ''}
                {esNum.format(simState.budget.netBalance)}/m)
              </span>
              {treasuryFlash && (
                <span
                  key={treasuryFlash.nonce}
                  className="ml-1 px-1 py-0.2 rounded text-[9px] sm:text-[10px] font-extrabold"
                  style={{
                    backgroundColor:
                      treasuryFlash.delta > 0 ? '#34d399' : '#fb7185',
                    color: '#020617',
                  }}>
                  {treasuryFlash.delta > 0 ? '+' : ''}
                  {esNum.format(treasuryFlash.delta)}M
                </span>
              )}
            </span>

            {simState.floatingDebt > 0 && (
              <span
                className="px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap text-rose-200"
                style={{backgroundColor: '#4c0519', borderColor: '#f43f5e'}}>
                Deuda {esNum.format(simState.floatingDebt)}
              </span>
            )}

            {/* 500 kV / Crowding-Out Pill */}
            <button
              type="button"
              title={`Anillo 500 kV · Margen ${Math.round(simState.ring500HeadroomMW)} MW · Crowding-out ${Math.round(simState.energyCrowdingOutPct)}% ($${Math.round(simState.marginalMWhPrice)}/MWh)`}
              onClick={() => {
                setSelectedAnchorId('lm_ind_park');
                setDrawerTab('sinergias');
                setIsDrawerOpen(true);
                gameAudio.playCrispClick();
              }}
              className="px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor:
                  simState.energyCrowdingOutPct >= 45
                    ? '#4c0519'
                    : simState.energyCrowdingOutPct >= 20
                      ? '#451a03'
                      : '#0f172a',
                borderColor:
                  simState.energyCrowdingOutPct >= 45
                    ? '#f43f5e'
                    : simState.energyCrowdingOutPct >= 20
                      ? '#f59e0b'
                      : '#38bdf8',
                color:
                  simState.energyCrowdingOutPct >= 45
                    ? '#fecdd3'
                    : simState.energyCrowdingOutPct >= 20
                      ? '#fde68a'
                      : '#7dd3fc',
              }}>
              500kV {Math.round(simState.energyCrowdingOutPct)}%
            </button>

            {/* rkSpectrum Pill (Polo r / Híbrida / Polo K) */}
            <button
              type="button"
              title="Trayectoria estratégica r/K hacia los Arquetipos 2040"
              onClick={() => {
                setDrawerTab('clima');
                setIsDrawerOpen(true);
                gameAudio.playCrispClick();
              }}
              className="px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: rkColors.bg,
                borderColor: rkColors.bd,
                color: rkColors.fg,
              }}>
              {rkLabel} ({simState.rkSpectrum >= 0 ? '+' : ''}
              {Math.round(simState.rkSpectrum)})
            </button>

            {/* Talent / Audit Pill (EEST + Nv 0..3) */}
            <button
              type="button"
              title="Talento Técnico EEST N° 1/2/3 + Certificación Auditoría SCADA"
              onClick={() => {
                setSelectedAnchorId('eest_campus');
                setDrawerTab('sinergias');
                setIsDrawerOpen(true);
                gameAudio.playCrispClick();
              }}
              className="max-[390px]:hidden px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor:
                  simState.talentAudit.auditorCertLevel >= 2
                    ? '#2e1065'
                    : '#0f172a',
                borderColor:
                  simState.talentAudit.auditorCertLevel >= 2
                    ? '#c084fc'
                    : '#64748b',
                color:
                  simState.talentAudit.auditorCertLevel >= 2
                    ? '#e9d5ff'
                    : '#cbd5e1',
              }}>
              EEST {Math.round(simState.talentAudit.eestTalentIndex)} · Nv{' '}
              {simState.talentAudit.auditorCertLevel}
            </button>

            {/* Risk / Alerts Button */}
            <button
              type="button"
              title="Ver Arquetipos 2040, Medidores de Colapso y Alertas"
              onClick={() => {
                setDrawerTab('clima');
                setIsDrawerOpen(true);
                gameAudio.playCrispClick();
              }}
              className="px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: hasCriticalAlert
                  ? '#4c0519'
                  : simState.interventionRisk >= 35
                    ? '#451a03'
                    : '#052e22',
                borderColor: hasCriticalAlert
                  ? '#f43f5e'
                  : simState.interventionRisk >= 35
                    ? '#f59e0b'
                    : '#10b981',
                color: hasCriticalAlert
                  ? '#fecdd3'
                  : simState.interventionRisk >= 35
                    ? '#fde68a'
                    : '#a7f3d0',
              }}>
              {hasCriticalAlert ? '⚠ ' : ''}Riesgo{' '}
              {Math.round(simState.interventionRisk)}%
            </button>
          </div>

          {/* Right Turn Pacing (+1M, +3M, Speed), Drawer & Menu */}
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            {simState.pendingExpediente && (
              <button
                type="button"
                onClick={() => setIsExpedienteOpen(true)}
                className="px-2 py-0.5 rounded text-[10px] sm:text-xs font-extrabold whitespace-nowrap animate-pulse border"
                style={{
                  backgroundColor: '#fbbf24',
                  borderColor: '#fde68a',
                  color: '#020617',
                }}>
                ¡Expediente!
              </button>
            )}

            <button
              type="button"
              onClick={handleAdvanceMonth}
              title="Avanzar 1 Mes (Espacio)"
              className="px-2 py-0.5 rounded text-[10px] sm:text-xs font-extrabold whitespace-nowrap flex items-center gap-1 border"
              style={{
                backgroundColor: '#10b981',
                borderColor: '#6ee7b7',
                color: '#020617',
              }}>
              <Play size={11} /> +1M
            </button>

            <button
              type="button"
              onClick={handleAdvanceQuarter}
              title="Avanzar 1 Trimestre (+3 Meses) — Pausa automática si llega un Expediente"
              className="px-2 py-0.5 rounded text-[10px] sm:text-xs font-extrabold whitespace-nowrap flex items-center gap-1 border"
              style={{
                backgroundColor: '#f59e0b',
                borderColor: '#fde68a',
                color: '#020617',
              }}>
              <FastForward size={11} /> +3M
            </button>

            <div
              className="flex items-center rounded border overflow-hidden"
              style={{borderColor: '#475569', backgroundColor: '#0f172a'}}
              title="Velocidad de simulación y vehículos (Pausa / 1× / 2× / 3×)">
              {([0, 1, 2, 3] as SimSpeed[]).map((spd) => {
                const isActive = simSpeed === spd;
                const label = spd === 0 ? '⏸' : `${spd}×`;
                const titleText =
                  spd === 0
                    ? 'Pausar reloj y vehículos (P) — podés seguir navegando y seleccionando vehículos'
                    : spd === 1
                      ? 'Velocidad normal (1×)'
                      : spd === 2
                        ? 'Marcha rápida (2×)'
                        : 'Marcha muy rápida (3×)';
                return (
                  <button
                    key={spd}
                    type="button"
                    title={titleText}
                    onClick={() => {
                      gameAudio.playCrispClick();
                      if (spd !== 0) {
                        lastRunningSpeedRef.current = spd;
                      }
                      setSimSpeed(spd);
                    }}
                    className="px-1.5 py-0.5 text-[10px] sm:text-xs font-extrabold whitespace-nowrap transition-colors"
                    style={{
                      backgroundColor: isActive
                        ? spd === 0
                          ? '#f43f5e'
                          : '#38bdf8'
                        : 'transparent',
                      color: isActive ? '#020617' : '#cbd5e1',
                    }}>
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsDrawerOpen((v) => !v)}
              className="px-2 py-0.5 rounded text-[10px] sm:text-xs font-bold whitespace-nowrap border flex items-center gap-1"
              style={{
                backgroundColor: isDrawerOpen ? '#22d3ee' : '#1e293b',
                borderColor: isDrawerOpen ? '#a5f3fc' : '#475569',
                color: isDrawerOpen ? '#020617' : '#a5f3fc',
              }}>
              <Activity size={11} /> Gabinete
            </button>

            {/* Top-Right Reserved Exclusively for Game Menu Button */}
            <button
              type="button"
              onClick={() => setIsGameMenuOpen(true)}
              aria-label="Menú del Juego"
              className="shrink-0 ml-1 px-2.5 py-0.5 rounded border text-[10px] sm:text-xs font-bold flex items-center gap-1"
              style={{
                backgroundColor: '#1e293b',
                borderColor: '#64748b',
                color: '#ffffff',
              }}>
              <Settings size={12} /> Menú
            </button>
          </div>
        </header>
      )}

      {/* ==================== 3D DIORAMA CANVAS AREA ==================== */}
      <div className="flex-1 w-full min-h-0 relative overflow-hidden">
        <Game
          key={gameKey}
          gameState={gameState}
          setGameState={setGameState}
          exitChat={exitChat}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          simState={simState}
          activeTool={activeTool}
          layerMode={layerMode}
          showTraffic={showTraffic}
          showWeather={showWeather}
          showLabels={showLabels}
          isPaused={isScenePaused}
          simSpeed={simSpeed}
          selectedLocalityId={selectedLocalityId}
          selectedVehicleId={selectedVehicleId}
          followVehicleId={followVehicleId}
          cameraRequest={cameraRequest}
          zoomCommandRef={zoomCommandRef}
          onTileHover={handleTileHover}
          onTileClick={handleTileClick}
          onVehicleClick={handleVehicleClick}
          onLogisticsSnapshot={handleLogisticsSnapshot}
          onCancelFollowVehicle={handleCancelFollowVehicle}
          onOpenExpediente={() => setIsExpedienteOpen(true)}
          onRightClickCancel={handleRightClickCancel}
          onToggleMenu={() => setIsGameMenuOpen((v) => !v)}
        />

        {/* Floating Map Controls (Top-Left inside Canvas Wrapper) */}
        {gameState.status === 'PLAYING' && !isScenePaused && (
          <div className="pointer-events-none absolute top-2 left-2 right-2 z-10 flex flex-col items-start gap-1.5">
            <div
              className="pointer-events-auto flex flex-wrap items-center gap-1 border rounded-lg px-2 py-1.5 max-w-[min(92vw,600px)]"
              style={{
                backgroundColor: 'rgba(2, 6, 23, 0.94)',
                borderColor: '#475569',
                boxShadow: '0 8px 22px rgba(0, 0, 0, 0.55)',
              }}>
              <select
                aria-label="Ir a localidad o vecino"
                value={selectedLocalityId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedLocalityId(id);
                  const loc = simState.localities.find((l) => l.id === id);
                  if (loc) {
                    handleJumpToCoords(loc.gx, loc.gz, 26);
                  } else {
                    const nb = simState.neighbors.find((n) => n.id === id);
                    if (nb) handleJumpToCoords(nb.gx, nb.gz, 34);
                  }
                }}
                className="border rounded px-1.5 py-0.5 text-[10px] sm:text-xs font-bold"
                style={{
                  backgroundColor: '#0f172a',
                  borderColor: '#64748b',
                  color: '#fde68a',
                }}>
                <optgroup
                  label="Localidades y Parajes"
                  style={{backgroundColor: '#0f172a', color: '#94a3b8'}}>
                  {simState.localities.map((l) => (
                    <option
                      key={l.id}
                      value={l.id}
                      style={{backgroundColor: '#0f172a', color: '#f8fafc'}}>
                      {l.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup
                  label="Vecinos / Corredores"
                  style={{backgroundColor: '#0f172a', color: '#94a3b8'}}>
                  {simState.neighbors.map((n) => (
                    <option
                      key={n.id}
                      value={n.id}
                      style={{backgroundColor: '#0f172a', color: '#f8fafc'}}>
                      {n.name}
                    </option>
                  ))}
                </optgroup>
              </select>

              {/* 4 Map Layers (Mapa, Sinergias, Corredores, COUT) */}
              {(
                [
                  ['territorial', 'Mapa'],
                  ['synergies', 'Sinergias'],
                  ['corridors', 'Corredores'],
                  ['cout', 'COUT'],
                ] as const
              ).map(([m, lbl]) => {
                const isActive = layerMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setLayerMode(m);
                      gameAudio.playCrispClick();
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-extrabold border"
                    style={{
                      backgroundColor: isActive
                        ? m === 'cout'
                          ? '#fbbf24'
                          : '#0ea5e9'
                        : '#1e293b',
                      borderColor: isActive
                        ? m === 'cout'
                          ? '#fde68a'
                          : '#7dd3fc'
                        : '#475569',
                      color: isActive ? '#020617' : '#f1f5f9',
                    }}>
                    {lbl}
                  </button>
                );
              })}

              {/* Zoom +/- / Center */}
              <div
                className="flex items-center gap-0.5 pl-1 border-l"
                style={{borderLeftColor: '#475569'}}>
                <button
                  type="button"
                  onClick={() => {
                    zoomCommandRef.current = -1;
                  }}
                  aria-label="Acercar"
                  className="w-6 h-6 rounded border text-xs font-bold"
                  style={{
                    backgroundColor: '#1e293b',
                    borderColor: '#475569',
                    color: '#f8fafc',
                  }}>
                  +
                </button>
                <button
                  type="button"
                  onClick={() => {
                    zoomCommandRef.current = 1;
                  }}
                  aria-label="Alejar"
                  className="w-6 h-6 rounded border text-xs font-bold"
                  style={{
                    backgroundColor: '#1e293b',
                    borderColor: '#475569',
                    color: '#f8fafc',
                  }}>
                  -
                </button>
                <button
                  type="button"
                  onClick={() => {
                    zoomCommandRef.current = 999;
                  }}
                  aria-label="Centrar Mapa"
                  className="px-1.5 h-6 rounded border text-[10px] font-bold"
                  style={{
                    backgroundColor: '#1e293b',
                    borderColor: '#475569',
                    color: '#f8fafc',
                  }}>
                  Todo
                </button>
              </div>

              {/* Visual Toggles */}
              <div
                className="max-[480px]:hidden flex items-center gap-1 pl-1 border-l"
                style={{borderLeftColor: '#475569'}}>
                <button
                  type="button"
                  onClick={() => setShowTraffic((v) => !v)}
                  className="px-1.5 py-0.5 rounded border text-[10px] font-bold"
                  style={{
                    backgroundColor: showTraffic ? '#065f46' : '#1e293b',
                    borderColor: showTraffic ? '#34d399' : '#475569',
                    color: showTraffic ? '#d1fae5' : '#94a3b8',
                  }}>
                  Tránsito
                </button>
                <button
                  type="button"
                  onClick={() => setShowWeather((v) => !v)}
                  className="px-1.5 py-0.5 rounded border text-[10px] font-bold"
                  style={{
                    backgroundColor: showWeather ? '#075985' : '#1e293b',
                    borderColor: showWeather ? '#38bdf8' : '#475569',
                    color: showWeather ? '#e0f2fe' : '#94a3b8',
                  }}>
                  Clima
                </button>
                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  className="px-1.5 py-0.5 rounded border text-[10px] font-bold"
                  style={{
                    backgroundColor: showLabels ? '#78350f' : '#1e293b',
                    borderColor: showLabels ? '#fbbf24' : '#475569',
                    color: showLabels ? '#fef3c7' : '#94a3b8',
                  }}>
                  Etiquetas
                </button>
              </div>
            </div>

            {/* COUT Zoning Legend (shown when 4th layer "COUT" is active) */}
            {layerMode === 'cout' && (
              <div
                className="pointer-events-auto w-full max-w-[min(92vw,540px)] border rounded-lg px-2.5 py-1.5 text-[10px]"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.95)',
                  borderColor: '#f59e0b',
                  boxShadow: '0 8px 22px rgba(0, 0, 0, 0.55)',
                  overflowWrap: 'break-word',
                }}>
                <div className="font-extrabold text-amber-300 uppercase tracking-wider mb-1">
                  Zonificación COUT + Resguardos Inviolables (2026–2040)
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  {COUT_ZONE_ORDER.map((code) => {
                    const z = COUT_ZONE_DEFS[code];
                    return (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 text-slate-100 whitespace-nowrap">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm shrink-0 border border-white"
                          style={{backgroundColor: z.color}}
                        />
                        <strong>{z.code}</strong>
                        <span className="text-slate-200">{z.shortName}</span>
                        {z.fos !== '—' && (
                          <span className="text-slate-300">
                            ({z.fos}
                            {z.fot !== '—' ? `/${z.fot}` : ''})
                          </span>
                        )}
                      </span>
                    );
                  })}
                  <span className="inline-flex items-center gap-1 text-rose-300 whitespace-nowrap font-bold">
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-sm shrink-0 border-2"
                      style={{
                        borderColor: '#f43f5e',
                        backgroundColor: 'rgba(244,63,94,0.25)',
                      }}
                    />
                    Exclusión A° Las Hermanas
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Toast Feedback Pill */}
        {toastMsg && gameState.status === 'PLAYING' && (
          <div
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full text-xs font-extrabold border"
            style={{
              backgroundColor: 'rgba(2, 6, 23, 0.96)',
              borderColor:
                toastMsg.tone === 'good'
                  ? '#34d399'
                  : toastMsg.tone === 'warn'
                    ? '#f59e0b'
                    : '#38bdf8',
              color:
                toastMsg.tone === 'good'
                  ? '#a7f3d0'
                  : toastMsg.tone === 'warn'
                    ? '#fde68a'
                    : '#e0f2fe',
              boxShadow: '0 8px 20px rgba(0, 0, 0, 0.6)',
              overflowWrap: 'break-word',
            }}>
            {toastMsg.text}
          </div>
        )}

        {/* Unified Bottom-Left Inspector Card (Selected Vehicle takes priority over Tile Hover; never overlaps Gabinete) */}
        {selectedVehicle &&
          gameState.status === 'PLAYING' &&
          !isScenePaused ? (() => {
            const phaseMeta = VEHICLE_PHASE_META[selectedVehicle.phase];
            const loadPct = Math.round(
              Math.max(0, Math.min(1, selectedVehicle.loadRatio)) * 100,
            );
            const isFollowing = followVehicleId === selectedVehicle.id;
            return (
              <div
                className="pointer-events-auto absolute bottom-16 left-2 z-20 w-[min(92vw,336px)] border rounded-lg p-2.5 text-[11px] space-y-2"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.96)',
                  borderColor: isFollowing ? '#34d399' : '#38bdf8',
                  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.72)',
                  overflowWrap: 'break-word',
                }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="px-1.5 py-0.5 rounded border text-[9px] font-extrabold uppercase tracking-wider"
                        style={{
                          backgroundColor: phaseMeta.badgeBg,
                          borderColor: phaseMeta.badgeBorder,
                          color: phaseMeta.badgeText,
                        }}>
                        {phaseMeta.label}
                      </span>
                      <span className="text-[9px] uppercase tracking-wider text-slate-300 font-bold">
                        {simSpeed === 0 ? 'EN PAUSA' : `${simSpeed}×`}
                      </span>
                      {selectedVehicle.isExternalTrip && (
                        <span
                          className="px-1.5 py-0.5 rounded border text-[9px] font-extrabold uppercase tracking-wider"
                          style={{
                            backgroundColor: '#312e81',
                            borderColor: '#818cf8',
                            color: '#e0e7ff',
                          }}>
                          Externo
                        </span>
                      )}
                    </div>
                    <div className="font-extrabold text-white text-xs leading-snug">
                      {selectedVehicle.name}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-snug">
                      {selectedVehicle.entityName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVehicleId(null);
                      setFollowVehicleId(null);
                    }}
                    className="text-slate-400 hover:text-white px-1.5 py-0.5 rounded text-sm font-bold leading-none shrink-0"
                    title="Cerrar ficha de vehículo">
                    ×
                  </button>
                </div>

                {/* Commodity & Live 0-100% Load Progress Bar */}
                <div
                  className="p-2 rounded border space-y-1"
                  style={{
                    backgroundColor: '#0f172a',
                    borderColor: '#1e293b',
                  }}>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-slate-200 font-semibold truncate">
                      {selectedVehicle.commodity} · {selectedVehicle.unitLabel}
                    </span>
                    <span
                      className="font-mono font-extrabold shrink-0"
                      style={{color: phaseMeta.barColor}}>
                      {loadPct}%
                    </span>
                  </div>
                  <div
                    className="h-2 w-full rounded-full overflow-hidden border"
                    style={{
                      backgroundColor: '#020617',
                      borderColor: '#334155',
                    }}>
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${loadPct}%`,
                        backgroundColor: phaseMeta.barColor,
                      }}
                    />
                  </div>
                </div>

                {/* Route & Trips Counter */}
                <div className="space-y-1 text-[10px]">
                  <div className="flex flex-wrap items-center gap-1 text-slate-200 leading-snug">
                    <span className="text-slate-400 font-bold">Ruta:</span>
                    <span className="font-bold text-white">
                      {selectedVehicle.originLabel}
                    </span>
                    <span className="text-sky-400 font-black">→</span>
                    <span className="font-bold text-amber-200">
                      {selectedVehicle.destLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      Viajes completados:{' '}
                      <strong className="text-emerald-300 font-mono">
                        {selectedVehicle.tripsCompleted}
                      </strong>
                    </span>
                    {selectedVehicle.capacityLabel && (
                      <span className="font-mono text-slate-300">
                        Cap. {selectedVehicle.capacityLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setFollowVehicleId((prev) =>
                        prev === selectedVehicle.id ? null : selectedVehicle.id,
                      );
                    }}
                    className="w-full py-1.5 px-2 rounded text-[10px] font-extrabold border text-center transition-colors"
                    style={{
                      backgroundColor: isFollowing
                        ? '#059669'
                        : 'rgba(15, 23, 42, 0.95)',
                      borderColor: isFollowing ? '#6ee7b7' : '#475569',
                      color: isFollowing ? '#020617' : '#e2e8f0',
                    }}>
                    {isFollowing ? 'Dejar de seguir' : 'Seguir cámara'}
                  </button>
                  {selectedVehicle.anchorId && (
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setSelectedAnchorId(selectedVehicle.anchorId!);
                        setDrawerTab('sinergias');
                        setIsDrawerOpen(true);
                      }}
                      className="w-full py-1.5 px-2 rounded text-[10px] font-extrabold border text-center"
                      style={{
                        backgroundColor: 'rgba(14, 165, 233, 0.2)',
                        borderColor: '#38bdf8',
                        color: '#e0f2fe',
                      }}>
                      Inspeccionar Entidad Ancla →
                    </button>
                  )}
                </div>
              </div>
            );
          })() : (
            hoverInfo &&
            !usingTouch &&
            gameState.status === 'PLAYING' &&
            !isScenePaused && (
              <div
                className="pointer-events-none absolute bottom-16 left-2 z-10 max-w-[315px] border rounded-lg p-2.5 text-[11px] space-y-1"
                style={{
                  backgroundColor: 'rgba(2, 6, 23, 0.96)',
                  borderColor: hoverInfo.isHermanasExclusionZone
                    ? '#f43f5e'
                    : hoverInfo.anchorId
                      ? '#22d3ee'
                      : '#64748b',
                  boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65)',
                  overflowWrap: 'break-word',
                }}>
                <div className="text-[10px] uppercase tracking-wider text-sky-300 font-extrabold">
                  {hoverInfo.localityName} ({hoverInfo.gx},{hoverInfo.gz})
                </div>
                <div className="font-extrabold text-white text-xs leading-snug">
                {hoverInfo.title}
              </div>
              <div className="text-slate-200 text-[10px] leading-snug">
                {hoverInfo.subtitle}
              </div>

              {hoverInfo.anchorId && activeTool === 'inspect' && (
                <div
                  className="px-1.5 py-0.5 rounded border text-[10px] font-extrabold text-cyan-200"
                  style={{
                    backgroundColor: '#083344',
                    borderColor: '#22d3ee',
                  }}>
                  ⚙ Ancla SimCity 5 · Clic para abrir Slots
                </div>
              )}

              {hoverInfo.isHermanasExclusionZone && (
                <div
                  className="px-1.5 py-0.5 rounded border text-[10px] font-extrabold text-rose-200"
                  style={{
                    backgroundColor: '#4c0519',
                    borderColor: '#f43f5e',
                  }}>
                  ⛔ Exclusión A° Las Hermanas / Camping Club Independiente
                </div>
              )}

              {/* COUT Zone Badge */}
              {hoverInfo.coutZone && hoverInfo.coutZoneLabel && (
                <div
                  className="flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] font-bold text-white"
                  style={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                  }}>
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-sm shrink-0 border border-white"
                    style={{
                      backgroundColor: COUT_ZONE_DEFS[hoverInfo.coutZone].color,
                    }}
                  />
                  <span>COUT {hoverInfo.coutZoneLabel}</span>
                </div>
              )}

              {/* Existing Building Compliance Status */}
              {activeTool === 'inspect' &&
                hoverInfo.existingBuildingPresent && (
                  <div
                    className="text-[10px] font-bold"
                    style={{
                      color: hoverInfo.existingBuildingException
                        ? '#fb923c'
                        : '#34d399',
                    }}>
                    {hoverInfo.existingBuildingException
                      ? '⚠ Obra existente: Excepción fuera de norma COUT'
                      : '✓ Obra existente: Conforme COUT'}
                  </div>
                )}

              {/* Active Placement Preview Compliance Status */}
              {activeTool !== 'inspect' && (
                <div className="pt-0.5 space-y-0.5">
                  <div
                    className="text-[10px] font-extrabold"
                    style={{
                      color:
                        hoverInfo.coutCompliance === 'conforme'
                          ? '#34d399'
                          : hoverInfo.coutCompliance === 'excepcion'
                            ? '#fbbf24'
                            : '#fb7185',
                    }}>
                    {hoverInfo.coutCompliance === 'conforme'
                      ? `✓ Conforme COUT (${esNum.format(hoverInfo.costEstimate ?? 0)} M CR)`
                      : hoverInfo.coutCompliance === 'excepcion'
                        ? `⚠ Excepción fuera de norma (${esNum.format(hoverInfo.costEstimate ?? 0)} M CR)`
                        : `✕ ${hoverInfo.buildReason ?? 'Inválido'}`}
                  </div>
                  {hoverInfo.canBuild && hoverInfo.bonusText && (
                    <div className="text-[10px] text-slate-100 leading-snug">
                      {hoverInfo.bonusText}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

        {/* Collapsible Right Management Drawer (5 Tabs) */}
        {gameState.status === 'PLAYING' && (
          <ManagementDrawer
            isOpen={isDrawerOpen}
            activeTab={drawerTab}
            onSelectTab={setDrawerTab}
            onClose={() => setIsDrawerOpen(false)}
            simState={simState}
            logisticsSnapshot={logisticsSnapshot}
            selectedLocalityId={selectedLocalityId}
            selectedAnchorId={selectedAnchorId}
            selectedTileCoords={selectedTileCoords}
            onSelectLocality={setSelectedLocalityId}
            onSelectAnchor={setSelectedAnchorId}
            onJumpToCoords={handleJumpToCoords}
            onExecuteWork={handleExecuteWork}
            onUnlockSynergy={handleUnlockSynergy}
            onAttachModule={handleAttachModule}
            onToggleDualMode={handleToggleDualMode}
            onVoteOrdinance={handleVoteOrdinance}
            onProposeRezoning={handleProposeRezoning}
            onNegotiateConsensus={handleNegotiateConsensus}
            onJumpNextCoutException={handleJumpNextCoutException}
            onShowCoutLayer={() => {
              setLayerMode('cout');
              gameAudio.playCrispClick();
            }}
            onOpenExpediente={() => setIsExpedienteOpen(true)}
            assistOn={assistOn}
            onChangeFiscalRegime={handleChangeFiscalRegime}
            onChangePolicyStance={handleChangePolicyStance}
            onChangeRate={handleChangeRate}
            onChangeBudgetField={handleChangeBudgetField}
          />
        )}

        {/* Compact Scrollable Bottom Build Toolbar */}
        {gameState.status === 'PLAYING' && !isScenePaused && (
          <div className="pointer-events-none absolute bottom-2 inset-x-0 z-10 flex justify-center px-2">
            <div
              className="pointer-events-auto max-w-full overflow-x-auto touch-auto flex items-center gap-1 border rounded-xl px-2 py-1.5"
              style={{
                backgroundColor: 'rgba(2, 6, 23, 0.94)',
                borderColor: '#475569',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65)',
              }}>
              <button
                type="button"
                onClick={() => {
                  setActiveTool('inspect');
                  gameAudio.playCrispClick();
                }}
                className="px-2 py-1 rounded-lg text-[10px] sm:text-xs font-extrabold whitespace-nowrap border transition-colors shrink-0"
                style={{
                  backgroundColor:
                    activeTool === 'inspect' ? '#0ea5e9' : '#0f172a',
                  borderColor:
                    activeTool === 'inspect' ? '#bae6fd' : '#475569',
                  color: activeTool === 'inspect' ? '#020617' : '#e2e8f0',
                }}>
                Inspeccionar
              </button>

              {BUILD_TOOLS.map((tool) => {
                const isSelected = activeTool === tool.id;
                const hasEscoria = Boolean(
                  simState.synergies.find((s) => s.id === 'syn_escoria')
                    ?.unlocked,
                );
                const effCost =
                  tool.id === 'road' && hasEscoria
                    ? Math.round(tool.cost * 0.75)
                    : tool.cost;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setActiveTool(tool.id);
                      gameAudio.playCrispClick();
                    }}
                    title={tool.description}
                    className="px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold whitespace-nowrap border transition-colors shrink-0 flex items-center gap-1"
                    style={{
                      backgroundColor: isSelected ? '#fbbf24' : '#0f172a',
                      borderColor: isSelected ? '#fef08a' : '#475569',
                      color: isSelected ? '#020617' : '#f8fafc',
                    }}>
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{backgroundColor: tool.color}}
                    />
                    <span>{tool.shortName}</span>
                    <span
                      style={{
                        color: isSelected ? '#0f172a' : '#fcd34d',
                      }}>
                      {esNum.format(effCost)}M
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setActiveTool('demolish');
                  gameAudio.playCrispClick();
                }}
                className="px-2 py-1 rounded-lg text-[10px] sm:text-xs font-bold whitespace-nowrap border transition-colors shrink-0"
                style={{
                  backgroundColor:
                    activeTool === 'demolish' ? '#e11d48' : '#2a0814',
                  borderColor:
                    activeTool === 'demolish' ? '#fecdd3' : '#be123c',
                  color: activeTool === 'demolish' ? '#ffffff' : '#fda4af',
                }}>
                Demoler (30%)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== START OVERLAY ==================== */}
      {gameState.status === 'START' && !autoStartPending && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-900 border-2 border-sky-500/60 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div
              className="[@media(max-height:450px)]:hidden px-3 py-0.5 rounded-full border text-sky-200 text-xs font-bold uppercase tracking-wider"
              style={{
                backgroundColor: '#0c4a6e',
                borderColor: '#38bdf8',
              }}>
              Modo Estrategia 2040 · SimCity 5 Modular
            </div>
            <h1 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-300 text-center">
              {getConfig('title')}
            </h1>
            <p className="text-slate-200 text-xs sm:text-sm text-center">
              Gobierna Ramallo (2026–2040): acopla 24 módulos en 11 anclas
              territoriales (500 kV, Acería, COOSPRAL, EEST/Gaeto, Geoparque y
              Termalismo), gestiona la Doble Llave y define tu arquetipo:{' '}
              <strong className="text-amber-300">Polo K</strong>,{' '}
              <strong className="text-emerald-300">Polo r</strong> o{' '}
              <strong className="text-sky-300">Híbrida Soberana</strong>.
            </p>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2">
                <Play size={20} />
                COMENZAR ESTRATEGIA 2040
              </button>
              <button
                type="button"
                onClick={() => setIsHowToPlayOpen(true)}
                className="w-full min-h-[48px] bg-slate-800 hover:bg-slate-700 text-sky-200 border border-slate-600 px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2">
                <Info size={18} />
                Manual 2040
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ==================== INTERACTIVE EXPEDIENTE MODAL ==================== */}
      {isExpedienteOpen &&
        simState.pendingExpediente &&
        gameState.status === 'PLAYING' && (
          <MenuOverlay tone="neutral" zIndex={35}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-slate-900 border-2 border-amber-400/80 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <div className="text-[11px] uppercase tracking-wider font-extrabold text-amber-300">
                Expediente Estratégico · {simState.pendingExpediente.category}
              </div>
              <h2 className="text-xl [@media(max-height:450px)]:text-lg font-black text-white leading-tight">
                {simState.pendingExpediente.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {simState.pendingExpediente.description}
              </p>
              <div className="space-y-2">
                {simState.pendingExpediente.options.map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    autoFocus={idx === 0}
                    onClick={() => handleResolveExpediente(opt)}
                    className="w-full text-left p-3 rounded-lg bg-slate-800 hover:bg-sky-900 border border-slate-600 hover:border-sky-400 transition-colors"
                    style={{overflowWrap: 'break-word'}}>
                    <div className="font-bold text-white text-xs sm:text-sm">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-amber-200 mt-0.5">
                      {opt.consequence}
                    </div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsExpedienteOpen(false);
                  setSimState((p) => ({...p, postponedExpediente: true}));
                  gameAudio.playCrispClick();
                }}
                className="w-full min-h-[44px] rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 text-xs font-bold">
                Posponer para revisar el mapa
              </button>
            </div>
          </MenuOverlay>
        )}

      {/* ==================== GAME MENU / PAUSE OVERLAY ==================== */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-900 border-2 border-slate-600 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-300 text-center">
              Menú de Gestión
            </h2>
            <button
              type="button"
              autoFocus
              onClick={() => setIsGameMenuOpen(false)}
              className="w-full min-h-[48px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2">
              <Play size={20} />
              Reanudar
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsGameMenuOpen(false);
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                  );
                }}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <RotateCw size={15} />
                Reiniciar
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsGameMenuOpen(false);
                  setIsHowToPlayOpen(false);
                  setIsExpedienteOpen(false);
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-rose-200 border border-slate-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Home size={15} />
                Menú Principal
              </button>

              <button
                type="button"
                onClick={() => {
                  const muted = gameAudio.toggleMute();
                  setSfxMuted(muted);
                }}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-sky-200 border border-slate-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                Efectos: {sfxMuted ? 'No' : 'Sí'}
              </button>

              <button
                type="button"
                onClick={() => setMusicMuted((v) => !v)}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-sky-200 border border-slate-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                {musicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                Música: {musicMuted ? 'No' : 'Sí'}
              </button>

              <button
                type="button"
                onClick={() => setAssistOn((v) => !v)}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-amber-200 border border-slate-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Zap size={15} />
                Asistencia: {assistOn ? 'Sí' : 'No'}
              </button>

              <button
                type="button"
                onClick={() => setIsHowToPlayOpen(true)}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 text-emerald-200 border border-slate-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Info size={15} />
                Manual 2040
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ==================== HOW TO PLAY OVERLAY (zIndex=50 above Menu) ==================== */}
      {isHowToPlayOpen && (
        <div
          className="fixed inset-0 z-50"
          style={{backgroundColor: 'rgba(2, 6, 23, 0.9)'}}>
          <MenuOverlay tone="neutral" zIndex={50}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-slate-900 border-2 border-sky-400/70 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <h2 className="text-2xl font-black text-sky-300 text-center">
                Manual Estrategia 2040
              </h2>
              <div className="text-xs text-slate-200 space-y-2 leading-relaxed">
                <p>
                  <strong className="text-amber-300">
                    Módulos tipo SimCity 5 (24 en 11 Anclas):
                  </strong>{' '}
                  Haz clic en cualquier planta o institución del mapa 3D
                  (COMIRSA 500 kV, Acería, Puerto, Maderera, Frigorífico,
                  Cooperativa, COOSPRAL, EEST/Gaeto, Red Ferroviaria,
                  Palacio/Hospital o Geoparque) para abrir sus{' '}
                  <strong>Slots finitos</strong> y encadenar sinergias de 2.º y
                  3.er orden.
                </p>
                <p>
                  <strong className="text-purple-300">
                    Talento EEST, COOSPRAL y Doble Llave:
                  </strong>{' '}
                  Despliega <strong>EEST N° 1/2/3 (`M4.*`)</strong> para subir
                  el índice técnico y certificar auditoría SCADA (`Nv 1..3`),{' '}
                  <strong>MC.1-COO</strong> para destrabar agua regenerada y
                  termalismo, y la <strong>Doble Llave</strong> (`M4.3-E3` +
                  `M5.3-PAL`) para habilitar concesiones `M6.1-TRN`/`M6.2-ZEE`
                  (con selector dual <em>r / K</em>).
                </p>
                <p>
                  <strong className="text-emerald-300">
                    Ritmo 2026–2040 y Presupuesto:
                  </strong>{' '}
                  Usa <strong>+1M</strong> (Espacio),{' '}
                  <strong>+3M (Trimestre)</strong> o el selector{' '}
                  <strong>⏸ / 1× / 2× / 3×</strong> (tecla <strong>P</strong>{' '}
                  para pausar) para recorrer las 3 Fases. Ajusta la postura
                  municipal (
                  <em>Austeridad / Equilibrio / Expansión Social</em>) sin
                  micro-gestión tediosa.
                </p>
                <p>
                  <strong className="text-rose-300">
                    Victoria y 4 Colapsos:
                  </strong>{' '}
                  Consolida <strong>Polo K</strong>, <strong>Polo r</strong> o{' '}
                  <strong>Híbrida Soberana</strong> evitando Intervención
                  Fiscal, Captura Corporativa, Colapso Hídrico/Ambiental
                  (respetando <strong>Paso El Tonelero PA</strong> y{' '}
                  <strong>A° Las Hermanas / Camping Club Independiente</strong>)
                  u Obsolescencia 2033.
                </p>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setIsHowToPlayOpen(false)}
                className="w-full min-h-[48px] bg-sky-400 hover:bg-sky-300 text-slate-950 rounded-xl font-extrabold text-base">
                Cerrar
              </button>
            </div>
          </MenuOverlay>
        </div>
      )}

      {/* ==================== GAME OVER (4 COLLAPSE REASONS) ==================== */}
      {gameState.status === 'GAME_OVER' && (
        <MenuOverlay tone="danger" zIndex={45}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-900 border-2 border-rose-500 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div
              className="px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider text-rose-200"
              style={{backgroundColor: '#4c0519', borderColor: '#f43f5e'}}>
              {collapseMeta.badge}
            </div>
            <h1 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-black text-rose-400 text-center">
              {collapseMeta.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 text-center leading-snug">
              {collapseMeta.desc} ({formatMonthLabel(simState.month, simState.year)} · Fase{' '}
              {PHASE_ROMAN[simState.strategyPhase]})
            </p>
            {activeCoutExceptionsCount > 0 && (
              <div
                className="w-full p-2 rounded-lg border text-[11px] text-orange-200 text-center font-semibold"
                style={{
                  backgroundColor: '#431407',
                  borderColor: '#f97316',
                }}>
                Agravante COUT: {activeCoutExceptionsCount} excepción(es) sin
                regularizar.
              </div>
            )}
            <div
              className="[@media(max-height:450px)]:hidden w-full grid grid-cols-2 gap-1.5 text-xs p-3 rounded-lg border"
              style={{backgroundColor: '#020617', borderColor: '#334155'}}>
              <div>
                Puntaje:{' '}
                <strong className="text-amber-300">
                  {esNum.format(gameState.score)}
                </strong>
              </div>
              <div>
                Módulos Activos:{' '}
                <strong className="text-cyan-300">
                  {activeModulesCount}/24
                </strong>
              </div>
              <div>
                Riesgo Fiscal:{' '}
                <strong className="text-rose-400">
                  {Math.round(simState.interventionRisk)}%
                </strong>
              </div>
              <div>
                Captura Corp.:{' '}
                <strong className="text-amber-300">
                  {Math.round(simState.corporateCaptureRisk)}%
                </strong>
              </div>
              <div>
                Estrés Hídrico:{' '}
                <strong className="text-sky-300">
                  {Math.round(simState.watershedStressIndex)}%
                </strong>
              </div>
              <div>
                Talento EEST:{' '}
                <strong className="text-purple-300">
                  {Math.round(simState.talentAudit.eestTalentIndex)} (Nv{' '}
                  {simState.talentAudit.auditorCertLevel})
                </strong>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={initGame}
              className="w-full min-h-[48px] bg-rose-500 hover:bg-rose-400 text-white px-4 py-2.5 rounded-xl font-extrabold text-base flex items-center justify-center gap-2">
              <RotateCw size={20} />
              REINTENTAR ESTRATEGIA
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ==================== VICTORY (2040 ARCHETYPE REPORT) ==================== */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={45}>
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-slate-900 border-2 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={{borderColor: victoryMeta?.border ?? '#34d399'}}>
            <div
              className="[@media(max-height:450px)]:hidden"
              style={{color: victoryMeta?.accent ?? '#6ee7b7'}}>
              <Trophy size={36} />
            </div>
            {victoryMeta && (
              <div
                className="px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: '#0f172a',
                  borderColor: victoryMeta.border,
                  color: victoryMeta.accent,
                }}>
                {victoryMeta.badge}
              </div>
            )}
            <h1
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-black text-center"
              style={{color: victoryMeta?.accent ?? '#6ee7b7'}}>
              {victoryMeta?.title ?? '¡MANDATO 2040 EXITOSO!'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 text-center leading-snug">
              {victoryMeta?.desc ??
                `Completaste los objetivos estratégicos de Ramallo en ${formatMonthLabel(simState.month, simState.year)}.`}
            </p>
            <div
              className="[@media(max-height:450px)]:hidden w-full grid grid-cols-2 gap-1.5 text-xs p-3 rounded-lg border"
              style={{backgroundColor: '#020617', borderColor: '#334155'}}>
              <div>
                Puntaje Final:{' '}
                <strong className="text-amber-300">
                  {esNum.format(gameState.score)}
                </strong>
              </div>
              <div>
                Espectro r/K:{' '}
                <strong className="text-sky-300">
                  {rkLabel} ({simState.rkSpectrum >= 0 ? '+' : ''}
                  {Math.round(simState.rkSpectrum)})
                </strong>
              </div>
              <div>
                Módulos Activos:{' '}
                <strong className="text-cyan-300">
                  {activeModulesCount}/24 (+{unlockedSynergiesCount}/8)
                </strong>
              </div>
              <div>
                Fondo Soberano:{' '}
                <strong className="text-emerald-300">
                  {esNum.format(Math.round(simState.sovereignFund))} M CR
                </strong>
              </div>
              <div>
                Talento / Audit:{' '}
                <strong className="text-purple-300">
                  EEST {Math.round(simState.talentAudit.eestTalentIndex)} · Nv{' '}
                  {simState.talentAudit.auditorCertLevel}
                </strong>
              </div>
              <div>
                Barrancas PA / Metas:{' '}
                <strong className="text-teal-300">
                  {Math.round(simState.geoparkThermal.barrancaConservationPct)}%
                  · {completedObjectives}/4
                </strong>
              </div>
            </div>
            <button
              type="button"
              autoFocus
              onClick={resetGame}
              className="w-full min-h-[48px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 px-4 py-2.5 rounded-xl font-extrabold text-base flex items-center justify-center gap-2">
              <RotateCw size={20} />
              NUEVA CAMPAÑA 2040
            </button>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
