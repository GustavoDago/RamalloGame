import type {AnchorId} from './types';

/**
 * All 24 vehicle archetypes simulated across Partido de Ramallo's
 * road, rail, fluvial (Paraná Hidrovía), and aerial logistics corridors.
 */
export type VehicleKind =
  | 'panamax'
  | 'barge'
  | 'train'
  | 'bus'
  | 'truck_grain'
  | 'truck_reefer'
  | 'truck_rn9'
  | 'truck_coil'
  | 'truck_timber'
  | 'truck_cattle'
  | 'truck_vactor'
  | 'ambulance'
  | 'patrol_rural'
  | 'truck_mixer'
  | 'truck_modular'
  | 'tanker_bio'
  | 'drone_port'
  | 'tanker_h2'
  | 'tanker_rng'
  | 'agrobot_rtk'
  | 'metro_tram'
  | 'ecoshuttle'
  | 'grader_vial'
  | 'fire_truck';

export const ALL_VEHICLE_KINDS: readonly VehicleKind[] = [
  'panamax',
  'barge',
  'train',
  'bus',
  'truck_grain',
  'truck_reefer',
  'truck_rn9',
  'truck_coil',
  'truck_timber',
  'truck_cattle',
  'truck_vactor',
  'ambulance',
  'patrol_rural',
  'truck_mixer',
  'truck_modular',
  'tanker_bio',
  'drone_port',
  'tanker_h2',
  'tanker_rng',
  'agrobot_rtk',
  'metro_tram',
  'ecoshuttle',
  'grader_vial',
  'fire_truck',
] as const;

export type VehiclePhase =
  | 'en_route_to_pickup'
  | 'loading'
  | 'en_route_to_dropoff'
  | 'unloading';

export type LogisticsModality = 'road' | 'rail' | 'water' | 'air';

export type VehicleCategory =
  | 'Entidad Ancla'
  | 'Sinergia'
  | 'Slot 2040'
  | 'Obra / Emergencia';

export type RoadTier =
  | 'rn9'
  | 'rp51'
  | 'sec_087_08'
  | 'sec_paved'
  | 'dirt'
  | 'player_road'
  | 'bay_link';

export type GraphNodeKind =
  | 'junction'
  | 'portal'
  | 'anchor_bay'
  | 'locality'
  | 'paraje'
  | 'player_infra';

export interface LogisticsGraphNode {
  id: string;
  label: string;
  modality: LogisticsModality;
  kind: GraphNodeKind;
  worldX: number;
  worldZ: number;
  anchorId?: AnchorId;
  localityId?: string;
  /** Rail corridor tag when modality === 'rail' ('mitre' | 'belgrano' | 'spur'). */
  railLine?: 'mitre' | 'belgrano' | 'spur';
}

export interface LogisticsGraphEdge {
  id: string;
  from: string;
  to: string;
  modality: LogisticsModality;
  lengthWorld: number;
  baseWeight: number;
  /** Mutable effective cost updated when ruralRoadAvg changes. */
  weight: number;
  roadTier?: RoadTier;
}

export interface LogisticsGraph {
  nodes: Map<string, LogisticsGraphNode>;
  adjacency: Map<string, LogisticsGraphEdge[]>;
  edges: LogisticsGraphEdge[];
  portalIdsByModality: Record<LogisticsModality, string[]>;
  anchorBayByAnchor: Partial<Record<AnchorId, string>>;
  playerDockNodeIds: string[];
  playerRoadNodeIds: string[];
  playerRailNodeIds: string[];
  infraSignature: string;
  ruralRoadAvg: number;
  revision: number;
}

/**
 * Live input -> processing -> output stock & throughput state for each of the
 * 11 territorial anchor entities in Partido de Ramallo.
 */
export interface EntityLogisticsState {
  anchorId: AnchorId;
  name: string;
  inputLabel: string;
  outputLabel: string;
  /** Raw material / inbound buffer level (0..100). */
  inputStock: number;
  /** Processed product / outbound buffer level (0..100). */
  outputStock: number;
  deliveriesCompleted: number;
  dispatchesCompleted: number;
  /** Operational logistics efficiency percentage (80..120, baseline 100). */
  efficiencyPct: number;
}

/**
 * Live autonomous supply-chain vehicle agent moving along the multi-modal graph.
 */
export interface LogisticsVehicleAgent {
  id: string;
  kind: VehicleKind;
  category: VehicleCategory;
  name: string;
  commodity: string;
  unitLabel: string;
  capacityLabel: string;
  entityName: string;
  anchorId?: AnchorId;
  modality: LogisticsModality;
  phase: VehiclePhase;
  /** Fill ratio in [0, 1]; outgoing vehicles depart bays only upon reaching 1.0. */
  loadRatio: number;
  originNodeId: string;
  originLabel: string;
  destNodeId: string;
  destLabel: string;
  routeWorldPts: [number, number][];
  routeTotalLen: number;
  progressDist: number;
  speedWorld: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  /** Y-axis yaw in radians (vehicles authored facing -Z -> atan2(-dx, -dz)). */
  heading: number;
  bayWaitSec: number;
  tripsCompleted: number;
  isExternalTrip: boolean;
  /** Optional descriptive metadata for unified Vehicle Inspector panels. */
  corridor?: string;
  description?: string;
  pickupAnchorId?: AnchorId;
  dropoffAnchorId?: AnchorId;
}

/**
 * Immutable-friendly read snapshot exposed to UI panels, Gabinete summaries,
 * and municipal economy coupling without triggering 60 FPS React re-renders.
 */
export interface LogisticsSnapshot {
  vehicles: LogisticsVehicleAgent[];
  entities: Record<AnchorId, EntityLogisticsState>;
  /** Smooth economy multiplier in [0.94, 1.08] derived from average entity efficiencyPct. */
  globalEfficiencyFactor: number;
  activeVehicleCount: number;
  totalDeliveries: number;
  graphRevision: number;
}

export interface VehicleWorldPose {
  x: number;
  y: number;
  z: number;
  heading: number;
}
