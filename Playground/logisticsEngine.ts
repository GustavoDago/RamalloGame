import {
  LOGISTICS_NODES,
  buildLogisticsGraph,
  computeInfraSignature,
  findNearestGraphNode,
  findPath,
  getNodeLabel,
  updateGraphRoadWeights,
} from './logisticsGraph';
import type {
  EntityLogisticsState,
  LogisticsGraph,
  LogisticsModality,
  LogisticsSnapshot,
  LogisticsVehicleAgent,
  VehicleCategory,
  VehicleKind,
  VehiclePhase,
  VehicleWorldPose,
} from './logisticsTypes';
import {isModuleActive} from './simulation';
import type {AnchorId, RamalloSimState} from './types';
import {clamp} from './utils';

// ============================================================================
// DETERMINISTIC PRNG (Fast Mulberry32 — zero external deps, reproducible runs)
// ============================================================================

interface SeededRng {
  next(): number;
  pick<T>(arr: readonly T[]): T;
  pickDifferent<T>(arr: readonly T[], avoid: T | undefined): T;
}

function makeRng(seed: number): SeededRng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length) % arr.length];
    },
    pickDifferent<T>(arr: readonly T[], avoid: T | undefined): T {
      if (arr.length <= 1) return arr[0];
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = arr[Math.floor(next() * arr.length) % arr.length];
        if (candidate !== avoid) return candidate;
      }
      return arr.find((x) => x !== avoid) ?? arr[0];
    },
  };
}

// ============================================================================
// ALL 11 TERRITORIAL ANCHOR ENTITY SPECS
// ============================================================================

interface EntitySpec {
  anchorId: AnchorId;
  name: string;
  inputLabel: string;
  outputLabel: string;
  initialInput: number;
  initialOutput: number;
  /** Ambient base input trickle per sim-second so plants never deadlock to 0. */
  baseInputTrickle: number;
  /** Units converted from inputStock -> outputStock per sim-second at healthy input. */
  processRate: number;
  /** Gentle ambient local consumption when outputStock gets very high. */
  ambientOutputDraw: number;
  ruralSensitive?: boolean;
  riverSensitive?: boolean;
}

const ENTITY_SPECS: readonly EntitySpec[] = [
  {
    anchorId: 'lm_ind_park',
    name: 'Parque Industrial COMIRSA (500 kV)',
    inputLabel: 'Insumos Industriales y Energía 500 kV',
    outputLabel: 'Cargas Industriales y H₂ Verde',
    initialInput: 58,
    initialOutput: 54,
    baseInputTrickle: 0.24,
    processRate: 1.55,
    ambientOutputDraw: 0.55,
  },
  {
    anchorId: 'lm_steelworks',
    name: 'Acería Ribereña del Norte (Ternium)',
    inputLabel: 'Mineral, Chatarra, H₂ y Bio-CO₂',
    outputLabel: 'Bobinas de Acero y Escoria Vial',
    initialInput: 62,
    initialOutput: 58,
    baseInputTrickle: 0.28,
    processRate: 1.75,
    ambientOutputDraw: 0.45,
  },
  {
    anchorId: 'lm_grain_port',
    name: 'Terminal Portuaria Cerealera (Bunge)',
    inputLabel: 'Granos, Acero y Cortes de Exportación',
    outputLabel: 'Embarques FOB Hidrovía Paraná',
    initialInput: 60,
    initialOutput: 58,
    baseInputTrickle: 0.22,
    processRate: 1.9,
    ambientOutputDraw: 0.4,
    riverSensitive: true,
  },
  {
    anchorId: 'lm_wood_plant',
    name: 'Planta Maderera del Litoral (Fiplasto)',
    inputLabel: 'Rollizos de Eucalipto y Bio-Resinas',
    outputLabel: 'Tableros de Fibra y Paneles CLT',
    initialInput: 56,
    initialOutput: 52,
    baseInputTrickle: 0.22,
    processRate: 1.25,
    ambientOutputDraw: 0.45,
  },
  {
    anchorId: 'lm_meat_biogas',
    name: 'Frigorífico Pampeano + BioEnergía (ArreBeef)',
    inputLabel: 'Hacienda en Pie y Rastrojos',
    outputLabel: 'Cortes Vacunos Export. y RNG/Bio-CO₂',
    initialInput: 60,
    initialOutput: 55,
    baseInputTrickle: 0.22,
    processRate: 1.65,
    ambientOutputDraw: 0.55,
    ruralSensitive: true,
  },
  {
    anchorId: 'lm_coop_silos',
    name: 'Cooperativa Agraria Central',
    inputLabel: 'Cosecha Rural (Soja, Maíz y Trigo)',
    outputLabel: 'Granos Acondicionados y Trazados',
    initialInput: 60,
    initialOutput: 56,
    baseInputTrickle: 0.24,
    processRate: 1.6,
    ambientOutputDraw: 0.48,
    ruralSensitive: true,
  },
  {
    anchorId: 'coospral_water',
    name: 'COOSPRAL — Agua y Saneamiento',
    inputLabel: 'Agua Cruda y Efluentes Cloacales',
    outputLabel: 'Agua Potable y Agua Regenerada',
    initialInput: 62,
    initialOutput: 58,
    baseInputTrickle: 0.34,
    processRate: 1.2,
    ambientOutputDraw: 0.65,
  },
  {
    anchorId: 'eest_campus',
    name: 'Red EEST / Centro Gaeto / UTN',
    inputLabel: 'Estudiantes y Equipamiento Técnico',
    outputLabel: 'Talento Técnico y Auditoría SCADA',
    initialInput: 58,
    initialOutput: 56,
    baseInputTrickle: 0.32,
    processRate: 1.1,
    ambientOutputDraw: 0.62,
  },
  {
    anchorId: 'civic_health',
    name: 'Palacio Municipal & Hospital Gomendio',
    inputLabel: 'Insumos Clínicos y Gestión Cívica',
    outputLabel: 'Cobertura UTIM y Seguridad Rural',
    initialInput: 60,
    initialOutput: 58,
    baseInputTrickle: 0.3,
    processRate: 1.3,
    ambientOutputDraw: 0.6,
  },
  {
    anchorId: 'rail_network',
    name: 'Red Ferroviaria FC Mitre & Belgrano',
    inputLabel: 'Cargas Regionales y Pasajeros',
    outputLabel: 'Despacho Ferroviario y Metro-Tranvía',
    initialInput: 60,
    initialOutput: 58,
    baseInputTrickle: 0.32,
    processRate: 1.45,
    ambientOutputDraw: 0.35,
  },
  {
    anchorId: 'geopark_thermal',
    name: 'Geoparque Barrancas & Termalismo',
    inputLabel: 'Visitantes y Custodia Barrancas PA',
    outputLabel: 'Circuitos Ecoturísticos y Termas',
    initialInput: 56,
    initialOutput: 54,
    baseInputTrickle: 0.34,
    processRate: 1.05,
    ambientOutputDraw: 0.6,
  },
];

// ============================================================================
// FLEET BLUEPRINTS (ALL 24 VEHICLE KINDS · 28 BASE -> UP TO 39 ACTIVE UNITS)
// ============================================================================

interface TripMission {
  originNodeId: string;
  destNodeId: string;
  commodity: string;
  unitLabel: string;
  capacityLabel: string;
  pickupAnchorId?: AnchorId;
  dropoffAnchorId?: AnchorId;
  /** Units drawn from pickupAnchorId.outputStock while filling 0 -> 1. */
  drawOutputUnits: number;
  /** Units delivered into dropoffAnchorId.inputStock while unloading 1 -> 0. */
  deliverInputUnits: number;
  isExternalTrip: boolean;
}

interface VehicleBlueprint {
  id: string;
  kind: VehicleKind;
  category: VehicleCategory;
  name: string;
  entityName: string;
  anchorId?: AnchorId;
  modality: LogisticsModality;
  speedWorld: number;
  yBase: number;
  loadDurationSec: number;
  unloadDurationSec: number;
  corridor: string;
  description: string;
  activeWhen?: (s: RamalloSimState) => boolean;
  pickMission: (
    graph: LogisticsGraph,
    rng: SeededRng,
    currentNodeId: string | undefined,
    prevDestId: string | undefined,
    tripIndex: number,
  ) => TripMission;
}

const hasSynergy = (s: RamalloSimState, id: string): boolean =>
  s.synergies.some((syn) => syn.id === id && syn.unlocked);

const hasWork = (s: RamalloSimState, id: string): boolean =>
  s.localities.some((loc) => loc.works.some((w) => w.id === id && w.completed));

const N = LOGISTICS_NODES;

const ROAD_EXTERNAL_PORTALS: readonly string[] = [
  N.PORTAL_RN9_SAN_NICOLAS,
  N.PORTAL_RN9_SAN_PEDRO,
  N.PORTAL_RP51_ARRECIFES,
  N.PORTAL_087_SAN_PEDRO_SUR,
];

const FLEET_BLUEPRINTS: readonly VehicleBlueprint[] = [
  // =========================================================================
  // 1. WATER FLEET (Panamax bulk carriers + Lechiguanas cattle barge)
  // =========================================================================
  {
    id: 'panamax_1',
    kind: 'panamax',
    category: 'Entidad Ancla',
    name: 'Buque Granelero Panamax #1',
    entityName: 'Terminal Portuaria Cerealera (Bunge) · Hidrovía',
    anchorId: 'lm_grain_port',
    modality: 'water',
    speedWorld: 2.6,
    yBase: 0.14,
    loadDurationSec: 8.5,
    unloadDurationSec: 4.5,
    corridor: 'Hidrovía Paraná-Paraguay (km 325)',
    description:
      'Buque oceánico que atraca vacío en Puerto Bunge, carga cereales/acero 0→100% y zarpa hacia la Hidrovía.',
    pickMission(graph, rng, _cur, prevDest, tripIdx) {
      const berths =
        graph.playerDockNodeIds.length > 0 && tripIdx % 3 === 2
          ? graph.playerDockNodeIds
          : [N.WATER_BUNGE_BERTH];
      const berth = rng.pick(berths);
      const exitPortals = [N.PORTAL_HIDROVIA_SUR, N.PORTAL_HIDROVIA_NORTE];
      const dest = rng.pickDifferent(exitPortals, prevDest);
      return {
        originNodeId: berth,
        destNodeId: dest,
        commodity: 'Soja, Maíz y Acero FOB',
        unitLabel: 't FOB',
        capacityLabel: '48.000 t',
        pickupAnchorId: 'lm_grain_port',
        drawOutputUnits: 22,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'panamax_2',
    kind: 'panamax',
    category: 'Entidad Ancla',
    name: 'Buque Granelero Panamax #2',
    entityName: 'Terminal Portuaria Cerealera (Bunge) · Hidrovía',
    anchorId: 'lm_grain_port',
    modality: 'water',
    speedWorld: 2.45,
    yBase: 0.14,
    loadDurationSec: 8.0,
    unloadDurationSec: 4.5,
    corridor: 'Hidrovía Paraná-Paraguay (km 325)',
    description:
      'Granelero en sentido inverso que embarca aceites, harinas y laminados rumbo a mercados globales.',
    pickMission(graph, rng, _cur, prevDest, tripIdx) {
      const berths =
        graph.playerDockNodeIds.length > 0 && tripIdx % 2 === 1
          ? graph.playerDockNodeIds
          : [N.WATER_BUNGE_BERTH];
      const berth = rng.pick(berths);
      const exitPortals = [N.PORTAL_HIDROVIA_NORTE, N.PORTAL_HIDROVIA_SUR];
      const dest = rng.pickDifferent(exitPortals, prevDest);
      return {
        originNodeId: berth,
        destNodeId: dest,
        commodity: 'Subproductos y Granos Export.',
        unitLabel: 't FOB',
        capacityLabel: '42.000 t',
        pickupAnchorId: 'lm_grain_port',
        drawOutputUnits: 20,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'barge_1',
    kind: 'barge',
    category: 'Entidad Ancla',
    name: 'Barcaza Ganadera + Remolcador',
    entityName: 'Islas de las Lechiguanas ↔ Costa de Ramallo',
    anchorId: 'lm_meat_biogas',
    modality: 'water',
    speedWorld: 2.35,
    yBase: 0.12,
    loadDurationSec: 5.5,
    unloadDurationSec: 5.0,
    corridor: 'Cruce fluvial del Río Paraná',
    description:
      'Chata ganadera que cruza hacienda desde las Islas de las Lechiguanas hacia costa de Ramallo para abastecer ArreBeef.',
    pickMission(graph, rng, _cur, _prevDest, tripIdx) {
      const landing =
        graph.playerDockNodeIds.length > 0 && tripIdx % 3 === 2
          ? rng.pick(graph.playerDockNodeIds)
          : N.WATER_RAMALLO_COAST;
      return {
        originNodeId: N.PORTAL_ISLAS_LECHIGUANAS,
        destNodeId: landing,
        commodity: 'Hacienda Isleña en Pie',
        unitLabel: 'cabezas',
        capacityLabel: '180 cabezas',
        dropoffAnchorId: 'lm_meat_biogas',
        drawOutputUnits: 0,
        deliverInputUnits: 16,
        isExternalTrip: true,
      };
    },
  },

  // =========================================================================
  // 2. RAIL FLEET (FC Mitre + FC Belgrano Cargas)
  // =========================================================================
  {
    id: 'train_mitre_1',
    kind: 'train',
    category: 'Entidad Ancla',
    name: 'Tren de Carga FC Mitre #1',
    entityName: 'Red Ferroviaria FC Mitre & Belgrano Cargas',
    anchorId: 'rail_network',
    modality: 'rail',
    speedWorld: 6.2,
    yBase: 0.58,
    loadDurationSec: 6.0,
    unloadDurationSec: 5.0,
    corridor: 'Ramal FC Mitre (San Nicolás ↔ Savio ↔ Villa Ramallo ↔ San Pedro)',
    description:
      'Formación tolva cerealera e industrial que abastece Savio/Acería y despacha cargas desde Estación Villa Ramallo.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        // Incoming industrial/rail supplies from external portal -> Estación Villa Ramallo / Savio
        const origin = rng.pick([
          N.PORTAL_MITRE_SAN_NICOLAS,
          N.PORTAL_MITRE_SAN_PEDRO,
        ]);
        const dest = rng.pick([N.RAIL_VILLA_RAMALLO, N.RAIL_SAVIO]);
        return {
          originNodeId: origin,
          destNodeId: dest,
          commodity: 'Mineral e Insumos Ferroviarios',
          unitLabel: 't tren',
          capacityLabel: '1.800 t',
          dropoffAnchorId: dest === N.RAIL_SAVIO ? 'lm_steelworks' : 'rail_network',
          drawOutputUnits: 0,
          deliverInputUnits: 18,
          isExternalTrip: true,
        };
      }
      // Outgoing grain/industrial freight from Villa Ramallo -> external Mitre portal
      const dest = rng.pickDifferent(
        [N.PORTAL_MITRE_SAN_PEDRO, N.PORTAL_MITRE_SAN_NICOLAS],
        prevDest,
      );
      return {
        originNodeId: N.RAIL_VILLA_RAMALLO,
        destNodeId: dest,
        commodity: 'Granos y Palanquilla FC Mitre',
        unitLabel: 't tren',
        capacityLabel: '2.100 t',
        pickupAnchorId: 'rail_network',
        drawOutputUnits: 16,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'train_mitre_2',
    kind: 'train',
    category: 'Entidad Ancla',
    name: 'Tren Cerealero FC Mitre #2',
    entityName: 'Red Ferroviaria FC Mitre & Belgrano Cargas',
    anchorId: 'rail_network',
    modality: 'rail',
    speedWorld: 5.8,
    yBase: 0.58,
    loadDurationSec: 6.0,
    unloadDurationSec: 5.0,
    corridor: 'Ramal FC Mitre (El Paraíso ↔ Villa Ramallo ↔ San Nicolás)',
    description:
      'Convoy de vagones tolva que conecta acopios de El Paraíso y Villa Ramallo con el corredor troncal Mitre.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        return {
          originNodeId: N.RAIL_EL_PARAISO,
          destNodeId: N.RAIL_VILLA_RAMALLO,
          commodity: 'Cosecha Acopio El Paraíso',
          unitLabel: 't granos',
          capacityLabel: '1.400 t',
          dropoffAnchorId: tripIdx % 4 === 0 ? 'rail_network' : 'lm_coop_silos',
          drawOutputUnits: 0,
          deliverInputUnits: 16,
          isExternalTrip: false,
        };
      }
      const dest = rng.pickDifferent(
        [N.PORTAL_MITRE_SAN_NICOLAS, N.PORTAL_MITRE_SAN_PEDRO],
        prevDest,
      );
      return {
        originNodeId: N.RAIL_VILLA_RAMALLO,
        destNodeId: dest,
        commodity: 'Carga General FC Mitre',
        unitLabel: 't tren',
        capacityLabel: '1.900 t',
        pickupAnchorId: 'rail_network',
        drawOutputUnits: 14,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'train_belgrano_1',
    kind: 'train',
    category: 'Entidad Ancla',
    name: 'Tren Belgrano Cargas (Pérez Millán)',
    entityName: 'Red Ferroviaria FC Mitre & Belgrano Cargas',
    anchorId: 'rail_network',
    modality: 'rail',
    speedWorld: 5.6,
    yBase: 0.58,
    loadDurationSec: 6.2,
    unloadDurationSec: 5.2,
    corridor: 'Ramal Belgrano Cargas (Pergamino ↔ Pérez Millán ↔ Sur)',
    description:
      'Tren de carga trocha angosta que vincula Pergamino con Estación Pérez Millán y el corredor agroganadero sur.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        const origin = rng.pick([
          N.PORTAL_BELGRANO_PERGAMINO,
          N.PORTAL_BELGRANO_SUR,
        ]);
        return {
          originNodeId: origin,
          destNodeId: N.RAIL_PEREZ_MILLAN,
          commodity: 'Granos Forrajeros e Insumos Sur',
          unitLabel: 't tren',
          capacityLabel: '1.600 t',
          dropoffAnchorId: tripIdx % 4 === 0 ? 'rail_network' : 'lm_meat_biogas',
          drawOutputUnits: 0,
          deliverInputUnits: 16,
          isExternalTrip: true,
        };
      }
      const dest = rng.pickDifferent(
        [N.PORTAL_BELGRANO_SUR, N.PORTAL_BELGRANO_PERGAMINO],
        prevDest,
      );
      return {
        originNodeId: N.RAIL_PEREZ_MILLAN,
        destNodeId: dest,
        commodity: 'Cosecha y Carga Belgrano',
        unitLabel: 't tren',
        capacityLabel: '1.750 t',
        pickupAnchorId: 'rail_network',
        drawOutputUnits: 14,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },

  // =========================================================================
  // 3. COMMUTER BUSES (Línea 342 — boarding passengers 0->100%)
  // =========================================================================
  {
    id: 'bus_342_1',
    kind: 'bus',
    category: 'Entidad Ancla',
    name: 'Colectivo Línea 342 (Turno Planta)',
    entityName: 'Línea 342 · Commuters San Nicolás ↔ Savio ↔ Acería',
    anchorId: 'lm_steelworks',
    modality: 'road',
    speedWorld: 5.5,
    yBase: 0.58,
    loadDurationSec: 4.0,
    unloadDurationSec: 3.5,
    corridor: 'Puente A° Ramallo – Savio – Acería Ternium – COMIRSA',
    description:
      'Aborda operarios 0→100% en San Nicolás y Savio hacia turnos en Acería Ternium y Parque Industrial COMIRSA.',
    pickMission(_graph, rng, cur, _prevDest, tripIdx) {
      if (tripIdx % 2 === 0 || cur === N.PORTAL_SN_COSTA) {
        const dest = rng.pick([N.BAY_TERNIUM, N.BAY_COMIRSA]);
        return {
          originNodeId: N.PORTAL_SN_COSTA,
          destNodeId: dest,
          commodity: 'Operarios Turno Industrial',
          unitLabel: 'pasajeros',
          capacityLabel: '46 pax',
          dropoffAnchorId: dest === N.BAY_TERNIUM ? 'lm_steelworks' : 'lm_ind_park',
          drawOutputUnits: 0,
          deliverInputUnits: 8,
          isExternalTrip: true,
        };
      }
      return {
        originNodeId: cur ?? N.BAY_TERNIUM,
        destNodeId: N.PORTAL_SN_COSTA,
        commodity: 'Operarios Regreso San Nicolás',
        unitLabel: 'pasajeros',
        capacityLabel: '46 pax',
        pickupAnchorId: cur === N.BAY_COMIRSA ? 'lm_ind_park' : 'lm_steelworks',
        drawOutputUnits: 6,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'bus_342_2',
    kind: 'bus',
    category: 'Entidad Ancla',
    name: 'Colectivo Interurbano Ramallo ↔ VR ↔ Savio',
    entityName: 'Línea 342 · Corredor Educativo EEST y Urbano',
    anchorId: 'eest_campus',
    modality: 'road',
    speedWorld: 5.3,
    yBase: 0.58,
    loadDurationSec: 4.2,
    unloadDurationSec: 3.5,
    corridor: 'Ramallo Cabecera – Villa Ramallo (EEST) – Villa del Norte (Savio)',
    description:
      'Conecta vecinos y estudiantes técnicos de las EEST entre Ramallo Cabecera, Villa Ramallo y Savio.',
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const stops: ReadonlyArray<{node: string; anchor?: AnchorId}> = [
        {node: N.LOC_RAMALLO, anchor: 'civic_health'},
        {node: N.BAY_EEST, anchor: 'eest_campus'},
        {node: N.LOC_SAVIO, anchor: 'lm_ind_park'},
        {node: N.BAY_EEST, anchor: 'eest_campus'},
      ];
      const from = stops[tripIdx % stops.length];
      const to = stops[(tripIdx + 1) % stops.length];
      return {
        originNodeId: from.node,
        destNodeId: to.node,
        commodity: 'Estudiantes EEST y Vecinos',
        unitLabel: 'pasajeros',
        capacityLabel: '42 pax',
        pickupAnchorId: from.anchor,
        dropoffAnchorId: to.anchor,
        drawOutputUnits: from.anchor ? 7 : 0,
        deliverInputUnits: to.anchor ? 9 : 0,
        isExternalTrip: false,
      };
    },
  },

  // =========================================================================
  // 4. GRAIN TRUCKS (5 varied routes: Rural -> Coop -> Puerto Bunge / Portals)
  // =========================================================================
  {
    id: 'truck_grain_1',
    kind: 'truck_grain',
    category: 'Entidad Ancla',
    name: 'Camión Cerealero Tolva #1 (RP 51)',
    entityName: 'Cooperativa Agraria Central & Cuarteles Rurales',
    anchorId: 'lm_coop_silos',
    modality: 'road',
    speedWorld: 4.6,
    yBase: 0.56,
    loadDurationSec: 4.8,
    unloadDurationSec: 4.2,
    corridor: 'Arrecifes / Paraje Zino – RP 51 – Cooperativa Agraria',
    description:
      'Acopia cosecha de soja y maíz desde Arrecifes y Paraje Zino hacia los silos de la Cooperativa Agraria Central.',
    pickMission(_graph, rng) {
      const origin = rng.pick([N.PARAJE_ZINO, N.PORTAL_RP51_ARRECIFES]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_COOPERATIVA,
        commodity: 'Soja y Maíz a Granel',
        unitLabel: 't granos',
        capacityLabel: '30 t',
        dropoffAnchorId: 'lm_coop_silos',
        drawOutputUnits: 0,
        deliverInputUnits: 15,
        isExternalTrip: origin === N.PORTAL_RP51_ARRECIFES,
      };
    },
  },
  {
    id: 'truck_grain_2',
    kind: 'truck_grain',
    category: 'Entidad Ancla',
    name: 'Camión Cerealero Tolva #2 (Oeste Rural)',
    entityName: 'Cooperativa Agraria Central & Parajes Mutti / El Júpiter',
    anchorId: 'lm_coop_silos',
    modality: 'road',
    speedWorld: 4.4,
    yBase: 0.54,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.2,
    corridor: 'Paraje Mutti / Paraje El Júpiter – Caminos Rurales – Cooperativa',
    description:
      'Retira trigo y soja desde los cuarteles agrícolas del oeste (Mutti y El Júpiter) hacia Cooperativa Agraria.',
    pickMission(_graph, rng) {
      const origin = rng.pick([N.PARAJE_MUTTI, N.PARAJE_EL_JUPITER]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_COOPERATIVA,
        commodity: 'Trigo y Soja Rural',
        unitLabel: 't granos',
        capacityLabel: '28 t',
        dropoffAnchorId: 'lm_coop_silos',
        drawOutputUnits: 0,
        deliverInputUnits: 15,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'truck_grain_3',
    kind: 'truck_grain',
    category: 'Entidad Ancla',
    name: 'Camión Cerealero Tolva #3 (Coop → Puerto)',
    entityName: 'Cooperativa Agraria Central → Puerto Bunge',
    anchorId: 'lm_coop_silos',
    modality: 'road',
    speedWorld: 4.8,
    yBase: 0.56,
    loadDurationSec: 5.2,
    unloadDurationSec: 4.4,
    corridor: 'Cooperativa Villa Ramallo – Acceso Puerto – Terminal Bunge',
    description:
      'Carga granos acondicionados 0→100% en Cooperativa Agraria y abastece la playa de embarque de Puerto Bunge.',
    pickMission() {
      return {
        originNodeId: N.BAY_COOPERATIVA,
        destNodeId: N.BAY_BUNGE_ROAD,
        commodity: 'Grano Acondicionado Export.',
        unitLabel: 't granos',
        capacityLabel: '32 t',
        pickupAnchorId: 'lm_coop_silos',
        dropoffAnchorId: 'lm_grain_port',
        drawOutputUnits: 14,
        deliverInputUnits: 16,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'truck_grain_4',
    kind: 'truck_grain',
    category: 'Entidad Ancla',
    name: 'Camión Cerealero Tolva #4 (Corredor Sur)',
    entityName: 'Cooperativa Agraria Central & Corredor 087-08',
    anchorId: 'lm_coop_silos',
    modality: 'road',
    speedWorld: 4.6,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.2,
    corridor: 'Cooperativa / 087-08 Sur – Puerto Bunge / RN 9',
    description:
      'Despacha granos desde Cooperativa hacia Puerto Bunge y corredores externos por RN 9 y Camino 087-08.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        const dest = rng.pickDifferent(
          [N.BAY_BUNGE_ROAD, N.PORTAL_RN9_SAN_PEDRO, N.PORTAL_RN9_SAN_NICOLAS],
          prevDest,
        );
        return {
          originNodeId: N.BAY_COOPERATIVA,
          destNodeId: dest,
          commodity: 'Maíz y Soja Trazada',
          unitLabel: 't granos',
          capacityLabel: '30 t',
          pickupAnchorId: 'lm_coop_silos',
          dropoffAnchorId: dest === N.BAY_BUNGE_ROAD ? 'lm_grain_port' : undefined,
          drawOutputUnits: 13,
          deliverInputUnits: dest === N.BAY_BUNGE_ROAD ? 15 : 0,
          isExternalTrip: dest !== N.BAY_BUNGE_ROAD,
        };
      }
      const origin = rng.pick([N.PORTAL_087_SAN_PEDRO_SUR, N.LOC_EL_PARAISO]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_BUNGE_ROAD,
        commodity: 'Cosecha Regional Directa',
        unitLabel: 't granos',
        capacityLabel: '30 t',
        dropoffAnchorId: 'lm_grain_port',
        drawOutputUnits: 0,
        deliverInputUnits: 15,
        isExternalTrip: origin === N.PORTAL_087_SAN_PEDRO_SUR,
      };
    },
  },
  {
    id: 'truck_grain_5',
    kind: 'truck_grain',
    category: 'Entidad Ancla',
    name: 'Camión Cerealero Tolva #5 (Mitre / El Paraíso)',
    entityName: 'Cuarteles El Paraíso & El Júpiter → Puerto Bunge',
    anchorId: 'lm_grain_port',
    modality: 'road',
    speedWorld: 4.5,
    yBase: 0.54,
    loadDurationSec: 4.8,
    unloadDurationSec: 4.2,
    corridor: 'El Paraíso / Las Bahamas – Camino Mitre – Puerto Bunge',
    description:
      'Transporta cosecha desde El Paraíso, Las Bahamas y El Júpiter directamente hacia los silos de Puerto Bunge.',
    pickMission(_graph, rng) {
      const origin = rng.pick([
        N.LOC_EL_PARAISO,
        N.PARAJE_LAS_BAHAMAS,
        N.PARAJE_EL_JUPITER,
      ]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_BUNGE_ROAD,
        commodity: 'Cosecha Cuartel Este',
        unitLabel: 't granos',
        capacityLabel: '29 t',
        dropoffAnchorId: 'lm_grain_port',
        drawOutputUnits: 0,
        deliverInputUnits: 15,
        isExternalTrip: false,
      };
    },
  },

  // =========================================================================
  // 5. REEFER TRUCKS (ArreBeef cold-chain exports)
  // =========================================================================
  {
    id: 'truck_reefer_1',
    kind: 'truck_reefer',
    category: 'Entidad Ancla',
    name: 'Camión Frigorífico Reefer #1 (Exportación)',
    entityName: 'Frigorífico Pampeano ArreBeef (Pérez Millán)',
    anchorId: 'lm_meat_biogas',
    modality: 'road',
    speedWorld: 5.2,
    yBase: 0.56,
    loadDurationSec: 5.2,
    unloadDurationSec: 4.2,
    corridor: 'ArreBeef (Pérez Millán) – 087-08 – RP 51 – Puerto Bunge',
    description:
      'Carga cortes vacunos refrigerados 0→100% en ArreBeef y los lleva con cadena de frío hacia Puerto Bunge.',
    pickMission() {
      return {
        originNodeId: N.BAY_ARREBEEF,
        destNodeId: N.BAY_BUNGE_ROAD,
        commodity: 'Cortes Vacunos Export. (-18 °C)',
        unitLabel: 't carne',
        capacityLabel: '24 t',
        pickupAnchorId: 'lm_meat_biogas',
        dropoffAnchorId: 'lm_grain_port',
        drawOutputUnits: 13,
        deliverInputUnits: 14,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'truck_reefer_2',
    kind: 'truck_reefer',
    category: 'Entidad Ancla',
    name: 'Camión Frigorífico Reefer #2 (Regional / RN 9)',
    entityName: 'Frigorífico Pampeano ArreBeef (Pérez Millán)',
    anchorId: 'lm_meat_biogas',
    modality: 'road',
    speedWorld: 5.3,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.0,
    corridor: 'Pérez Millán – RP 51 / RN 9 – Ramallo y Corredor Nacional',
    description:
      'Distribuye producción cárnica enfriada hacia Ramallo Cabecera y portales de Autopista RN 9.',
    pickMission(_graph, rng, _cur, prevDest) {
      const dest = rng.pickDifferent(
        [N.LOC_RAMALLO, N.PORTAL_RN9_SAN_PEDRO, N.PORTAL_RN9_SAN_NICOLAS],
        prevDest,
      );
      return {
        originNodeId: N.BAY_ARREBEEF,
        destNodeId: dest,
        commodity: 'Carne Enfriada Cuota Hilton',
        unitLabel: 't carne',
        capacityLabel: '22 t',
        pickupAnchorId: 'lm_meat_biogas',
        drawOutputUnits: 12,
        deliverInputUnits: 0,
        isExternalTrip: dest !== N.LOC_RAMALLO,
      };
    },
  },

  // =========================================================================
  // 6. RN 9 TRUNK LOGISTICS TRUCKS (4 units: inputs to Ternium/COMIRSA/Civic + corridor)
  // =========================================================================
  {
    id: 'truck_rn9_1',
    kind: 'truck_rn9',
    category: 'Entidad Ancla',
    name: 'Camión Logístico RN 9 #1 (Insumos Acería)',
    entityName: 'Corredor Autopista RN 9 → Acería Ternium',
    anchorId: 'lm_steelworks',
    modality: 'road',
    speedWorld: 6.2,
    yBase: 0.56,
    loadDurationSec: 3.5,
    unloadDurationSec: 4.5,
    corridor: 'Autopista RN 9 – Acceso Savio – Acería Ternium',
    description:
      'Abastece ferroaleaciones, refractarios y chatarra desde el corredor Buenos Aires–Rosario hacia Acería Ternium.',
    pickMission(_graph, rng, _cur, prevDest) {
      const origin = rng.pickDifferent(
        [N.PORTAL_RN9_SAN_NICOLAS, N.PORTAL_RN9_SAN_PEDRO],
        prevDest,
      );
      return {
        originNodeId: origin,
        destNodeId: N.BAY_TERNIUM,
        commodity: 'Ferroaleaciones y Chatarra',
        unitLabel: 't insumos',
        capacityLabel: '30 t',
        dropoffAnchorId: 'lm_steelworks',
        drawOutputUnits: 0,
        deliverInputUnits: 16,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'truck_rn9_2',
    kind: 'truck_rn9',
    category: 'Entidad Ancla',
    name: 'Camión Logístico RN 9 #2 (Insumos COMIRSA)',
    entityName: 'Corredor Autopista RN 9 → Parque Industrial COMIRSA',
    anchorId: 'lm_ind_park',
    modality: 'road',
    speedWorld: 6.1,
    yBase: 0.56,
    loadDurationSec: 3.5,
    unloadDurationSec: 4.4,
    corridor: 'Autopista RN 9 – Acceso Savio – COMIRSA 500 kV',
    description:
      'Ingresa contenedores industriales y componentes eléctricos al Parque Industrial COMIRSA.',
    pickMission(_graph, rng, _cur, prevDest) {
      const origin = rng.pickDifferent(
        [N.PORTAL_RN9_SAN_PEDRO, N.PORTAL_RN9_SAN_NICOLAS],
        prevDest,
      );
      return {
        originNodeId: origin,
        destNodeId: N.BAY_COMIRSA,
        commodity: 'Contenedores Industriales 40"',
        unitLabel: 'TEU',
        capacityLabel: '2 TEU',
        dropoffAnchorId: 'lm_ind_park',
        drawOutputUnits: 0,
        deliverInputUnits: 16,
        isExternalTrip: true,
      };
    },
  },
  {
    id: 'truck_rn9_3',
    kind: 'truck_rn9',
    category: 'Entidad Ancla',
    name: 'Camión Logístico RN 9 #3 (Despacho COMIRSA)',
    entityName: 'Parque Industrial COMIRSA (500 kV)',
    anchorId: 'lm_ind_park',
    modality: 'road',
    speedWorld: 6.0,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.2,
    corridor: 'COMIRSA 500 kV – Camino de la Costa – RN 9 / Ramallo',
    description:
      'Carga manufacturas en COMIRSA 0→100% hacia destinos regionales y abastece insumos técnicos y clínicos.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 3 === 2) {
        return {
          originNodeId: N.PORTAL_RN9_SAN_NICOLAS,
          destNodeId: N.BAY_CIVIC_HEALTH,
          commodity: 'Insumos Hospitalarios y Cívicos',
          unitLabel: 'pallets',
          capacityLabel: '24 pallets',
          dropoffAnchorId: 'civic_health',
          drawOutputUnits: 0,
          deliverInputUnits: 15,
          isExternalTrip: true,
        };
      }
      const dest = rng.pickDifferent(
        [N.PORTAL_RN9_SAN_PEDRO, N.PORTAL_RN9_SAN_NICOLAS, N.LOC_VILLA_RAMALLO],
        prevDest,
      );
      return {
        originNodeId: N.BAY_COMIRSA,
        destNodeId: dest,
        commodity: 'Manufacturas Industriales COMIRSA',
        unitLabel: 'TEU',
        capacityLabel: '2 TEU',
        pickupAnchorId: 'lm_ind_park',
        drawOutputUnits: 14,
        deliverInputUnits: 0,
        isExternalTrip: dest !== N.LOC_VILLA_RAMALLO,
      };
    },
  },
  {
    id: 'truck_rn9_4',
    kind: 'truck_rn9',
    category: 'Entidad Ancla',
    name: 'Camión Logístico RN 9 #4 (Troncal BS AS–Rosario)',
    entityName: 'Corredor Autopista Buenos Aires – Rosario (RN 9)',
    modality: 'road',
    speedWorld: 6.6,
    yBase: 0.56,
    loadDurationSec: 2.5,
    unloadDurationSec: 2.5,
    corridor: 'Autopista RN 9 (San Nicolás ↔ San Pedro)',
    description:
      'Tránsito pesado interjurisdiccional de larga distancia por Autopista RN 9 con paradas logísticas en Ramallo.',
    pickMission(_graph, rng, _cur, prevDest) {
      const origin = rng.pickDifferent(
        [N.PORTAL_RN9_SAN_NICOLAS, N.PORTAL_RN9_SAN_PEDRO],
        prevDest,
      );
      const dest =
        origin === N.PORTAL_RN9_SAN_NICOLAS
          ? N.PORTAL_RN9_SAN_PEDRO
          : N.PORTAL_RN9_SAN_NICOLAS;
      return {
        originNodeId: origin,
        destNodeId: dest,
        commodity: 'Carga Troncal Interprovincial',
        unitLabel: 't carga',
        capacityLabel: '32 t',
        drawOutputUnits: 0,
        deliverInputUnits: 0,
        isExternalTrip: true,
      };
    },
  },

  // =========================================================================
  // 7. SPECIALIZED ANCHOR VEHICLES (Coils, Timber, Cattle, Vactor, Ambulance, Patrol)
  // =========================================================================
  {
    id: 'truck_coil_1',
    kind: 'truck_coil',
    category: 'Entidad Ancla',
    name: 'Porta-Bobinas de Acero #1 (Ternium → Puerto)',
    entityName: 'Acería Ribereña del Norte (Ternium)',
    anchorId: 'lm_steelworks',
    modality: 'road',
    speedWorld: 4.3,
    yBase: 0.56,
    loadDurationSec: 5.5,
    unloadDurationSec: 4.8,
    corridor: 'Camino de la Costa (Acería Ternium → Puerto Bunge)',
    description:
      'Carga 2 bobinas de acero laminado 0→100% en Ternium y las transporta a la terminal portuaria para embarque.',
    pickMission() {
      return {
        originNodeId: N.BAY_TERNIUM,
        destNodeId: N.BAY_BUNGE_ROAD,
        commodity: 'Bobinas de Acero Laminado',
        unitLabel: 'bobinas',
        capacityLabel: '2 bobinas (34 t)',
        pickupAnchorId: 'lm_steelworks',
        dropoffAnchorId: 'lm_grain_port',
        drawOutputUnits: 14,
        deliverInputUnits: 14,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'truck_coil_2',
    kind: 'truck_coil',
    category: 'Entidad Ancla',
    name: 'Porta-Bobinas de Acero #2 (Mercado Interno)',
    entityName: 'Acería Ribereña del Norte (Ternium)',
    anchorId: 'lm_steelworks',
    modality: 'road',
    speedWorld: 4.4,
    yBase: 0.56,
    loadDurationSec: 5.4,
    unloadDurationSec: 4.5,
    corridor: 'Acería Ternium – Camino de la Costa – RN 9 / Ramallo',
    description:
      'Despacha chapa y bobinas siderúrgicas hacia industrias de Ramallo, San Nicolás y Buenos Aires por RN 9.',
    pickMission(_graph, rng, _cur, prevDest) {
      const dest = rng.pickDifferent(
        [N.LOC_RAMALLO, N.PORTAL_RN9_SAN_PEDRO, N.PORTAL_RN9_SAN_NICOLAS],
        prevDest,
      );
      return {
        originNodeId: N.BAY_TERNIUM,
        destNodeId: dest,
        commodity: 'Bobinas y Chapa Naval',
        unitLabel: 'bobinas',
        capacityLabel: '2 bobinas (32 t)',
        pickupAnchorId: 'lm_steelworks',
        drawOutputUnits: 13,
        deliverInputUnits: 0,
        isExternalTrip: dest !== N.LOC_RAMALLO,
      };
    },
  },
  {
    id: 'truck_timber_1',
    kind: 'truck_timber',
    category: 'Entidad Ancla',
    name: 'Camión Forestal Rollizero #1 (Abastecimiento)',
    entityName: 'Planta Maderera del Litoral (Fiplasto)',
    anchorId: 'lm_wood_plant',
    modality: 'road',
    speedWorld: 4.1,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.6,
    corridor: 'Cuarteles Forestales / RN 9 → Planta Fiplasto',
    description:
      'Trae rollizos de eucalipto certificado desde montes rurales y portales regionales hacia la playa de Fiplasto.',
    pickMission(_graph, rng) {
      const origin = rng.pick([
        N.LOC_EL_PARAISO,
        N.PORTAL_RN9_SAN_PEDRO,
        N.PARAJE_LAS_BAHAMAS,
      ]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_FIPLASTO,
        commodity: 'Rollizos de Eucalipto',
        unitLabel: 'm³ rollizos',
        capacityLabel: '28 m³',
        dropoffAnchorId: 'lm_wood_plant',
        drawOutputUnits: 0,
        deliverInputUnits: 16,
        isExternalTrip: origin === N.PORTAL_RN9_SAN_PEDRO,
      };
    },
  },
  {
    id: 'truck_timber_2',
    kind: 'truck_timber',
    category: 'Entidad Ancla',
    name: 'Camión Maderero #2 (Tableros & CLT)',
    entityName: 'Planta Maderera del Litoral (Fiplasto)',
    anchorId: 'lm_wood_plant',
    modality: 'road',
    speedWorld: 4.4,
    yBase: 0.56,
    loadDurationSec: 5.2,
    unloadDurationSec: 4.2,
    corridor: 'Planta Fiplasto – Camino de la Costa – Villa Ramallo / RN 9',
    description:
      'Carga tableros de fibra y vigas estructurales CLT 0→100% en Fiplasto rumbo a obras y centros de distribución.',
    pickMission(_graph, rng, _cur, prevDest) {
      const dest = rng.pickDifferent(
        [
          N.LOC_VILLA_RAMALLO,
          N.PORTAL_RN9_SAN_PEDRO,
          N.PORTAL_RN9_SAN_NICOLAS,
          N.BAY_GEOPARK_TONELERO,
        ],
        prevDest,
      );
      return {
        originNodeId: N.BAY_FIPLASTO,
        destNodeId: dest,
        commodity: 'Tableros de Fibra y Vigas CLT',
        unitLabel: 't madera',
        capacityLabel: '26 t',
        pickupAnchorId: 'lm_wood_plant',
        dropoffAnchorId:
          dest === N.BAY_GEOPARK_TONELERO ? 'geopark_thermal' : undefined,
        drawOutputUnits: 13,
        deliverInputUnits: dest === N.BAY_GEOPARK_TONELERO ? 12 : 0,
        isExternalTrip:
          dest === N.PORTAL_RN9_SAN_PEDRO || dest === N.PORTAL_RN9_SAN_NICOLAS,
      };
    },
  },
  {
    id: 'truck_cattle_1',
    kind: 'truck_cattle',
    category: 'Entidad Ancla',
    name: 'Camión Jaula de Hacienda #1 (Rural)',
    entityName: 'Frigorífico ArreBeef & Establecimientos Ganaderos',
    anchorId: 'lm_meat_biogas',
    modality: 'road',
    speedWorld: 4.1,
    yBase: 0.54,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.8,
    corridor: 'El Júpiter / Zino / Arrecifes → Frigorífico ArreBeef',
    description:
      'Traslada hacienda bovina en pie desde establecimientos rurales y RP 51 hasta los corrales de ArreBeef.',
    pickMission(_graph, rng) {
      const origin = rng.pick([
        N.PARAJE_EL_JUPITER,
        N.PARAJE_ZINO,
        N.PARAJE_LAS_BAHAMAS,
        N.PORTAL_RP51_ARRECIFES,
      ]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_ARREBEEF,
        commodity: 'Hacienda Bovina en Pie',
        unitLabel: 'cabezas',
        capacityLabel: '40 cabezas',
        dropoffAnchorId: 'lm_meat_biogas',
        drawOutputUnits: 0,
        deliverInputUnits: 16,
        isExternalTrip: origin === N.PORTAL_RP51_ARRECIFES,
      };
    },
  },
  {
    id: 'truck_cattle_2',
    kind: 'truck_cattle',
    category: 'Entidad Ancla',
    name: 'Camión Jaula de Hacienda #2 (Costa / Oeste)',
    entityName: 'Frigorífico ArreBeef & Transferencia Isleña',
    anchorId: 'lm_meat_biogas',
    modality: 'road',
    speedWorld: 4.2,
    yBase: 0.54,
    loadDurationSec: 4.8,
    unloadDurationSec: 4.6,
    corridor: 'Ramallo Costa / Paraje Mutti – RP 51 – Pérez Millán',
    description:
      'Retira hacienda isleña desembarcada en Ramallo y tropas de Paraje Mutti hacia el Frigorífico ArreBeef.',
    pickMission(_graph, rng) {
      const origin = rng.pick([
        N.LOC_RAMALLO,
        N.PARAJE_MUTTI,
        N.PORTAL_087_SAN_PEDRO_SUR,
      ]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_ARREBEEF,
        commodity: 'Hacienda Isleña y Rural',
        unitLabel: 'cabezas',
        capacityLabel: '38 cabezas',
        dropoffAnchorId: 'lm_meat_biogas',
        drawOutputUnits: 0,
        deliverInputUnits: 15,
        isExternalTrip: origin === N.PORTAL_087_SAN_PEDRO_SUR,
      };
    },
  },
  {
    id: 'truck_vactor_1',
    kind: 'truck_vactor',
    category: 'Entidad Ancla',
    name: 'Camión Atmosférico / Vactor COOSPRAL',
    entityName: 'COOSPRAL — Cooperativa de Agua y Saneamiento',
    anchorId: 'coospral_water',
    modality: 'road',
    speedWorld: 4.4,
    yBase: 0.56,
    loadDurationSec: 4.6,
    unloadDurationSec: 4.4,
    corridor: 'Ramallo Cabecera ↔ Villa Ramallo ↔ COMIRSA (Red Cloacal)',
    description:
      'Mantenimiento hidráulico de red cloacal, recolección de lodos y soporte de agua regenerada industrial.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        const dest = rng.pickDifferent(
          [N.LOC_VILLA_RAMALLO, N.BAY_COMIRSA, N.LOC_SAVIO],
          prevDest,
        );
        return {
          originNodeId: N.BAY_COOSPRAL,
          destNodeId: dest,
          commodity: 'Agua Regenerada y Servicio Vactor',
          unitLabel: 'm³ agua',
          capacityLabel: '12 m³',
          pickupAnchorId: 'coospral_water',
          dropoffAnchorId: dest === N.BAY_COMIRSA ? 'lm_ind_park' : undefined,
          drawOutputUnits: 11,
          deliverInputUnits: dest === N.BAY_COMIRSA ? 10 : 0,
          isExternalTrip: false,
        };
      }
      const origin = rng.pick([N.LOC_VILLA_RAMALLO, N.LOC_RAMALLO]);
      return {
        originNodeId: origin,
        destNodeId: N.BAY_COOSPRAL,
        commodity: 'Lodos y Efluentes de Red',
        unitLabel: 'm³ lodos',
        capacityLabel: '12 m³',
        dropoffAnchorId: 'coospral_water',
        drawOutputUnits: 0,
        deliverInputUnits: 13,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'ambulance_1',
    kind: 'ambulance',
    category: 'Entidad Ancla',
    name: 'Ambulancia UTIM Tier 0',
    entityName: 'Hospital Regional José María Gomendio',
    anchorId: 'civic_health',
    modality: 'road',
    speedWorld: 7.4,
    yBase: 0.56,
    loadDurationSec: 2.6,
    unloadDurationSec: 2.8,
    corridor: 'Hospital Gomendio ↔ Localidades y Parajes (Cobertura Tier 0)',
    description:
      'Unidad de terapia intensiva móvil despachada desde Hospital Gomendio ante emergencias en todo el partido.',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        const dest = rng.pickDifferent(
          [
            N.LOC_VILLA_RAMALLO,
            N.LOC_SAVIO,
            N.LOC_PEREZ_MILLAN,
            N.PARAJE_ZINO,
            N.LOC_EL_PARAISO,
          ],
          prevDest,
        );
        return {
          originNodeId: N.BAY_CIVIC_HEALTH,
          destNodeId: dest,
          commodity: 'Despacho Médico UTIM Tier 0',
          unitLabel: 'equipo UTIM',
          capacityLabel: '1 unidad UTIM',
          pickupAnchorId: 'civic_health',
          drawOutputUnits: 8,
          deliverInputUnits: 0,
          isExternalTrip: false,
        };
      }
      const from = prevDest ?? N.LOC_VILLA_RAMALLO;
      return {
        originNodeId: from,
        destNodeId: N.BAY_CIVIC_HEALTH,
        commodity: 'Traslado Sanitario a Guardia',
        unitLabel: 'paciente',
        capacityLabel: 'UTIM activa',
        dropoffAnchorId: 'civic_health',
        drawOutputUnits: 0,
        deliverInputUnits: 10,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'patrol_rural_1',
    kind: 'patrol_rural',
    category: 'Entidad Ancla',
    name: 'Móvil 4×4 Patrulla Rural',
    entityName: 'Palacio Municipal & Seguridad Rural',
    anchorId: 'civic_health',
    modality: 'road',
    speedWorld: 4.9,
    yBase: 0.54,
    loadDurationSec: 3.0,
    unloadDurationSec: 2.8,
    corridor: 'Circuito Rural (Zino ↔ Mutti ↔ El Júpiter ↔ Paso El Tonelero)',
    description:
      'Patrullaje preventivo rural, resguardo de escuelas de campo y custodia ambiental de Paso El Tonelero.',
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const patrolLoop: ReadonlyArray<{node: string; anchor?: AnchorId}> = [
        {node: N.BAY_CIVIC_HEALTH, anchor: 'civic_health'},
        {node: N.PARAJE_ZINO},
        {node: N.PARAJE_MUTTI},
        {node: N.PARAJE_EL_JUPITER},
        {node: N.PARAJE_LAS_BAHAMAS},
        {node: N.BAY_GEOPARK_TONELERO, anchor: 'geopark_thermal'},
      ];
      const from = patrolLoop[tripIdx % patrolLoop.length];
      const to = patrolLoop[(tripIdx + 1) % patrolLoop.length];
      return {
        originNodeId: from.node,
        destNodeId: to.node,
        commodity: 'Patrulla Rural y Custodia PA',
        unitLabel: 'ronda',
        capacityLabel: 'Móvil 4×4',
        pickupAnchorId: from.anchor,
        dropoffAnchorId: to.anchor,
        drawOutputUnits: from.anchor ? 6 : 0,
        deliverInputUnits: to.anchor ? 10 : 0,
        isExternalTrip: false,
      };
    },
  },

  // =========================================================================
  // 8. SYNERGY VEHICLES (Unlocked dynamically when synergy is built)
  // =========================================================================
  {
    id: 'truck_mixer_1',
    kind: 'truck_mixer',
    category: 'Sinergia',
    name: 'Hormigonera / Batea de Escoria',
    entityName: 'Sinergia #1: Escoria Vial (syn_escoria)',
    anchorId: 'lm_steelworks',
    modality: 'road',
    speedWorld: 4.3,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.5,
    corridor: 'Acería Ternium – Villa Ramallo – Obras Viales',
    description:
      'Carga agregados de escoria siderúrgica en Ternium 0→100% para pavimento y premoldeados en obras locales.',
    activeWhen: (s) => hasSynergy(s, 'syn_escoria'),
    pickMission(_graph, rng, _cur, prevDest) {
      const dest = rng.pickDifferent(
        [N.LOC_VILLA_RAMALLO, N.LOC_SAVIO, N.LOC_PEREZ_MILLAN, N.PARAJE_ZINO],
        prevDest,
      );
      return {
        originNodeId: N.BAY_TERNIUM,
        destNodeId: dest,
        commodity: 'Escoria Siderúrgica y Hormigón',
        unitLabel: 'm³ mezcla',
        capacityLabel: '10 m³',
        pickupAnchorId: 'lm_steelworks',
        drawOutputUnits: 12,
        deliverInputUnits: 0,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'truck_modular_1',
    kind: 'truck_modular',
    category: 'Sinergia',
    name: 'Carretón de Vivienda Modular / Silos',
    entityName: 'Sinergia #2: Polo Metalmecánico (syn_metalmecanica)',
    anchorId: 'lm_wood_plant',
    modality: 'road',
    speedWorld: 3.8,
    yBase: 0.56,
    loadDurationSec: 5.8,
    unloadDurationSec: 5.2,
    corridor: 'Fiplasto / Ternium – Villa Ramallo – Ramallo – RN 9',
    description:
      'Traslada módulos habitacionales en steel framing y paneles CLT desde el polo metalmecánico-maderero.',
    activeWhen: (s) => hasSynergy(s, 'syn_metalmecanica'),
    pickMission(_graph, rng, _cur, prevDest) {
      const origin = rng.pick([N.BAY_FIPLASTO, N.BAY_TERNIUM]);
      const dest = rng.pickDifferent(
        [
          N.LOC_VILLA_RAMALLO,
          N.LOC_RAMALLO,
          N.PORTAL_RN9_SAN_PEDRO,
          N.PORTAL_RN9_SAN_NICOLAS,
        ],
        prevDest,
      );
      return {
        originNodeId: origin,
        destNodeId: dest,
        commodity: 'Módulos Steel Framing y Silos',
        unitLabel: 'módulo',
        capacityLabel: '1 vivienda modular',
        pickupAnchorId: origin === N.BAY_FIPLASTO ? 'lm_wood_plant' : 'lm_steelworks',
        drawOutputUnits: 12,
        deliverInputUnits: 0,
        isExternalTrip:
          dest === N.PORTAL_RN9_SAN_PEDRO || dest === N.PORTAL_RN9_SAN_NICOLAS,
      };
    },
  },
  {
    id: 'tanker_bio_1',
    kind: 'tanker_bio',
    category: 'Sinergia',
    name: 'Cisterna Biodiésel / Fertilizante Líquido',
    entityName: 'Sinergia #4 Biodiésel / #6 Fertilizantes',
    anchorId: 'lm_coop_silos',
    modality: 'road',
    speedWorld: 4.8,
    yBase: 0.56,
    loadDurationSec: 4.8,
    unloadDurationSec: 4.2,
    corridor: 'Puerto Bunge / Cooperativa ↔ Corredor Rural RP 51',
    description:
      'Distribuye biodiésel y fertilizantes órgano-minerales hacia productores rurales y el parque industrial.',
    activeWhen: (s) =>
      hasSynergy(s, 'syn_biodiesel') || hasSynergy(s, 'syn_fertilizantes'),
    pickMission(_graph, rng, _cur, prevDest) {
      const origin = rng.pick([N.BAY_BUNGE_ROAD, N.BAY_COOPERATIVA]);
      const dest = rng.pickDifferent(
        [N.PARAJE_ZINO, N.PARAJE_MUTTI, N.LOC_PEREZ_MILLAN, N.BAY_COMIRSA],
        prevDest,
      );
      return {
        originNodeId: origin,
        destNodeId: dest,
        commodity: 'Biodiésel B100 y Biofertilizante',
        unitLabel: 'kL bio',
        capacityLabel: '32.000 L',
        pickupAnchorId: origin === N.BAY_BUNGE_ROAD ? 'lm_grain_port' : 'lm_coop_silos',
        dropoffAnchorId: dest === N.BAY_COMIRSA ? 'lm_ind_park' : undefined,
        drawOutputUnits: 11,
        deliverInputUnits: dest === N.BAY_COMIRSA ? 11 : 0,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'drone_port_1',
    kind: 'drone_port',
    category: 'Sinergia',
    name: 'Dron Autónomo Smart Port & Telemetría',
    entityName: 'Sinergia #7 Data Center / #8 IndTech Smart Port',
    anchorId: 'lm_grain_port',
    modality: 'air',
    speedWorld: 6.8,
    yBase: 0.65,
    loadDurationSec: 2.5,
    unloadDurationSec: 2.5,
    corridor: 'Corredor Aéreo Costero (Puerto Bunge ↔ Ramallo ↔ Tonelero ↔ COMIRSA)',
    description:
      'Vuelo autónomo de inspección espectrométrica EUDR/CBAM, batimetría del Paraná y telemetría ambiental.',
    activeWhen: (s) =>
      hasSynergy(s, 'syn_indtech') || hasSynergy(s, 'syn_datacenter'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const airLoop: ReadonlyArray<{node: string; anchor: AnchorId}> = [
        {node: N.AIR_BUNGE, anchor: 'lm_grain_port'},
        {node: N.AIR_RAMALLO, anchor: 'civic_health'},
        {node: N.AIR_TONELERO, anchor: 'geopark_thermal'},
        {node: N.AIR_COMIRSA, anchor: 'lm_ind_park'},
        {node: N.AIR_TERNIUM, anchor: 'lm_steelworks'},
      ];
      const from = airLoop[tripIdx % airLoop.length];
      const to = airLoop[(tripIdx + 1) % airLoop.length];
      return {
        originNodeId: from.node,
        destNodeId: to.node,
        commodity: 'Telemetría LiDAR / EUDR',
        unitLabel: 'paquetes',
        capacityLabel: 'Escaneo 4K/LiDAR',
        pickupAnchorId: from.anchor,
        dropoffAnchorId: to.anchor,
        drawOutputUnits: 4,
        deliverInputUnits: 6,
        isExternalTrip: false,
      };
    },
  },

  // =========================================================================
  // 9. 2040 MODULAR SLOT VEHICLES (Unlocked dynamically via isModuleActive)
  // =========================================================================
  {
    id: 'tanker_h2_1',
    kind: 'tanker_h2',
    category: 'Slot 2040',
    name: 'Tubo-Remolque de Hidrógeno Verde (H₂)',
    entityName: 'Slot M1.2-PRK (COMIRSA 500 kV)',
    anchorId: 'lm_ind_park',
    modality: 'road',
    speedWorld: 5.2,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.5,
    corridor: 'COMIRSA 500 kV – Camino de la Costa – Ternium H₂-DRI / Puerto',
    description:
      'Presuriza H₂ verde 0→100% en electrólisis COMIRSA y abastece hornos H₂-DRI de Ternium y celdas portuarias.',
    activeWhen: (s) => isModuleActive(s, 'M1.2-PRK'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const dest = tripIdx % 2 === 0 ? N.BAY_TERNIUM : N.BAY_BUNGE_ROAD;
      return {
        originNodeId: N.BAY_COMIRSA,
        destNodeId: dest,
        commodity: 'Hidrógeno Verde Presurizado (H₂)',
        unitLabel: 'kg H₂',
        capacityLabel: '1.100 kg H₂ (500 bar)',
        pickupAnchorId: 'lm_ind_park',
        dropoffAnchorId: dest === N.BAY_TERNIUM ? 'lm_steelworks' : 'lm_grain_port',
        drawOutputUnits: 12,
        deliverInputUnits: 15,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'tanker_rng_1',
    kind: 'tanker_rng',
    category: 'Slot 2040',
    name: 'Cisterna RNG / Bio-CO₂ / SAF',
    entityName: 'Slot M3.1-FRG (Frigorífico ArreBeef)',
    anchorId: 'lm_meat_biogas',
    modality: 'road',
    speedWorld: 5.0,
    yBase: 0.56,
    loadDurationSec: 5.0,
    unloadDurationSec: 4.5,
    corridor: 'ArreBeef (Pérez Millán) – RP 51 – Ternium / Ramallo',
    description:
      'Carga biometano RNG y bio-CO₂ puro 0→100% en ArreBeef para carbonatación en Ternium y bio-resinas en Fiplasto.',
    activeWhen: (s) => isModuleActive(s, 'M3.1-FRG'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const targets: ReadonlyArray<{node: string; anchor?: AnchorId}> = [
        {node: N.BAY_TERNIUM, anchor: 'lm_steelworks'},
        {node: N.BAY_FIPLASTO, anchor: 'lm_wood_plant'},
        {node: N.LOC_RAMALLO},
      ];
      const target = targets[tripIdx % targets.length];
      return {
        originNodeId: N.BAY_ARREBEEF,
        destNodeId: target.node,
        commodity: 'Biometano RNG y Bio-CO₂ Puro',
        unitLabel: 'Nm³ gas',
        capacityLabel: '26.000 Nm³',
        pickupAnchorId: 'lm_meat_biogas',
        dropoffAnchorId: target.anchor,
        drawOutputUnits: 12,
        deliverInputUnits: target.anchor ? 14 : 0,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'agrobot_rtk_1',
    kind: 'agrobot_rtk',
    category: 'Slot 2040',
    name: 'Unidad Agro-Robótica Eléctrica RTK',
    entityName: 'Slot M3.3-COP (Cooperativa Agraria)',
    anchorId: 'lm_coop_silos',
    modality: 'road',
    speedWorld: 2.9,
    yBase: 0.54,
    loadDurationSec: 4.0,
    unloadDurationSec: 3.6,
    corridor: 'Cooperativa Agraria ↔ Paraje Zino ↔ El Júpiter ↔ Paraje Mutti',
    description:
      'Enjambre agro-robótico solar-BESS para labranza cero y captura de datos de carbono en suelo EUDR.',
    activeWhen: (s) => isModuleActive(s, 'M3.3-COP'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const ruralLoop: ReadonlyArray<{node: string; anchor?: AnchorId}> = [
        {node: N.BAY_COOPERATIVA, anchor: 'lm_coop_silos'},
        {node: N.PARAJE_ZINO},
        {node: N.PARAJE_EL_JUPITER},
        {node: N.PARAJE_MUTTI},
      ];
      const from = ruralLoop[tripIdx % ruralLoop.length];
      const to = ruralLoop[(tripIdx + 1) % ruralLoop.length];
      return {
        originNodeId: from.node,
        destNodeId: to.node,
        commodity: 'Cero-Labranza RTK y Datos EUDR',
        unitLabel: 'ha escaneadas',
        capacityLabel: '120 ha/ciclo',
        pickupAnchorId: from.anchor,
        dropoffAnchorId: to.anchor,
        drawOutputUnits: from.anchor ? 6 : 0,
        deliverInputUnits: to.anchor ? 12 : 0,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'metro_tram_1',
    kind: 'metro_tram',
    category: 'Slot 2040',
    name: 'Metro-Tranvía Eléctrico Autónomo Mitre',
    entityName: 'Slot M5.1-FER (Red Ferroviaria)',
    anchorId: 'rail_network',
    modality: 'rail',
    speedWorld: 8.2,
    yBase: 0.58,
    loadDurationSec: 3.6,
    unloadDurationSec: 3.2,
    corridor: 'Corredor FC Mitre (Savio ↔ Villa Ramallo ↔ El Paraíso)',
    description:
      'Formación eléctrica autónoma de 3 coches que aborda pasajeros 0→100% entre Savio, Villa Ramallo y El Paraíso.',
    activeWhen: (s) => isModuleActive(s, 'M5.1-FER'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const stations: ReadonlyArray<string> = [
        N.RAIL_SAVIO,
        N.RAIL_VILLA_RAMALLO,
        N.RAIL_EL_PARAISO,
        N.RAIL_VILLA_RAMALLO,
      ];
      const from = stations[tripIdx % stations.length];
      const to = stations[(tripIdx + 1) % stations.length];
      return {
        originNodeId: from,
        destNodeId: to,
        commodity: 'Pasajeros Metro-Tranvía Mitre',
        unitLabel: 'pasajeros',
        capacityLabel: '210 pax',
        pickupAnchorId: from === N.RAIL_VILLA_RAMALLO ? 'rail_network' : undefined,
        dropoffAnchorId: to === N.RAIL_VILLA_RAMALLO ? 'rail_network' : undefined,
        drawOutputUnits: from === N.RAIL_VILLA_RAMALLO ? 8 : 0,
        deliverInputUnits: to === N.RAIL_VILLA_RAMALLO ? 10 : 0,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'ecoshuttle_1',
    kind: 'ecoshuttle',
    category: 'Slot 2040',
    name: 'Lanzadera Eléctrica Turística (≤45 dBA)',
    entityName: 'Eje 7: Geoparque, Termas y Cupos (M7.1–M7.3)',
    anchorId: 'geopark_thermal',
    modality: 'road',
    speedWorld: 4.8,
    yBase: 0.56,
    loadDurationSec: 3.8,
    unloadDurationSec: 3.4,
    corridor: 'Circuito El Paraíso ↔ Termas ↔ Villa Ramallo ↔ Paso El Tonelero',
    description:
      'Minibús eléctrico silencioso que aborda visitantes 0→100% cuidando la capacidad de carga del Geoparque.',
    activeWhen: (s) =>
      isModuleActive(s, 'M7.1-GEO') ||
      isModuleActive(s, 'M7.2-TER') ||
      isModuleActive(s, 'M7.3-PAT'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const tourStops: ReadonlyArray<{node: string; anchor?: AnchorId}> = [
        {node: N.LOC_EL_PARAISO},
        {node: N.BAY_TERMAS, anchor: 'geopark_thermal'},
        {node: N.LOC_VILLA_RAMALLO},
        {node: N.BAY_GEOPARK_TONELERO, anchor: 'geopark_thermal'},
      ];
      const from = tourStops[tripIdx % tourStops.length];
      const to = tourStops[(tripIdx + 1) % tourStops.length];
      return {
        originNodeId: from.node,
        destNodeId: to.node,
        commodity: 'Visitantes Geoparque y Termas',
        unitLabel: 'turistas',
        capacityLabel: '28 turistas',
        pickupAnchorId: from.anchor,
        dropoffAnchorId: to.anchor,
        drawOutputUnits: from.anchor ? 9 : 0,
        deliverInputUnits: to.anchor ? 12 : 0,
        isExternalTrip: false,
      };
    },
  },

  // =========================================================================
  // 10. LOCAL WORKS & CLIMATE EMERGENCY VEHICLES
  // =========================================================================
  {
    id: 'grader_vial_1',
    kind: 'grader_vial',
    category: 'Obra / Emergencia',
    name: 'Motoniveladora / Maquinaria Vial',
    entityName: 'Obras Rurales (Base Vial Las Bahamas, Mutti, El Júpiter)',
    modality: 'road',
    speedWorld: 2.6,
    yBase: 0.54,
    loadDurationSec: 3.5,
    unloadDurationSec: 3.5,
    corridor: 'Caminos Rurales de Tierra (Las Bahamas ↔ Zino ↔ Mutti ↔ El Júpiter)',
    description:
      'Perfilado, abovedado y consolidación con tosca para mantener operativa la red vial rural del interior.',
    activeWhen: (s) =>
      hasWork(s, 'w_base_vial') ||
      hasWork(s, 'w_entoscado_mutti') ||
      hasWork(s, 'w_acceso_el_jupiter'),
    pickMission(_graph, _rng, _cur, _prevDest, tripIdx) {
      const workLoop: ReadonlyArray<string> = [
        N.PARAJE_LAS_BAHAMAS,
        N.PARAJE_EL_JUPITER,
        N.PARAJE_ZINO,
        N.PARAJE_MUTTI,
      ];
      const from = workLoop[tripIdx % workLoop.length];
      const to = workLoop[(tripIdx + 1) % workLoop.length];
      return {
        originNodeId: from,
        destNodeId: to,
        commodity: 'Consolidación y Entoscado Rural',
        unitLabel: 'km perfilados',
        capacityLabel: 'Frente Vial 180 HP',
        drawOutputUnits: 0,
        deliverInputUnits: 0,
        isExternalTrip: false,
      };
    },
  },
  {
    id: 'fire_truck_1',
    kind: 'fire_truck',
    category: 'Obra / Emergencia',
    name: 'Autobomba / Brigada de Emergencias',
    entityName: 'Defensa Civil · Humo Isleño y Crecidas del Paraná',
    anchorId: 'civic_health',
    modality: 'road',
    speedWorld: 7.0,
    yBase: 0.56,
    loadDurationSec: 2.5,
    unloadDurationSec: 3.2,
    corridor: 'Ramallo Cabecera ↔ Camino de la Costa ↔ Paso El Tonelero ↔ Savio',
    description:
      'Despliegue rápido de bomberos y Defensa Civil ante humo isleño (>25%) o alerta hidrométrica del Paraná.',
    activeWhen: (s) => s.islandSmokeLevel > 0.25 || s.riverAlert !== 'normal',
    pickMission(_graph, rng, _cur, prevDest, tripIdx) {
      if (tripIdx % 2 === 0) {
        const dest = rng.pickDifferent(
          [N.BAY_GEOPARK_TONELERO, N.LOC_SAVIO, N.BAY_BUNGE_ROAD],
          prevDest,
        );
        return {
          originNodeId: N.BAY_CIVIC_HEALTH,
          destNodeId: dest,
          commodity: 'Brigada Forestal y Defensa Civil',
          unitLabel: 'dotación',
          capacityLabel: '4.500 L agua + espuma',
          pickupAnchorId: 'civic_health',
          drawOutputUnits: 8,
          deliverInputUnits: 0,
          isExternalTrip: false,
        };
      }
      return {
        originNodeId: prevDest ?? N.BAY_GEOPARK_TONELERO,
        destNodeId: N.BAY_CIVIC_HEALTH,
        commodity: 'Reabastecimiento Autobomba',
        unitLabel: 'dotación',
        capacityLabel: '4.500 L agua',
        dropoffAnchorId: 'civic_health',
        drawOutputUnits: 0,
        deliverInputUnits: 8,
        isExternalTrip: false,
      };
    },
  },
];

// ============================================================================
// RUNTIME INTERNAL STATE
// ============================================================================

interface VehicleInternal {
  agent: LogisticsVehicleAgent;
  blueprint: VehicleBlueprint;
  mission: TripMission;
  cumDists: number[];
  tripCounter: number;
  currentNodeId: string;
  /** Current smoothed right-hand lateral lane offset in world units. */
  curLaneX: number;
  curLaneZ: number;
  /** Whether the active route begins/ends at an anchor_bay (tapers offset to 0). */
  routeStartsAtBay: boolean;
  routeEndsAtBay: boolean;
}

export interface LogisticsRuntime {
  graph: LogisticsGraph;
  entities: Record<AnchorId, EntityLogisticsState>;
  entityActivity: Record<AnchorId, number>;
  vehicles: VehicleInternal[];
  vehicleMap: Map<string, VehicleInternal>;
  rng: SeededRng;
  tripSeedCounter: number;
  globalEfficiencyFactor: number;
  totalDeliveries: number;
  graphRevision: number;
  infraSignature: string;
  lastRuralRoadAvg: number;
}

// ============================================================================
// PATH GEOMETRY, RIGHT-HAND LANE OFFSET (ARGENTINA) & POSE SAMPLING HELPERS
// ============================================================================

const ROAD_LANE_OFFSET = 0.21;
const PANAMAX_LANE_OFFSET = 0.45;
const BAY_TAPER_DIST = 0.7;
const CORNER_BLEND_DIST = 0.55;
const MAX_MITER_SCALE = 1.35;

function getBaseLaneOffset(
  modality: LogisticsModality,
  kind: VehicleKind,
): number {
  if (modality === 'road') return ROAD_LANE_OFFSET;
  if (modality === 'water' && kind === 'panamax') return PANAMAX_LANE_OFFSET;
  return 0;
}

function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function lerpAngle(from: number, to: number, alpha: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * clamp(alpha, 0, 1);
}

function segmentUnitRight(
  pts: [number, number][],
  segIdx: number,
): [number, number] | null {
  const ax = pts[segIdx][0];
  const az = pts[segIdx][1];
  const bx = pts[segIdx + 1][0];
  const bz = pts[segIdx + 1][1];
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len <= 1e-5) return null;
  const ux = dx / len;
  const uz = dz / len;
  // Right-hand perpendicular in Three.js (+X East, +Z South, +Y Up): right = (-uz, +ux)
  return [-uz, ux];
}

/**
 * Computes a clamped miter right-hand unit vector at interior polyline vertex `vertIdx`
 * so the target lane offset is C0-continuous across intersections and bends.
 */
function vertexMiterRight(
  pts: [number, number][],
  vertIdx: number,
): [number, number] | null {
  const rPrev = segmentUnitRight(pts, vertIdx - 1);
  const rNext = segmentUnitRight(pts, vertIdx);
  if (!rPrev) return rNext;
  if (!rNext) return rPrev;
  const bx = rPrev[0] + rNext[0];
  const bz = rPrev[1] + rNext[1];
  const bLen = Math.hypot(bx, bz);
  if (bLen < 1e-4) {
    // 180-degree reversal: pass cleanly through centerline pivot without spike
    return [0, 0];
  }
  const mx = bx / bLen;
  const mz = bz / bLen;
  const dot = mx * rNext[0] + mz * rNext[1];
  const miterScale = clamp(1 / Math.max(0.35, dot), 1.0, MAX_MITER_SCALE);
  return [mx * miterScale, mz * miterScale];
}

function computeCumDists(pts: [number, number][]): {
  cumDists: number[];
  totalLen: number;
} {
  if (pts.length === 0) return {cumDists: [0], totalLen: 0};
  const cumDists = new Array<number>(pts.length);
  cumDists[0] = 0;
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cumDists[i] = total;
  }
  return {cumDists, totalLen: total};
}

function sampleRoutePose(
  pts: [number, number][],
  cumDists: number[],
  dist: number,
  fallbackHeading: number,
  baseLaneOffset = 0,
  routeStartsAtBay = false,
  routeEndsAtBay = false,
): {
  x: number;
  z: number;
  heading: number;
  targetLaneX: number;
  targetLaneZ: number;
} {
  if (pts.length === 0) {
    return {x: 0, z: 0, heading: fallbackHeading, targetLaneX: 0, targetLaneZ: 0};
  }
  if (pts.length === 1) {
    return {
      x: pts[0][0],
      z: pts[0][1],
      heading: fallbackHeading,
      targetLaneX: 0,
      targetLaneZ: 0,
    };
  }

  const total = cumDists[cumDists.length - 1];
  const d = clamp(dist, 0, total);
  const numSegs = cumDists.length - 1;

  // Locate active segment
  let segIdx = 0;
  for (let i = 0; i < numSegs; i++) {
    if (d <= cumDists[i + 1] || i === numSegs - 1) {
      segIdx = i;
      break;
    }
  }

  const segStart = cumDists[segIdx];
  const segLen = cumDists[segIdx + 1] - segStart;
  const f = segLen > 1e-6 ? clamp((d - segStart) / segLen, 0, 1) : 0;
  const ax = pts[segIdx][0];
  const az = pts[segIdx][1];
  const bx = pts[segIdx + 1][0];
  const bz = pts[segIdx + 1][1];
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const heading = len > 1e-5 ? Math.atan2(-dx, -dz) : fallbackHeading;

  let targetLaneX = 0;
  let targetLaneZ = 0;

  if (baseLaneOffset > 0 && len > 1e-5) {
    // Right-hand perpendicular vector: (-uz, +ux)
    let rx = -dz / len;
    let rz = dx / len;

    // Smoothly blend into clamped vertex miters near interior corners so turns are C0-continuous
    const blendSpan = Math.min(CORNER_BLEND_DIST, segLen * 0.45);
    if (blendSpan > 1e-4) {
      const distFromStart = d - segStart;
      const distToEnd = cumDists[segIdx + 1] - d;
      if (segIdx > 0 && distFromStart < blendSpan) {
        const miter = vertexMiterRight(pts, segIdx);
        if (miter) {
          const w = smoothstep01(distFromStart / blendSpan);
          rx = miter[0] + (rx - miter[0]) * w;
          rz = miter[1] + (rz - miter[1]) * w;
        }
      } else if (segIdx < numSegs - 1 && distToEnd < blendSpan) {
        const miter = vertexMiterRight(pts, segIdx + 1);
        if (miter) {
          const w = smoothstep01(distToEnd / blendSpan);
          rx = miter[0] + (rx - miter[0]) * w;
          rz = miter[1] + (rz - miter[1]) * w;
        }
      }
    }

    // Taper smoothly to 0 within ~0.7 wu of anchor_bay stops so parked vehicles align cleanly
    const startTaper = routeStartsAtBay ? smoothstep01(d / BAY_TAPER_DIST) : 1;
    const endTaper = routeEndsAtBay
      ? smoothstep01((total - d) / BAY_TAPER_DIST)
      : 1;
    const taper = startTaper * endTaper;

    targetLaneX = rx * baseLaneOffset * taper;
    targetLaneZ = rz * baseLaneOffset * taper;
  }

  return {
    x: ax + dx * f,
    z: az + dz * f,
    heading,
    targetLaneX,
    targetLaneZ,
  };
}

/**
 * Applies a sampled route pose to a vehicle, either snapping its lateral lane
 * offset immediately (initial spawn / external portal entry) or exponentially
 * smoothing both lane offset and heading across frames and turns.
 */
function applyPoseWithLaneOffset(
  v: VehicleInternal,
  dist: number,
  dtEff: number,
  snap: boolean,
): void {
  const agent = v.agent;
  const baseOffset = getBaseLaneOffset(agent.modality, agent.kind);
  const pose = sampleRoutePose(
    agent.routeWorldPts,
    v.cumDists,
    dist,
    agent.heading,
    baseOffset,
    v.routeStartsAtBay,
    v.routeEndsAtBay,
  );

  if (snap || dtEff <= 0) {
    v.curLaneX = pose.targetLaneX;
    v.curLaneZ = pose.targetLaneZ;
    agent.heading = pose.heading;
  } else {
    const laneRate = agent.modality === 'water' ? 5 : 10;
    const laneAlpha = 1 - Math.exp(-dtEff * laneRate);
    let dlx = (pose.targetLaneX - v.curLaneX) * laneAlpha;
    let dlz = (pose.targetLaneZ - v.curLaneZ) * laneAlpha;
    // Cap lateral drift rate relative to forward speed so sharp U-turns / dock demolitions never pop sideways
    const maxLatStep = Math.max(0.015, agent.speedWorld * dtEff * 0.55);
    const dlLen = Math.hypot(dlx, dlz);
    if (dlLen > maxLatStep) {
      const s = maxLatStep / dlLen;
      dlx *= s;
      dlz *= s;
    }
    v.curLaneX += dlx;
    v.curLaneZ += dlz;
    const headingAlpha = 1 - Math.exp(-dtEff * (agent.modality === 'water' ? 6 : 14));
    agent.heading = lerpAngle(agent.heading, pose.heading, headingAlpha);
  }

  agent.worldX = pose.x + v.curLaneX;
  agent.worldZ = pose.z + v.curLaneZ;
}

function computeVehicleY(
  modality: LogisticsModality,
  yBase: number,
  paranaLevel: number,
): number {
  if (modality === 'water') {
    return -0.34 + (paranaLevel / 4.5) * 0.58 + 0.05;
  }
  return yBase;
}

function resolveFallbackNodeId(
  graph: LogisticsGraph,
  v: VehicleInternal,
  avoidNodeId?: string,
): string {
  if (v.agent.modality === 'water') {
    const preferred =
      v.agent.kind === 'barge' ? N.WATER_RAMALLO_COAST : N.WATER_BUNGE_BERTH;
    if (preferred !== avoidNodeId && graph.nodes.has(preferred)) {
      return preferred;
    }
    const alt =
      preferred === N.WATER_BUNGE_BERTH
        ? N.WATER_RAMALLO_COAST
        : N.WATER_BUNGE_BERTH;
    if (alt !== avoidNodeId && graph.nodes.has(alt)) {
      return alt;
    }
  }
  const nearest = findNearestGraphNode(
    graph,
    v.agent.worldX,
    v.agent.worldZ,
    v.agent.modality,
  );
  if (nearest && nearest.id !== avoidNodeId) {
    return nearest.id;
  }
  for (const node of graph.nodes.values()) {
    if (node.modality === v.agent.modality && node.id !== avoidNodeId) {
      return node.id;
    }
  }
  return nearest?.id ?? N.LOC_RAMALLO;
}

function assignRoute(
  runtime: LogisticsRuntime,
  v: VehicleInternal,
  fromNodeId: string,
  toNodeId: string,
  paranaLevel: number,
  snapLane = true,
): void {
  const safeFrom = runtime.graph.nodes.has(fromNodeId)
    ? fromNodeId
    : resolveFallbackNodeId(runtime.graph, v, toNodeId);
  const safeTo = runtime.graph.nodes.has(toNodeId)
    ? toNodeId
    : resolveFallbackNodeId(runtime.graph, v, safeFrom);

  const seed = ++runtime.tripSeedCounter;
  const pts = findPath(
    runtime.graph,
    safeFrom,
    safeTo,
    v.agent.modality,
    seed,
  );
  const {cumDists, totalLen} = computeCumDists(pts);
  v.agent.routeWorldPts = pts;
  v.agent.routeTotalLen = totalLen;
  v.agent.progressDist = 0;
  v.cumDists = cumDists;
  v.routeStartsAtBay = runtime.graph.nodes.get(safeFrom)?.kind === 'anchor_bay';
  v.routeEndsAtBay = runtime.graph.nodes.get(safeTo)?.kind === 'anchor_bay';

  v.agent.worldY = computeVehicleY(
    v.agent.modality,
    v.blueprint.yBase,
    paranaLevel,
  );
  if (snapLane) {
    applyPoseWithLaneOffset(v, 0, 0, true);
  } else {
    // Keep existing smoothed lateral offset so non-bay turnarounds never pop sideways
    const baseOffset = getBaseLaneOffset(v.agent.modality, v.agent.kind);
    const pose = sampleRoutePose(
      pts,
      cumDists,
      0,
      v.agent.heading,
      baseOffset,
      v.routeStartsAtBay,
      v.routeEndsAtBay,
    );
    v.agent.worldX = pose.x + v.curLaneX;
    v.agent.worldZ = pose.z + v.curLaneZ;
  }
}

/**
 * Re-routes a vehicle smoothly from its EXACT current `(worldX, worldZ)` pose
 * to a valid target graph node without teleporting or collapsing to a 0-length route.
 */
function assignRouteFromCurrentPose(
  runtime: LogisticsRuntime,
  v: VehicleInternal,
  targetNodeId: string,
  paranaLevel: number,
): void {
  const safeTarget = runtime.graph.nodes.has(targetNodeId)
    ? targetNodeId
    : resolveFallbackNodeId(runtime.graph, v);
  const curCenterX = v.agent.worldX - v.curLaneX;
  const curCenterZ = v.agent.worldZ - v.curLaneZ;
  const nearestStart =
    findNearestGraphNode(
      runtime.graph,
      curCenterX,
      curCenterZ,
      v.agent.modality,
      true,
    ) ??
    findNearestGraphNode(
      runtime.graph,
      curCenterX,
      curCenterZ,
      v.agent.modality,
      false,
    );

  const seed = ++runtime.tripSeedCounter;
  const graphPts = nearestStart
    ? findPath(
        runtime.graph,
        nearestStart.id,
        safeTarget,
        v.agent.modality,
        seed,
      )
    : [];

  const curPt: [number, number] = [curCenterX, curCenterZ];
  let pts: [number, number][];
  if (graphPts.length === 0) {
    const targetNode = runtime.graph.nodes.get(safeTarget);
    pts = targetNode ? [curPt, [targetNode.worldX, targetNode.worldZ]] : [curPt];
  } else {
    const d0 = Math.hypot(graphPts[0][0] - curPt[0], graphPts[0][1] - curPt[1]);
    pts = d0 > 0.05 ? [curPt, ...graphPts] : graphPts;
  }

  const {cumDists, totalLen} = computeCumDists(pts);
  v.agent.routeWorldPts = pts;
  v.agent.routeTotalLen = totalLen;
  v.agent.progressDist = 0;
  v.cumDists = cumDists;
  v.routeStartsAtBay = false;
  v.routeEndsAtBay = runtime.graph.nodes.get(safeTarget)?.kind === 'anchor_bay';
  v.agent.worldY = computeVehicleY(
    v.agent.modality,
    v.blueprint.yBase,
    paranaLevel,
  );
  // Preserve exact worldX/worldZ (center + existing curLane) so there is zero frame jump
  v.agent.worldX = pts[0][0] + v.curLaneX;
  v.agent.worldZ = pts[0][1] + v.curLaneZ;
}

/**
 * Reconciles all active vehicles after a graph rebuild (e.g. player demolished
 * a `river_dock`, `road`, or `rail_spur`) so no vehicle retains a stale deleted
 * node ID, teleports, or stalls on a zero-length route.
 */
function reconcileVehiclesAfterGraphRebuild(
  runtime: LogisticsRuntime,
  paranaLevel: number,
): void {
  const nodes = runtime.graph.nodes;
  for (let i = 0; i < runtime.vehicles.length; i++) {
    const v = runtime.vehicles[i];
    const originDeleted = !nodes.has(v.mission.originNodeId);
    const destDeleted = !nodes.has(v.mission.destNodeId);
    const currentDeleted = !nodes.has(v.currentNodeId);

    if (!originDeleted && !destDeleted && !currentDeleted) continue;

    if (originDeleted) {
      const fbOrigin = resolveFallbackNodeId(
        runtime.graph,
        v,
        nodes.has(v.mission.destNodeId) ? v.mission.destNodeId : undefined,
      );
      v.mission.originNodeId = fbOrigin;
      v.agent.originNodeId = fbOrigin;
      v.agent.originLabel = getNodeLabel(runtime.graph, fbOrigin);
    }

    if (destDeleted) {
      const fbDest = resolveFallbackNodeId(
        runtime.graph,
        v,
        v.mission.originNodeId,
      );
      v.mission.destNodeId = fbDest;
      v.agent.destNodeId = fbDest;
      v.agent.destLabel = getNodeLabel(runtime.graph, fbDest);
    }

    if (currentDeleted) {
      v.currentNodeId = resolveFallbackNodeId(runtime.graph, v);
    }

    // Re-route smoothly from current world position whenever the active phase target was deleted
    if (v.agent.phase === 'en_route_to_pickup' && originDeleted) {
      assignRouteFromCurrentPose(
        runtime,
        v,
        v.mission.originNodeId,
        paranaLevel,
      );
    } else if (v.agent.phase === 'loading' && originDeleted) {
      // Bay was demolished mid-loading: sail/drive empty to fallback pickup bay (preserves strict 0->100% departure rule)
      v.agent.phase = 'en_route_to_pickup';
      v.agent.loadRatio = 0;
      v.agent.bayWaitSec = 0;
      assignRouteFromCurrentPose(
        runtime,
        v,
        v.mission.originNodeId,
        paranaLevel,
      );
    } else if (v.agent.phase === 'en_route_to_dropoff' && destDeleted) {
      assignRouteFromCurrentPose(
        runtime,
        v,
        v.mission.destNodeId,
        paranaLevel,
      );
    } else if (v.agent.phase === 'unloading' && destDeleted) {
      // Destination dock/bay was demolished mid-unloading: continue smoothly to fallback dropoff
      v.agent.phase = 'en_route_to_dropoff';
      v.agent.bayWaitSec = 0;
      assignRouteFromCurrentPose(
        runtime,
        v,
        v.mission.destNodeId,
        paranaLevel,
      );
    }
  }
}

function applyMissionFields(
  graph: LogisticsGraph,
  v: VehicleInternal,
  mission: TripMission,
): void {
  v.mission = mission;
  v.agent.commodity = mission.commodity;
  v.agent.unitLabel = mission.unitLabel;
  v.agent.capacityLabel = mission.capacityLabel;
  v.agent.originNodeId = mission.originNodeId;
  v.agent.originLabel = getNodeLabel(graph, mission.originNodeId);
  v.agent.destNodeId = mission.destNodeId;
  v.agent.destLabel = getNodeLabel(graph, mission.destNodeId);
  v.agent.isExternalTrip = mission.isExternalTrip;
  v.agent.pickupAnchorId = mission.pickupAnchorId;
  v.agent.dropoffAnchorId = mission.dropoffAnchorId;
}

function spawnVehicleFromBlueprint(
  runtime: LogisticsRuntime,
  bp: VehicleBlueprint,
  paranaLevel: number,
  staggerIndex: number,
  initialLaunch: boolean,
): VehicleInternal {
  const mission = bp.pickMission(runtime.graph, runtime.rng, undefined, undefined, 0);
  const originNode = runtime.graph.nodes.get(mission.originNodeId);
  const startX = originNode?.worldX ?? 0;
  const startZ = originNode?.worldZ ?? 0;

  const agent: LogisticsVehicleAgent = {
    id: bp.id,
    kind: bp.kind,
    category: bp.category,
    name: bp.name,
    commodity: mission.commodity,
    unitLabel: mission.unitLabel,
    capacityLabel: mission.capacityLabel,
    entityName: bp.entityName,
    anchorId: bp.anchorId,
    modality: bp.modality,
    phase: 'loading',
    loadRatio: 0,
    originNodeId: mission.originNodeId,
    originLabel: getNodeLabel(runtime.graph, mission.originNodeId),
    destNodeId: mission.destNodeId,
    destLabel: getNodeLabel(runtime.graph, mission.destNodeId),
    routeWorldPts: [[startX, startZ]],
    routeTotalLen: 0,
    progressDist: 0,
    speedWorld: bp.speedWorld,
    worldX: startX,
    worldY: computeVehicleY(bp.modality, bp.yBase, paranaLevel),
    worldZ: startZ,
    heading: 0,
    bayWaitSec: 0,
    tripsCompleted: 0,
    isExternalTrip: mission.isExternalTrip,
    corridor: bp.corridor,
    description: bp.description,
    pickupAnchorId: mission.pickupAnchorId,
    dropoffAnchorId: mission.dropoffAnchorId,
  };

  const internal: VehicleInternal = {
    agent,
    blueprint: bp,
    mission,
    cumDists: [0],
    tripCounter: 0,
    currentNodeId: mission.originNodeId,
    curLaneX: 0,
    curLaneZ: 0,
    routeStartsAtBay: false,
    routeEndsAtBay: false,
  };

  if (initialLaunch) {
    // Stagger vehicles across phases so the diorama immediately shows
    // live loading bays, full outbound shipments, unloading, and empty returns!
    const bucket = staggerIndex % 4;
    if (bucket === 0) {
      // Mid-trip loaded (en_route_to_dropoff)
      assignRoute(
        runtime,
        internal,
        mission.originNodeId,
        mission.destNodeId,
        paranaLevel,
        true,
      );
      const frac = 0.15 + runtime.rng.next() * 0.65;
      agent.phase = 'en_route_to_dropoff';
      agent.loadRatio = 1;
      agent.progressDist = agent.routeTotalLen * frac;
      applyPoseWithLaneOffset(internal, agent.progressDist, 0, true);
    } else if (bucket === 1) {
      // Parked visibly at loading bay filling 0 -> 100%
      assignRoute(
        runtime,
        internal,
        mission.originNodeId,
        mission.destNodeId,
        paranaLevel,
        true,
      );
      agent.phase = 'loading';
      agent.loadRatio = 0.2 + runtime.rng.next() * 0.55;
      agent.bayWaitSec = agent.loadRatio * bp.loadDurationSec;
      agent.progressDist = 0;
    } else if (bucket === 2) {
      // Returning empty toward pickup bay (en_route_to_pickup)
      assignRoute(
        runtime,
        internal,
        mission.destNodeId,
        mission.originNodeId,
        paranaLevel,
        true,
      );
      const frac = 0.2 + runtime.rng.next() * 0.6;
      agent.phase = 'en_route_to_pickup';
      agent.loadRatio = 0;
      agent.progressDist = agent.routeTotalLen * frac;
      applyPoseWithLaneOffset(internal, agent.progressDist, 0, true);
    } else {
      // Parked at destination unloading (or mid-trip if destination is a border portal)
      const destNode = runtime.graph.nodes.get(mission.destNodeId);
      assignRoute(
        runtime,
        internal,
        mission.originNodeId,
        mission.destNodeId,
        paranaLevel,
        true,
      );
      if (destNode?.kind === 'portal') {
        const frac = 0.3 + runtime.rng.next() * 0.5;
        agent.phase = 'en_route_to_dropoff';
        agent.loadRatio = 1;
        agent.progressDist = agent.routeTotalLen * frac;
        applyPoseWithLaneOffset(internal, agent.progressDist, 0, true);
      } else {
        agent.phase = 'unloading';
        agent.loadRatio = 0.35 + runtime.rng.next() * 0.5;
        agent.bayWaitSec = (1 - agent.loadRatio) * bp.unloadDurationSec;
        agent.progressDist = agent.routeTotalLen;
        applyPoseWithLaneOffset(internal, agent.routeTotalLen, 0, true);
        internal.currentNodeId = mission.destNodeId;
      }
    }
  } else {
    // Dynamically unlocked vehicle (synergy / 2040 slot / work / emergency)
    // Spawns cleanly at its origin bay in 'loading' phase so it fills 0 -> 100% and departs!
    assignRoute(
      runtime,
      internal,
      mission.originNodeId,
      mission.destNodeId,
      paranaLevel,
      true,
    );
    agent.phase = 'loading';
    agent.loadRatio = 0;
    agent.bayWaitSec = 0;
  }

  return internal;
}

// ============================================================================
// PUBLIC API
// ============================================================================

/**
 * Creates a live, zero-React-re-render logistics runtime initialized from the
 * current Ramallo simulation state.
 */
export function createLogisticsRuntime(
  simState: RamalloSimState,
): LogisticsRuntime {
  const graph = buildLogisticsGraph(simState, 1);
  const entities = {} as Record<AnchorId, EntityLogisticsState>;
  const entityActivity = {} as Record<AnchorId, number>;

  for (const spec of ENTITY_SPECS) {
    entities[spec.anchorId] = {
      anchorId: spec.anchorId,
      name: spec.name,
      inputLabel: spec.inputLabel,
      outputLabel: spec.outputLabel,
      inputStock: spec.initialInput,
      outputStock: spec.initialOutput,
      deliveriesCompleted: 0,
      dispatchesCompleted: 0,
      efficiencyPct: 100,
    };
    entityActivity[spec.anchorId] = 0.5;
  }

  const runtime: LogisticsRuntime = {
    graph,
    entities,
    entityActivity,
    vehicles: [],
    vehicleMap: new Map<string, VehicleInternal>(),
    rng: makeRng(20260401),
    tripSeedCounter: 1,
    globalEfficiencyFactor: 1.0,
    totalDeliveries: 0,
    graphRevision: graph.revision,
    infraSignature: graph.infraSignature,
    lastRuralRoadAvg: simState.ruralRoadAvg ?? 65,
  };

  let stagger = 0;
  for (const bp of FLEET_BLUEPRINTS) {
    if (bp.activeWhen && !bp.activeWhen(simState)) continue;
    const v = spawnVehicleFromBlueprint(
      runtime,
      bp,
      simState.paranaLevel,
      stagger++,
      true,
    );
    runtime.vehicles.push(v);
    runtime.vehicleMap.set(v.agent.id, v);
  }

  return runtime;
}

/**
 * Synchronizes active fleet roster with unlocked synergies, active 2040 slots,
 * completed works, and live climate/river emergencies.
 */
function syncDynamicFleet(
  runtime: LogisticsRuntime,
  simState: RamalloSimState,
  paranaLevel: number,
): void {
  for (let i = 0; i < FLEET_BLUEPRINTS.length; i++) {
    const bp = FLEET_BLUEPRINTS[i];
    if (!bp.activeWhen) continue;
    const shouldBeActive = bp.activeWhen(simState);
    const existing = runtime.vehicleMap.get(bp.id);

    if (shouldBeActive && !existing) {
      const spawned = spawnVehicleFromBlueprint(
        runtime,
        bp,
        paranaLevel,
        runtime.vehicles.length,
        false,
      );
      runtime.vehicles.push(spawned);
      runtime.vehicleMap.set(bp.id, spawned);
    } else if (!shouldBeActive && existing) {
      runtime.vehicleMap.delete(bp.id);
      const idx = runtime.vehicles.indexOf(existing);
      if (idx >= 0) runtime.vehicles.splice(idx, 1);
    }
  }
}

/**
 * Advances entity input -> processing -> output stock buffers and smoothly
 * updates per-entity `efficiencyPct` (80..120) and `globalEfficiencyFactor` (0.94..1.08).
 */
function stepEntities(
  runtime: LogisticsRuntime,
  simState: RamalloSimState,
  dtEff: number,
  paranaLevel: number,
): void {
  const activeModulesByAnchor = new Map<AnchorId, number>();
  for (let i = 0; i < simState.modularAttachments.length; i++) {
    const att = simState.modularAttachments[i];
    if (att.status === 'active') {
      activeModulesByAnchor.set(
        att.anchorId,
        (activeModulesByAnchor.get(att.anchorId) ?? 0) + 1,
      );
    }
  }

  let effSum = 0;
  const smoothAlpha = 1 - Math.exp(-dtEff * 0.22);
  const activityDecay = Math.exp(-dtEff / 55);

  for (let i = 0; i < ENTITY_SPECS.length; i++) {
    const spec = ENTITY_SPECS[i];
    const ent = runtime.entities[spec.anchorId];

    // 1. Small base input trickle (strongest when low so plants never deadlock to 0,
    //    tapering off once vehicles supply healthy inventory)
    const trickleScale = ent.inputStock < 35 ? 1.0 : ent.inputStock < 65 ? 0.35 : 0.08;
    ent.inputStock = Math.min(
      100,
      ent.inputStock + spec.baseInputTrickle * trickleScale * dtEff,
    );

    // 2. Continuous processing: inputStock -> outputStock
    const inputFactor =
      ent.inputStock >= 30
        ? 0.85 + ((ent.inputStock - 30) / 70) * 0.55
        : ent.inputStock >= 8
          ? 0.35 + ((ent.inputStock - 8) / 22) * 0.5
          : 0.18;
    const outputHeadroom =
      ent.outputStock < 88 ? 1.0 : ent.outputStock < 96 ? 0.45 : 0.12;
    const convert = Math.min(
      ent.inputStock,
      spec.processRate * inputFactor * outputHeadroom * dtEff,
    );
    ent.inputStock = clamp(ent.inputStock - convert, 0, 100);
    ent.outputStock = clamp(ent.outputStock + convert, 0, 100);

    // 3. Ambient local retail/municipal draw keeps output dynamic in [30..85]
    if (ent.outputStock > 35) {
      const pressure = (ent.outputStock - 35) / 65;
      ent.outputStock = clamp(
        ent.outputStock - spec.ambientOutputDraw * (0.4 + pressure * 1.4) * dtEff,
        0,
        100,
      );
    }

    // 4. Decay recent throughput activity indicator
    runtime.entityActivity[spec.anchorId] = clamp(
      runtime.entityActivity[spec.anchorId] * activityDecay,
      0,
      1,
    );

    // 5. Compute smooth target efficiencyPct in [80, 120]
    let targetEff = 100;

    // Input starvation drag vs healthy supply
    if (ent.inputStock < 20) {
      targetEff -= ((20 - ent.inputStock) / 20) * 12;
    } else if (ent.inputStock >= 35 && ent.inputStock <= 90) {
      targetEff += 3;
    }

    // Output congestion drag if goods pile up unshipped
    if (ent.outputStock > 92) {
      targetEff -= ((ent.outputStock - 92) / 8) * 8;
    }

    // Recent real vehicle throughput bonus
    targetEff += (runtime.entityActivity[spec.anchorId] - 0.35) * 14;

    // Physical conditions (rural roads & Paraná river draft)
    if (spec.ruralSensitive) {
      targetEff += ((simState.ruralRoadAvg ?? 65) - 65) * 0.14;
    }
    if (spec.riverSensitive) {
      if (paranaLevel < 1.8) targetEff -= 6;
      else if (paranaLevel >= 2.2 && paranaLevel <= 3.6) targetEff += 3;
    }

    // Active 2040 modular slot bonus
    const activeMods = activeModulesByAnchor.get(spec.anchorId) ?? 0;
    targetEff += Math.min(8, activeMods * 3.5);

    targetEff = clamp(targetEff, 80, 120);
    ent.efficiencyPct = clamp(
      ent.efficiencyPct + (targetEff - ent.efficiencyPct) * smoothAlpha,
      80,
      120,
    );
    effSum += ent.efficiencyPct;
  }

  // Smoothly map average entity efficiencyPct (80..120) -> globalEfficiencyFactor (0.94..1.08)
  const avgEff = effSum / ENTITY_SPECS.length;
  const targetGlobal =
    avgEff >= 100
      ? 1.0 + ((avgEff - 100) / 20) * 0.08
      : 1.0 + ((avgEff - 100) / 20) * 0.06;
  runtime.globalEfficiencyFactor = clamp(
    runtime.globalEfficiencyFactor +
      (clamp(targetGlobal, 0.94, 1.08) - runtime.globalEfficiencyFactor) *
        smoothAlpha,
    0.94,
    1.08,
  );
}

/**
 * Transitions a vehicle cleanly to a fresh next mission after completing an
 * unloading cycle or exiting through an external border portal.
 */
function beginNextMission(
  runtime: LogisticsRuntime,
  v: VehicleInternal,
  paranaLevel: number,
  exitedViaPortal: boolean,
): void {
  const prevDest = v.mission.destNodeId;
  v.tripCounter += 1;
  const nextMission = v.blueprint.pickMission(
    runtime.graph,
    runtime.rng,
    v.currentNodeId,
    prevDest,
    v.tripCounter,
  );
  applyMissionFields(runtime.graph, v, nextMission);

  if (exitedViaPortal) {
    // Clean external portal recycling: re-enter from a fresh external portal
    // (different from the exit portal when available) and head straight to pickup!
    const modality = v.agent.modality;
    const originNode = runtime.graph.nodes.get(nextMission.originNodeId);
    if (originNode?.kind === 'portal') {
      // Next mission originates at an external portal (e.g. incoming raw material)
      v.currentNodeId = nextMission.originNodeId;
      assignRoute(
        runtime,
        v,
        nextMission.originNodeId,
        nextMission.destNodeId,
        paranaLevel,
      );
      v.agent.phase = 'loading';
      v.agent.loadRatio = 0;
      v.agent.bayWaitSec = 0;
      return;
    }

    // Next mission picks up inside Ramallo (e.g. Panamax entering to load at Puerto Bunge,
    // or truck returning from RN9 portal to pick up at Ternium/ArreBeef/Fiplasto)
    let entryPortal = prevDest;
    const portals = runtime.graph.portalIdsByModality[modality];
    if (modality === 'rail') {
      const originRailLine = originNode?.railLine;
      const matchingPortals = portals.filter(
        (pid) => runtime.graph.nodes.get(pid)?.railLine === originRailLine,
      );
      if (matchingPortals.length > 0) {
        entryPortal = runtime.rng.pickDifferent(matchingPortals, prevDest);
      }
    } else if (modality === 'water') {
      const riverPortals = [N.PORTAL_HIDROVIA_NORTE, N.PORTAL_HIDROVIA_SUR];
      entryPortal = runtime.rng.pickDifferent(riverPortals, prevDest);
    } else if (modality === 'road') {
      entryPortal = runtime.rng.pickDifferent(ROAD_EXTERNAL_PORTALS, prevDest);
    }

    v.currentNodeId = entryPortal;
    v.agent.phase = 'en_route_to_pickup';
    v.agent.loadRatio = 0;
    v.agent.bayWaitSec = 0;
    assignRoute(
      runtime,
      v,
      entryPortal,
      nextMission.originNodeId,
      paranaLevel,
      true,
    );
    return;
  }

  // Internal transition after unloading at currentNodeId (keep curLane so non-bay turnarounds don't pop)
  if (v.currentNodeId === nextMission.originNodeId) {
    // Immediately start boarding/loading 0 -> 100% at this bay/station
    assignRoute(
      runtime,
      v,
      nextMission.originNodeId,
      nextMission.destNodeId,
      paranaLevel,
      false,
    );
    v.agent.phase = 'loading';
    v.agent.loadRatio = 0;
    v.agent.bayWaitSec = 0;
  } else {
    // Drive empty to next pickup bay
    v.agent.phase = 'en_route_to_pickup';
    v.agent.loadRatio = 0;
    v.agent.bayWaitSec = 0;
    assignRoute(
      runtime,
      v,
      v.currentNodeId,
      nextMission.originNodeId,
      paranaLevel,
      false,
    );
  }
}

/**
 * Advances the entire logistics simulation in-place at 60 FPS with zero React
 * re-renders. Handles graph infra rebuild detection, entity production, and
 * 4-phase autonomous vehicle state machines.
 */
export function stepLogistics(
  runtime: LogisticsRuntime,
  simState: RamalloSimState,
  dtSec: number,
  simSpeed: 0 | 1 | 2 | 3,
  paranaLevel: number,
): void {
  // 1. Rebuild graph ONLY when player builds or demolishes roads / rail spurs / river docks
  const nextSig = computeInfraSignature(simState.tiles);
  if (nextSig !== runtime.infraSignature) {
    runtime.graphRevision += 1;
    runtime.graph = buildLogisticsGraph(simState, runtime.graphRevision);
    runtime.infraSignature = nextSig;
    runtime.lastRuralRoadAvg = simState.ruralRoadAvg ?? 65;
    reconcileVehiclesAfterGraphRebuild(runtime, paranaLevel);
  } else {
    // Cheap in-place dirt road weight refresh when ruralRoadAvg changes noticeably
    const curRural = simState.ruralRoadAvg ?? 65;
    if (Math.abs(curRural - runtime.lastRuralRoadAvg) >= 2) {
      updateGraphRoadWeights(runtime.graph, curRural);
      runtime.lastRuralRoadAvg = curRural;
    }
  }

  // 2. Sync dynamic synergy / 2040 slot / works / emergency vehicles
  syncDynamicFleet(runtime, simState, paranaLevel);

  // 3. When paused (simSpeed === 0), keep water elevations fresh and exit cleanly
  if (simSpeed === 0 || dtSec <= 0) {
    for (let i = 0; i < runtime.vehicles.length; i++) {
      const v = runtime.vehicles[i];
      if (v.agent.modality === 'water') {
        v.agent.worldY = computeVehicleY('water', v.blueprint.yBase, paranaLevel);
      }
    }
    return;
  }

  const speedMult = simSpeed === 1 ? 1 : simSpeed === 2 ? 2 : 3.5;
  const dtEff = Math.min(dtSec, 0.1) * speedMult;

  // 4. Advance entity production stocks and efficiency metrics
  stepEntities(runtime, simState, dtEff, paranaLevel);

  // 5. Advance all active vehicles through their 4-phase lifecycle
  const ruralFactor =
    0.82 + (clamp(simState.ruralRoadAvg ?? 65, 20, 100) / 100) * 0.24;
  const draftFactor = paranaLevel < 1.8 ? 0.82 : 1.0;

  for (let i = 0; i < runtime.vehicles.length; i++) {
    const v = runtime.vehicles[i];
    const agent = v.agent;
    const mission = v.mission;

    // Always keep water vessels riding smoothly on the dynamic Paraná level
    agent.worldY = computeVehicleY(agent.modality, v.blueprint.yBase, paranaLevel);

    switch (agent.phase) {
      case 'en_route_to_pickup': {
        let effSpeed = agent.speedWorld;
        if (agent.modality === 'water' && agent.kind === 'panamax') {
          effSpeed *= draftFactor;
        } else if (
          agent.modality === 'road' &&
          (agent.kind === 'truck_grain' ||
            agent.kind === 'truck_cattle' ||
            agent.kind === 'agrobot_rtk' ||
            agent.kind === 'grader_vial' ||
            agent.kind === 'patrol_rural')
        ) {
          effSpeed *= ruralFactor;
        }

        agent.progressDist += effSpeed * dtEff;
        if (agent.progressDist >= agent.routeTotalLen) {
          agent.progressDist = agent.routeTotalLen;
          applyPoseWithLaneOffset(v, agent.routeTotalLen, dtEff, false);

          v.currentNodeId = mission.originNodeId;
          agent.phase = 'loading';
          agent.loadRatio = 0;
          agent.bayWaitSec = 0;
        } else {
          applyPoseWithLaneOffset(v, agent.progressDist, dtEff, false);
        }
        break;
      }

      case 'loading': {
        agent.bayWaitSec += dtEff;
        const originNode = runtime.graph.nodes.get(mission.originNodeId);
        // Settle cleanly onto anchor bay center if any tiny residual lane offset remains
        if (originNode?.kind === 'anchor_bay' && (Math.abs(v.curLaneX) > 1e-4 || Math.abs(v.curLaneZ) > 1e-4)) {
          const settleAlpha = 1 - Math.exp(-dtEff * 12);
          v.curLaneX *= 1 - settleAlpha;
          v.curLaneZ *= 1 - settleAlpha;
          agent.worldX = originNode.worldX + v.curLaneX;
          agent.worldZ = originNode.worldZ + v.curLaneZ;
        }
        // Fast loading at off-map external portals; realistic bay loading inside Ramallo
        const loadDur =
          originNode?.kind === 'portal'
            ? Math.min(1.4, v.blueprint.loadDurationSec)
            : v.blueprint.loadDurationSec;

        let stockRateMult = 1.0;
        const pickupAnchor = mission.pickupAnchorId;
        if (pickupAnchor && mission.drawOutputUnits > 0) {
          const ent = runtime.entities[pickupAnchor];
          if (ent.outputStock < 5) {
            stockRateMult = 0.22;
          } else if (ent.outputStock < 20) {
            stockRateMult = 0.38 + ((ent.outputStock - 5) / 15) * 0.62;
          }
          const deltaRatio = (dtEff / Math.max(0.5, loadDur)) * stockRateMult;
          const appliedRatio = Math.min(1 - agent.loadRatio, deltaRatio);
          ent.outputStock = clamp(
            ent.outputStock - appliedRatio * mission.drawOutputUnits,
            0,
            100,
          );
          agent.loadRatio = clamp(agent.loadRatio + appliedRatio, 0, 1);
        } else {
          const deltaRatio = dtEff / Math.max(0.5, loadDur);
          agent.loadRatio = clamp(agent.loadRatio + deltaRatio, 0, 1);
        }

        // Strict departure rule: outgoing vehicles depart ONLY at 100% loadRatio!
        if (agent.loadRatio >= 1) {
          agent.loadRatio = 1;
          agent.bayWaitSec = 0;
          if (pickupAnchor) {
            runtime.entities[pickupAnchor].dispatchesCompleted += 1;
            runtime.entityActivity[pickupAnchor] = clamp(
              runtime.entityActivity[pickupAnchor] + 0.35,
              0,
              1,
            );
          }
          assignRoute(
            runtime,
            v,
            mission.originNodeId,
            mission.destNodeId,
            paranaLevel,
            false,
          );
          agent.phase = 'en_route_to_dropoff';
        }
        break;
      }

      case 'en_route_to_dropoff': {
        let effSpeed = agent.speedWorld;
        if (agent.modality === 'water' && agent.kind === 'panamax') {
          effSpeed *= draftFactor;
        } else if (
          agent.modality === 'road' &&
          (agent.kind === 'truck_grain' ||
            agent.kind === 'truck_cattle' ||
            agent.kind === 'agrobot_rtk' ||
            agent.kind === 'grader_vial' ||
            agent.kind === 'patrol_rural')
        ) {
          effSpeed *= ruralFactor;
        }

        agent.progressDist += effSpeed * dtEff;
        if (agent.progressDist >= agent.routeTotalLen) {
          agent.progressDist = agent.routeTotalLen;
          applyPoseWithLaneOffset(v, agent.routeTotalLen, dtEff, false);
          v.currentNodeId = mission.destNodeId;

          const destNode = runtime.graph.nodes.get(mission.destNodeId);
          if (destNode?.kind === 'portal') {
            // Vehicle exited Ramallo via an external border portal -> complete delivery & recycle!
            agent.tripsCompleted += 1;
            runtime.totalDeliveries += 1;
            agent.loadRatio = 0;
            beginNextMission(runtime, v, paranaLevel, true);
          } else {
            agent.phase = 'unloading';
            agent.bayWaitSec = 0;
          }
        } else {
          applyPoseWithLaneOffset(v, agent.progressDist, dtEff, false);
        }
        break;
      }

      case 'unloading': {
        agent.bayWaitSec += dtEff;
        const destNode = runtime.graph.nodes.get(mission.destNodeId);
        // Settle cleanly onto anchor bay center if any tiny residual lane offset remains
        if (destNode?.kind === 'anchor_bay' && (Math.abs(v.curLaneX) > 1e-4 || Math.abs(v.curLaneZ) > 1e-4)) {
          const settleAlpha = 1 - Math.exp(-dtEff * 12);
          v.curLaneX *= 1 - settleAlpha;
          v.curLaneZ *= 1 - settleAlpha;
          agent.worldX = destNode.worldX + v.curLaneX;
          agent.worldZ = destNode.worldZ + v.curLaneZ;
        }
        const unloadDur = Math.max(0.5, v.blueprint.unloadDurationSec);
        const deltaRatio = dtEff / unloadDur;
        const appliedRatio = Math.min(agent.loadRatio, deltaRatio);
        agent.loadRatio = clamp(agent.loadRatio - appliedRatio, 0, 1);

        const dropoffAnchor = mission.dropoffAnchorId;
        if (dropoffAnchor && mission.deliverInputUnits > 0) {
          const ent = runtime.entities[dropoffAnchor];
          ent.inputStock = clamp(
            ent.inputStock + appliedRatio * mission.deliverInputUnits,
            0,
            100,
          );
        }

        if (agent.loadRatio <= 0) {
          agent.loadRatio = 0;
          agent.bayWaitSec = 0;
          agent.tripsCompleted += 1;
          runtime.totalDeliveries += 1;
          if (dropoffAnchor) {
            runtime.entities[dropoffAnchor].deliveriesCompleted += 1;
            runtime.entityActivity[dropoffAnchor] = clamp(
              runtime.entityActivity[dropoffAnchor] + 0.38,
              0,
              1,
            );
          }
          beginNextMission(runtime, v, paranaLevel, false);
        }
        break;
      }
    }
  }
}

/**
 * Returns a clean snapshot of all active vehicles, all 11 anchor entity
 * inventories, global efficiency factor (0.94..1.08), and counters.
 */
export function getLogisticsSnapshot(
  runtime: LogisticsRuntime,
): LogisticsSnapshot {
  const entitiesCopy = {} as Record<AnchorId, EntityLogisticsState>;
  for (let i = 0; i < ENTITY_SPECS.length; i++) {
    const id = ENTITY_SPECS[i].anchorId;
    const e = runtime.entities[id];
    entitiesCopy[id] = {
      anchorId: e.anchorId,
      name: e.name,
      inputLabel: e.inputLabel,
      outputLabel: e.outputLabel,
      inputStock: Math.round(e.inputStock * 10) / 10,
      outputStock: Math.round(e.outputStock * 10) / 10,
      deliveriesCompleted: e.deliveriesCompleted,
      dispatchesCompleted: e.dispatchesCompleted,
      efficiencyPct: Math.round(e.efficiencyPct * 10) / 10,
    };
  }

  const vehiclesCopy: LogisticsVehicleAgent[] = new Array(runtime.vehicles.length);
  for (let i = 0; i < runtime.vehicles.length; i++) {
    vehiclesCopy[i] = {...runtime.vehicles[i].agent};
  }

  return {
    vehicles: vehiclesCopy,
    entities: entitiesCopy,
    globalEfficiencyFactor: Math.round(runtime.globalEfficiencyFactor * 1000) / 1000,
    activeVehicleCount: vehiclesCopy.length,
    totalDeliveries: runtime.totalDeliveries,
    graphRevision: runtime.graphRevision,
  };
}

/**
 * O(1) zero-allocation world pose lookup for 60 FPS 3D vehicle rendering and
 * smooth camera-follow tracking.
 */
export function getVehicleWorldPosition(
  runtime: LogisticsRuntime,
  vehicleId: string,
): VehicleWorldPose | null {
  const found = runtime.vehicleMap.get(vehicleId);
  if (!found) return null;
  const a = found.agent;
  return {
    x: a.worldX,
    y: a.worldY,
    z: a.worldZ,
    heading: a.heading,
  };
}

/**
 * O(1) live vehicle agent lookup for 60 FPS renderers reading `loadRatio` and
 * `phase` directly inside `useFrame` without cloning snapshots.
 */
export function getVehicleAgent(
  runtime: LogisticsRuntime,
  vehicleId: string,
): LogisticsVehicleAgent | null {
  return runtime.vehicleMap.get(vehicleId)?.agent ?? null;
}

export type {VehiclePhase};
