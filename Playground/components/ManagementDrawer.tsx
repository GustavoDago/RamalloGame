import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Cpu,
  Droplets,
  GraduationCap,
  Info,
  Lock,
  ShieldCheck,
  Trees,
  Trophy,
  Zap,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import type {LogisticsSnapshot} from '../logisticsTypes';
import {
  CONSENSUS_AGREEMENTS,
  CONSENSUS_COOLDOWN_MONTHS,
  CONSENSUS_COST,
  COUT_ZONE_DEFS,
  COUT_ZONE_ORDER,
  MODULAR_ANCHORS,
  MODULAR_MODULES,
  POLICY_STANCE_DEFS,
  REZONING_COST,
  THERMAL_RECOMMENDED_COORDS,
  computeRiskFactors,
  countActiveCoutExceptions,
  estimateOrdinanceVotes,
  estimateRezoningVotes,
  evaluateModuleAttachment,
  getAttachment,
  getBuildToolDef,
  getTile,
} from '../simulation';
import {
  AnchorId,
  CoutZone,
  DualMode,
  FiscalRegime,
  ModuleId,
  MunicipalPolicyStance,
  RamalloSimState,
} from '../types';

export type DrawerTab =
  | 'territorio'
  | 'presupuesto'
  | 'hcd'
  | 'sinergias'
  | 'clima';

const esNum = new Intl.NumberFormat('es');

const CARD_STYLE: React.CSSProperties = {
  backgroundColor: '#0f172a',
  borderColor: '#334155',
  overflowWrap: 'break-word',
};

const SUB_BOX_STYLE: React.CSSProperties = {
  backgroundColor: '#020617',
  borderColor: '#1e293b',
  overflowWrap: 'break-word',
};

const POLICY_STANCE_STYLES: ReadonlyArray<{
  id: MunicipalPolicyStance;
  tagline: string;
  accent: string;
  bgActive: string;
}> = [
  {
    id: 'austeridad',
    tagline: 'Caja rápida',
    accent: '#fbbf24',
    bgActive: '#451a03',
  },
  {
    id: 'equilibrio',
    tagline: 'Estabilidad',
    accent: '#38bdf8',
    bgActive: '#0c4a6e',
  },
  {
    id: 'expansion_social',
    tagline: 'Máx. cobertura',
    accent: '#34d399',
    bgActive: '#052e22',
  },
];

interface ManagementDrawerProps {
  isOpen: boolean;
  activeTab: DrawerTab;
  onSelectTab: (tab: DrawerTab) => void;
  onClose: () => void;
  simState: RamalloSimState;
  logisticsSnapshot?: LogisticsSnapshot | null;
  selectedLocalityId: string;
  selectedAnchorId: AnchorId;
  selectedTileCoords: {gx: number; gz: number} | null;
  onSelectLocality: (id: string) => void;
  onSelectAnchor: (id: AnchorId) => void;
  onJumpToCoords: (gx: number, gz: number, zoom?: number) => void;
  onExecuteWork: (localityId: string, workId: string) => void;
  onUnlockSynergy: (synergyId: string) => void;
  onAttachModule: (
    moduleId: ModuleId,
    dualMode?: DualMode,
    targetCoords?: [number, number],
  ) => void;
  onToggleDualMode: (moduleId: ModuleId, mode: DualMode) => void;
  onVoteOrdinance: (ordId: string) => void;
  onProposeRezoning: (gx: number, gz: number, targetZone: CoutZone) => void;
  onNegotiateConsensus: (blockId: 'comercial' | 'vecinal' | 'laboral') => void;
  onJumpNextCoutException: () => void;
  onShowCoutLayer: () => void;
  onOpenExpediente: () => void;
  assistOn: boolean;
  onChangeFiscalRegime: (regime: FiscalRegime) => void;
  onChangePolicyStance: (stance: MunicipalPolicyStance) => void;
  onChangeRate: (
    field: 'rateCommerce' | 'rateTsu' | 'rateRuralRoad' | 'rateTruckWeight',
    val: number,
  ) => void;
  onChangeBudgetField: (
    field:
      | 'urbanMaintBudget'
      | 'ruralMaintBudget'
      | 'hospitalSuppliesBudget'
      | 'staffAdmin'
      | 'staffHospital'
      | 'staffTemp',
    val: number,
  ) => void;
}

export function ManagementDrawer({
  isOpen,
  activeTab,
  onSelectTab,
  onClose,
  simState,
  logisticsSnapshot,
  selectedLocalityId,
  selectedAnchorId,
  selectedTileCoords,
  onSelectLocality,
  onSelectAnchor,
  onJumpToCoords,
  onExecuteWork,
  onUnlockSynergy,
  onAttachModule,
  onToggleDualMode,
  onVoteOrdinance,
  onProposeRezoning,
  onNegotiateConsensus,
  onJumpNextCoutException,
  onShowCoutLayer,
  onOpenExpediente,
  assistOn,
  onChangeFiscalRegime,
  onChangePolicyStance,
  onChangeRate,
  onChangeBudgetField,
}: ManagementDrawerProps) {
  const selectedTile = selectedTileCoords
    ? getTile(simState.tiles, selectedTileCoords.gx, selectedTileCoords.gz)
    : undefined;

  const [targetCoutZone, setTargetCoutZone] = useState<CoutZone>('C');
  const [showBaseSynergies, setShowBaseSynergies] = useState(false);
  const [showAdvancedBudget, setShowAdvancedBudget] = useState(false);
  const [pendingDualModes, setPendingDualModes] = useState<
    Partial<Record<ModuleId, DualMode>>
  >({
    'M6.1-TRN': 'r',
    'M6.2-ZEE': 'r',
  });

  useEffect(() => {
    if (!selectedTile?.coutZone) return;
    if (selectedTile.building?.coutException) {
      const bDef = getBuildToolDef(selectedTile.building.kind);
      const compliant = bDef.allowedCoutZones.find(
        (z) => z !== selectedTile.coutZone,
      );
      if (compliant) {
        setTargetCoutZone(compliant);
        return;
      }
    }
    if (targetCoutZone === selectedTile.coutZone) {
      const fallback =
        COUT_ZONE_ORDER.find((z) => z !== selectedTile.coutZone) ?? 'C';
      setTargetCoutZone(fallback);
    }
  }, [
    selectedTile?.gx,
    selectedTile?.gz,
    selectedTile?.coutZone,
    selectedTile?.building?.coutException,
    selectedTile?.building?.kind,
    targetCoutZone,
  ]);

  const activeModulesCount = useMemo(
    () =>
      simState.modularAttachments.filter((a) => a.status === 'active').length,
    [simState.modularAttachments],
  );
  const buildingModulesCount = useMemo(
    () =>
      simState.modularAttachments.filter((a) => a.status === 'building').length,
    [simState.modularAttachments],
  );

  if (!isOpen) return null;

  const selectedLoc =
    simState.localities.find((l) => l.id === selectedLocalityId) ??
    simState.localities[0];

  const selectedAnchor =
    MODULAR_ANCHORS.find((a) => a.id === selectedAnchorId) ??
    MODULAR_ANCHORS[0];

  const selectedEntityLogistics =
    logisticsSnapshot?.entities?.[selectedAnchor.id] ?? null;
  const globalLogisticsEffPct = logisticsSnapshot
    ? Math.round(logisticsSnapshot.globalEfficiencyFactor * 100)
    : null;
  const globalLogisticsDeltaPct =
    globalLogisticsEffPct !== null ? globalLogisticsEffPct - 100 : null;

  const anchorModules = MODULAR_MODULES.filter(
    (m) => m.anchorId === selectedAnchor.id,
  );

  const unlockedSynergyCount = simState.synergies.filter(
    (s) => s.unlocked,
  ).length;
  const activeCoutExceptions = countActiveCoutExceptions(simState.tiles);
  const totalStaff =
    simState.staffAdmin +
    simState.staffHospital +
    simState.staffHcd +
    simState.staffTemp;

  const tabs: Array<{id: DrawerTab; label: string}> = [
    {
      id: 'sinergias',
      label: `Módulos ${activeModulesCount}/24`,
    },
    {id: 'territorio', label: 'Territorio'},
    {id: 'presupuesto', label: 'Presupuesto'},
    {id: 'hcd', label: 'HCD'},
    {id: 'clima', label: '2040/Clima'},
  ];

  const absMonth = (simState.year - 2026) * 12 + simState.month;
  const consensusCooldownLeft = Math.max(
    0,
    CONSENSUS_COOLDOWN_MONTHS - (absMonth - simState.lastConsensusMonth),
  );
  const {factors: riskFactors, projectedMonthlyDelta: projectedRiskDelta} =
    computeRiskFactors(simState, assistOn);

  const openAnchorSlots = (anchorId: AnchorId, jump = false) => {
    onSelectAnchor(anchorId);
    onSelectTab('sinergias');
    if (jump) {
      const anc = MODULAR_ANCHORS.find((a) => a.id === anchorId);
      if (anc) onJumpToCoords(anc.gx, anc.gz, 24);
    }
  };

  // Obsolescence 2033 risk heuristic indicator (0..100%)
  const monthsTo2033 = Math.max(0, (2033 - simState.year) * 12 + (12 - simState.month));
  const modernizationScore = Math.min(
    100,
    Math.round(
      activeModulesCount * 10 +
        simState.talentAudit.eestTalentIndex * 0.45 +
        unlockedSynergyCount * 6,
    ),
  );
  const obsolescenceRiskPct =
    simState.year < 2028
      ? Math.max(5, Math.round((100 - modernizationScore) * 0.35))
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(
              (100 - modernizationScore) *
                (simState.year >= 2031 ? 1.05 : 0.7),
            ),
          ),
        );

  const m43Att = getAttachment(simState, 'M4.3-E3');
  const m53Att = getAttachment(simState, 'M5.3-PAL');

  return (
    <aside
      className="pointer-events-auto absolute top-2 right-2 bottom-16 z-20 w-[min(95vw,416px)] flex flex-col border rounded-xl overflow-hidden text-slate-100"
      style={{
        backgroundColor: 'rgba(2, 6, 23, 0.97)',
        borderColor: '#475569',
        boxShadow: '0 18px 42px rgba(0, 0, 0, 0.76)',
      }}>
      {/* Drawer Header */}
      <div
        className="flex items-center justify-between px-3 py-2 border-b shrink-0 gap-2"
        style={{backgroundColor: '#0f172a', borderBottomColor: '#334155'}}>
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-300 min-w-0">
          <Activity size={14} className="shrink-0" />
          <span className="truncate">
            Gabinete Estrategia 2040 · Fase {simState.strategyPhase}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-0.5 rounded text-xs font-bold border shrink-0"
          style={{
            backgroundColor: '#1e293b',
            borderColor: '#475569',
            color: '#f8fafc',
          }}>
          Cerrar
        </button>
      </div>

      {/* Tabs (all 5 always visible without horizontal overflow) */}
      <div
        className="flex flex-wrap items-center border-b px-1.5 py-1.5 gap-1 shrink-0"
        style={{backgroundColor: '#0b1224', borderBottomColor: '#334155'}}>
        {tabs.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className="px-2 py-1 rounded-md text-[10px] font-extrabold whitespace-nowrap border transition-colors"
              style={{
                backgroundColor: isActive ? '#0ea5e9' : '#1e293b',
                borderColor: isActive ? '#7dd3fc' : '#334155',
                color: isActive ? '#020617' : '#e2e8f0',
              }}>
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden touch-auto p-3 space-y-3 text-xs"
        style={{overflowWrap: 'break-word'}}>
        {/* ==================== TAB 1: MÓDULOS / SLOTS SIMCITY 5 ==================== */}
        {activeTab === 'sinergias' && (
          <>
            {/* Summary Strip */}
            <div
              className="p-2 rounded-lg border space-y-1 text-[10px]"
              style={{
                backgroundColor: '#082f49',
                borderColor: '#38bdf8',
              }}>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 font-extrabold text-sky-200">
                  <Cpu size={13} className="text-cyan-300 shrink-0" />
                  <span>
                    Slots SimCity 5: {activeModulesCount} activos
                    {buildingModulesCount > 0
                      ? ` · ${buildingModulesCount} en obra`
                      : ''}{' '}
                    / 24
                  </span>
                </div>
                <span className="font-mono font-bold text-amber-300">
                  IA {simState.aiEngIndex.toFixed(2)}× · EEST{' '}
                  {Math.round(simState.talentAudit.eestTalentIndex)} · Nv{' '}
                  {simState.talentAudit.auditorCertLevel}
                </span>
              </div>
              {logisticsSnapshot && globalLogisticsDeltaPct !== null && (
                <div
                  className="pt-1 border-t flex flex-wrap items-center justify-between gap-1.5"
                  style={{borderTopColor: 'rgba(56, 189, 248, 0.25)'}}>
                  <span
                    className="px-1.5 py-0.5 rounded border font-mono font-extrabold text-[9px]"
                    style={{
                      backgroundColor:
                        globalLogisticsDeltaPct >= 0
                          ? '#064e3b'
                          : globalLogisticsDeltaPct <= -5
                            ? '#451a03'
                            : '#0c4a6e',
                      borderColor:
                        globalLogisticsDeltaPct >= 0
                          ? '#34d399'
                          : globalLogisticsDeltaPct <= -5
                            ? '#fbbf24'
                            : '#38bdf8',
                      color:
                        globalLogisticsDeltaPct >= 0
                          ? '#a7f3d0'
                          : globalLogisticsDeltaPct <= -5
                            ? '#fde68a'
                            : '#bae6fd',
                    }}>
                    Logística: {globalLogisticsDeltaPct >= 0 ? '+' : ''}
                    {globalLogisticsDeltaPct}%
                  </span>
                  <span className="font-mono font-bold text-slate-200 text-[9px]">
                    {logisticsSnapshot.activeVehicleCount} veh. activos ·{' '}
                    {esNum.format(logisticsSnapshot.totalDeliveries)} entregas
                  </span>
                </div>
              )}
            </div>

            {/* 11 Anchors Selector */}
            <div
              className="p-2 rounded-lg border space-y-1.5"
              style={CARD_STYLE}>
              <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                <span>11 Entidades Ancla (Cupo Finito de Slots)</span>
                <span className="text-sky-300 normal-case font-semibold">
                  Clic en 3D o aquí
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {MODULAR_ANCHORS.map((anc) => {
                  const isSel = anc.id === selectedAnchor.id;
                  const ancAtts = simState.modularAttachments.filter(
                    (a) => a.anchorId === anc.id,
                  );
                  const activeN = ancAtts.filter(
                    (a) => a.status === 'active',
                  ).length;
                  const buildN = ancAtts.filter(
                    (a) => a.status === 'building',
                  ).length;
                  const suspN = ancAtts.filter(
                    (a) => a.status === 'suspended',
                  ).length;
                  const usedN = ancAtts.length;

                  return (
                    <button
                      key={anc.id}
                      type="button"
                      onClick={() => onSelectAnchor(anc.id)}
                      className="p-1.5 rounded-md border text-left transition-colors flex flex-col gap-1 min-w-0"
                      style={{
                        backgroundColor: isSel ? '#0369a1' : '#020617',
                        borderColor: isSel
                          ? '#7dd3fc'
                          : suspN > 0
                            ? '#f43f5e'
                            : activeN > 0
                              ? '#10b981'
                              : '#334155',
                        color: isSel ? '#ffffff' : '#e2e8f0',
                      }}>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-extrabold truncate">
                          {anc.shortName}
                        </span>
                        <span
                          className="text-[9px] font-mono font-bold shrink-0"
                          style={{
                            color: isSel
                              ? '#fde68a'
                              : usedN >= anc.maxSlots
                                ? '#34d399'
                                : '#94a3b8',
                          }}>
                          {usedN}/{anc.maxSlots}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {Array.from({length: anc.maxSlots}).map((_, idx) => {
                          let pipColor = '#334155';
                          if (idx < activeN) pipColor = '#34d399';
                          else if (idx < activeN + buildN) pipColor = '#fbbf24';
                          else if (idx < activeN + buildN + suspN)
                            pipColor = '#fb7185';
                          return (
                            <span
                              key={idx}
                              className="h-1.5 flex-1 rounded-full"
                              style={{backgroundColor: pipColor}}
                            />
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Anchor Header */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#38bdf8',
              }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-extrabold text-amber-300 text-xs leading-snug">
                    {selectedAnchor.name}
                  </div>
                  <div className="text-[10px] text-slate-300 leading-snug mt-0.5">
                    {selectedAnchor.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJumpToCoords(selectedAnchor.gx, selectedAnchor.gz, 23)
                  }
                  className="px-2 py-1 rounded text-[10px] font-extrabold border shrink-0"
                  style={{
                    backgroundColor: '#075985',
                    borderColor: '#38bdf8',
                    color: '#e0f2fe',
                  }}>
                  Ver 3D
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span
                  className="px-1.5 py-0.5 rounded border font-bold text-slate-100"
                  style={SUB_BOX_STYLE}>
                  COUT {selectedAnchor.coutZone}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded border font-bold text-cyan-300"
                  style={SUB_BOX_STYLE}>
                  Slots:{' '}
                  {
                    simState.modularAttachments.filter(
                      (a) => a.anchorId === selectedAnchor.id,
                    ).length
                  }
                  /{selectedAnchor.maxSlots} ocupados
                </span>
                <span
                  className="px-1.5 py-0.5 rounded border font-mono text-slate-300"
                  style={SUB_BOX_STYLE}>
                  ({selectedAnchor.gx},{selectedAnchor.gz})
                </span>
              </div>
              {selectedAnchor.id === 'geopark_thermal' && (
                <div
                  className="p-1.5 rounded border text-[10px] leading-snug"
                  style={{
                    backgroundColor: simState.thermalClosed
                      ? '#4c0519'
                      : '#064e3b',
                    borderColor: simState.thermalClosed ? '#f43f5e' : '#10b981',
                    color: simState.thermalClosed ? '#fecdd3' : '#d1fae5',
                  }}>
                  {simState.thermalClosed
                    ? '⛔ Clausura Cautelar Termal activa: vulneración de resguardo A° Las Hermanas / Camping Club Independiente.'
                    : `✓ Resguardo A° Las Hermanas & Camping Club Independiente activo (gx 60..65, gz 35..39 excluida). Parcela seca sugerida M7.2-TER: (${THERMAL_RECOMMENDED_COORDS[0]},${THERMAL_RECOMMENDED_COORDS[1]}).`}
                </div>
              )}
              {selectedEntityLogistics && (() => {
                const inPct = Math.round(
                  Math.max(0, Math.min(100, selectedEntityLogistics.inputStock)),
                );
                const outPct = Math.round(
                  Math.max(0, Math.min(100, selectedEntityLogistics.outputStock)),
                );
                const effPct = Math.round(selectedEntityLogistics.efficiencyPct);
                const effColor =
                  effPct >= 100
                    ? '#34d399'
                    : effPct < 95
                      ? '#fbbf24'
                      : '#38bdf8';
                return (
                  <div
                    className="p-2 rounded border space-y-1.5 text-[10px]"
                    style={SUB_BOX_STYLE}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold uppercase tracking-wider text-sky-300 text-[9px]">
                        Logística e inventario en vivo
                      </span>
                      <span
                        className="font-mono font-extrabold text-[10px]"
                        style={{color: effColor}}>
                        Eficiencia {effPct}%
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[9px]">
                        <span className="text-slate-300 truncate">
                          <strong className="text-slate-100">Insumos:</strong>{' '}
                          {selectedEntityLogistics.inputLabel}
                        </span>
                        <span className="font-mono font-bold text-cyan-300 shrink-0">
                          {inPct}%
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{backgroundColor: '#1e293b'}}>
                        <div
                          className="h-full transition-all duration-150"
                          style={{
                            width: `${inPct}%`,
                            backgroundColor: inPct < 20 ? '#f59e0b' : '#22d3ee',
                          }}
                        />
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[9px]">
                        <span className="text-slate-300 truncate">
                          <strong className="text-slate-100">Productos:</strong>{' '}
                          {selectedEntityLogistics.outputLabel}
                        </span>
                        <span className="font-mono font-bold text-emerald-300 shrink-0">
                          {outPct}%
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full rounded-full overflow-hidden"
                        style={{backgroundColor: '#1e293b'}}>
                        <div
                          className="h-full transition-all duration-150"
                          style={{
                            width: `${outPct}%`,
                            backgroundColor: outPct < 20 ? '#f59e0b' : '#10b981',
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5 border-t border-slate-800">
                      <span>
                        Entregas / Despachos:{' '}
                        <strong className="font-mono text-slate-100">
                          {selectedEntityLogistics.deliveriesCompleted} /{' '}
                          {selectedEntityLogistics.dispatchesCompleted}
                        </strong>
                      </span>
                      <span
                        className="font-mono font-bold"
                        style={{color: effColor}}>
                        {effPct >= 100
                          ? 'Óptimo'
                          : effPct < 95
                            ? 'Demora'
                            : 'Estable'}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Finite Slot Module Cards */}
            <div className="space-y-2">
              {anchorModules.map((mod) => {
                const attachment = getAttachment(simState, mod.id);
                const chosenDual: DualMode | undefined =
                  mod.polarity === 'dual'
                    ? (attachment?.dualMode ??
                      pendingDualModes[mod.id] ??
                      (simState.rkSpectrum >= 20 ? 'K' : 'r'))
                    : undefined;
                const evalResult = evaluateModuleAttachment(
                  simState,
                  mod.id,
                  chosenDual,
                  mod.id === 'M7.2-TER'
                    ? [
                        THERMAL_RECOMMENDED_COORDS[0],
                        THERMAL_RECOMMENDED_COORDS[1],
                      ]
                    : undefined,
                );

                const statusLabel = attachment
                  ? attachment.status === 'active'
                    ? `Activo (${Math.round(attachment.loadRatio * 100)}%)`
                    : attachment.status === 'building'
                      ? `En obra · ${attachment.monthsRemaining}m`
                      : attachment.status === 'suspended'
                        ? 'Clausurado'
                        : 'Bloqueado'
                  : evalResult.canAttach
                    ? 'Disponible'
                    : 'Bloqueado';

                const statusBadgeStyle: React.CSSProperties = attachment
                  ? attachment.status === 'active'
                    ? {
                        backgroundColor: '#065f46',
                        borderColor: '#34d399',
                        color: '#d1fae5',
                      }
                    : attachment.status === 'building'
                      ? {
                          backgroundColor: '#78350f',
                          borderColor: '#fbbf24',
                          color: '#fef3c7',
                        }
                      : {
                          backgroundColor: '#881337',
                          borderColor: '#fb7185',
                          color: '#ffe4e6',
                        }
                  : evalResult.canAttach
                    ? {
                        backgroundColor: '#0e7490',
                        borderColor: '#67e8f9',
                        color: '#ecfeff',
                      }
                    : {
                        backgroundColor: '#1e293b',
                        borderColor: '#475569',
                        color: '#cbd5e1',
                      };

                const polarityBadge =
                  mod.polarity === 'K'
                    ? {text: 'Polo K', bg: '#78350f', fg: '#fde68a', bd: '#f59e0b'}
                    : mod.polarity === 'r'
                      ? {text: 'Polo r', bg: '#064e3b', fg: '#a7f3d0', bd: '#10b981'}
                      : mod.polarity === 'dual'
                        ? {
                            text: `Dual (${chosenDual ?? 'r'})`,
                            bg: '#4c1d95',
                            fg: '#e9d5ff',
                            bd: '#a855f7',
                          }
                        : {
                            text: 'Híbrido',
                            bg: '#0c4a6e',
                            fg: '#bae6fd',
                            bd: '#38bdf8',
                          };

                const rkDisplay =
                  mod.polarity === 'dual'
                    ? chosenDual === 'K'
                      ? (mod.rkShiftK ?? mod.rkShift)
                      : (mod.rkShiftR ?? -Math.abs(mod.rkShift))
                    : mod.rkShift;

                const buildProgressPct =
                  attachment &&
                  attachment.status === 'building' &&
                  attachment.totalBuildMonths > 0
                    ? Math.round(
                        ((attachment.totalBuildMonths -
                          attachment.monthsRemaining) /
                          attachment.totalBuildMonths) *
                          100,
                      )
                    : 0;

                return (
                  <div
                    key={mod.id}
                    className="p-2.5 rounded-lg border space-y-2"
                    style={{
                      backgroundColor:
                        attachment?.status === 'active'
                          ? '#052e22'
                          : attachment?.status === 'building'
                            ? '#271705'
                            : attachment?.status === 'suspended'
                              ? '#3b0a18'
                              : '#0f172a',
                      borderColor:
                        attachment?.status === 'active'
                          ? '#10b981'
                          : attachment?.status === 'building'
                            ? '#f59e0b'
                            : attachment?.status === 'suspended'
                              ? '#f43f5e'
                              : evalResult.canAttach
                                ? '#38bdf8'
                                : '#334155',
                    }}>
                    {/* Top Row: ID + Polarity + Status */}
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex flex-wrap items-center gap-1 min-w-0">
                        <span
                          className="px-1.5 py-0.5 rounded font-mono text-[10px] font-extrabold border"
                          style={{
                            backgroundColor: '#020617',
                            borderColor: '#475569',
                            color: '#fde68a',
                          }}>
                          {mod.id}
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border"
                          style={{
                            backgroundColor: polarityBadge.bg,
                            borderColor: polarityBadge.bd,
                            color: polarityBadge.fg,
                          }}>
                          {polarityBadge.text} ({rkDisplay >= 0 ? '+' : ''}
                          {rkDisplay})
                        </span>
                        <span className="text-[9px] font-bold text-slate-400">
                          Slot {mod.slotIndex}/{selectedAnchor.maxSlots} ·{' '}
                          {mod.axis}
                        </span>
                      </div>
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border shrink-0"
                        style={statusBadgeStyle}>
                        {statusLabel}
                      </span>
                    </div>

                    {/* Title */}
                    <div className="font-extrabold text-white text-xs leading-snug">
                      {mod.name}
                    </div>

                    {/* Build Progress Bar */}
                    {attachment?.status === 'building' && (
                      <div className="space-y-0.5">
                        <div className="flex justify-between text-[9px] text-amber-200 font-semibold">
                          <span>Construcción modular en curso</span>
                          <span>
                            {buildProgressPct}% ({attachment.monthsRemaining}m
                            rest.)
                          </span>
                        </div>
                        <div
                          className="h-1.5 rounded-full overflow-hidden"
                          style={{backgroundColor: '#020617'}}>
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.max(8, buildProgressPct)}%`,
                              backgroundColor: '#fbbf24',
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Suspension Alert */}
                    {attachment?.status === 'suspended' &&
                      attachment.suspensionReason && (
                        <div
                          className="p-1.5 rounded border text-[10px] text-rose-200 font-semibold"
                          style={{
                            backgroundColor: '#4c0519',
                            borderColor: '#fb7185',
                          }}>
                          ⚠ {attachment.suspensionReason}
                        </div>
                      )}

                    {/* Dual r / K Modality Selector (M6.1-TRN & M6.2-ZEE) */}
                    {mod.polarity === 'dual' && (
                      <div
                        className="p-1.5 rounded border space-y-1"
                        style={SUB_BOX_STYLE}>
                        <div className="flex items-center justify-between text-[9px] font-bold text-purple-300 uppercase tracking-wider">
                          <span>Modalidad Estratégica Dual (r / K)</span>
                          <span>
                            {attachment ? 'Conmutable' : 'Elegir antes'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {(['r', 'K'] as const).map((mode) => {
                            const isPicked = chosenDual === mode;
                            const mCost =
                              mode === 'K'
                                ? (mod.municipalCostK ?? mod.municipalCost)
                                : (mod.municipalCostR ?? mod.municipalCost);
                            return (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => {
                                  if (attachment) {
                                    onToggleDualMode(mod.id, mode);
                                  } else {
                                    setPendingDualModes((prev) => ({
                                      ...prev,
                                      [mod.id]: mode,
                                    }));
                                  }
                                }}
                                className="py-1 px-1.5 rounded border text-[10px] font-extrabold transition-colors"
                                style={{
                                  backgroundColor: isPicked
                                    ? mode === 'r'
                                      ? '#10b981'
                                      : '#f59e0b'
                                    : '#0f172a',
                                  borderColor: isPicked
                                    ? mode === 'r'
                                      ? '#6ee7b7'
                                      : '#fde68a'
                                    : '#334155',
                                  color: isPicked ? '#020617' : '#cbd5e1',
                                }}>
                                {mode === 'r'
                                  ? `Polo r (${esNum.format(mCost)}M)`
                                  : `Polo K (${esNum.format(mCost)}M)`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Prerequisite & Lock Badges */}
                    {(mod.minEestTalent ||
                      mod.requiredCertLevel > 0 ||
                      mod.minAiEngIndex ||
                      (mod.prerequisiteModules &&
                        mod.prerequisiteModules.length > 0) ||
                      mod.requiresDobleLlave ||
                      mod.minMonth) && (
                      <div className="flex flex-wrap gap-1">
                        {mod.minEestTalent && (
                          <span
                            className="px-1.5 py-0.5 rounded border text-[9px] font-bold"
                            style={{
                              backgroundColor:
                                simState.talentAudit.eestTalentIndex >=
                                mod.minEestTalent
                                  ? '#064e3b'
                                  : '#451a03',
                              borderColor:
                                simState.talentAudit.eestTalentIndex >=
                                mod.minEestTalent
                                  ? '#34d399'
                                  : '#f59e0b',
                              color:
                                simState.talentAudit.eestTalentIndex >=
                                mod.minEestTalent
                                  ? '#a7f3d0'
                                  : '#fde68a',
                            }}>
                            EEST &gt;= {mod.minEestTalent}
                          </span>
                        )}
                        {mod.requiredCertLevel > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded border text-[9px] font-bold"
                            style={{
                              backgroundColor:
                                simState.talentAudit.auditorCertLevel >=
                                mod.requiredCertLevel
                                  ? '#064e3b'
                                  : '#451a03',
                              borderColor:
                                simState.talentAudit.auditorCertLevel >=
                                mod.requiredCertLevel
                                  ? '#34d399'
                                  : '#f59e0b',
                              color:
                                simState.talentAudit.auditorCertLevel >=
                                mod.requiredCertLevel
                                  ? '#a7f3d0'
                                  : '#fde68a',
                            }}>
                            Audit Nv &gt;= {mod.requiredCertLevel}
                          </span>
                        )}
                        {mod.minAiEngIndex && (
                          <span
                            className="px-1.5 py-0.5 rounded border text-[9px] font-bold"
                            style={{
                              backgroundColor:
                                simState.aiEngIndex >= mod.minAiEngIndex
                                  ? '#064e3b'
                                  : '#1e293b',
                              borderColor:
                                simState.aiEngIndex >= mod.minAiEngIndex
                                  ? '#34d399'
                                  : '#64748b',
                              color:
                                simState.aiEngIndex >= mod.minAiEngIndex
                                  ? '#a7f3d0'
                                  : '#cbd5e1',
                            }}>
                            IA &gt;= {mod.minAiEngIndex.toFixed(2)}×
                          </span>
                        )}
                        {mod.prerequisiteModules?.map((preId) => {
                          const preOk =
                            getAttachment(simState, preId)?.status === 'active';
                          return (
                            <span
                              key={preId}
                              className="px-1.5 py-0.5 rounded border text-[9px] font-bold"
                              style={{
                                backgroundColor: preOk ? '#064e3b' : '#4c0519',
                                borderColor: preOk ? '#34d399' : '#f43f5e',
                                color: preOk ? '#a7f3d0' : '#fecdd3',
                              }}>
                              Req: {preId}
                            </span>
                          );
                        })}
                        {mod.requiresDobleLlave && (
                          <span
                            className="px-1.5 py-0.5 rounded border text-[9px] font-extrabold"
                            style={{
                              backgroundColor: simState.dobleLlaveActive
                                ? '#064e3b'
                                : '#4c0519',
                              borderColor: simState.dobleLlaveActive
                                ? '#34d399'
                                : '#f43f5e',
                              color: simState.dobleLlaveActive
                                ? '#a7f3d0'
                                : '#fecdd3',
                            }}>
                            Doble Llave (M4.3-E3 + M5.3-PAL)
                          </span>
                        )}
                        {mod.minMonth && (
                          <span
                            className="px-1.5 py-0.5 rounded border text-[9px] font-bold"
                            style={{
                              backgroundColor:
                                absMonth >= mod.minMonth &&
                                (!mod.maxMonth || absMonth <= mod.maxMonth)
                                  ? '#064e3b'
                                  : '#1e293b',
                              borderColor:
                                absMonth >= mod.minMonth &&
                                (!mod.maxMonth || absMonth <= mod.maxMonth)
                                  ? '#34d399'
                                  : '#64748b',
                              color: '#e2e8f0',
                            }}>
                            Mes {mod.minMonth}
                            {mod.maxMonth ? `..${mod.maxMonth}` : '+'}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Financials & Metrics */}
                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                        <div className="text-slate-400 text-[9px]">
                          Aporte Mun. / CAPEX
                        </div>
                        <div className="font-extrabold text-amber-300">
                          {esNum.format(evalResult.municipalCost)} M CR
                        </div>
                        <div className="text-[9px] text-slate-300">
                          Total {esNum.format(mod.capexReal)} real (
                          {mod.privateAppSharePct}% APP)
                        </div>
                      </div>
                      <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                        <div className="text-slate-400 text-[9px]">
                          Flujo Neto / Plazo
                        </div>
                        <div
                          className={`font-extrabold ${
                            mod.monthlyNetNom >= 0
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                          }`}>
                          {mod.monthlyNetNom >= 0 ? '+' : ''}
                          {esNum.format(mod.monthlyNetNom)} M CR/m
                        </div>
                        <div className="text-[9px] text-slate-300">
                          {evalResult.effectiveBuildMonths}m obra · +
                          {esNum.format(mod.jobsDelta)} emp.
                        </div>
                      </div>
                    </div>

                    {/* 2nd & 3rd Order Details */}
                    <div
                      className="p-1.5 rounded border space-y-1 text-[10px] leading-snug"
                      style={SUB_BOX_STYLE}>
                      <div>
                        <span className="font-bold text-cyan-300">
                          2.º Orden:{' '}
                        </span>
                        <span className="text-slate-200">
                          {mod.output2ndOrder}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-emerald-300">
                          3.er Orden:{' '}
                        </span>
                        <span className="text-slate-200">
                          {mod.downstream3rdOrder}
                        </span>
                      </div>
                      <div className="text-[9px] text-slate-400">
                        <strong className="text-amber-200">Resguardo:</strong>{' '}
                        {mod.safeguardNote}
                      </div>
                    </div>

                    {/* Blocking Reasons */}
                    {!attachment &&
                      !evalResult.canAttach &&
                      evalResult.reasons.length > 0 && (
                        <div
                          className="p-1.5 rounded border text-[10px] text-amber-200 space-y-0.5"
                          style={{
                            backgroundColor: '#2a1205',
                            borderColor: '#f59e0b',
                          }}>
                          {evalResult.reasons.map((r, i) => (
                            <div
                              key={i}
                              className="flex items-start gap-1 leading-snug">
                              <Lock size={10} className="shrink-0 mt-0.5" />
                              <span>{r}</span>
                            </div>
                          ))}
                        </div>
                      )}

                    {/* Action Row */}
                    <div className="flex items-center gap-1.5">
                      {attachment ? (
                        <button
                          type="button"
                          onClick={() =>
                            onJumpToCoords(
                              attachment.placedGx,
                              attachment.placedGz,
                              21,
                            )
                          }
                          className="w-full py-1.5 rounded font-extrabold text-[11px] border transition-colors"
                          style={{
                            backgroundColor: '#0e7490',
                            borderColor: '#67e8f9',
                            color: '#ecfeff',
                          }}>
                          Ver Módulo en 3D ({attachment.placedGx},
                          {attachment.placedGz})
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!evalResult.canAttach}
                          onClick={() =>
                            onAttachModule(
                              mod.id,
                              chosenDual,
                              mod.id === 'M7.2-TER'
                                ? [
                                    THERMAL_RECOMMENDED_COORDS[0],
                                    THERMAL_RECOMMENDED_COORDS[1],
                                  ]
                                : undefined,
                            )
                          }
                          className="w-full py-1.5 rounded font-extrabold text-[11px] border transition-colors"
                          style={{
                            backgroundColor: evalResult.canAttach
                              ? '#22d3ee'
                              : '#1e293b',
                            borderColor: evalResult.canAttach
                              ? '#a5f3fc'
                              : '#334155',
                            color: evalResult.canAttach ? '#020617' : '#94a3b8',
                            cursor: evalResult.canAttach
                              ? 'pointer'
                              : 'not-allowed',
                          }}>
                          {evalResult.canAttach
                            ? `Acoplar Módulo (${esNum.format(evalResult.municipalCost)} M CR)`
                            : 'Requisitos pendientes'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Collapsible Sub-section: 8 Base 1st-Order Synergies */}
            <div
              className="rounded-lg border overflow-hidden"
              style={CARD_STYLE}>
              <button
                type="button"
                onClick={() => setShowBaseSynergies((v) => !v)}
                className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left font-extrabold text-[11px] text-cyan-200"
                style={{backgroundColor: '#083344'}}>
                <span className="flex items-center gap-1.5">
                  <Zap size={13} className="text-cyan-300 shrink-0" />
                  Sinergias Base de 1.er Orden ({unlockedSynergyCount}/8)
                </span>
                {showBaseSynergies ? (
                  <ChevronUp size={14} />
                ) : (
                  <ChevronDown size={14} />
                )}
              </button>

              {showBaseSynergies && (
                <div className="p-2 space-y-2">
                  {simState.synergies.map((syn) => {
                    const canAfford = simState.treasury >= syn.cost;
                    const badgeStyle: React.CSSProperties =
                      syn.ncaCategory === 1
                        ? {
                            backgroundColor: '#0c4a6e',
                            borderColor: '#38bdf8',
                            color: '#bae6fd',
                          }
                        : syn.ncaCategory === 2
                          ? {
                              backgroundColor: '#451a03',
                              borderColor: '#fbbf24',
                              color: '#fde68a',
                            }
                          : {
                              backgroundColor: '#4c0519',
                              borderColor: '#fb7185',
                              color: '#fecdd3',
                            };
                    return (
                      <div
                        key={syn.id}
                        className="p-2 rounded-lg border"
                        style={{
                          backgroundColor: syn.unlocked ? '#083344' : '#020617',
                          borderColor: syn.unlocked ? '#22d3ee' : '#334155',
                        }}>
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-white leading-snug text-[11px]">
                              {syn.number}. {syn.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              <span
                                className="px-1.5 py-0.5 rounded border text-[9px] font-extrabold"
                                style={badgeStyle}>
                                NCA Cat. {syn.ncaCategory}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded border text-[9px] font-bold text-slate-100"
                                style={SUB_BOX_STYLE}>
                                COUT: {syn.allowedCoutZones.join(', ')}
                              </span>
                            </div>
                            <div className="text-[10px] text-cyan-300 mt-1 font-semibold">
                              {syn.chainLabel}
                            </div>
                            <div className="text-[10px] text-emerald-300 mt-0.5 font-semibold">
                              +{esNum.format(syn.monthlyIncome)} M CR/mes · +
                              {esNum.format(syn.jobs)} empleos
                            </div>
                            <div className="text-[10px] text-slate-200 mt-0.5">
                              {syn.specialEffect}
                            </div>
                          </div>
                          {syn.unlocked ? (
                            <button
                              type="button"
                              onClick={() => onJumpToCoords(syn.gx, syn.gz, 22)}
                              className="px-2 py-1 rounded text-[10px] font-extrabold shrink-0 border"
                              style={{
                                backgroundColor: '#0e7490',
                                borderColor: '#67e8f9',
                                color: '#ecfeff',
                              }}>
                              Ver 3D
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => onUnlockSynergy(syn.id)}
                              className="px-2 py-1.5 rounded font-extrabold text-[10px] shrink-0 border"
                              style={{
                                backgroundColor: canAfford
                                  ? '#22d3ee'
                                  : '#1e293b',
                                borderColor: canAfford ? '#a5f3fc' : '#334155',
                                color: canAfford ? '#020617' : '#94a3b8',
                                cursor: canAfford ? 'pointer' : 'not-allowed',
                              }}>
                              {esNum.format(syn.cost)}M
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== TAB 2: TERRITORIO ==================== */}
        {activeTab === 'territorio' && (
          <>
            {/* Live Contract 1: COOSPRAL (WaterServiceState) */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={{
                backgroundColor: '#0f172a',
                borderColor:
                  simState.waterService.coospralNetworkStressPct >= 70
                    ? '#f43f5e'
                    : '#0ea5e9',
              }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-extrabold text-sky-300 text-xs">
                  <Droplets size={14} className="shrink-0" />
                  <span>COOSPRAL · Agua y Saneamiento</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onJumpToCoords(54, 35, 22)}
                    className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                    style={{
                      backgroundColor: '#1e293b',
                      borderColor: '#475569',
                      color: '#e2e8f0',
                    }}>
                    3D
                  </button>
                  <button
                    type="button"
                    onClick={() => openAnchorSlots('coospral_water')}
                    className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border"
                    style={{
                      backgroundColor: '#0369a1',
                      borderColor: '#7dd3fc',
                      color: '#ffffff',
                    }}>
                    Slots MC.*
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Capacidad Potable:</span>{' '}
                  <strong className="text-white">
                    {esNum.format(
                      Math.round(simState.waterService.waterSupplyCapacityM3Day),
                    )}{' '}
                    m³/d
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Trat. Cloacal:</span>{' '}
                  <strong className="text-emerald-300">
                    {Math.round(simState.waterService.wastewaterTreatmentPct)}%
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Agua Regenerada:</span>{' '}
                  <strong className="text-cyan-300">
                    {esNum.format(
                      Math.round(simState.waterService.reclaimedWaterM3Day),
                    )}{' '}
                    m³/d
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Estrés Red / Alivio:</span>{' '}
                  <strong
                    className={
                      simState.waterService.coospralNetworkStressPct >= 70
                        ? 'text-rose-400'
                        : simState.waterService.coospralNetworkStressPct >= 45
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }>
                    {Math.round(simState.waterService.coospralNetworkStressPct)}%
                  </strong>{' '}
                  <span className="text-sky-300">
                    (+{Math.round(simState.waterService.coolingReliefMW)} MW)
                  </span>
                </div>
              </div>
            </div>

            {/* Live Contract 2: EEST N° 1/2/3 + Gaeto + UTN (TalentAuditState) */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#a855f7',
              }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-extrabold text-purple-300 text-xs">
                  <GraduationCap size={14} className="shrink-0" />
                  <span>EEST N° 1/2/3 + Gaeto + UTN</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAnchorSlots('eest_campus', true)}
                  className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border shrink-0"
                  style={{
                    backgroundColor: '#6b21a8',
                    borderColor: '#d8b4fe',
                    color: '#ffffff',
                  }}>
                  Slots M4.*
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Talento EEST:</span>{' '}
                  <strong className="text-purple-200">
                    {Math.round(simState.talentAudit.eestTalentIndex)}/100
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Cobertura Skill:</span>{' '}
                  <strong
                    className={
                      simState.talentAudit.humanSkillCoveragePct < 60
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }>
                    {Math.round(simState.talentAudit.humanSkillCoveragePct)}%
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Auditoría SCADA:</span>{' '}
                  <strong className="text-amber-300">
                    Nivel {simState.talentAudit.auditorCertLevel}/3
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Reprogramados:</span>{' '}
                  <strong className="text-cyan-300">
                    {simState.talentAudit.reprogrammedLegacyCount}
                  </strong>
                </div>
              </div>
            </div>

            {/* Live Contract 3: Geoparque & Resguardo A° Las Hermanas (GeoparkThermalState) */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={{
                backgroundColor:
                  !simState.geoparkThermal.campingHermanasBufferOk ||
                  simState.thermalClosed
                    ? '#3b0a18'
                    : '#0f172a',
                borderColor:
                  !simState.geoparkThermal.campingHermanasBufferOk ||
                  simState.thermalClosed
                    ? '#f43f5e'
                    : '#14b8a6',
              }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-extrabold text-teal-300 text-xs">
                  <Trees size={14} className="shrink-0" />
                  <span>Geoparque & A° Las Hermanas</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAnchorSlots('geopark_thermal', true)}
                  className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border shrink-0"
                  style={{
                    backgroundColor: '#0f766e',
                    borderColor: '#5eead4',
                    color: '#ffffff',
                  }}>
                  Slots M7.*
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Visitantes Geop.:</span>{' '}
                  <strong className="text-teal-200">
                    {Math.round(simState.geoparkThermal.geoparkVisitorIndex)}/100
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Barrancas PA:</span>{' '}
                  <strong className="text-emerald-300">
                    {Math.round(
                      simState.geoparkThermal.barrancaConservationPct,
                    )}
                    %
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">ΔT Térmico:</span>{' '}
                  <strong
                    className={
                      simState.geoparkThermal.thermalEffluentDeltaC > 0.5
                        ? 'text-rose-400'
                        : 'text-emerald-300'
                    }>
                    {simState.geoparkThermal.thermalEffluentDeltaC
                      .toFixed(2)
                      .replace('.', ',')}{' '}
                    °C
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Aforo Hermanas:</span>{' '}
                  <strong
                    className={
                      simState.geoparkThermal.lasHermanasCarryingCapPct > 100
                        ? 'text-rose-400'
                        : simState.geoparkThermal.lasHermanasCarryingCapPct > 85
                          ? 'text-amber-300'
                          : 'text-sky-300'
                    }>
                    {Math.round(
                      simState.geoparkThermal.lasHermanasCarryingCapPct,
                    )}
                    %
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] pt-0.5">
                <span
                  className={
                    simState.geoparkThermal.campingHermanasBufferOk &&
                    !simState.thermalClosed
                      ? 'text-emerald-300 font-bold'
                      : 'text-rose-300 font-extrabold'
                  }>
                  {simState.thermalClosed
                    ? '⛔ Complejo Termal CLAUSURADO'
                    : simState.geoparkThermal.campingHermanasBufferOk
                      ? '✓ Buffer Camping Club Independiente intacto'
                      : '⚠ Buffer A° Las Hermanas vulnerado'}
                </span>
                {simState.geoparkThermal.paInfractionCount > 0 && (
                  <span className="text-rose-300 font-bold">
                    Infracciones PA: {simState.geoparkThermal.paInfractionCount}
                  </span>
                )}
              </div>
            </div>

            {/* Localidades (5) y Parajes (5) */}
            <div
              className="p-2 rounded-lg border space-y-1.5"
              style={CARD_STYLE}>
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                Localidades (5) y Parajes (5)
              </div>
              <div className="flex flex-wrap gap-1">
                {simState.localities.map((loc) => {
                  const isSel = selectedLoc.id === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => {
                        onSelectLocality(loc.id);
                        onJumpToCoords(loc.gx, loc.gz, 28);
                      }}
                      className="px-2 py-1 rounded text-[11px] font-semibold border transition-colors"
                      style={{
                        backgroundColor: isSel ? '#0369a1' : '#1e293b',
                        borderColor: isSel ? '#7dd3fc' : '#475569',
                        color: isSel ? '#ffffff' : '#e2e8f0',
                      }}>
                      {loc.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Parcela COUT Inspector & HCD Rezoning Proposal Card */}
            {selectedTile &&
              selectedTile.coutZone &&
              (() => {
                const currentZone = selectedTile.coutZone;
                const currentDef = COUT_ZONE_DEFS[currentZone];
                const isException = Boolean(
                  selectedTile.building?.coutException,
                );
                const effectiveTarget =
                  targetCoutZone === currentZone
                    ? COUT_ZONE_ORDER.find((z) => z !== currentZone) ?? 'C'
                    : targetCoutZone;
                const {votes, blockShifts} = estimateRezoningVotes(
                  simState.hcdBlocks,
                  currentZone,
                  effectiveTarget,
                );
                const willRegularize = Boolean(
                  selectedTile.building?.coutException &&
                    getBuildToolDef(
                      selectedTile.building.kind,
                    ).allowedCoutZones.includes(effectiveTarget),
                );
                const canAfford = simState.treasury >= REZONING_COST;
                const parcelSubject = selectedTile.landmark
                  ? selectedTile.landmark.name
                  : selectedTile.building
                    ? selectedTile.building.label
                    : 'Parcela libre';

                return (
                  <div
                    className="p-2.5 rounded-lg border space-y-2"
                    style={{
                      backgroundColor: isException ? '#2a1205' : '#0f172a',
                      borderColor: isException ? '#f97316' : '#f59e0b',
                    }}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="inline-block w-3 h-3 rounded-sm border border-white shrink-0"
                          style={{backgroundColor: currentDef.color}}
                        />
                        <span className="font-extrabold text-amber-300 text-xs">
                          Parcela COUT ({selectedTile.gx},{selectedTile.gz})
                        </span>
                      </div>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-extrabold border shrink-0"
                        style={{
                          backgroundColor: isException
                            ? '#7c2d12'
                            : '#064e3b',
                          borderColor: isException ? '#fb923c' : '#34d399',
                          color: isException ? '#fed7aa' : '#a7f3d0',
                        }}>
                        {isException ? '⚠ Excepción' : '✓ En Norma'}
                      </span>
                    </div>

                    <div className="text-[11px] space-y-0.5 text-slate-100">
                      <div>
                        <span className="text-slate-300">Zona actual:</span>{' '}
                        <strong className="text-white">
                          {currentDef.code} — {currentDef.name}
                        </strong>
                      </div>
                      <div className="flex flex-wrap justify-between gap-x-2 text-[10px] text-slate-200">
                        <span>
                          FOS: <strong>{currentDef.fos}</strong> · FOT:{' '}
                          <strong>{currentDef.fot}</strong>
                        </span>
                        <span className="text-sky-300 font-semibold">
                          {parcelSubject}
                        </span>
                      </div>
                    </div>

                    {/* Target Zone Selector for HCD Rezoning */}
                    <div
                      className="pt-1.5 border-t space-y-1.5"
                      style={{borderTopColor: '#334155'}}>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="uppercase tracking-wider font-bold text-slate-300">
                          Proponer Rezonificación al HCD
                        </span>
                        <span className="text-amber-300 font-extrabold">
                          {esNum.format(REZONING_COST)} M CR
                        </span>
                      </div>

                      <div className="grid grid-cols-6 gap-1">
                        {COUT_ZONE_ORDER.map((zCode) => {
                          const zDef = COUT_ZONE_DEFS[zCode];
                          const isCurrent = zCode === currentZone;
                          const isPicked = zCode === effectiveTarget;
                          return (
                            <button
                              key={zCode}
                              type="button"
                              disabled={isCurrent}
                              onClick={() => setTargetCoutZone(zCode)}
                              title={`${zDef.code} — ${zDef.name}`}
                              className="py-1 rounded text-[10px] font-extrabold border transition-colors"
                              style={{
                                backgroundColor: isCurrent
                                  ? '#020617'
                                  : isPicked
                                    ? '#fbbf24'
                                    : '#1e293b',
                                borderColor: isCurrent
                                  ? '#1e293b'
                                  : isPicked
                                    ? '#fef08a'
                                    : '#475569',
                                color: isCurrent
                                  ? '#64748b'
                                  : isPicked
                                    ? '#020617'
                                    : '#f8fafc',
                                cursor: isCurrent ? 'not-allowed' : 'pointer',
                              }}>
                              {zCode}
                            </button>
                          );
                        })}
                      </div>

                      <div
                        className="text-[10px] space-y-0.5 p-1.5 rounded border"
                        style={SUB_BOX_STYLE}>
                        <div className="flex flex-wrap justify-between items-center gap-1">
                          <span className="text-slate-200">
                            {currentZone} {'->'}{' '}
                            <strong className="text-white">
                              {effectiveTarget}
                            </strong>{' '}
                            ({COUT_ZONE_DEFS[effectiveTarget].shortName})
                          </span>
                          <span
                            className={`font-extrabold ${
                              votes >= 9 ? 'text-emerald-400' : 'text-rose-400'
                            }`}>
                            {votes}/16 votos{' '}
                            {votes >= 9 ? '(Mayoría)' : '(Insuf.)'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-300 flex flex-wrap gap-x-2">
                          {blockShifts.comercial !== 0 && (
                            <span>
                              Comercial:{' '}
                              <strong
                                className={
                                  blockShifts.comercial > 0
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }>
                                {blockShifts.comercial > 0 ? '+' : ''}
                                {blockShifts.comercial}
                              </strong>
                            </span>
                          )}
                          {blockShifts.laboral !== 0 && (
                            <span>
                              Laboral/Amb:{' '}
                              <strong
                                className={
                                  blockShifts.laboral > 0
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }>
                                {blockShifts.laboral > 0 ? '+' : ''}
                                {blockShifts.laboral}
                              </strong>
                            </span>
                          )}
                          {blockShifts.vecinal !== 0 && (
                            <span>
                              Vecinal:{' '}
                              <strong
                                className={
                                  blockShifts.vecinal > 0
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }>
                                {blockShifts.vecinal > 0 ? '+' : ''}
                                {blockShifts.vecinal}
                              </strong>
                            </span>
                          )}
                        </div>
                        {willRegularize && (
                          <div className="text-[10px] font-bold text-emerald-300">
                            ✓ Regulariza automáticamente la obra (-4% riesgo)
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() =>
                          onProposeRezoning(
                            selectedTile.gx,
                            selectedTile.gz,
                            effectiveTarget,
                          )
                        }
                        className="w-full py-1.5 rounded font-extrabold text-[11px] transition-colors border"
                        style={{
                          backgroundColor: canAfford ? '#0ea5e9' : '#1e293b',
                          borderColor: canAfford ? '#7dd3fc' : '#334155',
                          color: canAfford ? '#020617' : '#94a3b8',
                          cursor: canAfford ? 'pointer' : 'not-allowed',
                        }}>
                        Enviar Rezonificación al HCD (
                        {esNum.format(REZONING_COST)} M CR)
                      </button>
                    </div>
                  </div>
                );
              })()}

            {/* Selected Locality Card */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={CARD_STYLE}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-amber-300">
                    {selectedLoc.name}
                  </h3>
                  <span className="text-[10px] uppercase text-slate-300 font-semibold">
                    {selectedLoc.category === 'localidad'
                      ? 'Localidad Principal'
                      : 'Paraje Rural'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onJumpToCoords(selectedLoc.gx, selectedLoc.gz, 22)
                  }
                  className="px-2 py-1 rounded text-[10px] font-extrabold border shrink-0"
                  style={{
                    backgroundColor: '#075985',
                    borderColor: '#38bdf8',
                    color: '#e0f2fe',
                  }}>
                  Centrar 3D
                </button>
              </div>
              <p className="text-[11px] text-slate-200 leading-snug">
                {selectedLoc.summary}
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-300">Población:</span>{' '}
                  <strong className="text-white">
                    {esNum.format(selectedLoc.population)}
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-300">Empleo:</span>{' '}
                  <strong className="text-emerald-300">
                    {esNum.format(selectedLoc.employment)}
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-300">Satisfacción:</span>{' '}
                  <strong className="text-sky-300">
                    {Math.round(selectedLoc.satisfaction)}%
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-300">Estado Vial:</span>{' '}
                  <strong className="text-amber-300">
                    {Math.round(selectedLoc.roadCondition)}%
                  </strong>
                </div>
              </div>
            </div>

            {/* Local Works */}
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                Obras Locales de {selectedLoc.name}
              </div>
              {selectedLoc.works.map((w) => {
                const canAfford = simState.treasury >= w.cost;
                return (
                  <div
                    key={w.id}
                    className="p-2.5 rounded-lg border"
                    style={{
                      backgroundColor: w.completed ? '#052e22' : '#0f172a',
                      borderColor: w.completed ? '#10b981' : '#334155',
                    }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-white">{w.name}</div>
                        <div className="text-[11px] text-slate-200 mt-0.5 leading-snug">
                          {w.description}
                        </div>
                        <div className="text-[10px] text-emerald-300 mt-0.5 font-semibold">
                          {w.effectsSummary}
                        </div>
                        <div className="text-[10px] text-rose-300 mt-0.5">
                          Mantenimiento recurrente: -
                          {esNum.format(w.maintenance)} M CR/mes
                        </div>
                      </div>
                      {w.completed ? (
                        <button
                          type="button"
                          onClick={() => onJumpToCoords(w.gx, w.gz, 22)}
                          className="px-2 py-1 rounded text-[10px] font-extrabold border shrink-0"
                          style={{
                            backgroundColor: '#065f46',
                            borderColor: '#34d399',
                            color: '#d1fae5',
                          }}>
                          Ver 3D
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onExecuteWork(selectedLoc.id, w.id)}
                          className="px-2.5 py-1.5 rounded font-extrabold text-[11px] shrink-0 border"
                          style={{
                            backgroundColor: canAfford ? '#fbbf24' : '#1e293b',
                            borderColor: canAfford ? '#fde68a' : '#334155',
                            color: canAfford ? '#020617' : '#94a3b8',
                            cursor: canAfford ? 'pointer' : 'not-allowed',
                          }}>
                          {esNum.format(w.cost)} M CR
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ==================== TAB 3: PRESUPUESTO ==================== */}
        {activeTab === 'presupuesto' && (
          <>
            {/* Summary Balance + Fondo Soberano */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={CARD_STYLE}>
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-200 font-bold">
                  Balance Mensual Estimado
                </span>
                <span
                  className={`font-extrabold text-sm ${
                    simState.budget.netBalance >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}>
                  {simState.budget.netBalance >= 0 ? '+' : ''}
                  {esNum.format(simState.budget.netBalance)} M CR
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <div
                  className="p-1.5 rounded border"
                  style={{
                    backgroundColor: '#052e22',
                    borderColor: '#10b981',
                  }}>
                  <div className="text-[9px] text-emerald-300 font-semibold">
                    Ingresos
                  </div>
                  <div className="font-extrabold text-white text-[11px]">
                    +{esNum.format(simState.budget.totalIncome)}
                  </div>
                </div>
                <div
                  className="p-1.5 rounded border"
                  style={{
                    backgroundColor: '#3b0a18',
                    borderColor: '#f43f5e',
                  }}>
                  <div className="text-[9px] text-rose-300 font-semibold">
                    Egresos
                  </div>
                  <div className="font-extrabold text-white text-[11px]">
                    -{esNum.format(simState.budget.totalExpense)}
                  </div>
                </div>
                <div
                  className="p-1.5 rounded border"
                  style={{
                    backgroundColor: '#172554',
                    borderColor: '#38bdf8',
                  }}>
                  <div className="text-[9px] text-sky-300 font-semibold">
                    Fondo Soberano
                  </div>
                  <div className="font-extrabold text-amber-300 text-[11px]">
                    {esNum.format(Math.round(simState.sovereignFund))} M
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-slate-300 space-y-0.5">
                <div className="flex justify-between gap-2">
                  <span>
                    Acería del Norte ({simState.budget.steelworksSharePct}%):
                  </span>
                  <span className="text-white font-semibold">
                    {esNum.format(simState.budget.steelworksIncome)} M CR
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Puerto / Frigorífico / Maderera / Parque:</span>
                  <span className="text-white font-semibold">
                    {esNum.format(
                      simState.budget.portIncome +
                        simState.budget.meatIncome +
                        simState.budget.woodIncome +
                        simState.budget.parkCoopIncome,
                    )}{' '}
                    M CR
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Módulos SimCity 5 (2.º/3.er Orden):</span>
                  <span className="text-amber-300 font-bold">
                    {simState.budget.modularIncome >= 0 ? '+' : ''}
                    {esNum.format(simState.budget.modularIncome)} M CR
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Sinergias Base (1.er Orden) y Obras:</span>
                  <span className="text-cyan-300 font-semibold">
                    +
                    {esNum.format(
                      simState.budget.synergiesIncome +
                        simState.budget.builtBuildingsIncome,
                    )}{' '}
                    M CR
                  </span>
                </div>
                {simState.budget.sovereignFundInflow > 0 && (
                  <div className="flex justify-between gap-2">
                    <span>Aporte Mensual Fondo Soberano (M5.3):</span>
                    <span className="text-sky-300 font-bold">
                      +{esNum.format(simState.budget.sovereignFundInflow)} M CR
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span>Tasas + Coparticipación Provincial:</span>
                  <span className="text-white font-semibold">
                    {esNum.format(
                      simState.budget.commerceIncome +
                        simState.budget.tsuIncome +
                        simState.budget.ruralRoadIncome +
                        simState.budget.truckWeightIncome +
                        simState.budget.coparticipationIncome,
                    )}{' '}
                    M CR
                  </span>
                </div>
                <div
                  className="flex justify-between gap-2 border-t pt-1"
                  style={{borderTopColor: '#334155'}}>
                  <span>
                    Planta Municipal ({esNum.format(totalStaff)} cargos):
                  </span>
                  <span className="text-rose-300 font-semibold">
                    -{esNum.format(simState.budget.payrollExpense)} M CR
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Servicios (Urbano/Vial/Hospital/Obras):</span>
                  <span className="text-rose-300 font-semibold">
                    -
                    {esNum.format(
                      simState.budget.urbanMaintExpense +
                        simState.budget.ruralMaintExpense +
                        simState.budget.hospitalExpense +
                        simState.budget.localWorksMaintExpense +
                        simState.budget.builtMaintExpense,
                    )}{' '}
                    M CR
                  </span>
                </div>
                {simState.budget.debtInterestExpense > 0 && (
                  <div className="flex justify-between gap-2">
                    <span>Intereses Deuda Flotante:</span>
                    <span className="text-rose-400 font-bold">
                      -{esNum.format(simState.budget.debtInterestExpense)} M CR
                    </span>
                  </div>
                )}
              </div>

              {/* Visual SVG Budget Sparkline + Income/Expense Bars */}
              {simState.treasuryHistory.length > 1 &&
                (() => {
                  const hist = simState.treasuryHistory.slice(-10);
                  const maxCash = Math.max(
                    1000,
                    ...hist.map((h) => h.treasury),
                  );
                  const maxFlow = Math.max(
                    1000,
                    ...hist.map((h) => Math.max(h.income, h.expense)),
                  );
                  const chartW = 290;
                  const chartH = 74;
                  const cashPts = hist
                    .map((h, i) => {
                      const x =
                        hist.length === 1
                          ? chartW / 2
                          : 14 + (i / (hist.length - 1)) * (chartW - 28);
                      const y =
                        chartH - 10 - (h.treasury / maxCash) * (chartH - 22);
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ');
                  const barSlot = (chartW - 20) / Math.max(1, hist.length);
                  return (
                    <div
                      className="pt-2 border-t space-y-1"
                      style={{borderTopColor: '#334155'}}>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                        <span className="font-bold uppercase tracking-wider text-slate-300">
                          Caja / Ingresos vs. Egresos
                        </span>
                        <span className="flex items-center gap-2 text-[9px]">
                          <span className="text-amber-300 font-bold">
                            ― Caja
                          </span>
                          <span className="text-emerald-400 font-bold">
                            ■ Ing.
                          </span>
                          <span className="text-rose-400 font-bold">
                            ■ Egr.
                          </span>
                        </span>
                      </div>
                      <svg
                        viewBox={`0 0 ${chartW} ${chartH}`}
                        className="w-full h-[74px] rounded border"
                        style={SUB_BOX_STYLE}>
                        {hist.map((h, i) => {
                          const bx = 10 + i * barSlot;
                          const incH = (h.income / maxFlow) * (chartH - 20);
                          const expH = (h.expense / maxFlow) * (chartH - 20);
                          const bw = Math.max(3, barSlot * 0.34);
                          return (
                            <g key={`${h.monthLabel}_bar_${i}`}>
                              <rect
                                x={bx}
                                y={chartH - 8 - incH}
                                width={bw}
                                height={Math.max(1, incH)}
                                fill="#10b981"
                                opacity={0.55}
                              />
                              <rect
                                x={bx + bw + 1}
                                y={chartH - 8 - expH}
                                width={bw}
                                height={Math.max(1, expH)}
                                fill="#f43f5e"
                                opacity={0.55}
                              />
                            </g>
                          );
                        })}
                        <polyline
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth={2.2}
                          strokeLinejoin="round"
                          points={cashPts}
                        />
                        {hist.map((h, i) => {
                          const x =
                            hist.length === 1
                              ? chartW / 2
                              : 14 + (i / (hist.length - 1)) * (chartW - 28);
                          const y =
                            chartH -
                            10 -
                            (h.treasury / maxCash) * (chartH - 22);
                          return (
                            <circle
                              key={`${h.monthLabel}_dot_${i}`}
                              cx={x}
                              cy={y}
                              r={2.5}
                              fill="#fde68a"
                            />
                          );
                        })}
                      </svg>
                    </div>
                  );
                })()}
            </div>

            {/* Streamlined Política de Servicios y Planta (3 Preset Stances) */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={CARD_STYLE}>
              <div className="flex flex-wrap justify-between items-center gap-1">
                <span className="font-bold text-emerald-300 text-[11px]">
                  Política de Servicios y Planta
                </span>
                <span className="text-[10px] text-slate-200">
                  {esNum.format(totalStaff)} cargos · Gremio{' '}
                  <strong>{simState.unionMood}%</strong>
                </span>
              </div>
              <div className="space-y-1.5">
                {POLICY_STANCE_STYLES.map((st) => {
                  const def = POLICY_STANCE_DEFS[st.id];
                  const isActive = simState.policyStance === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onChangePolicyStance(st.id)}
                      className="w-full p-2 rounded-lg border text-left transition-colors"
                      style={{
                        backgroundColor: isActive ? st.bgActive : '#020617',
                        borderColor: isActive ? st.accent : '#334155',
                      }}>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-extrabold text-[11px]"
                          style={{color: isActive ? st.accent : '#f8fafc'}}>
                          {isActive ? '● ' : ''}
                          {def.label}
                        </span>
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded border"
                          style={{
                            backgroundColor: '#0f172a',
                            borderColor: isActive ? st.accent : '#334155',
                            color: isActive ? st.accent : '#94a3b8',
                          }}>
                          {st.tagline}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                        {def.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Industrial Fiscal Regime */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={CARD_STYLE}>
              <div className="font-bold text-amber-300 text-[11px]">
                Régimen Fiscal Grandes Industrias
              </div>
              {simState.steelworksInjunctionMonths > 0 && (
                <div
                  className="p-1.5 rounded border text-rose-100 text-[10px]"
                  style={{
                    backgroundColor: '#4c0519',
                    borderColor: '#f43f5e',
                  }}>
                  Medida Cautelar Judicial activa (
                  {simState.steelworksInjunctionMonths} meses restantes): aporte
                  siderúrgico reducido a 260 M CR.
                </div>
              )}
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['acuerdo', 'Acuerdo', 'Estable'],
                    ['promocion', 'Promoción', '-15% / +Empleo'],
                    ['presion', 'Presión', '+42% / Riesgo'],
                  ] as const
                ).map(([id, label, sub]) => {
                  const isActive = simState.fiscalRegime === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeFiscalRegime(id)}
                      className="p-1.5 rounded border text-center transition-colors"
                      style={{
                        backgroundColor: isActive ? '#0ea5e9' : '#020617',
                        borderColor: isActive ? '#7dd3fc' : '#334155',
                        color: isActive ? '#020617' : '#e2e8f0',
                      }}>
                      <div className="text-[11px] font-bold">{label}</div>
                      <div className="text-[9px] font-semibold">{sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Collapsible Advanced Fine-Tuning */}
            <div
              className="rounded-lg border overflow-hidden"
              style={CARD_STYLE}>
              <button
                type="button"
                onClick={() => setShowAdvancedBudget((v) => !v)}
                className="w-full px-2.5 py-2 flex items-center justify-between gap-2 text-left font-bold text-[11px] text-slate-200"
                style={{backgroundColor: '#0b1224'}}>
                <span>Ajuste Fino de Tasas y Partidas (Opcional)</span>
                {showAdvancedBudget ? (
                  <ChevronUp size={14} />
                ) : (
                  <ChevronDown size={14} />
                )}
              </button>
              {showAdvancedBudget && (
                <div className="p-2.5 space-y-2.5">
                  <div className="space-y-1.5">
                    <div className="font-bold text-sky-300 text-[10px] uppercase">
                      Tasas Municipales
                    </div>
                    {(
                      [
                        ['rateCommerce', 'Comercio SIATSEH', 0.8, 1.3],
                        ['rateTsu', 'TSU Vecinos', 0.8, 1.3],
                        ['rateRuralRoad', 'Red Vial Rural', 0.8, 1.3],
                        ['rateTruckWeight', 'Pesos Camiones', 0.7, 1.4],
                      ] as const
                    ).map(([key, label, min, max]) => (
                      <div key={key} className="space-y-0.5">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-200">{label}</span>
                          <span className="font-mono font-bold text-amber-300">
                            {simState[key].toFixed(2)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={0.05}
                          value={simState[key]}
                          onChange={(e) =>
                            onChangeRate(key, parseFloat(e.target.value))
                          }
                          className="w-full accent-sky-400"
                        />
                      </div>
                    ))}
                  </div>
                  <div
                    className="pt-2 border-t space-y-1.5"
                    style={{borderTopColor: '#334155'}}>
                    <div className="font-bold text-emerald-300 text-[10px] uppercase">
                      Partidas Manuales
                    </div>
                    {(
                      [
                        ['urbanMaintBudget', 'Mant. Urbano (M CR)', 250, 750, 20],
                        ['ruralMaintBudget', 'Red Vial Rural (M CR)', 160, 600, 20],
                        [
                          'hospitalSuppliesBudget',
                          'Insumos Hospital (M CR)',
                          200,
                          620,
                          20,
                        ],
                        ['staffAdmin', 'Admin. Central (cargos)', 320, 560, 6],
                        ['staffHospital', 'Hospital Regional (cargos)', 280, 500, 5],
                        ['staffTemp', 'Cargos Temporarios', 20, 140, 5],
                      ] as const
                    ).map(([key, label, min, max, step]) => (
                      <div key={key} className="space-y-0.5">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-200">{label}</span>
                          <span className="font-mono font-bold text-emerald-300">
                            {esNum.format(simState[key])}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          step={step}
                          value={simState[key]}
                          onChange={(e) =>
                            onChangeBudgetField(
                              key,
                              parseInt(e.target.value, 10),
                            )
                          }
                          className="w-full accent-emerald-400"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== TAB 4: HCD / DOBLE LLAVE ==================== */}
        {activeTab === 'hcd' && (
          <>
            {simState.pendingExpediente && (
              <button
                type="button"
                onClick={onOpenExpediente}
                className="w-full p-2.5 rounded-lg border text-left"
                style={{
                  backgroundColor: '#451a03',
                  borderColor: '#fbbf24',
                }}>
                <div className="text-[10px] uppercase font-bold text-amber-300">
                  Expediente Pendiente en Mesa
                </div>
                <div className="font-bold text-white text-xs mt-0.5">
                  {simState.pendingExpediente.title}
                </div>
              </button>
            )}

            {/* Doble Llave Multiescalar Card */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: simState.dobleLlaveActive
                  ? '#052e22'
                  : '#0f172a',
                borderColor: simState.dobleLlaveActive ? '#10b981' : '#a855f7',
              }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-extrabold text-xs text-purple-200">
                  <ShieldCheck size={14} className="shrink-0 text-emerald-300" />
                  <span>Doble Llave Multiescalar</span>
                </div>
                <span
                  className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border"
                  style={{
                    backgroundColor: simState.dobleLlaveActive
                      ? '#065f46'
                      : '#451a03',
                    borderColor: simState.dobleLlaveActive
                      ? '#34d399'
                      : '#fbbf24',
                    color: simState.dobleLlaveActive ? '#d1fae5' : '#fde68a',
                  }}>
                  {simState.dobleLlaveActive ? '✓ ACTIVA' : '🔒 INACTIVA'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => openAnchorSlots('eest_campus')}
                  className="p-1.5 rounded border text-left"
                  style={SUB_BOX_STYLE}>
                  <div className="text-[9px] text-slate-400">
                    Llave 1 · Auditoría SCADA
                  </div>
                  <div
                    className={`font-extrabold ${
                      m43Att?.status === 'active'
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }`}>
                    M4.3-E3:{' '}
                    {m43Att?.status === 'active'
                      ? `Activo (Nv ${simState.talentAudit.auditorCertLevel})`
                      : m43Att?.status === 'building'
                        ? `Obra (${m43Att.monthsRemaining}m)`
                        : 'Pendiente'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => openAnchorSlots('civic_health')}
                  className="p-1.5 rounded border text-left"
                  style={SUB_BOX_STYLE}>
                  <div className="text-[9px] text-slate-400">
                    Llave 2 · Asamblea Territ.
                  </div>
                  <div
                    className={`font-extrabold ${
                      m53Att?.status === 'active'
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }`}>
                    M5.3-PAL:{' '}
                    {m53Att?.status === 'active'
                      ? 'Activo'
                      : m53Att?.status === 'building'
                        ? `Obra (${m53Att.monthsRemaining}m)`
                        : 'Pendiente'}
                  </div>
                </button>
              </div>
              <div className="flex flex-wrap justify-between gap-1 text-[10px] text-slate-200">
                <span>
                  Legitimidad Democrática:{' '}
                  <strong className="text-sky-300">
                    {Math.round(simState.democraticLegitimacy)}%
                  </strong>
                </span>
                <span>
                  Captura Corp.:{' '}
                  <strong
                    className={
                      simState.corporateCaptureRisk >= 60
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }>
                    {Math.round(simState.corporateCaptureRisk)}%
                  </strong>
                </span>
              </div>
              <div className="text-[9px] text-slate-300 leading-snug">
                Requerida para autorizar concesiones de Eje 6 (M6.1-TRN,
                M6.2-ZEE) y blindar el territorio frente a captura corporativa.
              </div>
            </div>

            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={CARD_STYLE}>
              <div className="flex justify-between items-center gap-2">
                <span className="font-bold text-sky-300">
                  Concejo Deliberante (16 Bancas)
                </span>
                <span className="text-[10px] text-slate-300">
                  Mayoría simple: 9
                </span>
              </div>
              <div
                className="flex h-3 rounded-full overflow-hidden gap-0.5"
                style={{backgroundColor: '#020617'}}>
                {simState.hcdBlocks.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      width: `${(b.seats / 16) * 100}%`,
                      backgroundColor: b.color,
                    }}
                    title={`${b.name}: ${b.seats} bancas`}
                  />
                ))}
              </div>
              <div className="space-y-1.5">
                {simState.hcdBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="p-2 rounded border"
                    style={SUB_BOX_STYLE}>
                    <div className="flex flex-wrap justify-between items-center gap-1">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                          style={{backgroundColor: b.color}}
                        />
                        {b.name} ({b.seats})
                      </span>
                      <span className="font-mono text-sky-300 font-bold">
                        Apoyo {b.support}%
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-300 mt-0.5">
                      {b.focus}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Control COUT Summary Card */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#f59e0b',
              }}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-amber-300 text-xs">
                  Control Territorial COUT
                </span>
                <button
                  type="button"
                  onClick={onShowCoutLayer}
                  className="px-2 py-0.5 rounded text-[10px] font-extrabold border"
                  style={{
                    backgroundColor: '#fbbf24',
                    borderColor: '#fde68a',
                    color: '#020617',
                  }}>
                  Ver Mapa COUT
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  disabled={activeCoutExceptions === 0}
                  onClick={onJumpNextCoutException}
                  className="text-left p-1.5 rounded border transition-colors"
                  style={{
                    backgroundColor:
                      activeCoutExceptions > 0 ? '#431407' : '#020617',
                    borderColor:
                      activeCoutExceptions > 0 ? '#f97316' : '#1e293b',
                    cursor: activeCoutExceptions > 0 ? 'pointer' : 'default',
                  }}>
                  <div className="text-[10px] text-slate-300">
                    Excepciones activas
                  </div>
                  <div
                    className={`font-extrabold ${
                      activeCoutExceptions > 0
                        ? 'text-orange-300'
                        : 'text-emerald-300'
                    }`}>
                    {activeCoutExceptions}
                    {activeCoutExceptions > 0 && (
                      <span className="text-[10px] text-rose-300 ml-1">
                        (+{Math.min(8, activeCoutExceptions * 2)}%/mes)
                      </span>
                    )}
                  </div>
                  {activeCoutExceptions > 0 && (
                    <div className="text-[9px] font-bold text-amber-300 mt-0.5">
                      Clic para ir a parcela {'->'}
                    </div>
                  )}
                </button>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <div className="text-[10px] text-slate-300">
                    Rezonificaciones HCD
                  </div>
                  <div className="font-extrabold text-sky-300">
                    {simState.rezoningsApprovedCount} aprobadas
                  </div>
                </div>
              </div>
            </div>

            {/* Mesa de Consenso Político */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#0ea5e9',
              }}>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-extrabold text-sky-300 text-xs">
                  Mesa de Consenso HCD
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    consensusCooldownLeft === 0
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  }`}>
                  {consensusCooldownLeft === 0
                    ? `Disponible (${CONSENSUS_COST} M CR)`
                    : `Espera ${consensusCooldownLeft} mes(es)`}
                </span>
              </div>
              <div className="space-y-1.5">
                {CONSENSUS_AGREEMENTS.map((ag) => {
                  const disabled =
                    consensusCooldownLeft > 0 ||
                    simState.treasury < CONSENSUS_COST;
                  return (
                    <div
                      key={ag.blockId}
                      className="flex items-center justify-between gap-2 p-1.5 rounded border"
                      style={SUB_BOX_STYLE}>
                      <div className="min-w-0">
                        <div className="font-bold text-white text-[11px] leading-snug">
                          {ag.title}
                        </div>
                        <div className="text-[9px] text-emerald-300 leading-snug">
                          {ag.effectsText}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onNegotiateConsensus(ag.blockId)}
                        className="px-2 py-1 rounded text-[10px] font-extrabold shrink-0 border"
                        style={{
                          backgroundColor: disabled ? '#1e293b' : '#0ea5e9',
                          borderColor: disabled ? '#334155' : '#7dd3fc',
                          color: disabled ? '#94a3b8' : '#020617',
                          cursor: disabled ? 'not-allowed' : 'pointer',
                        }}>
                        Acordar
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                Ordenanzas Votables ({simState.ordinances.length})
              </div>
              {simState.ordinances.map((ord) => {
                const votes = estimateOrdinanceVotes(simState.hcdBlocks, ord);
                const annualReady =
                  !ord.annual || absMonth - ord.lastApprovedMonth >= 12;
                const done = ord.approved && !ord.annual;
                const disabled =
                  done || !annualReady || simState.treasury < ord.cost;
                return (
                  <div
                    key={ord.id}
                    className="p-2.5 rounded-lg border"
                    style={{
                      backgroundColor: done ? '#052e22' : '#0f172a',
                      borderColor: done ? '#10b981' : '#334155',
                    }}>
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-white leading-snug">
                          {ord.name}
                        </div>
                        <div className="text-[10px] text-slate-200 mt-0.5 leading-snug">
                          {ord.description}
                        </div>
                        <div className="text-[10px] text-emerald-300 mt-0.5 font-semibold">
                          {ord.effectText}
                        </div>
                        {!done && (
                          <div className="text-[10px] text-amber-300 mt-0.5 font-bold">
                            Votos proyectados: {votes}/16{' '}
                            {votes >= 9 ? '(Alcanza mayoría)' : '(Insuficiente)'}
                          </div>
                        )}
                      </div>
                      {done ? (
                        <span
                          className="px-2 py-1 rounded text-[10px] font-bold shrink-0 border"
                          style={{
                            backgroundColor: '#065f46',
                            borderColor: '#34d399',
                            color: '#d1fae5',
                          }}>
                          Sancionada
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onVoteOrdinance(ord.id)}
                          className="px-2.5 py-1.5 rounded font-extrabold text-[11px] shrink-0 border"
                          style={{
                            backgroundColor: disabled ? '#1e293b' : '#0ea5e9',
                            borderColor: disabled ? '#334155' : '#7dd3fc',
                            color: disabled ? '#94a3b8' : '#020617',
                            cursor: disabled ? 'not-allowed' : 'pointer',
                          }}>
                          {ord.cost > 0 ? `Votar (${ord.cost})` : 'Votar'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ==================== TAB 5: ARQUETIPOS 2040, CLIMA Y ACTORES ==================== */}
        {activeTab === 'clima' && (
          <>
            {/* 3 Victory Archetypes 2040 Card */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#f59e0b',
              }}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-amber-300">
                  <Trophy size={14} />
                  <span>Arquetipos de Victoria 2040</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-sky-300">
                  PBR {esNum.format(Math.round(simState.pbrAnnual))} M/año
                </span>
              </div>

              {/* r/K Spectrum Bar */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-extrabold">
                  <span className="text-emerald-300">Polo r (-100)</span>
                  <span className="text-sky-300">
                    Espectro: {simState.rkSpectrum >= 0 ? '+' : ''}
                    {Math.round(simState.rkSpectrum)}
                  </span>
                  <span className="text-amber-300">Polo K (+100)</span>
                </div>
                <div
                  className="relative h-2.5 rounded-full overflow-hidden border"
                  style={{
                    background:
                      'linear-gradient(90deg, #10b981 0%, #0ea5e9 50%, #f59e0b 100%)',
                    borderColor: '#475569',
                  }}>
                  <div
                    className="absolute top-0 bottom-0 w-1.5 bg-white shadow"
                    style={{
                      left: `calc(${Math.max(0, Math.min(100, (simState.rkSpectrum + 100) / 2))}% - 3px)`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1 text-[10px]">
                {[
                  {
                    id: 'polo_r',
                    title: 'Polo r — Biorregión Ferro-Solar & Geoparque',
                    active: simState.rkSpectrum <= -20,
                    desc: 'r/K <= -20 · M3.1-FRG + M3.3-COP + M4.2-E2 · Crowding <= 15% y estrés cuenca <= 55.',
                    color: '#10b981',
                  },
                  {
                    id: 'hibrida_soberana',
                    title: 'Híbrida Soberana — Equilibrio y Doble Llave',
                    active:
                      simState.rkSpectrum > -20 && simState.rkSpectrum < 20,
                    desc: 'r/K en (-20,+20) · Doble Llave + M1.3-PRK + MC.1-COO · Crowding <= 18%.',
                    color: '#38bdf8',
                  },
                  {
                    id: 'polo_k',
                    title: 'Polo K — Hiper-Nodo Industrial & Cómputo 500 kV',
                    active: simState.rkSpectrum >= 20,
                    desc: 'r/K >= +20 · M1.1-PRK + M2.1-ACE + M2.3-PRT · Cobertura skill >= 65% sin captura.',
                    color: '#f59e0b',
                  },
                ].map((arch) => (
                  <div
                    key={arch.id}
                    className="p-1.5 rounded border"
                    style={{
                      backgroundColor: arch.active ? '#0b1930' : '#020617',
                      borderColor: arch.active ? arch.color : '#1e293b',
                    }}>
                    <div
                      className="font-extrabold flex items-center justify-between gap-1"
                      style={{color: arch.active ? arch.color : '#cbd5e1'}}>
                      <span>{arch.title}</span>
                      {arch.active && (
                        <span className="text-[9px] shrink-0">
                          En rumbo ({simState.rkCommitmentStreak}m)
                        </span>
                      )}
                    </div>
                    <div className="text-[9px] text-slate-300 mt-0.5 leading-snug">
                      {arch.desc}
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-[9px] text-slate-300 leading-snug">
                Consolidación: 8+ módulos activos y Fondo Soberano &gt;= 350 M
                CR (o llegar a 2040 con 4+ módulos y base institucional sana).
              </div>
            </div>

            {/* 4 Collapse Risk Meters */}
            <div
              className="p-2.5 rounded-lg border space-y-2"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#f43f5e',
              }}>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 font-extrabold text-rose-300 text-xs">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>4 Medidores de Colapso</span>
                </div>
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-extrabold border"
                  style={{
                    backgroundColor:
                      projectedRiskDelta > 0
                        ? '#4c0519'
                        : projectedRiskDelta < 0
                          ? '#052e22'
                          : '#1e293b',
                    borderColor:
                      projectedRiskDelta > 0
                        ? '#fb7185'
                        : projectedRiskDelta < 0
                          ? '#34d399'
                          : '#475569',
                    color:
                      projectedRiskDelta > 0
                        ? '#fecdd3'
                        : projectedRiskDelta < 0
                          ? '#a7f3d0'
                          : '#e2e8f0',
                  }}>
                  Fiscal {projectedRiskDelta > 0 ? '+' : ''}
                  {projectedRiskDelta}%/m
                </span>
              </div>

              <div className="space-y-1.5 text-[10px]">
                {[
                  {
                    label: '1. Intervención Fiscal (límite 100%)',
                    val: Math.round(simState.interventionRisk),
                    max: 100,
                    note:
                      simState.floatingDebt > 0
                        ? `Deuda ${esNum.format(simState.floatingDebt)} / 4.500 M`
                        : 'Caja bajo control',
                  },
                  {
                    label: '2. Captura Corporativa (límite 85%)',
                    val: Math.round(simState.corporateCaptureRisk),
                    max: 85,
                    note: simState.dobleLlaveActive
                      ? 'Doble Llave amortigua captura'
                      : 'Activa M4.3-E3 + M5.3-PAL',
                  },
                  {
                    label: '3. Estrés Hídrico / Ambiental (límite 90%)',
                    val: Math.round(simState.watershedStressIndex),
                    max: 90,
                    note: `Enfriamiento ${Math.round(simState.riverCoolingBudgetMW)} MW · PA infr.: ${simState.geoparkThermal.paInfractionCount}`,
                  },
                  {
                    label: '4. Riesgo Obsolescencia 2033',
                    val: obsolescenceRiskPct,
                    max: 100,
                    note:
                      monthsTo2033 > 0
                        ? `${activeModulesCount} mód. · EEST ${Math.round(simState.talentAudit.eestTalentIndex)} · Faltan ${monthsTo2033}m`
                        : `${activeModulesCount} mód. activos`,
                  },
                ].map((m) => {
                  const pctOfLimit = Math.min(
                    100,
                    Math.max(0, Math.round((m.val / m.max) * 100)),
                  );
                  const barColor =
                    pctOfLimit >= 75
                      ? '#f43f5e'
                      : pctOfLimit >= 50
                        ? '#f59e0b'
                        : '#10b981';
                  return (
                    <div
                      key={m.label}
                      className="p-1.5 rounded border space-y-1"
                      style={SUB_BOX_STYLE}>
                      <div className="flex justify-between gap-1">
                        <span className="font-bold text-slate-100">
                          {m.label}
                        </span>
                        <span
                          className="font-mono font-extrabold"
                          style={{color: barColor}}>
                          {m.val}%
                        </span>
                      </div>
                      <div
                        className="h-1.5 rounded-full overflow-hidden"
                        style={{backgroundColor: '#1e293b'}}>
                        <div
                          className="h-full"
                          style={{
                            width: `${pctOfLimit}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                      <div className="text-[9px] text-slate-400">{m.note}</div>
                    </div>
                  );
                })}
              </div>

              {/* Fiscal Risk Factor Details */}
              {riskFactors.length > 0 && (
                <div className="space-y-1 pt-1 border-t" style={{borderTopColor: '#334155'}}>
                  <div className="text-[9px] uppercase font-bold text-slate-400">
                    Factores Mensuales Activos
                  </div>
                  {riskFactors.map((rf) => (
                    <div
                      key={rf.id}
                      className="flex items-center justify-between gap-2 text-[10px] px-2 py-1 rounded border"
                      style={SUB_BOX_STYLE}>
                      <span
                        className={
                          rf.tone === 'danger'
                            ? 'text-rose-200'
                            : rf.tone === 'warn'
                              ? 'text-amber-200'
                              : 'text-emerald-200'
                        }>
                        {rf.label}
                      </span>
                      <strong
                        className={`font-mono shrink-0 ${
                          rf.deltaPerMonth > 0
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                        }`}>
                        {rf.deltaPerMonth > 0 ? '+' : ''}
                        {rf.deltaPerMonth}%
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Climate, Paraná & 500 kV Matrix */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={CARD_STYLE}>
              <div className="font-bold text-sky-300">
                Clima, Paraná & Matriz 500 kV
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Fase ENSO:</span>{' '}
                  <strong className="text-amber-300">
                    {simState.climatePhase === 'el_nino'
                      ? 'El Niño'
                      : simState.climatePhase === 'la_nina'
                        ? 'La Niña'
                        : 'Neutro'}
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Paraná:</span>{' '}
                  <strong
                    className={
                      simState.riverAlert === 'evacuacion'
                        ? 'text-rose-400'
                        : simState.riverAlert === 'alerta' ||
                            simState.riverAlert === 'bajante'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }>
                    {simState.paranaLevel.toFixed(2).replace('.', ',')}m (
                    {simState.riverAlert.toUpperCase()})
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Cooling Río:</span>{' '}
                  <strong className="text-cyan-300">
                    {Math.round(simState.riverCoolingBudgetMW)} MW
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Estrés Cuenca:</span>{' '}
                  <strong
                    className={
                      simState.watershedStressIndex >= 65
                        ? 'text-rose-400'
                        : 'text-emerald-300'
                    }>
                    {Math.round(simState.watershedStressIndex)}/100
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Firme / Renov.:</span>{' '}
                  <strong className="text-white">
                    {Math.round(simState.firmPowerMW)} /{' '}
                    {Math.round(simState.variableRenewableMW)} MW
                  </strong>
                </div>
                <div className="p-1.5 rounded border" style={SUB_BOX_STYLE}>
                  <span className="text-slate-400">Crowding 500kV:</span>{' '}
                  <strong
                    className={
                      simState.energyCrowdingOutPct >= 45
                        ? 'text-rose-400'
                        : simState.energyCrowdingOutPct >= 20
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }>
                    {Math.round(simState.energyCrowdingOutPct)}% ($
                    {Math.round(simState.marginalMWhPrice)})
                  </strong>
                </div>
              </div>
            </div>

            {/* 4 Mandate Objectives (Milestones + Cash Rewards) */}
            <div
              className="p-2.5 rounded-lg border space-y-1.5"
              style={CARD_STYLE}>
              <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                Hitos de Mandato (Recompensas de Caja)
              </div>
              {simState.objectives.map((obj) => (
                <div
                  key={obj.id}
                  className="p-2 rounded border"
                  style={{
                    backgroundColor: obj.completed ? '#052e22' : '#020617',
                    borderColor: obj.completed ? '#10b981' : '#334155',
                  }}>
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-bold text-white">
                      {obj.completed ? '✓ ' : ''}
                      {obj.title}
                    </span>
                    <span className="text-[10px] font-extrabold text-amber-300 shrink-0">
                      +{esNum.format(obj.reward)} M CR
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                    {obj.description}
                  </div>
                  <div className="text-[10px] text-sky-300 font-semibold mt-0.5">
                    {obj.progressText}
                  </div>
                </div>
              ))}
            </div>

            {/* 5 Social Agents */}
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                5 Agentes Sociales
              </div>
              {simState.agents.map((ag) => (
                <div
                  key={ag.id}
                  className="p-2 rounded border space-y-1"
                  style={CARD_STYLE}>
                  <div className="flex flex-wrap justify-between gap-1 font-bold text-white">
                    <span>{ag.name}</span>
                    <span className="text-[10px] text-sky-300">
                      Ánimo {ag.mood}% · Act. {ag.activity}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div
                      className="h-1.5 rounded overflow-hidden"
                      style={{backgroundColor: '#1e293b'}}>
                      <div
                        className="h-full"
                        style={{
                          width: `${ag.mood}%`,
                          backgroundColor: '#34d399',
                        }}
                      />
                    </div>
                    <div
                      className="h-1.5 rounded overflow-hidden"
                      style={{backgroundColor: '#1e293b'}}>
                      <div
                        className="h-full"
                        style={{
                          width: `${ag.activity}%`,
                          backgroundColor: '#38bdf8',
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* 5 Neighbors */}
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                5 Vecinos y Corredores Externos
              </div>
              {simState.neighbors.map((nb) => (
                <button
                  key={nb.id}
                  type="button"
                  onClick={() => onJumpToCoords(nb.gx, nb.gz, 34)}
                  className="w-full text-left p-2 rounded border transition-colors"
                  style={CARD_STYLE}>
                  <div className="flex justify-between font-bold text-white">
                    <span>{nb.name}</span>
                    <span className="text-[10px] text-amber-300">
                      {nb.direction}
                    </span>
                  </div>
                  <div className="text-[10px] text-sky-300">
                    {nb.metricLabel}
                  </div>
                </button>
              ))}
            </div>

            {/* Log */}
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-300 font-bold">
                <Info size={12} />
                <span>Bitácora de Gestión</span>
              </div>
              <div className="space-y-1">
                {simState.logs.slice(0, 12).map((entry) => (
                  <div
                    key={entry.id}
                    className="p-1.5 rounded text-[10px] border leading-snug"
                    style={{
                      backgroundColor:
                        entry.tone === 'danger'
                          ? '#3b0a18'
                          : entry.tone === 'warn'
                            ? '#3b1d06'
                            : entry.tone === 'good'
                              ? '#052e22'
                              : '#0f172a',
                      borderColor:
                        entry.tone === 'danger'
                          ? '#e11d48'
                          : entry.tone === 'warn'
                            ? '#f59e0b'
                            : entry.tone === 'good'
                              ? '#10b981'
                              : '#334155',
                      color:
                        entry.tone === 'danger'
                          ? '#fecdd3'
                          : entry.tone === 'warn'
                            ? '#fde68a'
                            : entry.tone === 'good'
                              ? '#a7f3d0'
                              : '#e2e8f0',
                    }}>
                    <strong className="mr-1">[{entry.monthLabel}]</strong>
                    {entry.text}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
