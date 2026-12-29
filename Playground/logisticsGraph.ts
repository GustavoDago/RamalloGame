import {
  GRID_SIZE,
  TILE_WORLD_SIZE,
  baseToGrid,
  gridToWorld,
} from './constants';
import type {
  GraphNodeKind,
  LogisticsGraph,
  LogisticsGraphEdge,
  LogisticsGraphNode,
  LogisticsModality,
  RoadTier,
} from './logisticsTypes';
import {
  MODULAR_ANCHORS,
  TRUNK_RAIL_POLYLINES,
  TRUNK_ROAD_POLYLINES,
} from './simulation';
import type {AnchorId, RamalloSimState, TileData} from './types';
import {clamp} from './utils';

/**
 * Canonical node identifiers across road, rail, water, and air networks.
 */
export const LOGISTICS_NODES = {
  // --- Road External Map-Border Portals ---
  PORTAL_RN9_SAN_NICOLAS: 'portal_rn9_san_nicolas',
  PORTAL_RN9_SAN_PEDRO: 'portal_rn9_san_pedro',
  PORTAL_RP51_ARRECIFES: 'portal_rp51_arrecifes',
  PORTAL_087_SAN_PEDRO_SUR: 'portal_087_san_pedro_sur',
  PORTAL_SN_COSTA: 'portal_sn_costa',

  // --- Rail External Map-Border Portals ---
  PORTAL_MITRE_SAN_NICOLAS: 'portal_mitre_san_nicolas',
  PORTAL_MITRE_SAN_PEDRO: 'portal_mitre_san_pedro',
  PORTAL_BELGRANO_PERGAMINO: 'portal_belgrano_pergamino',
  PORTAL_BELGRANO_SUR: 'portal_belgrano_sur',

  // --- Water External Map-Border Portals ---
  PORTAL_HIDROVIA_NORTE: 'portal_hidrovia_norte',
  PORTAL_HIDROVIA_SUR: 'portal_hidrovia_sur',
  PORTAL_ISLAS_LECHIGUANAS: 'portal_islas_lechiguanas',

  // --- Anchor Loading Bays (Road) ---
  BAY_COMIRSA: 'bay_lm_ind_park',
  BAY_TERNIUM: 'bay_lm_steelworks',
  BAY_BUNGE_ROAD: 'bay_lm_grain_port',
  BAY_FIPLASTO: 'bay_lm_wood_plant',
  BAY_ARREBEEF: 'bay_lm_meat_biogas',
  BAY_COOPERATIVA: 'bay_lm_coop_silos',
  BAY_COOSPRAL: 'bay_coospral_water',
  BAY_EEST: 'bay_eest_campus',
  BAY_CIVIC_HEALTH: 'bay_civic_health',
  BAY_RAIL_PLAZA: 'bay_rail_network',
  BAY_GEOPARK_TONELERO: 'bay_geopark_thermal',
  BAY_TERMAS: 'bay_termas',

  // --- Rail Stations ---
  RAIL_SAVIO: 'rail_savio',
  RAIL_VILLA_RAMALLO: 'rail_villa_ramallo',
  RAIL_EL_PARAISO: 'rail_el_paraiso',
  RAIL_PEREZ_MILLAN: 'rail_perez_millan',

  // --- Water Berths ---
  WATER_BUNGE_BERTH: 'bay_lm_grain_port_water',
  WATER_RAMALLO_COAST: 'bay_ramallo_coast_water',

  // --- Air Corridor Pads ---
  AIR_BUNGE: 'air_lm_grain_port',
  AIR_RAMALLO: 'air_ramallo',
  AIR_TONELERO: 'air_paso_tonelero',
  AIR_COMIRSA: 'air_lm_ind_park',
  AIR_TERNIUM: 'air_lm_steelworks',

  // --- Localities (Road Hubs) ---
  LOC_RAMALLO: 'loc_ramallo',
  LOC_VILLA_RAMALLO: 'loc_villa_ramallo',
  LOC_SAVIO: 'loc_villa_norte',
  LOC_PEREZ_MILLAN: 'loc_perez_millan',
  LOC_EL_PARAISO: 'loc_el_paraiso',

  // --- Parajes (Rural Road Hubs) ---
  PARAJE_ZINO: 'paraje_zino',
  PARAJE_MUTTI: 'paraje_mutti',
  PARAJE_EL_JUPITER: 'paraje_el_jupiter',
  PARAJE_LAS_BAHAMAS: 'paraje_las_bahamas',
  PARAJE_TONELERO: 'paraje_paso_tonelero',
} as const;

interface RawSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  modality: LogisticsModality;
  roadTier?: RoadTier;
  railLine?: 'mitre' | 'belgrano' | 'spur';
  polylineId: string;
}

interface PoiAttachment {
  id: string;
  label: string;
  kind: GraphNodeKind;
  modality: LogisticsModality;
  worldX: number;
  worldZ: number;
  anchorId?: AnchorId;
  localityId?: string;
  railLine?: 'mitre' | 'belgrano' | 'spur';
  /** If true, place node on a shoulder offset toward (worldX, worldZ) from nearest segment. */
  isShoulderBay?: boolean;
  minShoulderOffset?: number;
  maxShoulderOffset?: number;
}

const WELD_RADIUS = 0.42;
const TJUNCTION_TOLERANCE = 0.62;

function baseToWorld(bx: number, bz: number): [number, number] {
  return gridToWorld(baseToGrid(bx), baseToGrid(bz));
}

function getRoadSpeedMultiplier(tier: RoadTier, ruralRoadAvg: number): number {
  switch (tier) {
    case 'rn9':
      return 1.65;
    case 'rp51':
      return 1.28;
    case 'sec_paved':
      return 1.18;
    case 'player_road':
      return 1.12;
    case 'sec_087_08':
      return 0.96;
    case 'bay_link':
      return 0.85;
    case 'dirt': {
      const roadNorm = clamp(ruralRoadAvg, 15, 100) / 100;
      return 0.4 + roadNorm * 0.38;
    }
  }
}

function projectPointToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): {t: number; x: number; z: number; dist: number} {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  const t =
    lenSq > 1e-8 ? clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1) : 0;
  const x = ax + dx * t;
  const z = az + dz * t;
  return {t, x, z, dist: Math.hypot(px - x, pz - z)};
}

function segmentIntersection(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number,
): {t: number; u: number} | null {
  const rx = bx - ax;
  const rz = bz - az;
  const sx = dx - cx;
  const sz = dz - cz;
  const denom = rx * sz - rz * sx;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = cx - ax;
  const qpz = cz - az;
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * rz - qpz * rx) / denom;
  if (t >= -0.002 && t <= 1.002 && u >= -0.002 && u <= 1.002) {
    return {t: clamp(t, 0, 1), u: clamp(u, 0, 1)};
  }
  return null;
}

/**
 * Computes a fast, allocation-free signature of player-built transport tiles
 * (`road`, `rail_spur`, `river_dock`) so the graph rebuilds ONLY when player
 * infrastructure actually changes.
 */
export function computeInfraSignature(tiles: TileData[]): string {
  let count = 0;
  let hash1 = 2166136261;
  let hash2 = 5381;
  for (let i = 0; i < tiles.length; i++) {
    const b = tiles[i].building;
    if (!b) continue;
    const k = b.kind;
    if (k === 'road' || k === 'rail_spur' || k === 'river_dock') {
      const code = k === 'road' ? 1 : k === 'rail_spur' ? 2 : 3;
      const val = (i << 2) | code;
      hash1 = Math.imul(hash1 ^ val, 16777619) >>> 0;
      hash2 = ((hash2 << 5) + hash2 + val) >>> 0;
      count++;
    }
  }
  return `${count}:${hash1.toString(36)}:${hash2.toString(36)}`;
}

/**
 * Updates dirt road edge weights in-place when `simState.ruralRoadAvg` shifts,
 * avoiding unnecessary full graph rebuilds.
 */
export function updateGraphRoadWeights(
  graph: LogisticsGraph,
  ruralRoadAvg: number,
): void {
  const clamped = clamp(ruralRoadAvg, 15, 100);
  graph.ruralRoadAvg = clamped;
  const dirtSpeed = getRoadSpeedMultiplier('dirt', clamped);
  for (let i = 0; i < graph.edges.length; i++) {
    const e = graph.edges[i];
    if (e.roadTier === 'dirt') {
      e.weight = e.lengthWorld / dirtSpeed;
    }
  }
}

/**
 * Builds the complete multi-modal navigable logistics graph from:
 * - TRUNK_ROAD_POLYLINES (auto-split at real intersections & T-junctions)
 * - TRUNK_RAIL_POLYLINES (FC Mitre + FC Belgrano)
 * - Paraná Hidrovía water channel + Islas Lechiguanas crossing
 * - Coastal air telemetry corridor
 * - External map-border portals, 11 anchor loading bays, localities & parajes
 * - Player-built `road`, `rail_spur`, and `river_dock` tiles
 */
export function buildLogisticsGraph(
  simState: RamalloSimState,
  revision = 1,
): LogisticsGraph {
  const ruralRoadAvg = clamp(simState.ruralRoadAvg ?? 65, 15, 100);
  const nodes = new Map<string, LogisticsGraphNode>();
  const adjacency = new Map<string, LogisticsGraphEdge[]>();
  const edges: LogisticsGraphEdge[] = [];
  const portalIdsByModality: Record<LogisticsModality, string[]> = {
    road: [],
    rail: [],
    water: [],
    air: [],
  };
  const anchorBayByAnchor: Partial<Record<AnchorId, string>> = {};
  const playerDockNodeIds: string[] = [];
  const playerRoadNodeIds: string[] = [];
  const playerRailNodeIds: string[] = [];

  let edgeSeq = 0;
  let junctionSeq = 0;

  const registerNode = (node: LogisticsGraphNode): LogisticsGraphNode => {
    const existing = nodes.get(node.id);
    if (existing) return existing;
    nodes.set(node.id, node);
    adjacency.set(node.id, []);
    if (node.kind === 'portal') {
      portalIdsByModality[node.modality].push(node.id);
    }
    if (node.kind === 'anchor_bay' && node.anchorId && !anchorBayByAnchor[node.anchorId]) {
      anchorBayByAnchor[node.anchorId] = node.id;
    }
    return node;
  };

  const addBidirectionalEdge = (
    fromId: string,
    toId: string,
    modality: LogisticsModality,
    roadTier?: RoadTier,
    extraPenalty = 0,
  ) => {
    if (fromId === toId) return;
    const a = nodes.get(fromId);
    const b = nodes.get(toId);
    if (!a || !b) return;
    const adjA = adjacency.get(fromId);
    if (adjA) {
      for (let i = 0; i < adjA.length; i++) {
        if (adjA[i].to === toId && adjA[i].modality === modality) {
          return;
        }
      }
    }
    const len = Math.max(0.05, Math.hypot(b.worldX - a.worldX, b.worldZ - a.worldZ));
    const speedMult =
      modality === 'road' && roadTier
        ? getRoadSpeedMultiplier(roadTier, ruralRoadAvg)
        : 1.0;
    const baseWeight = len / speedMult + extraPenalty;
    const forward: LogisticsGraphEdge = {
      id: `e_${edgeSeq++}`,
      from: fromId,
      to: toId,
      modality,
      lengthWorld: len,
      baseWeight,
      weight: baseWeight,
      roadTier,
    };
    const reverse: LogisticsGraphEdge = {
      id: `e_${edgeSeq++}`,
      from: toId,
      to: fromId,
      modality,
      lengthWorld: len,
      baseWeight,
      weight: baseWeight,
      roadTier,
    };
    edges.push(forward, reverse);
    adjacency.get(fromId)!.push(forward);
    adjacency.get(toId)!.push(reverse);
  };

  // =========================================================================
  // 1. COLLECT PLAYER INFRASTRUCTURE TILES
  // =========================================================================
  const playerRoadTiles: TileData[] = [];
  const playerRailTiles: TileData[] = [];
  const playerDockTiles: TileData[] = [];
  for (let i = 0; i < simState.tiles.length; i++) {
    const t = simState.tiles[i];
    const b = t.building;
    if (!b) continue;
    if (b.kind === 'road') playerRoadTiles.push(t);
    else if (b.kind === 'rail_spur') playerRailTiles.push(t);
    else if (b.kind === 'river_dock') playerDockTiles.push(t);
  }

  // =========================================================================
  // 2. DEFINE NAMED ROAD & RAIL POIs (Portals, Localities, Parajes, 11 Anchors)
  // =========================================================================
  const anchorLookup = new Map<AnchorId, {gx: number; gz: number; name: string}>();
  for (const a of MODULAR_ANCHORS) {
    anchorLookup.set(a.id, {gx: a.gx, gz: a.gz, name: a.shortName});
  }
  const anchorWorld = (id: AnchorId, fallbackBase: [number, number]): [number, number] => {
    const a = anchorLookup.get(id);
    if (!a) return baseToWorld(fallbackBase[0], fallbackBase[1]);
    return gridToWorld(a.gx, a.gz);
  };

  const roadPois: PoiAttachment[] = [
    // External road portals
    {
      id: LOGISTICS_NODES.PORTAL_RN9_SAN_NICOLAS,
      label: 'San Nicolás (RN 9 Norte)',
      kind: 'portal',
      modality: 'road',
      worldX: baseToWorld(-0.5, 5.84)[0],
      worldZ: baseToWorld(-0.5, 5.84)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_RN9_SAN_PEDRO,
      label: 'San Pedro (RN 9 Sur)',
      kind: 'portal',
      modality: 'road',
      worldX: baseToWorld(78.92, 83.5)[0],
      worldZ: baseToWorld(78.92, 83.5)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_RP51_ARRECIFES,
      label: 'Arrecifes / Pergamino (RP 51)',
      kind: 'portal',
      modality: 'road',
      worldX: baseToWorld(21, 69)[0],
      worldZ: baseToWorld(21, 69)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_087_SAN_PEDRO_SUR,
      label: 'San Pedro / Sur (Camino 087-08)',
      kind: 'portal',
      modality: 'road',
      worldX: baseToWorld(56.5, 74.8)[0],
      worldZ: baseToWorld(56.5, 74.8)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_SN_COSTA,
      label: 'San Nicolás (Puente A° Ramallo)',
      kind: 'portal',
      modality: 'road',
      worldX: baseToWorld(24, 10)[0],
      worldZ: baseToWorld(24, 10)[1],
    },

    // Localities (on-road centers)
    {
      id: LOGISTICS_NODES.LOC_RAMALLO,
      label: 'Ramallo Cabecera',
      kind: 'locality',
      modality: 'road',
      localityId: 'ramallo',
      worldX: baseToWorld(53.5, 37.5)[0],
      worldZ: baseToWorld(53.5, 37.5)[1],
    },
    {
      id: LOGISTICS_NODES.LOC_VILLA_RAMALLO,
      label: 'Villa Ramallo',
      kind: 'locality',
      modality: 'road',
      localityId: 'villa_ramallo',
      worldX: baseToWorld(42.4, 35.0)[0],
      worldZ: baseToWorld(42.4, 35.0)[1],
    },
    {
      id: LOGISTICS_NODES.LOC_SAVIO,
      label: 'Villa del Norte (Savio)',
      kind: 'locality',
      modality: 'road',
      localityId: 'villa_norte',
      worldX: baseToWorld(27.93, 20.85)[0],
      worldZ: baseToWorld(27.93, 20.85)[1],
    },
    {
      id: LOGISTICS_NODES.LOC_PEREZ_MILLAN,
      label: 'Pérez Millán',
      kind: 'locality',
      modality: 'road',
      localityId: 'perez_millan',
      worldX: baseToWorld(38.2, 64.8)[0],
      worldZ: baseToWorld(38.2, 64.8)[1],
    },
    {
      id: LOGISTICS_NODES.LOC_EL_PARAISO,
      label: 'El Paraíso',
      kind: 'locality',
      modality: 'road',
      localityId: 'el_paraiso',
      worldX: baseToWorld(58.75, 49.75)[0],
      worldZ: baseToWorld(58.75, 49.75)[1],
    },

    // Rural parajes
    {
      id: LOGISTICS_NODES.PARAJE_ZINO,
      label: 'Paraje Zino',
      kind: 'paraje',
      modality: 'road',
      localityId: 'paraje_zino',
      worldX: baseToWorld(31, 50)[0],
      worldZ: baseToWorld(31, 50)[1],
    },
    {
      id: LOGISTICS_NODES.PARAJE_MUTTI,
      label: 'Paraje Mutti',
      kind: 'paraje',
      modality: 'road',
      localityId: 'paraje_mutti',
      worldX: baseToWorld(13.5, 36)[0],
      worldZ: baseToWorld(13.5, 36)[1],
    },
    {
      id: LOGISTICS_NODES.PARAJE_EL_JUPITER,
      label: 'Paraje El Júpiter',
      kind: 'paraje',
      modality: 'road',
      localityId: 'el_jupiter',
      worldX: baseToWorld(42.6, 56.8)[0],
      worldZ: baseToWorld(42.6, 56.8)[1],
    },
    {
      id: LOGISTICS_NODES.PARAJE_LAS_BAHAMAS,
      label: 'Paraje Las Bahamas',
      kind: 'paraje',
      modality: 'road',
      localityId: 'las_bahamas',
      worldX: baseToWorld(55.0, 60.1)[0],
      worldZ: baseToWorld(55.0, 60.1)[1],
    },
    {
      id: LOGISTICS_NODES.PARAJE_TONELERO,
      label: 'Paso El Tonelero',
      kind: 'paraje',
      modality: 'road',
      localityId: 'paso_tonelero',
      worldX: baseToWorld(39.5, 24.0)[0],
      worldZ: baseToWorld(39.5, 24.0)[1],
    },

    // All 11 Anchor Loading Bays (placed on clean shoulder offsets next to each entity)
    {
      id: LOGISTICS_NODES.BAY_COMIRSA,
      label: 'Dársena COMIRSA 500 kV',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'lm_ind_park',
      worldX: anchorWorld('lm_ind_park', [29, 15.5])[0],
      worldZ: anchorWorld('lm_ind_park', [29, 15.5])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.9,
      maxShoulderOffset: 1.7,
    },
    {
      id: LOGISTICS_NODES.BAY_TERNIUM,
      label: 'Playa Carga Acería Ternium',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'lm_steelworks',
      worldX: anchorWorld('lm_steelworks', [33, 14])[0],
      worldZ: anchorWorld('lm_steelworks', [33, 14])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.85,
      maxShoulderOffset: 1.5,
    },
    {
      id: LOGISTICS_NODES.BAY_BUNGE_ROAD,
      label: 'Playa Camiones Puerto Bunge',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'lm_grain_port',
      worldX: anchorWorld('lm_grain_port', [51.5, 26.5])[0],
      worldZ: anchorWorld('lm_grain_port', [51.5, 26.5])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.7,
      maxShoulderOffset: 1.25,
    },
    {
      id: LOGISTICS_NODES.BAY_FIPLASTO,
      label: 'Playa Rollizos Maderera Fiplasto',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'lm_wood_plant',
      worldX: anchorWorld('lm_wood_plant', [53, 32])[0],
      worldZ: anchorWorld('lm_wood_plant', [53, 32])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.95,
      maxShoulderOffset: 1.85,
    },
    {
      id: LOGISTICS_NODES.BAY_ARREBEEF,
      label: 'Andén Frigorífico ArreBeef',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'lm_meat_biogas',
      worldX: anchorWorld('lm_meat_biogas', [41, 64])[0],
      worldZ: anchorWorld('lm_meat_biogas', [41, 64])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.85,
      maxShoulderOffset: 1.65,
    },
    {
      id: LOGISTICS_NODES.BAY_COOPERATIVA,
      label: 'Dársena Silos Cooperativa Agraria',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'lm_coop_silos',
      worldX: anchorWorld('lm_coop_silos', [38, 34])[0],
      worldZ: anchorWorld('lm_coop_silos', [38, 34])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.95,
      maxShoulderOffset: 1.9,
    },
    {
      id: LOGISTICS_NODES.BAY_COOSPRAL,
      label: 'Planta COOSPRAL Agua',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'coospral_water',
      worldX: anchorWorld('coospral_water', [54, 35])[0],
      worldZ: anchorWorld('coospral_water', [54, 35])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.9,
      maxShoulderOffset: 1.65,
    },
    {
      id: LOGISTICS_NODES.BAY_EEST,
      label: 'Campus EEST / UTN Villa Ramallo',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'eest_campus',
      worldX: baseToWorld(41.5, 36.2)[0],
      worldZ: baseToWorld(41.5, 36.2)[1],
      isShoulderBay: true,
      minShoulderOffset: 0.85,
      maxShoulderOffset: 1.45,
    },
    {
      id: LOGISTICS_NODES.BAY_CIVIC_HEALTH,
      label: 'Hospital Gomendio & Palacio Municipal',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'civic_health',
      worldX: baseToWorld(53.0, 34.4)[0],
      worldZ: baseToWorld(53.0, 34.4)[1],
      isShoulderBay: true,
      minShoulderOffset: 0.9,
      maxShoulderOffset: 1.65,
    },
    {
      id: LOGISTICS_NODES.BAY_RAIL_PLAZA,
      label: 'Playa Transferencia Estación VR',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'rail_network',
      worldX: baseToWorld(43.2, 34.4)[0],
      worldZ: baseToWorld(43.2, 34.4)[1],
      isShoulderBay: true,
      minShoulderOffset: 0.75,
      maxShoulderOffset: 1.35,
    },
    {
      id: LOGISTICS_NODES.BAY_GEOPARK_TONELERO,
      label: 'Acceso Geoparque Paso El Tonelero',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'geopark_thermal',
      worldX: anchorWorld('geopark_thermal', [40.5, 17.5])[0],
      worldZ: anchorWorld('geopark_thermal', [40.5, 17.5])[1],
      isShoulderBay: true,
      minShoulderOffset: 0.95,
      maxShoulderOffset: 1.85,
    },
    {
      id: LOGISTICS_NODES.BAY_TERMAS,
      label: 'Parador Termas & Geoparque Sur',
      kind: 'anchor_bay',
      modality: 'road',
      anchorId: 'geopark_thermal',
      worldX: baseToWorld(57.8, 47.4)[0],
      worldZ: baseToWorld(57.8, 47.4)[1],
      isShoulderBay: true,
      minShoulderOffset: 0.85,
      maxShoulderOffset: 1.55,
    },
  ];

  // =========================================================================
  // 3. BUILD ROAD SUBGRAPH FROM TRUNK_ROAD_POLYLINES WITH AUTO-INTERSECTIONS
  // =========================================================================
  const roadSegs: RawSegment[] = [];
  for (const poly of TRUNK_ROAD_POLYLINES) {
    for (let i = 0; i < poly.points.length - 1; i++) {
      const [ax, az] = gridToWorld(poly.points[i][0], poly.points[i][1]);
      const [bx, bz] = gridToWorld(poly.points[i + 1][0], poly.points[i + 1][1]);
      if (Math.hypot(bx - ax, bz - az) < 0.05) continue;
      roadSegs.push({
        ax,
        az,
        bx,
        bz,
        modality: 'road',
        roadTier: poly.kind,
        polylineId: poly.id,
      });
    }
  }

  const roadSplits: number[][] = roadSegs.map(() => [0, 1]);
  // Store T-junction bridges needed when endpoint distance is between WELD_RADIUS and TJUNCTION_TOLERANCE
  const tJunctionPairs: Array<{x1: number; z1: number; x2: number; z2: number; tier: RoadTier}> = [];

  for (let i = 0; i < roadSegs.length; i++) {
    const sA = roadSegs[i];
    for (let j = i + 1; j < roadSegs.length; j++) {
      const sB = roadSegs[j];
      const hit = segmentIntersection(
        sA.ax,
        sA.az,
        sA.bx,
        sA.bz,
        sB.ax,
        sB.az,
        sB.bx,
        sB.bz,
      );
      if (hit) {
        roadSplits[i].push(hit.t);
        roadSplits[j].push(hit.u);
      }

      // Check T-junctions: endpoints of sB near interior of sA
      const pB0 = projectPointToSegment(sB.ax, sB.az, sA.ax, sA.az, sA.bx, sA.bz);
      if (pB0.dist <= TJUNCTION_TOLERANCE) {
        roadSplits[i].push(pB0.t);
        if (pB0.dist > WELD_RADIUS * 0.85) {
          tJunctionPairs.push({
            x1: sB.ax,
            z1: sB.az,
            x2: pB0.x,
            z2: pB0.z,
            tier: sB.roadTier ?? 'sec_paved',
          });
        }
      }
      const pB1 = projectPointToSegment(sB.bx, sB.bz, sA.ax, sA.az, sA.bx, sA.bz);
      if (pB1.dist <= TJUNCTION_TOLERANCE) {
        roadSplits[i].push(pB1.t);
        if (pB1.dist > WELD_RADIUS * 0.85) {
          tJunctionPairs.push({
            x1: sB.bx,
            z1: sB.bz,
            x2: pB1.x,
            z2: pB1.z,
            tier: sB.roadTier ?? 'sec_paved',
          });
        }
      }
      // Symmetrically: endpoints of sA near interior of sB
      const pA0 = projectPointToSegment(sA.ax, sA.az, sB.ax, sB.az, sB.bx, sB.bz);
      if (pA0.dist <= TJUNCTION_TOLERANCE) {
        roadSplits[j].push(pA0.t);
        if (pA0.dist > WELD_RADIUS * 0.85) {
          tJunctionPairs.push({
            x1: sA.ax,
            z1: sA.az,
            x2: pA0.x,
            z2: pA0.z,
            tier: sA.roadTier ?? 'sec_paved',
          });
        }
      }
      const pA1 = projectPointToSegment(sA.bx, sA.bz, sB.ax, sB.az, sB.bx, sB.bz);
      if (pA1.dist <= TJUNCTION_TOLERANCE) {
        roadSplits[j].push(pA1.t);
        if (pA1.dist > WELD_RADIUS * 0.85) {
          tJunctionPairs.push({
            x1: sA.bx,
            z1: sA.bz,
            x2: pA1.x,
            z2: pA1.z,
            tier: sA.roadTier ?? 'sec_paved',
          });
        }
      }
    }
  }

  // Project POIs onto their nearest trunk road segment so attachments land squarely on the road
  interface PoiRoadProjection {
    poi: PoiAttachment;
    segIdx: number;
    snapX: number;
    snapZ: number;
    dist: number;
  }
  const roadPoiProjections: PoiRoadProjection[] = [];
  for (const poi of roadPois) {
    let bestIdx = 0;
    let bestProj = projectPointToSegment(
      poi.worldX,
      poi.worldZ,
      roadSegs[0].ax,
      roadSegs[0].az,
      roadSegs[0].bx,
      roadSegs[0].bz,
    );
    for (let i = 1; i < roadSegs.length; i++) {
      const s = roadSegs[i];
      const p = projectPointToSegment(poi.worldX, poi.worldZ, s.ax, s.az, s.bx, s.bz);
      if (p.dist < bestProj.dist) {
        bestProj = p;
        bestIdx = i;
      }
    }
    roadSplits[bestIdx].push(bestProj.t);
    roadPoiProjections.push({
      poi,
      segIdx: bestIdx,
      snapX: bestProj.x,
      snapZ: bestProj.z,
      dist: bestProj.dist,
    });
  }

  // Project boundary player road tiles onto trunk segments if adjacent (within 2.1 * TILE_WORLD_SIZE)
  const playerRoadSnapThreshold = TILE_WORLD_SIZE * 2.5;
  const playerRoadTrunkSnaps: Array<{
    tile: TileData;
    wx: number;
    wz: number;
    snapX: number;
    snapZ: number;
  }> = [];
  for (const tile of playerRoadTiles) {
    const [wx, wz] = gridToWorld(tile.gx, tile.gz);
    let bestIdx = -1;
    let bestDist = playerRoadSnapThreshold;
    let bestT = 0;
    let bestX = wx;
    let bestZ = wz;
    for (let i = 0; i < roadSegs.length; i++) {
      const s = roadSegs[i];
      const p = projectPointToSegment(wx, wz, s.ax, s.az, s.bx, s.bz);
      if (p.dist < bestDist) {
        bestDist = p.dist;
        bestIdx = i;
        bestT = p.t;
        bestX = p.x;
        bestZ = p.z;
      }
    }
    if (bestIdx >= 0) {
      roadSplits[bestIdx].push(bestT);
      playerRoadTrunkSnaps.push({tile, wx, wz, snapX: bestX, snapZ: bestZ});
    }
  }

  // Weld road vertices and emit split road edges
  const roadVertexPool: LogisticsGraphNode[] = [];
  const getOrCreateRoadVertex = (wx: number, wz: number): LogisticsGraphNode => {
    let best: LogisticsGraphNode | null = null;
    let bestDist = WELD_RADIUS;
    for (let i = 0; i < roadVertexPool.length; i++) {
      const n = roadVertexPool[i];
      const d = Math.hypot(n.worldX - wx, n.worldZ - wz);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    if (best) return best;
    const node = registerNode({
      id: `road_j_${junctionSeq++}`,
      label: 'Intersección Vial',
      modality: 'road',
      kind: 'junction',
      worldX: wx,
      worldZ: wz,
    });
    roadVertexPool.push(node);
    return node;
  };

  for (let i = 0; i < roadSegs.length; i++) {
    const s = roadSegs[i];
    const ts = roadSplits[i].sort((a, b) => a - b);
    const dedupTs: number[] = [ts[0]];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - dedupTs[dedupTs.length - 1] > 1e-3) {
        dedupTs.push(ts[k]);
      }
    }
    for (let k = 0; k < dedupTs.length - 1; k++) {
      const t0 = dedupTs[k];
      const t1 = dedupTs[k + 1];
      const n0 = getOrCreateRoadVertex(
        s.ax + (s.bx - s.ax) * t0,
        s.az + (s.bz - s.az) * t0,
      );
      const n1 = getOrCreateRoadVertex(
        s.ax + (s.bx - s.ax) * t1,
        s.az + (s.bz - s.az) * t1,
      );
      addBidirectionalEdge(n0.id, n1.id, 'road', s.roadTier ?? 'sec_paved');
    }
  }

  // Ensure T-junction connectors with distance in (WELD_RADIUS, TJUNCTION_TOLERANCE] are linked
  for (const tj of tJunctionPairs) {
    const n1 = getOrCreateRoadVertex(tj.x1, tj.z1);
    const n2 = getOrCreateRoadVertex(tj.x2, tj.z2);
    addBidirectionalEdge(n1.id, n2.id, 'road', tj.tier);
  }

  // Attach named road POIs (portals, localities, parajes, and anchor bays with shoulder offsets)
  for (const proj of roadPoiProjections) {
    const {poi, snapX, snapZ, dist} = proj;
    const trunkNode = getOrCreateRoadVertex(snapX, snapZ);

    if (poi.isShoulderBay) {
      // Place bay visibly off the road centerline toward the real entity coordinates
      let bayX = snapX;
      let bayZ = snapZ;
      const minOff = poi.minShoulderOffset ?? 0.85;
      const maxOff = poi.maxShoulderOffset ?? 1.7;
      if (dist > 0.05) {
        const dirX = (poi.worldX - snapX) / dist;
        const dirZ = (poi.worldZ - snapZ) / dist;
        const offset = clamp(dist * 0.65, minOff, maxOff);
        bayX = snapX + dirX * offset;
        bayZ = snapZ + dirZ * offset;
      } else {
        bayX = snapX + minOff;
      }
      registerNode({
        id: poi.id,
        label: poi.label,
        modality: 'road',
        kind: 'anchor_bay',
        worldX: bayX,
        worldZ: bayZ,
        anchorId: poi.anchorId,
        localityId: poi.localityId,
      });
      addBidirectionalEdge(poi.id, trunkNode.id, 'road', 'bay_link', 0.25);
    } else {
      // Portal, locality, or paraje hub sits cleanly on the road junction
      registerNode({
        id: poi.id,
        label: poi.label,
        modality: 'road',
        kind: poi.kind,
        worldX: dist <= 0.85 ? snapX : poi.worldX,
        worldZ: dist <= 0.85 ? snapZ : poi.worldZ,
        anchorId: poi.anchorId,
        localityId: poi.localityId,
      });
      addBidirectionalEdge(
        poi.id,
        trunkNode.id,
        'road',
        poi.kind === 'portal' ? 'rn9' : 'sec_paved',
      );
    }
  }

  // Connect player-built road tiles into the road graph (8-way adjacent + trunk snaps)
  if (playerRoadTiles.length > 0) {
    const roadTileMap = new Map<number, string>();
    for (const tile of playerRoadTiles) {
      const [wx, wz] = gridToWorld(tile.gx, tile.gz);
      const id = `player_road_${tile.gx}_${tile.gz}`;
      registerNode({
        id,
        label: `Camino Municipal (${tile.gx},${tile.gz})`,
        modality: 'road',
        kind: 'player_infra',
        worldX: wx,
        worldZ: wz,
      });
      roadTileMap.set(tile.gz * GRID_SIZE + tile.gx, id);
      playerRoadNodeIds.push(id);
    }

    const dirs: ReadonlyArray<[number, number]> = [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ];
    for (const tile of playerRoadTiles) {
      const idA = roadTileMap.get(tile.gz * GRID_SIZE + tile.gx)!;
      for (const [dx, dz] of dirs) {
        const nx = tile.gx + dx;
        const nz = tile.gz + dz;
        if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE) continue;
        const idB = roadTileMap.get(nz * GRID_SIZE + nx);
        if (idB) {
          addBidirectionalEdge(idA, idB, 'road', 'player_road');
        }
      }
    }

    for (const snap of playerRoadTrunkSnaps) {
      const idA = roadTileMap.get(snap.tile.gz * GRID_SIZE + snap.tile.gx);
      if (!idA) continue;
      const trunkNode = getOrCreateRoadVertex(snap.snapX, snap.snapZ);
      addBidirectionalEdge(idA, trunkNode.id, 'road', 'player_road');
    }
  }

  // =========================================================================
  // 4. BUILD RAIL SUBGRAPH (FC MITRE + FC BELGRANO + PLAYER RAIL SPURS)
  // =========================================================================
  const railSegs: RawSegment[] = [];
  for (const poly of TRUNK_RAIL_POLYLINES) {
    for (let i = 0; i < poly.points.length - 1; i++) {
      const [ax, az] = gridToWorld(poly.points[i][0], poly.points[i][1]);
      const [bx, bz] = gridToWorld(poly.points[i + 1][0], poly.points[i + 1][1]);
      if (Math.hypot(bx - ax, bz - az) < 0.05) continue;
      railSegs.push({
        ax,
        az,
        bx,
        bz,
        modality: 'rail',
        railLine: poly.kind,
        polylineId: poly.id,
      });
    }
  }

  const railPois: PoiAttachment[] = [
    {
      id: LOGISTICS_NODES.PORTAL_MITRE_SAN_NICOLAS,
      label: 'San Nicolás (FC Mitre Norte)',
      kind: 'portal',
      modality: 'rail',
      railLine: 'mitre',
      worldX: baseToWorld(19.9, 13.0)[0],
      worldZ: baseToWorld(19.9, 13.0)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_MITRE_SAN_PEDRO,
      label: 'San Pedro (FC Mitre Sur)',
      kind: 'portal',
      modality: 'rail',
      railLine: 'mitre',
      worldX: baseToWorld(64.9, 57.0)[0],
      worldZ: baseToWorld(64.9, 57.0)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_BELGRANO_PERGAMINO,
      label: 'Pergamino (FC Belgrano Oeste)',
      kind: 'portal',
      modality: 'rail',
      railLine: 'belgrano',
      worldX: baseToWorld(3.6, 34.1)[0],
      worldZ: baseToWorld(3.6, 34.1)[1],
    },
    {
      id: LOGISTICS_NODES.PORTAL_BELGRANO_SUR,
      label: 'Santa Lucía / Sur (FC Belgrano)',
      kind: 'portal',
      modality: 'rail',
      railLine: 'belgrano',
      worldX: baseToWorld(46.9, 75.5)[0],
      worldZ: baseToWorld(46.9, 75.5)[1],
    },
    {
      id: LOGISTICS_NODES.RAIL_SAVIO,
      label: 'Estación FC Savio',
      kind: 'locality',
      modality: 'rail',
      railLine: 'mitre',
      localityId: 'villa_norte',
      worldX: baseToWorld(28.9, 21.8)[0],
      worldZ: baseToWorld(28.9, 21.8)[1],
    },
    {
      id: LOGISTICS_NODES.RAIL_VILLA_RAMALLO,
      label: 'Estación FC Villa Ramallo',
      kind: 'locality',
      modality: 'rail',
      railLine: 'mitre',
      anchorId: 'rail_network',
      localityId: 'villa_ramallo',
      worldX: baseToWorld(42.4, 35.0)[0],
      worldZ: baseToWorld(42.4, 35.0)[1],
    },
    {
      id: LOGISTICS_NODES.RAIL_EL_PARAISO,
      label: 'Estación FC El Paraíso',
      kind: 'locality',
      modality: 'rail',
      railLine: 'mitre',
      localityId: 'el_paraiso',
      worldX: baseToWorld(58.1, 50.4)[0],
      worldZ: baseToWorld(58.1, 50.4)[1],
    },
    {
      id: LOGISTICS_NODES.RAIL_PEREZ_MILLAN,
      label: 'Estación FC Pérez Millán',
      kind: 'locality',
      modality: 'rail',
      railLine: 'belgrano',
      anchorId: 'rail_network',
      localityId: 'perez_millan',
      worldX: baseToWorld(37.0, 66.0)[0],
      worldZ: baseToWorld(37.0, 66.0)[1],
    },
  ];

  const railSplits: number[][] = railSegs.map(() => [0, 1]);
  const railPoiProjs: Array<{poi: PoiAttachment; snapX: number; snapZ: number}> = [];
  for (const poi of railPois) {
    let bestIdx = -1;
    let bestProj: {t: number; x: number; z: number; dist: number} | null = null;
    for (let i = 0; i < railSegs.length; i++) {
      const s = railSegs[i];
      if (poi.railLine && s.railLine && poi.railLine !== s.railLine) continue;
      const p = projectPointToSegment(poi.worldX, poi.worldZ, s.ax, s.az, s.bx, s.bz);
      if (!bestProj || p.dist < bestProj.dist) {
        bestProj = p;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && bestProj) {
      railSplits[bestIdx].push(bestProj.t);
      railPoiProjs.push({poi, snapX: bestProj.x, snapZ: bestProj.z});
    }
  }

  // Project player-built rail spurs onto trunk rail segments
  const playerRailSnapThreshold = TILE_WORLD_SIZE * 4.0;
  const playerRailSnaps: Array<{
    tile: TileData;
    snapX: number;
    snapZ: number;
    railLine: 'mitre' | 'belgrano' | 'spur';
  }> = [];
  for (const tile of playerRailTiles) {
    const [wx, wz] = gridToWorld(tile.gx, tile.gz);
    let bestIdx = -1;
    let bestDist = playerRailSnapThreshold;
    let bestT = 0;
    let bestX = wx;
    let bestZ = wz;
    for (let i = 0; i < railSegs.length; i++) {
      const s = railSegs[i];
      const p = projectPointToSegment(wx, wz, s.ax, s.az, s.bx, s.bz);
      if (p.dist < bestDist) {
        bestDist = p.dist;
        bestIdx = i;
        bestT = p.t;
        bestX = p.x;
        bestZ = p.z;
      }
    }
    if (bestIdx >= 0) {
      railSplits[bestIdx].push(bestT);
      playerRailSnaps.push({
        tile,
        snapX: bestX,
        snapZ: bestZ,
        railLine: railSegs[bestIdx].railLine ?? 'spur',
      });
    }
  }

  const railVertexPool: LogisticsGraphNode[] = [];
  const getOrCreateRailVertex = (
    wx: number,
    wz: number,
    railLine?: 'mitre' | 'belgrano' | 'spur',
  ): LogisticsGraphNode => {
    let best: LogisticsGraphNode | null = null;
    let bestDist = WELD_RADIUS;
    for (let i = 0; i < railVertexPool.length; i++) {
      const n = railVertexPool[i];
      const d = Math.hypot(n.worldX - wx, n.worldZ - wz);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    if (best) return best;
    const node = registerNode({
      id: `rail_j_${junctionSeq++}`,
      label: 'Empalme Ferroviario',
      modality: 'rail',
      kind: 'junction',
      worldX: wx,
      worldZ: wz,
      railLine,
    });
    railVertexPool.push(node);
    return node;
  };

  for (let i = 0; i < railSegs.length; i++) {
    const s = railSegs[i];
    const ts = railSplits[i].sort((a, b) => a - b);
    const dedupTs: number[] = [ts[0]];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - dedupTs[dedupTs.length - 1] > 1e-3) {
        dedupTs.push(ts[k]);
      }
    }
    for (let k = 0; k < dedupTs.length - 1; k++) {
      const t0 = dedupTs[k];
      const t1 = dedupTs[k + 1];
      const n0 = getOrCreateRailVertex(
        s.ax + (s.bx - s.ax) * t0,
        s.az + (s.bz - s.az) * t0,
        s.railLine,
      );
      const n1 = getOrCreateRailVertex(
        s.ax + (s.bx - s.ax) * t1,
        s.az + (s.bz - s.az) * t1,
        s.railLine,
      );
      addBidirectionalEdge(n0.id, n1.id, 'rail');
    }
  }

  for (const {poi, snapX, snapZ} of railPoiProjs) {
    const trackNode = getOrCreateRailVertex(snapX, snapZ, poi.railLine);
    registerNode({
      id: poi.id,
      label: poi.label,
      modality: 'rail',
      kind: poi.kind,
      worldX: snapX,
      worldZ: snapZ,
      anchorId: poi.anchorId,
      localityId: poi.localityId,
      railLine: poi.railLine,
    });
    addBidirectionalEdge(poi.id, trackNode.id, 'rail');
  }

  if (playerRailTiles.length > 0) {
    const railTileMap = new Map<number, string>();
    for (const tile of playerRailTiles) {
      const [wx, wz] = gridToWorld(tile.gx, tile.gz);
      const id = `player_rail_${tile.gx}_${tile.gz}`;
      registerNode({
        id,
        label: `Desvío Ferroviario (${tile.gx},${tile.gz})`,
        modality: 'rail',
        kind: 'player_infra',
        worldX: wx,
        worldZ: wz,
        railLine: 'spur',
      });
      railTileMap.set(tile.gz * GRID_SIZE + tile.gx, id);
      playerRailNodeIds.push(id);
    }

    const dirs: ReadonlyArray<[number, number]> = [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ];
    for (const tile of playerRailTiles) {
      const idA = railTileMap.get(tile.gz * GRID_SIZE + tile.gx)!;
      for (const [dx, dz] of dirs) {
        const nx = tile.gx + dx;
        const nz = tile.gz + dz;
        if (nx < 0 || nx >= GRID_SIZE || nz < 0 || nz >= GRID_SIZE) continue;
        const idB = railTileMap.get(nz * GRID_SIZE + nx);
        if (idB) {
          addBidirectionalEdge(idA, idB, 'rail');
        }
      }
    }

    for (const snap of playerRailSnaps) {
      const idA = railTileMap.get(snap.tile.gz * GRID_SIZE + snap.tile.gx);
      if (!idA) continue;
      const trackNode = getOrCreateRailVertex(snap.snapX, snap.snapZ, snap.railLine);
      addBidirectionalEdge(idA, trackNode.id, 'rail');
    }
  }

  // =========================================================================
  // 5. BUILD WATER SUBGRAPH (PARANÁ HIDROVÍA + ISLAS LECHIGUANAS + RIVER DOCKS)
  // =========================================================================
  const waterWaypoints: Array<{
    id: string;
    label: string;
    kind: GraphNodeKind;
    base: [number, number];
    anchorId?: AnchorId;
  }> = [
    {
      id: LOGISTICS_NODES.PORTAL_HIDROVIA_NORTE,
      label: 'Hidrovía Norte (Rosario / Up-River)',
      kind: 'portal',
      base: [43.5, 8.0],
    },
    {
      id: 'water_chan_norte',
      label: 'Canal Paraná Norte (km 328)',
      kind: 'junction',
      base: [53.0, 17.5],
    },
    {
      id: 'water_chan_bunge',
      label: 'Rada Puerto Bunge (km 325)',
      kind: 'junction',
      base: [59.0, 23.5],
    },
    {
      id: 'water_chan_sur',
      label: 'Canal Paraná Sur (km 321)',
      kind: 'junction',
      base: [68.5, 33.0],
    },
    {
      id: LOGISTICS_NODES.PORTAL_HIDROVIA_SUR,
      label: 'Hidrovía Sur (Zárate / Atlántico)',
      kind: 'portal',
      base: [79.0, 43.5],
    },
    {
      id: LOGISTICS_NODES.WATER_BUNGE_BERTH,
      label: 'Muelle Fluvial Puerto Bunge',
      kind: 'anchor_bay',
      anchorId: 'lm_grain_port',
      base: [55.2, 23.2],
    },
    {
      id: LOGISTICS_NODES.WATER_RAMALLO_COAST,
      label: 'Embarcadero Ganadero Costa Ramallo',
      kind: 'locality',
      base: [51.0, 19.8],
    },
    {
      id: 'water_cruce_mid',
      label: 'Cruce Fluvial Lechiguanas',
      kind: 'junction',
      base: [56.8, 18.2],
    },
    {
      id: LOGISTICS_NODES.PORTAL_ISLAS_LECHIGUANAS,
      label: 'Islas de las Lechiguanas (Entre Ríos)',
      kind: 'portal',
      base: [64.5, 16.5],
    },
  ];

  const channelNodes: LogisticsGraphNode[] = [];
  for (const w of waterWaypoints) {
    const [wx, wz] = baseToWorld(w.base[0], w.base[1]);
    const n = registerNode({
      id: w.id,
      label: w.label,
      modality: 'water',
      kind: w.kind,
      worldX: wx,
      worldZ: wz,
      anchorId: w.anchorId,
    });
    if (w.kind === 'junction' || w.id === LOGISTICS_NODES.PORTAL_HIDROVIA_NORTE || w.id === LOGISTICS_NODES.PORTAL_HIDROVIA_SUR) {
      channelNodes.push(n);
    }
  }

  // Main Paraná shipping channel
  addBidirectionalEdge(LOGISTICS_NODES.PORTAL_HIDROVIA_NORTE, 'water_chan_norte', 'water');
  addBidirectionalEdge('water_chan_norte', 'water_chan_bunge', 'water');
  addBidirectionalEdge('water_chan_bunge', 'water_chan_sur', 'water');
  addBidirectionalEdge('water_chan_sur', LOGISTICS_NODES.PORTAL_HIDROVIA_SUR, 'water');
  // Puerto Bunge berth off main channel
  addBidirectionalEdge('water_chan_bunge', LOGISTICS_NODES.WATER_BUNGE_BERTH, 'water');
  addBidirectionalEdge('water_chan_norte', LOGISTICS_NODES.WATER_BUNGE_BERTH, 'water');
  // Islas Lechiguanas <-> Ramallo coast cattle barge crossing (also linked to channel)
  addBidirectionalEdge(LOGISTICS_NODES.WATER_RAMALLO_COAST, 'water_cruce_mid', 'water');
  addBidirectionalEdge('water_cruce_mid', LOGISTICS_NODES.PORTAL_ISLAS_LECHIGUANAS, 'water');
  addBidirectionalEdge('water_chan_norte', 'water_cruce_mid', 'water');

  // Player-built river docks (`river_dock`) connected offshore into the Paraná channel
  for (const tile of playerDockTiles) {
    const [wx, wz] = gridToWorld(tile.gx, tile.gz);
    // Offset slightly NE into open Paraná water so vessels berth cleanly beside the pier
    const offshoreX = wx + 2.0;
    const offshoreZ = wz - 2.0;
    const id = `player_dock_${tile.gx}_${tile.gz}`;
    registerNode({
      id,
      label: `Muelle Fluvial (${tile.gx},${tile.gz})`,
      modality: 'water',
      kind: 'player_infra',
      worldX: offshoreX,
      worldZ: offshoreZ,
    });
    playerDockNodeIds.push(id);

    let bestChan = channelNodes[0];
    let bestDist = Infinity;
    for (const ch of channelNodes) {
      const d = Math.hypot(ch.worldX - offshoreX, ch.worldZ - offshoreZ);
      if (d < bestDist) {
        bestDist = d;
        bestChan = ch;
      }
    }
    if (bestChan) {
      addBidirectionalEdge(id, bestChan.id, 'water');
    }
  }

  // =========================================================================
  // 6. BUILD AIR CORRIDOR SUBGRAPH (PUERTO BUNGE, RAMALLO, TONELERO, COMIRSA)
  // =========================================================================
  const airPads: Array<{
    id: string;
    label: string;
    base: [number, number];
    anchorId?: AnchorId;
  }> = [
    {
      id: LOGISTICS_NODES.AIR_BUNGE,
      label: 'Helipuerto Smart Port (Puerto Bunge)',
      base: [51.5, 26.5],
      anchorId: 'lm_grain_port',
    },
    {
      id: LOGISTICS_NODES.AIR_RAMALLO,
      label: 'Costanera Ramallo (Telemetría)',
      base: [56.0, 32.5],
      anchorId: 'civic_health',
    },
    {
      id: LOGISTICS_NODES.AIR_TONELERO,
      label: 'Reserva Paso El Tonelero (Aéreo)',
      base: [40.5, 17.5],
      anchorId: 'geopark_thermal',
    },
    {
      id: LOGISTICS_NODES.AIR_COMIRSA,
      label: 'Nodo 500 kV COMIRSA (Aéreo)',
      base: [29.0, 15.5],
      anchorId: 'lm_ind_park',
    },
    {
      id: LOGISTICS_NODES.AIR_TERNIUM,
      label: 'Acería Ternium (Monitoreo Aéreo)',
      base: [33.0, 14.0],
      anchorId: 'lm_steelworks',
    },
  ];

  for (const pad of airPads) {
    const [wx, wz] = baseToWorld(pad.base[0], pad.base[1]);
    registerNode({
      id: pad.id,
      label: pad.label,
      modality: 'air',
      kind: 'locality',
      worldX: wx,
      worldZ: wz,
      anchorId: pad.anchorId,
    });
  }
  // Full direct air corridor mesh between coastal & industrial hubs
  for (let i = 0; i < airPads.length; i++) {
    for (let j = i + 1; j < airPads.length; j++) {
      addBidirectionalEdge(airPads[i].id, airPads[j].id, 'air');
    }
  }

  return {
    nodes,
    adjacency,
    edges,
    portalIdsByModality,
    anchorBayByAnchor,
    playerDockNodeIds,
    playerRoadNodeIds,
    playerRailNodeIds,
    infraSignature: computeInfraSignature(simState.tiles),
    ruralRoadAvg,
    revision,
  };
}

// ============================================================================
// FAST DIJKSTRA PATHFINDING WITH DETERMINISTIC SEEDED EDGE JITTER
// ============================================================================

interface HeapItem {
  nodeId: string;
  dist: number;
}

class MinHeap {
  private items: HeapItem[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: HeapItem): void {
    const arr = this.items;
    arr.push(item);
    let idx = arr.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (arr[parent].dist <= arr[idx].dist) break;
      const tmp = arr[parent];
      arr[parent] = arr[idx];
      arr[idx] = tmp;
      idx = parent;
    }
  }

  pop(): HeapItem | undefined {
    const arr = this.items;
    if (arr.length === 0) return undefined;
    const top = arr[0];
    const last = arr.pop()!;
    if (arr.length > 0) {
      arr[0] = last;
      let idx = 0;
      const len = arr.length;
      while (true) {
        const left = (idx << 1) + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < len && arr[left].dist < arr[smallest].dist) smallest = left;
        if (right < len && arr[right].dist < arr[smallest].dist) smallest = right;
        if (smallest === idx) break;
        const tmp = arr[idx];
        arr[idx] = arr[smallest];
        arr[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  }
}

function edgeJitterMultiplier(edgeIdStr: string, seedJitter: number): number {
  if (!seedJitter) return 1;
  // Parse numeric tail from e_<seq> cleanly without allocations
  let edgeNum = 0;
  for (let i = 2; i < edgeIdStr.length; i++) {
    edgeNum = edgeNum * 10 + (edgeIdStr.charCodeAt(i) - 48);
  }
  const seedInt = Math.round(seedJitter * 100003) | 0;
  let h = (Math.imul(edgeNum + 1, 374761393) + Math.imul(seedInt, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  // ±16% gentle jitter so vehicles pick varied realistic routes instead of clones
  const signed = (h / 0xffffffff) * 2 - 1;
  return 1 + signed * 0.16;
}

function deduplicateWorldPoints(pts: [number, number][]): [number, number][] {
  if (pts.length <= 2) return pts;
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const cur = pts[i];
    if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) > 0.02) {
      out.push(cur);
    }
  }
  if (out.length === 1 && pts.length > 1) {
    out.push(pts[pts.length - 1]);
  }
  return out;
}

/**
 * Finds a navigable world-coordinate path `[x, z][]` between two graph nodes
 * on the requested modality using Dijkstra's algorithm.
 *
 * - Supports optional deterministic `seedJitter` for natural route diversity.
 * - Prevents through-traffic from cutting across unrelated anchor loading bays.
 * - Safely falls back to a direct 2-point world path if nodes are temporarily disconnected.
 */
export function findPath(
  graph: LogisticsGraph,
  fromNodeId: string,
  toNodeId: string,
  modality: LogisticsModality,
  seedJitter = 0,
): [number, number][] {
  const startNode = graph.nodes.get(fromNodeId);
  const endNode = graph.nodes.get(toNodeId);
  if (!startNode || !endNode) {
    if (startNode) return [[startNode.worldX, startNode.worldZ]];
    if (endNode) return [[endNode.worldX, endNode.worldZ]];
    return [];
  }
  if (fromNodeId === toNodeId) {
    return [[startNode.worldX, startNode.worldZ]];
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const heap = new MinHeap();
  dist.set(fromNodeId, 0);
  heap.push({nodeId: fromNodeId, dist: 0});

  let found = false;
  while (heap.size > 0) {
    const top = heap.pop()!;
    const currentDist = dist.get(top.nodeId);
    if (currentDist === undefined || top.dist > currentDist + 1e-6) continue;
    if (top.nodeId === toNodeId) {
      found = true;
      break;
    }

    const neighbors = graph.adjacency.get(top.nodeId);
    if (!neighbors) continue;
    for (let i = 0; i < neighbors.length; i++) {
      const edge = neighbors[i];
      if (edge.modality !== modality) continue;
      const nextNode = graph.nodes.get(edge.to);
      if (!nextNode) continue;

      // Never allow transit vehicles to use another entity's loading bay as a shortcut
      if (nextNode.kind === 'anchor_bay' && edge.to !== toNodeId) {
        continue;
      }

      const effWeight =
        seedJitter !== 0
          ? edge.weight * edgeJitterMultiplier(edge.id, seedJitter)
          : edge.weight;
      const alt = top.dist + effWeight;
      const prevBest = dist.get(edge.to);
      if (prevBest === undefined || alt < prevBest) {
        dist.set(edge.to, alt);
        prev.set(edge.to, top.nodeId);
        heap.push({nodeId: edge.to, dist: alt});
      }
    }
  }

  if (!found) {
    // Safe fallback direct path when two nodes are temporarily disconnected
    return deduplicateWorldPoints([
      [startNode.worldX, startNode.worldZ],
      [endNode.worldX, endNode.worldZ],
    ]);
  }

  const chain: [number, number][] = [];
  let cursor: string | undefined = toNodeId;
  let guard = 0;
  while (cursor !== undefined && guard++ < 4096) {
    const node = graph.nodes.get(cursor);
    if (node) {
      chain.push([node.worldX, node.worldZ]);
    }
    if (cursor === fromNodeId) break;
    cursor = prev.get(cursor);
  }
  chain.reverse();
  return deduplicateWorldPoints(chain);
}

/** Finds the nearest node on the requested modality to a given world position. */
export function findNearestGraphNode(
  graph: LogisticsGraph,
  worldX: number,
  worldZ: number,
  modality: LogisticsModality,
  excludeAnchorBays = false,
): LogisticsGraphNode | null {
  let best: LogisticsGraphNode | null = null;
  let bestDist = Infinity;
  for (const node of graph.nodes.values()) {
    if (node.modality !== modality) continue;
    if (excludeAnchorBays && node.kind === 'anchor_bay') continue;
    const d = Math.hypot(node.worldX - worldX, node.worldZ - worldZ);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/** Resolves a human-readable label for a graph node ID. */
export function getNodeLabel(graph: LogisticsGraph, nodeId: string): string {
  return graph.nodes.get(nodeId)?.label ?? nodeId;
}
