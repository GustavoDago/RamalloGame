// tslint:disable
/* eslint-disable */

/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

// ============================================================================
// INTENDENCIA DE RAMALLO — SIMULATION TYPES
// ============================================================================

export type TerrainType =
  | 'outside'
  | 'parana'
  | 'beach'
  | 'island'
  | 'arroyo'
  | 'wetland'
  | 'barranca'
  | 'pampa'
  | 'crop_a'
  | 'crop_b'
  | 'urban_ground';

export type LandmarkKind =
  | 'steelworks'
  | 'industrial_park'
  | 'grain_port'
  | 'wood_plant'
  | 'hospital'
  | 'meat_biogas'
  | 'coop_silos'
  | 'rail_station'
  | 'rural_school'
  | 'tonelero_mirador'
  | 'city_hall'
  | 'coospral_water';

// ============================================================================
// MODO ESTRATEGIA 2040 (SIMCITY 5 MODULAR SYNERGIES P1-P7 & COOSPRAL)
// ============================================================================

export type StrategyPhase = 1 | 2 | 3;

export type MunicipalPolicyStance =
  | 'austeridad'
  | 'equilibrio'
  | 'expansion_social';

export type VictoryArchetype = 'polo_k' | 'polo_r' | 'hibrida_soberana';

export type CollapseReason =
  | 'intervencion_fiscal'
  | 'captura_corporativa'
  | 'colapso_hidrico_ambiental'
  | 'obsolescencia_2033';

export type AnchorId =
  | 'lm_ind_park'
  | 'lm_steelworks'
  | 'lm_grain_port'
  | 'lm_wood_plant'
  | 'lm_meat_biogas'
  | 'lm_coop_silos'
  | 'coospral_water'
  | 'civic_health'
  | 'rail_network'
  | 'eest_campus'
  | 'geopark_thermal';

export type ModuleId =
  | 'M1.1-PRK'
  | 'M1.2-PRK'
  | 'M1.3-PRK'
  | 'M2.1-ACE'
  | 'M2.2-ACE'
  | 'M2.3-PRT'
  | 'M2.4-MAD'
  | 'M3.1-FRG'
  | 'M3.2-FRG'
  | 'M3.3-COP'
  | 'MC.1-COO'
  | 'MC.2-COO'
  | 'MC.3-COO'
  | 'M4.1-E1'
  | 'M4.2-E2'
  | 'M4.3-E3'
  | 'M5.1-FER'
  | 'M5.2-HOS'
  | 'M5.3-PAL'
  | 'M6.1-TRN'
  | 'M6.2-ZEE'
  | 'M7.1-GEO'
  | 'M7.2-TER'
  | 'M7.3-PAT';

export type ModuleStatus = 'locked' | 'building' | 'active' | 'suspended';

export type DualMode = 'r' | 'K';

export type ModularLoopCategory =
  | 'energy'
  | 'water'
  | 'bio_circular'
  | 'audit'
  | 'geopark';

export interface AnchorSlotDef {
  id: AnchorId;
  name: string;
  shortName: string;
  subtitle: string;
  localityId: string;
  gx: number;
  gz: number;
  secondaryCoords?: [number, number][];
  coutZone: CoutZone;
  maxSlots: number; // finite 1..3
  landmarkIds: string[];
  moduleIds: ModuleId[];
}

export interface ModularModuleDef {
  id: ModuleId;
  anchorId: AnchorId;
  slotIndex: number; // 1..maxSlots
  axis: 'P1' | 'P2' | 'P3' | 'PC' | 'P4' | 'P5' | 'P6' | 'P7';
  name: string;
  shortName: string;
  polarity: 'K' | 'r' | 'hibrido' | 'dual';
  rkShift: number;
  rkShiftR?: number;
  rkShiftK?: number;
  capexReal: number; // M CR_real (1 M CR_real = 10 M CR_nom)
  capexNom: number; // capexReal * 10
  municipalCost: number; // Upfront municipal share in M CR_nom
  municipalCostR?: number;
  municipalCostK?: number;
  privateAppSharePct: number;
  monthlyNetReal: number; // M CR_real/mes
  monthlyNetNom: number; // monthlyNetReal * 10 (M CR_nom/mes)
  baseBuildMonths: number;
  floorPhysicalMonths: number;
  requiredCertLevel: 0 | 1 | 2 | 3;
  minEestTalent?: number;
  minAiEngIndex?: number;
  minMonth?: number;
  maxMonth?: number;
  prerequisiteModules?: ModuleId[];
  requiresDobleLlave?: boolean;
  coutZonesAllowed: CoutZone[];
  gx: number;
  gz: number;
  loopCategory: ModularLoopCategory;
  flowTargets: [number, number][];
  inputsSummary: string;
  output2ndOrder: string;
  downstream3rdOrder: string;
  safeguardNote: string;
  jobsDelta: number;
  firmPowerDeltaMW?: number;
  renewableDeltaMW?: number;
  storageDeltaMWh?: number;
  computeDeltaMW?: number;
}

export interface ModularAttachment {
  moduleId: ModuleId;
  anchorId: AnchorId;
  slotIndex: number;
  status: ModuleStatus;
  monthsRemaining: number;
  totalBuildMonths: number;
  loadRatio: number; // 0..1
  dualMode?: DualMode;
  placedGx: number;
  placedGz: number;
  suspensionReason?: string;
}

export interface WaterServiceState {
  waterSupplyCapacityM3Day: number;
  wastewaterTreatmentPct: number;
  reclaimedWaterM3Day: number;
  coospralNetworkStressPct: number;
  coolingReliefMW: number;
}

export interface TalentAuditState {
  eestTalentIndex: number;
  humanSkillCoveragePct: number;
  auditorCertLevel: 0 | 1 | 2 | 3;
  reprogrammedLegacyCount: number;
}

export interface GeoparkThermalState {
  geoparkVisitorIndex: number;
  barrancaConservationPct: number;
  thermalEffluentDeltaC: number;
  campingHermanasBufferOk: boolean;
  lasHermanasCarryingCapPct: number;
  paInfractionCount: number;
}

export interface ModuleAttachEvaluation {
  canAttach: boolean;
  reasons: string[];
  municipalCost: number;
  effectiveBuildMonths: number;
  slotUsed: number;
  maxSlots: number;
  alreadyAttached: boolean;
}

export type CoutZone = 'U' | 'C' | 'IE' | 'ZP' | 'R' | 'PA';

export type NcaCategory = 1 | 2 | 3;

export type CoutCompliance = 'conforme' | 'excepcion' | 'invalido';

export type BuildableKind =
  | 'residential'
  | 'commercial'
  | 'ind_cat1'
  | 'ind_cat2'
  | 'ind_cat3'
  | 'road'
  | 'rail_spur'
  | 'river_dock'
  | 'caps_school'
  | 'park_forest';

export type ToolId = 'inspect' | 'demolish' | BuildableKind;

export type LayerMode = 'territorial' | 'synergies' | 'corridors' | 'cout';

export type FiscalRegime = 'acuerdo' | 'promocion' | 'presion';

export type ClimatePhase = 'el_nino' | 'neutro' | 'la_nina';

export type RiverAlert = 'normal' | 'alerta' | 'evacuacion' | 'bajante';

export interface TileData {
  gx: number;
  gz: number;
  terrain: TerrainType;
  elevation: number;
  localityId: string | null;
  coutZone: CoutZone | null;
  trunkRoad: 'none' | 'rn9' | 'rp51' | 'sec_087_08' | 'sec_paved' | 'dirt' | 'bridge';
  trunkRail: 'none' | 'mitre' | 'belgrano';
  landmark?: {
    id: string;
    kind: LandmarkKind;
    name: string;
    subtitle: string;
    isRoot: boolean;
    rotation?: number;
  };
  building?: {
    kind: BuildableKind;
    builtMonth: number;
    isBridge?: boolean;
    bonusPct: number;
    label: string;
    coutException?: boolean;
  };
  synergyId?: string;
}

export interface LocalWork {
  id: string;
  localityId: string;
  name: string;
  cost: number;
  maintenance: number;
  description: string;
  completed: boolean;
  effectsSummary: string;
  gx: number;
  gz: number;
}

export interface LocalityState {
  id: string;
  name: string;
  category: 'localidad' | 'paraje';
  gx: number;
  gz: number;
  population: number;
  employment: number;
  satisfaction: number;
  services: number;
  roadCondition: number;
  summary: string;
  works: LocalWork[];
}

export interface NeighborCorridor {
  id: string;
  name: string;
  direction: string;
  gx: number;
  gz: number;
  metricLabel: string;
  description: string;
  relation: number;
}

export interface SynergyProject {
  id: string;
  number: number;
  name: string;
  shortName: string;
  chainLabel: string;
  cost: number;
  monthlyIncome: number;
  jobs: number;
  specialEffect: string;
  ncaCategory: NcaCategory;
  allowedCoutZones: CoutZone[];
  gx: number;
  gz: number;
  fromCoords: [number, number][];
  isDataCenter?: boolean;
  unlocked: boolean;
}

export interface HcdBlock {
  id: string;
  name: string;
  seats: number;
  support: number; // 0..100
  focus: string;
  color: string;
}

export interface OrdinanceState {
  id: string;
  name: string;
  cost: number;
  description: string;
  effectText: string;
  approved: boolean;
  annual?: boolean;
  lastApprovedMonth: number;
  weights: Record<string, number>;
}

export interface ExpedienteOption {
  id: string;
  label: string;
  consequence: string;
  costDelta?: number;
  riskDelta?: number;
  satisfactionDelta?: number;
  roadDelta?: number;
  jobsDelta?: number;
  localityJobsDelta?: Record<string, number>;
  localitySatisfactionDelta?: Record<string, number>;
  steelworksInjunction?: boolean;
  unionMoodDelta?: number;
  blockSupportDelta?: Record<string, number>;
  agentMoodDelta?: Record<string, number>;
  // Strategy 2040 extensions
  rkShift?: number;
  corporateCaptureDelta?: number;
  watershedStressDelta?: number;
  crowdingOutDelta?: number;
  eestTalentDelta?: number;
  thermalDeltaC?: number;
  triggerThermalClosure?: boolean;
  sovereignFundDelta?: number;
}

export interface ExpedienteEvent {
  id: string;
  title: string;
  category: 'fiscal' | 'sanitario' | 'climatico' | 'vial' | 'ambiental' | 'productivo';
  description: string;
  targetLocalityId: string;
  options: ExpedienteOption[];
}

export interface RiskFactor {
  id: string;
  label: string;
  deltaPerMonth: number;
  tone: 'danger' | 'warn' | 'good';
}

export interface SocialAgent {
  id: string;
  name: string;
  mood: number; // 0..100
  activity: number; // 0..100
  note: string;
}

export interface ObjectiveState {
  id: string;
  title: string;
  description: string;
  reward: number;
  completed: boolean;
  progressText: string;
}

export interface BudgetBreakdown {
  steelworksIncome: number;
  portIncome: number;
  meatIncome: number;
  woodIncome: number;
  parkCoopIncome: number;
  synergiesIncome: number;
  modularIncome: number;
  sovereignFundInflow: number;
  commerceIncome: number;
  tsuIncome: number;
  ruralRoadIncome: number;
  truckWeightIncome: number;
  coparticipationIncome: number;
  builtBuildingsIncome: number;
  totalIncome: number;
  payrollExpense: number;
  urbanMaintExpense: number;
  ruralMaintExpense: number;
  hospitalExpense: number;
  builtMaintExpense: number;
  localWorksMaintExpense: number;
  debtInterestExpense: number;
  totalExpense: number;
  netBalance: number;
  steelworksSharePct: number;
}

export interface BuildToolDef {
  id: BuildableKind;
  name: string;
  shortName: string;
  cost: number;
  maintenance: number;
  populationDelta: number;
  jobsDelta: number;
  incomeDelta: number;
  satisfactionDelta: number;
  riskDelta: number;
  description: string;
  color: string;
  ncaCategory?: NcaCategory;
  allowedCoutZones: CoutZone[];
}

export interface SimLogEntry {
  id: number;
  monthLabel: string;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'danger';
}

export interface RamalloSimState {
  month: number;
  year: number;
  treasury: number;
  floatingDebt: number;
  population: number;
  employment: number;
  satisfaction: number;
  ruralRoadAvg: number;
  interventionRisk: number;
  healthyCashStreak: number;

  // Municipal staff & adjustable budgets
  staffAdmin: number;
  staffHospital: number;
  staffHcd: number;
  staffTemp: number;
  unionMood: number;
  urbanMaintBudget: number;
  ruralMaintBudget: number;
  hospitalSuppliesBudget: number;

  // Tax & Fiscal settings
  fiscalRegime: FiscalRegime;
  steelworksInjunctionMonths: number;
  rateCommerce: number;
  rateTsu: number;
  rateRuralRoad: number;
  rateTruckWeight: number;

  // Climate & River
  climatePhase: ClimatePhase;
  climatePhaseMonthsLeft: number;
  paranaLevel: number;
  riverAlert: RiverAlert;
  isRaining: boolean;
  islandSmokeLevel: number; // 0..1

  // Strategy 2040 & SimCity 5 Modular Engine
  strategyPhase: StrategyPhase;
  rkSpectrum: number; // -100 (Polo r) .. +100 (Polo K)
  rkCommitmentStreak: number;
  aiEngIndex: number; // 1.0 -> 1.8+ at Month 10+
  pbrAnnual: number; // M CR_real/year
  firmPowerMW: number;
  variableRenewableMW: number;
  storageCapacityMWh: number;
  computeCapacityMW: number;
  ring500HeadroomMW: number;
  marginalMWhPrice: number; // USD/MWh
  energyCrowdingOutPct: number; // 0..100
  riverCoolingBudgetMW: number;
  watershedStressIndex: number; // 0..100
  corporateCaptureRisk: number; // 0..100
  democraticLegitimacy: number; // 0..100
  sovereignFund: number; // M CR_nom
  policyStance: MunicipalPolicyStance;
  waterService: WaterServiceState;
  talentAudit: TalentAuditState;
  geoparkThermal: GeoparkThermalState;
  modularAttachments: ModularAttachment[];
  dobleLlaveActive: boolean;
  thermalClosed: boolean;
  victoryArchetype: VictoryArchetype | null;
  collapseReason: CollapseReason | null;

  // Real-time Logistics & Supply-Chain Efficiency (optional for backward compatibility)
  logisticsEfficiencyFactor?: number; // 0.94..1.08, default 1.0
  logisticsDeliveriesTotal?: number; // cumulative deliveries, default 0

  // Collections
  tiles: TileData[];
  localities: LocalityState[];
  neighbors: NeighborCorridor[];
  synergies: SynergyProject[];
  hcdBlocks: HcdBlock[];
  ordinances: OrdinanceState[];
  agents: SocialAgent[];
  objectives: ObjectiveState[];
  pendingExpediente: ExpedienteEvent | null;
  postponedExpediente: boolean;
  usedExpedienteIds: string[];
  logs: SimLogEntry[];
  nextLogId: number;
  totalBuiltCount: number;
  completedWorksCount: number;
  rezoningsApprovedCount: number;
  lastConsensusMonth: number;
  budget: BudgetBreakdown;
  lastTreasuryDelta: number;
  lastMonthSettledNonce: number;
  treasuryHistory: Array<{
    monthLabel: string;
    treasury: number;
    debt: number;
    delta: number;
    income: number;
    expense: number;
  }>;
}

export interface CameraTargetRequest {
  gx: number;
  gz: number;
  zoom?: number;
  nonce: number;
}

export interface HoverTileInfo {
  gx: number;
  gz: number;
  terrain: TerrainType;
  localityName: string;
  coutZone: CoutZone | null;
  coutZoneLabel?: string;
  title: string;
  subtitle: string;
  canBuild: boolean;
  coutCompliance?: CoutCompliance;
  existingBuildingPresent?: boolean;
  existingBuildingException?: boolean;
  buildReason?: string;
  costEstimate?: number;
  bonusText?: string;
  anchorId?: AnchorId;
  isHermanasExclusionZone?: boolean;
}
