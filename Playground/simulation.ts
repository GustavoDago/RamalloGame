import {
  GRID_SCALE,
  GRID_SIZE,
  baseToGrid,
  baseToGridInt,
  getConfig,
} from './constants';
import {
  AnchorId,
  AnchorSlotDef,
  BudgetBreakdown,
  BuildToolDef,
  BuildableKind,
  ClimatePhase,
  CollapseReason,
  CoutCompliance,
  CoutZone,
  DualMode,
  ExpedienteEvent,
  ExpedienteOption,
  FiscalRegime,
  HcdBlock,
  HoverTileInfo,
  LandmarkKind,
  LocalityState,
  ModularAttachment,
  ModularModuleDef,
  ModuleAttachEvaluation,
  ModuleId,
  MunicipalPolicyStance,
  NeighborCorridor,
  ObjectiveState,
  OrdinanceState,
  RamalloSimState,
  RiskFactor,
  RiverAlert,
  SocialAgent,
  StrategyPhase,
  SynergyProject,
  TerrainType,
  TileData,
  ToolId,
  VictoryArchetype,
} from './types';
import {clamp, createSeededRandom} from './utils';

export const MONTH_NAMES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export interface CoutZoneDef {
  code: CoutZone;
  name: string;
  shortName: string;
  color: string;
  fos: string;
  fot: string;
  summary: string;
}

export const COUT_ZONE_DEFS: Record<CoutZone, CoutZoneDef> = {
  U: {
    code: 'U',
    name: 'Área Urbana',
    shortName: 'Urbana',
    color: '#3b82f6',
    fos: '0,6',
    fot: '1,8',
    summary: 'Vivienda, comercio, CAPS/escuelas e Ind. Cat. 1.',
  },
  C: {
    code: 'C',
    name: 'Área Complementaria',
    shortName: 'Complement.',
    color: '#eab308',
    fos: '0,4',
    fot: '0,8',
    summary: 'Expansión urbana, comercio e Ind. Cat. 1 y 2.',
  },
  IE: {
    code: 'IE',
    name: 'Zona Industrial Exclusiva',
    shortName: 'Ind. Exclusiva',
    color: '#ef4444',
    fos: '0,5',
    fot: '1,0',
    summary: 'Apta para Industria Cat. 1, 2 y 3 (NCA bajo/medio/alto).',
  },
  ZP: {
    code: 'ZP',
    name: 'Zona Portuaria',
    shortName: 'Portuaria',
    color: '#06b6d4',
    fos: '0,5',
    fot: '—',
    summary: 'Tramos costeros habilitados para muelles, logística e industria.',
  },
  R: {
    code: 'R',
    name: 'Área Rural Productiva',
    shortName: 'Rural',
    color: '#84cc16',
    fos: '—',
    fot: '—',
    summary: 'Interior agropecuario: caminos, vías, escuelas rurales y parques.',
  },
  PA: {
    code: 'PA',
    name: 'Protección Ambiental',
    shortName: 'Prot. Amb.',
    color: '#10b981',
    fos: '—',
    fot: '—',
    summary: 'Paso El Tonelero, barrancas protegidas y A° Las Hermanas (solo Parques).',
  },
};

export const COUT_ZONE_ORDER: readonly CoutZone[] = [
  'U',
  'C',
  'IE',
  'ZP',
  'R',
  'PA',
];

// ============================================================================
// MODO ESTRATEGIA 2040 — SIMCITY 5 MODULAR ANCHORS (11) & MODULES (24)
// Scale bridge: 1 M CR_real = 10 M CR_nom (municipalCost = direct municipal APP share)
// ============================================================================

function scaleBasePoints(
  pts: ReadonlyArray<[number, number]>,
): ReadonlyArray<[number, number]> {
  return pts.map(([x, z]) => [baseToGrid(x), baseToGrid(z)]);
}

export const HERMANAS_EXCLUSION_BOUNDS = {
  minGx: baseToGridInt(60),
  maxGx: baseToGridInt(65) + (GRID_SCALE - 1),
  minGz: baseToGridInt(35),
  maxGz: baseToGridInt(39) + (GRID_SCALE - 1),
} as const;

export const THERMAL_RECOMMENDED_COORDS: readonly [number, number] = [
  baseToGridInt(58),
  baseToGridInt(46),
];

export const POLICY_STANCE_DEFS: Record<
  MunicipalPolicyStance,
  {
    id: MunicipalPolicyStance;
    label: string;
    shortLabel: string;
    summary: string;
    urbanMaintBudget: number;
    ruralMaintBudget: number;
    hospitalSuppliesBudget: number;
    staffAdmin: number;
    staffHospital: number;
    staffTemp: number;
    rateCommerce: number;
    rateTsu: number;
    rateRuralRoad: number;
    rateTruckWeight: number;
  }
> = {
  austeridad: {
    id: 'austeridad',
    label: 'Austeridad Fiscal',
    shortLabel: 'Austeridad',
    summary:
      'Maximiza caja mensual para cofinanciar módulos y contener deuda; exige cuidar ánimo gremial y caminos.',
    urbanMaintBudget: 440,
    ruralMaintBudget: 290,
    hospitalSuppliesBudget: 350,
    staffAdmin: 425,
    staffHospital: 385,
    staffTemp: 60,
    rateCommerce: 1.04,
    rateTsu: 1.04,
    rateRuralRoad: 1.02,
    rateTruckWeight: 1.06,
  },
  equilibrio: {
    id: 'equilibrio',
    label: 'Equilibrio Estratégico',
    shortLabel: 'Equilibrio',
    summary:
      'Balance sano entre servicios urbanos, Hospital Gomendio, red vial rural y capacidad de inversión.',
    urbanMaintBudget: 490,
    ruralMaintBudget: 320,
    hospitalSuppliesBudget: 360,
    staffAdmin: 442,
    staffHospital: 390,
    staffTemp: 78,
    rateCommerce: 1.0,
    rateTsu: 1.0,
    rateRuralRoad: 1.0,
    rateTruckWeight: 1.0,
  },
  expansion_social: {
    id: 'expansion_social',
    label: 'Expansión Social & Servicios',
    shortLabel: 'Expansión',
    summary:
      'Refuerza Hospital Gomendio, mantenimiento rural y alivio comercial SIATSEH; mayor gasto operativo.',
    urbanMaintBudget: 560,
    ruralMaintBudget: 390,
    hospitalSuppliesBudget: 420,
    staffAdmin: 455,
    staffHospital: 410,
    staffTemp: 85,
    rateCommerce: 0.96,
    rateTsu: 0.96,
    rateRuralRoad: 0.96,
    rateTruckWeight: 1.0,
  },
};

const BASE_MODULAR_ANCHORS: readonly AnchorSlotDef[] = [
  {
    id: 'lm_ind_park',
    name: 'Parque Industrial COMIRSA (500 kV)',
    shortName: 'COMIRSA 500 kV',
    subtitle: 'Nodo troncal 500 kV, recuperación térmica, H2 verde y despacho dual',
    localityId: 'villa_norte',
    gx: 29,
    gz: 15.5,
    coutZone: 'IE',
    maxSlots: 3,
    landmarkIds: ['lm_ind_park'],
    moduleIds: ['M1.1-PRK', 'M1.2-PRK', 'M1.3-PRK'],
  },
  {
    id: 'lm_steelworks',
    name: 'Acería Ribereña del Norte (Ternium)',
    shortName: 'Acería Ternium',
    subtitle: 'Metalurgia verde H2-DRI/EAF, carbonatación de escoria y cogeneración ORC',
    localityId: 'villa_norte',
    gx: 33,
    gz: 14,
    coutZone: 'IE',
    maxSlots: 2,
    landmarkIds: ['lm_steelworks'],
    moduleIds: ['M2.1-ACE', 'M2.2-ACE'],
  },
  {
    id: 'lm_grain_port',
    name: 'Terminal Portuaria Cerealera (Bunge) & Hidrovía',
    shortName: 'Puerto Bunge',
    subtitle: 'Cold-ironing, trazabilidad espectrométrica EUDR/CBAM y diplomacia ZEE',
    localityId: 'ramallo',
    gx: 51.5,
    gz: 26.5,
    coutZone: 'ZP',
    maxSlots: 2,
    landmarkIds: ['lm_grain_port'],
    moduleIds: ['M2.3-PRT', 'M6.2-ZEE'],
  },
  {
    id: 'lm_wood_plant',
    name: 'Planta Maderera del Litoral (Fiplasto)',
    shortName: 'Maderera Fiplasto',
    subtitle: 'Ingeniería CLT, cascos compuestos livianos y estructuras bio-acústicas',
    localityId: 'ramallo',
    gx: 53,
    gz: 32,
    coutZone: 'IE',
    maxSlots: 2,
    landmarkIds: ['lm_wood_plant'],
    moduleIds: ['M2.4-MAD'],
  },
  {
    id: 'lm_meat_biogas',
    name: 'Frigorífico Pampeano + BioEnergía (ArreBeef)',
    shortName: 'Frigorífico ArreBeef',
    subtitle: 'Upgrading RNG + Bio-CO2/SAF y microrred bio-térmica firme 18-28 MW',
    localityId: 'perez_millan',
    gx: 41,
    gz: 64,
    coutZone: 'IE',
    maxSlots: 2,
    landmarkIds: ['lm_meat_biogas'],
    moduleIds: ['M3.1-FRG', 'M3.2-FRG'],
  },
  {
    id: 'lm_coop_silos',
    name: 'Cooperativa Agraria Central',
    shortName: 'Coop. Agraria',
    subtitle: 'Hub agro-robótico solar-BESS y custodia federada de carbono en suelo',
    localityId: 'villa_ramallo',
    gx: 38,
    gz: 34,
    coutZone: 'IE',
    maxSlots: 2,
    landmarkIds: ['lm_coop_silos'],
    moduleIds: ['M3.3-COP'],
  },
  {
    id: 'coospral_water',
    name: 'COOSPRAL — Cooperativa de Agua y Saneamiento',
    shortName: 'COOSPRAL Agua',
    subtitle: 'Pulido terciario, anillo de agua regenerada industrial y microrred de lodos',
    localityId: 'ramallo',
    gx: 54,
    gz: 35,
    secondaryCoords: [[41, 35]],
    coutZone: 'U',
    maxSlots: 3,
    landmarkIds: ['lm_coospral', 'lm_coospral_vr'],
    moduleIds: ['MC.1-COO', 'MC.2-COO', 'MC.3-COO'],
  },
  {
    id: 'eest_campus',
    name: 'EEST N° 1, N° 2, N° 3 · Centro Gaeto · UTN San Nicolás',
    shortName: 'Red EEST / UTN',
    subtitle: 'Talento técnico, metrología, grid-forming rural y auditoría algorítmica SCADA',
    localityId: 'villa_ramallo',
    gx: 42,
    gz: 35,
    secondaryCoords: [
      [38, 64],
      [56, 36],
    ],
    coutZone: 'U',
    maxSlots: 3,
    landmarkIds: ['lm_school_zino', 'lm_school_mutti', 'lm_school_ej', 'lm_school_bh'],
    moduleIds: ['M4.1-E1', 'M4.2-E2', 'M4.3-E3'],
  },
  {
    id: 'civic_health',
    name: 'Palacio Municipal & Hospital José María Gomendio',
    shortName: 'Palacio & Hospital',
    subtitle: 'Búnker clínico Tier 0, hidroterapia, Fondo Soberano y Doble Llave',
    localityId: 'ramallo',
    gx: 56,
    gz: 36,
    secondaryCoords: [[53, 34]],
    coutZone: 'U',
    maxSlots: 2,
    landmarkIds: ['lm_hospital', 'lm_city_hall'],
    moduleIds: ['M5.2-HOS', 'M5.3-PAL'],
  },
  {
    id: 'rail_network',
    name: 'Red Ferroviaria FC Mitre & FC Belgrano Cargas',
    shortName: 'Red Ferroviaria',
    subtitle: 'Metro-tranvía autónomo Mitre y rótula ferro-energética Belgrano–Zino–Mitre',
    localityId: 'villa_ramallo',
    gx: 42,
    gz: 35,
    secondaryCoords: [
      [37, 66],
      [59, 51],
      [31, 50],
    ],
    coutZone: 'C',
    maxSlots: 2,
    landmarkIds: ['lm_station_vr', 'lm_station_pm', 'lm_station_ep'],
    moduleIds: ['M5.1-FER', 'M6.1-TRN'],
  },
  {
    id: 'geopark_thermal',
    name: 'Eje 7: Geoparque Barrancas del Paraná & Termalismo',
    shortName: 'Geoparque & Termal',
    subtitle: 'Senderos PA en Tonelero, núcleo termal cerrado C/U y blindaje A° Las Hermanas',
    localityId: 'paso_tonelero',
    gx: 40.5,
    gz: 17.5,
    secondaryCoords: [
      [58, 46],
      [58, 50],
    ],
    coutZone: 'PA',
    maxSlots: 3,
    landmarkIds: ['lm_tonelero'],
    moduleIds: ['M7.1-GEO', 'M7.2-TER', 'M7.3-PAT'],
  },
];

export const MODULAR_ANCHORS: readonly AnchorSlotDef[] = BASE_MODULAR_ANCHORS.map(
  (a) => ({
    ...a,
    gx: baseToGridInt(a.gx),
    gz: baseToGridInt(a.gz),
    secondaryCoords: a.secondaryCoords?.map(([sx, sz]) => [
      baseToGridInt(sx),
      baseToGridInt(sz),
    ]) as Array<[number, number]> | undefined,
  }),
);

const BASE_MODULAR_MODULES: readonly ModularModuleDef[] = [
  // ---- EJE 1: COMIRSA 500 kV (3 slots) ----
  {
    id: 'M1.1-PRK',
    anchorId: 'lm_ind_park',
    slotIndex: 1,
    axis: 'P1',
    name: 'Recuperación Térmica y Desalación Cerrada 500 kV',
    shortName: 'Heat & Ultrapura',
    polarity: 'K',
    rkShift: 8,
    capexReal: 320,
    capexNom: 3200,
    municipalCost: 960,
    privateAppSharePct: 70,
    monthlyNetReal: 7.5,
    monthlyNetNom: 75,
    baseBuildMonths: 8,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    minAiEngIndex: 1.8,
    prerequisiteModules: ['MC.1-COO'],
    coutZonesAllowed: ['IE'],
    gx: 28,
    gz: 15.5,
    loopCategory: 'water',
    flowTargets: [
      [33, 14],
      [54, 35],
    ],
    inputsSummary: '85-160 MWth rechazo cómputo + 3.500 m³/d retorno MC.1-COO (trat. >=72%)',
    output2ndOrder: '2.400-4.200 m³/d agua ultrapura + 45-90 MWth calor cerrado sin descarga al Paraná',
    downstream3rdOrder: 'Alimenta M1.2-PRK (H2), M2.1-ACE (acero) y +2.800 m³/d retorno a COOSPRAL',
    safeguardNote: 'Recirculación >=92% hacia A° Ramallo y cero descarga térmica si Paraná < 1,8 m.',
    jobsDelta: 95,
    computeDeltaMW: 45,
  },
  {
    id: 'M1.2-PRK',
    anchorId: 'lm_ind_park',
    slotIndex: 2,
    axis: 'P1',
    name: 'Electrólisis Modular H2 Verde & BESS Grid-Forming',
    shortName: 'H2 Verde & BESS',
    polarity: 'r',
    rkShift: -8,
    capexReal: 520,
    capexNom: 5200,
    municipalCost: 1180,
    privateAppSharePct: 77,
    monthlyNetReal: 10.2,
    monthlyNetNom: 102,
    baseBuildMonths: 9,
    floorPhysicalMonths: 5,
    requiredCertLevel: 1,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['IE'],
    gx: 29,
    gz: 15.5,
    loopCategory: 'energy',
    flowTargets: [
      [33, 14],
      [51.5, 26.5],
      [42, 35],
    ],
    inputsSummary: '35-80 MW excedente solar + agua ultrapura M1.1-PRK + cert. EEST Nv 1',
    output2ndOrder: '14-32 t/d H2 verde + 180 MWh BESS grid-forming de inercia sintética',
    downstream3rdOrder: 'Provee H2 a M2.1-ACE (acero CBAM) y celdas a M2.3-PRT / M5.1-FER',
    safeguardNote: 'Cortina forestal radio 2 y distancia >=3 celdas del Arroyo Ramallo.',
    jobsDelta: 115,
    renewableDeltaMW: 55,
    storageDeltaMWh: 180,
  },
  {
    id: 'M1.3-PRK',
    anchorId: 'lm_ind_park',
    slotIndex: 3,
    axis: 'P1',
    name: 'Telemetría PPA Dual 500 kV y Despacho Cívico Tier 0',
    shortName: 'PPA Dual Tier 0',
    polarity: 'hibrido',
    rkShift: 0,
    capexReal: 185,
    capexNom: 1850,
    municipalCost: 680,
    privateAppSharePct: 63,
    monthlyNetReal: 6.2,
    monthlyNetNom: 62,
    baseBuildMonths: 6,
    floorPhysicalMonths: 3,
    requiredCertLevel: 2,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['IE', 'U'],
    gx: 29,
    gz: 16.5,
    loopCategory: 'energy',
    flowTargets: [
      [53, 34],
      [54, 35],
      [33, 14],
      [56, 36],
    ],
    inputsSummary: 'Telemetría 500 kV + auditoría SCADA Nivel 2 (M4.3-E3)',
    output2ndOrder: 'Blinda Tier 0 (Hospital/COOSPRAL/EEST) y PyMEs: -65% desplazamiento eléctrico',
    downstream3rdOrder: 'Protege ~4.200 empleos industriales, baja estrés COOSPRAL y nutre Fondo Soberano',
    safeguardNote: 'NCA 1 sin impacto hídrico ni térmico; audita precios marginales IA.',
    jobsDelta: 65,
    firmPowerDeltaMW: 35,
  },

  // ---- EJE 2: INDUSTRIA PESADA Y PUERTO (4 modules) ----
  {
    id: 'M2.1-ACE',
    anchorId: 'lm_steelworks',
    slotIndex: 1,
    axis: 'P2',
    name: 'Metalurgia H2-DRI / EAF y Carbonatación Mineral de Escoria',
    shortName: 'Acero CBAM H2-DRI',
    polarity: 'K',
    rkShift: 14,
    capexReal: 780,
    capexNom: 7800,
    municipalCost: 1450,
    privateAppSharePct: 81,
    monthlyNetReal: 15.0,
    monthlyNetNom: 150,
    baseBuildMonths: 11,
    floorPhysicalMonths: 6,
    requiredCertLevel: 1,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['IE'],
    gx: 34,
    gz: 14,
    loopCategory: 'bio_circular',
    flowTargets: [
      [51.5, 26.5],
      [43, 22],
    ],
    inputsSummary: '90-145 MW firmes + H2 (M1.2) + 18-35 t/d bio-CO2 (M3.1 vía Belgrano-Mitre)',
    output2ndOrder: 'Acero verde CBAM (<=0,45 t CO2/t) + agregados carbonatados inertes',
    downstream3rdOrder: 'Elimina cautelar ambiental, exporta por M2.3-PRT y consolida barrancas PA en M7.1-GEO',
    safeguardNote: 'Circuito cerrado >=92%, cero vertido al A° Ramallo y cortina hacia Savio.',
    jobsDelta: 140,
    firmPowerDeltaMW: 30,
  },
  {
    id: 'M2.2-ACE',
    anchorId: 'lm_steelworks',
    slotIndex: 2,
    axis: 'P2',
    name: 'Recuperación de Calor de Colada ORC y Perfilería Naval CNC',
    shortName: 'ORC & Perfilería',
    polarity: 'hibrido',
    rkShift: 3,
    capexReal: 360,
    capexNom: 3600,
    municipalCost: 920,
    privateAppSharePct: 74,
    monthlyNetReal: 8.4,
    monthlyNetNom: 84,
    baseBuildMonths: 7,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    coutZonesAllowed: ['IE'],
    gx: 32,
    gz: 15,
    loopCategory: 'energy',
    flowTargets: [
      [53, 32],
      [42, 35],
    ],
    inputsSummary: 'Gases EAF 450-750 °C + palanquilla verde + técnicos EEST N° 1',
    output2ndOrder: '15-28 MW eléctricos ORC recuperados + perfilería naval/ferroviaria (-90% polvo)',
    downstream3rdOrder: 'Abastece cuadernas a M2.4-MAD, traviesas a M5.1/M6.1 y mejora aire en Savio',
    safeguardNote: 'NCA 2 cerrado; protege Savio y Paso El Tonelero de material particulado.',
    jobsDelta: 110,
    firmPowerDeltaMW: 22,
  },
  {
    id: 'M2.3-PRT',
    anchorId: 'lm_grain_port',
    slotIndex: 1,
    axis: 'P2',
    name: 'Muelle Cold-Ironing, Trazabilidad EUDR/CBAM y Riel Fluvial',
    shortName: 'Cold-Ironing & EUDR',
    polarity: 'K',
    rkShift: 8,
    capexReal: 440,
    capexNom: 4400,
    municipalCost: 1120,
    privateAppSharePct: 75,
    monthlyNetReal: 10.2,
    monthlyNetNom: 102,
    baseBuildMonths: 8,
    floorPhysicalMonths: 4,
    requiredCertLevel: 1,
    minEestTalent: 45,
    coutZonesAllowed: ['ZP'],
    gx: 52.5,
    gz: 25.5,
    loopCategory: 'energy',
    flowTargets: [
      [72, 33],
      [42, 35],
    ],
    inputsSummary: '14-26 MW protegidos + talento EEST >= 45 + cargas de M2.1/M3.1/M3.3',
    output2ndOrder: 'Embarque cero-emisiones (shore power), pasaporte EUDR/CBAM y factor bajante 0,92',
    downstream3rdOrder: '+12-18% prima FOB para agro/acero, desvía 50% carga a tren nocturno y limpia costanera',
    safeguardNote: 'Prohibido dragar o extender muelles al sur de gz=36 hacia A° Las Hermanas / Camping.',
    jobsDelta: 125,
  },
  {
    id: 'M2.4-MAD',
    anchorId: 'lm_wood_plant',
    slotIndex: 1,
    axis: 'P2',
    name: 'Madera Laminada Cruzada (CLT), Cascos Compuestos y Bio-Acústica',
    shortName: 'CLT & Cascos Comp.',
    polarity: 'r',
    rkShift: -12,
    capexReal: 245,
    capexNom: 2450,
    municipalCost: 760,
    privateAppSharePct: 69,
    monthlyNetReal: 6.8,
    monthlyNetNom: 68,
    baseBuildMonths: 7,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    minEestTalent: 40,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['IE'],
    gx: 54,
    gz: 32,
    loopCategory: 'bio_circular',
    flowTargets: [
      [43, 22],
      [58, 46],
    ],
    inputsSummary: 'Eucalipto certificado + bio-resinas M3.1-FRG + talento EEST >= 40',
    output2ndOrder: 'Vigas CLT, cascos bajo calado (-18% calado) y pasarelas/pantallas bio-acústicas',
    downstream3rdOrder: 'Provee pasarelas sin hormigón a M7.1-GEO y barreras <=45 dBA a M7.3-PAT',
    safeguardNote: 'Sin formaldehído; prohibida tala de bosque nativo en Tonelero o Lechiguanas.',
    jobsDelta: 105,
  },

  // ---- EJE 3: AGRO-BIOECONOMÍA (3 modules) ----
  {
    id: 'M3.1-FRG',
    anchorId: 'lm_meat_biogas',
    slotIndex: 1,
    axis: 'P3',
    name: 'Upgrading Biogás a RNG, Bio-CO2 Puro y Precursores SAF',
    shortName: 'RNG, Bio-CO2 & SAF',
    polarity: 'r',
    rkShift: -9,
    capexReal: 420,
    capexNom: 4200,
    municipalCost: 980,
    privateAppSharePct: 77,
    monthlyNetReal: 9.6,
    monthlyNetNom: 96,
    baseBuildMonths: 8,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['IE'],
    gx: 42,
    gz: 64,
    loopCategory: 'bio_circular',
    flowTargets: [
      [31, 50],
      [33, 14],
      [53, 32],
    ],
    inputsSummary: 'Biogás ArreBeef + rastrojos M3.3 + efluente frigorífico cerrado (cero agua potable)',
    output2ndOrder: 'Biometano RNG + 18-35 t/d Bio-CO2 puro + bio-resinas/SAF + 1.200 m³/d agua reg.',
    downstream3rdOrder: 'Envía bio-CO2 por Belgrano->Zino->Mitre a M2.1-ACE y bio-resinas a M2.4-MAD',
    safeguardNote: 'Cero vuelco orgánico a cabeceras del A° Las Hermanas (-8 estrés cuenca).',
    jobsDelta: 120,
    renewableDeltaMW: 12,
  },
  {
    id: 'M3.2-FRG',
    anchorId: 'lm_meat_biogas',
    slotIndex: 2,
    axis: 'P3',
    name: 'Microrred Bio-Térmica Firme del Sur (18-28 MW)',
    shortName: 'Bio-Térmica Sur',
    polarity: 'r',
    rkShift: -8,
    capexReal: 280,
    capexNom: 2800,
    municipalCost: 780,
    privateAppSharePct: 72,
    monthlyNetReal: 6.2,
    monthlyNetNom: 62,
    baseBuildMonths: 7,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    minEestTalent: 38,
    prerequisiteModules: ['M3.1-FRG'],
    coutZonesAllowed: ['IE'],
    gx: 41,
    gz: 63,
    loopCategory: 'energy',
    flowTargets: [
      [38, 64],
      [37, 66],
    ],
    inputsSummary: 'Biogás/RNG de M3.1-FRG + técnicos EEST N° 2 (talento >= 38)',
    output2ndOrder: '+22 MW bioenergía firme despachable 24/7 sin dependencia del Río Paraná',
    downstream3rdOrder: 'Respalda Pérez Millán, cargadores FC Belgrano (M6.1-TRN) y bombeo sanitario',
    safeguardNote: 'Cero dependencia de refrigeración fluvial; insonorizada con cortina hacia Pérez Millán.',
    jobsDelta: 85,
    firmPowerDeltaMW: 22,
    storageDeltaMWh: 24,
  },
  {
    id: 'M3.3-COP',
    anchorId: 'lm_coop_silos',
    slotIndex: 1,
    axis: 'P3',
    name: 'Hub Agro-Robótico Solar-BESS y Vault de Carbono en Suelo',
    shortName: 'Agro-Robótica & Vault',
    polarity: 'r',
    rkShift: -12,
    capexReal: 310,
    capexNom: 3100,
    municipalCost: 840,
    privateAppSharePct: 73,
    monthlyNetReal: 7.8,
    monthlyNetNom: 78,
    baseBuildMonths: 7,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['IE', 'R'],
    gx: 37,
    gz: 34,
    loopCategory: 'bio_circular',
    flowTargets: [
      [44, 58],
      [13.5, 36],
      [51.5, 26.5],
    ],
    inputsSummary: 'Recarga solar-BESS + telemetría RTK en Mutti/Zino/El Júpiter/Las Bahamas',
    output2ndOrder: 'Enjambres eléctricos cero-labranza (-70% agroquímicos) y custodia federada EUDR',
    downstream3rdOrder: 'Limpia escorrentía de A° Las Hermanas (-12 estrés cuenca) y eleva prima FOB',
    safeguardNote: 'Respeta franja 300 m (Ord. 5133/15) y prohíbe tránsito pesado en PA Tonelero.',
    jobsDelta: 110,
    renewableDeltaMW: 36,
    storageDeltaMWh: 90,
  },

  // ---- COOSPRAL AGUA Y SANEAMIENTO (3 slots) ----
  {
    id: 'MC.1-COO',
    anchorId: 'coospral_water',
    slotIndex: 1,
    axis: 'PC',
    name: 'Planta Modular de Pulido Terciario y Biorremediación Cloacal',
    shortName: 'Pulido Terciario',
    polarity: 'hibrido',
    rkShift: -4,
    capexReal: 1350,
    capexNom: 13500,
    municipalCost: 1150,
    privateAppSharePct: 70,
    monthlyNetReal: 8.0,
    monthlyNetNom: 80,
    baseBuildMonths: 7,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    coutZonesAllowed: ['U', 'C'],
    gx: 54,
    gz: 35,
    loopCategory: 'water',
    flowTargets: [
      [41, 35],
      [53, 34],
      [58, 46],
    ],
    inputsSummary: '8.500-11.500 m³/d efluente urbano + membranas UF/RO + operadores EEST 1/3',
    output2ndOrder: '7.800-8.970 m³/d agua regenerada + tratamiento cloacal salta de 62% a 95-97%',
    downstream3rdOrder: 'Precondición obligatoria de MC.2-COO, MC.3-COO, M1.1-PRK y M7.2-TER',
    safeguardNote: 'Cero vuelcos al A° Las Hermanas (<=1,65) y reduce estrés de cuenca -14 pts.',
    jobsDelta: 80,
  },
  {
    id: 'MC.2-COO',
    anchorId: 'coospral_water',
    slotIndex: 2,
    axis: 'PC',
    name: 'Anillo Hidráulico de Agua Regenerada Industrial',
    shortName: 'Anillo Regenerado',
    polarity: 'hibrido',
    rkShift: 2,
    capexReal: 1650,
    capexNom: 16500,
    municipalCost: 1280,
    privateAppSharePct: 75,
    monthlyNetReal: 14.5,
    monthlyNetNom: 145,
    baseBuildMonths: 8,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    prerequisiteModules: ['MC.1-COO'],
    coutZonesAllowed: ['U', 'C', 'IE', 'ZP'],
    gx: 41,
    gz: 35,
    loopCategory: 'water',
    flowTargets: [
      [25, 21],
      [33, 14],
      [58, 46],
    ],
    inputsSummary: 'Agua regenerada de MC.1-COO (>=5.000 m³/d) + ducto paralelo a FC Mitre',
    output2ndOrder: 'Make-up industrial cerrado: libera +45 MW de riverCoolingBudgetMW en La Niña',
    downstream3rdOrder: 'Abastece COMIRSA, Acería Ternium, M7.2-TER y redes secas anti-incendio',
    safeguardNote: 'Prohibido cruzar PA Paso El Tonelero (radio 4,9); recirculación >=92%.',
    jobsDelta: 75,
  },
  {
    id: 'MC.3-COO',
    anchorId: 'coospral_water',
    slotIndex: 3,
    axis: 'PC',
    name: 'Digestión de Lodos a Biogás, Bomba-Solar y Telemetría IoT',
    shortName: 'Lodos & Isla Solar',
    polarity: 'r',
    rkShift: -10,
    capexReal: 780,
    capexNom: 7800,
    municipalCost: 780,
    privateAppSharePct: 65,
    monthlyNetReal: 9.5,
    monthlyNetNom: 95,
    baseBuildMonths: 6,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    prerequisiteModules: ['MC.1-COO'],
    coutZonesAllowed: ['U'],
    gx: 54,
    gz: 36,
    loopCategory: 'water',
    flowTargets: [
      [53, 34],
      [41, 35],
    ],
    inputsSummary: 'Lodos estabilizados MC.1-COO + 1,8 MWp solar techos + BESS 4,5 MWh',
    output2ndOrder: '2,4 MW firmes en isla sanitaria + -38% pérdidas de red (estrés COOSPRAL <15%)',
    downstream3rdOrder: 'Isla energética-hídrica 72 h con Hospital Gomendio (M5.2-HOS)',
    safeguardNote: 'Biodigestor hermético sin olores en zona U; inmuniza agua ante crowding-out.',
    jobsDelta: 55,
    firmPowerDeltaMW: 3,
    renewableDeltaMW: 4,
    storageDeltaMWh: 12,
  },

  // ---- EJE 4: EDUCACIÓN TÉCNICA EEST 1/2/3 + GAETO + UTN (3 slots) ----
  {
    id: 'M4.1-E1',
    anchorId: 'eest_campus',
    slotIndex: 1,
    axis: 'P4',
    name: 'Metrología Alimentaria y Automatización (EEST N° 1 Villa Ramallo)',
    shortName: 'EEST 1 Metrología',
    polarity: 'hibrido',
    rkShift: 0,
    capexReal: 1350,
    capexNom: 13500,
    municipalCost: 720,
    privateAppSharePct: 55,
    monthlyNetReal: 3.0,
    monthlyNetNom: 30,
    baseBuildMonths: 5,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    coutZonesAllowed: ['U'],
    gx: 42,
    gz: 36,
    loopCategory: 'audit',
    flowTargets: [
      [38, 34],
      [33, 14],
      [54, 35],
    ],
    inputsSummary: 'Talleres Electromecánica y Alimentos EEST N° 1 "Bonifacio Velázquez" + UTN',
    output2ndOrder: '+20 Talento EEST, +18 pp cobertura humana, Auditoría Nv 1 y lab. bromatológico',
    downstream3rdOrder: 'Destraba M1.2, M2.3, M2.4, M3.2, M7.2-TER y certifica agua COOSPRAL',
    safeguardNote: 'Efluentes de laboratorio neutralizados; cero impacto sobre A° Las Hermanas.',
    jobsDelta: 95,
  },
  {
    id: 'M4.2-E2',
    anchorId: 'eest_campus',
    slotIndex: 2,
    axis: 'P4',
    name: 'Banco Grid-Forming y Retrofit Ferro-Rural (EEST N° 2 Pérez Millán)',
    shortName: 'EEST 2 Microgrids',
    polarity: 'r',
    rkShift: -14,
    capexReal: 1150,
    capexNom: 11500,
    municipalCost: 660,
    privateAppSharePct: 50,
    monthlyNetReal: 4.0,
    monthlyNetNom: 40,
    baseBuildMonths: 5,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    coutZonesAllowed: ['U', 'R'],
    gx: 38,
    gz: 64,
    loopCategory: 'audit',
    flowTargets: [
      [41, 64],
      [37, 66],
      [15, 36],
    ],
    inputsSummary: 'Talleres Electromecánica EEST N° 2 "Héroes de Malvinas" + aula satélite Mutti',
    output2ndOrder: '+18 Talento EEST, +15 pp cobertura, Auditoría Nv 1 y kits retrofit eléctrico',
    downstream3rdOrder: 'Destraba M3.2-FRG, M3.3-COP, M6.1-TRN(r) y reduce mantenimiento rural 30%',
    safeguardNote: 'Reciclado LFP obligatorio sin vertido en cuencas rurales del sur.',
    jobsDelta: 85,
    renewableDeltaMW: 14,
    storageDeltaMWh: 36,
  },
  {
    id: 'M4.3-E3',
    anchorId: 'eest_campus',
    slotIndex: 3,
    axis: 'P4',
    name: 'Sala Soberana de Gemelos y Auditoría SCADA (EEST N° 3 / Gaeto / UTN)',
    shortName: 'EEST 3 & UTN SCADA',
    polarity: 'hibrido',
    rkShift: 0,
    capexReal: 1750,
    capexNom: 17500,
    municipalCost: 890,
    privateAppSharePct: 55,
    monthlyNetReal: 7.0,
    monthlyNetNom: 70,
    baseBuildMonths: 6,
    floorPhysicalMonths: 4,
    requiredCertLevel: 0,
    coutZonesAllowed: ['U'],
    gx: 56,
    gz: 35,
    loopCategory: 'audit',
    flowTargets: [
      [25, 21],
      [56, 36],
      [43, 22],
      [51.5, 26.5],
    ],
    inputsSummary: 'EEST N° 3 Informática + Centro Gaeto + puente UTN San Nicolás + micro-clúster',
    output2ndOrder: '+24 Talento EEST, Auditoría Nv 2-3 (Llave 1) y gemelo hidrológico-eléctrico',
    downstream3rdOrder: 'Habilita Doble Llave con M5.3-PAL (-25 pp captura), M1.3-PRK y M6.1/M6.2',
    safeguardNote: 'Presupuesto independiente blindado; telemetría abierta sobre A° Las Hermanas.',
    jobsDelta: 110,
    computeDeltaMW: 15,
  },

  // ---- EJE 5: URBANISMO, SALUD Y GOBERNANZA (3 modules) ----
  {
    id: 'M5.1-FER',
    anchorId: 'rail_network',
    slotIndex: 1,
    axis: 'P5',
    name: 'Metro-Tranvía Autónomo FC Mitre y Corredor Verde El Paraíso–Tonelero',
    shortName: 'Metro-Tranvía Mitre',
    polarity: 'hibrido',
    rkShift: -8,
    capexReal: 3800,
    capexNom: 38000,
    municipalCost: 1380,
    privateAppSharePct: 75,
    monthlyNetReal: 13.0,
    monthlyNetNom: 130,
    baseBuildMonths: 9,
    floorPhysicalMonths: 5,
    requiredCertLevel: 0,
    minAiEngIndex: 1.8,
    coutZonesAllowed: ['U', 'C', 'R'],
    gx: 42,
    gz: 35,
    loopCategory: 'geopark',
    flowTargets: [
      [29, 22],
      [59, 51],
      [43, 22],
    ],
    inputsSummary: 'Traza FC Mitre existente + cargadores rápidos + señalización IA (reprograma legado)',
    output2ndOrder: 'Metro-tranvía cada 12 min Savio–Villa Ramallo–El Paraíso (-58% tráfico PA/Hermanas)',
    downstream3rdOrder: 'Acceso cero-autos a M7.1-GEO y M7.2-TER; reduce estrés hídrico -10 pts',
    safeguardNote: 'Cero vías nuevas dentro de PA; últimos 400 m a Tonelero peatonales/bici.',
    jobsDelta: 130,
  },
  {
    id: 'M5.2-HOS',
    anchorId: 'civic_health',
    slotIndex: 1,
    axis: 'P5',
    name: 'Búnker Tier 0, Telemedicina e Hidroterapia Clínica (Hospital Gomendio)',
    shortName: 'Hospital Tier 0',
    polarity: 'hibrido',
    rkShift: 0,
    capexReal: 920,
    capexNom: 9200,
    municipalCost: 820,
    privateAppSharePct: 20,
    monthlyNetReal: 4.0,
    monthlyNetNom: 40,
    baseBuildMonths: 6,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    coutZonesAllowed: ['U'],
    gx: 53,
    gz: 34,
    loopCategory: 'water',
    flowTargets: [
      [54, 35],
      [58, 46],
    ],
    inputsSummary: '2 MW Tier 0 + 450 m³/d COOSPRAL + telemedicina M4.3-E3 + planta sanitaria',
    output2ndOrder: 'Autonomía clínica 72-96 h, telemedicina 5 parajes y unidad de hidroterapia',
    downstream3rdOrder: 'Desestacionaliza +22% M7.2-TER lunes-jueves y eleva ánimo gremial +12',
    safeguardNote: 'Residuos patogénicos encapsulados; cero descarga a MC.1-COO o A° Las Hermanas.',
    jobsDelta: 90,
  },
  {
    id: 'M5.3-PAL',
    anchorId: 'civic_health',
    slotIndex: 2,
    axis: 'P5',
    name: 'Fondo Soberano, Dividendo Ciudadano y Doble Llave (Palacio Municipal)',
    shortName: 'Fondo Soberano & Llave 2',
    polarity: 'hibrido',
    rkShift: 0,
    capexReal: 680,
    capexNom: 6800,
    municipalCost: 680,
    privateAppSharePct: 10,
    monthlyNetReal: 11.0,
    monthlyNetNom: 110,
    baseBuildMonths: 5,
    floorPhysicalMonths: 3,
    requiredCertLevel: 2,
    prerequisiteModules: ['M4.3-E3'],
    coutZonesAllowed: ['U'],
    gx: 56,
    gz: 36,
    loopCategory: 'audit',
    flowTargets: [
      [43, 22],
      [54, 35],
      [53, 34],
    ],
    inputsSummary: 'Dictámenes M4.3-E3 (Nv >=2) + tablero de flujos + 10 delegados territoriales',
    output2ndOrder: 'Fondo Soberano Municipal (20% dividendo + 12% canon termal) y Regla de Doble Llave',
    downstream3rdOrder: 'Destraba M6.1-TRN y M6.2-ZEE, frena captura corporativa y blinda EEST/Hospital',
    safeguardNote: 'Veto automático ante perforación de PA Paso El Tonelero o A° Las Hermanas.',
    jobsDelta: 60,
  },

  // ---- EJE 6: VÍNCULOS GLOBALES DUALES r/K (2 modules) ----
  {
    id: 'M6.1-TRN',
    anchorId: 'rail_network',
    slotIndex: 2,
    axis: 'P6',
    name: 'Rótula Ferro-Energética Transpampeana (Belgrano–Zino–Mitre)',
    shortName: 'Consorcio Transpampeano',
    polarity: 'dual',
    rkShift: -18,
    rkShiftR: -18,
    rkShiftK: 18,
    capexReal: 18500,
    capexNom: 185000,
    municipalCost: 1850,
    municipalCostR: 1850,
    municipalCostK: 2600,
    privateAppSharePct: 88,
    monthlyNetReal: 24.0,
    monthlyNetNom: 240,
    baseBuildMonths: 12,
    floorPhysicalMonths: 7,
    requiredCertLevel: 2,
    minMonth: 19,
    maxMonth: 108,
    requiresDobleLlave: true,
    coutZonesAllowed: ['C', 'R'],
    gx: 31,
    gz: 50,
    loopCategory: 'bio_circular',
    flowTargets: [
      [37, 66],
      [42, 35],
      [33, 14],
      [12, 57],
    ],
    inputsSummary: 'Ventana Tycoons (Mes 19-108) + Doble Llave (M4.3-E3 + M5.3-PAL) + empalme Zino',
    output2ndOrder: 'Migra 65% camiones RP 51 a riel; (r) +80 MWp/240 MWh BESS o (K) +140 MW 500 kV',
    downstream3rdOrder: 'Conecta bio-CO2 M3.1->M2.1, granos a M2.3-PRT y trenes turísticos al Eje 7',
    safeguardNote: 'Cláusula sunset obligatoria; prohibido take-or-pay e invasión de PA Tonelero.',
    jobsDelta: 210,
    firmPowerDeltaMW: 80,
    renewableDeltaMW: 80,
    storageDeltaMWh: 240,
  },
  {
    id: 'M6.2-ZEE',
    anchorId: 'lm_grain_port',
    slotIndex: 2,
    axis: 'P6',
    name: 'Arbitraje Hidrovía, Tratado Lechiguanas y Nube Federada ZEE',
    shortName: 'ZEE & Bonos Azules',
    polarity: 'dual',
    rkShift: -20,
    rkShiftR: -20,
    rkShiftK: 20,
    capexReal: 3100,
    capexNom: 31000,
    municipalCost: 1420,
    municipalCostR: 1420,
    municipalCostK: 2150,
    privateAppSharePct: 85,
    monthlyNetReal: 21.0,
    monthlyNetNom: 210,
    baseBuildMonths: 10,
    floorPhysicalMonths: 6,
    requiredCertLevel: 2,
    requiresDobleLlave: true,
    coutZonesAllowed: ['U', 'ZP'],
    gx: 51.5,
    gz: 27.5,
    loopCategory: 'audit',
    flowTargets: [
      [67, 16],
      [72, 33],
      [56, 36],
    ],
    inputsSummary: 'Doble Llave (M4.3-E3 + M5.3-PAL) + Auditoría Nv >= 2 + fibra IXP',
    output2ndOrder: 'Nube soberana I-REC (r) o ZEE hiper-cómputo (K) + Tratado Bonos Azules (-75% humo)',
    downstream3rdOrder: 'Limpia humo de Islas Lechiguanas para M7.1/M7.2 y amortigua obsolescencia',
    safeguardNote: 'Sin exenciones sobre Performance Zoning, PA Tonelero ni A° Las Hermanas.',
    jobsDelta: 175,
    computeDeltaMW: 85,
  },

  // ---- EJE 7: GEOPARQUE BARRANCAS DEL PARANÁ & TERMALISMO (3 slots) ----
  {
    id: 'M7.1-GEO',
    anchorId: 'geopark_thermal',
    slotIndex: 1,
    axis: 'P7',
    name: 'Geoparque Barrancas del Paraná y Senderos Paleontológicos PA',
    shortName: 'Geoparque PA',
    polarity: 'r',
    rkShift: -12,
    capexReal: 620,
    capexNom: 6200,
    municipalCost: 620,
    privateAppSharePct: 30,
    monthlyNetReal: 6.5,
    monthlyNetNom: 65,
    baseBuildMonths: 5,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    coutZonesAllowed: ['PA'],
    gx: 43,
    gz: 22,
    loopCategory: 'geopark',
    flowTargets: [
      [58, 46],
      [56, 36],
    ],
    inputsSummary: 'Parcelas PA con park_forest + pasarelas CLT (M2.4) + sensores LoRaWAN (M4.3)',
    output2ndOrder: 'Corredor paleontológico y geo-sensorizado: conservación barrancas 74%->94%',
    downstream3rdOrder: 'Valida Bonos Azules (M6.2-ZEE), extiende estadía en M7.2-TER y alerta erosión',
    safeguardNote: 'Solo park_forest y pilotes desmontables; prohibido hormigón o muelles en PA.',
    jobsDelta: 55,
  },
  {
    id: 'M7.2-TER',
    anchorId: 'geopark_thermal',
    slotIndex: 2,
    axis: 'P7',
    name: 'Complejo Termal de Circuito Cerrado e Intercambio Geotérmico',
    shortName: 'Termal Cerrado C/U',
    polarity: 'hibrido',
    rkShift: -6,
    capexReal: 3400,
    capexNom: 34000,
    municipalCost: 1180,
    privateAppSharePct: 80,
    monthlyNetReal: 14.0,
    monthlyNetNom: 140,
    baseBuildMonths: 8,
    floorPhysicalMonths: 5,
    requiredCertLevel: 1,
    prerequisiteModules: ['MC.1-COO'],
    coutZonesAllowed: ['C', 'U'],
    gx: 58,
    gz: 46,
    loopCategory: 'geopark',
    flowTargets: [
      [53, 34],
      [54, 35],
      [58, 50],
    ],
    inputsSummary: 'Parcela seca C/U (58,46) + MC.1-COO (trat. >=85%) + Auditoría EEST Nv >=1',
    output2ndOrder: 'Termalismo e hidroterapia año completo en doblete cerrado (ΔT <= 0,5 °C)',
    downstream3rdOrder: 'Recibe derivaciones de M5.2-HOS (+22%) y destina 12% canon a M7.1-GEO',
    safeguardNote: 'Prohibido en PA, beach, A° Las Hermanas <=1,65 y caja Camping (60..65, 35..39).',
    jobsDelta: 185,
  },
  {
    id: 'M7.3-PAT',
    anchorId: 'geopark_thermal',
    slotIndex: 3,
    axis: 'P7',
    name: 'Corredor Balneario Sostenible y Gestión de Carga Costera',
    shortName: 'Cupos & Resguardo',
    polarity: 'r',
    rkShift: -8,
    capexReal: 540,
    capexNom: 5400,
    municipalCost: 540,
    privateAppSharePct: 35,
    monthlyNetReal: 8.0,
    monthlyNetNom: 80,
    baseBuildMonths: 5,
    floorPhysicalMonths: 3,
    requiredCertLevel: 0,
    coutZonesAllowed: ['C', 'U'],
    gx: 58,
    gz: 50,
    loopCategory: 'geopark',
    flowTargets: [
      [58, 46],
      [43, 22],
      [56, 36],
    ],
    inputsSummary: 'Aforo inteligente M4.3 + pantallas CLT M2.4 + transporte M5.1 + circuito El Paraíso',
    output2ndOrder: 'Reduce carga efectiva -28% (mantiene A° Las Hermanas en 65-90%, <=45 dBA)',
    downstream3rdOrder: 'Evita clausura de M7.2-TER y blinda Camping Club Independiente y El Paraíso',
    safeguardNote: 'Mantiene gx 60..65, gz 35..39 libre de estacionamientos masivos y tráfico pesado.',
    jobsDelta: 95,
  },
];

export const MODULAR_MODULES: readonly ModularModuleDef[] = BASE_MODULAR_MODULES.map(
  (m) => ({
    ...m,
    gx: baseToGridInt(m.gx),
    gz: baseToGridInt(m.gz),
    flowTargets: m.flowTargets.map(([fx, fz]) => [
      baseToGrid(fx),
      baseToGrid(fz),
    ]) as Array<[number, number]>,
  }),
);

export function getAnchorDef(anchorId: AnchorId): AnchorSlotDef {
  return MODULAR_ANCHORS.find((a) => a.id === anchorId) ?? MODULAR_ANCHORS[0];
}

export function getModuleDef(moduleId: ModuleId): ModularModuleDef {
  return MODULAR_MODULES.find((m) => m.id === moduleId) ?? MODULAR_MODULES[0];
}

export function getAnchorForLandmark(landmarkId: string): AnchorId | null {
  const found = MODULAR_ANCHORS.find((a) => a.landmarkIds.includes(landmarkId));
  return found ? found.id : null;
}

export function getAnchorForTile(tile: TileData): AnchorId | null {
  if (tile.landmark) {
    const byLm = getAnchorForLandmark(tile.landmark.id);
    if (byLm) return byLm;
  }
  return null;
}

export function getAttachment(
  state: RamalloSimState,
  moduleId: ModuleId,
): ModularAttachment | undefined {
  return state.modularAttachments.find((a) => a.moduleId === moduleId);
}

export function isModuleActive(
  state: RamalloSimState,
  moduleId: ModuleId,
): boolean {
  return state.modularAttachments.some(
    (a) => a.moduleId === moduleId && a.status === 'active',
  );
}

export function isInsideHermanasExclusion(gx: number, gz: number): boolean {
  const bx = gx / GRID_SCALE;
  const inMouthBox =
    gx >= HERMANAS_EXCLUSION_BOUNDS.minGx &&
    gx <= HERMANAS_EXCLUSION_BOUNDS.maxGx &&
    gz >= HERMANAS_EXCLUSION_BOUNDS.minGz &&
    gz <= HERMANAS_EXCLUSION_BOUNDS.maxGz;
  const nearArroyo = getArroyoLasHermanasDist(gx, gz) <= 1.65 && bx >= 39 && bx <= 66;
  return inMouthBox || nearArroyo;
}

export function isInsidePasoToneleroPA(gx: number, gz: number): boolean {
  return Math.hypot(gx / GRID_SCALE - 40.5, gz / GRID_SCALE - 17.5) <= 2.7;
}

/** Computes logarithmic AI build compression capped strictly at 45%. */
export function computeAiCompression(aiEngIndex: number): number {
  return Math.min(0.45, Math.max(0, 0.18 * Math.log(Math.max(1, aiEngIndex))));
}

/** Computes effective build duration respecting irreducible physical floors. */
export function computeEffectiveBuildMonths(
  def: ModularModuleDef,
  aiEngIndex: number,
): number {
  const compression = computeAiCompression(aiEngIndex);
  return Math.max(
    def.floorPhysicalMonths,
    Math.ceil(def.baseBuildMonths * (1 - compression)),
  );
}

export const BUILD_TOOLS: readonly BuildToolDef[] = [
  {
    id: 'residential',
    name: 'Loteo Residencial',
    shortName: 'Loteo',
    cost: 110,
    maintenance: 4,
    populationDelta: 180,
    jobsDelta: 0,
    incomeDelta: 14,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Casas suburbanas con techo de teja, patio y arbolado. Conforme COUT: U, C (+25% junto a caminos; -3 satisf. junto a industria pesada).',
    color: '#e07a5f',
    allowedCoutZones: ['U', 'C'],
  },
  {
    id: 'commercial',
    name: 'Corredor Comercial',
    shortName: 'Comercio',
    cost: 160,
    maintenance: 6,
    populationDelta: 0,
    jobsDelta: 55,
    incomeDelta: 22,
    satisfactionDelta: 1,
    riskDelta: 0,
    description:
      'Locales modernos con vidrieras y toldos. Conforme COUT: U, C (+35% junto a rutas/vías o centros urbanos).',
    color: '#38bdf8',
    allowedCoutZones: ['U', 'C'],
  },
  {
    id: 'ind_cat1',
    name: 'Ind. Cat. 1 — Liviana (NCA Bajo)',
    shortName: 'Ind. Cat. 1',
    cost: 180,
    maintenance: 5,
    populationDelta: 0,
    jobsDelta: 60,
    incomeDelta: 24,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Nave moderna liviana sin chimenea (NCA bajo). Conforme COUT: U, C, IE, ZP. Sin fricción con viviendas.',
    color: '#7dd3fc',
    ncaCategory: 1,
    allowedCoutZones: ['U', 'C', 'IE', 'ZP'],
  },
  {
    id: 'ind_cat2',
    name: 'Ind. Cat. 2 — Mediana (NCA Medio)',
    shortName: 'Ind. Cat. 2',
    cost: 260,
    maintenance: 8,
    populationDelta: 0,
    jobsDelta: 95,
    incomeDelta: 34,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Galpón industrial con 1 chimenea (NCA medio). Conforme COUT: C, IE, ZP. Cerca de viviendas sin Cortina Forestal: -3 satisf.',
    color: '#f59e0b',
    ncaCategory: 2,
    allowedCoutZones: ['C', 'IE', 'ZP'],
  },
  {
    id: 'ind_cat3',
    name: 'Ind. Cat. 3 — Pesada (NCA Alto)',
    shortName: 'Ind. Cat. 3',
    cost: 390,
    maintenance: 14,
    populationDelta: 0,
    jobsDelta: 165,
    incomeDelta: 62,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Planta pesada con 2 chimeneas y tanque (NCA alto). Conforme COUT: IE, ZP. Exige Cortina Forestal (radio 2); sin ella -2 satisf. y lindera a viviendas -4 satisf. / +4% riesgo.',
    color: '#dc2626',
    ncaCategory: 3,
    allowedCoutZones: ['IE', 'ZP'],
  },
  {
    id: 'road',
    name: 'Camino Consolidado',
    shortName: 'Camino',
    cost: 45,
    maintenance: 1,
    populationDelta: 0,
    jobsDelta: 4,
    incomeDelta: 2,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Calzada consolidada (-25% con Sinergia de Escoria; puente automático sobre arroyos a 2x costo). Conforme COUT: U, C, IE, ZP, R.',
    color: '#64748b',
    allowedCoutZones: ['U', 'C', 'IE', 'ZP', 'R'],
  },
  {
    id: 'rail_spur',
    name: 'Desvío Ferroviario',
    shortName: 'Desvío FC',
    cost: 90,
    maintenance: 2,
    populationDelta: 0,
    jobsDelta: 15,
    incomeDelta: 12,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Vías con durmientes y playa de carga conectada a corredores ferroviarios. Conforme COUT: C, IE, ZP, R.',
    color: '#a16207',
    allowedCoutZones: ['C', 'IE', 'ZP', 'R'],
  },
  {
    id: 'river_dock',
    name: 'Muelle Fluvial',
    shortName: 'Muelle',
    cost: 420,
    maintenance: 14,
    populationDelta: 0,
    jobsDelta: 85,
    incomeDelta: 48,
    satisfactionDelta: 0,
    riskDelta: 0,
    description:
      'Costa lindera al Paraná con contenedores y grúa pórtico amarilla. Conforme COUT: ZP, IE.',
    color: '#0284c7',
    allowedCoutZones: ['ZP', 'IE'],
  },
  {
    id: 'caps_school',
    name: 'CAPS / Escuela Rural',
    shortName: 'CAPS/Esc.',
    cost: 240,
    maintenance: 12,
    populationDelta: 0,
    jobsDelta: 25,
    incomeDelta: 0,
    satisfactionDelta: 4,
    riskDelta: -3,
    description:
      'Centro sanitario o escuela rural cívica (+4 satisf., -3 riesgo). Conforme COUT: U, C, R.',
    color: '#ef4444',
    allowedCoutZones: ['U', 'C', 'R'],
  },
  {
    id: 'park_forest',
    name: 'Parque / Cortina Forestal',
    shortName: 'Parque',
    cost: 95,
    maintenance: 3,
    populationDelta: 0,
    jobsDelta: 5,
    incomeDelta: 0,
    satisfactionDelta: 3,
    riskDelta: -2,
    description:
      'Arboleda frondosa que mitiga industrias Cat. 2/3 y protege barrancas/humedales. Conforme en todas las zonas COUT (incluye PA).',
    color: '#10b981',
    allowedCoutZones: ['U', 'C', 'IE', 'ZP', 'R', 'PA'],
  },
];

export function getBuildToolDef(kind: BuildableKind): BuildToolDef {
  return BUILD_TOOLS.find((t) => t.id === kind) ?? BUILD_TOOLS[0];
}

export function tileIndex(gx: number, gz: number): number {
  return gz * GRID_SIZE + gx;
}

export function inBounds(gx: number, gz: number): boolean {
  return gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE;
}

export function getTile(
  tiles: TileData[],
  gx: number,
  gz: number,
): TileData | undefined {
  if (!inBounds(gx, gz)) return undefined;
  return tiles[tileIndex(gx, gz)];
}

export function formatMonthLabel(month: number, year: number): string {
  const mIdx = ((month - 1) % 12 + 12) % 12;
  return `${MONTH_NAMES[mIdx]} ${year}`;
}

/** Checks if a coordinate is inside the authentic asymmetric shape of Partido de Ramallo (scaled from 84x84 base). */
function isInsidePartidoPolygon(rawGx: number, rawGz: number): boolean {
  const gx = rawGx / GRID_SCALE;
  const gz = rawGz / GRID_SCALE;
  if (gx < 4 || gx > 79 || gz < 4 || gz > 79) return false;

  // NW boundary: Arroyo Ramallo runs from (7, 30) up to (35, 8.5)
  const nwLine = 33.8 - (gx - 6) * 0.85;
  if (gz < nwLine - 2.2) return false;

  // Narrower west wing (Mutti) -> curves inward near SW west edge
  if (gx < 18 && gz > 46.5 + (gx - 6) * 0.9) return false;

  // Southern wide agricultural lobe (Pérez Millán)
  if (gz > 75) return false;

  // Diagonal left/SW border from (36, 119) to (71, 150) on 168x168 grid
  const leftBorderGz = 119 + ((rawGx - 36) * (150 - 119)) / (71 - 36);
  if (rawGx <= 71 && rawGz > leftBorderGz) return false;

  // Diagonal bottom border from (128, 114) to (77, 150) on 168x168 grid: map starts from there upward
  const bottomBorderGz = 114 + ((128 - rawGx) * (150 - 114)) / (128 - 77);
  if (rawGx >= 77 && rawGz > bottomBorderGz) return false;

  // Straight SE border (El Paraíso - San Pedro)
  const seLineX = 71.2 - (gz - 36) * 0.44;
  if (gx > seLineX + 2.2 && gx - gz <= 20) return false;

  return true;
}

/** Canonical polylines shared between 84x84 grid topology and continuous 3D corridors. */
const BASE_TRUNK_ROAD_POLYLINES: ReadonlyArray<{
  id: string;
  kind: 'rn9' | 'rp51' | 'sec_087_08' | 'sec_paved' | 'dirt';
  points: ReadonlyArray<[number, number]>;
}> = [
  {
    // Autopista RN 9 desplazada 3 cuadros rumbo al sur (+Z) y extendida hasta los bordes del mapa
    id: 'rn9_main',
    kind: 'rn9',
    points: [
      [-0.5, 5.84],
      [78.92, 83.5],
    ],
  },
  {
    // RP 51 asfaltada: une directamente el empalme del Camino de la Costa en Ramallo Cabecera con Paraje Zino y Arrecifes
    id: 'rp51_main',
    kind: 'rp51',
    points: [
      [53.5, 37.5],
      [31, 50],
      [21, 69],
    ],
  },
  {
    // Camino secundario 087-08: conecta RP 51 con Pérez Millán junto al Belgrano Cargas y se extiende hasta el límite sudeste
    id: 'sec_087_08',
    kind: 'sec_087_08',
    points: [
      [28.2, 55.3],
      [38.2, 64.8],
      [41.0, 67.4],
      [56.5, 74.8],
    ],
  },
  {
    // Tramo RP 51 de tierra (no asfaltado) entre Paraje Zino y Pérez Millán pasando a la vera de Paraje El Júpiter hasta el Camino Secundario 087-08
    id: 'rp51_perez_millan_tierra',
    kind: 'dirt',
    points: [
      [31, 50],
      [36, 50],
      [36, 54],
      [42.6, 54],
      [42.6, 59],
      [38, 59],
      [38, 62],
      [38.0, 64.61],
    ],
  },
  {
    // Camino de tierra desde RN 9 hasta el Camino Secundario 087-08 en Pérez Millán como continuación del acceso de El Paraíso
    id: 'camino_paraiso_perez_millan_tierra',
    kind: 'dirt',
    points: [
      [51.73, 56.91],
      [48.5, 60.2],
      [44.5, 60.2],
      [41.0, 63.0],
      [39.0, 65.54],
    ],
  },
  {
    // Camino de tierra paralelo pegado al lado derecho (NE) de las vías del FC Mitre, de borde a borde del mapa
    id: 'camino_mitre_tierra',
    kind: 'dirt',
    points: [
      [7.9, 0.0],
      [20.55, 12.35],
      [29.55, 21.15],
      [43.05, 34.35],
      [58.75, 49.75],
      [65.55, 56.35],
      [83.0, 73.4],
    ],
  },
  {
    // Camino de tierra entre Paraje Zino (partiendo desde RP 51) y Paraje Mutti
    id: 'camino_zino_mutti_tierra',
    kind: 'dirt',
    points: [
      [31, 50],
      [25.5, 47.0],
      [21.5, 42.0],
      [17.0, 39.0],
      [13.5, 36],
    ],
  },
  {
    // Camino de tierra que une Paraje Mutti con Autopista RN 9 a la altura del acceso a Villa del Norte (Savio)
    id: 'camino_mutti_rn9_tierra',
    kind: 'dirt',
    points: [
      [13.5, 36],
      [15.5, 31.5],
      [18.0, 28.5],
      [21.54, 27.39],
    ],
  },
  {
    // Acceso asfaltado secundario: une RN 9 con Villa del Norte (Savio) y se extiende hasta el Camino de la Costa
    id: 'acceso_savio_rn9',
    kind: 'sec_paved',
    points: [
      [21.54, 27.39],
      [27.93, 20.85],
      [31.85, 16.83],
    ],
  },
  {
    // Acceso asfaltado secundario: une RN 9 con Villa Ramallo (Estación FC Mitre) y se extiende hasta el Camino de la Costa
    id: 'acceso_villa_ramallo_rn9',
    kind: 'sec_paved',
    points: [
      [35.8, 41.34],
      [42.4, 35.0],
      [46.36, 31.2],
    ],
  },
  {
    // Acceso asfaltado secundario: conecta el Camino de la Costa (empalme Villa Ramallo) con la Terminal Portuaria Cerealera (Bunge)
    id: 'acceso_puerto_bunge',
    kind: 'sec_paved',
    points: [
      [46.36, 31.2],
      [50.6, 27.1],
    ],
  },
  {
    // Acceso asfaltado secundario: une RN 9 con El Paraíso (Estación FC Mitre) y el camino rural paralelo al FC Mitre
    id: 'acceso_el_paraiso_rn9',
    kind: 'sec_paved',
    points: [
      [51.73, 56.91],
      [58.75, 49.75],
    ],
  },
  {
    // Camino de la Costa (estilo ruta provincial): nace en el Arroyo Ramallo, separa COMIRSA de Acería y empalma limpio con RP 51 en Ramallo Cabecera
    id: 'camino_de_la_costa',
    kind: 'rp51',
    points: [
      [29.5, 12.8],
      [31.5, 16.5],
      [39.5, 24.0],
      [49.5, 34.5],
      [53.5, 37.5],
    ],
  },
  {
    id: 'acceso_norte_savio',
    kind: 'rp51',
    points: [
      [24, 10],
      [33, 15],
    ],
  },
];

export const TRUNK_ROAD_POLYLINES: ReadonlyArray<{
  id: string;
  kind: 'rn9' | 'rp51' | 'sec_087_08' | 'sec_paved' | 'dirt';
  points: ReadonlyArray<[number, number]>;
}> = BASE_TRUNK_ROAD_POLYLINES.map((road) => ({
  ...road,
  points: scaleBasePoints(road.points),
}));

const BASE_TRUNK_RAIL_POLYLINES: ReadonlyArray<{
  id: string;
  kind: 'mitre' | 'belgrano';
  points: ReadonlyArray<[number, number]>;
}> = [
  {
    // FC Mitre corre estrictamente paralelo a la Autopista RN 9, a 7 cuadros al NE (Savio -> Villa Ramallo -> El Paraíso)
    id: 'fc_mitre',
    kind: 'mitre',
    points: [
      [19.9, 13.0],
      [28.9, 21.8],
      [42.4, 35.0],
      [58.1, 50.4],
      [64.9, 57.0],
    ],
  },
  {
    // FC Belgrano Cargas: discurre casi paralelo a RN 9 de límite a límite del partido pasando por Estación Pérez Millán (37, 66)
    id: 'fc_belgrano',
    kind: 'belgrano',
    points: [
      [3.6, 34.1],
      [37, 66],
      [46.9, 75.5],
    ],
  },
];

export const TRUNK_RAIL_POLYLINES: ReadonlyArray<{
  id: string;
  kind: 'mitre' | 'belgrano';
  points: ReadonlyArray<[number, number]>;
}> = BASE_TRUNK_RAIL_POLYLINES.map((rail) => ({
  ...rail,
  points: scaleBasePoints(rail.points),
}));

export const ARROYO_RAMALLO_POINTS: ReadonlyArray<[number, number]> = scaleBasePoints([
  [7, 30],
  [14, 25],
  [21, 19.5],
  [28, 14],
  [35, 8.5],
  [38.5, 5.75],
]);

export const ARROYO_HERMANAS_POINTS: ReadonlyArray<[number, number]> = scaleBasePoints([
  [40, 52],
  [44, 49.5],
  [47.5, 46],
  [51, 44],
  [54, 41],
  [57.2, 38.6],
  [61, 36.8],
  [65, 35.2],
  [69.0, 33.6],
]);

function distanceToPolyline(
  gx: number,
  gz: number,
  pts: ReadonlyArray<[number, number]>,
): number {
  let best = 999;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t =
      lenSq > 0
        ? clamp(((gx - ax) * dx + (gz - az) * dz) / lenSq, 0, 1)
        : 0;
    const d = Math.hypot(gx - (ax + dx * t), gz - (az + dz * t));
    if (d < best) best = d;
  }
  return best;
}

function getArroyoRamalloDist(gx: number, gz: number): number {
  return distanceToPolyline(gx, gz, ARROYO_RAMALLO_POINTS) / GRID_SCALE;
}

function getArroyoLasHermanasDist(gx: number, gz: number): number {
  return distanceToPolyline(gx, gz, ARROYO_HERMANAS_POINTS) / GRID_SCALE;
}

function createInitialLocalities(): LocalityState[] {
  const base: LocalityState[] = [
    {
      id: 'ramallo',
      name: 'Ramallo Cabecera',
      category: 'localidad',
      gx: 56,
      gz: 36,
      population: 16200,
      employment: 6400,
      satisfaction: 76,
      services: 78,
      roadCondition: 74,
      summary:
        'Sobre la margen del Arroyo Las Hermanas y el Río Paraná, cabecera de la RP 51 hacia Paraje Zino: Palacio Municipal, Hospital Regional Central, Terminal Portuaria Cerealera, Planta Maderera y Costanera.',
      works: [
        {
          id: 'w_hospital_guardia',
          localityId: 'ramallo',
          name: 'Guardia Hospital Regional',
          cost: 1400,
          maintenance: 65,
          description: 'Nueva ala de emergencias, quirófano y terapia intermedia.',
          completed: false,
          effectsSummary: '+6 Satisf., +10 Servicios, -5 Riesgo, +8 Ánimo Gremial',
          gx: 52,
          gz: 33,
        },
        {
          id: 'w_dragado_caleta',
          localityId: 'ramallo',
          name: 'Dragado Caleta y Paseo Costero',
          cost: 950,
          maintenance: 35,
          description: 'Mantiene calado pesquero en bajantes y potencia turismo costero.',
          completed: false,
          effectsSummary: '+4 Satisf., +14 Turismo y Pescadores, +24 M CR/mes',
          gx: 61,
          gz: 36,
        },
        {
          id: 'w_defensas_costeras',
          localityId: 'ramallo',
          name: 'Defensas Costeras y Playas',
          cost: 880,
          maintenance: 28,
          description: 'Tablestacado y estabilización de barrancas frente a crecidas del Paraná.',
          completed: false,
          effectsSummary: 'Clave Obj. Escudo El Niño, -4 Riesgo, +5 Satisf.',
          gx: 57,
          gz: 32,
        },
      ],
    },
    {
      id: 'villa_ramallo',
      name: 'Villa Ramallo',
      category: 'localidad',
      gx: 42,
      gz: 35,
      population: 13800,
      employment: 4800,
      satisfaction: 75,
      services: 74,
      roadCondition: 72,
      summary:
        'Polo comercial SIATSEH, Estación FC Mitre histórica y Cooperativa Agraria Central, entre la RN 9 y Ramallo Cabecera.',
      works: [
        {
          id: 'w_playa_camiones',
          localityId: 'villa_ramallo',
          name: 'Playa Logística de Camiones',
          cost: 1250,
          maintenance: 45,
          description: 'Ordena los camiones cerealeros entre el corredor productivo, RN 9 y la estación.',
          completed: false,
          effectsSummary: '+8 Red Vial, +36 M CR/mes logística, +4 Satisf.',
          gx: 40,
          gz: 40,
        },
        {
          id: 'w_paseo_estacion',
          localityId: 'villa_ramallo',
          name: 'Paseo Estación y Digitalización',
          cost: 780,
          maintenance: 25,
          description: 'Renovación urbana comercial y conectividad para PyMEs locales.',
          completed: false,
          effectsSummary: '+5 Satisf., +26 M CR/mes Comercio, +60 Empleos',
          gx: 44,
          gz: 33,
        },
      ],
    },
    {
      id: 'villa_norte',
      name: 'Villa del Norte (Savio)',
      category: 'localidad',
      gx: 29,
      gz: 23.5,
      population: 3400,
      employment: 5800,
      satisfaction: 70,
      services: 72,
      roadCondition: 68,
      summary:
        'Corazón industrial ribereño sobre FC Mitre (7 cuadros al NE de RN 9): Acería del Norte, Parque Industrial 500 kV y 3.500 commuters diarios.',
      works: [
        {
          id: 'w_acceso_sanchez',
          localityId: 'villa_norte',
          name: 'Repavimentación Acceso Norte',
          cost: 1500,
          maintenance: 48,
          description: 'Hormigón de alto tránsito para colectivos de operarios y cargas.',
          completed: false,
          effectsSummary: '+10 Red Vial, +5 Satisf., +10 Industria',
          gx: 29,
          gz: 14,
        },
        {
          id: 'w_servicios_parque',
          localityId: 'villa_norte',
          name: 'Agua, Gas y Alta Tensión 500 kV',
          cost: 1650,
          maintenance: 58,
          description: 'Expande capacidad eléctrica y gasífera para radicar PyMEs y Data Center.',
          completed: false,
          effectsSummary: '+55 M CR/mes Industrial, +140 Empleos, -2 Riesgo',
          gx: 27,
          gz: 15.5,
        },
      ],
    },
    {
      id: 'perez_millan',
      name: 'Pérez Millán',
      category: 'localidad',
      gx: 38,
      gz: 64,
      population: 5400,
      employment: 1950,
      satisfaction: 71,
      services: 66,
      roadCondition: 64,
      summary:
        'Motor agroganadero del sur: Frigorífico Pampeano + Biogás 1,5 MW y corredor FC Belgrano.',
      works: [
        {
          id: 'w_cloacas_pm',
          localityId: 'perez_millan',
          name: 'Cloacas y Agua Potable',
          cost: 1100,
          maintenance: 42,
          description: 'Red troncal sanitaria para todos los barrios del sur.',
          completed: false,
          effectsSummary: '+7 Satisf., +14 Servicios, +10 Vecinalismo',
          gx: 35,
          gz: 59,
        },
        {
          id: 'w_corredor_rp51',
          localityId: 'perez_millan',
          name: 'Corredor Vial 087-08 / RP 51',
          cost: 1200,
          maintenance: 38,
          description:
            'Mejora la conexión por Camino Secundario 087-08 hacia RP 51 y salida de cargas refrigeradas.',
          completed: false,
          effectsSummary: '+12 Red Vial Rural, +30 M CR/mes, +10 Productores',
          gx: 34,
          gz: 58,
        },
        {
          id: 'w_corrales_emergencia',
          localityId: 'perez_millan',
          name: 'Corrales de Emergencia Isleños',
          cost: 740,
          maintenance: 22,
          description: 'Refugio sanitario para evacuar hacienda isleña durante crecidas del Paraná.',
          completed: false,
          effectsSummary: 'Clave Obj. Escudo El Niño, +12 Ganaderos, -4 Riesgo',
          gx: 41,
          gz: 61,
        },
      ],
    },
    {
      id: 'el_paraiso',
      name: 'El Paraíso',
      category: 'localidad',
      gx: 58,
      gz: 50,
      population: 650,
      employment: 180,
      satisfaction: 76,
      services: 65,
      roadCondition: 66,
      summary:
        'Pueblo rural histórico sobre el FC Mitre (7 cuadros al NE de RN 9), entre la costa del Paraná y la RN 9.',
      works: [
        {
          id: 'w_circuito_paraiso',
          localityId: 'el_paraiso',
          name: 'Circuito Histórico-Gastronómico',
          cost: 620,
          maintenance: 18,
          description: 'Puesta en valor de la estación inglesa y pulperías rurales.',
          completed: false,
          effectsSummary: '+6 Satisf., +18 M CR/mes Turismo, +35 Empleos',
          gx: 59,
          gz: 46,
        },
      ],
    },
    // 5 Parajes rurales
    {
      id: 'paso_tonelero',
      name: 'Paso El Tonelero',
      category: 'paraje',
      gx: 40.5,
      gz: 17.5,
      population: 95,
      employment: 18,
      satisfaction: 74,
      services: 58,
      roadCondition: 62,
      summary:
        'Barranca histórica, bosque nativo ribereño y humedal clave entre Villa del Norte y Ramallo.',
      works: [
        {
          id: 'w_reserva_tonelero',
          localityId: 'paso_tonelero',
          name: 'Reserva Natural y Parque Histórico',
          cost: 580,
          maintenance: 18,
          description: 'Senderos interpretativos, mirador y protección permanente del humedal.',
          completed: false,
          effectsSummary: '+5 Satisf., -4 Riesgo, +16 Red Ambiental',
          gx: 40,
          gz: 19,
        },
      ],
    },
    {
      id: 'paraje_zino',
      name: 'Paraje Zino',
      category: 'paraje',
      gx: 30,
      gz: 49,
      population: 180,
      employment: 24,
      satisfaction: 72,
      services: 60,
      roadCondition: 65,
      summary: 'Cruce estratégico a la vera derecha de RP 51 (desde Ramallo), club rural centenario y escuela de campo.',
      works: [
        {
          id: 'w_darsena_zino',
          localityId: 'paraje_zino',
          name: 'Dársena RP 51 y Fibra Óptica',
          cost: 480,
          maintenance: 15,
          description: 'Acceso seguro para transporte escolar y conectividad rural.',
          completed: false,
          effectsSummary: '+6 Red Vial, +4 Satisf., +12 M CR/mes',
          gx: 30,
          gz: 48,
        },
      ],
    },
    {
      id: 'las_bahamas',
      name: 'Paraje Las Bahamas',
      category: 'paraje',
      gx: 57,
      gz: 60,
      population: 140,
      employment: 20,
      satisfaction: 73,
      services: 62,
      roadCondition: 70,
      summary:
        'Paraje rural del sudeste a la vera izquierda de la Autopista RN 9 km 190, próximo a El Paraíso y el límite con San Pedro.',
      works: [
        {
          id: 'w_base_vial',
          localityId: 'las_bahamas',
          name: 'Base Vial y Patrulla Rural',
          cost: 520,
          maintenance: 20,
          description: 'Maquinaria pesada para bacheo rápido y seguridad agropecuaria.',
          completed: false,
          effectsSummary: '+8 Red Vial Rural, -3 Riesgo, +8 Productores',
          gx: 56,
          gz: 59,
        },
      ],
    },
    {
      id: 'el_jupiter',
      name: 'Paraje El Júpiter',
      category: 'paraje',
      gx: 44,
      gz: 58,
      population: 160,
      employment: 22,
      satisfaction: 71,
      services: 58,
      roadCondition: 60,
      summary: 'Paraje rural del Cuartel X entre El Paraíso, Las Bahamas y el camino a Pérez Millán; sede de la EP N° 17.',
      works: [
        {
          id: 'w_acceso_el_jupiter',
          localityId: 'el_jupiter',
          name: 'Alcantarillas y Acceso Rural El Júpiter',
          cost: 550,
          maintenance: 18,
          description: 'Mejora drenajes y transitabilidad rural de la EP N° 17 y los campos agrícolas del Cuartel X en ciclo El Niño.',
          completed: false,
          effectsSummary: '+9 Red Vial Rural, -3 Riesgo climático, +5 Satisf.',
          gx: 44,
          gz: 58,
        },
      ],
    },
    {
      id: 'paraje_mutti',
      name: 'Paraje Mutti',
      category: 'paraje',
      gx: 13.5,
      gz: 36,
      population: 130,
      employment: 20,
      satisfaction: 69,
      services: 55,
      roadCondition: 56,
      summary: 'Cuarteles agrícolas del ala oeste limitando con Pergamino.',
      works: [
        {
          id: 'w_entoscado_mutti',
          localityId: 'paraje_mutti',
          name: 'Plan de Entoscado Rural Oeste',
          cost: 680,
          maintenance: 22,
          description: 'Consolidación de caminos de tierra para sacar la cosecha todo el año.',
          completed: false,
          effectsSummary: '+12 Red Vial Rural, +10 Productores, +4 Satisf.',
          gx: 15.5,
          gz: 35,
        },
      ],
    },
  ];
  return base.map((loc) => ({
    ...loc,
    gx: baseToGridInt(loc.gx),
    gz: baseToGridInt(loc.gz),
    works: loc.works.map((w) => ({
      ...w,
      gx: baseToGridInt(w.gx),
      gz: baseToGridInt(w.gz),
    })),
  }));
}

function createInitialNeighbors(): NeighborCorridor[] {
  return [
    {
      id: 'san_nicolas',
      name: 'San Nicolás (Norte)',
      direction: 'NO',
      gx: 21,
      gz: 9,
      metricLabel: '3.500 commuters/día · UTN · Parque 500 kV',
      description:
        'Vinculado por el puente del Arroyo Ramallo: aporta operarios diarios, convenio tecnológico universitario y derivaciones hospitalarias.',
      relation: 78,
    },
    {
      id: 'pergamino_arrecifes',
      name: 'Pergamino / Arrecifes (Oeste-SO)',
      direction: 'SO',
      gx: 12,
      gz: 57,
      metricLabel: '14.500 camiones/mes · Corredor RP 51',
      description:
        'Cuenca cerealera que canaliza cosechas hacia las terminales de Ramallo; requiere red vial robusta.',
      relation: 72,
    },
    {
      id: 'san_pedro',
      name: 'San Pedro (Sudeste)',
      direction: 'SE',
      gx: 67,
      gz: 64,
      metricLabel: 'Frontera recta El Paraíso · Turismo histórico',
      description:
        'Intercambio cultural y corredores turísticos ribereños compartidos en el corredor sur.',
      relation: 80,
    },
    {
      id: 'islas_lechiguanas',
      name: 'Entre Ríos / Islas Lechiguanas',
      direction: 'NE',
      gx: 67,
      gz: 16,
      metricLabel: '18.500 cabezas de ganado · Nivel del río',
      description:
        'Humedal insular frente a Ramallo; las barcazas cruzan ganado y en bajante crece el riesgo de humo.',
      relation: 68,
    },
    {
      id: 'hidrovia_global',
      name: 'Hidrovía Paraná / Mercado Global',
      direction: 'E',
      gx: 72,
      gz: 33,
      metricLabel: 'Buques Panamax · Soja, Acero y Carne',
      description:
        'Canal troncal de exportación km 322–332; su calado depende de la altura del Paraná.',
      relation: 75,
    },
  ].map((n) => ({
    ...n,
    gx: baseToGridInt(n.gx),
    gz: baseToGridInt(n.gz),
  }));
}

function createInitialSynergies(): SynergyProject[] {
  const base: SynergyProject[] = [
    {
      id: 'syn_escoria',
      number: 1,
      name: 'Premoldeados y Pavimento de Escoria Siderúrgica',
      shortName: 'Escoria Vial',
      chainLabel: 'Acería del Norte -> Villa del Norte / Red Vial',
      cost: 1350,
      monthlyIncome: 68,
      jobs: 145,
      specialEffect: 'Ahorra 25% en caminos consolidados y mantenimiento vial.',
      ncaCategory: 2,
      allowedCoutZones: ['C', 'IE', 'ZP'],
      gx: 36,
      gz: 18,
      fromCoords: [
        [33, 14],
        [25, 21],
      ],
      unlocked: false,
    },
    {
      id: 'syn_metalmecanica',
      number: 2,
      name: 'Polo Metalmecánico de Silos y Vivienda Modular',
      shortName: 'Polo Modular',
      chainLabel: 'Acería + Planta Maderera -> Villa Ramallo',
      cost: 1600,
      monthlyIncome: 92,
      jobs: 220,
      specialEffect: '+220 empleos calificados y dinamismo comercial en Villa Ramallo.',
      ncaCategory: 2,
      allowedCoutZones: ['C', 'IE', 'ZP'],
      gx: 45,
      gz: 33,
      fromCoords: [
        [33, 14],
        [53, 32],
      ],
      unlocked: false,
    },
    {
      id: 'syn_balanceados',
      number: 3,
      name: 'Alimentos Balanceados y Feedlot Integrado',
      shortName: 'Balanceados',
      chainLabel: 'Cooperativa Agraria + Puerto -> Frigorífico / Pérez Millán',
      cost: 1750,
      monthlyIncome: 105,
      jobs: 240,
      specialEffect: '+240 empleos rurales y mayor resiliencia agroganadera.',
      ncaCategory: 2,
      allowedCoutZones: ['C', 'IE', 'ZP'],
      gx: 44,
      gz: 62,
      fromCoords: [
        [38, 34],
        [51.5, 26.5],
        [41, 64],
      ],
      unlocked: false,
    },
    {
      id: 'syn_biodiesel',
      number: 4,
      name: 'Biodiésel Local y Oleoquímica',
      shortName: 'Biodiésel',
      chainLabel: 'Puerto Cerealero + Frigorífico -> Parque Industrial',
      cost: 1900,
      monthlyIncome: 118,
      jobs: 175,
      specialEffect: 'Combustible limpio que reduce impacto ambiental y suma divisas.',
      ncaCategory: 3,
      allowedCoutZones: ['IE', 'ZP'],
      gx: 25,
      gz: 23,
      fromCoords: [
        [51.5, 26.5],
        [41, 64],
        [25, 21],
      ],
      unlocked: false,
    },
    {
      id: 'syn_petfood',
      number: 5,
      name: 'Pet Food Premium y Colágeno Bovino',
      shortName: 'Pet Food & Colágeno',
      chainLabel: 'Frigorífico + Agro -> Pérez Millán / Puerto',
      cost: 1550,
      monthlyIncome: 98,
      jobs: 195,
      specialEffect: 'Valor agregado de exportación con subproductos cárnicos.',
      ncaCategory: 2,
      allowedCoutZones: ['C', 'IE', 'ZP'],
      gx: 45,
      gz: 64,
      fromCoords: [
        [41, 64],
        [51.5, 26.5],
      ],
      unlocked: false,
    },
    {
      id: 'syn_fertilizantes',
      number: 6,
      name: 'Fertilizantes Órgano-Minerales Peletizados',
      shortName: 'Fertilizantes',
      chainLabel: 'BioEnergía + Acería + Puerto -> Paraje Zino',
      cost: 1100,
      monthlyIncome: 58,
      jobs: 95,
      specialEffect: 'Mejora ánimo rural y economía circular en el corredor RP 51.',
      ncaCategory: 2,
      allowedCoutZones: ['C', 'IE', 'ZP'],
      gx: 35,
      gz: 46,
      fromCoords: [
        [41, 64],
        [33, 14],
        [51.5, 26.5],
      ],
      unlocked: false,
    },
    {
      id: 'syn_datacenter',
      number: 7,
      name: 'Campus Data Center Regional & Nube Nodo 500 kV',
      shortName: 'Data Center 500 kV',
      chainLabel: 'Anillo 500 kV + Fibra RN 9 Norte -> Villa del Norte',
      cost: 2600,
      monthlyIncome: 175,
      jobs: 190,
      specialEffect: 'Mayor salto recaudatorio (+175 M CR/mes) e infraestructura soberana IT.',
      ncaCategory: 1,
      allowedCoutZones: ['U', 'C', 'IE', 'ZP'],
      gx: 23,
      gz: 21,
      fromCoords: [
        [25, 21],
        [20, 23],
      ],
      isDataCenter: true,
      unlocked: false,
    },
    {
      id: 'syn_indtech',
      number: 8,
      name: 'Polo IndTech, Smart Port & Trazabilidad',
      shortName: 'IndTech Smart Port',
      chainLabel: 'Universidad Regional -> Puerto Ramallo / Empresas',
      cost: 1450,
      monthlyIncome: 112,
      jobs: 260,
      specialEffect: '+260 empleos tech, -3 riesgo y eficiencia portuaria inteligente.',
      ncaCategory: 1,
      allowedCoutZones: ['U', 'C', 'IE', 'ZP'],
      gx: 55,
      gz: 33,
      fromCoords: [
        [25, 21],
        [51.5, 26.5],
        [53, 32],
      ],
      unlocked: false,
    },
  ];
  return base.map((s) => ({
    ...s,
    gx: baseToGridInt(s.gx),
    gz: baseToGridInt(s.gz),
    fromCoords: s.fromCoords.map(([fx, fz]) => [
      baseToGrid(fx),
      baseToGrid(fz),
    ]) as Array<[number, number]>,
  }));
}

function createInitialHcdBlocks(): HcdBlock[] {
  return [
    {
      id: 'gestion',
      name: 'Bloque de Gestión',
      seats: 7,
      support: 80,
      focus: 'Equilibrio fiscal, obras estratégicas y modernización',
      color: '#38bdf8',
    },
    {
      id: 'comercial',
      name: 'Bloque Comercial y Productivo',
      seats: 4,
      support: 44,
      focus: 'Alivio fiscal al comercio SIATSEH y radicación en Parque Industrial',
      color: '#f59e0b',
    },
    {
      id: 'vecinal',
      name: 'Vecinalismo del Interior',
      seats: 3,
      support: 60,
      focus: 'Pérez Millán, El Paraíso, parajes y red vial rural',
      color: '#10b981',
    },
    {
      id: 'laboral',
      name: 'Bloque Laboral y Ambiental',
      seats: 2,
      support: 56,
      focus: 'Hospital Regional, planta municipal y Reserva El Tonelero',
      color: '#a855f7',
    },
  ];
}

function createInitialOrdinances(): OrdinanceState[] {
  return [
    {
      id: 'ord_rendicion',
      name: 'Aval a Rendición de Cuentas',
      cost: 0,
      description: 'Aprueba el balance municipal anual ante el Concejo Deliberante.',
      effectText: '-10 Riesgo de Intervención (renovable cada 12 meses)',
      approved: false,
      annual: true,
      lastApprovedMonth: -12,
      weights: {gestion: 1.0, comercial: 0.7, vecinal: 0.8, laboral: 0.7},
    },
    {
      id: 'ord_promocion_parque',
      name: 'Promoción Industrial Parque Ribereño',
      cost: 220,
      description: 'Beneficios de infraestructura para nuevas PyMEs y sinergias.',
      effectText: '+12% ingresos PyMEs, +15 apoyo Bloque Comercial, +6 Industria',
      approved: false,
      lastApprovedMonth: -1,
      weights: {gestion: 0.9, comercial: 1.2, vecinal: 0.6, laboral: 0.5},
    },
    {
      id: 'ord_consorcio_vial',
      name: 'Consorcio Caminero Rural',
      cost: 350,
      description: 'Co-gestión transparente con productores para mantener caminos rurales.',
      effectText: '+10 Red Vial Rural, evita rebelión fiscal rural, +14 Vecinalismo',
      approved: false,
      lastApprovedMonth: -1,
      weights: {gestion: 0.9, comercial: 0.8, vecinal: 1.25, laboral: 0.6},
    },
    {
      id: 'ord_proteccion_tonelero',
      name: 'Protección Integral Paso El Tonelero',
      cost: 260,
      description: 'Blindaje legal del bosque nativo y barranca histórica ribereña.',
      effectText: '-5 Riesgo, +4 Satisf., +18 Bloque Laboral/Ambiental',
      approved: false,
      lastApprovedMonth: -1,
      weights: {gestion: 0.85, comercial: 0.5, vecinal: 0.9, laboral: 1.3},
    },
    {
      id: 'ord_plan_hidrico',
      name: 'Plan Hídrico Integral',
      cost: 320,
      description: 'Protocolo de drenajes, alerta temprana del Paraná y reservorios.',
      effectText: 'Cumple alternativa Obj. Escudo El Niño, -6 Riesgo, reduce daños climáticos',
      approved: false,
      lastApprovedMonth: -1,
      weights: {gestion: 0.95, comercial: 0.75, vecinal: 1.0, laboral: 1.0},
    },
    {
      id: 'ord_resguardo_rural',
      name: 'Resguardo Rural y Franja de 300 m — Ord. 5133/15',
      cost: 190,
      description:
        'Reglamenta la franja de resguardo rural de 300 m y ordena la transición urbano-agropecuaria.',
      effectText:
        '-4% Riesgo, +10 Laboral/Amb., +8 Vecinalismo, +6 Productores, +8 Ambiental; reduce a la mitad penalidades de loteos en R',
      approved: false,
      lastApprovedMonth: -1,
      weights: {gestion: 0.9, comercial: 0.55, vecinal: 1.15, laboral: 1.35},
    },
    {
      id: 'ord_ampliacion_parque',
      name: 'Ampliación Industrial Parque Ribereño y Cortinas Verdes',
      cost: 280,
      description:
        'Rezonifica una franja lindera a Villa del Norte / Savio como Zona IE con cortinas forestales perimetrales.',
      effectText:
        'Expande Zona IE en Savio, +85 empleos, -3% Riesgo, +11 Comercial, +5 Gestión, -4 Laboral/Amb.',
      approved: false,
      lastApprovedMonth: -1,
      weights: {gestion: 0.95, comercial: 1.3, vecinal: 0.75, laboral: 0.55},
    },
  ];
}

function createInitialAgents(): SocialAgent[] {
  return [
    {
      id: 'productores',
      name: 'Productores Rurales',
      mood: 70,
      activity: 78,
      note: 'Evalúan el estado de caminos rurales y la tasa vial.',
    },
    {
      id: 'ganaderos',
      name: 'Ganaderos Isleños y Frigorífico',
      mood: 72,
      activity: 80,
      note: 'Pendientes del nivel del Paraná y las exportaciones cárnicas.',
    },
    {
      id: 'turismo',
      name: 'Turismo Costero y Comercio',
      mood: 75,
      activity: 74,
      note: 'Dependen de las playas, el consumo local y la tasa SIATSEH.',
    },
    {
      id: 'ambiental',
      name: 'Pescadores y Red Ambiental',
      mood: 68,
      activity: 70,
      note: 'Defienden la caleta, el humedal El Tonelero y aire limpio.',
    },
    {
      id: 'industria',
      name: 'Industria Pesada y Gremios',
      mood: 74,
      activity: 84,
      note: 'Siguen el régimen fiscal industrial, salarios y accesos.',
    },
  ];
}

export const EXPEDIENTES_POOL: readonly ExpedienteEvent[] = [
  {
    id: 'exp_renegociacion_aceria',
    title: 'Renegociación de Tasa Industrial con la Acería',
    category: 'fiscal',
    targetLocalityId: 'villa_norte',
    description:
      'La mayor planta siderúrgica solicita revisar la fórmula de aportes mensuales a cambio de invertir en proveedores locales.',
    options: [
      {
        id: 'opt_acuerdo',
        label: 'Firmar Acuerdo de Inversión Local (-120 M CR hoy)',
        consequence: '-120 M CR caja, +10 Industria, +6 Bloque Comercial, -3 Riesgo.',
        costDelta: -120,
        riskDelta: -3,
        blockSupportDelta: {comercial: 6, gestion: 4},
        agentMoodDelta: {industria: 10},
      },
      {
        id: 'opt_firme',
        label: 'Mantener Esquema Vigente con Auditoría',
        consequence: 'Sin costo inmediato, +4 Bloque Laboral, -4 Industria.',
        riskDelta: 1,
        blockSupportDelta: {laboral: 4},
        agentMoodDelta: {industria: -4},
      },
      {
        id: 'opt_recargo',
        label: 'Aplicar Recargo Extraordinario (+220 M CR)',
        consequence: '+220 M CR hoy, pero riesgo de medida cautelar judicial.',
        costDelta: 220,
        riskDelta: 6,
        steelworksInjunction: true,
        agentMoodDelta: {industria: -14},
      },
    ],
  },
  {
    id: 'exp_hospital_guardias',
    title: 'Paritaria y Refuerzo de Guardias del Hospital Regional',
    category: 'sanitario',
    targetLocalityId: 'ramallo',
    description:
      'El personal sanitario solicita recomposición de guardias ante el pico estacional de atención regional.',
    options: [
      {
        id: 'opt_refuerzo',
        label: 'Aprobar Bonificación e Insumos (-180 M CR)',
        consequence: '+5 Satisf., +12 Ánimo Gremial, -4 Riesgo, +8 Bloque Laboral.',
        costDelta: -180,
        satisfactionDelta: 5,
        riskDelta: -4,
        unionMoodDelta: 12,
        blockSupportDelta: {laboral: 8},
      },
      {
        id: 'opt_mesa',
        label: 'Mesa Técnica Parcial (-80 M CR)',
        consequence: '+2 Satisf., +4 Ánimo Gremial.',
        costDelta: -80,
        satisfactionDelta: 2,
        unionMoodDelta: 4,
      },
      {
        id: 'opt_congelar',
        label: 'Postergar Aumento por Austeridad',
        consequence: '-4 Satisf., -12 Ánimo Gremial, +5 Riesgo.',
        satisfactionDelta: -4,
        unionMoodDelta: -12,
        riskDelta: 5,
        blockSupportDelta: {laboral: -8},
      },
    ],
  },
  {
    id: 'exp_humo_islas',
    title: 'Bancos de Humo en Islas y Baja Visibilidad Costera',
    category: 'ambiental',
    targetLocalityId: 'ramallo',
    description:
      'Focos de quema en las islas frente a Ramallo cubren la costanera y afectan comercios y vecinos.',
    options: [
      {
        id: 'opt_brigada',
        label: 'Desplegar Brigada Fluvial y Alerta Sanitaria (-140 M CR)',
        consequence: '+4 Satisf., +12 Red Ambiental y Turismo, -3 Riesgo.',
        costDelta: -140,
        satisfactionDelta: 4,
        riskDelta: -3,
        agentMoodDelta: {ambiental: 12, turismo: 8},
      },
      {
        id: 'opt_reclamo',
        label: 'Reclamo Interjurisdiccional Sin Gasto',
        consequence: '-2 Satisf., -6 Turismo y Red Ambiental.',
        satisfactionDelta: -2,
        agentMoodDelta: {ambiental: -6, turismo: -6},
      },
    ],
  },
  {
    id: 'exp_exportaciones_carne',
    title: 'Baja Temporal de Exportaciones en el Frigorífico',
    category: 'productivo',
    targetLocalityId: 'perez_millan',
    description:
      'Una caída externa de precios reduce turnos en Pérez Millán y tensiona el empleo del sur.',
    options: [
      {
        id: 'opt_alivio',
        label: 'Alivio Logístico Temporal (-150 M CR)',
        consequence: '+10 Ganaderos, +6 Vecinalismo, protege empleo.',
        costDelta: -150,
        blockSupportDelta: {vecinal: 6},
        agentMoodDelta: {ganaderos: 10, industria: 4},
      },
      {
        id: 'opt_esperar',
        label: 'Esperar Recuperación del Mercado',
        consequence: '-2 Satisf., -8 Ganaderos, +3 Riesgo.',
        satisfactionDelta: -2,
        riskDelta: 3,
        agentMoodDelta: {ganaderos: -8},
      },
    ],
  },
  {
    id: 'exp_asamblea_rural',
    title: 'Asamblea de Productores por Caminos Rurales',
    category: 'vial',
    targetLocalityId: 'paraje_zino',
    description:
      'Productores de Mutti, Zino y El Júpiter reclaman mejoras urgentes tras las lluvias.',
    options: [
      {
        id: 'opt_cuadrillas',
        label: 'Enviar Cuadrillas y Ripio de Emergencia (-160 M CR)',
        consequence: '+9 Red Vial Rural, +12 Productores, +8 Vecinalismo.',
        costDelta: -160,
        roadDelta: 9,
        blockSupportDelta: {vecinal: 8},
        agentMoodDelta: {productores: 12},
      },
      {
        id: 'opt_planificar',
        label: 'Comprometer Obras para el Próximo Trimestre',
        consequence: '-5 Productores, +2 Riesgo.',
        riskDelta: 2,
        agentMoodDelta: {productores: -5},
      },
    ],
  },
  {
    id: 'exp_inversor_tonelero',
    title: 'Propuesta Portuaria Privada junto a Paso El Tonelero',
    category: 'ambiental',
    targetLocalityId: 'paso_tonelero',
    description:
      'Un consorcio ofrece un fuerte aporte fiscal para instalar muelles en el borde del humedal histórico.',
    options: [
      {
        id: 'opt_relocalizar',
        label: 'Relocalizar el Proyecto hacia Zona Portuaria Norte (-90 M CR)',
        consequence: '+6 Red Ambiental, +5 Industria, +4 Satisf., -2 Riesgo.',
        costDelta: -90,
        satisfactionDelta: 4,
        riskDelta: -2,
        agentMoodDelta: {ambiental: 6, industria: 5},
      },
      {
        id: 'opt_autorizar',
        label: 'Autorizar con Canon Extraordinario (+280 M CR)',
        consequence: '+280 M CR caja, pero -16 Red Ambiental, -5 Satisf., +7 Riesgo.',
        costDelta: 280,
        satisfactionDelta: -5,
        riskDelta: 7,
        blockSupportDelta: {laboral: -12, comercial: 8},
        agentMoodDelta: {ambiental: -16, turismo: -6},
      },
    ],
  },
  {
    id: 'exp_convenio_utn',
    title: 'Convenio Tecnológico con Universidad Regional y San Nicolás',
    category: 'productivo',
    targetLocalityId: 'villa_norte',
    description:
      'Propuesta de laboratorio de automatización industrial y formación técnica para jóvenes locales.',
    options: [
      {
        id: 'opt_financiar',
        label: 'Cofinanciar Becas y Laboratorio (-130 M CR)',
        consequence: '+4 Satisf., -3 Riesgo, +8 Industria y Comercio.',
        costDelta: -130,
        satisfactionDelta: 4,
        riskDelta: -3,
        agentMoodDelta: {industria: 8, turismo: 5},
        blockSupportDelta: {gestion: 5, comercial: 5},
      },
      {
        id: 'opt_marco',
        label: 'Firmar Marco Institucional Básico',
        consequence: '+1 Satisf., sin impacto fiscal.',
        satisfactionDelta: 1,
      },
    ],
  },
  {
    id: 'exp_colapso_rp51',
    title: 'Congestión de Camiones Cerealeros en RP 51',
    category: 'vial',
    targetLocalityId: 'ramallo',
    description:
      'La cosecha gruesa genera filas de kilómetros sobre la traza RP 51 entre Paraje Zino y Ramallo.',
    options: [
      {
        id: 'opt_operativo',
        label: 'Operativo de Tránsito y Turnos Digitales (-110 M CR)',
        consequence: '+5 Red Vial, +4 Satisf., +8 Comercio.',
        costDelta: -110,
        roadDelta: 5,
        satisfactionDelta: 4,
        agentMoodDelta: {turismo: 8, productores: 6},
      },
      {
        id: 'opt_multas',
        label: 'Reforzar Controles y Multas (+90 M CR)',
        consequence: '+90 M CR caja, -6 Productores, -1 Satisf.',
        costDelta: 90,
        satisfactionDelta: -1,
        agentMoodDelta: {productores: -6},
      },
    ],
  },
  {
    id: 'exp_evacuacion_crecida',
    title: 'Emergencia Hídrica: Crecida del Paraná',
    category: 'climatico',
    targetLocalityId: 'ramallo',
    description:
      'El río supera el nivel de evacuación: las islas quedan bajo agua y se requiere trasladar hacienda y proteger la costanera.',
    options: [
      {
        id: 'opt_operativo_total',
        label: 'Activar Operativo Integral de Barcazas y Defensa (-210 M CR)',
        consequence: '+5 Satisf., +14 Ganaderos y Turismo, -5 Riesgo.',
        costDelta: -210,
        satisfactionDelta: 5,
        riskDelta: -5,
        agentMoodDelta: {ganaderos: 14, turismo: 10, ambiental: 6},
      },
      {
        id: 'opt_asistencia_basica',
        label: 'Asistencia Básica en Costanera (-90 M CR)',
        consequence: '-3 Satisf., -8 Ganaderos, +4 Riesgo.',
        costDelta: -90,
        satisfactionDelta: -3,
        riskDelta: 4,
        agentMoodDelta: {ganaderos: -8},
      },
    ],
  },
  {
    id: 'exp_sequia_bajante',
    title: 'Bajante Crítica del Paraná y Caleta Bloqueada',
    category: 'climatico',
    targetLocalityId: 'ramallo',
    description:
      'Los bancos de arena dificultan la operatoria de buques graneleros y dejan en seco a los pescadores artesanales.',
    options: [
      {
        id: 'opt_apoyo_pescadores',
        label: 'Fondo de Asistencia y Balizamiento (-140 M CR)',
        consequence: '+12 Pescadores, +3 Satisf., -3 Riesgo.',
        costDelta: -140,
        satisfactionDelta: 3,
        riskDelta: -3,
        agentMoodDelta: {ambiental: 12, turismo: 6},
      },
      {
        id: 'opt_priorizar_puerto',
        label: 'Priorizar Solo Canal Portuario (-60 M CR)',
        consequence: '+5 Industria, -8 Pescadores.',
        costDelta: -60,
        agentMoodDelta: {industria: 5, ambiental: -8},
      },
    ],
  },
];

export const SCHEDULED_COUT_EXPEDIENTES: Record<number, ExpedienteEvent> = {
  5: {
    id: 'exp_cout_cat3_excepcion',
    title:
      'Industria Pesada Cat. 3 Solicita Excepción Fuera del Parque Ribereño',
    category: 'ambiental',
    targetLocalityId: 'villa_ramallo',
    description:
      'Un grupo inversor de categoría NCA alto solicita habilitar su planta fuera de Zona IE cerca de Villa Ramallo ofreciendo un fuerte canon inmediato.',
    options: [
      {
        id: 'opt_exigir_ie',
        label: 'A) Exigir radicación en Zona IE del Parque Ribereño (-120 M CR)',
        consequence:
          '-120 M CR, -4% riesgo, +110 empleos en Savio, +10 Laboral y Ambiental, +5 Bloque de Gestión.',
        costDelta: -120,
        riskDelta: -4,
        jobsDelta: 110,
        localityJobsDelta: {villa_norte: 110},
        blockSupportDelta: {laboral: 10, gestion: 5},
      },
      {
        id: 'opt_estudio_mixto',
        label: 'B) Estudio mixto con Cortina Forestal en borde IE (-60 M CR)',
        consequence:
          '-60 M CR, +1% riesgo, +75 empleos, +5 Comercial y Productivo, -3 Laboral y Ambiental.',
        costDelta: -60,
        riskDelta: 1,
        jobsDelta: 75,
        localityJobsDelta: {villa_norte: 75},
        blockSupportDelta: {comercial: 5, laboral: -3},
      },
      {
        id: 'opt_aprobar_excepcion_cat3',
        label: 'C) Aprobar excepción directa fuera de IE (+380 M CR)',
        consequence:
          '+380 M CR, +14% riesgo, -7 satisf. Villa Ramallo, -14 Pescadores y Red Ambiental, -15 Laboral y Ambiental.',
        costDelta: 380,
        riskDelta: 14,
        satisfactionDelta: -2.5,
        localitySatisfactionDelta: {villa_ramallo: -7},
        agentMoodDelta: {ambiental: -14},
        blockSupportDelta: {laboral: -15},
      },
    ],
  },
  11: {
    id: 'exp_cout_loteo_rural_300m',
    title: 'Pedido de Loteo en Área Rural y Franja de 300 m (Ord. 5133/15)',
    category: 'vial',
    targetLocalityId: 'villa_ramallo',
    description:
      'Desarrolladores privados presentan un fraccionamiento residencial sobre suelo productivo rural (R) dentro de la franja de resguardo agropecuario.',
    options: [
      {
        id: 'opt_redirigir_c',
        label: 'A) Redirigir el proyecto al Área Complementaria C (0 M CR)',
        consequence:
          '0 M CR, -3% riesgo, +10 Productores Rurales, +10 Vecinalismo del Interior.',
        costDelta: 0,
        riskDelta: -3,
        agentMoodDelta: {productores: 10},
        blockSupportDelta: {vecinal: 10},
      },
      {
        id: 'opt_cortina_100m',
        label: 'B) Exigir Cortina Forestal de 100 m y servicios (-110 M CR)',
        consequence:
          '-110 M CR, +1% riesgo, +3 satisf. Villa Ramallo, +5 Comercial y Productivo, -3 Vecinalismo.',
        costDelta: -110,
        riskDelta: 1,
        satisfactionDelta: 1.5,
        localitySatisfactionDelta: {villa_ramallo: 3},
        blockSupportDelta: {comercial: 5, vecinal: -3},
      },
      {
        id: 'opt_habilitar_rural',
        label: 'C) Habilitar loteo abierto en Área Rural (+240 M CR)',
        consequence:
          '+240 M CR, +9% riesgo, -13 ánimo Productores Rurales, -12 Vecinalismo, +6 Comercial y Productivo.',
        costDelta: 240,
        riskDelta: 9,
        agentMoodDelta: {productores: -13},
        blockSupportDelta: {vecinal: -12, comercial: 6},
      },
    ],
  },
  15: {
    id: 'exp_crowding_out_500kv',
    title: 'Choque 2027 en Anillo 500 kV: Desplazamiento de PyMEs por Cómputo IA',
    category: 'productivo',
    targetLocalityId: 'villa_norte',
    description:
      'Operadores de hiper-cómputo pujan 145 USD/MWh en el nodo COMIRSA 500 kV, desplazando a la industria local y PyMEs si no rige despacho cívico Tier 0.',
    options: [
      {
        id: 'opt_ppa_tier0',
        label: 'A) Priorizar Despacho Cívico Tier 0 y PPA PyME (-220 M CR)',
        consequence:
          '-220 M CR, -18% Crowding-Out, -6 Captura, -3% riesgo, +8 Industria y Laboral, giro -4 r.',
        costDelta: -220,
        riskDelta: -3,
        crowdingOutDelta: -18,
        corporateCaptureDelta: -6,
        rkShift: -4,
        agentMoodDelta: {industria: 8},
        blockSupportDelta: {laboral: 8, gestion: 4},
      },
      {
        id: 'opt_subasta_libre',
        label: 'B) Abrir Subasta Libre a Hiper-Cómputo (+480 M CR)',
        consequence:
          '+480 M CR caja, +24% Crowding-Out, +14 Captura Corporativa, giro +14 Polo K, -10 Laboral.',
        costDelta: 480,
        riskDelta: 4,
        crowdingOutDelta: 24,
        corporateCaptureDelta: 14,
        rkShift: 14,
        blockSupportDelta: {comercial: 8, laboral: -10},
        agentMoodDelta: {industria: -8},
      },
      {
        id: 'opt_byop_soberano',
        label: 'C) Exigir Auto-Generación (BYOP) y Canon al Fondo Soberano (-80 M CR)',
        consequence:
          '-80 M CR, +200 M CR Fondo Soberano, -10% Crowding-Out, +4 Polo K, +5 Gestión.',
        costDelta: -80,
        sovereignFundDelta: 200,
        crowdingOutDelta: -10,
        rkShift: 4,
        blockSupportDelta: {gestion: 5, comercial: 4},
      },
    ],
  },
  22: {
    id: 'exp_aguas_termales_hermanas',
    title: 'Aguas Termales junto al Arroyo Las Hermanas y Camping Club Independiente',
    category: 'ambiental',
    targetLocalityId: 'ramallo',
    description:
      'Inversores termales proponen perforar junto a la desembocadura del A° Las Hermanas (Camping Club Independiente). Técnicos EEST exigen parcela seca C/U (58,46) y circuito cerrado ΔT <= 0,5 °C.',
    options: [
      {
        id: 'opt_termal_cerrado_cu',
        label: 'A) Exigir Parcela Seca C/U (58,46) y Doblete Cerrado ΔT <= 0,5 °C (-140 M CR)',
        consequence:
          '-140 M CR, -6 estrés cuenca, +10 Ambiental, +8 Turismo, -3% riesgo, giro -5 r.',
        costDelta: -140,
        riskDelta: -3,
        watershedStressDelta: -6,
        rkShift: -5,
        agentMoodDelta: {ambiental: 10, turismo: 8},
        blockSupportDelta: {laboral: 8, gestion: 4},
      },
      {
        id: 'opt_termal_descarga_abierta',
        label: 'B) Autorizar Descarga Abierta junto al Camping (+420 M CR)',
        consequence:
          '+420 M CR, pero dispara CLAUSURA TÉRMICA: +14% riesgo, +18 estrés cuenca, -16 Ambiental, -12 Laboral.',
        costDelta: 420,
        thermalDeltaC: 1.4,
        triggerThermalClosure: true,
      },
      {
        id: 'opt_termal_diferir',
        label: 'C) Diferir hasta consolidar MC.1-COO y Cupos M7.3-PAT (0 M CR)',
        consequence:
          '0 M CR, -2 estrés cuenca, +5 Red Ambiental, +4 Gestión.',
        watershedStressDelta: -2,
        agentMoodDelta: {ambiental: 5},
        blockSupportDelta: {gestion: 4},
      },
    ],
  },
  30: {
    id: 'exp_concesion_tycoons_ferro',
    title: 'Concesión Ferro-Eléctrica Transpampeana (Ventana Railroad Tycoons)',
    category: 'fiscal',
    targetLocalityId: 'paraje_zino',
    description:
      'Un consorcio internacional oferta financiar el 90% del empalme Belgrano–Zino–Mitre a cambio de derechos de paso 500 kV y fibra óptica.',
    options: [
      {
        id: 'opt_tycoons_doble_llave',
        label: 'A) Exigir Doble Llave (EEST + Palacio) y Cláusula Sunset 12 años (-180 M CR)',
        consequence:
          '-180 M CR, +320 M CR Fondo Soberano, -10 Captura Corporativa, -4% riesgo, +8 Vecinalismo.',
        costDelta: -180,
        riskDelta: -4,
        sovereignFundDelta: 320,
        corporateCaptureDelta: -10,
        blockSupportDelta: {gestion: 8, vecinal: 8},
        agentMoodDelta: {productores: 8},
      },
      {
        id: 'opt_tycoons_sin_sunset',
        label: 'B) Aceptar Apalancamiento 95% Sin Cláusula Sunset (+650 M CR)',
        consequence:
          '+650 M CR caja hoy, pero +22 Captura Corporativa, +6% riesgo, +12 Polo K, -10 Laboral.',
        costDelta: 650,
        riskDelta: 6,
        corporateCaptureDelta: 22,
        rkShift: 12,
        blockSupportDelta: {comercial: 6, laboral: -10},
      },
      {
        id: 'opt_tycoons_solar_bess',
        label: 'C) Orientar el Corredor a Tracción Solar-BESS Rural (Polo r) (-120 M CR)',
        consequence:
          '-120 M CR, giro -15 Polo r, -6 Captura, +6 Red Vial Rural, +10 Productores y Vecinalismo.',
        costDelta: -120,
        rkShift: -15,
        corporateCaptureDelta: -6,
        roadDelta: 6,
        blockSupportDelta: {vecinal: 10},
        agentMoodDelta: {productores: 10},
      },
    ],
  },
};

/** Generates the expanded 84x84 map of Partido de Ramallo with generous separation between Ramallo & Villa Ramallo. */
export function generateRamalloMap(localities: LocalityState[]): TileData[] {
  const rng = createSeededRandom(2026051);
  const tiles: TileData[] = new Array(GRID_SIZE * GRID_SIZE);

  for (let gz = 0; gz < GRID_SIZE; gz++) {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      const bx = gx / GRID_SCALE;
      const bz = gz / GRID_SCALE;
      const riverCoord = bx - bz; // NE diagonal
      const arroyoRamallo = getArroyoRamalloDist(gx, gz);
      const arroyoHermanas = getArroyoLasHermanasDist(gx, gz);
      const inside = isInsidePartidoPolygon(gx, gz);

      let terrain: TerrainType = 'outside';
      let elevation = 0.0;

      // Paraná River + Islas de las Lechiguanas on NE edge (scaled cleanly from 84x84 base)
      const riverMeander =
        Math.sin(bz * 0.13) * 2.1 + Math.cos(bx * 0.1) * 1.1;
      const effRiver = riverCoord + riverMeander;

      if (effRiver > 40.8) {
        terrain = 'island';
        elevation = 0.32 + rng() * 0.12;
      } else if (effRiver > 25.8) {
        terrain = 'parana';
        elevation = -0.35;
      } else if (arroyoRamallo < 1.05 && bx >= 7 && bx <= 40) {
        terrain = 'arroyo';
        elevation = -0.16;
      } else if (arroyoHermanas < 0.72 && bx >= 39 && bx <= 70) {
        terrain = 'arroyo';
        elevation = -0.14;
      } else if (effRiver > 23.6 && bz >= 7 && bz <= 63) {
        terrain = 'beach';
        elevation = 0.08;
      } else if (effRiver > 21.0 && bz >= 7 && bz <= 63 && inside) {
        terrain = 'barranca';
        elevation = 0.65 + rng() * 0.15;
      } else if (inside) {
        // Interior Ramallo terrain (narrow, winding pampa creeks)
        if (
          // Paso El Tonelero Wetland & Native Forest (compacto sobre la costa del Paraná)
          Math.hypot(bx - 40.5, bz - 17.5) < 2.4
        ) {
          terrain = 'wetland';
          elevation = 0.38;
        } else {
          // Agricultural patchwork pampa
          const patchX = Math.floor(bx / 6);
          const patchZ = Math.floor(bz / 6);
          const patchHash = (patchX * 31 + patchZ * 17) % 5;
          terrain =
            patchHash === 0 || patchHash === 3
              ? 'crop_a'
              : patchHash === 1
                ? 'crop_b'
                : 'pampa';
          elevation =
            0.45 + Math.sin(bx * 0.08) * 0.06 + Math.cos(bz * 0.075) * 0.06;
        }
      } else {
        // Continuous elevated pampa countryside for neighboring partidos (always above flood level)
        terrain = 'outside';
        elevation =
          0.42 + Math.sin(bx * 0.07) * 0.03 + Math.cos(bz * 0.07) * 0.03;
      }

      // Assign nearest locality and legal COUT zone (independent of physical terrain, fixed from Jan 2026)
      let localityId: string | null = null;
      let coutZone: CoutZone | null = null;

      if (inside && terrain !== 'parana' && terrain !== 'island') {
        let bestDist = Infinity;
        for (const loc of localities) {
          const d = Math.hypot(gx - loc.gx, gz - loc.gz);
          if (d < bestDist) {
            bestDist = d;
            localityId = loc.id;
          }
        }

        // Well-separated urban cores along the parallel FC Mitre corridor (7 tiles NE of RN 9) and Arroyo Las Hermanas bank
        const urbanCenters: [number, number, number][] = [
          [56, 36, 4.4], // Ramallo Cabecera (margen del Arroyo Las Hermanas y el Paraná)
          [42, 35, 4.2], // Villa Ramallo (on FC Mitre, 7 tiles NE of RN 9)
          [29, 23.5, 3.6], // Villa del Norte / Savio (desplazado 3 cuadros al sur)
          [38, 64, 4.0], // Pérez Millán
          [58, 50, 3.2], // El Paraíso (on FC Mitre, 7 tiles NE of RN 9)
        ];

        let inUrbanCore = false;
        let inComplementaryRing = false;
        for (const [ux, uz, r] of urbanCenters) {
          const d = Math.hypot(bx - ux, bz - uz);
          if (d <= r) {
            inUrbanCore = true;
            if (
              terrain === 'pampa' ||
              terrain === 'crop_a' ||
              terrain === 'crop_b'
            ) {
              terrain = 'urban_ground';
              elevation = 0.5;
            }
            break;
          } else if (d <= r + 2.4) {
            inComplementaryRing = true;
          }
        }

        // Legal COUT zoning for every dry-land parcel inside Ramallo (plus riparian PA corridors)
        if (terrain !== 'arroyo') {
          // 1. Base: Área Rural Productiva (R)
          coutZone = 'R';

          // 2. Área Complementaria (C): 2-cell ring around localities, RP 51 & Camino 087-08 corridor, and Paraje Zino
          const rp51Poly = TRUNK_ROAD_POLYLINES.find((r) => r.id === 'rp51_main');
          const sec087Poly = TRUNK_ROAD_POLYLINES.find((r) => r.id === 'sec_087_08');
          const rp51Dist = rp51Poly ? distanceToPolyline(gx, gz, rp51Poly.points) / GRID_SCALE : 999;
          const sec087Dist = sec087Poly ? distanceToPolyline(gx, gz, sec087Poly.points) / GRID_SCALE : 999;
          const nearZino = Math.hypot(bx - 30, bz - 49) <= 3.6;
          if (
            inComplementaryRing ||
            rp51Dist <= 2.1 ||
            sec087Dist <= 1.45 ||
            nearZino
          ) {
            coutZone = 'C';
          }

          // 3. Área Urbana (U): the 5 localities
          if (inUrbanCore) {
            coutZone = 'U';
          }

          // 4. Zona Industrial Exclusiva (IE): Acería, Parque Industrial 500 kV, Maderera, Cooperativa y Frigorífico
          const inAceriaIE =
            (bx >= 32 && bx <= 37 && bz >= 13 && bz <= 19) ||
            Math.hypot(bx - 34.2, bz - 15.2) <= 3.3;
          const inParqueIndIE =
            (bx >= 26 && bx <= 30.2 && bz >= 14.2 && bz <= 18.0) ||
            Math.hypot(bx - 28.5, bz - 15.8) <= 2.3;
          const inMadereraIE =
            bx >= 52 && bx <= 55 && bz >= 31 && bz <= 33;
          const inCoopIE =
            bx >= 36 && bx <= 39 && bz >= 32 && bz <= 35;
          const inFrigoIE =
            (bx >= 40 && bx <= 45 && bz >= 61 && bz <= 66) ||
            Math.hypot(bx - 42.5, bz - 63.5) <= 3.2;

          if (
            inAceriaIE ||
            inParqueIndIE ||
            inMadereraIE ||
            inCoopIE ||
            inFrigoIE
          ) {
            coutZone = 'IE';
          }

          // 5. Zona Portuaria (ZP): enabled Paraná coastal stretches (excluding public beaches & PA reserves)
          const isCoast =
            terrain === 'beach' ||
            terrain === 'barranca' ||
            effRiver > 20.8;
          const inPortZoneNorth = isCoast && bz >= 10 && bz <= 18 && bx >= 33;
          const inPortZoneTerminal =
            isCoast && bz >= 24 && bz <= 30 && bx >= 49;
          const inPortZoneSouth =
            isCoast && bz >= 42 && bz <= 47 && bx >= 62;
          if (inPortZoneNorth || inPortZoneTerminal || inPortZoneSouth) {
            coutZone = 'ZP';
          }

          // 6. Protección Ambiental (PA): Paso El Tonelero (compacto sobre la costa), protected barrancas & Arroyo Las Hermanas
          const inToneleroPA =
            terrain === 'wetland' || Math.hypot(bx - 40.5, bz - 17.5) <= 2.7;
          const inHermanasPA = arroyoHermanas <= 1.65 && bx >= 39 && bx <= 66;
          const inProtectedBarrancaPA =
            terrain === 'barranca' &&
            !inPortZoneNorth &&
            !inPortZoneTerminal &&
            !inPortZoneSouth &&
            !inAceriaIE;

          if (inToneleroPA || inHermanasPA || inProtectedBarrancaPA) {
            coutZone = 'PA';
          }
        } else if (arroyoHermanas < 0.95) {
          coutZone = 'PA';
        }
      }

      tiles[tileIndex(gx, gz)] = {
        gx,
        gz,
        terrain,
        elevation,
        localityId,
        coutZone,
        trunkRoad: 'none',
        trunkRail: 'none',
      };
    }
  }

  // Helper to carve corridors smoothly
  const drawLine = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    cb: (t: TileData) => void,
  ) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) * 2;
    for (let i = 0; i <= steps; i++) {
      const gx = Math.round(x0 + ((x1 - x0) * i) / steps);
      const gz = Math.round(z0 + ((z1 - z0) * i) / steps);
      const tile = getTile(tiles, gx, gz);
      if (tile && tile.terrain !== 'parana' && tile.terrain !== 'island') {
        cb(tile);
      }
    }
  };

  // Mark trunk roads from canonical polylines (preserves build-blocking & tooltips, higher-tier road wins intersections)
  const roadPriority: Record<string, number> = {
    none: 0,
    dirt: 1,
    sec_paved: 2,
    sec_087_08: 2,
    rp51: 3,
    rn9: 4,
    bridge: 5,
  };
  for (const road of TRUNK_ROAD_POLYLINES) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const [x0, z0] = road.points[i];
      const [x1, z1] = road.points[i + 1];
      drawLine(x0, z0, x1, z1, (t) => {
        const nextKind = t.terrain === 'arroyo' ? 'bridge' : road.kind;
        if ((roadPriority[nextKind] ?? 0) >= (roadPriority[t.trunkRoad] ?? 0)) {
          t.trunkRoad = nextKind;
        }
      });
    }
  }

  // Mark trunk railways from canonical polylines
  for (const rail of TRUNK_RAIL_POLYLINES) {
    for (let i = 0; i < rail.points.length - 1; i++) {
      const [x0, z0] = rail.points[i];
      const [x1, z1] = rail.points[i + 1];
      drawLine(x0, z0, x1, z1, (t) => {
        t.trunkRail = rail.kind;
      });
    }
  }

  // Place the 9+ iconic pre-existing landmarks (coordinates in base 84x84 space, auto-scaled to GRID_SIZE)
  const placeLandmark = (
    rawGx: number,
    rawGz: number,
    id: string,
    kind: LandmarkKind,
    name: string,
    subtitle: string,
    footprint: [number, number][] = [[0, 0]],
    rotation = 0,
  ) => {
    const gx = baseToGridInt(rawGx);
    const gz = baseToGridInt(rawGz);
    for (let i = 0; i < footprint.length; i++) {
      const [dx, dz] = footprint[i];
      for (let sy = 0; sy < GRID_SCALE; sy++) {
        for (let sx = 0; sx < GRID_SCALE; sx++) {
          const t = getTile(
            tiles,
            gx + dx * GRID_SCALE + sx,
            gz + dz * GRID_SCALE + sy,
          );
          if (!t) continue;
          if (t.terrain === 'outside') t.terrain = 'urban_ground';
          t.landmark = {
            id,
            kind,
            name,
            subtitle,
            isRoot: i === 0 && sx === 0 && sy === 0,
            rotation,
          };
        }
      }
    }
  };

  // 1. Acería Ribereña del Norte — Ternium (Villa del Norte / Savio)
  placeLandmark(
    33,
    14,
    'lm_steelworks',
    'steelworks',
    'Acería Ribereña del Norte (Ternium)',
    '2 altos hornos con pasarela amarilla, laminador rojo y chimeneas con vapor · 2 slots modulares',
    [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    -Math.PI / 4,
  );

  // 2. Parque Industrial Ribereño COMIRSA 500 kV (enfrente de Acería Ribereña, cruzando Camino de la Costa)
  placeLandmark(
    29,
    15.5,
    'lm_ind_park',
    'industrial_park',
    'Parque Industrial COMIRSA (500 kV)',
    'Naves logísticas celestes y nodo de alta tensión 500 kV · 3 slots modulares',
    [
      [0, 0],
      [-1, 0],
      [0, 1],
    ],
  );

  // 3. Terminal Portuaria Cerealera — Bunge (Costa de Ramallo, desplazada 15 cuadros arriba por la costa)
  placeLandmark(
    51.5,
    26.5,
    'lm_grain_port',
    'grain_port',
    'Terminal Portuaria Cerealera (Bunge)',
    'Muelle sobre el Paraná, 4 silos blancos, grúas pórtico e Hidrovía · 2 slots modulares',
    [
      [0, 0],
      [1, 0],
    ],
    Math.PI / 4,
  );

  // 4. Planta Maderera del Litoral — Fiplasto (Ramallo)
  placeLandmark(
    53,
    32,
    'lm_wood_plant',
    'wood_plant',
    'Planta Maderera del Litoral (Fiplasto)',
    'Nave industrial de chapa, chimenea blanca y playa de eucalipto · 2 slots modulares',
    [
      [0, 0],
      [1, 0],
    ],
  );

  // 5. Hospital Regional José María Gomendio (Ramallo)
  placeLandmark(
    53,
    34,
    'lm_hospital',
    'hospital',
    'Hospital Regional José María Gomendio',
    'Edificio sanitario en L, guardia regional y prioridad Tier 0 · Slot sanitario M5.2-HOS',
    [[0, 0]],
  );

  // 5b. Palacio Municipal (Ramallo Cabecera, margen del Arroyo Las Hermanas)
  placeLandmark(
    56,
    36,
    'lm_city_hall',
    'city_hall',
    'Palacio Municipal de Ramallo',
    'Sede de la Intendencia, HCD, Centro Gaeto / EEST 3 y Fondo Soberano',
    [[0, 0]],
  );

  // 5c. COOSPRAL — Cooperativa de Agua y Saneamiento (Ramallo Cabecera (54,35) y Villa Ramallo (41,35))
  placeLandmark(
    54,
    35,
    'lm_coospral',
    'coospral_water',
    'COOSPRAL — Planta Agua y Saneamiento',
    'Cooperativa autónoma de agua potable y saneamiento (14.000 m³/d base) · 3 slots MC.*',
    [[0, 0]],
  );
  placeLandmark(
    41,
    35,
    'lm_coospral_vr',
    'coospral_water',
    'COOSPRAL — Subnodo Villa Ramallo',
    'Estación de bombeo e interconexión hídrica Villa Ramallo (evita camino Mitre 43,34)',
    [[0, 0]],
  );

  // 6. Frigorífico Pampeano + BioEnergía — ArreBeef (Pérez Millán)
  placeLandmark(
    41,
    64,
    'lm_meat_biogas',
    'meat_biogas',
    'Frigorífico Pampeano + BioEnergía (ArreBeef)',
    'Planta frigorífica con megabiodigestor de 1,5 MW base · 2 slots modulares',
    [
      [0, 0],
      [1, 0],
      [0, -1],
    ],
  );

  // 7. Cooperativa Agraria Central (Villa Ramallo, lindera a las vías FC Mitre)
  placeLandmark(
    38,
    34,
    'lm_coop_silos',
    'coop_silos',
    'Cooperativa Agraria Central',
    '3 silos plateados cónicos, noria elevadora y galpón de acopio verde',
    [
      [0, 0],
      [-1, 0],
    ],
  );

  // 8. Estaciones Ferroviarias Históricas (Villa Ramallo, Pérez Millán, El Paraíso)
  placeLandmark(
    42,
    35,
    'lm_station_vr',
    'rail_station',
    'Estación FC Villa Ramallo',
    'Arquitectura ferroviaria inglesa sobre el FC Mitre, entre RN 9 y Ramallo Cabecera',
    [[0, 0]],
    -Math.PI / 4,
  );
  placeLandmark(
    37,
    66,
    'lm_station_pm',
    'rail_station',
    'Estación FC Pérez Millán',
    'Estación histórica del Belgrano Cargas en ladrillo visto y andén elevado (paralelo a RN 9)',
    [[0, 0]],
    -Math.PI / 4,
  );
  placeLandmark(
    59,
    51,
    'lm_station_ep',
    'rail_station',
    'Estación FC El Paraíso',
    'Patrimonio ferroviario sobre FC Mitre (7 cuadros al NE de RN 9)',
    [[0, 0]],
    -Math.PI / 4,
  );

  // 9. Parajes Rurales, Escuelas de Campo y Mirador Paso El Tonelero
  placeLandmark(
    40.5,
    17.5,
    'lm_tonelero',
    'tonelero_mirador',
    'Barranca Histórica Paso El Tonelero',
    'Bosque nativo, humedal ribereño y mirador histórico sobre el Paraná',
    [[0, 0]],
    -Math.PI / 4,
  );
  placeLandmark(
    30,
    49,
    'lm_school_zino',
    'rural_school',
    'Escuela y Almacén Paraje Zino',
    'Escuela rural con mástil, monte pampeano y club centenario',
    [[0, 0]],
  );
  placeLandmark(
    13.5,
    36,
    'lm_school_mutti',
    'rural_school',
    'Escuela Rural Paraje Mutti',
    'Escuela de campo y acopio en los cuarteles del oeste',
    [[0, 0]],
  );
  placeLandmark(
    44,
    58,
    'lm_school_ej',
    'rural_school',
    'Paraje El Júpiter',
    'Escuela Primaria N° 17 "Ignacio V. Aguirre" y campos agrícolas del Cuartel X',
    [[0, 0]],
  );
  placeLandmark(
    57,
    60,
    'lm_school_bh',
    'rural_school',
    'Paraje Las Bahamas',
    'Escuela rural y acceso sobre Autopista RN 9 km 190 (corredor sudeste)',
    [[0, 0]],
  );

  // Seed rich initial urban density (38 parcels) across all 5 localities without blocking landmarks, works, or corridors
  const starterBuildings: Array<[number, number, BuildableKind, string]> = [
    // Ramallo Cabecera (11 — sobre margen NO del Arroyo Las Hermanas y el Paraná, despejada de RP 51)
    [55, 34, 'residential', 'Barrio Centro Norte'],
    [56, 34, 'commercial', 'Avenida Comercial Ramallo'],
    [57, 35, 'commercial', 'Paseo Costero'],
    [57, 36, 'commercial', 'Galería Comercial Ramallo'],
    [55, 35, 'park_forest', 'Plaza Principal Ramallo'],
    [54, 34, 'residential', 'Barrio Hospital'],
    [52, 34, 'residential', 'Barrio Jardín'],
    [53, 35, 'residential', 'Barrio Sur Ramallo'],
    [58, 36, 'residential', 'Barrio Ribera'],
    [52, 35, 'residential', 'Barrio Los Pinos'],
    [56, 35, 'residential', 'Barrio Barranca Norte'],

    // Villa Ramallo (10 — sobre FC Mitre, despejando camino de tierra paralelo y acceso asfaltado a RN 9)
    [40, 35, 'commercial', 'Polo Comercial Villa Ramallo'],
    [42, 37, 'commercial', 'Paseo San Martín'],
    [43, 37, 'residential', 'Barrio Este Villa Ramallo'],
    [39, 36, 'residential', 'Barrio Estación Sur'],
    [38, 36, 'residential', 'Barrio Oeste Villa Ramallo'],
    [43, 32, 'park_forest', 'Plaza de la Estación'],
    [40, 34, 'residential', 'Barrio Norte Villa Ramallo'],
    [42, 38, 'residential', 'Barrio Las Flores'],
    [41, 38, 'residential', 'Barrio Progreso'],
    [45, 34, 'commercial', 'Corredor Mitre'],

    // Villa del Norte / Savio (6 — desplazado 3 cuadros al sur sobre FC Mitre)
    [32, 21.5, 'residential', 'Barrio Obrero Savio'],
    [27, 23.5, 'commercial', 'Centro Comercial Savio'],
    [32, 22.5, 'residential', 'Barrio Ferroviario Norte'],
    [28, 24.5, 'park_forest', 'Cortina Verde Savio'],
    [31, 20.5, 'residential', 'Barrio Ribera Norte'],
    [27, 24.5, 'residential', 'Barrio Parque Industrial'],

    // Pérez Millán (7 — alineados al NE del FC Belgrano Cargas y Camino 087-08)
    [37, 61, 'residential', 'Barrio Norte Pérez Millán'],
    [36, 61, 'residential', 'Barrio San Roque'],
    [38, 61, 'commercial', 'Centro Pérez Millán'],
    [39, 63, 'commercial', 'Paseo Belgrano'],
    [39, 62, 'residential', 'Barrio Sur Pérez Millán'],
    [37, 62, 'park_forest', 'Plaza Pérez Millán'],
    [36, 60, 'residential', 'Barrio La Vía'],

    // El Paraíso (5 — sobre FC Mitre, despejando camino de tierra paralelo y acceso asfaltado a RN 9)
    [58, 52, 'residential', 'Casco Histórico El Paraíso'],
    [61, 49, 'commercial', 'Almacén y Pulpería'],
    [61, 50, 'park_forest', 'Plaza de los Aromos'],
    [56, 50, 'residential', 'Barrio Estación El Paraíso'],
    [60, 48, 'residential', 'Barrio Ribera El Paraíso'],
  ];
  for (const [bx, bz, kind, label] of starterBuildings) {
    const t = getTile(tiles, baseToGridInt(bx), baseToGridInt(bz));
    if (!t) continue;
    const nearRoad = TRUNK_ROAD_POLYLINES.some(
      (r) => distanceToPolyline(t.gx, t.gz, r.points) < 2.1 * GRID_SCALE,
    );
    const nearRail = TRUNK_RAIL_POLYLINES.some(
      (r) => distanceToPolyline(t.gx, t.gz, r.points) < 1.8 * GRID_SCALE,
    );
    if (
      !t.landmark &&
      t.trunkRoad === 'none' &&
      t.trunkRail === 'none' &&
      !nearRoad &&
      !nearRail &&
      t.terrain !== 'parana' &&
      t.terrain !== 'arroyo' &&
      t.terrain !== 'beach' &&
      t.terrain !== 'wetland'
    ) {
      t.building = {
        kind,
        builtMonth: 0,
        bonusPct: 0,
        label,
      };
    }
  }

  return tiles;
}

/** Computes detailed monthly municipal revenues & expenses (in M CR). */
export function computeMonthlyBudget(state: RamalloSimState): BudgetBreakdown {
  const regimeFactor =
    state.fiscalRegime === 'promocion'
      ? 0.85
      : state.fiscalRegime === 'presion'
        ? 1.42
        : 1.0;

  // Big Industries TSIH
  const hasM23Port = isModuleActive(state, 'M2.3-PRT');
  const hasM31Frg = isModuleActive(state, 'M3.1-FRG');
  const hasM21Ace = isModuleActive(state, 'M2.1-ACE');
  const hasM52Hos = isModuleActive(state, 'M5.2-HOS');
  const hasM53Pal = isModuleActive(state, 'M5.3-PAL');

  const crowdingDrag =
    state.energyCrowdingOutPct > 0
      ? clamp(1 - state.energyCrowdingOutPct / 220, 0.65, 1.0)
      : 1.0;

  const rawLogFactor = state.logisticsEfficiencyFactor ?? 1.0;
  const logFactor = clamp(
    Number.isFinite(rawLogFactor) ? rawLogFactor : 1.0,
    0.94,
    1.08,
  );

  const steelworksIncome =
    state.steelworksInjunctionMonths > 0
      ? 260
      : Math.round(725 * regimeFactor * crowdingDrag * logFactor);
  const riverPortMod = hasM23Port
    ? state.paranaLevel >= 2.2
      ? 1.18
      : state.riverAlert === 'bajante'
        ? 0.92
        : 1.04
    : state.riverAlert === 'bajante'
      ? 0.82
      : 1.0;
  const portIncome = Math.round(210 * regimeFactor * riverPortMod * logFactor);
  const meatIncome = Math.round(155 * regimeFactor * crowdingDrag * logFactor);
  const woodIncome = Math.round(85 * regimeFactor * crowdingDrag * logFactor);
  const parkCoopBonus = state.ordinances.find((o) => o.id === 'ord_promocion_parque')
    ?.approved
    ? 1.12
    : 1.0;
  const parkCoopIncome = Math.round(
    145 * regimeFactor * parkCoopBonus * crowdingDrag * logFactor,
  );

  // Unlocked 1st-order Synergies income
  const synergiesIncome = state.synergies.reduce(
    (sum, s) => sum + (s.unlocked ? s.monthlyIncome : 0),
    0,
  );

  // Active 2nd/3rd-order SimCity 5 Modular Attachments income (M CR_nom/mes = 10x M CR_real)
  let modularIncome = 0;
  let thermalCanonNom = 0;
  for (const att of state.modularAttachments) {
    if (att.status !== 'active') continue;
    if (att.moduleId === 'M7.2-TER' && state.thermalClosed) continue;
    const def = getModuleDef(att.moduleId);
    let inc = def.monthlyNetNom * clamp(att.loadRatio, 0.25, 1.0);
    if (att.moduleId === 'M7.2-TER') {
      if (hasM52Hos) inc *= 1.22; // Hospital Gomendio clinical referrals Mon-Thu
      thermalCanonNom = Math.round(inc);
    }
    if (
      (att.moduleId === 'M6.1-TRN' || att.moduleId === 'M6.2-ZEE') &&
      att.dualMode === 'K'
    ) {
      inc *= 1.15;
    }
    modularIncome += Math.round(inc);
  }
  // Loop 2 cross-sector bonus: Bio-CO2 circular chain M3.1-FRG -> M2.1-ACE
  if (hasM31Frg && hasM21Ace) {
    modularIncome += isModuleActive(state, 'M6.1-TRN') ? 55 : 35;
  }

  // Sovereign Fund inflow when M5.3-PAL is active (20% energy/modular dividend + 12% thermal canon)
  const sovereignFundInflow = hasM53Pal
    ? Math.round(modularIncome * 0.2 + thermalCanonNom * 0.12)
    : 0;

  // Adjustable local rates
  const commerceIncome = Math.round(
    410 * state.rateCommerce * crowdingDrag * logFactor,
  );
  // TSU collectability scales with citizen satisfaction
  const tsuCollectability = clamp(0.65 + (state.satisfaction / 100) * 0.45, 0.5, 1.05);
  const tsuIncome = Math.round(380 * state.rateTsu * tsuCollectability);
  // Rural road tax rebel risk if road condition is poor + Ord. 5133/15 rural buffer drag from unregularized rural residential lots
  const consorcioApproved = Boolean(
    state.ordinances.find((o) => o.id === 'ord_consorcio_vial')?.approved,
  );
  const resguardoApproved = Boolean(
    state.ordinances.find((o) => o.id === 'ord_resguardo_rural')?.approved,
  );
  let ruralResExceptions = 0;
  for (const tile of state.tiles) {
    if (
      tile.building?.kind === 'residential' &&
      tile.building.coutException &&
      tile.coutZone === 'R'
    ) {
      ruralResExceptions += 1;
    }
  }
  const perLotDrag = resguardoApproved ? 0.0075 : 0.015;
  const maxRuralDrag = resguardoApproved ? 0.075 : 0.15;
  const ruralBufferFactor =
    1 - Math.min(maxRuralDrag, ruralResExceptions * perLotDrag);

  const ruralRebellionFactor =
    !consorcioApproved && state.ruralRoadAvg < 52 ? 0.55 : 1.0;
  const ruralRoadIncome = Math.round(
    220 * state.rateRuralRoad * ruralRebellionFactor * ruralBufferFactor,
  );
  const truckWeightIncome = Math.round(185 * state.rateTruckWeight);
  const coparticipationIncome = getConfig('coparticipationBase');

  // Player-built structures + completed local works revenue/maintenance
  let builtBuildingsIncome = 0;
  let builtMaintExpense = 0;
  const hasEscoria = Boolean(
    state.synergies.find((s) => s.id === 'syn_escoria')?.unlocked,
  );
  const hasPromoPark = Boolean(
    state.ordinances.find((o) => o.id === 'ord_promocion_parque')?.approved,
  );

  for (const tile of state.tiles) {
    if (!tile.building || tile.building.builtMonth === 0) continue;
    const def = getBuildToolDef(tile.building.kind);
    let inc = def.incomeDelta * (1 + tile.building.bonusPct / 100);
    const isPlayerIndustry =
      tile.building.kind === 'ind_cat1' ||
      tile.building.kind === 'ind_cat2' ||
      tile.building.kind === 'ind_cat3';
    if (isPlayerIndustry && hasPromoPark) {
      inc *= 1.12;
    }
    if (tile.building.kind === 'river_dock' && state.riverAlert === 'bajante') {
      inc *= 0.78;
    }
    builtBuildingsIncome += Math.round(inc);
    const maint =
      tile.building.kind === 'road' && hasEscoria
        ? def.maintenance * 0.75
        : def.maintenance;
    builtMaintExpense += maint;
  }

  // Completed local works recurring revenue bonuses & monthly maintenance costs
  let localWorksMaintExpense = 0;
  for (const loc of state.localities) {
    for (const w of loc.works) {
      if (!w.completed) continue;
      localWorksMaintExpense += w.maintenance;
      if (w.id === 'w_dragado_caleta') builtBuildingsIncome += 24;
      if (w.id === 'w_playa_camiones') builtBuildingsIncome += 36;
      if (w.id === 'w_paseo_estacion') builtBuildingsIncome += 26;
      if (w.id === 'w_servicios_parque') builtBuildingsIncome += 55;
      if (w.id === 'w_corredor_rp51') builtBuildingsIncome += 30;
      if (w.id === 'w_circuito_paraiso') builtBuildingsIncome += 18;
      if (w.id === 'w_darsena_zino') builtBuildingsIncome += 12;
    }
  }

  const totalIncome = Math.round(
    steelworksIncome +
      portIncome +
      meatIncome +
      woodIncome +
      parkCoopIncome +
      synergiesIncome +
      modularIncome +
      commerceIncome +
      tsuIncome +
      ruralRoadIncome +
      truckWeightIncome +
      coparticipationIncome +
      builtBuildingsIncome,
  );

  // Expenses
  const totalStaff =
    state.staffAdmin + state.staffHospital + state.staffHcd + state.staffTemp;
  const payrollExpense = Math.round(totalStaff * 2.85);
  const escoriaDiscount = hasEscoria ? 0.75 : 1.0;
  const urbanMaintExpense = Math.round(state.urbanMaintBudget * escoriaDiscount);
  const ruralMaintExpense = Math.round(state.ruralMaintBudget * escoriaDiscount);
  const hospitalExpense = Math.round(state.hospitalSuppliesBudget);
  const debtInterestRate = getConfig('floatingDebtInterestPct') / 100;
  const debtInterestExpense = Math.round(state.floatingDebt * debtInterestRate);

  const totalExpense = Math.round(
    payrollExpense +
      urbanMaintExpense +
      ruralMaintExpense +
      hospitalExpense +
      builtMaintExpense +
      localWorksMaintExpense +
      debtInterestExpense,
  );

  const netBalance = totalIncome - totalExpense;
  const steelworksSharePct =
    totalIncome > 0 ? Math.round((steelworksIncome / totalIncome) * 100) : 0;

  return {
    steelworksIncome,
    portIncome,
    meatIncome,
    woodIncome,
    parkCoopIncome,
    synergiesIncome,
    modularIncome,
    sovereignFundInflow,
    commerceIncome,
    tsuIncome,
    ruralRoadIncome,
    truckWeightIncome,
    coparticipationIncome,
    builtBuildingsIncome,
    totalIncome,
    payrollExpense,
    urbanMaintExpense,
    ruralMaintExpense,
    hospitalExpense,
    builtMaintExpense: Math.round(builtMaintExpense),
    localWorksMaintExpense: Math.round(localWorksMaintExpense),
    debtInterestExpense,
    totalExpense,
    netBalance,
    steelworksSharePct,
  };
}

function classifyRiverAlert(level: number): RiverAlert {
  if (level >= 4.0) return 'evacuacion';
  if (level >= 3.5) return 'alerta';
  if (level < 1.8) return 'bajante';
  return 'normal';
}

function evaluateObjectives(state: RamalloSimState): {
  objectives: ObjectiveState[];
  newlyCompleted: ObjectiveState[];
} {
  const ramallo = state.localities.find((l) => l.id === 'ramallo');
  const pm = state.localities.find((l) => l.id === 'perez_millan');
  const defensasDone = Boolean(
    ramallo?.works.find((w) => w.id === 'w_defensas_costeras')?.completed,
  );
  const corralesDone = Boolean(
    pm?.works.find((w) => w.id === 'w_corrales_emergencia')?.completed,
  );
  const planHidricoDone = Boolean(
    state.ordinances.find((o) => o.id === 'ord_plan_hidrico')?.approved,
  );
  const unlockedSynergies = state.synergies.filter((s) => s.unlocked).length;
  const activeModules = state.modularAttachments.filter(
    (a) => a.status === 'active',
  ).length;
  const hasMc1 = isModuleActive(state, 'MC.1-COO');

  const newlyCompleted: ObjectiveState[] = [];

  const nextObjectives = state.objectives.map((obj) => {
    let met = obj.completed;
    let progressText = obj.progressText;

    if (obj.id === 'obj_caja_sana') {
      progressText = `${Math.min(6, state.healthyCashStreak)}/6 meses (Deuda 0, Riesgo <= 20%, Saldo +)`;
      if (state.healthyCashStreak >= 6) met = true;
    } else if (obj.id === 'obj_escudo_nino') {
      const count = (defensasDone ? 1 : 0) + (corralesDone ? 1 : 0);
      progressText = hasMc1
        ? 'MC.1-COO activo (Saneamiento 95%+)'
        : planHidricoDone
          ? 'Plan Hídrico aprobado en HCD'
          : `Obras clave: ${count}/2, Plan Hídrico o MC.1-COO`;
      if ((defensasDone && corralesDone) || planHidricoDone || hasMc1) met = true;
    } else if (obj.id === 'obj_reconversion') {
      progressText = `${activeModules}/4 Módulos SimCity 5 · ${unlockedSynergies}/3 Sinergias`;
      if (activeModules >= 4 || unlockedSynergies >= 3) met = true;
    } else if (obj.id === 'obj_integracion') {
      progressText = `EEST ${state.talentAudit.eestTalentIndex}/55 · Doble Llave ${state.dobleLlaveActive ? 'OK' : 'Pend.'} · Satisf. ${Math.round(state.satisfaction)}%`;
      if (
        (state.talentAudit.eestTalentIndex >= 55 && state.dobleLlaveActive) ||
        (state.satisfaction >= 78 &&
          state.ruralRoadAvg >= 75 &&
          state.completedWorksCount >= 2)
      ) {
        met = true;
      }
    }

    const updated = {...obj, completed: met, progressText};
    if (met && !obj.completed) {
      newlyCompleted.push(updated);
    }
    return updated;
  });

  return {objectives: nextObjectives, newlyCompleted};
}

/** Counts non-park player buildings placed in PA zones (Geopark/Tonelero infractions). */
export function countPaInfractions(tiles: TileData[]): number {
  let count = 0;
  for (const t of tiles) {
    if (t.coutZone === 'PA' && t.building && t.building.kind !== 'park_forest') {
      count += 1;
    }
  }
  return count;
}

/** Recomputes all Strategy 2040 derived contracts (Water, Talent, Geopark, Power, PBR) deterministically. */
export function recomputeStrategyMetrics(state: RamalloSimState): RamalloSimState {
  const m11 = isModuleActive(state, 'M1.1-PRK');
  const m12 = isModuleActive(state, 'M1.2-PRK');
  const m13 = isModuleActive(state, 'M1.3-PRK');
  const m21 = isModuleActive(state, 'M2.1-ACE');
  const m22 = isModuleActive(state, 'M2.2-ACE');
  const m23 = isModuleActive(state, 'M2.3-PRT');
  const m24 = isModuleActive(state, 'M2.4-MAD');
  const m31 = isModuleActive(state, 'M3.1-FRG');
  const m32 = isModuleActive(state, 'M3.2-FRG');
  const m33 = isModuleActive(state, 'M3.3-COP');
  const mc1 = isModuleActive(state, 'MC.1-COO');
  const mc2 = isModuleActive(state, 'MC.2-COO');
  const mc3 = isModuleActive(state, 'MC.3-COO');
  const m41 = isModuleActive(state, 'M4.1-E1');
  const m42 = isModuleActive(state, 'M4.2-E2');
  const m43 = isModuleActive(state, 'M4.3-E3');
  const m51 = isModuleActive(state, 'M5.1-FER');
  const m52 = isModuleActive(state, 'M5.2-HOS');
  const m53 = isModuleActive(state, 'M5.3-PAL');
  const m61Att = getAttachment(state, 'M6.1-TRN');
  const m61 = m61Att?.status === 'active';
  const m61Mode = m61Att?.dualMode ?? 'r';
  const m62Att = getAttachment(state, 'M6.2-ZEE');
  const m62 = m62Att?.status === 'active';
  const m62Mode = m62Att?.dualMode ?? 'r';
  const m71 = isModuleActive(state, 'M7.1-GEO');
  const m72Att = getAttachment(state, 'M7.2-TER');
  const m72 = m72Att?.status === 'active' && !state.thermalClosed;
  const m73 = isModuleActive(state, 'M7.3-PAT');

  const dobleLlaveActive = m43 && m53;
  const paInfractionCount = countPaInfractions(state.tiles);

  // 1. Talent & Audit Contract (Eje 4)
  const eestTalentIndex = clamp(
    32 +
      (m41 ? 20 : 0) +
      (m42 ? 18 : 0) +
      (m43 ? 24 : 0) +
      (m12 ? 6 : 0) +
      (m22 ? 5 : 0),
    0,
    100,
  );
  const certFrom12 = m41 || m42 ? 1 : 0;
  const certFrom3 = m43 ? Math.min(3, Math.floor(eestTalentIndex / 25)) : 0;
  const auditorCertLevel = Math.max(certFrom12, certFrom3) as 0 | 1 | 2 | 3;

  const reprogrammedLegacyCount = [m21, m23, m24, m31, m33, m51, m61].filter(
    Boolean,
  ).length;
  const complexModulesCount = [m11, m12, m21, m23, m31, m61, m62, m72].filter(
    Boolean,
  ).length;
  const aiShockDrag = state.aiEngIndex >= 1.8 ? 14 : 0;
  const humanSkillCoveragePct = clamp(
    72 -
      aiShockDrag -
      complexModulesCount * 4 +
      (m41 ? 18 : 0) +
      (m42 ? 15 : 0) +
      (m43 ? 16 : 0) +
      (m52 ? 4 : 0),
    25,
    100,
  );

  // 2. Power, Compute & 500 kV Ring
  let firmPowerMW = 180;
  let variableRenewableMW = 4;
  let storageCapacityMWh = 0;
  let computeCapacityMW = state.synergies.find((s) => s.id === 'syn_datacenter')
    ?.unlocked
    ? 40
    : 0;

  for (const att of state.modularAttachments) {
    if (att.status !== 'active') continue;
    const def = getModuleDef(att.moduleId);
    if (att.moduleId === 'M6.1-TRN') {
      if (m61Mode === 'K') {
        firmPowerMW += 140;
      } else {
        firmPowerMW += 20;
        variableRenewableMW += 80;
        storageCapacityMWh += 240;
      }
      continue;
    }
    if (att.moduleId === 'M6.2-ZEE') {
      computeCapacityMW += m62Mode === 'K' ? 120 : 55;
      continue;
    }
    firmPowerMW += def.firmPowerDeltaMW ?? 0;
    variableRenewableMW += def.renewableDeltaMW ?? 0;
    storageCapacityMWh += def.storageDeltaMWh ?? 0;
    computeCapacityMW += def.computeDeltaMW ?? 0;
  }

  // 3. Water Service Contract (COOSPRAL)
  const wastewaterTreatmentPct = clamp(
    62 + (mc1 ? (auditorCertLevel >= 2 ? 35 : 33) : 0) + (m31 ? 4 : 0),
    0,
    97,
  );
  const reclaimedMc1 = mc1
    ? Math.round(7800 * (auditorCertLevel >= 2 ? 1.15 : 1.0))
    : 0;
  const reclaimedM11 = m11 ? 2800 : 0;
  const reclaimedM31 = m31 ? 1200 : 0;
  const reclaimedWaterM3Day = reclaimedMc1 + reclaimedM11 + reclaimedM31;
  const coolingReliefMW = mc2
    ? Math.round(45 * Math.min(1, reclaimedWaterM3Day / 7500))
    : 0;
  const waterSupplyCapacityM3Day = Math.round(
    14000 + (mc2 ? 0.85 * reclaimedWaterM3Day : 0),
  );
  const coospralNetworkStressPct = clamp(
    24 +
      (m72 ? 8 : 0) +
      (computeCapacityMW > 60 && !m11 ? 6 : 0) -
      (mc1 ? 18 : 0) -
      (mc3 ? 12 : 0) -
      (m11 ? 6 : 0) -
      (m13 ? 8 : 0),
    5,
    100,
  );

  // River thermal cooling budget (Paraná level + COOSPRAL MC.2 relief)
  let thermalCoolingCap = 1.0;
  if (state.paranaLevel >= 3.5) {
    thermalCoolingCap =
      1.0 + 0.33 * Math.min(1, (state.paranaLevel - 3.5) / 1.2);
  } else if (state.paranaLevel < 2.2) {
    thermalCoolingCap = Math.max(
      0.22,
      1.0 - 0.75 * ((2.2 - state.paranaLevel) / 1.3),
    );
  }
  const riverCoolingBudgetMW = Math.round(
    420 * thermalCoolingCap + coolingReliefMW,
  );

  // 500 kV Headroom & Marginal Price
  const serviciosParqueDone = Boolean(
    state.localities
      .find((l) => l.id === 'villa_norte')
      ?.works.find((w) => w.id === 'w_servicios_parque')?.completed,
  );
  const ring500HeadroomMW = clamp(
    120 +
      (m13 ? 80 : 0) +
      (m61 && m61Mode === 'K' ? 140 : 0) +
      (serviciosParqueDone ? 40 : 0) -
      Math.round(computeCapacityMW * 0.5),
    0,
    500,
  );

  // 4. Geopark & Thermal Contract (Eje 7)
  const effectiveSmoke = m62
    ? Number((state.islandSmokeLevel * 0.25).toFixed(2))
    : state.islandSmokeLevel;
  const barrancaConservationPct = clamp(
    74 + (m71 ? 20 : 0) + (m24 && m71 ? 4 : 0) - 12 * paInfractionCount,
    0,
    100,
  );
  const geoparkVisitorIndex = clamp(
    Math.round(
      (18 + (m71 ? 52 : 0) + (m51 ? 18 : 0) + (m24 ? 6 : 0)) *
        (1 - 0.55 * effectiveSmoke),
    ),
    0,
    100,
  );
  const rawCarryingCap =
    32 +
    (m72 ? 52 : 0) +
    (m71 ? 24 : 0) +
    (state.riverAlert !== 'normal' && m72 ? 6 : 0);
  const lasHermanasCarryingCapPct = clamp(
    Math.round(rawCarryingCap * (m73 ? 0.72 : 1.0)),
    0,
    140,
  );
  const thermalEffluentDeltaC = state.thermalClosed
    ? Math.max(0.6, state.geoparkThermal.thermalEffluentDeltaC)
    : m72
      ? Math.max(0.3, state.geoparkThermal.thermalEffluentDeltaC)
      : state.geoparkThermal.thermalEffluentDeltaC;
  const m72CoordsOk = m72Att
    ? !isInsideHermanasExclusion(m72Att.placedGx, m72Att.placedGz) &&
      !isInsidePasoToneleroPA(m72Att.placedGx, m72Att.placedGz)
    : true;
  const campingHermanasBufferOk =
    !state.thermalClosed &&
    m72CoordsOk &&
    thermalEffluentDeltaC <= 0.5 &&
    lasHermanasCarryingCapPct <= 100;

  // 5. Post-demographic PBR (M CR_real/year)
  const activeModulesCount = state.modularAttachments.filter(
    (a) => a.status === 'active',
  ).length;
  const polarBonus =
    state.rkCommitmentStreak >= 12 && Math.abs(state.rkSpectrum) >= 60
      ? 1.15
      : Math.abs(state.rkSpectrum) <= 25 && activeModulesCount >= 3
        ? 0.94
        : 1.0;
  const aiFactor = Math.pow(Math.max(1, state.aiEngIndex), 0.32);
  const pbrAnnual = Math.round(
    (14500 +
      (firmPowerMW - 180) * 65 +
      (variableRenewableMW - 4) * 52 +
      computeCapacityMW * 95 +
      activeModulesCount * 2400 +
      state.synergies.filter((s) => s.unlocked).length * 900) *
      aiFactor *
      polarBonus *
      (1 - state.energyCrowdingOutPct / 300),
  );

  return {
    ...state,
    dobleLlaveActive,
    firmPowerMW,
    variableRenewableMW,
    storageCapacityMWh,
    computeCapacityMW,
    ring500HeadroomMW,
    riverCoolingBudgetMW,
    pbrAnnual,
    waterService: {
      waterSupplyCapacityM3Day,
      wastewaterTreatmentPct,
      reclaimedWaterM3Day,
      coospralNetworkStressPct,
      coolingReliefMW,
    },
    talentAudit: {
      eestTalentIndex,
      humanSkillCoveragePct,
      auditorCertLevel,
      reprogrammedLegacyCount,
    },
    geoparkThermal: {
      geoparkVisitorIndex,
      barrancaConservationPct,
      thermalEffluentDeltaC,
      campingHermanasBufferOk,
      lasHermanasCarryingCapPct,
      paInfractionCount,
    },
  };
}

/** Evaluates whether a SimCity 5 module can be attached to its parent anchor, enforcing all real locks & safeguards. */
export function evaluateModuleAttachment(
  state: RamalloSimState,
  moduleId: ModuleId,
  dualMode?: DualMode,
  targetCoords?: [number, number],
): ModuleAttachEvaluation {
  const def = getModuleDef(moduleId);
  const anchor = getAnchorDef(def.anchorId);
  const absMonth = (state.year - 2026) * 12 + state.month;
  const existing = getAttachment(state, moduleId);
  const anchorAttachments = state.modularAttachments.filter(
    (a) => a.anchorId === def.anchorId,
  );
  const slotUsed = anchorAttachments.length;
  const mode: DualMode = dualMode ?? 'r';
  const municipalCost =
    def.polarity === 'dual'
      ? mode === 'K'
        ? (def.municipalCostK ?? def.municipalCost)
        : (def.municipalCostR ?? def.municipalCost)
      : def.municipalCost;
  const effectiveBuildMonths = computeEffectiveBuildMonths(
    def,
    state.aiEngIndex,
  );

  const reasons: string[] = [];

  if (existing) {
    reasons.push(
      existing.status === 'building'
        ? `En obra (${existing.monthsRemaining} mes/es restantes)`
        : existing.status === 'suspended'
          ? 'Módulo clausurado cautelarmente'
          : 'Módulo ya activo',
    );
  }
  if (!existing && slotUsed >= anchor.maxSlots) {
    reasons.push(
      `Cupo completo en ${anchor.shortName} (${slotUsed}/${anchor.maxSlots} slots)`,
    );
  }
  if (def.minMonth && absMonth < def.minMonth) {
    reasons.push(
      `Disponible a partir del Mes ${def.minMonth} (Ventana Tycoons)`,
    );
  }
  if (def.maxMonth && absMonth > def.maxMonth) {
    reasons.push(`Ventana cerrada tras el Mes ${def.maxMonth}`);
  }
  if (def.minAiEngIndex && state.aiEngIndex < def.minAiEngIndex) {
    reasons.push(
      `Requiere Inflexión IA >= ${def.minAiEngIndex.toFixed(1)}x (Mes 10+)`,
    );
  }
  if (def.minEestTalent && state.talentAudit.eestTalentIndex < def.minEestTalent) {
    reasons.push(
      `Requiere Talento EEST >= ${def.minEestTalent} (actual: ${state.talentAudit.eestTalentIndex})`,
    );
  }
  if (
    def.requiredCertLevel > 0 &&
    state.talentAudit.auditorCertLevel < def.requiredCertLevel
  ) {
    reasons.push(
      `Requiere Auditoría EEST Nivel ${def.requiredCertLevel} (actual: Nv ${state.talentAudit.auditorCertLevel})`,
    );
  }
  if (def.prerequisiteModules && def.prerequisiteModules.length > 0) {
    for (const prereq of def.prerequisiteModules) {
      if (!isModuleActive(state, prereq)) {
        reasons.push(`Requiere ${prereq} activo previamente`);
      }
    }
  }
  if (def.requiresDobleLlave && !state.dobleLlaveActive) {
    reasons.push('Requiere Doble Llave activa (M4.3-E3 + M5.3-PAL)');
  }

  // Strict hydrological & territorial safeguards for M7.2-TER
  if (moduleId === 'M7.2-TER') {
    if (state.waterService.wastewaterTreatmentPct < 85) {
      reasons.push(
        `Requiere saneamiento COOSPRAL >= 85% (actual: ${state.waterService.wastewaterTreatmentPct}%)`,
      );
    }
    const [tx, tz] = targetCoords ?? THERMAL_RECOMMENDED_COORDS;
    const tile = getTile(state.tiles, tx, tz);
    if (!tile) {
      reasons.push('Coordenadas termales fuera de mapa');
    } else {
      if (isInsideHermanasExclusion(tx, tz)) {
        reasons.push(
          'Prohibido en franja A° Las Hermanas / Camping Club Independiente (gx 60..65, gz 35..39)',
        );
      }
      if (isInsidePasoToneleroPA(tx, tz) || tile.coutZone === 'PA') {
        reasons.push('Prohibido emplazar complejo termal sobre zona PA');
      }
      if (
        tile.terrain === 'beach' ||
        tile.terrain === 'parana' ||
        tile.terrain === 'arroyo' ||
        tile.terrain === 'wetland'
      ) {
        reasons.push('Requiere parcela seca C o U (no playa ni humedal)');
      }
      if (tile.coutZone !== 'C' && tile.coutZone !== 'U') {
        reasons.push(
          `Parcela (${tx},${tz}) debe ser zona COUT C o U (actual: ${tile.coutZone ?? '—'})`,
        );
      }
    }
  }

  if (state.treasury < municipalCost) {
    reasons.push(`Fondos insuficientes (requiere ${municipalCost} M CR)`);
  }

  return {
    canAttach: reasons.length === 0,
    reasons,
    municipalCost,
    effectiveBuildMonths,
    slotUsed,
    maxSlots: anchor.maxSlots,
    alreadyAttached: Boolean(existing),
  };
}

/** Attaches a SimCity 5 module to its parent anchor, entering 'building' phase with physical floor + AI compression. */
export function attachModule(
  state: RamalloSimState,
  moduleId: ModuleId,
  dualMode?: DualMode,
  targetCoords?: [number, number],
): {state: RamalloSimState; ok: boolean; message: string} {
  const check = evaluateModuleAttachment(state, moduleId, dualMode, targetCoords);
  if (!check.canAttach) {
    return {
      state,
      ok: false,
      message: check.reasons[0] ?? 'Módulo bloqueado',
    };
  }

  const def = getModuleDef(moduleId);
  const mode: DualMode | undefined =
    def.polarity === 'dual' ? (dualMode ?? 'r') : undefined;
  const rkDelta =
    def.polarity === 'dual'
      ? mode === 'K'
        ? (def.rkShiftK ?? def.rkShift)
        : (def.rkShiftR ?? def.rkShift)
      : def.rkShift;

  const placedGx = targetCoords ? targetCoords[0] : def.gx;
  const placedGz = targetCoords ? targetCoords[1] : def.gz;

  const attachment: ModularAttachment = {
    moduleId,
    anchorId: def.anchorId,
    slotIndex: def.slotIndex,
    status: 'building',
    monthsRemaining: check.effectiveBuildMonths,
    totalBuildMonths: check.effectiveBuildMonths,
    loadRatio: 0,
    dualMode: mode,
    placedGx,
    placedGz,
  };

  const monthLabel = formatMonthLabel(state.month, state.year);
  let next: RamalloSimState = {
    ...state,
    treasury: state.treasury - check.municipalCost,
    rkSpectrum: clamp(state.rkSpectrum + rkDelta, -100, 100),
    modularAttachments: [...state.modularAttachments, attachment],
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `Módulo acoplado en obra: ${def.id} (${def.shortName}${mode ? ` [${mode}]` : ''}) · -${check.municipalCost} M CR · ${check.effectiveBuildMonths} meses.`,
        tone: 'info' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  next = recomputeStrategyMetrics(next);
  next.budget = computeMonthlyBudget(next);
  return {
    state: next,
    ok: true,
    message: `${def.shortName} en obra (${check.effectiveBuildMonths} m)`,
  };
}

/** Switches dual r/K modality on dual modules (M6.1-TRN or M6.2-ZEE). */
export function toggleDualModuleMode(
  state: RamalloSimState,
  moduleId: ModuleId,
  mode: DualMode,
): {state: RamalloSimState; ok: boolean; message: string} {
  const def = getModuleDef(moduleId);
  if (def.polarity !== 'dual') {
    return {
      state,
      ok: false,
      message: `${moduleId} no soporta modalidad dual r/K`,
    };
  }
  const att = getAttachment(state, moduleId);
  if (!att) {
    return {
      state,
      ok: false,
      message: `${moduleId} aún no está acoplado`,
    };
  }
  if (att.dualMode === mode) {
    return {state, ok: true, message: `Modalidad ${mode} ya activa`};
  }
  const prevShift =
    att.dualMode === 'K'
      ? (def.rkShiftK ?? def.rkShift)
      : (def.rkShiftR ?? def.rkShift);
  const nextShift =
    mode === 'K'
      ? (def.rkShiftK ?? def.rkShift)
      : (def.rkShiftR ?? def.rkShift);
  const monthLabel = formatMonthLabel(state.month, state.year);

  let next: RamalloSimState = {
    ...state,
    rkSpectrum: clamp(state.rkSpectrum + (nextShift - prevShift), -100, 100),
    modularAttachments: state.modularAttachments.map((a) =>
      a.moduleId === moduleId ? {...a, dualMode: mode} : a,
    ),
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `${def.id} conmutado a modalidad Polo ${mode} (${mode === 'K' ? '500 kV / Hiper-escala' : 'Solar-BESS / Nube Verde'}).`,
        tone: 'info' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  next = recomputeStrategyMetrics(next);
  next.budget = computeMonthlyBudget(next);
  return {
    state: next,
    ok: true,
    message: `${def.shortName} -> Modalidad ${mode}`,
  };
}

/** Applies a streamlined municipal budget & staffing stance, syncing all underlying numeric budgets. */
export function setMunicipalPolicyStance(
  state: RamalloSimState,
  stance: MunicipalPolicyStance,
): RamalloSimState {
  const def = POLICY_STANCE_DEFS[stance];
  const monthLabel = formatMonthLabel(state.month, state.year);
  const next: RamalloSimState = {
    ...state,
    policyStance: stance,
    urbanMaintBudget: def.urbanMaintBudget,
    ruralMaintBudget: def.ruralMaintBudget,
    hospitalSuppliesBudget: def.hospitalSuppliesBudget,
    staffAdmin: def.staffAdmin,
    staffHospital: def.staffHospital,
    staffTemp: def.staffTemp,
    rateCommerce: def.rateCommerce,
    rateTsu: def.rateTsu,
    rateRuralRoad: def.rateRuralRoad,
    rateTruckWeight: def.rateTruckWeight,
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `Política municipal ajustada: ${def.label}.`,
        tone: 'info' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };
  next.budget = computeMonthlyBudget(next);
  return next;
}

/** Updates municipal logistics efficiency coupling (clamped to [0.94, 1.08]) and recomputes the monthly budget. */
export function applyLogisticsEfficiency(
  state: RamalloSimState,
  efficiencyFactor: number,
  deliveriesTotal: number,
): RamalloSimState {
  const clampedEfficiency = clamp(
    Number.isFinite(efficiencyFactor) ? efficiencyFactor : 1.0,
    0.94,
    1.08,
  );
  const safeDeliveries = Number.isFinite(deliveriesTotal)
    ? Math.max(0, Math.round(deliveriesTotal))
    : state.logisticsDeliveriesTotal ?? 0;

  const next: RamalloSimState = {
    ...state,
    logisticsEfficiencyFactor: clampedEfficiency,
    logisticsDeliveriesTotal: safeDeliveries,
  };
  next.budget = computeMonthlyBudget(next);
  return next;
}

/** Creates the fresh Mes 1 / 2026 simulation state. */
export function createInitialSimState(): RamalloSimState {
  const localities = createInitialLocalities();
  const tiles = generateRamalloMap(localities);

  const initial: RamalloSimState = {
    month: 1,
    year: 2026,
    treasury: getConfig('startingTreasury'),
    floatingDebt: 0,
    population: 40155,
    employment: 19200,
    satisfaction: 74,
    ruralRoadAvg: 67,
    interventionRisk: 14,
    healthyCashStreak: 0,

    staffAdmin: 442,
    staffHospital: 390,
    staffHcd: 30,
    staffTemp: 78,
    unionMood: 76,
    urbanMaintBudget: 490,
    ruralMaintBudget: 320,
    hospitalSuppliesBudget: 360,

    fiscalRegime: 'acuerdo',
    steelworksInjunctionMonths: 0,
    rateCommerce: 1.0,
    rateTsu: 1.0,
    rateRuralRoad: 1.0,
    rateTruckWeight: 1.0,

    climatePhase: 'el_nino',
    climatePhaseMonthsLeft: 7,
    paranaLevel: 3.1,
    riverAlert: 'normal',
    isRaining: false,
    islandSmokeLevel: 0,

    strategyPhase: 1,
    rkSpectrum: 0,
    rkCommitmentStreak: 0,
    aiEngIndex: 1.0,
    pbrAnnual: 14500,
    firmPowerMW: 180,
    variableRenewableMW: 4,
    storageCapacityMWh: 0,
    computeCapacityMW: 0,
    ring500HeadroomMW: 120,
    marginalMWhPrice: 55,
    energyCrowdingOutPct: 0,
    riverCoolingBudgetMW: 420,
    watershedStressIndex: 18,
    corporateCaptureRisk: 10,
    democraticLegitimacy: 76,
    sovereignFund: 0,
    policyStance: 'equilibrio',
    waterService: {
      waterSupplyCapacityM3Day: 14000,
      wastewaterTreatmentPct: 62,
      reclaimedWaterM3Day: 0,
      coospralNetworkStressPct: 24,
      coolingReliefMW: 0,
    },
    talentAudit: {
      eestTalentIndex: 32,
      humanSkillCoveragePct: 72,
      auditorCertLevel: 0,
      reprogrammedLegacyCount: 0,
    },
    geoparkThermal: {
      geoparkVisitorIndex: 18,
      barrancaConservationPct: 74,
      thermalEffluentDeltaC: 0,
      campingHermanasBufferOk: true,
      lasHermanasCarryingCapPct: 32,
      paInfractionCount: 0,
    },
    modularAttachments: [],
    dobleLlaveActive: false,
    thermalClosed: false,
    victoryArchetype: null,
    collapseReason: null,

    logisticsEfficiencyFactor: 1.0,
    logisticsDeliveriesTotal: 0,

    tiles,
    localities,
    neighbors: createInitialNeighbors(),
    synergies: createInitialSynergies(),
    hcdBlocks: createInitialHcdBlocks(),
    ordinances: createInitialOrdinances(),
    agents: createInitialAgents(),
    objectives: [
      {
        id: 'obj_caja_sana',
        title: '1. Caja Sana',
        description: '6 meses seguidos con deuda 0 M CR, riesgo <= 20% y balance positivo.',
        reward: 250,
        completed: false,
        progressText: '0/6 meses',
      },
      {
        id: 'obj_escudo_nino',
        title: '2. Escudo Hídrico COOSPRAL / Paraná',
        description:
          'Activar MC.1-COO, sancionar Plan Hídrico o completar Defensas Costeras + Corrales.',
        reward: 220,
        completed: false,
        progressText: 'Obras clave: 0/2, Plan Hídrico o MC.1-COO',
      },
      {
        id: 'obj_reconversion',
        title: '3. Red Modular SimCity 5',
        description: 'Activar 4 Módulos Acoplables (P1-P7/COOSPRAL) o 3 Sinergias Base.',
        reward: 350,
        completed: false,
        progressText: '0/4 Módulos SimCity 5 · 0/3 Sinergias',
      },
      {
        id: 'obj_integracion',
        title: '4. Soberanía EEST y Doble Llave',
        description:
          'Alcanzar Talento EEST >= 55 y Doble Llave (M4.3-E3 + M5.3-PAL), o Satisf. >= 78% + Vial >= 75% + 2 obras.',
        reward: 300,
        completed: false,
        progressText: 'EEST 32/55 · Doble Llave Pend. · Satisf. 74%',
      },
    ],
    pendingExpediente: null,
    postponedExpediente: false,
    usedExpedienteIds: [],
    logs: [
      {
        id: 1,
        monthLabel: 'Ene 2026',
        text: 'Modo Estrategia 2040 iniciado en Ramallo. 11 anclas con slots SimCity 5 (incl. COOSPRAL) listas.',
        tone: 'info',
      },
    ],
    nextLogId: 2,
    totalBuiltCount: 0,
    completedWorksCount: 0,
    rezoningsApprovedCount: 0,
    lastConsensusMonth: -3,
    budget: {
      steelworksIncome: 0,
      portIncome: 0,
      meatIncome: 0,
      woodIncome: 0,
      parkCoopIncome: 0,
      synergiesIncome: 0,
      modularIncome: 0,
      sovereignFundInflow: 0,
      commerceIncome: 0,
      tsuIncome: 0,
      ruralRoadIncome: 0,
      truckWeightIncome: 0,
      coparticipationIncome: 0,
      builtBuildingsIncome: 0,
      totalIncome: 0,
      payrollExpense: 0,
      urbanMaintExpense: 0,
      ruralMaintExpense: 0,
      hospitalExpense: 0,
      builtMaintExpense: 0,
      localWorksMaintExpense: 0,
      debtInterestExpense: 0,
      totalExpense: 0,
      netBalance: 0,
      steelworksSharePct: 0,
    },
    lastTreasuryDelta: 0,
    lastMonthSettledNonce: 0,
    treasuryHistory: [
      {
        monthLabel: 'Ene 2026',
        treasury: getConfig('startingTreasury'),
        debt: 0,
        delta: 0,
        income: 0,
        expense: 0,
      },
    ],
  };

  const synced = recomputeStrategyMetrics(initial);
  synced.budget = computeMonthlyBudget(synced);
  synced.treasuryHistory[0].income = synced.budget.totalIncome;
  synced.treasuryHistory[0].expense = synced.budget.totalExpense;
  return synced;
}

/** Returns all active unregularized COUT exception tiles for direct camera jumping. */
export function getActiveCoutExceptionTiles(tiles: TileData[]): TileData[] {
  const list: TileData[] = [];
  for (const t of tiles) {
    if (t.building?.coutException) list.push(t);
  }
  return list;
}

/** Counts all active unregularized COUT exception buildings across Ramallo. */
export function countActiveCoutExceptions(tiles: TileData[]): number {
  return getActiveCoutExceptionTiles(tiles).length;
}

/** Computes a live human-readable breakdown of every factor driving monthly Intervention Risk. */
export function computeRiskFactors(
  state: RamalloSimState,
  assistOn = false,
): {factors: RiskFactor[]; projectedMonthlyDelta: number} {
  const factors: RiskFactor[] = [];

  if (state.treasury + state.budget.netBalance < 0) {
    factors.push({
      id: 'rf_deficit',
      label: 'Déficit mensual proyectado (caja negativa)',
      deltaPerMonth: assistOn ? 4 : 7,
      tone: 'danger',
    });
  }
  if (state.floatingDebt > 500) {
    factors.push({
      id: 'rf_debt',
      label: `Deuda flotante alta (${state.floatingDebt} M CR)`,
      deltaPerMonth: assistOn ? 2 : 4,
      tone: 'danger',
    });
  } else if (state.floatingDebt > 0 && state.treasury > 250) {
    factors.push({
      id: 'rf_amort',
      label: 'Amortización automática de deuda flotante',
      deltaPerMonth: -2,
      tone: 'good',
    });
  }

  const exCount = countActiveCoutExceptions(state.tiles);
  if (exCount > 0) {
    factors.push({
      id: 'rf_cout',
      label: `${exCount} excepción(es) COUT sin regularizar`,
      deltaPerMonth: Math.min(8, exCount * 2),
      tone: 'danger',
    });
  }

  const planHidrico = Boolean(
    state.ordinances.find((o) => o.id === 'ord_plan_hidrico')?.approved,
  );
  const defensasDone = Boolean(
    state.localities
      .find((l) => l.id === 'ramallo')
      ?.works.find((w) => w.id === 'w_defensas_costeras')?.completed,
  );
  const corralesDone = Boolean(
    state.localities
      .find((l) => l.id === 'perez_millan')
      ?.works.find((w) => w.id === 'w_corrales_emergencia')?.completed,
  );

  if (state.riverAlert === 'evacuacion') {
    const mitigated =
      (defensasDone ? 0.45 : 0) +
      (corralesDone ? 0.35 : 0) +
      (planHidrico ? 0.35 : 0);
    const severity = Math.max(0.2, 1 - mitigated);
    factors.push({
      id: 'rf_evac',
      label: `Crecida en Evacuación (${state.paranaLevel.toFixed(1)} m)`,
      deltaPerMonth: Math.round(5 * severity),
      tone: 'danger',
    });
  } else if (state.riverAlert === 'alerta' && !defensasDone && !planHidrico) {
    factors.push({
      id: 'rf_alerta',
      label: `Paraná en Alerta sin defensas (${state.paranaLevel.toFixed(1)} m)`,
      deltaPerMonth: 1,
      tone: 'warn',
    });
  } else if (state.riverAlert === 'bajante' && state.islandSmokeLevel > 0.45) {
    factors.push({
      id: 'rf_humo',
      label: 'Bajante y humo denso de islas',
      deltaPerMonth: 1,
      tone: 'warn',
    });
  }

  if (state.unionMood < 35) {
    factors.push({
      id: 'rf_union',
      label: `Conflicto gremial municipal (ánimo ${state.unionMood}%)`,
      deltaPerMonth: 4,
      tone: 'danger',
    });
  }
  if (state.staffHospital < 325 || state.staffAdmin < 375) {
    factors.push({
      id: 'rf_staff',
      label: 'Recorte crítico de planta (Hospital/Admin.)',
      deltaPerMonth: 2,
      tone: 'warn',
    });
  }

  if (state.satisfaction < 45) {
    factors.push({
      id: 'rf_sat',
      label: `Satisfacción crítica (${Math.round(state.satisfaction)}%)`,
      deltaPerMonth: assistOn ? 3 : 5,
      tone: 'danger',
    });
  } else if (state.satisfaction < 56) {
    factors.push({
      id: 'rf_sat_low',
      label: `Satisfacción baja (${Math.round(state.satisfaction)}%)`,
      deltaPerMonth: assistOn ? 1 : 2,
      tone: 'warn',
    });
  }

  if (state.ruralRoadAvg < 52) {
    factors.push({
      id: 'rf_road',
      label: `Red vial rural deteriorada (${Math.round(state.ruralRoadAvg)}%)`,
      deltaPerMonth: 2,
      tone: 'warn',
    });
  }

  const rawSum = factors.reduce((s, f) => s + f.deltaPerMonth, 0);
  if (
    rawSum <= 0 &&
    exCount === 0 &&
    state.healthyCashStreak >= 4 &&
    state.satisfaction >= 78 &&
    state.ruralRoadAvg >= 72 &&
    state.floatingDebt === 0 &&
    state.budget.netBalance > 0
  ) {
    factors.push({
      id: 'rf_streak',
      label: 'Gestión ordenada (racha sana y 0 excepciones COUT)',
      deltaPerMonth: -1,
      tone: 'good',
    });
  }

  const projectedMonthlyDelta = factors.reduce(
    (s, f) => s + f.deltaPerMonth,
    0,
  );
  return {factors, projectedMonthlyDelta};
}

/** Evaluates whether a buildable structure can be placed on tile (gx, gz), checking COUT compliance, exceptions, NCA rules & bonuses. */
export function evaluatePlacement(
  state: RamalloSimState,
  gx: number,
  gz: number,
  tool: ToolId,
): {
  valid: boolean;
  compliance: CoutCompliance;
  reason?: string;
  cost: number;
  bonusPct: number;
  bonusText?: string;
  isBridge?: boolean;
  satPenalty?: number;
  riskPenalty?: number;
  blockPenalties?: Record<string, number>;
  agentPenalties?: Record<string, number>;
} {
  const tile = getTile(state.tiles, gx, gz);
  if (!tile) {
    return {
      valid: false,
      compliance: 'invalido',
      reason: 'Fuera del mapa',
      cost: 0,
      bonusPct: 0,
    };
  }

  if (tool === 'inspect') {
    return {valid: true, compliance: 'conforme', cost: 0, bonusPct: 0};
  }

  if (tool === 'demolish') {
    if (tile.landmark || tile.synergyId) {
      return {
        valid: false,
        compliance: 'invalido',
        reason: 'Edificio histórico o planta de sinergia protegida',
        cost: 0,
        bonusPct: 0,
      };
    }
    if (tile.trunkRoad !== 'none' || tile.trunkRail !== 'none') {
      return {
        valid: false,
        compliance: 'invalido',
        reason: 'Corredor troncal protegido',
        cost: 0,
        bonusPct: 0,
      };
    }
    if (!tile.building) {
      return {
        valid: false,
        compliance: 'invalido',
        reason: 'Sin obra demolible',
        cost: 0,
        bonusPct: 0,
      };
    }
    const def = getBuildToolDef(tile.building.kind);
    return {
      valid: true,
      compliance: 'conforme',
      cost: -Math.round(def.cost * 0.3),
      bonusPct: 0,
      bonusText: `Reembolso +${Math.round(def.cost * 0.3)} M CR`,
    };
  }

  const def = getBuildToolDef(tool);
  let cost = def.cost;
  const hasEscoria = Boolean(
    state.synergies.find((s) => s.id === 'syn_escoria')?.unlocked,
  );
  if (tool === 'road' && hasEscoria) {
    cost = Math.round(cost * 0.75);
  }

  if (tile.terrain === 'outside' || tile.terrain === 'island') {
    return {
      valid: false,
      compliance: 'invalido',
      reason: 'Fuera de jurisdicción del Partido de Ramallo',
      cost,
      bonusPct: 0,
    };
  }
  if (tile.landmark || tile.building || tile.synergyId) {
    return {
      valid: false,
      compliance: 'invalido',
      reason: 'Parcela ocupada',
      cost,
      bonusPct: 0,
    };
  }
  if (tile.trunkRoad !== 'none' || tile.trunkRail !== 'none') {
    return {
      valid: false,
      compliance: 'invalido',
      reason: 'Corredor troncal existente',
      cost,
      bonusPct: 0,
    };
  }
  // Reserve completed and planned Local Work tiles (w.gx, w.gz) to prevent 3D overlap
  for (const loc of state.localities) {
    for (const w of loc.works) {
      if (w.gx === gx && w.gz === gz) {
        return {
          valid: false,
          compliance: 'invalido',
          reason: w.completed
            ? `Obra pública inaugurada: ${w.name}`
            : `Parcela reservada para obra local: ${w.name}`,
          cost,
          bonusPct: 0,
        };
      }
    }
  }

  // Prevent 3D overlap on the scaled grid (168x168): buildings span ~2x2 tiles
  const isFlatCorridor = tool === 'road' || tool === 'rail_spur';
  if (!isFlatCorridor && GRID_SCALE > 1) {
    const clearRadius = GRID_SCALE - 1;
    for (let dz = -clearRadius; dz <= clearRadius; dz++) {
      for (let dx = -clearRadius; dx <= clearRadius; dx++) {
        if (dx === 0 && dz === 0) continue;
        const n = getTile(state.tiles, gx + dx, gz + dz);
        if (!n) continue;
        if (n.landmark || n.synergyId) {
          return {
            valid: false,
            compliance: 'invalido',
            reason: 'Demasiado cerca de edificio histórico o sinergia',
            cost,
            bonusPct: 0,
          };
        }
        if (
          n.building &&
          n.building.kind !== 'road' &&
          n.building.kind !== 'rail_spur'
        ) {
          return {
            valid: false,
            compliance: 'invalido',
            reason: 'Espacio insuficiente: se superpone con otra obra',
            cost,
            bonusPct: 0,
          };
        }
        if (n.trunkRoad !== 'none' || n.trunkRail !== 'none') {
          return {
            valid: false,
            compliance: 'invalido',
            reason: 'Demasiado cerca de corredor troncal o vía',
            cost,
            bonusPct: 0,
          };
        }
      }
    }
    for (const loc of state.localities) {
      for (const w of loc.works) {
        if (
          Math.abs(w.gx - gx) <= clearRadius &&
          Math.abs(w.gz - gz) <= clearRadius
        ) {
          return {
            valid: false,
            compliance: 'invalido',
            reason: w.completed
              ? `Demasiado cerca de obra pública: ${w.name}`
              : `Demasiado cerca de parcela reservada: ${w.name}`,
            cost,
            bonusPct: 0,
          };
        }
      }
    }
  }

  // Gather neighbors in Euclidean radius 2 (Cortina Forestal / housing checks) and radius 3.5 (industrial hubs)
  const neighbors2: TileData[] = [];
  const neighbors3: TileData[] = [];
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx === 0 && dz === 0) continue;
      const n = getTile(state.tiles, gx + dx, gz + dz);
      if (!n) continue;
      const dist = Math.hypot(dx, dz);
      if (dist <= 2.3) neighbors2.push(n);
      if (dist <= 3.5) neighbors3.push(n);
    }
  }

  // Physical terrain hard constraints
  let isBridge = false;
  if (tool === 'river_dock') {
    const adjacentParana = neighbors2.some((n) => n.terrain === 'parana');
    if (
      !adjacentParana ||
      (tile.terrain !== 'beach' && tile.terrain !== 'barranca')
    ) {
      return {
        valid: false,
        compliance: 'invalido',
        reason: 'Solo se construye en costa lindera al Río Paraná',
        cost,
        bonusPct: 0,
      };
    }
  } else if (tool === 'road') {
    if (tile.terrain === 'parana') {
      return {
        valid: false,
        compliance: 'invalido',
        reason: 'No cruza el Río Paraná',
        cost,
        bonusPct: 0,
      };
    }
    if (tile.terrain === 'arroyo') {
      isBridge = true;
      cost = cost * 2;
    }
  } else {
    if (
      tile.terrain === 'parana' ||
      tile.terrain === 'arroyo' ||
      tile.terrain === 'beach'
    ) {
      return {
        valid: false,
        compliance: 'invalido',
        reason: 'Terreno hídrico no edificable',
        cost,
        bonusPct: 0,
      };
    }
  }

  // COUT Zone Compliance evaluation (conforme vs. excepción fuera de norma — allowed with strong consequences!)
  const zone = tile.coutZone;
  let compliance: CoutCompliance = 'conforme';

  if (zone && !def.allowedCoutZones.includes(zone)) {
    compliance = 'excepcion';
  }

  if (state.treasury < cost) {
    return {
      valid: false,
      compliance: 'invalido',
      reason: `Fondos insuficientes (requiere ${cost} M CR)`,
      cost,
      bonusPct: 0,
    };
  }

  // Adjacency bonuses, NCA environmental rules & exact COUT exception consequences
  let bonusPct = 0;
  const notes: string[] = [];
  let satPenalty = 0;
  let riskPenalty = 0;
  const blockPenalties: Record<string, number> = {};
  const agentPenalties: Record<string, number> = {};

  const addBlockPen = (id: string, delta: number) => {
    blockPenalties[id] = (blockPenalties[id] ?? 0) + delta;
  };
  const addAgentPen = (id: string, delta: number) => {
    agentPenalties[id] = (agentPenalties[id] ?? 0) + delta;
  };

  if (compliance === 'excepcion' && zone) {
    const resguardoApproved = Boolean(
      state.ordinances.find((o) => o.id === 'ord_resguardo_rural')?.approved,
    );

    if (tool === 'residential') {
      if (zone === 'R') {
        const mult = resguardoApproved ? 0.5 : 1;
        const rRisk = Math.round(5 * mult);
        const rVec = -Math.round(4 * mult);
        const rProd = -Math.round(6 * mult);
        riskPenalty += rRisk;
        addBlockPen('vecinal', rVec);
        addAgentPen('productores', rProd);
        notes.push(
          `Excepción Rural (Ord. 5133/15): +${rRisk}% riesgo, ${rVec} Vecinalismo, ${rProd} Productores, ${
            resguardoApproved ? '-0,75%' : '-1,5%'
          } Red Vial`,
        );
      } else if (zone === 'IE' || zone === 'ZP') {
        riskPenalty += 7;
        satPenalty -= 5;
        notes.push(`Excepción en ${zone}: +7% riesgo, -5 satisf.`);
      } else if (zone === 'PA') {
        riskPenalty += 12;
        satPenalty -= 6;
        addBlockPen('laboral', -10);
        notes.push('Excepción en PA: +12% riesgo, -6 satisf., -10 Laboral/Amb.');
      }
    } else if (tool === 'ind_cat1') {
      if (zone === 'R') {
        riskPenalty += 4;
        notes.push('Excepción Cat. 1 en R: +4% riesgo');
      } else if (zone === 'PA') {
        riskPenalty += 8;
        notes.push('Excepción Cat. 1 en PA: +8% riesgo');
      }
    } else if (tool === 'ind_cat2') {
      if (zone === 'U') {
        riskPenalty += 6;
        satPenalty -= 4;
        notes.push('Excepción Cat. 2 en U: +6% riesgo, -4 satisf.');
      } else if (zone === 'R') {
        riskPenalty += 6;
        addBlockPen('vecinal', -5);
        addAgentPen('productores', -5);
        notes.push('Excepción Cat. 2 en R: +6% riesgo, -5 Vecinalismo, -5 Productores');
      } else if (zone === 'PA') {
        riskPenalty += 12;
        addBlockPen('laboral', -10);
        addAgentPen('ambiental', -10);
        notes.push('Excepción Cat. 2 en PA: +12% riesgo, -10 Laboral/Amb., -10 Ambiental');
      }
    } else if (tool === 'ind_cat3') {
      if (zone === 'C') {
        riskPenalty += 10;
        notes.push('Excepción Cat. 3 en C: +10% riesgo');
      } else if (zone === 'R') {
        riskPenalty += 11;
        addBlockPen('vecinal', -8);
        addAgentPen('productores', -8);
        notes.push('Excepción Cat. 3 en R: +11% riesgo, -8 Vecinalismo, -8 Productores');
      } else if (zone === 'U') {
        riskPenalty += 16;
        satPenalty -= 10;
        addBlockPen('laboral', -14);
        notes.push('Excepción Cat. 3 en U: +16% riesgo, -10 satisf., -14 Laboral/Amb.');
      } else if (zone === 'PA') {
        riskPenalty += 18;
        satPenalty -= 10;
        addBlockPen('laboral', -16);
        addAgentPen('ambiental', -15);
        notes.push(
          'Excepción Cat. 3 en PA: +18% riesgo, -10 satisf., -16 Laboral/Amb., -15 Ambiental',
        );
      }
    } else if (tool === 'river_dock') {
      if (zone === 'PA') {
        riskPenalty += 12;
        addBlockPen('laboral', -12);
        notes.push('Muelle en PA: +12% riesgo, -12 Laboral/Amb.');
      } else {
        riskPenalty += 6;
        addAgentPen('turismo', -6);
        notes.push(`Muelle fuera de ZP/IE (${zone}): +6% riesgo, -6 Turismo Costero`);
      }
    } else if (zone === 'PA') {
      riskPenalty += 8;
      satPenalty -= 3;
      addBlockPen('laboral', -6);
      notes.push(`Excepción en PA: +8% riesgo, -6 Laboral/Amb.`);
    } else {
      riskPenalty += 4;
      satPenalty -= 2;
      notes.push(`Excepción COUT en zona ${zone}: +4% riesgo, -2 satisf.`);
    }
  }

  const nearRoad = neighbors2.some(
    (n) => n.trunkRoad !== 'none' || n.building?.kind === 'road',
  );
  const nearRail = neighbors2.some(
    (n) => n.trunkRail !== 'none' || n.building?.kind === 'rail_spur',
  );
  const nearForestBuffer = neighbors2.some(
    (n) => n.building?.kind === 'park_forest' || n.terrain === 'wetland',
  );
  const nearHeavyInd = neighbors3.some(
    (n) =>
      n.landmark?.kind === 'steelworks' ||
      n.landmark?.kind === 'industrial_park' ||
      n.landmark?.kind === 'grain_port' ||
      n.landmark?.kind === 'meat_biogas' ||
      n.landmark?.kind === 'wood_plant' ||
      n.building?.kind === 'ind_cat2' ||
      n.building?.kind === 'ind_cat3',
  );
  const nearIndustrialHub = neighbors3.some(
    (n) =>
      n.landmark?.kind === 'steelworks' ||
      n.landmark?.kind === 'industrial_park' ||
      n.landmark?.kind === 'grain_port' ||
      n.landmark?.kind === 'meat_biogas' ||
      n.landmark?.kind === 'wood_plant' ||
      n.landmark?.kind === 'coop_silos' ||
      n.building?.kind === 'ind_cat1' ||
      n.building?.kind === 'ind_cat2' ||
      n.building?.kind === 'ind_cat3',
  );
  const nearResidential = neighbors2.some(
    (n) => n.building?.kind === 'residential',
  );

  if (tool === 'residential') {
    if (nearRoad) {
      bonusPct += 25;
      notes.push('+25% TSU junto a camino');
    }
    if (nearHeavyInd && !nearForestBuffer) {
      satPenalty -= 3;
      notes.push('-3 satisf. (linda con industria pesada)');
    }
  } else if (tool === 'commercial') {
    const nearUrban =
      tile.localityId === 'ramallo' || tile.localityId === 'villa_ramallo';
    if (nearRoad || nearRail || nearUrban) {
      bonusPct += 35;
      notes.push('+35% SIATSEH por corredor/centro urbano');
    }
  } else if (tool === 'ind_cat1') {
    if (nearIndustrialHub || nearRoad) {
      bonusPct += 25;
      notes.push('+25% logística liviana (sin fricción con viviendas)');
    }
  } else if (tool === 'ind_cat2') {
    if (nearIndustrialHub) {
      bonusPct += 30;
      notes.push('+30% sinergia industrial');
    }
    if (nearResidential && !nearForestBuffer) {
      satPenalty -= 3;
      notes.push('-3 satisf. (cerca de viviendas sin Cortina Forestal)');
    } else if (nearResidential && nearForestBuffer) {
      notes.push('Mitigada por Cortina Forestal');
    }
  } else if (tool === 'ind_cat3') {
    if (nearIndustrialHub) {
      bonusPct += 30;
      notes.push('+30% encadenamiento pesado');
    }
    if (!nearForestBuffer) {
      satPenalty -= 2;
      notes.push('-2 satisf. (falta Cortina Forestal radio 2)');
      if (nearResidential) {
        satPenalty -= 4;
        riskPenalty += 4;
        notes.push('-4 satisf. y +4% riesgo (linda con viviendas)');
      }
    } else {
      notes.push('Cortina Forestal verificada');
    }
  } else if (tool === 'road' && isBridge) {
    notes.push('Puente automático sobre arroyo (2x costo)');
  } else if (tool === 'park_forest') {
    if (nearHeavyInd || tile.terrain === 'wetland' || tile.terrain === 'barranca') {
      notes.push('Cortina Forestal: mitiga Cat. 2/3 y protege barrancas');
    }
  }

  return {
    valid: true,
    compliance,
    cost,
    bonusPct,
    bonusText: notes.length > 0 ? notes.join(' · ') : undefined,
    isBridge,
    satPenalty,
    riskPenalty,
    blockPenalties,
    agentPenalties,
  };
}

/** Builds or demolishes on a grid tile and returns the updated state (never mutates tile.coutZone). */
export function applyTileAction(
  state: RamalloSimState,
  gx: number,
  gz: number,
  tool: ToolId,
): {state: RamalloSimState; ok: boolean; message: string} {
  if (tool === 'inspect') {
    return {state, ok: true, message: ''};
  }

  const check = evaluatePlacement(state, gx, gz, tool);
  if (!check.valid) {
    return {state, ok: false, message: check.reason ?? 'Acción inválida'};
  }

  const tiles = [...state.tiles];
  const idx = tileIndex(gx, gz);
  const tile = {...tiles[idx]};
  const monthLabel = formatMonthLabel(state.month, state.year);

  if (tool === 'demolish' && tile.building) {
    const def = getBuildToolDef(tile.building.kind);
    const refund = Math.round(def.cost * 0.3);
    const wasPlayerBuilt = tile.building.builtMonth > 0;
    tile.building = undefined;
    tiles[idx] = tile;

    // Reverse satisfaction & risk-reduction benefits on demolish so parks/CAPS cannot be spammed
    const riskReversal = def.riskDelta < 0 ? -def.riskDelta : 0;
    const satReversal = def.satisfactionDelta > 0 ? def.satisfactionDelta : 0;

    const localities = state.localities.map((loc) => {
      if (loc.id !== tile.localityId) return loc;
      return {
        ...loc,
        population: Math.max(50, loc.population - def.populationDelta),
        employment: Math.max(10, loc.employment - def.jobsDelta),
        satisfaction: clamp(loc.satisfaction - satReversal, 15, 100),
      };
    });

    let next: RamalloSimState = {
      ...state,
      tiles,
      localities,
      treasury: state.treasury + refund,
      population: Math.max(1000, state.population - def.populationDelta),
      employment: Math.max(1000, state.employment - def.jobsDelta),
      satisfaction: clamp(state.satisfaction - satReversal * 0.65, 10, 100),
      interventionRisk: clamp(state.interventionRisk + riskReversal, 0, 100),
      totalBuiltCount: wasPlayerBuilt
        ? Math.max(0, state.totalBuiltCount - 1)
        : state.totalBuiltCount,
      logs: [
        {
          id: state.nextLogId,
          monthLabel,
          text: `Demolido ${def.name} (+${refund} M CR reembolso${riskReversal > 0 ? `, +${riskReversal}% riesgo` : ''}).`,
          tone: 'info' as const,
        },
        ...state.logs,
      ].slice(0, 40),
      nextLogId: state.nextLogId + 1,
    };
    next = recomputeStrategyMetrics(next);
    next.budget = computeMonthlyBudget(next);
    return {state: next, ok: true, message: `+${refund} M CR`};
  }

  const buildKind = tool as BuildableKind;
  const def = getBuildToolDef(buildKind);
  const isCoutException = check.compliance === 'excepcion';
  // Building NEVER alters tile.coutZone
  tile.building = {
    kind: buildKind,
    builtMonth: state.month + (state.year - 2026) * 12,
    isBridge: check.isBridge,
    bonusPct: check.bonusPct,
    label: check.isBridge ? 'Puente Consolidado' : def.name,
    coutException: isCoutException,
  };
  tiles[idx] = tile;

  const satDelta = def.satisfactionDelta + (check.satPenalty ?? 0);
  const extraRisk = check.riskPenalty ?? 0;
  const roadBonus = buildKind === 'road' ? (check.isBridge ? 2.2 : 1.1) : 0;

  // Update matching locality stats
  const localities = state.localities.map((loc) => {
    if (loc.id !== tile.localityId) return loc;
    return {
      ...loc,
      population: loc.population + def.populationDelta,
      employment: loc.employment + def.jobsDelta,
      satisfaction: clamp(loc.satisfaction + satDelta, 15, 100),
      roadCondition: clamp(loc.roadCondition + roadBonus * 2, 20, 100),
    };
  });

  const hcdBlocks = state.hcdBlocks.map((b) => ({
    ...b,
    support: clamp(
      b.support + (check.blockPenalties?.[b.id] ?? 0),
      0,
      100,
    ),
  }));
  const agents = state.agents.map((a) => ({
    ...a,
    mood: clamp(a.mood + (check.agentPenalties?.[a.id] ?? 0), 0, 100),
  }));

  const next: RamalloSimState = {
    ...state,
    tiles,
    localities,
    hcdBlocks,
    agents,
    treasury: state.treasury - check.cost,
    population: state.population + def.populationDelta,
    employment: state.employment + def.jobsDelta,
    satisfaction: clamp(state.satisfaction + satDelta * 0.65, 10, 100),
    ruralRoadAvg: clamp(state.ruralRoadAvg + roadBonus, 15, 100),
    interventionRisk: clamp(
      state.interventionRisk + def.riskDelta + extraRisk,
      0,
      100,
    ),
    totalBuiltCount: state.totalBuiltCount + 1,
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `${isCoutException ? '⚠ Excepción COUT: ' : 'Construido '}${tile.building.label} en zona ${tile.coutZone ?? '—'} (-${check.cost} M CR)${check.bonusText ? ` · ${check.bonusText}` : ''}.`,
        tone: isCoutException || extraRisk > 0 ? ('warn' as const) : ('good' as const),
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };
  const syncedNext = recomputeStrategyMetrics(next);
  syncedNext.budget = computeMonthlyBudget(syncedNext);
  const {objectives, newlyCompleted} = evaluateObjectives(syncedNext);
  syncedNext.objectives = objectives;
  for (const obj of newlyCompleted) {
    syncedNext.treasury += obj.reward;
    syncedNext.logs = [
      {
        id: syncedNext.nextLogId++,
        monthLabel,
        text: `¡Objetivo cumplido: ${obj.title}! (+${obj.reward} M CR)`,
        tone: 'good' as const,
      },
      ...syncedNext.logs,
    ].slice(0, 40);
  }
  return {state: syncedNext, ok: true, message: `${tile.building.label} construido`};
}

/** Completes a local public work inside a locality/paraje. */
export function executeLocalWork(
  state: RamalloSimState,
  localityId: string,
  workId: string,
): {state: RamalloSimState; ok: boolean; message: string} {
  const loc = state.localities.find((l) => l.id === localityId);
  const work = loc?.works.find((w) => w.id === workId);
  if (!loc || !work) return {state, ok: false, message: 'Obra no encontrada'};
  if (work.completed) return {state, ok: false, message: 'Obra ya completada'};
  if (state.treasury < work.cost) {
    return {
      state,
      ok: false,
      message: `Fondos insuficientes (${work.cost} M CR)`,
    };
  }

  let satDelta = 4;
  let roadDelta = 0;
  let riskDelta = -2;
  let jobsDelta = 30;
  let unionDelta = 0;
  const agentDeltas: Record<string, number> = {};
  const blockDeltas: Record<string, number> = {};

  switch (work.id) {
    case 'w_hospital_guardia':
      satDelta = 6;
      riskDelta = -5;
      unionDelta = 8;
      blockDeltas.laboral = 10;
      break;
    case 'w_dragado_caleta':
      satDelta = 4;
      agentDeltas.turismo = 14;
      agentDeltas.ambiental = 14;
      break;
    case 'w_defensas_costeras':
      satDelta = 5;
      riskDelta = -4;
      agentDeltas.turismo = 10;
      break;
    case 'w_playa_camiones':
      satDelta = 4;
      roadDelta = 8;
      agentDeltas.productores = 10;
      break;
    case 'w_paseo_estacion':
      satDelta = 5;
      jobsDelta = 60;
      agentDeltas.turismo = 10;
      blockDeltas.comercial = 8;
      break;
    case 'w_acceso_sanchez':
      satDelta = 5;
      roadDelta = 10;
      agentDeltas.industria = 10;
      break;
    case 'w_servicios_parque':
      jobsDelta = 140;
      riskDelta = -2;
      agentDeltas.industria = 12;
      blockDeltas.comercial = 10;
      break;
    case 'w_cloacas_pm':
      satDelta = 7;
      blockDeltas.vecinal = 10;
      break;
    case 'w_corredor_rp51':
      roadDelta = 12;
      agentDeltas.productores = 10;
      agentDeltas.ganaderos = 8;
      break;
    case 'w_corrales_emergencia':
      riskDelta = -4;
      agentDeltas.ganaderos = 12;
      blockDeltas.vecinal = 8;
      break;
    case 'w_circuito_paraiso':
      satDelta = 6;
      jobsDelta = 35;
      agentDeltas.turismo = 12;
      break;
    case 'w_reserva_tonelero':
      satDelta = 5;
      riskDelta = -4;
      agentDeltas.ambiental = 16;
      blockDeltas.laboral = 12;
      break;
    case 'w_darsena_zino':
      roadDelta = 6;
      satDelta = 4;
      break;
    case 'w_base_vial':
      roadDelta = 8;
      riskDelta = -3;
      agentDeltas.productores = 8;
      break;
    case 'w_acceso_el_jupiter':
      roadDelta = 9;
      satDelta = 5;
      riskDelta = -3;
      break;
    case 'w_entoscado_mutti':
      roadDelta = 12;
      satDelta = 4;
      agentDeltas.productores = 10;
      break;
  }

  const localities = state.localities.map((l) => {
    if (l.id !== localityId) return l;
    return {
      ...l,
      satisfaction: clamp(l.satisfaction + satDelta + 2, 15, 100),
      services: clamp(l.services + 10, 20, 100),
      roadCondition: clamp(l.roadCondition + roadDelta + 4, 20, 100),
      employment: l.employment + jobsDelta,
      works: l.works.map((w) => (w.id === workId ? {...w, completed: true} : w)),
    };
  });

  const agents = state.agents.map((a) => ({
    ...a,
    mood: clamp(a.mood + (agentDeltas[a.id] ?? 0), 0, 100),
    activity: clamp(a.activity + (agentDeltas[a.id] ? 5 : 0), 0, 100),
  }));

  const hcdBlocks = state.hcdBlocks.map((b) => ({
    ...b,
    support: clamp(b.support + (blockDeltas[b.id] ?? 2), 0, 100),
  }));

  const monthLabel = formatMonthLabel(state.month, state.year);
  const next: RamalloSimState = {
    ...state,
    localities,
    agents,
    hcdBlocks,
    treasury: state.treasury - work.cost,
    employment: state.employment + jobsDelta,
    satisfaction: clamp(state.satisfaction + satDelta * 0.7, 10, 100),
    ruralRoadAvg: clamp(state.ruralRoadAvg + roadDelta * 0.7, 15, 100),
    interventionRisk: clamp(state.interventionRisk + riskDelta, 0, 100),
    unionMood: clamp(state.unionMood + unionDelta, 0, 100),
    completedWorksCount: state.completedWorksCount + 1,
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `Obra inaugurada en ${loc.name}: ${work.name} (-${work.cost} M CR).`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  next.budget = computeMonthlyBudget(next);
  const {objectives, newlyCompleted} = evaluateObjectives(next);
  next.objectives = objectives;
  for (const obj of newlyCompleted) {
    next.treasury += obj.reward;
    next.logs = [
      {
        id: next.nextLogId++,
        monthLabel,
        text: `¡Objetivo cumplido: ${obj.title}! (+${obj.reward} M CR)`,
        tone: 'good' as const,
      },
      ...next.logs,
    ].slice(0, 40);
  }
  return {state: next, ok: true, message: `${work.name} inaugurada`};
}

/** Finds the closest unoccupied, buildable tile matching the synergy's NCA COUT zones so synergy plants stay compliant and never overlap. */
function findNearestFreeSynergyTile(
  tiles: TileData[],
  originGx: number,
  originGz: number,
  allowedZones: CoutZone[],
  localities: LocalityState[] = [],
): [number, number] | null {
  const isReservedWorkTile = (gx: number, gz: number): boolean => {
    for (const loc of localities) {
      for (const w of loc.works) {
        if (w.gx === gx && w.gz === gz) return true;
      }
    }
    return false;
  };
  const isFreeForSynergy = (
    gx: number,
    gz: number,
    enforceCout: boolean,
  ): boolean => {
    const t = getTile(tiles, gx, gz);
    if (!t) return false;
    if (
      t.terrain === 'outside' ||
      t.terrain === 'parana' ||
      t.terrain === 'island' ||
      t.terrain === 'arroyo' ||
      t.terrain === 'beach' ||
      t.terrain === 'wetland'
    ) {
      return false;
    }
    if (t.landmark || t.building || t.synergyId) return false;
    if (t.trunkRoad !== 'none' || t.trunkRail !== 'none') return false;
    if (isReservedWorkTile(gx, gz)) return false;
    if (enforceCout && (!t.coutZone || !allowedZones.includes(t.coutZone))) {
      return false;
    }
    return true;
  };

  for (const enforceCout of [true, false]) {
    if (isFreeForSynergy(originGx, originGz, enforceCout)) {
      return [originGx, originGz];
    }

    let best: [number, number] | null = null;
    let bestDistSq = Infinity;
    const maxR = enforceCout ? 28 : 14;
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = originGx + dx;
          const nz = originGz + dz;
          if (!isFreeForSynergy(nx, nz, enforceCout)) continue;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = [nx, nz];
          }
        }
      }
      if (best) return best;
    }
  }
  return null;
}

/** Unlocks one of the 8 Productive/IT Synergies and places its 3D facility on a free COUT-compliant parcel. */
export function unlockSynergy(
  state: RamalloSimState,
  synergyId: string,
): {state: RamalloSimState; ok: boolean; message: string} {
  const syn = state.synergies.find((s) => s.id === synergyId);
  if (!syn) return {state, ok: false, message: 'Sinergia no encontrada'};
  if (syn.unlocked) return {state, ok: false, message: 'Ya activada'};
  if (state.treasury < syn.cost) {
    return {
      state,
      ok: false,
      message: `Fondos insuficientes (${syn.cost} M CR)`,
    };
  }

  const tiles = [...state.tiles];
  const freeSpot = findNearestFreeSynergyTile(
    tiles,
    syn.gx,
    syn.gz,
    syn.allowedCoutZones,
    state.localities,
  );
  let placedGx = syn.gx;
  let placedGz = syn.gz;
  let replacedRefund = 0;

  if (freeSpot) {
    placedGx = freeSpot[0];
    placedGz = freeSpot[1];
  } else {
    const origTile = tiles[tileIndex(syn.gx, syn.gz)];
    if (origTile?.building) {
      replacedRefund = getBuildToolDef(origTile.building.kind).cost;
    }
  }

  const idx = tileIndex(placedGx, placedGz);
  const t = {...tiles[idx]};
  if (!freeSpot && t.building) {
    t.building = undefined;
  }
  t.synergyId = syn.id;
  if (t.terrain === 'outside') t.terrain = 'urban_ground';
  tiles[idx] = t;

  // Stamp full GRID_SCALE × GRID_SCALE footprint so inspecting/clicking any cell selects the synergy
  for (let sy = 0; sy < GRID_SCALE; sy++) {
    for (let sx = 0; sx < GRID_SCALE; sx++) {
      if (sx === 0 && sy === 0) continue;
      const nx = placedGx + sx;
      const nz = placedGz + sy;
      if (!inBounds(nx, nz)) continue;
      const nIdx = tileIndex(nx, nz);
      const nt = tiles[nIdx];
      if (!nt || nt.landmark || nt.trunkRoad !== 'none' || nt.trunkRail !== 'none') {
        continue;
      }
      tiles[nIdx] = {
        ...nt,
        synergyId: syn.id,
        terrain: nt.terrain === 'outside' ? 'urban_ground' : nt.terrain,
      };
    }
  }

  const synergies = state.synergies.map((s) =>
    s.id === synergyId
      ? {...s, unlocked: true, gx: placedGx, gz: placedGz}
      : s,
  );
  const monthLabel = formatMonthLabel(state.month, state.year);
  const zoneCode = t.coutZone ?? '—';

  const next: RamalloSimState = {
    ...state,
    tiles,
    synergies,
    treasury: state.treasury - syn.cost + replacedRefund,
    employment: state.employment + syn.jobs,
    satisfaction: clamp(state.satisfaction + 3, 10, 100),
    interventionRisk: clamp(
      state.interventionRisk - (syn.id === 'syn_indtech' ? 3 : 1),
      0,
      100,
    ),
    agents: state.agents.map((a) => ({
      ...a,
      mood: clamp(a.mood + 4, 0, 100),
      activity: clamp(a.activity + 6, 0, 100),
    })),
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `¡Sinergia #${syn.number} activa (NCA Cat. ${syn.ncaCategory} · COUT ${zoneCode}): ${syn.name}! (+${syn.monthlyIncome} M CR/mes, +${syn.jobs} empleos).`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  next.budget = computeMonthlyBudget(next);
  const {objectives, newlyCompleted} = evaluateObjectives(next);
  next.objectives = objectives;
  for (const obj of newlyCompleted) {
    next.treasury += obj.reward;
    next.logs = [
      {
        id: next.nextLogId++,
        monthLabel,
        text: `¡Objetivo cumplido: ${obj.title}! (+${obj.reward} M CR)`,
        tone: 'good' as const,
      },
      ...next.logs,
    ].slice(0, 40);
  }
  return {state: next, ok: true, message: `${syn.shortName} activada`};
}

/** Projects HCD votes for an ordinance (simple majority = 9 of 16 seats). */
export function estimateOrdinanceVotes(
  blocks: HcdBlock[],
  ord: OrdinanceState,
): number {
  let votes = 0;
  for (const b of blocks) {
    const w = ord.weights[b.id] ?? 0.8;
    const effective = b.support * w;
    if (effective >= 52) {
      votes += b.seats;
    } else if (effective >= 38) {
      votes += Math.round(b.seats * 0.5);
    }
  }
  return votes;
}

/** Submits an ordinance to vote in the 16-seat HCD. */
export function voteOrdinance(
  state: RamalloSimState,
  ordId: string,
): {state: RamalloSimState; approved: boolean; votes: number; message: string} {
  const ord = state.ordinances.find((o) => o.id === ordId);
  if (!ord) {
    return {state, approved: false, votes: 0, message: 'Ordenanza no hallada'};
  }
  const absMonth = (state.year - 2026) * 12 + state.month;
  if (ord.approved && !ord.annual) {
    return {state, approved: false, votes: 0, message: 'Ya sancionada'};
  }
  if (ord.annual && absMonth - ord.lastApprovedMonth < 12) {
    return {
      state,
      approved: false,
      votes: 0,
      message: 'Ya avalada en el último año',
    };
  }
  if (state.treasury < ord.cost) {
    return {
      state,
      approved: false,
      votes: 0,
      message: `Requiere ${ord.cost} M CR`,
    };
  }

  const votes = estimateOrdinanceVotes(state.hcdBlocks, ord);
  const monthLabel = formatMonthLabel(state.month, state.year);

  if (votes < 9) {
    const failed: RamalloSimState = {
      ...state,
      interventionRisk: clamp(state.interventionRisk + 2, 0, 100),
      logs: [
        {
          id: state.nextLogId,
          monthLabel,
          text: `HCD rechazó "${ord.name}" (${votes}/16 votos, requiere 9).`,
          tone: 'warn' as const,
        },
        ...state.logs,
      ].slice(0, 40),
      nextLogId: state.nextLogId + 1,
    };
    return {
      state: failed,
      approved: false,
      votes,
      message: `Rechazada (${votes}/16 votos)`,
    };
  }

  let riskDelta = 0;
  let satDelta = 0;
  let roadDelta = 0;
  let jobsDelta = 0;
  const blockDeltas: Record<string, number> = {};
  const agentDeltas: Record<string, number> = {};
  let tiles = state.tiles;
  let localities = state.localities;
  let extraLogSuffix = '';

  if (ord.id === 'ord_rendicion') {
    riskDelta = -10;
    blockDeltas.gestion = 4;
  } else if (ord.id === 'ord_promocion_parque') {
    blockDeltas.comercial = 15;
    agentDeltas.industria = 6;
  } else if (ord.id === 'ord_consorcio_vial') {
    roadDelta = 10;
    blockDeltas.vecinal = 14;
    agentDeltas.productores = 12;
  } else if (ord.id === 'ord_proteccion_tonelero') {
    riskDelta = -5;
    satDelta = 4;
    blockDeltas.laboral = 18;
    agentDeltas.ambiental = 16;
  } else if (ord.id === 'ord_plan_hidrico') {
    riskDelta = -6;
    satDelta = 3;
    agentDeltas.ganaderos = 8;
    agentDeltas.turismo = 6;
  } else if (ord.id === 'ord_resguardo_rural') {
    riskDelta = -4;
    blockDeltas.laboral = 10;
    blockDeltas.vecinal = 8;
    agentDeltas.productores = 6;
    agentDeltas.ambiental = 8;
  } else if (ord.id === 'ord_ampliacion_parque') {
    riskDelta = -3;
    jobsDelta = 85;
    blockDeltas.comercial = 11;
    blockDeltas.gestion = 5;
    blockDeltas.laboral = -4;
    // Rezone an adjacent strip around Villa del Norte / Parque Industrial Ribereño to IE (84x84)
    tiles = state.tiles.map((t) => {
      const inExpansionStrip =
        t.coutZone !== null &&
        t.coutZone !== 'PA' &&
        t.coutZone !== 'IE' &&
        t.coutZone !== 'ZP' &&
        t.terrain !== 'arroyo' &&
        t.terrain !== 'parana' &&
        t.terrain !== 'beach' &&
        ((t.gx / GRID_SCALE >= 20 && t.gx / GRID_SCALE <= 24 && t.gz / GRID_SCALE >= 23 && t.gz / GRID_SCALE <= 26) ||
          (t.gx / GRID_SCALE >= 31 && t.gx / GRID_SCALE <= 35 && t.gz / GRID_SCALE >= 18 && t.gz / GRID_SCALE <= 21));
      if (!inExpansionStrip) return t;
      const updated: TileData = {...t, coutZone: 'IE'};
      if (updated.building?.coutException) {
        const bDef = getBuildToolDef(updated.building.kind);
        if (bDef.allowedCoutZones.includes('IE')) {
          updated.building = {...updated.building, coutException: false};
        }
      }
      return updated;
    });
    localities = state.localities.map((l) =>
      l.id === 'villa_norte' ? {...l, employment: l.employment + 85} : l,
    );
    extraLogSuffix = ' · Franja lindera a Savio convertida a Zona IE.';
  }

  const next: RamalloSimState = {
    ...state,
    tiles,
    localities,
    treasury: state.treasury - ord.cost,
    employment: state.employment + jobsDelta,
    interventionRisk: clamp(state.interventionRisk + riskDelta, 0, 100),
    satisfaction: clamp(state.satisfaction + satDelta, 10, 100),
    ruralRoadAvg: clamp(state.ruralRoadAvg + roadDelta, 15, 100),
    hcdBlocks: state.hcdBlocks.map((b) => ({
      ...b,
      support: clamp(b.support + (blockDeltas[b.id] ?? 0), 0, 100),
    })),
    agents: state.agents.map((a) => ({
      ...a,
      mood: clamp(a.mood + (agentDeltas[a.id] ?? 0), 0, 100),
    })),
    ordinances: state.ordinances.map((o) =>
      o.id === ordId
        ? {...o, approved: true, lastApprovedMonth: absMonth}
        : o,
    ),
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `HCD sancionó "${ord.name}" (${votes}/16 votos)${extraLogSuffix}`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  next.budget = computeMonthlyBudget(next);
  const {objectives, newlyCompleted} = evaluateObjectives(next);
  next.objectives = objectives;
  for (const obj of newlyCompleted) {
    next.treasury += obj.reward;
    next.logs = [
      {
        id: next.nextLogId++,
        monthLabel,
        text: `¡Objetivo cumplido: ${obj.title}! (+${obj.reward} M CR)`,
        tone: 'good' as const,
      },
      ...next.logs,
    ].slice(0, 40);
  }
  return {
    state: next,
    approved: true,
    votes,
    message: `Aprobada (${votes}/16 votos)`,
  };
}

export const REZONING_COST = 140;
export const CONSENSUS_COST = 120;
export const CONSENSUS_COOLDOWN_MONTHS = 3;

export interface ConsensusAgreementDef {
  blockId: 'comercial' | 'vecinal' | 'laboral';
  title: string;
  effectsText: string;
}

export const CONSENSUS_AGREEMENTS: readonly ConsensusAgreementDef[] = [
  {
    blockId: 'comercial',
    title: 'Compromiso de Simplificación Comercial',
    effectsText: '+14% Bloque Comercial, +4 Turismo/Comercio, -3% Laboral',
  },
  {
    blockId: 'vecinal',
    title: 'Fondo de Caminos y Parajes del Sur',
    effectsText: '+14% Vecinalismo, +3 Red Vial Rural, +5 Productores',
  },
  {
    blockId: 'laboral',
    title: 'Mesa Sanitaria y Monitoreo Ambiental',
    effectsText: '+14% Laboral y Ambiental, +5 Gremios, +5 Red Ambiental, -2% Comercial',
  },
];

/** Quarterly HCD political negotiation ("Mesa de Consenso") to unlock stalled 7-8 vote majorities. */
export function negotiateHcdConsensus(
  state: RamalloSimState,
  blockId: 'comercial' | 'vecinal' | 'laboral',
): {state: RamalloSimState; ok: boolean; message: string} {
  const absMonth = (state.year - 2026) * 12 + state.month;
  const remaining =
    CONSENSUS_COOLDOWN_MONTHS - (absMonth - state.lastConsensusMonth);
  if (remaining > 0) {
    return {
      state,
      ok: false,
      message: `Mesa disponible en ${remaining} mes(es)`,
    };
  }
  if (state.treasury < CONSENSUS_COST) {
    return {
      state,
      ok: false,
      message: `Fondos insuficientes (${CONSENSUS_COST} M CR)`,
    };
  }

  const blockDeltas: Record<string, number> = {};
  const agentDeltas: Record<string, number> = {};
  let roadDelta = 0;
  let unionDelta = 0;
  let agreementTitle = '';

  if (blockId === 'comercial') {
    blockDeltas.comercial = 14;
    blockDeltas.laboral = -3;
    agentDeltas.turismo = 4;
    agreementTitle = 'Compromiso de Simplificación Comercial';
  } else if (blockId === 'vecinal') {
    blockDeltas.vecinal = 14;
    roadDelta = 3;
    agentDeltas.productores = 5;
    agreementTitle = 'Fondo de Caminos y Parajes del Sur';
  } else {
    blockDeltas.laboral = 14;
    blockDeltas.comercial = -2;
    unionDelta = 5;
    agentDeltas.ambiental = 5;
    agreementTitle = 'Mesa Sanitaria y Monitoreo Ambiental';
  }

  const monthLabel = formatMonthLabel(state.month, state.year);
  const next: RamalloSimState = {
    ...state,
    treasury: state.treasury - CONSENSUS_COST,
    lastConsensusMonth: absMonth,
    ruralRoadAvg: clamp(state.ruralRoadAvg + roadDelta, 15, 100),
    unionMood: clamp(state.unionMood + unionDelta, 0, 100),
    hcdBlocks: state.hcdBlocks.map((b) => ({
      ...b,
      support: clamp(b.support + (blockDeltas[b.id] ?? 0), 0, 100),
    })),
    agents: state.agents.map((a) => ({
      ...a,
      mood: clamp(a.mood + (agentDeltas[a.id] ?? 0), 0, 100),
    })),
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `Mesa de Consenso HCD: ${agreementTitle} (-${CONSENSUS_COST} M CR).`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };
  next.budget = computeMonthlyBudget(next);
  return {state: next, ok: true, message: `Consenso sellado (+14% apoyo)`};
}

/** Projects HCD votes & block support shifts for a parcel COUT rezoning proposal. */
export function estimateRezoningVotes(
  blocks: HcdBlock[],
  fromZone: CoutZone,
  toZone: CoutZone,
): {votes: number; blockShifts: Record<string, number>} {
  const blockShifts: Record<string, number> = {
    gestion: 0,
    comercial: 0,
    vecinal: 0,
    laboral: 0,
  };

  if (toZone === 'IE' || toZone === 'ZP') {
    blockShifts.comercial += 12;
    blockShifts.laboral -= 8;
    if (fromZone === 'R') {
      blockShifts.vecinal -= 6;
    }
  }
  if (fromZone === 'PA' && toZone !== 'PA') {
    blockShifts.laboral -= 22;
  }
  if (toZone === 'PA' && fromZone !== 'PA') {
    blockShifts.laboral += 14;
    if (fromZone === 'IE' || fromZone === 'ZP') {
      blockShifts.comercial -= 6;
    }
  }
  if ((toZone === 'U' || toZone === 'C') && fromZone === 'R') {
    blockShifts.vecinal -= 4;
    blockShifts.comercial += 4;
  }
  if (toZone === 'R' && fromZone !== 'R') {
    blockShifts.vecinal += 6;
  }

  let votes = 0;
  for (const b of blocks) {
    const effective = b.support + (blockShifts[b.id] ?? 0);
    if (effective >= 52) {
      votes += b.seats;
    } else if (effective >= 38) {
      votes += Math.round(b.seats * 0.5);
    }
  }
  return {votes, blockShifts};
}

/** Submits a point-by-point parcel COUT rezoning proposal to the 16-seat HCD (140 M CR, 9/16 votes). */
export function proposeParcelRezoning(
  state: RamalloSimState,
  gx: number,
  gz: number,
  targetZone: CoutZone,
): {state: RamalloSimState; approved: boolean; votes: number; message: string} {
  const tile = getTile(state.tiles, gx, gz);
  if (!tile || !tile.coutZone) {
    return {
      state,
      approved: false,
      votes: 0,
      message: 'Parcela sin zonificación COUT editable',
    };
  }
  if (tile.coutZone === targetZone) {
    return {
      state,
      approved: false,
      votes: 0,
      message: 'La parcela ya pertenece a esa zona COUT',
    };
  }
  if (state.treasury < REZONING_COST) {
    return {
      state,
      approved: false,
      votes: 0,
      message: `Requiere ${REZONING_COST} M CR`,
    };
  }

  const fromZone = tile.coutZone;
  const {votes, blockShifts} = estimateRezoningVotes(
    state.hcdBlocks,
    fromZone,
    targetZone,
  );
  const monthLabel = formatMonthLabel(state.month, state.year);

  if (votes < 9) {
    const rejected: RamalloSimState = {
      ...state,
      interventionRisk: clamp(state.interventionRisk + 2, 0, 100),
      logs: [
        {
          id: state.nextLogId,
          monthLabel,
          text: `HCD rechazó rezonificación (${gx},${gz}) ${fromZone} -> ${targetZone} (${votes}/16 votos · +2% riesgo).`,
          tone: 'warn' as const,
        },
        ...state.logs,
      ].slice(0, 40),
      nextLogId: state.nextLogId + 1,
    };
    return {
      state: rejected,
      approved: false,
      votes,
      message: `Rechazada (${votes}/16 votos · +2% riesgo)`,
    };
  }

  const tiles = [...state.tiles];
  const idx = tileIndex(gx, gz);
  const updatedTile: TileData = {...tiles[idx], coutZone: targetZone};
  let regularized = false;
  if (updatedTile.building) {
    const bDef = getBuildToolDef(updatedTile.building.kind);
    const nowCompliant = bDef.allowedCoutZones.includes(targetZone);
    if (updatedTile.building.coutException && nowCompliant) {
      regularized = true;
    }
    updatedTile.building = {
      ...updatedTile.building,
      coutException: !nowCompliant,
    };
  }
  tiles[idx] = updatedTile;

  const riskDelta = regularized ? -4 : 0;
  const next: RamalloSimState = {
    ...state,
    tiles,
    treasury: state.treasury - REZONING_COST,
    interventionRisk: clamp(state.interventionRisk + riskDelta, 0, 100),
    rezoningsApprovedCount: state.rezoningsApprovedCount + 1,
    hcdBlocks: state.hcdBlocks.map((b) => ({
      ...b,
      support: clamp(
        b.support + Math.round((blockShifts[b.id] ?? 0) * 0.4),
        0,
        100,
      ),
    })),
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: `HCD aprobó rezonificación (${gx},${gz}): ${fromZone} -> ${targetZone} (${votes}/16 votos, -${REZONING_COST} M CR)${
          regularized ? ' · Obra regularizada (-4% riesgo)' : ''
        }.`,
        tone: 'good' as const,
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  next.budget = computeMonthlyBudget(next);
  return {
    state: next,
    approved: true,
    votes,
    message: regularized
      ? `Rezonificada ${fromZone} -> ${targetZone} · Regularizada (-4% riesgo)`
      : `Rezonificada ${fromZone} -> ${targetZone} (${votes}/16 votos)`,
  };
}

/** Resolves the active interactive Expediente modal option. */
export function resolveExpediente(
  state: RamalloSimState,
  option: ExpedienteOption,
): RamalloSimState {
  if (!state.pendingExpediente) return state;
  const exp = state.pendingExpediente;
  const monthLabel = formatMonthLabel(state.month, state.year);

  const localities = state.localities.map((loc) => {
    const jobD = option.localityJobsDelta?.[loc.id] ?? 0;
    const satD = option.localitySatisfactionDelta?.[loc.id] ?? 0;
    if (jobD === 0 && satD === 0) return loc;
    return {
      ...loc,
      employment: loc.employment + jobD,
      satisfaction: clamp(loc.satisfaction + satD, 15, 100),
    };
  });

  let riskExtra = option.riskDelta ?? 0;
  let watershedExtra = option.watershedStressDelta ?? 0;
  const blockExtra: Record<string, number> = {...(option.blockSupportDelta ?? {})};
  const agentExtra: Record<string, number> = {...(option.agentMoodDelta ?? {})};
  let thermalClosed = state.thermalClosed;
  let modularAttachments = state.modularAttachments;

  if (option.triggerThermalClosure) {
    riskExtra += 14;
    watershedExtra += 18;
    agentExtra.ambiental = (agentExtra.ambiental ?? 0) - 16;
    blockExtra.laboral = (blockExtra.laboral ?? 0) - 12;
    thermalClosed = true;
    modularAttachments = state.modularAttachments.map((a) =>
      a.moduleId === 'M7.2-TER'
        ? {
            ...a,
            status: 'suspended' as const,
            suspensionReason:
              'Clausura térmica cautelar en A° Las Hermanas / Camping Club Independiente',
          }
        : a,
    );
  }

  let next: RamalloSimState = {
    ...state,
    localities,
    modularAttachments,
    thermalClosed,
    treasury: state.treasury + (option.costDelta ?? 0),
    employment: state.employment + (option.jobsDelta ?? 0),
    lastTreasuryDelta: option.costDelta ?? 0,
    interventionRisk: clamp(state.interventionRisk + riskExtra, 0, 100),
    satisfaction: clamp(
      state.satisfaction + (option.satisfactionDelta ?? 0),
      10,
      100,
    ),
    ruralRoadAvg: clamp(
      state.ruralRoadAvg + (option.roadDelta ?? 0),
      15,
      100,
    ),
    unionMood: clamp(state.unionMood + (option.unionMoodDelta ?? 0), 0, 100),
    steelworksInjunctionMonths: option.steelworksInjunction
      ? Math.max(state.steelworksInjunctionMonths, 5)
      : state.steelworksInjunctionMonths,
    rkSpectrum: clamp(state.rkSpectrum + (option.rkShift ?? 0), -100, 100),
    corporateCaptureRisk: clamp(
      state.corporateCaptureRisk + (option.corporateCaptureDelta ?? 0),
      0,
      100,
    ),
    watershedStressIndex: clamp(
      state.watershedStressIndex + watershedExtra,
      0,
      100,
    ),
    energyCrowdingOutPct: clamp(
      state.energyCrowdingOutPct + (option.crowdingOutDelta ?? 0),
      0,
      100,
    ),
    sovereignFund: Math.max(
      0,
      state.sovereignFund + (option.sovereignFundDelta ?? 0),
    ),
    geoparkThermal: {
      ...state.geoparkThermal,
      thermalEffluentDeltaC:
        option.thermalDeltaC !== undefined
          ? option.thermalDeltaC
          : state.geoparkThermal.thermalEffluentDeltaC,
      campingHermanasBufferOk: option.triggerThermalClosure
        ? false
        : state.geoparkThermal.campingHermanasBufferOk,
    },
    hcdBlocks: state.hcdBlocks.map((b) => ({
      ...b,
      support: clamp(b.support + (blockExtra[b.id] ?? 0), 0, 100),
    })),
    agents: state.agents.map((a) => ({
      ...a,
      mood: clamp(a.mood + (agentExtra[a.id] ?? 0), 0, 100),
    })),
    pendingExpediente: null,
    postponedExpediente: false,
    usedExpedienteIds: [...state.usedExpedienteIds, exp.id],
    logs: [
      {
        id: state.nextLogId,
        monthLabel,
        text: option.triggerThermalClosure
          ? `¡CLAUSURA TÉRMICA (${exp.title})! +14% riesgo, +18 estrés cuenca, -16 Ambiental, -12 Laboral y canon suspendido.`
          : `Expediente resuelto (${exp.title}): ${option.label}.`,
        tone: (option.triggerThermalClosure
          ? 'danger'
          : riskExtra > 3
            ? 'warn'
            : 'info') as 'danger' | 'warn' | 'info',
      },
      ...state.logs,
    ].slice(0, 40),
    nextLogId: state.nextLogId + 1,
  };

  if (next.treasury < 0) {
    next.floatingDebt += Math.abs(next.treasury);
    next.treasury = 0;
  }
  next = recomputeStrategyMetrics(next);
  next.budget = computeMonthlyBudget(next);
  return next;
}

/** Evaluates the 3 Victory Archetypes (2040 or consolidated) and 4 Collapse States. */
export function evaluateVictoryAndCollapse(state: RamalloSimState): {
  victoryArchetype: VictoryArchetype | null;
  collapseReason: CollapseReason | null;
} {
  const absMonth = (state.year - 2026) * 12 + state.month;
  const activeModules = state.modularAttachments.filter(
    (a) => a.status === 'active',
  );
  const activeCount = activeModules.length;

  // 1. Check the 4 Collapse States first (hard failures)
  if (state.interventionRisk >= 100 || state.floatingDebt >= 4500) {
    return {victoryArchetype: null, collapseReason: 'intervencion_fiscal'};
  }
  if (state.corporateCaptureRisk >= 85) {
    return {victoryArchetype: null, collapseReason: 'captura_corporativa'};
  }
  if (
    state.watershedStressIndex >= 90 ||
    (state.geoparkThermal.paInfractionCount >= 3 &&
      state.geoparkThermal.barrancaConservationPct <= 35)
  ) {
    return {
      victoryArchetype: null,
      collapseReason: 'colapso_hidrico_ambiental',
    };
  }
  if (
    absMonth >= 85 &&
    ((state.talentAudit.eestTalentIndex < 40 &&
      activeCount < 3 &&
      state.energyCrowdingOutPct >= 35) ||
      state.democraticLegitimacy <= 15)
  ) {
    return {victoryArchetype: null, collapseReason: 'obsolescencia_2033'};
  }

  // 2. Check the 3 Victory Archetypes (achievable either at Month 180 or via Strategic Consolidation)
  const healthyBase =
    state.interventionRisk <= 38 &&
    state.corporateCaptureRisk < 60 &&
    state.watershedStressIndex <= 75 &&
    state.democraticLegitimacy >= 55 &&
    state.floatingDebt <= 500;

  if (healthyBase) {
    const consolidated = activeCount >= 8 && state.sovereignFund >= 350;
    const reached2040 = absMonth >= 180 && activeCount >= 4;

    if (consolidated || reached2040) {
      const hasKCore =
        isModuleActive(state, 'M1.1-PRK') &&
        isModuleActive(state, 'M2.1-ACE') &&
        isModuleActive(state, 'M2.3-PRT');
      const hasRCore =
        isModuleActive(state, 'M3.1-FRG') &&
        isModuleActive(state, 'M3.3-COP') &&
        isModuleActive(state, 'M4.2-E2');
      const hasHybridCore =
        state.dobleLlaveActive &&
        isModuleActive(state, 'M1.3-PRK') &&
        isModuleActive(state, 'MC.1-COO');

      if (
        state.rkSpectrum >= 20 &&
        (hasKCore || reached2040) &&
        state.talentAudit.humanSkillCoveragePct >= 65
      ) {
        return {victoryArchetype: 'polo_k', collapseReason: null};
      }
      if (
        state.rkSpectrum <= -20 &&
        (hasRCore || reached2040) &&
        state.energyCrowdingOutPct <= 15 &&
        state.watershedStressIndex <= 55
      ) {
        return {victoryArchetype: 'polo_r', collapseReason: null};
      }
      if (
        state.rkSpectrum > -20 &&
        state.rkSpectrum < 20 &&
        (hasHybridCore || reached2040) &&
        state.energyCrowdingOutPct <= 18
      ) {
        return {victoryArchetype: 'hibrida_soberana', collapseReason: null};
      }
      if (reached2040) {
        const fallbackArchetype: VictoryArchetype =
          state.rkSpectrum >= 20
            ? 'polo_k'
            : state.rkSpectrum <= -20
              ? 'polo_r'
              : 'hibrida_soberana';
        return {victoryArchetype: fallbackArchetype, collapseReason: null};
      }
    }
  }

  return {victoryArchetype: null, collapseReason: null};
}

/** Advances the municipal simulation by one full month. */
export function advanceMonth(
  state: RamalloSimState,
  assistOn = false,
): {
  state: RamalloSimState;
  won: boolean;
  lost: boolean;
  objectiveJustCompleted: boolean;
} {
  let nextMonth = state.month + 1;
  let nextYear = state.year;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear += 1;
  }
  const absMonth = (nextYear - 2026) * 12 + nextMonth;
  const monthLabel = formatMonthLabel(nextMonth, nextYear);
  const logs = [...state.logs];
  let nextLogId = state.nextLogId;
  const pushLog = (
    text: string,
    tone: 'info' | 'good' | 'warn' | 'danger' = 'info',
  ) => {
    logs.unshift({id: nextLogId++, monthLabel, text, tone});
  };

  // 0. Strategy 2040 Phase & AI Engineering Inflection (jumps to 1.80x at Month 10)
  const strategyPhase: StrategyPhase =
    absMonth <= 18 ? 1 : absMonth <= 108 ? 2 : 3;
  let aiEngIndex = state.aiEngIndex;
  if (absMonth < 10) {
    aiEngIndex = Number((1.0 + (absMonth - 1) * 0.015).toFixed(2));
  } else if (absMonth === 10) {
    aiEngIndex = 1.8;
    pushLog(
      'Inflexión de Ingeniería IA (2026 Q4): aiEngIndex salta a 1,80x. Módulos avanzados desbloqueados y compresión de obra activa.',
      'good',
    );
  } else {
    const progress = clamp((absMonth - 10) / 170, 0, 1);
    aiEngIndex = Number((1.8 + 8.7 * Math.pow(progress, 0.85)).toFixed(2));
  }
  if (absMonth === 19) {
    pushLog(
      'Ingresa Fase II (2027–2034): Subasta 500 kV activa y Ventana Railroad Tycoons abierta (M6.1-TRN).',
      'warn',
    );
  } else if (absMonth === 109) {
    pushLog(
      'Ingresa Fase III (2035–2040): Consolidación Soberana, cierre de concesiones y evaluación de Arquetipo 2040.',
      'info',
    );
  }

  // 0b. Advance SimCity 5 modular attachments (building -> active)
  let moduleJobsDelta = 0;
  let clearSteelInjunction = false;
  let modularAttachments = state.modularAttachments.map((att) => {
    if (att.status !== 'building') return att;
    const nextRem = att.monthsRemaining - 1;
    if (nextRem <= 0) {
      const def = getModuleDef(att.moduleId);
      moduleJobsDelta += def.jobsDelta;
      if (att.moduleId === 'M2.1-ACE') clearSteelInjunction = true;
      pushLog(
        `¡Módulo SimCity 5 activo: ${def.id} (${def.shortName})! +${def.monthlyNetNom} M CR/mes, +${def.jobsDelta} empleos.`,
        'good',
      );
      return {
        ...att,
        status: 'active' as const,
        monthsRemaining: 0,
        loadRatio: 1,
      };
    }
    return {...att, monthsRemaining: nextRem};
  });

  // 1. Macro-climate cycle & Paraná water height
  let climatePhase: ClimatePhase = state.climatePhase;
  let phaseLeft = state.climatePhaseMonthsLeft - 1;
  if (phaseLeft <= 0) {
    const order: ClimatePhase[] = ['el_nino', 'neutro', 'la_nina'];
    const idx = order.indexOf(climatePhase);
    climatePhase = order[(idx + 1) % order.length];
    phaseLeft = 6 + (absMonth % 4);
    pushLog(
      `Cambio de ciclo macroclimático: ingresa fase ${
        climatePhase === 'el_nino'
          ? 'El Niño (lluvias y crecidas)'
          : climatePhase === 'la_nina'
            ? 'La Niña (bajante y humo en islas)'
            : 'Neutro (condiciones estables)'
      }.`,
      'info',
    );
  }

  const wave = Math.sin(absMonth * 0.72) * 0.42 + Math.cos(absMonth * 0.37) * 0.25;
  const targetLevel =
    climatePhase === 'el_nino'
      ? 3.65 + wave
      : climatePhase === 'la_nina'
        ? 1.55 + wave * 0.75
        : 2.65 + wave * 0.6;
  const paranaLevel = Number(
    clamp(state.paranaLevel + (targetLevel - state.paranaLevel) * 0.42, 0.9, 4.7).toFixed(2),
  );
  const riverAlert = classifyRiverAlert(paranaLevel);
  const isRaining = climatePhase === 'el_nino' && absMonth % 2 === 0;
  const hasM62Zee = modularAttachments.some(
    (a) => a.moduleId === 'M6.2-ZEE' && a.status === 'active',
  );
  const rawSmoke =
    climatePhase === 'la_nina'
      ? clamp((2.1 - paranaLevel) * 0.9, 0.25, 0.95)
      : 0;
  const islandSmokeLevel = Number(
    (hasM62Zee ? rawSmoke * 0.25 : rawSmoke).toFixed(2),
  );

  // 2. Judicial injunction check under Presión Fiscal (cleared if M2.1-ACE active)
  const hasM21Ace = modularAttachments.some(
    (a) => a.moduleId === 'M2.1-ACE' && a.status === 'active',
  );
  let injunctionMonths =
    clearSteelInjunction || hasM21Ace
      ? 0
      : Math.max(0, state.steelworksInjunctionMonths - 1);
  if (
    !hasM21Ace &&
    state.fiscalRegime === 'presion' &&
    injunctionMonths === 0 &&
    Math.random() < (assistOn ? 0.14 : 0.28)
  ) {
    injunctionMonths = 5;
    pushLog(
      '¡Medida Cautelar Judicial! La Acería reduce su aporte mensual a 260 M CR por 5 meses.',
      'danger',
    );
  }

  // 2b. 500 kV Crowding-Out (starts 2027 / Month 13+, peaks Months 19-48) & Marginal Price
  const hasM13Prk = modularAttachments.some(
    (a) => a.moduleId === 'M1.3-PRK' && a.status === 'active',
  );
  const hasM12Prk = modularAttachments.some(
    (a) => a.moduleId === 'M1.2-PRK' && a.status === 'active',
  );
  const hasM32Frg = modularAttachments.some(
    (a) => a.moduleId === 'M3.2-FRG' && a.status === 'active',
  );
  const hasMc1 = modularAttachments.some(
    (a) => a.moduleId === 'MC.1-COO' && a.status === 'active',
  );
  const hasM31Frg = modularAttachments.some(
    (a) => a.moduleId === 'M3.1-FRG' && a.status === 'active',
  );
  const hasM33Cop = modularAttachments.some(
    (a) => a.moduleId === 'M3.3-COP' && a.status === 'active',
  );
  const hasM51Fer = modularAttachments.some(
    (a) => a.moduleId === 'M5.1-FER' && a.status === 'active',
  );
  const hasM52Hos = modularAttachments.some(
    (a) => a.moduleId === 'M5.2-HOS' && a.status === 'active',
  );
  const hasM43 = modularAttachments.some(
    (a) => a.moduleId === 'M4.3-E3' && a.status === 'active',
  );
  const hasM53 = modularAttachments.some(
    (a) => a.moduleId === 'M5.3-PAL' && a.status === 'active',
  );
  const hasM73 = modularAttachments.some(
    (a) => a.moduleId === 'M7.3-PAT' && a.status === 'active',
  );

  let rawCrowdingTarget = 0;
  if (absMonth >= 13) {
    const wave2027 = clamp((absMonth - 12) * 3.2, 8, 42);
    const reliefFromGen =
      (hasM12Prk ? 10 : 0) + (hasM32Frg ? 8 : 0) + (state.firmPowerMW > 240 ? 6 : 0);
    rawCrowdingTarget = clamp(wave2027 - reliefFromGen, 0, 70);
  }
  const effectiveCrowdingTarget = hasM13Prk
    ? rawCrowdingTarget * 0.35
    : rawCrowdingTarget;
  const energyCrowdingOutPct = Number(
    clamp(
      state.energyCrowdingOutPct +
        (effectiveCrowdingTarget - state.energyCrowdingOutPct) * 0.45,
      0,
      100,
    ).toFixed(1),
  );
  const marginalMWhPrice = Math.round(
    clamp(
      55 + energyCrowdingOutPct * 1.45 - (hasM13Prk ? 12 : 0),
      42,
      210,
    ),
  );

  // 2c. Watershed stress & Corporate Capture dynamics (6 cross-sector loops)
  let watershedDrift =
    (state.geoparkThermal.paInfractionCount > 0
      ? state.geoparkThermal.paInfractionCount * 1.2
      : 0) +
    (riverAlert === 'bajante' ? 0.8 : 0) -
    (hasMc1 ? 1.4 : 0) -
    (hasM31Frg ? 0.8 : 0) -
    (hasM33Cop ? 1.1 : 0) -
    (hasM51Fer ? 0.7 : 0);
  let watershedStressIndex = clamp(
    Number((state.watershedStressIndex + watershedDrift).toFixed(1)),
    5,
    100,
  );

  const highLeverageModules = modularAttachments.filter(
    (a) =>
      a.status === 'active' &&
      getModuleDef(a.moduleId).privateAppSharePct >= 75,
  ).length;
  const captureDrift =
    highLeverageModules * (hasM43 && hasM53 ? 0.15 : 0.65) -
    (hasM13Prk ? 0.6 : 0) -
    (hasM43 ? 0.8 : 0) -
    (hasM53 ? 0.6 : 0);
  const corporateCaptureRisk = clamp(
    Number((state.corporateCaptureRisk + captureDrift).toFixed(1)),
    0,
    100,
  );

  const rkCommitmentStreak =
    Math.abs(state.rkSpectrum) >= 60 ? state.rkCommitmentStreak + 1 : 0;

  // 3. Build intermediate state, recompute derived contracts & check Thermal Closure safeguard
  let workingState: RamalloSimState = recomputeStrategyMetrics({
    ...state,
    month: nextMonth,
    year: nextYear,
    strategyPhase,
    aiEngIndex,
    rkCommitmentStreak,
    climatePhase,
    climatePhaseMonthsLeft: phaseLeft,
    paranaLevel,
    riverAlert,
    isRaining,
    islandSmokeLevel,
    steelworksInjunctionMonths: injunctionMonths,
    energyCrowdingOutPct,
    marginalMWhPrice,
    watershedStressIndex,
    corporateCaptureRisk,
    modularAttachments,
  });

  // Thermal Closure Safeguard on M7.2-TER (ΔT > 0.5°C, buffer breach, or carrying cap > 100%)
  let thermalClosed = workingState.thermalClosed;
  let thermalClosureRiskHit = 0;
  let thermalAmbientalHit = 0;
  let thermalLaboralHit = 0;
  const m72Att = getAttachment(workingState, 'M7.2-TER');
  if (m72Att && m72Att.status === 'active') {
    const breach =
      workingState.geoparkThermal.thermalEffluentDeltaC > 0.5 ||
      workingState.geoparkThermal.lasHermanasCarryingCapPct > 100 ||
      isInsideHermanasExclusion(m72Att.placedGx, m72Att.placedGz);
    if (breach && !thermalClosed) {
      thermalClosed = true;
      thermalClosureRiskHit = 14;
      watershedStressIndex = clamp(watershedStressIndex + 18, 0, 100);
      thermalAmbientalHit = -16;
      thermalLaboralHit = -12;
      modularAttachments = modularAttachments.map((a) =>
        a.moduleId === 'M7.2-TER'
          ? {
              ...a,
              status: 'suspended' as const,
              suspensionReason:
                workingState.geoparkThermal.lasHermanasCarryingCapPct > 100
                  ? 'Sobrecarga A° Las Hermanas (>100% sin M7.3-PAT)'
                  : 'Violación térmica ΔT > 0,5 °C / resguardo Camping',
            }
          : a,
      );
      pushLog(
        '¡CLAUSURA CAUTELAR M7.2-TER! +14% riesgo, +18 estrés cuenca, -16 Ambiental, -12 Laboral y canon suspendido (active M7.3-PAT).',
        'danger',
      );
    }
  } else if (
    m72Att &&
    m72Att.status === 'suspended' &&
    thermalClosed &&
    hasM73 &&
    workingState.geoparkThermal.thermalEffluentDeltaC <= 0.5 &&
    !isInsideHermanasExclusion(m72Att.placedGx, m72Att.placedGz)
  ) {
    thermalClosed = false;
    modularAttachments = modularAttachments.map((a) =>
      a.moduleId === 'M7.2-TER'
        ? {...a, status: 'active' as const, suspensionReason: undefined}
        : a,
    );
    pushLog(
      'Reapertura certificada de M7.2-TER: cupos M7.3-PAT activos y resguardo A° Las Hermanas restablecido.',
      'good',
    );
  }

  workingState = recomputeStrategyMetrics({
    ...workingState,
    watershedStressIndex,
    thermalClosed,
    modularAttachments,
  });

  const budget = computeMonthlyBudget(workingState);

  // 4. Treasury, Sovereign Fund & Floating Debt settlement
  const prevNetCash = state.treasury - state.floatingDebt;
  let treasury = state.treasury + budget.netBalance;
  let floatingDebt = state.floatingDebt;
  const sovereignFund = Math.round(
    state.sovereignFund + budget.sovereignFundInflow,
  );
  let riskDelta = thermalClosureRiskHit;

  if (treasury < 0) {
    floatingDebt += Math.abs(treasury);
    treasury = 0;
    riskDelta += assistOn ? 4 : 7;
    pushLog(
      `Cierre ${monthLabel}: saldo ${budget.netBalance} M CR · Deuda flotante: ${Math.round(floatingDebt)} M CR.`,
      'danger',
    );
  } else {
    if (floatingDebt > 0 && treasury > 250) {
      const pay = Math.min(floatingDebt, Math.floor((treasury - 200) * 0.5));
      if (pay > 0) {
        floatingDebt -= pay;
        treasury -= pay;
        riskDelta -= 2;
        pushLog(
          `Amortización automática de deuda flotante (-${pay} M CR).`,
          'good',
        );
      }
    }
    const sign = budget.netBalance >= 0 ? '+' : '';
    pushLog(
      `Cierre ${monthLabel}: ${sign}${budget.netBalance} M CR (Caja: ${Math.round(treasury).toLocaleString('es-AR')} M CR).`,
      budget.netBalance >= 0 ? 'good' : 'warn',
    );
  }

  if (floatingDebt > 500) riskDelta += assistOn ? 2 : 4;

  // 5. Service quality, Rural Roads, Staff Impact, Union Mood & Citizen Satisfaction
  const planHidrico = Boolean(
    state.ordinances.find((o) => o.id === 'ord_plan_hidrico')?.approved,
  );
  const defensasDone = Boolean(
    state.localities
      .find((l) => l.id === 'ramallo')
      ?.works.find((w) => w.id === 'w_defensas_costeras')?.completed,
  );
  const corralesDone = Boolean(
    state.localities
      .find((l) => l.id === 'perez_millan')
      ?.works.find((w) => w.id === 'w_corrales_emergencia')?.completed,
  );

  const urbanFactor = (state.urbanMaintBudget - 490) / 130;
  const ruralFactor = (state.ruralMaintBudget - 320) / 85;
  const hospFactor = (state.hospitalSuppliesBudget - 360) / 95;
  const adminStaffFactor = (state.staffAdmin - 442) / 65;
  const hospStaffFactor = (state.staffHospital - 390) / 55;

  const taxDrag =
    (state.rateTsu - 1) * -7 +
    (state.rateCommerce - 1) * -4 +
    (state.rateRuralRoad - 1) * -4;

  let climateRoadDrag = isRaining ? (planHidrico ? -1.4 : -3.0) : -0.1;
  if (riverAlert === 'evacuacion') {
    climateRoadDrag -= planHidrico ? 0.5 : 1.2;
  } else if (riverAlert === 'alerta') {
    climateRoadDrag -= planHidrico ? 0.2 : 0.6;
  }
  const railRoadBoost =
    (modularAttachments.some(
      (a) => a.moduleId === 'M6.1-TRN' && a.status === 'active',
    )
      ? 0.9
      : 0) +
    (modularAttachments.some(
      (a) => a.moduleId === 'M4.2-E2' && a.status === 'active',
    )
      ? 0.5
      : 0);

  const ruralRoadAvg = clamp(
    state.ruralRoadAvg + ruralFactor * 1.35 + climateRoadDrag + railRoadBoost,
    15,
    100,
  );

  let climateSatPenalty = isRaining && !planHidrico ? -0.45 : 0;
  if (riverAlert === 'evacuacion') {
    const mitigated =
      (defensasDone ? 0.45 : 0) +
      (corralesDone ? 0.35 : 0) +
      (planHidrico ? 0.35 : 0);
    const severity = Math.max(0.2, 1 - mitigated);
    climateSatPenalty -= 4.5 * severity;
    riskDelta += Math.round(5 * severity);
    pushLog(
      `Alerta de Evacuación (Paraná ${paranaLevel} m): evacuación de hacienda isleña y anegamiento de playas.`,
      'warn',
    );
  } else if (riverAlert === 'alerta') {
    const mitigated = defensasDone || planHidrico;
    climateSatPenalty -= mitigated ? 0.4 : 1.1;
    if (!mitigated) riskDelta += 1;
  } else if (riverAlert === 'bajante') {
    climateSatPenalty -= 1.4;
    if (islandSmokeLevel > 0.45) {
      climateSatPenalty -= 1.5;
      riskDelta += 1;
    }
  }

  const totalStaff =
    state.staffAdmin + state.staffHospital + state.staffHcd + state.staffTemp;
  const staffMoodDrift = clamp((totalStaff - 940) / 28, -4.5, 2.0);
  const unionMood = clamp(
    state.unionMood +
      staffMoodDrift +
      hospFactor * 0.9 +
      hospStaffFactor * 0.8 +
      (hasM52Hos ? 0.6 : 0),
    0,
    100,
  );
  if (unionMood < 35) {
    riskDelta += 4;
    climateSatPenalty -= 3;
    pushLog(
      'Conflicto gremial municipal por recorte de personal o insumos.',
      'warn',
    );
  } else if (unionMood < 48) {
    climateSatPenalty -= 0.8;
  }

  if (state.staffHospital < 325 || state.staffAdmin < 375) {
    riskDelta += 2;
    climateSatPenalty -= 1.2;
  }

  const coospralStressPenalty =
    workingState.waterService.coospralNetworkStressPct > 75 ? -1.5 : 0;
  const crowdingSatPenalty =
    energyCrowdingOutPct > 20 ? -(energyCrowdingOutPct - 20) * 0.06 : 0;

  const satisfaction = clamp(
    state.satisfaction +
      urbanFactor * 0.85 +
      hospFactor * 0.75 +
      hospStaffFactor * 0.75 +
      adminStaffFactor * 0.55 +
      taxDrag * 0.5 +
      climateSatPenalty +
      coospralStressPenalty +
      crowdingSatPenalty +
      (hasM53 ? 0.35 : 0) +
      (assistOn ? 0.5 : 0),
    10,
    100,
  );

  if (satisfaction < 45) riskDelta += assistOn ? 3 : 5;
  else if (satisfaction < 56) riskDelta += assistOn ? 1 : 2;
  if (ruralRoadAvg < 52) riskDelta += 2;

  // Persistent monthly penalty for unregularized COUT exceptions (+2%/mes each, cap +8%/mes)
  let totalCoutExceptions = 0;
  let ruralCoutExceptions = 0;
  let envCoutExceptions = 0;
  for (const t of state.tiles) {
    if (!t.building?.coutException) continue;
    totalCoutExceptions += 1;
    if (t.coutZone === 'R') {
      ruralCoutExceptions += 1;
    } else {
      envCoutExceptions += 1;
    }
  }
  if (totalCoutExceptions > 0) {
    const coutMonthlyRisk = Math.min(8, totalCoutExceptions * 2);
    riskDelta += coutMonthlyRisk;
    pushLog(
      `Control COUT: ${totalCoutExceptions} excepción(es) sin regularizar suman +${coutMonthlyRisk}% al Riesgo de Intervención.`,
      'warn',
    );
  }

  if (
    riskDelta <= 0 &&
    totalCoutExceptions === 0 &&
    state.healthyCashStreak >= 4 &&
    satisfaction >= 78 &&
    ruralRoadAvg >= 72 &&
    floatingDebt === 0 &&
    budget.netBalance > 0
  ) {
    riskDelta -= 1;
  }

  const interventionRisk = clamp(
    Math.round(state.interventionRisk + riskDelta),
    0,
    100,
  );

  // Democratic Legitimacy (Strategy 2040 governance meter)
  const legitimacyDelta =
    (satisfaction - 72) * 0.12 -
    Math.max(0, corporateCaptureRisk - 45) * 0.2 -
    Math.max(0, energyCrowdingOutPct - 15) * 0.18 +
    (hasM43 && hasM53 ? 0.8 : 0);
  const democraticLegitimacy = clamp(
    Math.round(state.democraticLegitimacy + legitimacyDelta),
    0,
    100,
  );

  // 6. Healthy cash streak for Mandate Objective #1
  const isHealthyCash =
    floatingDebt === 0 && interventionRisk <= 20 && budget.netBalance > 0;
  const healthyCashStreak = isHealthyCash ? state.healthyCashStreak + 1 : 0;

  // 7. Update Localities, Social Agents & HCD Blocks
  const localities = state.localities.map((l) => ({
    ...l,
    satisfaction: clamp(
      l.satisfaction + (satisfaction - state.satisfaction) * 0.75,
      15,
      100,
    ),
    roadCondition: clamp(
      l.roadCondition + (ruralRoadAvg - state.ruralRoadAvg) * 0.8,
      15,
      100,
    ),
  }));

  const agents = state.agents.map((a) => {
    let dm = 0;
    let da = 0;
    if (a.id === 'productores') {
      dm =
        (ruralRoadAvg - 65) * 0.12 -
        (state.rateRuralRoad - 1) * 8 -
        Math.min(6, ruralCoutExceptions * 2) +
        (hasM33Cop ? 1.5 : 0);
      da = isRaining ? -3 : 2;
    } else if (a.id === 'ganaderos') {
      dm = riverAlert === 'evacuacion' ? (corralesDone ? -1 : -6) : 2;
      da = riverAlert === 'evacuacion' ? -5 : 2;
    } else if (a.id === 'turismo') {
      dm =
        (riverAlert === 'normal' ? 2 : -3) -
        islandSmokeLevel * 4 -
        (state.rateCommerce - 1) * 7;
      da = riverAlert === 'normal' ? 3 : -4;
    } else if (a.id === 'ambiental') {
      dm =
        (islandSmokeLevel > 0.4 ? -4 : 1) +
        (state.ordinances.find((o) => o.id === 'ord_proteccion_tonelero')
          ?.approved
          ? 2
          : 0) -
        Math.min(6, envCoutExceptions * 2) +
        thermalAmbientalHit;
      da = riverAlert === 'bajante' ? -4 : 2;
    } else if (a.id === 'industria') {
      dm =
        (state.fiscalRegime === 'promocion'
          ? 4
          : state.fiscalRegime === 'presion'
            ? -6
            : 1) - (energyCrowdingOutPct > 25 ? 3 : 0);
      da = state.synergies.filter((s) => s.unlocked).length * 1.5;
    }
    return {
      ...a,
      mood: clamp(Math.round(a.mood + dm), 0, 100),
      activity: clamp(Math.round(a.activity + da), 10, 100),
    };
  });

  // HCD support drifts slightly based on block priorities + elections every 24 months
  let hcdBlocks = state.hcdBlocks.map((b) => {
    let ds = 0;
    if (b.id === 'gestion') ds = (satisfaction - 65) * 0.08;
    if (b.id === 'comercial') {
      ds =
        (1.02 - state.rateCommerce) * 10 +
        (state.fiscalRegime === 'promocion' ? 3 : 0);
    }
    if (b.id === 'vecinal') ds = (ruralRoadAvg - 65) * 0.1;
    if (b.id === 'laboral') ds = (unionMood - 65) * 0.08 + thermalLaboralHit;
    return {...b, support: clamp(Math.round(b.support + ds), 10, 100)};
  });

  if (absMonth % 24 === 0) {
    const gestionSeats = clamp(Math.round(5 + (satisfaction - 50) / 10), 4, 10);
    const rem = 16 - gestionSeats;
    const comSeats = Math.max(2, Math.round(rem * 0.42));
    const vecSeats = Math.max(2, Math.round(rem * 0.34));
    const labSeats = Math.max(1, 16 - gestionSeats - comSeats - vecSeats);
    hcdBlocks = hcdBlocks.map((b) => ({
      ...b,
      seats:
        b.id === 'gestion'
          ? gestionSeats
          : b.id === 'comercial'
            ? comSeats
            : b.id === 'vecinal'
              ? vecSeats
              : labSeats,
    }));
    pushLog(
      `Renovación legislativa del HCD: Bloque de Gestión obtiene ${gestionSeats} de 16 bancas.`,
      'info',
    );
  }

  // 8. Trigger scheduled COUT/Strategy Expedientes (Mes 5, 11, 15, 22, 30) or regular Expedientes every ~3 months
  let pendingExpediente = state.pendingExpediente;
  let postponedExpediente = state.postponedExpediente;
  const scheduledExp = SCHEDULED_COUT_EXPEDIENTES[absMonth];
  if (
    !pendingExpediente &&
    scheduledExp &&
    !state.usedExpedienteIds.includes(scheduledExp.id)
  ) {
    pendingExpediente = scheduledExp;
    postponedExpediente = false;
    pushLog(`Nuevo Expediente Estratégico en mesa: ${scheduledExp.title}.`, 'warn');
  } else if (!pendingExpediente && absMonth >= 2 && absMonth % 3 === 2) {
    let candidate: ExpedienteEvent | undefined;
    if (
      riverAlert === 'evacuacion' &&
      !state.usedExpedienteIds.includes('exp_evacuacion_crecida')
    ) {
      candidate = EXPEDIENTES_POOL.find(
        (e) => e.id === 'exp_evacuacion_crecida',
      );
    } else if (
      riverAlert === 'bajante' &&
      !state.usedExpedienteIds.includes('exp_sequia_bajante')
    ) {
      candidate = EXPEDIENTES_POOL.find((e) => e.id === 'exp_sequia_bajante');
    } else {
      const remaining = EXPEDIENTES_POOL.filter(
        (e) => !state.usedExpedienteIds.includes(e.id),
      );
      const pool = remaining.length > 0 ? remaining : EXPEDIENTES_POOL;
      candidate = pool[(absMonth + state.totalBuiltCount) % pool.length];
    }
    if (candidate) {
      pendingExpediente = candidate;
      postponedExpediente = false;
      pushLog(`Nuevo Expediente en mesa: ${candidate.title}.`, 'warn');
    }
  }

  const popGrowth = Math.round(
    (satisfaction >= 72 ? 45 : 10) +
      (state.fiscalRegime === 'promocion' ? 25 : 0),
  );
  const jobGrowth =
    Math.round(
      (state.fiscalRegime === 'promocion' ? 35 : 10) +
        state.synergies.filter((s) => s.unlocked).length * 8,
    ) + moduleJobsDelta;

  let nextState: RamalloSimState = recomputeStrategyMetrics({
    ...workingState,
    treasury: Math.round(treasury),
    floatingDebt: Math.round(floatingDebt),
    sovereignFund,
    population: state.population + popGrowth,
    employment: state.employment + jobGrowth,
    satisfaction: Number(satisfaction.toFixed(1)),
    ruralRoadAvg: Number(ruralRoadAvg.toFixed(1)),
    interventionRisk,
    democraticLegitimacy,
    healthyCashStreak,
    unionMood: Math.round(unionMood),
    localities,
    agents,
    hcdBlocks,
    pendingExpediente,
    postponedExpediente,
    budget,
    logs: logs.slice(0, 40),
    nextLogId,
    lastTreasuryDelta: budget.netBalance,
    lastMonthSettledNonce: state.lastMonthSettledNonce + 1,
    treasuryHistory: state.treasuryHistory,
  });

  // 9. Evaluate Mandate Objectives & Rewards
  const {objectives, newlyCompleted} = evaluateObjectives(nextState);
  nextState.objectives = objectives;
  for (const obj of newlyCompleted) {
    nextState.treasury += obj.reward;
    nextState.logs = [
      {
        id: nextState.nextLogId++,
        monthLabel,
        text: `¡Objetivo de Mandato completado: ${obj.title}! (+${obj.reward} M CR)`,
        tone: 'good' as const,
      },
      ...nextState.logs,
    ].slice(0, 40);
  }

  // Recompute budget preview for the newly settled state & record exact monthly cash delta
  const finalNetCash = nextState.treasury - nextState.floatingDebt;
  nextState.lastTreasuryDelta = Math.round(finalNetCash - prevNetCash);
  nextState.treasuryHistory = [
    ...state.treasuryHistory,
    {
      monthLabel,
      treasury: nextState.treasury,
      debt: nextState.floatingDebt,
      delta: nextState.lastTreasuryDelta,
      income: budget.totalIncome,
      expense: budget.totalExpense,
    },
  ].slice(-14);
  nextState.budget = computeMonthlyBudget(nextState);

  // 10. Evaluate Strategy 2040 Victory Archetypes (3) & Collapse States (4)
  const {victoryArchetype, collapseReason} =
    evaluateVictoryAndCollapse(nextState);
  nextState = {
    ...nextState,
    victoryArchetype,
    collapseReason,
  };

  const won = victoryArchetype !== null;
  const lost = collapseReason !== null;

  return {
    state: nextState,
    won,
    lost,
    objectiveJustCompleted: newlyCompleted.length > 0,
  };
}

/** Advances up to N months (e.g. +3 Meses trimestre), stopping early on win, collapse, or newly triggered Expediente. */
export function advanceMonths(
  state: RamalloSimState,
  count: number,
  assistOn = false,
): {
  state: RamalloSimState;
  won: boolean;
  lost: boolean;
  objectiveJustCompleted: boolean;
  monthsAdvanced: number;
} {
  let curr = state;
  let won = false;
  let lost = false;
  let objectiveJustCompleted = false;
  let monthsAdvanced = 0;

  for (let i = 0; i < Math.max(1, count); i++) {
    const hadPending = curr.pendingExpediente !== null;
    const res = advanceMonth(curr, assistOn);
    curr = res.state;
    monthsAdvanced += 1;
    if (res.objectiveJustCompleted) objectiveJustCompleted = true;
    if (res.won) {
      won = true;
      break;
    }
    if (res.lost) {
      lost = true;
      break;
    }
    if (!hadPending && curr.pendingExpediente !== null) {
      break;
    }
  }

  return {
    state: curr,
    won,
    lost,
    objectiveJustCompleted,
    monthsAdvanced,
  };
}

/** Computes numeric Playground leaderboard score from municipal performance. */
export function computeSimScore(state: RamalloSimState): number {
  const completedObj = state.objectives.filter((o) => o.completed).length;
  const activeSynergies = state.synergies.filter((s) => s.unlocked).length;
  const activeModules = state.modularAttachments.filter(
    (a) => a.status === 'active',
  ).length;
  return Math.max(
    0,
    Math.round(
      completedObj * 1500 +
        activeModules * 750 +
        activeSynergies * 500 +
        state.completedWorksCount * 220 +
        state.totalBuiltCount * 45 +
        state.satisfaction * 10 +
        state.sovereignFund * 0.4 +
        Math.max(0, state.treasury - state.floatingDebt) * 0.15 -
        state.interventionRisk * 12,
    ),
  );
}

/** Builds rich tooltip info when hovering over a grid cell. */
export function buildHoverInfo(
  state: RamalloSimState,
  gx: number,
  gz: number,
  tool: ToolId,
): HoverTileInfo | null {
  const tile = getTile(state.tiles, gx, gz);
  if (!tile) return null;
  const loc = state.localities.find((l) => l.id === tile.localityId);
  const localityName = loc
    ? loc.name
    : tile.terrain === 'parana'
      ? 'Río Paraná (Hidrovía)'
      : tile.terrain === 'island'
        ? 'Islas de las Lechiguanas (E. Ríos)'
        : 'Corredor Regional Vecino';

  let title = 'Suelo Agrícola Pampeano';
  let subtitle = 'Parcela rural edificable';
  const matchingAttachment = state.modularAttachments.find(
    (att) =>
      gx >= att.placedGx &&
      gx < att.placedGx + GRID_SCALE &&
      gz >= att.placedGz &&
      gz < att.placedGz + GRID_SCALE,
  );
  if (matchingAttachment) {
    const modDef = getModuleDef(matchingAttachment.moduleId);
    const statusLabel =
      matchingAttachment.status === 'active'
        ? 'Activo'
        : `En obra (${matchingAttachment.monthsRemaining} m)`;
    title = `Slot ${modDef.id}: ${modDef.shortName}`;
    subtitle = `${modDef.name} · ${statusLabel}`;
  } else if (tile.landmark) {
    title = tile.landmark.name;
    subtitle = tile.landmark.subtitle;
  } else if (tile.synergyId) {
    const syn = state.synergies.find((s) => s.id === tile.synergyId);
    title = syn ? `Sinergia: ${syn.shortName}` : 'Planta de Sinergia';
    subtitle = syn ? `+${syn.monthlyIncome} M CR/mes · +${syn.jobs} empleos` : '';
  } else if (tile.building) {
    title = tile.building.label;
    subtitle =
      tile.building.bonusPct > 0
        ? `Bonificación activa +${tile.building.bonusPct}%`
        : 'Infraestructura municipal';
  } else if (tile.trunkRoad === 'rn9') {
    title = 'Autopista Nacional RN 9';
    subtitle = 'Corredor logístico troncal (protegido)';
  } else if (tile.trunkRoad === 'rp51') {
    const costaPoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'camino_de_la_costa',
    );
    const isCaminoCosta =
      costaPoly &&
      distanceToPolyline(tile.gx, tile.gz, costaPoly.points) <= 1.4 * GRID_SCALE;
    if (isCaminoCosta) {
      title = 'Camino de la Costa';
      subtitle =
        'Ruta asfaltada desde el Arroyo Ramallo entre COMIRSA y Acería hasta Ramallo Cabecera';
    } else {
      title = 'Ruta Provincial 51';
      subtitle =
        'Corredor asfaltado entre Ramallo Cabecera, Paraje Zino y Arrecifes (separado de Villa Ramallo)';
    }
  } else if (tile.trunkRoad === 'sec_087_08') {
    title = 'Camino Secundario 087-08';
    subtitle =
      'Conecta RP 51 con Pérez Millán junto al Belgrano Cargas hasta el límite sudeste';
  } else if (tile.trunkRoad === 'sec_paved') {
    const savioPoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'acceso_savio_rn9',
    );
    const vrPoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'acceso_villa_ramallo_rn9',
    );
    const bungePoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'acceso_puerto_bunge',
    );
    const dSavio = savioPoly
      ? distanceToPolyline(tile.gx, tile.gz, savioPoly.points)
      : 999;
    const dVr = vrPoly
      ? distanceToPolyline(tile.gx, tile.gz, vrPoly.points)
      : 999;
    const dBunge = bungePoly
      ? distanceToPolyline(tile.gx, tile.gz, bungePoly.points)
      : 999;
    if (dSavio <= 1.5 * GRID_SCALE) {
      title = 'Acceso Asfaltado Villa del Norte (Savio)';
      subtitle =
        'Camino secundario pavimentado que conecta RN 9, Savio y el Camino de la Costa';
    } else if (dBunge <= 1.5 * GRID_SCALE) {
      title = 'Acceso Portuario Bunge';
      subtitle =
        'Camino asfaltado de cargas que conecta el Camino de la Costa con la Terminal Portuaria Cerealera (Bunge)';
    } else if (dVr <= 1.5 * GRID_SCALE) {
      title = 'Acceso Asfaltado Villa Ramallo';
      subtitle =
        'Camino secundario pavimentado que conecta RN 9, Villa Ramallo y el Camino de la Costa';
    } else {
      title = 'Acceso Asfaltado El Paraíso';
      subtitle =
        'Camino secundario pavimentado que conecta El Paraíso con RN 9';
    }
  } else if (tile.trunkRoad === 'dirt') {
    const mitreDirtPoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'camino_mitre_tierra',
    );
    const paraisoPmDirtPoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'camino_paraiso_perez_millan_tierra',
    );
    const zinoMuttiPoly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'camino_zino_mutti_tierra',
    );
    const muttiRn9Poly = TRUNK_ROAD_POLYLINES.find(
      (r) => r.id === 'camino_mutti_rn9_tierra',
    );
    const isMitreDirt =
      mitreDirtPoly &&
      distanceToPolyline(tile.gx, tile.gz, mitreDirtPoly.points) <= 1.25 * GRID_SCALE;
    const isParaisoPmDirt =
      paraisoPmDirtPoly &&
      distanceToPolyline(tile.gx, tile.gz, paraisoPmDirtPoly.points) <= 1.25 * GRID_SCALE;
    const isZinoMutti =
      zinoMuttiPoly &&
      distanceToPolyline(tile.gx, tile.gz, zinoMuttiPoly.points) <= 1.25 * GRID_SCALE;
    const isMuttiRn9 =
      muttiRn9Poly &&
      distanceToPolyline(tile.gx, tile.gz, muttiRn9Poly.points) <= 1.25 * GRID_SCALE;
    if (isMitreDirt) {
      title = 'Camino Rural Paralelo al FC Mitre';
      subtitle =
        'Camino de tierra pegado a las vías (lado derecho: Savio, Villa Ramallo y El Paraíso)';
    } else if (isParaisoPmDirt) {
      title = 'Camino Rural RN 9 – Pérez Millán';
      subtitle =
        'Camino de tierra, continuación del acceso secundario de El Paraíso desde Autopista RN 9 hasta Pérez Millán';
    } else if (isZinoMutti) {
      title = 'Camino Rural Paraje Zino – Paraje Mutti';
      subtitle =
        'Camino de tierra que parte desde RP 51 en Paraje Zino hacia Paraje Mutti';
    } else if (isMuttiRn9) {
      title = 'Camino Rural Paraje Mutti – RN 9';
      subtitle =
        'Camino de tierra que une Paraje Mutti con Autopista RN 9 a la altura del acceso a Savio';
    } else {
      title = 'Tramo RP 51 (Camino de Tierra)';
      subtitle =
        'Traza rural no asfaltada entre Paraje Zino y Pérez Millán, pasando a la vera de Paraje El Júpiter';
    }
  } else if (tile.trunkRoad === 'bridge') {
    title = 'Puente Vial Troncal';
    subtitle = 'Cruce estratégico sobre arroyo';
  } else if (tile.trunkRail === 'mitre') {
    title = 'Corredor FC Mitre';
    subtitle = 'Ferrocarril paralelo a RN 9 (7 cuadros al NE: Savio, Villa Ramallo y El Paraíso)';
  } else if (tile.trunkRail === 'belgrano') {
    title = 'Corredor FC Belgrano Cargas';
    subtitle = 'Ramal de carga paralelo a RN 9 (vía Estación Pérez Millán)';
  } else if (tile.terrain === 'parana') {
    title = 'Canal Navegable Río Paraná';
    subtitle = `Nivel actual: ${state.paranaLevel} m (${state.riverAlert.toUpperCase()})`;
  } else if (tile.terrain === 'beach') {
    title = 'Costa y Playa Ribereña';
    subtitle = 'Apta para Muelle Fluvial o turismo costero';
  } else if (tile.terrain === 'barranca') {
    title = 'Barranca Costera';
    subtitle = 'Elevación natural sobre el Paraná';
  } else if (tile.terrain === 'wetland') {
    title = 'Humedal Paso El Tonelero';
    subtitle = 'Bosque nativo ribereño sensible';
  } else if (tile.terrain === 'arroyo') {
    title = 'Arroyo Ribereño';
    subtitle = 'Cruza con Camino Consolidado (puente 2x)';
  } else if (tile.terrain === 'urban_ground') {
    title = 'Área Urbana Consolidada';
    subtitle = 'Zona apta para loteo, comercio y servicios';
  }

  const check = evaluatePlacement(state, gx, gz, tool);
  const coutDef = tile.coutZone ? COUT_ZONE_DEFS[tile.coutZone] : null;
  const coutZoneLabel = coutDef
    ? `${coutDef.code} — ${coutDef.name}${coutDef.fos !== '—' ? ` (FOS ${coutDef.fos}${coutDef.fot !== '—' ? ` / FOT ${coutDef.fot}` : ''})` : ''}`
    : undefined;

  const anchorId = getAnchorForTile(tile) ?? undefined;
  const isHermanasExclusionZone = isInsideHermanasExclusion(gx, gz);

  return {
    gx,
    gz,
    terrain: tile.terrain,
    localityName,
    coutZone: tile.coutZone,
    coutZoneLabel,
    title,
    subtitle,
    canBuild: check.valid,
    coutCompliance: check.compliance,
    existingBuildingPresent: Boolean(tile.building || tile.synergyId),
    existingBuildingException: Boolean(tile.building?.coutException),
    buildReason: check.reason,
    costEstimate: check.cost,
    bonusText: check.bonusText,
    anchorId,
    isHermanasExclusionZone,
  };
}
