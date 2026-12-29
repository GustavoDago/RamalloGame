// Bundle autogenerado para ejecución directa en navegador (file:// o http://)
(function () {

// --- src/data/coutData.js ---
// Datos del Código de Ordenamiento Urbano y Territorial (COUT 2024 - Decreto-Ley 8912/77)
// y Categorización Industrial por Nivel de Complejidad Ambiental (NCA - Ley Provincial 11.459)

const COUT_ZONES = {
  U: {
    id: 'U',
    code: 'U',
    name: 'Área Urbana',
    shortName: 'Urbana',
    color: '#3b82f6',
    palette: { top: '#3b82f6', left: '#2563eb', right: '#1d4ed8' },
    indicators: 'FOS 0,6 · FOT 1,8',
    summary: 'Vivienda, comercio, servicios e industrias Cat. 1 (bajo impacto).'
  },
  C: {
    id: 'C',
    code: 'C',
    name: 'Área Complementaria',
    shortName: 'Complementaria',
    color: '#eab308',
    palette: { top: '#eab308', left: '#ca8a04', right: '#a16207' },
    indicators: 'FOS 0,4 · FOT 0,8',
    summary: 'Transición y expansión urbana ordenada; apta Cat. 1 y Cat. 2 con resguardo.'
  },
  IE: {
    id: 'IE',
    code: 'IE',
    name: 'Zona Industrial Exclusiva',
    shortName: 'Industrial (IE)',
    color: '#ef4444',
    palette: { top: '#ef4444', left: '#dc2626', right: '#991b1b' },
    indicators: 'FOS 0,5 · FOT 1,0 · Cat. 1, 2 y 3',
    summary: 'COMIRSA, Savio y polos productivos. Única zona habilitada para industrias Cat. 3 (NCA > 25).'
  },
  ZP: {
    id: 'ZP',
    code: 'ZP',
    name: 'Zona Portuaria y Logística',
    shortName: 'Portuaria (ZP)',
    color: '#06b6d4',
    palette: { top: '#06b6d4', left: '#0891b2', right: '#0e7490' },
    indicators: 'FOS 0,5 · Terminal Fluvial / Logística',
    summary: 'Tramos costeros habilitados sobre el Paraná para muelles y logística portuaria.'
  },
  R: {
    id: 'R',
    code: 'R',
    name: 'Área Rural Productiva',
    shortName: 'Rural (Zona Núcleo)',
    color: '#84cc16',
    palette: { top: '#65a30d', left: '#4d7c0f', right: '#3f6212' },
    indicators: 'Suelo Argiudol · Ord. 5133/15',
    summary: 'Producción agropecuaria y escuelas rurales. Evitar loteos dispersos (franja fitosanitaria 300 m).'
  },
  PA: {
    id: 'PA',
    code: 'PA',
    name: 'Protección Ambiental y Reserva',
    shortName: 'Protección Amb. (PA)',
    color: '#10b981',
    palette: { top: '#10b981', left: '#059669', right: '#047857' },
    indicators: 'Bosque Nativo / Humedal / Arroyo',
    summary: 'Paso El Tonelero, barrancas protegidas y arroyos. Solo parques y cortinas forestales.'
  }
};

const COUT_ZONE_LIST = Object.values(COUT_ZONES);

const NCA_CATEGORIES = {
  1: {
    category: 1,
    label: 'Cat. 1 · Bajo Impacto',
    ncaRange: 'NCA ≤ 15',
    authority: 'Municipal',
    color: '#38bdf8',
    allowedCoutZones: ['U', 'C', 'IE', 'ZP']
  },
  2: {
    category: 2,
    label: 'Cat. 2 · Mediano Impacto',
    ncaRange: 'NCA 15–25',
    authority: 'Municipal / PBA',
    color: '#f59e0b',
    allowedCoutZones: ['C', 'IE', 'ZP']
  },
  3: {
    category: 3,
    label: 'Cat. 3 · Alto Impacto (CAA)',
    ncaRange: 'NCA > 25',
    authority: 'Ministerio de Ambiente PBA',
    color: '#ef4444',
    allowedCoutZones: ['IE', 'ZP']
  }
};

const COUT_REZONE_COST = 140;

const COUT_TOOL_ALLOWED_ZONES = {
  zone_residencial: ['U', 'C'],
  zone_comercial: ['U', 'C', 'ZP'],
  zone_industrial_cat1: ['U', 'C', 'IE', 'ZP'],
  zone_industrial: ['C', 'IE', 'ZP'],
  zone_industrial_cat3: ['IE', 'ZP'],
  infra_muelle_logistico: ['ZP', 'IE'],
  srv_caps_escuela: ['U', 'C', 'R'],
  srv_reserva_parque: ['U', 'C', 'IE', 'ZP', 'R', 'PA'],
  infra_camino_escoria: ['U', 'C', 'IE', 'ZP', 'R', 'PA'],
  infra_desvio_ferro: ['U', 'C', 'IE', 'ZP', 'R', 'PA']
};

const COMIRSA_EXPANSION_CELLS = [
  { x: 16, y: 12 }, { x: 17, y: 12 }, { x: 18, y: 12 },
  { x: 16, y: 13 }, { x: 17, y: 13 }, { x: 18, y: 13 },
  { x: 16, y: 14 }, { x: 17, y: 14 }, { x: 18, y: 14 },
  { x: 16, y: 15 }, { x: 17, y: 15 }, { x: 18, y: 15 },
  { x: 16, y: 16 }, { x: 17, y: 16 }, { x: 18, y: 16 },
  { x: 16, y: 17 }, { x: 17, y: 17 }, { x: 18, y: 17 }
];

function evaluateCoutCompliance(toolId, coutZone, ncaCategory = null) {
  const okResult = {
    compliant: true,
    severity: 'none',
    riskDelta: 0,
    satisfactionDelta: 0,
    blocDeltas: {},
    agentDeltas: {},
    warning: ''
  };

  if (!coutZone) return okResult;

  // Sinergias productivas se evalúan según su categoría NCA (1, 2 o 3)
  let effectiveKey = toolId;
  const isSynergy = toolId === 'place_synergy';
  if (isSynergy) {
    if (ncaCategory === 3) effectiveKey = 'zone_industrial_cat3';
    else if (ncaCategory === 1) effectiveKey = 'zone_industrial_cat1';
    else effectiveKey = 'zone_industrial';
  }

  const allowedZones = COUT_TOOL_ALLOWED_ZONES[effectiveKey];
  if (!allowedZones || allowedZones.includes(coutZone)) {
    return okResult;
  }

  const zoneMeta = COUT_ZONES[coutZone];
  const zoneLabel = zoneMeta ? `${zoneMeta.code} (${zoneMeta.shortName})` : coutZone;

  if (effectiveKey === 'zone_residencial') {
    if (coutZone === 'R') {
      return {
        compliant: false,
        severity: 'moderada',
        riskDelta: 5,
        satisfactionDelta: 0,
        blocDeltas: { vecinalismo: -4 },
        agentDeltas: { productores_rurales: -6 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: loteo rural activa franja fitosanitaria 300 m (Ord. 5133/15)`
      };
    }
    if (coutZone === 'IE' || coutZone === 'ZP') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 7,
        satisfactionDelta: -5,
        blocDeltas: { gremial_ambiental: -5 },
        agentDeltas: {},
        warning: `⚠️ Excepción COUT en ${zoneLabel}: vivienda en zona industrial/portuaria`
      };
    }
    if (coutZone === 'PA') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 12,
        satisfactionDelta: -6,
        blocDeltas: { gremial_ambiental: -10 },
        agentDeltas: { pescadores_ambiental: -10 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: ocupación residencial sobre área protegida`
      };
    }
  }

  if (effectiveKey === 'zone_comercial') {
    if (coutZone === 'PA') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 10,
        satisfactionDelta: 0,
        blocDeltas: { gremial_ambiental: -8 },
        agentDeltas: { pescadores_ambiental: -6 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: comercio sobre reserva ambiental`
      };
    }
    return {
      compliant: false,
      severity: 'leve',
      riskDelta: 3,
      satisfactionDelta: 0,
      blocDeltas: {},
      agentDeltas: {},
      warning: `⚠️ Excepción COUT en ${zoneLabel}: actividad comercial fuera de zonas U/C/ZP`
    };
  }

  if (effectiveKey === 'zone_industrial_cat1') {
    if (coutZone === 'PA') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: isSynergy ? 12 : 8,
        satisfactionDelta: 0,
        blocDeltas: { gremial_ambiental: -8 },
        agentDeltas: { pescadores_ambiental: -8 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: invade área de protección ambiental (+${isSynergy ? 12 : 8}% riesgo)`
      };
    }
    return {
      compliant: false,
      severity: 'leve',
      riskDelta: 4,
      satisfactionDelta: 0,
      blocDeltas: { vecinalismo: -3 },
      agentDeltas: {},
      warning: `⚠️ Excepción COUT en ${zoneLabel}: industria Cat. 1 sobre suelo rural (+4% riesgo)`
    };
  }

  if (effectiveKey === 'zone_industrial') {
    if (coutZone === 'U') {
      return {
        compliant: false,
        severity: 'moderada',
        riskDelta: 6,
        satisfactionDelta: -4,
        blocDeltas: { gremial_ambiental: -6 },
        agentDeltas: {},
        warning: `⚠️ Excepción COUT en ${zoneLabel}: industria Cat. 2 en ejido urbano (+6% riesgo)`
      };
    }
    if (coutZone === 'R') {
      return {
        compliant: false,
        severity: 'moderada',
        riskDelta: 6,
        satisfactionDelta: 0,
        blocDeltas: { vecinalismo: -5 },
        agentDeltas: { productores_rurales: -5 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: industria Cat. 2 sobre suelo agrícola (+6% riesgo)`
      };
    }
    if (coutZone === 'PA') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 12,
        satisfactionDelta: 0,
        blocDeltas: { gremial_ambiental: -10 },
        agentDeltas: { pescadores_ambiental: -10 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: invade humedal/reserva (+12% Riesgo de Intervención)`
      };
    }
  }

  if (effectiveKey === 'zone_industrial_cat3') {
    if (coutZone === 'C') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 10,
        satisfactionDelta: -5,
        blocDeltas: { gremial_ambiental: -8 },
        agentDeltas: { pescadores_ambiental: -6 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: Cat. 3 (NCA > 25) solo permitida en IE/ZP (+10% riesgo)`
      };
    }
    if (coutZone === 'R') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 11,
        satisfactionDelta: 0,
        blocDeltas: { vecinalismo: -8, gremial_ambiental: -6 },
        agentDeltas: { productores_rurales: -8 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: industria pesada Cat. 3 sobre Zona Núcleo rural (+11% riesgo)`
      };
    }
    if (coutZone === 'U') {
      return {
        compliant: false,
        severity: 'critica',
        riskDelta: 16,
        satisfactionDelta: -10,
        blocDeltas: { gremial_ambiental: -14 },
        agentDeltas: { pescadores_ambiental: -10 },
        warning: `⚠️ Excepción CRÍTICA COUT en ${zoneLabel}: Cat. 3 contaminante en área urbana (+16% riesgo)`
      };
    }
    if (coutZone === 'PA') {
      return {
        compliant: false,
        severity: 'critica',
        riskDelta: 18,
        satisfactionDelta: -10,
        blocDeltas: { gremial_ambiental: -16 },
        agentDeltas: { pescadores_ambiental: -15 },
        warning: `⚠️ Excepción CRÍTICA COUT en ${zoneLabel}: Cat. 3 sobre área protegida (+18% riesgo)`
      };
    }
  }

  if (effectiveKey === 'infra_muelle_logistico') {
    if (coutZone === 'PA') {
      return {
        compliant: false,
        severity: 'grave',
        riskDelta: 12,
        satisfactionDelta: 0,
        blocDeltas: { gremial_ambiental: -12 },
        agentDeltas: { pescadores_ambiental: -12 },
        warning: `⚠️ Excepción COUT en ${zoneLabel}: muelle invade reserva ribereña/humedal (+12% riesgo)`
      };
    }
    return {
      compliant: false,
      severity: 'moderada',
      riskDelta: 6,
      satisfactionDelta: 0,
      blocDeltas: {},
      agentDeltas: { turismo_comercio: -6 },
      warning: `⚠️ Excepción COUT en ${zoneLabel}: muelle fuera de Zona Portuaria ZP (+6% riesgo)`
    };
  }

  if (effectiveKey === 'srv_caps_escuela') {
    return {
      compliant: false,
      severity: 'moderada',
      riskDelta: 5,
      satisfactionDelta: -3,
      blocDeltas: {},
      agentDeltas: {},
      warning: `⚠️ Excepción COUT en ${zoneLabel}: equipamiento social fuera de U/C/R`
    };
  }

  return okResult;
}


// --- src/data/mapData.js ---
// Datos geográficos, localidades, parajes, corredores y partidos vecinos del Partido de Ramallo (Grilla 56x56)

const GRID_SIZE = 56;

const TILE_TYPES = {
  PAMPA: 'pampa',               // Suelo agrícola Argiudol (Zona Núcleo)
  BARRANCA: 'barranca',         // Barrancas costeras del Paraná
  RIVER: 'river',               // Río Paraná (Canal de la Hidrovía)
  ISLAND: 'island',             // Islas de las Lechiguanas (Entre Ríos)
  CREEK: 'creek',               // Arroyo Ramallo y Arroyo Las Hermanas
  WETLAND: 'wetland',           // Humedales y bosque nativo (El Tonelero)
  URBAN: 'urban',               // Ejido urbano
  INDUSTRIAL: 'industrial',     // Predio industrial pesado (Ternium, COMIRSA, Bunge, ArreBeef, Fiplasto)
  PORT: 'port',                 // Terminales portuarias sobre el Paraná
  NEIGHBOR_LAND: 'neighbor'     // Territorio de partidos vecinos (San Nicolás, San Pedro, Pergamino/Arrecifes)
};

const LOCALITIES = [
  {
    id: 'ramallo',
    name: 'Ramallo (Cabecera)',
    kind: 'localidad',
    subtitle: 'Cabecera Administrativa, Puerto, Industria Forestal y Turismo Ribereño',
    coords: { x: 22, y: 12 },
    footprint: [
      { x: 20, y: 10 }, { x: 21, y: 10 }, { x: 22, y: 10 }, { x: 23, y: 10 }, { x: 24, y: 10 },
      { x: 20, y: 11 }, { x: 21, y: 11 }, { x: 22, y: 11 }, { x: 23, y: 11 }, { x: 24, y: 11 },
      { x: 20, y: 12 }, { x: 21, y: 12 }, { x: 22, y: 12 }, { x: 23, y: 12 }, { x: 24, y: 12 },
      { x: 21, y: 13 }, { x: 22, y: 13 }, { x: 23, y: 13 },
      { x: 21, y: 14 }, { x: 22, y: 14 }
    ],
    population: 16200,
    employment: 5400,
    unemploymentRate: 6.8,
    satisfaction: 74,
    servicesLevel: 76,
    roadCondition: 78,
    color: '#2563eb',
    corridors: ['Río Paraná (Hidrovía km 325)', 'Km 0 de la Ruta Provincial 51', 'Acceso Este a RN 9'],
    fixedTraits: [
      'Cabecera política y administrativa del partido (Palacio Municipal y HCD)',
      'Sede del Ente Descentralizado Hospital José María Gomendio (390 cargos)',
      'Complejo Portuario y Agroindustrial Bunge (molienda de soja, aceites y terminal de fertilizantes)',
      'Planta industrial Fiplasto S.A. (100 ha, tableros de fibra de madera / chapadur)',
      'Sede de COOSPRAL (distribución eléctrica, fibra óptica y servicios sociales)',
      'Costanera, playas de arena, Club Náutico y Caleta de Pescadores Artesanales'
    ],
    keyActors: ['Bunge Argentina', 'Fiplasto S.A.', 'Hospital J. M. Gomendio', 'COOSPRAL', 'Cooperativa de Pescadores Artesanales'],
    localWorks: [
      {
        id: 'work_hospital_gomendio',
        name: 'Guardia de Alta Complejidad en Hospital Gomendio',
        cost: 1400,
        monthlyMaintenance: 65,
        description: 'Amplía quirófanos e internación en el Hospital Gomendio, reduciendo derivaciones a San Nicolás y bajando el riesgo de intervención sanitaria.',
        effects: { satisfaction: 9, servicesLevel: 12, interventionRiskDelta: -8, hcdBlocDeltas: { gremial_ambiental: 9, oficialismo: 6 } }
      },
      {
        id: 'work_caleta_costanera',
        name: 'Dragado de Caleta de Pescadores y Paseo Ribereño',
        cost: 950,
        monthlyMaintenance: 35,
        description: 'Desbloquea el ingreso de agua a la caleta artesanal afectada por sedimentos y potencia la gastronomía y el turismo de escapadas.',
        effects: { satisfaction: 7, employment: 180, commercialRevenueBonus: 45, hcdBlocDeltas: { gremial_ambiental: 7, oposicion_productiva: 5 } }
      },
      {
        id: 'work_defensa_costanera_ramallo',
        name: 'Defensas Costeras, Reconstrucción de Playas y Desagües Pluviales',
        cost: 880,
        monthlyMaintenance: 28,
        description: 'Protege las playas y la costanera frente a crecidas del Paraná y sudestadas, amortiguando un 45% las pérdidas turísticas y comerciales.',
        effects: { satisfaction: 7, commercialRevenueBonus: 35, interventionRiskDelta: -4, floodMitigation: 0.45, hcdBlocDeltas: { oficialismo: 5, oposicion_productiva: 5, gremial_ambiental: 6 } }
      }
    ]
  },
  {
    id: 'villa_ramallo',
    name: 'Villa Ramallo',
    kind: 'localidad',
    subtitle: 'Motor Comercial, Bancario, Ferroviario (Mitre) y Cooperativo del Partido',
    coords: { x: 22, y: 22 },
    footprint: [
      { x: 20, y: 21 }, { x: 21, y: 21 }, { x: 22, y: 21 }, { x: 23, y: 21 }, { x: 24, y: 21 },
      { x: 20, y: 22 }, { x: 21, y: 22 }, { x: 22, y: 22 }, { x: 23, y: 22 }, { x: 24, y: 22 },
      { x: 20, y: 23 }, { x: 21, y: 23 }, { x: 22, y: 23 }, { x: 23, y: 23 }, { x: 24, y: 23 },
      { x: 21, y: 24 }, { x: 22, y: 24 }, { x: 23, y: 24 }
    ],
    population: 13800,
    employment: 4950,
    unemploymentRate: 6.2,
    satisfaction: 76,
    servicesLevel: 79,
    roadCondition: 80,
    color: '#059669',
    corridors: ['Ferrocarril Gral. Mitre (Estación Ramallo)', 'Ruta Provincial 51', 'Cruce estratégico con Autopista RN 9'],
    fixedTraits: [
      'Nuclea la mayor actividad comercial, bancaria y de servicios profesionales al agro',
      'Estación Ramallo del FC Mitre (1886): parada de trenes de pasajeros Retiro–Rosario–Córdoba–Tucumán',
      'Casa matriz de la Cooperativa Agrícola de Ramallo Ltda. (ACA) y Centro Primario de AFA S.C.L.',
      'Talleres metalmecánicos, tornerías, agropartes y Centros de Transportistas de Cargas',
      'Conectada a Ramallo Pueblo por la Av. Savio / RP 51 y la Línea 500 (San Sebastián)'
    ],
    keyActors: ['Cooperativa Agrícola de Ramallo (ACA)', 'Agricultores Federados Argentinos (AFA)', 'Centro de Comercio e Industria', 'Centro de Transportistas'],
    localWorks: [
      {
        id: 'work_playa_camiones_vr',
        name: 'Playa Logística Multimodal y Desvío de Tránsito Pesado',
        cost: 1250,
        monthlyMaintenance: 40,
        description: 'Ordena la espera de camiones cerealeros entre la RP 51, la RN 9 y los acopios de ACA/AFA sin romper el pavimento urbano.',
        effects: { satisfaction: 8, roadCondition: 12, truckTaxBonus: 55 }
      },
      {
        id: 'work_centro_comercial_vr',
        name: 'Digitalización Comercial y Paseo Estación Ramallo',
        cost: 780,
        monthlyMaintenance: 25,
        description: 'Mejora el entorno de la estación ferroviaria y bonifica habilitaciones en el sistema SIATSEH para comercios y pymes.',
        effects: { satisfaction: 6, employment: 140, commercialRevenueBonus: 60 }
      }
    ]
  },
  {
    id: 'villa_gral_savio',
    name: 'Villa Gral. Savio (Sánchez)',
    kind: 'localidad',
    subtitle: 'Corazón Siderúrgico (Ternium) y Parque Industrial COMIRSA',
    coords: { x: 12, y: 15 },
    footprint: [
      { x: 11, y: 12 }, { x: 12, y: 12 }, { x: 13, y: 12 }, { x: 14, y: 12 },
      { x: 10, y: 13 }, { x: 11, y: 13 }, { x: 12, y: 13 }, { x: 13, y: 13 }, { x: 14, y: 13 },
      { x: 10, y: 14 }, { x: 11, y: 14 }, { x: 12, y: 14 }, { x: 13, y: 14 }, { x: 14, y: 14 }, { x: 15, y: 14 },
      { x: 10, y: 15 }, { x: 11, y: 15 }, { x: 12, y: 15 }, { x: 13, y: 15 }, { x: 14, y: 15 }, { x: 15, y: 15 },
      { x: 11, y: 16 }, { x: 12, y: 16 }, { x: 13, y: 16 }, { x: 14, y: 16 }
    ],
    population: 3400,
    employment: 5800, // Incluye los ~3.500 commuters que cruzan el puente desde San Nicolás
    commutersFromSanNicolas: 3500,
    unemploymentRate: 5.5,
    satisfaction: 68,
    servicesLevel: 66,
    roadCondition: 64,
    color: '#dc2626',
    corridors: ['Autopista RN 9 (Acceso km 214)', 'Ferrocarril Gral. Mitre (Estación Sánchez)', 'Puente sobre el Arroyo Ramallo (hacia San Nicolás)'],
    fixedTraits: [
      'Alberga físicamente la Planta General Savio (Ternium / ex-SOMISA) al sur del Arroyo Ramallo',
      'Recibe a diario más de 3.500 trabajadores que cruzan el puente desde San Nicolás en chárters y línea 342',
      'Sede del Parque Industrial COMIRSA (485 ha, cogestionado por Ramallo, San Nicolás y PBA)',
      'Polo de pymes metalmecánicas, químicas (Prochem Bío) y bases de transporte pesado',
      'Genera la mayor recaudación por Tasa de Seguridad e Higiene (TSIH) de todo el partido'
    ],
    keyActors: ['Ternium Argentina (Grupo Techint)', 'Consorcio COMIRSA', 'UOM Seccional San Nicolás-Ramallo', 'Prochem Bío'],
    localWorks: [
      {
        id: 'work_acceso_sanchez',
        name: 'Repavimentación Pesada y Arco de Pesaje en Acceso Sánchez',
        cost: 1500,
        monthlyMaintenance: 50,
        description: 'Reconstruye con hormigón de alta resistencia el acceso industrial desde la RN 9 hasta COMIRSA y Ternium.',
        effects: { satisfaction: 7, roadCondition: 22, truckTaxBonus: 85 }
      },
      {
        id: 'work_subestacion_comirsa',
        name: 'Ampliación de Red de Agua, Gas y Alta Tensión en COMIRSA',
        cost: 1650,
        monthlyMaintenance: 45,
        description: 'Prepara lotes industriales para nuevas radicaciones metalmecánicas y tecnológicas.',
        effects: { employment: 250, servicesLevel: 10, industrialRevenueBonus: 90 }
      }
    ]
  },
  {
    id: 'perez_millan',
    name: 'Pérez Millán',
    kind: 'localidad',
    subtitle: 'Polo Frigorífico Exportador (ArreBeef), Biogás y Ferrocarril Belgrano',
    coords: { x: 31, y: 41 },
    footprint: [
      { x: 29, y: 40 }, { x: 30, y: 40 }, { x: 31, y: 40 }, { x: 32, y: 40 }, { x: 33, y: 40 },
      { x: 29, y: 41 }, { x: 30, y: 41 }, { x: 31, y: 41 }, { x: 32, y: 41 }, { x: 33, y: 41 },
      { x: 29, y: 42 }, { x: 30, y: 42 }, { x: 31, y: 42 }, { x: 32, y: 42 }, { x: 33, y: 42 },
      { x: 30, y: 43 }, { x: 31, y: 43 }, { x: 32, y: 43 }
    ],
    population: 5400,
    employment: 2350,
    unemploymentRate: 6.4,
    satisfaction: 71,
    servicesLevel: 69,
    roadCondition: 67,
    color: '#d97706',
    corridors: ['Ferrocarril Gral. Belgrano (Ramal CC - Trocha angosta)', 'Conexión vial a Ruta Provincial 51 y RN 9', 'Camino interdistrital a San Pedro / La Violeta'],
    fixedTraits: [
      'Nacida en 1908 junto a la estación del Ferrocarril Central Córdoba (hoy Belgrano Cargas)',
      'Asentada en el amplio lóbulo sur del partido, con mayor superficie agrícola-ganadera circundante que el ala oeste',
      'Sede de Frigorífico ArreBeef S.A., uno de los mayores exportadores de carne vacuna del país',
      'Planta pionera ArreBeef Energía: megabiodigestor (5.000 m³) que inyecta 1,5 MW renovables a la red nacional',
      'Fuerte integración comunitaria, laboral y cooperativa con La Violeta (Pergamino) y Santa Lucía (San Pedro)'
    ],
    keyActors: ['Frigorífico ArreBeef', 'ArreBeef Energía', 'Sindicato de Trabajadores de la Carne', 'Cooperativa de Servicios de Pérez Millán'],
    localWorks: [
      {
        id: 'work_saneamiento_pm',
        name: 'Red Cloacal y Planta Potabilizadora en Pérez Millán',
        cost: 1100,
        monthlyMaintenance: 35,
        description: 'Refuerza la infraestructura sanitaria junto a la cooperativa local para acompañar el crecimiento poblacional.',
        effects: { satisfaction: 11, servicesLevel: 15, interventionRiskDelta: -4 }
      },
      {
        id: 'work_enlace_la_violeta_rp51',
        name: 'Consolidación del Corredor Vial Pérez Millán – RP 51 – La Violeta',
        cost: 1200,
        monthlyMaintenance: 40,
        description: 'Asegura el tránsito de camiones jaula y térmicos del frigorífico en días de lluvia intensa.',
        effects: { satisfaction: 7, roadCondition: 18, employment: 110, hcdBlocDeltas: { vecinalismo: 9, oposicion_productiva: 4 } }
      },
      {
        id: 'work_corrales_emergencia_ganado',
        name: 'Corrales y Pasturas de Contingencia para Hacienda Isleña',
        cost: 740,
        monthlyMaintenance: 24,
        description: 'Infraestructura rural en campos altos para recibir vacas evacuadas desde las Islas de las Lechiguanas sin saturar la faena ni los caminos.',
        effects: { satisfaction: 6, employment: 85, cattleMitigation: 0.5, hcdBlocDeltas: { vecinalismo: 10, oposicion_productiva: 6 } }
      }
    ]
  },
  {
    id: 'el_paraiso',
    name: 'El Paraíso',
    kind: 'localidad',
    subtitle: 'Pueblo Histórico Ferroviario, Estancias y Turismo Rural',
    coords: { x: 38, y: 27 },
    footprint: [
      { x: 37, y: 26 }, { x: 38, y: 26 }, { x: 39, y: 26 }, { x: 40, y: 26 },
      { x: 37, y: 27 }, { x: 38, y: 27 }, { x: 39, y: 27 }, { x: 40, y: 27 },
      { x: 37, y: 28 }, { x: 38, y: 28 }, { x: 39, y: 28 }, { x: 40, y: 28 },
      { x: 38, y: 29 }, { x: 39, y: 29 }
    ],
    population: 650,
    employment: 290,
    unemploymentRate: 5.0,
    satisfaction: 81,
    servicesLevel: 72,
    roadCondition: 70,
    color: '#7c3aed',
    corridors: ['Ferrocarril Gral. Mitre (Estación El Paraíso)', 'Acceso desde Autopista RN 9 (km 196)', 'Cercanía al límite recto con Gobernador Castro (San Pedro)'],
    fixedTraits: [
      'Fundado en torno a la histórica estación del Ferrocarril Mitre y estancias tradicionales',
      'Planta de silos y sucursal de la Cooperativa Agrícola de Ramallo Ltda. (ACA)',
      'Escuelas rurales de referencia (EP Nº 7, Nº 12 y Nº 21) y almacenes de época',
      'Atractivo creciente para turismo rural, cicloturismo, gastronomía criolla y posadas de campo'
    ],
    keyActors: ['Sucursal Cooperativa Agrícola (ACA)', 'Emprendedores de Turismo Rural', 'Delegación Municipal El Paraíso'],
    localWorks: [
      {
        id: 'work_circuito_turismo_rural',
        name: 'Circuito Histórico-Gastronómico y Señalética de El Paraíso',
        cost: 620,
        monthlyMaintenance: 20,
        description: 'Pone en valor la estación ferroviaria, los almacenes de campo y el acceso desde el km 196 de la RN 9.',
        effects: { satisfaction: 9, employment: 75, commercialRevenueBonus: 35 }
      }
    ]
  }
];

const PARAJES = [
  {
    id: 'el_tonelero',
    name: 'Paso El Tonelero',
    kind: 'paraje',
    subtitle: 'Sitio Histórico Nacional (Mansilla), Barrancas y Reserva de Humedales',
    coords: { x: 16, y: 9 },
    footprint: [
      { x: 15, y: 8 }, { x: 16, y: 8 }, { x: 17, y: 8 }, { x: 18, y: 8 },
      { x: 15, y: 9 }, { x: 16, y: 9 }, { x: 17, y: 9 }, { x: 18, y: 9 },
      { x: 15, y: 10 }, { x: 16, y: 10 }, { x: 17, y: 10 }, { x: 18, y: 10 }
    ],
    population: 95,
    employment: 45,
    satisfaction: 78,
    roadCondition: 60,
    environmentalHealth: 92,
    color: '#0d9488',
    corridors: ['Ribera del Río Paraná', 'Camino costero norte'],
    fixedTraits: [
      'Escenario histórico de la Guerra del Paraná (1846) y el combate de 1851 bajo mando de Lucio N. Mansilla',
      'Último gran relicto de humedales, barrancas y bosque ribereño nativo del partido',
      'Eje de disputas judiciales y socioambientales entre conservación ecológica y proyectos portuarios/industriales'
    ],
    keyActors: ['Organizaciones Ambientalistas', 'Pescadores y Apicultores Ribereños', 'Patrimonio Histórico'],
    localWorks: [
      {
        id: 'work_parque_historico_tonelero',
        name: 'Reserva Natural y Parque Histórico Soberanía en El Tonelero',
        cost: 580,
        monthlyMaintenance: 18,
        description: 'Blinda legalmente el humedal y las baterías históricas de Mansilla, integrando ecoturismo con Vuelta de Obligado.',
        effects: { satisfaction: 8, commercialRevenueBonus: 30, interventionRiskDelta: -6 }
      }
    ]
  },
  {
    id: 'paraje_zino',
    name: 'Paraje Zino',
    kind: 'paraje',
    subtitle: 'Núcleo Chacarero sobre la RP 51 y Club Centenario (1926)',
    coords: { x: 26, y: 33 },
    footprint: [
      { x: 25, y: 32 }, { x: 26, y: 32 }, { x: 27, y: 32 },
      { x: 25, y: 33 }, { x: 26, y: 33 }, { x: 27, y: 33 },
      { x: 25, y: 34 }, { x: 26, y: 34 }, { x: 27, y: 34 }
    ],
    population: 180,
    employment: 110,
    satisfaction: 75,
    roadCondition: 72,
    color: '#65a30d',
    corridors: ['Ruta Provincial 51 (km 17)', 'Red de caminos rurales hacia Pérez Millán y Arrecifes'],
    fixedTraits: [
      'Emplazado a la vera de la Ruta Provincial 51 en pleno corazón agrícola',
      'Sede del centenario Deportivo Atlétic Club Paraje Zino (fundado en 1926) y su tradicional almacén de campo',
      'Termómetro del humor de los productores agropecuarios frente al estado vial y las retenciones/tasas'
    ],
    keyActors: ['Deportivo Atlétic Club Paraje Zino', 'Productores de Soja, Maíz y Trigo', 'Sociedad Rural / FAA'],
    localWorks: [
      {
        id: 'work_acceso_zino_rp51',
        name: 'Dársena Segura en RP 51 y Conectividad por Fibra en Paraje Zino',
        cost: 480,
        monthlyMaintenance: 15,
        description: 'Iluminación LED en el cruce de la RP 51 y nodo de internet rural junto a COOSPRAL.',
        effects: { satisfaction: 8, roadCondition: 10, ruralTaxComplianceBonus: 8 }
      }
    ]
  },
  {
    id: 'las_bahamas',
    name: 'Paraje Las Bahamas',
    kind: 'paraje',
    subtitle: 'Nodo Vial sobre Autopista RN 9 (km 190) y Producción Mixta',
    coords: { x: 42, y: 33 },
    footprint: [
      { x: 41, y: 32 }, { x: 42, y: 32 }, { x: 43, y: 32 },
      { x: 41, y: 33 }, { x: 42, y: 33 }, { x: 43, y: 33 },
      { x: 41, y: 34 }, { x: 42, y: 34 }, { x: 43, y: 34 }
    ],
    population: 140,
    employment: 85,
    satisfaction: 73,
    roadCondition: 74,
    color: '#ca8a04',
    corridors: ['Autopista Buenos Aires – Rosario (RN 9 km 190-191)', 'Caminos vecinales del sudeste'],
    fixedTraits: [
      'Situado sobre el corredor de la Ruta Nacional 9 cerca del ingreso sur al partido',
      'Tradición de paradores ruteros, base operativa de mantenimiento vial rural y establecimientos ganaderos/agrícolas'
    ],
    keyActors: ['Productores Agroganaderos', 'Base Vial Municipal', 'Patrulla Rural'],
    localWorks: [
      {
        id: 'work_base_vial_bahamas',
        name: 'Centro Operativo de Maquinaria Vial y Patrulla Rural en Las Bahamas',
        cost: 520,
        monthlyMaintenance: 20,
        description: 'Equipa con motoniveladoras la base sur para mantener los caminos de los cuarteles XII y XIII.',
        effects: { roadCondition: 14, ruralTaxComplianceBonus: 10, satisfaction: 5 }
      }
    ]
  },
  {
    id: 'el_jupiter',
    name: 'Paraje El Júpiter',
    kind: 'paraje',
    subtitle: 'Cuartel X, EP Nº 17 "Ignacio V. Aguirre" y Campos Agrícolas',
    coords: { x: 37, y: 37 },
    footprint: [
      { x: 36, y: 36 }, { x: 37, y: 36 }, { x: 38, y: 36 },
      { x: 36, y: 37 }, { x: 37, y: 37 }, { x: 38, y: 37 },
      { x: 36, y: 38 }, { x: 37, y: 38 }, { x: 38, y: 38 }
    ],
    population: 160,
    employment: 90,
    satisfaction: 72,
    roadCondition: 65,
    color: '#0284c7',
    corridors: ['Camino rural hacia Pérez Millán', 'Conexión a RN 9, RP 51, El Paraíso y Las Bahamas'],
    fixedTraits: [
      'Ubicado en el Cuartel X del partido, en una zona netamente rural y agrícola entre El Paraíso, Las Bahamas y el camino hacia Pérez Millán',
      'Sede de la Escuela de Educación Primaria Nº 17 "Ignacio V. Aguirre", referencia educativa y comunitaria del paraje',
      'Campos dedicados a cultivos de soja y maíz y actividad ganadera bajo buenas prácticas agrícolas'
    ],
    keyActors: ['Comunidad Educativa EP Nº 17 "Ignacio V. Aguirre"', 'Productores Agropecuarios del Cuartel X'],
    localWorks: [
      {
        id: 'work_acceso_el_jupiter',
        name: 'Consolidación de Caminos y Alcantarillas en Paraje El Júpiter',
        cost: 550,
        monthlyMaintenance: 18,
        description: 'Evita el aislamiento de la EP Nº 17 y los campos de El Júpiter durante lluvias intensas y temporales de El Niño.',
        effects: { roadCondition: 15, satisfaction: 7, ruralTaxComplianceBonus: 7 }
      }
    ]
  },
  {
    id: 'paraje_mutti',
    name: 'Paraje Mutti',
    kind: 'paraje',
    subtitle: 'Corazón de Cuarteles Rurales y Escuela Nº 15 "Mariano S. Mutti"',
    coords: { x: 16, y: 31 },
    footprint: [
      { x: 15, y: 30 }, { x: 16, y: 30 }, { x: 17, y: 30 },
      { x: 15, y: 31 }, { x: 16, y: 31 }, { x: 17, y: 31 },
      { x: 15, y: 32 }, { x: 16, y: 32 }, { x: 17, y: 32 }
    ],
    population: 130,
    employment: 80,
    satisfaction: 70,
    roadCondition: 62,
    color: '#4f46e5',
    corridors: ['Red de caminos de tierra de cuarteles del ala oeste', 'Conexión rural hacia RP 51 y Paraje Zino'],
    fixedTraits: [
      'Articulado alrededor de la centenaria Escuela Primaria Rural Nº 15 "Mariano Santos Mutti"',
      'Emplazado en el sector occidental más estrecho del partido, lindero al límite con Pergamino',
      'Zona de producción extensiva pura (soja, maíz, trigo y silobolsas) que tributa la Tasa de Red Vial'
    ],
    keyActors: ['Cooperadora Escuela Nº 15', 'Chacareros y Contratistas Rurales'],
    localWorks: [
      {
        id: 'work_entoscado_mutti',
        name: 'Plan de Entoscado y Abovedado de Caminos de la Producción (Mutti)',
        cost: 680,
        monthlyMaintenance: 22,
        description: 'Utiliza tosca y escoria siderúrgica para garantizar transitabilidad permanente a camiones y transporte escolar.',
        effects: { roadCondition: 20, ruralTaxComplianceBonus: 14, satisfaction: 6 }
      }
    ]
  }
];

const NEIGHBORS = [
  {
    id: 'san_nicolas',
    name: 'Partido de San Nicolás',
    direction: 'Norte (al otro lado del Arroyo Ramallo)',
    coords: { x: 5, y: 12 },
    role: 'Simbiosis Industrial, Judicial, Educativa (UTN) y Sanitaria',
    summary: 'Separado de Ramallo por el Arroyo Ramallo. Aporta 3.500 trabajadores diarios que cruzan el puente hacia la planta de Ternium en suelo ramallense, cogestiona el Parque COMIRSA, aloja la UTN Regional y recibe derivaciones médicas complejas.',
    metrics: {
      dailyCommutersToRamallo: 3500,
      comirsaCooperation: 82,
      hospitalReferralsLoad: 24,
      utnTalentSupply: 78
    }
  },
  {
    id: 'pergamino_arrecifes',
    name: 'Pergamino (La Violeta) y Arrecifes',
    direction: 'Oeste y Sudoeste (Corredor RP 51)',
    coords: { x: 18, y: 46 },
    role: 'Hinterland Agrícola, INTA y Comunidad Integrada con Pérez Millán',
    summary: 'La localidad pergaminense de La Violeta funciona como una sola comunidad con Pérez Millán (empleo en ArreBeef y cooperativas). Por la RP 51 bajan miles de camiones de cereal desde Arrecifes y Pergamino hacia el Puerto de Ramallo.',
    metrics: {
      grainTrucksPerMonth: 14500,
      laVioletaIntegration: 88,
      intaTechTransfer: 80
    }
  },
  {
    id: 'san_pedro',
    name: 'Partido de San Pedro',
    direction: 'Sudeste (Línea recta El Paraíso – Gobernador Castro)',
    coords: { x: 48, y: 29 },
    role: 'Corredor Histórico del Paraná, Frutihorticultura y Frontera Rural',
    summary: 'El límite sur es la línea geodésica entre El Paraíso (Ramallo) y Gobernador Castro (San Pedro). Comparten el corredor histórico de la Soberanía (Vuelta de Obligado y El Tonelero), caminos vecinales como La Buena Moza y el eje turístico de barrancas.',
    metrics: {
      tourismSynergy: 75,
      ruralBorderCooperation: 79,
      agroExchange: 72
    }
  },
  {
    id: 'entre_rios',
    name: 'Entre Ríos (Islas de las Lechiguanas)',
    direction: 'Noreste (Cruzando el Canal del Río Paraná)',
    coords: { x: 28, y: 2 },
    role: 'Ganadería de Islas, Apicultura Fluvial y Riesgo de Incendios en Humedales',
    summary: 'Frente a la costa de Ramallo se extienden las islas entrerrianas del Dpto. Gualeguay. Productores ramallenses cruzan hacienda en barcazas jaula para pastoreo insular y llevan colmenas, pero en épocas de sequía las quemas generan humo sobre Ramallo y la RN 9.',
    metrics: {
      islandCattleHeads: 18500,
      mainlandEvacuatedCattle: 0,
      beachStatus: 'Habilitadas',
      smokeRisk: 18,
      riverLevelMeters: 3.1
    }
  },
  {
    id: 'hidrovia_mundo',
    name: 'Hidrovía Paraná-Paraguay y Mercado Global',
    direction: 'Corredor Fluvial de Ultramar (Km 322–332)',
    coords: { x: 40, y: 8 },
    role: 'Precios de Commodities (Soja, Carne, Acero) y Calado de Buques Panamax',
    summary: 'Conecta los muelles de Bunge y el frigorífico ArreBeef con China, la Unión Europea (Cuota Hilton y reglamento EUDR libre de deforestación), EE. UU. y Brasil.',
    metrics: {
      soyPriceUSD: 410,
      beefExportIndex: 100,
      steelDemandIndex: 100,
      panamaxShipsPerMonth: 26
    }
  }
];

// Polilíneas exactas sobre la grilla 56x56 para el tránsito de vehículos, trenes y buques
const FLOW_ROUTES = [
  {
    id: 'flow_panamax_bunge',
    kind: 'ship',
    label: 'Buque Panamax (Bunge)',
    speed: 0.0014,
    startT: 0.1,
    waypoints: [
      { x: 10, y: 4.5 },
      { x: 22, y: 7.5 },
      { x: 38, y: 11.5 },
      { x: 52, y: 15.0 }
    ]
  },
  {
    id: 'flow_ship_fert',
    kind: 'ship',
    label: 'Buque Fertilizantes',
    speed: 0.0012,
    startT: 0.62,
    waypoints: [
      { x: 52, y: 14.0 },
      { x: 38, y: 10.5 },
      { x: 22, y: 7.0 },
      { x: 12, y: 4.5 }
    ]
  },
  {
    id: 'flow_barge_islands',
    kind: 'barge',
    label: 'Barcaza Hacienda',
    speed: 0.0022,
    startT: 0.25,
    waypoints: [
      { x: 22, y: 10 },
      { x: 25, y: 6 },
      { x: 28, y: 2 }
    ]
  },
  {
    id: 'flow_commuters_ternium',
    kind: 'bus',
    label: 'Operarios Ternium (Línea 342)',
    speed: 0.0035,
    startT: 0.18,
    waypoints: [
      { x: 5, y: 12 },
      { x: 7, y: 14 },
      { x: 12, y: 14 },
      { x: 12, y: 12 }
    ]
  },
  {
    id: 'flow_train_mitre',
    kind: 'train_mitre',
    label: 'Tren FC Mitre',
    speed: 0.0018,
    startT: 0.35,
    waypoints: [
      { x: 48, y: 32 },
      { x: 38, y: 28 },
      { x: 22, y: 21 },
      { x: 12, y: 16 },
      { x: 5, y: 13 }
    ]
  },
  {
    id: 'flow_train_belgrano',
    kind: 'train_belgrano',
    label: 'FC Belgrano Cargas',
    speed: 0.0019,
    startT: 0.48,
    waypoints: [
      { x: 40, y: 44 },
      { x: 31, y: 41 },
      { x: 20, y: 37 }
    ]
  },
  {
    id: 'flow_truck_rp51',
    kind: 'truck_grain',
    label: 'Cereal RP 51',
    speed: 0.0024,
    startT: 0.12,
    waypoints: [
      { x: 25, y: 48 },
      { x: 25, y: 37 },
      { x: 26, y: 33 },
      { x: 24, y: 28 },
      { x: 22, y: 24 },
      { x: 22, y: 10 }
    ]
  },
  {
    id: 'flow_truck_arrebeef',
    kind: 'truck_beef',
    label: 'Frigorífico ArreBeef',
    speed: 0.0032,
    startT: 0.55,
    waypoints: [
      { x: 31, y: 41 },
      { x: 25, y: 41 },
      { x: 26, y: 33 },
      { x: 24, y: 27 }
    ]
  },
  {
    id: 'flow_truck_rn9',
    kind: 'truck_rn9',
    label: 'Logística RN 9',
    speed: 0.0026,
    startT: 0.72,
    waypoints: [
      { x: 50, y: 36 },
      { x: 42, y: 32 },
      { x: 38, y: 30 },
      { x: 22, y: 23 },
      { x: 12, y: 19 },
      { x: 4, y: 15 }
    ]
  }
];

// Construye la grilla 56x56 con la topología y morfología real del Partido de Ramallo
function buildInitialGrid() {
  const grid = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    const row = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      let type = TILE_TYPES.PAMPA;
      let elevation = 1;
      let label = null;
      let road = null;
      let rail = null;
      let creek = null;
      let borderLine = false;

      // 1. Noreste: Islas de las Lechiguanas (Entre Ríos) y Río Paraná (Hidrovía)
      const riverCenterY = Math.round(2.2 + x * 0.25);
      if (y < riverCenterY - 1) {
        type = TILE_TYPES.ISLAND;
        elevation = 0.5;
      } else if (y >= riverCenterY - 1 && y <= riverCenterY + 1) {
        type = TILE_TYPES.RIVER;
        elevation = 0;
      } else if (y === riverCenterY + 2) {
        type = TILE_TYPES.BARRANCA;
        elevation = 2;
      }

      // 2. Arroyo Ramallo (Límite Noroeste con el Partido de San Nicolás)
      // Desemboca en el Paraná en (x=10, y=7) y baja hasta (x=5, y=30)
      const arroyoRamalloX = Math.round(10 - (y - 7) * 0.22);
      if (y > riverCenterY + 1 && y <= 30) {
        if (x === arroyoRamalloX) {
          type = TILE_TYPES.CREEK;
          creek = 'Arroyo Ramallo (Límite con San Nicolás)';
          elevation = 0.6;
        } else if (x < arroyoRamalloX) {
          type = TILE_TYPES.NEIGHBOR_LAND;
        }
      }

      // 3. Morfología real de los límites sur/oeste/sudeste (Pérez Millán tiene mucha más superficie que Mutti)
      if (y > riverCenterY + 1) {
        if (x < 22) {
          // Ala Oeste (Zona Paraje Mutti - Límite con Pergamino): cierra temprano entre y=30 y y=37
          const westBorderY = Math.round(30 + Math.max(0, x - 6) * 0.42);
          if (y > westBorderY) {
            type = TILE_TYPES.NEIGHBOR_LAND;
          }
          if (y === westBorderY && x >= 6) {
            borderLine = 'Límite Oeste con Pergamino (Zona Mutti)';
          }
        } else {
          // Lóbulo Sur/Sudeste (Zona Pérez Millán) y Límite Recto con San Pedro (El Paraíso - Gobernador Castro)
          const southEastBorderX = Math.round(47 - Math.max(0, y - 18) * 0.25);
          const southPocketY =
            x <= 41
              ? Math.round(46 + Math.sin(((x - 22) / 20) * Math.PI) * 4)
              : 45;

          if (y >= 18 && x > southEastBorderX) {
            type = TILE_TYPES.NEIGHBOR_LAND;
          } else if (y > southPocketY) {
            type = TILE_TYPES.NEIGHBOR_LAND;
          }

          if (y >= 18 && x === southEastBorderX && y <= southPocketY) {
            borderLine = 'Límite Recto El Paraíso – Gob. Castro (San Pedro)';
          } else if (y === southPocketY && x >= 22 && x <= southEastBorderX) {
            borderLine = 'Límite Sur Lóbulo Pérez Millán (Arrecifes / San Pedro)';
          } else if (x === 22 && y >= 37 && y <= 46) {
            borderLine = 'Escalón Sudoeste hacia Lóbulo Pérez Millán';
          }
        }
      }

      // 4. Arroyo Las Hermanas (discurre por dentro del partido hacia el Paraná)
      if (
        (x === 32 && y >= 13 && y <= 20) ||
        (x === 30 && y >= 20 && y <= 26) ||
        (x === 28 && y >= 26 && y <= 30)
      ) {
        if (type !== TILE_TYPES.RIVER && type !== TILE_TYPES.ISLAND) {
          creek = 'Arroyo Las Hermanas';
        }
      }

      // 5. Humedal y Bosque Nativo en Paso El Tonelero (x=15..18, y=8..10)
      if (x >= 15 && x <= 18 && y >= 8 && y <= 10 && type !== TILE_TYPES.RIVER && type !== TILE_TYPES.ISLAND) {
        type = TILE_TYPES.WETLAND;
        elevation = 1.8;
      }

      // 6. Traza de la Autopista Ruta Nacional 9 (cruza de SE a NO)
      const rn9Y = Math.round(16 + (x - 6) * 0.45);
      if (y === rn9Y && x >= 2 && x <= 53) {
        road = 'RN 9 (Autopista Bs. As. - Rosario)';
      }

      // 7. Traza de la Ruta Provincial 51 (Km 0 en Ramallo Costa -> Villa Ramallo -> Paraje Zino -> Arrecifes)
      if (
        (x === 22 && y >= 10 && y <= 27) ||
        (x === 23 && y === 27) ||
        (x === 24 && y >= 27 && y <= 31) ||
        (x === 25 && y === 31) ||
        (x === 26 && y >= 31 && y <= 37) ||
        (x === 25 && y >= 37 && y <= 49)
      ) {
        road = road ? `${road} + RP 51` : 'Ruta Provincial 51';
      }

      // Acceso industrial a Villa Gral. Savio / Ternium / Puente Arroyo Ramallo (San Nicolás)
      if ((y === 14 && x >= 7 && x <= 12) || (x === 12 && y >= 14 && y <= 19)) {
        road = road ? `${road} + Acceso Sánchez / Puente Arroyo Ramallo` : 'Acceso Sánchez / Puente Siderúrgico';
      }

      // Conexión vial a Paraje Mutti (hacia el oeste) y Acceso a Pérez Millán (hacia el este) desde RP 51
      if (y === 31 && x >= 12 && x <= 26) {
        road = road ? `${road} + Camino a Paraje Mutti` : 'Camino rural a Paraje Mutti (Cuarteles Oeste)';
      }
      if (y === 41 && x >= 25 && x <= 35) {
        road = road ? `${road} + Acceso Pérez Millán` : 'Acceso a Pérez Millán (desde RP 51)';
      }

      // 8. Ferrocarril General Mitre (Trocha ancha: San Nicolás -> Sánchez [12,16] -> Villa Ramallo [22,21] -> El Paraíso [38,28] -> San Pedro)
      const mitreY = Math.round(13.5 + (x - 6) * 0.45);
      if (y === mitreY && x >= 2 && x <= 53) {
        rail = 'Ferrocarril Gral. Mitre (Retiro - Rosario)';
      }

      // 9. Ferrocarril General Belgrano (Ramal CC - Trocha angosta: cruza el sur por Pérez Millán [31,41])
      const belgranoY = Math.round(41 + (x - 31) * 0.35);
      if (y === belgranoY && x >= 18 && x <= 42) {
        rail = rail ? `${rail} + FC Belgrano` : 'Ferrocarril Gral. Belgrano (Ramal CC)';
      }

      row.push({
        x,
        y,
        type,
        elevation,
        road,
        rail,
        creek,
        borderLine,
        coutZone: null,
        originalCoutZone: null,
        nodeId: null,
        nodeKind: null,
        building: null,
        synergyId: null,
        label
      });
    }
    grid.push(row);
  }

  // Marcar localidades y sus edificios emblemáticos
  for (const loc of LOCALITIES) {
    for (const cell of loc.footprint) {
      if (grid[cell.y] && grid[cell.y][cell.x]) {
        grid[cell.y][cell.x].type = TILE_TYPES.URBAN;
        grid[cell.y][cell.x].nodeId = loc.id;
        grid[cell.y][cell.x].nodeKind = 'localidad';
      }
    }
    const center = grid[loc.coords.y][loc.coords.x];
    center.label = loc.name;
  }

  // Polos industriales y portuarios específicos en la grilla 56x56
  // 1. Planta General Savio (Ternium) al sur del Arroyo Ramallo + COMIRSA
  grid[12][12].type = TILE_TYPES.INDUSTRIAL;
  grid[12][12].building = 'Planta Gral. Savio (Ternium)';
  grid[12][12].nodeId = 'villa_gral_savio';

  grid[14][14].type = TILE_TYPES.INDUSTRIAL;
  grid[14][14].building = 'Parque Industrial COMIRSA';
  grid[14][14].nodeId = 'villa_gral_savio';

  // 2. Puerto Bunge, Planta Fiplasto y Hospital Gomendio en Ramallo
  grid[10][22].type = TILE_TYPES.PORT;
  grid[10][22].building = 'Complejo Portuario Bunge';
  grid[10][22].nodeId = 'ramallo';

  grid[10][24].type = TILE_TYPES.INDUSTRIAL;
  grid[10][24].building = 'Planta Fiplasto (Chapadur)';
  grid[10][24].nodeId = 'ramallo';

  grid[12][22].building = 'Hospital J. M. Gomendio';

  // 3. Cooperativas (ACA / AFA) y Estación Ramallo en Villa Ramallo
  grid[22][22].building = 'Estación Ramallo (FC Mitre)';
  grid[24][22].type = TILE_TYPES.INDUSTRIAL;
  grid[24][22].building = 'Acopio Cooperativa Agrícola (ACA) y AFA';

  // 4. Frigorífico ArreBeef y Estación Belgrano en Pérez Millán
  grid[41][29].type = TILE_TYPES.INDUSTRIAL;
  grid[41][29].building = 'Frigorífico ArreBeef + Planta Biogás 1,5 MW';
  grid[41][29].nodeId = 'perez_millan';
  grid[41][31].building = 'Estación Pérez Millán (FC Belgrano)';

  // 5. Estación El Paraíso
  grid[27][38].building = 'Estación El Paraíso (FC Mitre)';

  // Marcar Parajes
  for (const paraje of PARAJES) {
    for (const cell of paraje.footprint) {
      if (grid[cell.y] && grid[cell.y][cell.x]) {
        grid[cell.y][cell.x].nodeId = paraje.id;
        grid[cell.y][cell.x].nodeKind = 'paraje';
      }
    }
    const center = grid[paraje.coords.y][paraje.coords.x];
    center.label = paraje.name;
    center.building = paraje.name;
  }

  // Marcar Nodos Vecinos
  for (const nb of NEIGHBORS) {
    if (grid[nb.coords.y] && grid[nb.coords.y][nb.coords.x]) {
      const cell = grid[nb.coords.y][nb.coords.x];
      cell.nodeId = nb.id;
      cell.nodeKind = 'vecino';
      cell.label = nb.name;
      cell.building = nb.name;
    }
  }

  // Asignación oficial de Zonificación COUT 2024 sobre todas las parcelas dentro de Ramallo
  const isRamalloLand = (c) =>
    c &&
    c.type !== TILE_TYPES.RIVER &&
    c.type !== TILE_TYPES.ISLAND &&
    c.type !== TILE_TYPES.CREEK &&
    c.type !== TILE_TYPES.NEIGHBOR_LAND;

  // 1. Base: Área Rural Productiva (R) y Área Urbana (U) en ejidos
  const urbanCoords = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[y][x];
      if (!isRamalloLand(cell)) continue;
      if (cell.type === TILE_TYPES.URBAN) {
        cell.coutZone = 'U';
        urbanCoords.push({ x, y });
      } else {
        cell.coutZone = 'R';
      }
    }
  }

  // 2. Área Complementaria (C): anillo de expansión radio 2 alrededor de ejidos urbanos + corredor RP 51 + Zino
  for (const uc of urbanCoords) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = uc.x + dx;
        const ny = uc.y + dy;
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const c = grid[ny][nx];
        if (isRamalloLand(c) && c.coutZone === 'R') {
          c.coutZone = 'C';
        }
      }
    }
  }

  // Corredor RP 51 entre Ramallo y Villa Ramallo (y = 13..26)
  for (let y = 13; y <= 26; y++) {
    for (let x = 21; x <= 23; x++) {
      const c = grid[y]?.[x];
      if (isRamalloLand(c) && c.coutZone === 'R') {
        c.coutZone = 'C';
      }
    }
  }

  // Polo de servicios agro-cooperativos en Paraje Zino y bordes productivos para sedes sugeridas
  for (const pt of [
    { x: 26, y: 33 },
    { x: 27, y: 33 },
    { x: 20, y: 22 },
    { x: 33, y: 41 },
    { x: 32, y: 42 }
  ]) {
    const c = grid[pt.y]?.[pt.x];
    if (isRamalloLand(c)) {
      c.coutZone = 'C';
    }
  }

  // 3. Zona Industrial Exclusiva (IE): Savio/Ternium/COMIRSA, Fiplasto, ACA/AFA y ArreBeef
  const markIndustrialBox = (x0, x1, y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = grid[y]?.[x];
        if (isRamalloLand(c) && c.type !== TILE_TYPES.WETLAND) {
          c.coutZone = 'IE';
        }
      }
    }
  };
  markIndustrialBox(10, 15, 11, 16); // Savio + Ternium + COMIRSA
  markIndustrialBox(24, 25, 10, 11); // Fiplasto Ramallo Este
  markIndustrialBox(21, 23, 24, 25); // Acopio ACA/AFA Villa Ramallo Sur
  markIndustrialBox(28, 30, 40, 42); // ArreBeef Pérez Millán Oeste

  // 4. Zona Portuaria (ZP): franjas costeras habilitadas linderas al Río Paraná
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const c = grid[y][x];
      if (!isRamalloLand(c) || c.type === TILE_TYPES.WETLAND) continue;
      const touchesRiver =
        grid[y - 1]?.[x]?.type === TILE_TYPES.RIVER ||
        grid[y + 1]?.[x]?.type === TILE_TYPES.RIVER ||
        grid[y]?.[x - 1]?.type === TILE_TYPES.RIVER ||
        grid[y]?.[x + 1]?.type === TILE_TYPES.RIVER;
      if (!touchesRiver) continue;
      if ((x >= 11 && x <= 14) || (x >= 21 && x <= 23) || (x >= 27 && x <= 31)) {
        c.coutZone = 'ZP';
      }
    }
  }

  // 5. Protección Ambiental (PA): Humedal El Tonelero, barrancas protegidas y Arroyo Las Hermanas
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const c = grid[y][x];
      if (!isRamalloLand(c)) continue;
      if (c.type === TILE_TYPES.WETLAND) {
        c.coutZone = 'PA';
      } else if (
        c.type === TILE_TYPES.BARRANCA &&
        ((x >= 15 && x <= 20) || (x >= 32 && x <= 46))
      ) {
        c.coutZone = 'PA';
      } else if (c.creek && c.coutZone !== 'U' && c.coutZone !== 'IE') {
        c.coutZone = 'PA';
      }
      c.originalCoutZone = c.coutZone;
    }
  }

  return grid;
}


// --- src/data/synergiesData.js ---
// Catálogo de empresas ancla del Partido de Ramallo y proyectos de Sinergia Productiva / IT

const ANCHOR_COMPANIES = [
  {
    id: 'ternium',
    name: 'Ternium Argentina (Planta Gral. Savio)',
    localityId: 'villa_gral_savio',
    sector: 'Siderurgia Integrada',
    employees: 3500,
    outputs: ['Bobinas de acero laminado en caliente y frío', 'Chapa galvanizada y prepintada'],
    byproducts: ['Escoria de alto horno y acería', 'Sulfato de amonio (coquería)', 'Gases siderúrgicos y calor residual'],
    baseMonthlyTSIH: 725 // $725 millones/mes (Acuerdo 2026-2027 indexado por IPC)
  },
  {
    id: 'bunge',
    name: 'Complejo Portuario e Industrial Bunge',
    localityId: 'ramallo',
    sector: 'Crushing de Oleaginosas, Fertilizantes y Puerto',
    employees: 680,
    outputs: ['Aceite crudo de soja', 'Harina proteica de soja (Hi-Pro)', 'Fertilizantes nitrogenados y fosfatados'],
    byproducts: ['Cascarilla de soja', 'Lecitina de soja', 'Gomas de desgomado'],
    baseMonthlyTSIH: 210
  },
  {
    id: 'arrebeef',
    name: 'Frigorífico ArreBeef + ArreBeef Energía',
    localityId: 'perez_millan',
    sector: 'Industria Cárnica de Exportación y Bioenergía',
    employees: 1050,
    outputs: ['Cortes vacunos (Cuota Hilton, China, Kosher)', 'Energía eléctrica renovable por biogás (1,5 MW)'],
    byproducts: ['Sebo vacuno industrial', 'Harina de carne y hueso', 'Menudencias, sangre y glándulas', 'Digerido orgánico (Biol/Biosol del biodigestor)'],
    baseMonthlyTSIH: 155
  },
  {
    id: 'fiplasto',
    name: 'Fiplasto S.A.',
    localityId: 'ramallo',
    sector: 'Foresto-Industria (Tableros de Fibra)',
    employees: 340,
    outputs: ['Tableros de fibra de alta densidad (Hardboard / Chapadur)', 'Placas melamínicas y muebles'],
    byproducts: ['Biomasa forestal, aserrín y lignina'],
    baseMonthlyTSIH: 85
  },
  {
    id: 'cooperativas_agro',
    name: 'Cooperativa Agrícola de Ramallo (ACA) y AFA S.C.L.',
    localityId: 'villa_ramallo',
    sector: 'Acopio Cooperativo, Insumos y Servicios al Productor',
    employees: 420,
    outputs: ['Maíz, Soja, Trigo, Cebada y Arveja acondicionados', 'Logística granaria cooperativa'],
    byproducts: ['Grano partido y subproductos de limpieza de cereal'],
    baseMonthlyTSIH: 95
  }
];

const SYNERGY_PROJECTS = [
  {
    id: 'syn_escoria_premoldeados',
    name: 'Planta de Premoldeados y Pavimento de Escoria Siderúrgica',
    category: 'Economía Circular / Construcción',
    ncaCategory: 2,
    ncaScore: 21,
    targetLocalityId: 'villa_gral_savio',
    gridCoords: { x: 15, y: 15 },
    fromCoords: { x: 12, y: 12 }, // Ternium
    toCoords: { x: 22, y: 22 }, // Villa Ramallo / Red Vial
    inputs: [
      { source: 'Ternium (Planta Savio)', item: 'Escoria granulada de alto horno y acería' },
      { source: 'Canteras y Areneras de Ramallo', item: 'Arena fluvial del Paraná y tosca' }
    ],
    newProduct: 'Adoquines intertrabados, bloques de hormigón siderúrgico, tubos de alcantarilla y estabilizado vial',
    investmentCost: 1350, // En millones de pesos ($M)
    monthlyTSIHBonus: 68,
    jobsCreated: 145,
    roadMaintenanceSavingPct: 25,
    description: 'Transforma miles de toneladas de escoria de Ternium en pavimento articulado y alcantarillas dentro de COMIRSA, reduciendo un 25% el costo municipal de bacheo y caminos rurales.'
  },
  {
    id: 'syn_silos_steel_framing',
    name: 'Polo Metalmecánico de Silos, Acoplados y Vivienda Modular',
    category: 'Sidero-Metalmecánica y Madera',
    ncaCategory: 2,
    ncaScore: 18,
    targetLocalityId: 'villa_ramallo',
    gridCoords: { x: 20, y: 22 },
    fromCoords: { x: 12, y: 12 }, // Ternium
    toCoords: { x: 20, y: 22 }, // Villa Ramallo
    inputs: [
      { source: 'Ternium (Planta Savio)', item: 'Bobinas de chapa galvanizada y prepintada fraccionadas' },
      { source: 'Fiplasto S.A.', item: 'Tableros de fibra de madera (Hardboard) y placas revestidas' }
    ],
    newProduct: 'Silos aéreos, acoplados tolva, perfiles de Steel Framing y módulos habitacionales termoacústicos',
    investmentCost: 1600,
    monthlyTSIHBonus: 92,
    jobsCreated: 220,
    description: 'Consorcio entre COMIRSA y talleres de Villa Ramallo para fraccionar bobinas de Ternium en origen y combinarlas con paneles de Fiplasto sin pagar flete de ida y vuelta a Buenos Aires.'
  },
  {
    id: 'syn_balanceado_proteina',
    name: 'Complejo Cooperativo de Alimentos Balanceados y Feedlot Integrado',
    category: 'Cadena Agro-Proteica',
    ncaCategory: 2,
    ncaScore: 20,
    targetLocalityId: 'perez_millan',
    gridCoords: { x: 33, y: 41 },
    fromCoords: { x: 22, y: 24 }, // Acopio ACA/AFA y Bunge
    toCoords: { x: 29, y: 41 },   // ArreBeef
    inputs: [
      { source: 'Cooperativa Agrícola (ACA) y AFA', item: 'Maíz acondicionado y grano partido local' },
      { source: 'Complejo Bunge Ramallo', item: 'Harina proteica de soja (Hi-Pro) y cascarilla pelleteada' },
      { source: 'Frigorífico ArreBeef', item: 'Harina de carne/hueso y núcleos minerales' }
    ],
    newProduct: 'Alimento balanceado terminado y novillos pesados de exportación faenados en Pérez Millán',
    investmentCost: 1750,
    monthlyTSIHBonus: 105,
    jobsCreated: 240,
    description: 'Cierra el ciclo en 30 km: convierte el maíz de las cooperativas y el expeller de soja de Bunge en carne vacuna y porcina procesada en ArreBeef.'
  },
  {
    id: 'syn_biodiesel_oleoquimica',
    name: 'Planta de Biodiésel Local y Oleoquímica de Coadyuvantes',
    category: 'Bioenergía y Química',
    ncaCategory: 3,
    ncaScore: 31,
    targetLocalityId: 'villa_gral_savio',
    gridCoords: { x: 11, y: 15 },
    fromCoords: { x: 22, y: 10 }, // Bunge
    toCoords: { x: 11, y: 15 },    // COMIRSA
    inputs: [
      { source: 'Complejo Bunge Ramallo', item: 'Aceite crudo de soja y lecitina' },
      { source: 'Frigorífico ArreBeef', item: 'Sebo vacuno industrial de rendering' },
      { source: 'Químicas de COMIRSA (Prochem Bío)', item: 'Metanol y formulación química' }
    ],
    newProduct: 'Biodiésel B100 para flotas de transportistas de Ramallo, glicerina refinada y coadyuvantes agrícolas de aceite metilado',
    investmentCost: 1900,
    monthlyTSIHBonus: 118,
    jobsCreated: 175,
    description: 'Aprovecha la grasa animal de Pérez Millán y el aceite vegetal del puerto de Ramallo para producir biocombustible y fitosanitarios en el parque COMIRSA.'
  },
  {
    id: 'syn_petfood_opoterapia',
    name: 'Planta de Pet Food Premium de Exportación y Colágeno Bovino',
    category: 'Alimentos de Alto Valor y Biotecnología',
    ncaCategory: 2,
    ncaScore: 22,
    targetLocalityId: 'perez_millan',
    gridCoords: { x: 32, y: 42 },
    fromCoords: { x: 29, y: 41 }, // ArreBeef
    toCoords: { x: 22, y: 10 },   // Puerto Ramallo
    inputs: [
      { source: 'Frigorífico ArreBeef', item: 'Menudencias frescas, hígado, recortes, plasma, cartílagos y sebo' },
      { source: 'Productores de Ramallo y El Paraíso', item: 'Arveja, arroz partido, maíz, trigo y harina de soja' }
    ],
    newProduct: 'Alimento extrusado super-premium para mascotas, snacks deshidratados y colágeno hidrolizado farmacéutico',
    investmentCost: 1550,
    monthlyTSIHBonus: 98,
    jobsCreated: 195,
    description: 'Ramallo produce el 100% de los ingredientes de la fórmula de Pet Food: multiplica por cinco el valor por tonelada de los subproductos del frigorífico.'
  },
  {
    id: 'syn_biofertilizantes',
    name: 'Fábrica de Fertilizantes Órgano-Minerales Peletizados',
    category: 'Economía Circular / Bioinsumos',
    ncaCategory: 2,
    ncaScore: 19,
    targetLocalityId: 'paraje_zino',
    gridCoords: { x: 27, y: 33 },
    fromCoords: { x: 29, y: 41 }, // Biodigestor ArreBeef Energía
    toCoords: { x: 26, y: 33 },  // Paraje Zino / Campos
    inputs: [
      { source: 'ArreBeef Energía (Biodigestor)', item: 'Digerido orgánico estabilizado (Biol y Biosol)' },
      { source: 'Ternium + Terminal Bunge', item: 'Sulfato de amonio de coquería y roca fosfórica' }
    ],
    newProduct: 'Biofertilizante granulado que regenera la materia orgánica de los Argiudoles de Ramallo',
    investmentCost: 1100,
    monthlyTSIHBonus: 58,
    jobsCreated: 95,
    description: 'Une el efluente biodigerido en Pérez Millán con el sulfato de amonio de Ternium y fósforo de Bunge para abastecer a los chacareros de Paraje Zino, Mutti y El Paraíso.'
  },
  {
    id: 'syn_datacenter_500kv',
    name: 'Campus Data Center Regional & Nube Soberana (Nodo 500 kV)',
    category: 'Infraestructura IT / Hyperscale Edge',
    ncaCategory: 1,
    ncaScore: 11,
    targetLocalityId: 'villa_gral_savio',
    gridCoords: { x: 13, y: 14 },
    fromCoords: { x: 12, y: 12 },
    toCoords: { x: 22, y: 12 },
    inputs: [
      { source: 'Anillo Eléctrico 500 kV + COOSPRAL + ArreBeef Energía', item: 'Energía firme redundante y fibra óptica oscura sobre RN 9 (2,5 ms a CABA)' },
      { source: 'Ternium + PyMEs de COMIRSA', item: 'Estructuras modulares de acero, racks y cerramientos térmicos' }
    ],
    newProduct: 'Servicios de Cloud Regional, Disaster Recovery bancario/agroexportador y cómputo de IA entre Buenos Aires y Rosario',
    investmentCost: 2600,
    monthlyTSIHBonus: 175,
    jobsCreated: 190,
    description: 'Replica el modelo de los Data Centers del Midwest (Iowa): aprovecha el nodo eléctrico de 500 kV, la fibra troncal de la RN 9 y la ingeniería de la UTN San Nicolás.'
  },
  {
    id: 'syn_cluster_indtech_logtech',
    name: 'Polo IndTech, Smart Port & Trazabilidad Agroexportadora',
    category: 'Cluster de Software Industrial (OT/IT y AgTech)',
    ncaCategory: 1,
    ncaScore: 8,
    targetLocalityId: 'ramallo',
    gridCoords: { x: 24, y: 12 },
    fromCoords: { x: 5, y: 12 },  // UTN San Nicolás
    toCoords: { x: 22, y: 10 },   // Puerto Bunge / Empresas
    inputs: [
      { source: 'UTN Reg. San Nicolás + INTA Pergamino', item: 'Ingenieros en sistemas, electrónica y agronomía de precisión' },
      { source: 'Ternium, Bunge, ArreBeef y Fiplasto (Clientes Ancla)', item: 'Demanda de visión artificial, mantenimiento predictivo IoT y turnos de camiones' }
    ],
    newProduct: 'Plataforma de Slot-Booking portuario, certificación digital libre de deforestación (UE-EUDR) y automatización industrial',
    investmentCost: 1450,
    monthlyTSIHBonus: 112,
    jobsCreated: 260,
    description: 'Inspirado en Duisburgo (Alemania) y el Food Valley neerlandés: convierte a las grandes fábricas y cooperativas de Ramallo en clientes ancla de empresas de tecnología locales.'
  }
];


// --- src/data/buildablesData.js ---
// Catálogo de herramientas de construcción, zonificación e infraestructura sobre la grilla 56x56

const BUILD_TOOLS = [
  {
    id: 'inspect',
    name: 'Inspeccionar',
    icon: '🔍',
    category: 'general',
    cost: 0,
    monthlyMaintenance: 0,
    description: 'Consultar localidad, paraje, ruta o edificio'
  },
  {
    id: 'zone_residencial',
    name: 'Loteo Residencial',
    icon: '🏘️',
    category: 'zonificacion',
    cost: 110,
    monthlyMaintenance: 4,
    population: 180,
    jobs: 0,
    revenueType: 'tsu',
    baseRevenue: 14,
    allowedTerrains: ['pampa', 'barranca'],
    allowedCoutZones: ['U', 'C'],
    description: 'COUT: Área Urbana (U) o Complementaria (C). +25% TSU junto a caminos; en Rural (R) activa franja fitosanitaria de 300 m.'
  },
  {
    id: 'zone_comercial',
    name: 'Corredor Comercial',
    icon: '🏪',
    category: 'zonificacion',
    cost: 160,
    monthlyMaintenance: 6,
    population: 0,
    jobs: 55,
    revenueType: 'comercial',
    baseRevenue: 22,
    allowedTerrains: ['pampa', 'barranca', 'urban'],
    allowedCoutZones: ['U', 'C', 'ZP'],
    description: 'COUT: Urbana (U), Complementaria (C) o Portuaria (ZP). +35% junto a rutas/vías o cerca de Villa Ramallo y Ramallo.'
  },
  {
    id: 'zone_industrial_cat1',
    name: 'Ind. Cat. 1 (Liviana)',
    icon: '🏢',
    category: 'zonificacion',
    cost: 180,
    monthlyMaintenance: 5,
    population: 0,
    jobs: 60,
    revenueType: 'industrial',
    baseRevenue: 24,
    ncaCategory: 1,
    ncaScore: 10,
    allowedTerrains: ['pampa', 'barranca', 'urban', 'industrial'],
    allowedCoutZones: ['U', 'C', 'IE', 'ZP'],
    description: 'Ley 11.459 Cat. 1 (NCA ≤ 15): PyME liviana/IT/depósito limpio. Apta en Urbana (U), Complementaria (C), IE y ZP.'
  },
  {
    id: 'zone_industrial',
    name: 'Ind. Cat. 2 (Mediana)',
    icon: '🏭',
    category: 'zonificacion',
    cost: 260,
    monthlyMaintenance: 8,
    population: 0,
    jobs: 95,
    revenueType: 'industrial',
    baseRevenue: 34,
    ncaCategory: 2,
    ncaScore: 20,
    allowedTerrains: ['pampa', 'barranca', 'wetland', 'urban', 'industrial'],
    allowedCoutZones: ['C', 'IE', 'ZP'],
    description: 'Ley 11.459 Cat. 2 (NCA 15–25): metalmecánica/agroindustria. Apta en C, IE y ZP. Requiere cortina verde junto a viviendas.'
  },
  {
    id: 'zone_industrial_cat3',
    name: 'Ind. Cat. 3 (Pesada)',
    icon: '⚗️',
    category: 'zonificacion',
    cost: 390,
    monthlyMaintenance: 14,
    population: 0,
    jobs: 165,
    revenueType: 'industrial',
    baseRevenue: 62,
    ncaCategory: 3,
    ncaScore: 32,
    allowedTerrains: ['pampa', 'barranca', 'wetland', 'urban', 'industrial'],
    allowedCoutZones: ['IE', 'ZP'],
    description: 'Ley 11.459 Cat. 3 (NCA > 25): industria pesada/química de alto impacto. Solo conforme en IE o ZP; requiere CAA y cortina forestal.'
  },
  {
    id: 'infra_camino_escoria',
    name: 'Camino Consolidado',
    icon: '🛣️',
    category: 'infraestructura',
    cost: 45,
    monthlyMaintenance: 1,
    population: 0,
    jobs: 4,
    revenueType: 'rural',
    baseRevenue: 3,
    roadBoost: 2,
    allowedTerrains: ['pampa', 'barranca', 'urban', 'industrial', 'wetland', 'creek'],
    description: 'Pavimento/entoscado municipal (-25% costo con Sinergia de Escoria). Cruza arroyos como puente (2× costo).'
  },
  {
    id: 'infra_desvio_ferro',
    name: 'Desvío Ferroviario',
    icon: '🚆',
    category: 'infraestructura',
    cost: 90,
    monthlyMaintenance: 2,
    population: 0,
    jobs: 8,
    revenueType: 'industrial',
    baseRevenue: 12,
    allowedTerrains: ['pampa', 'barranca', 'industrial', 'port'],
    description: 'Ramal industrial de carga conectado a Mitre/Belgrano. Potencia industrias y reduce tránsito pesado.'
  },
  {
    id: 'infra_muelle_logistico',
    name: 'Muelle / Transferencia',
    icon: '⚓',
    category: 'infraestructura',
    cost: 420,
    monthlyMaintenance: 14,
    population: 0,
    jobs: 85,
    revenueType: 'portuario',
    baseRevenue: 48,
    requiresRiverAdjacency: true,
    allowedTerrains: ['barranca', 'pampa', 'wetland'],
    allowedCoutZones: ['ZP', 'IE'],
    description: 'COUT: Zona Portuaria (ZP) o IE costera (requiere celda lindera al río). Evitar humedal El Tonelero (PA).'
  },
  {
    id: 'srv_caps_escuela',
    name: 'CAPS / Escuela Rural',
    icon: '🏥',
    category: 'servicios',
    cost: 240,
    monthlyMaintenance: 12,
    population: 0,
    jobs: 25,
    satisfactionDelta: 4,
    interventionRiskDelta: -3,
    revenueType: null,
    baseRevenue: 0,
    allowedTerrains: ['pampa', 'barranca', 'urban'],
    allowedCoutZones: ['U', 'C', 'R'],
    description: 'COUT: Urbana (U), Complementaria (C) o Rural (R). Descomprime el Hospital Gomendio y mejora gobernabilidad.'
  },
  {
    id: 'srv_reserva_parque',
    name: 'Parque / Cortina Forestal',
    icon: '🌳',
    category: 'servicios',
    cost: 95,
    monthlyMaintenance: 3,
    population: 0,
    jobs: 6,
    satisfactionDelta: 3,
    interventionRiskDelta: -2,
    revenueType: null,
    baseRevenue: 0,
    allowedTerrains: ['pampa', 'barranca', 'wetland', 'urban'],
    allowedCoutZones: ['U', 'C', 'IE', 'ZP', 'R', 'PA'],
    description: 'COUT: Conforme en todas las zonas (especialmente PA e IE). Amortigua industrias Cat. 2/3 y protege humedales.'
  },
  {
    id: 'tool_demolish',
    name: 'Demoler Parcela',
    icon: '🚜',
    category: 'general',
    cost: 20,
    monthlyMaintenance: 0,
    description: 'Demuele construcciones/caminos propios del jugador (reembolso 30%). Protege edificios históricos y rutas troncales.'
  }
];

const BUILD_TOOL_MAP = Object.fromEntries(BUILD_TOOLS.map((t) => [t.id, t]));


// --- src/data/dossiersData.js ---
// Datos institucionales del Honorable Concejo Deliberante (16 bancas), Ordenanzas y Expedientes Interactivos de Ramallo

const HCD_INITIAL_BLOCS = [
  {
    id: 'oficialismo',
    name: 'Bloque Oficialista',
    seats: 7,
    color: '#3b82f6',
    support: 80,
    focus: 'Estabilidad fiscal, obra pública y empleo local'
  },
  {
    id: 'vecinalismo',
    name: 'Vecinalismo del Interior',
    seats: 3,
    color: '#22c55e',
    support: 60,
    focus: 'Pérez Millán, El Paraíso y caminos de los parajes'
  },
  {
    id: 'oposicion_productiva',
    name: 'Juntos / Hechos',
    seats: 4,
    color: '#f59e0b',
    support: 44,
    focus: 'Alivio tributario, comercio SIATSEH, campo y COMIRSA'
  },
  {
    id: 'gremial_ambiental',
    name: 'Bloque Gremial y Ambiental',
    seats: 2,
    color: '#ec4899',
    support: 56,
    focus: 'Hospital Gomendio, paritarias y humedal El Tonelero'
  }
];

const HCD_ORDINANCES = [
  {
    id: 'ord_rendicion_aval',
    name: 'Aval Institucional a la Rendición de Cuentas',
    cost: 0,
    focusBlocId: 'oficialismo',
    repeatableYearly: true,
    description:
      'Ratifica en sesión especial las cuentas municipales y el cierre presupuestario ante el Honorable Tribunal de Cuentas. Renovable una vez por año calendario.',
    effects: {
      riskDelta: -10,
      rejectRiskDelta: 5,
      blocSupportDeltas: { oficialismo: 4 }
    }
  },
  {
    id: 'ord_promocion_comirsa',
    name: 'Ordenanza de Promoción Industrial y Polo IT COMIRSA',
    cost: 220,
    focusBlocId: 'oposicion_productiva',
    repeatableYearly: false,
    description:
      'Estabilidad tributaria de 5 años y exención de habilitaciones para PyMEs metalmecánicas, tecnológicas y proveedoras de Ternium en Villa Gral. Savio.',
    effects: {
      riskDelta: -3,
      employmentNodeId: 'villa_gral_savio',
      employmentDelta: 140,
      blocSupportDeltas: { oposicion_productiva: 12, oficialismo: 3 }
    }
  },
  {
    id: 'ord_consorcio_vial',
    name: 'Consorcio Caminero Rural (Mutti, Zino, El Júpiter, Las Bahamas)',
    cost: 350,
    focusBlocId: 'vecinalismo',
    repeatableYearly: false,
    description:
      'Crea un ente mixto con productores de la RP 51 y cuarteles rurales para abovedado, alcantarillas y entoscado permanente.',
    effects: {
      riskDelta: -4,
      allParajesRoadDelta: 10,
      blocSupportDeltas: { vecinalismo: 15, oposicion_productiva: 5 }
    }
  },
  {
    id: 'ord_reserva_tonelero',
    name: 'Ordenanza de Protección Integral Paso El Tonelero y Caleta',
    cost: 260,
    focusBlocId: 'gremial_ambiental',
    repeatableYearly: false,
    description:
      'Declara área protegida al humedal histórico de Mansilla y consolida la caleta de pescadores artesanales de Ramallo.',
    effects: {
      riskDelta: -7,
      toneleroStatus: 'protegido',
      nodeSatisfactionDeltas: { ramallo: 6, el_tonelero: 6 },
      blocSupportDeltas: { gremial_ambiental: 16 }
    }
  },
  {
    id: 'ord_plan_hidrico_nino',
    name: 'Plan Hídrico Integral y Fondo de Contingencia Climática',
    cost: 320,
    focusBlocId: 'vecinalismo',
    repeatableYearly: false,
    description:
      'Crea reservorios pluviales, alcantarillas troncales y un protocolo de alerta temprana ante crecidas del Paraná o exceso hídrico de El Niño.',
    effects: {
      riskDelta: -5,
      allParajesRoadDelta: 6,
      blocSupportDeltas: { vecinalismo: 12, gremial_ambiental: 8 }
    }
  },
  {
    id: 'ord_franja_fitosanitaria',
    name: 'Ordenanza de Resguardo Fitosanitario y Franja Rural (Ord. 5133/15)',
    cost: 190,
    focusBlocId: 'gremial_ambiental',
    repeatableYearly: false,
    description:
      'Reglamenta zonas de exclusión de 300 m en bordes urbanos/escuelas rurales y 100 m sobre arroyos, amortiguando conflictos entre loteos y productores.',
    effects: {
      riskDelta: -4,
      phytosanitaryBufferActive: true,
      blocSupportDeltas: { gremial_ambiental: 10, vecinalismo: 8 },
      agentEffects: {
        productores_rurales: { moodDelta: 6, reason: 'Reglas claras en franja de 300 m entre quintas y campo' },
        pescadores_ambiental: { moodDelta: 8, reason: 'Resguardo de 100 m sobre arroyos y cursos de agua' }
      }
    }
  },
  {
    id: 'ord_ampliacion_comirsa_cout',
    name: 'Actualización COUT: Ampliación Industrial COMIRSA y Cortinas Verdes',
    cost: 280,
    focusBlocId: 'oposicion_productiva',
    repeatableYearly: false,
    description:
      'Rezonifica lotes linderos al polo Savio/COMIRSA como Zona Industrial Exclusiva (IE) bajo Ley 11.459 con barrera forestal obligatoria.',
    effects: {
      riskDelta: -3,
      expandComirsaIE: true,
      employmentNodeId: 'villa_gral_savio',
      employmentDelta: 85,
      blocSupportDeltas: { oposicion_productiva: 11, oficialismo: 5, gremial_ambiental: -4 }
    }
  }
];

const EMERGENCY_DOSSIERS = [
  {
    id: 'exp_emergencia_crecida_evacuacion',
    isEmergency: true,
    category: 'Emergencia Hídrica · El Niño',
    title: 'Paraná en Evacuación (>4,2 m): Traslado de Hacienda y Playas Anegadas',
    actors: 'Ganaderos Isleños · ArreBeef · Prefectura · Hoteleros y Comercio de Ramallo',
    summary:
      'La crecida inunda las Islas de las Lechiguanas obligando a evacuar miles de vacas en barcazas hacia campos en tierra firme de Ramallo, mientras el agua tapa las playas turísticas de la costa.',
    options: [
      {
        id: 'opt_crecida_asistencia_integral',
        label: 'Habilitar Campos de Pastoreo Municipal y Auxilio a Turismo Costero ($210M)',
        summary: 'Organiza el arribo de hacienda sin saturar caminos rurales, sostiene a ArreBeef y compensa tasas comerciales ribereñas.',
        effects: {
          treasuryDelta: -210,
          riskDelta: -4,
          mitigateHazard: true,
          nodeEffects: {
            ramallo: { satisfactionDelta: 6 },
            perez_millan: { satisfactionDelta: 5 }
          },
          agentEffects: {
            ganaderos_arrebeef: { moodDelta: 14, activityDelta: 10, reason: 'Operativo ordenado de evacuación de vacas hacia tierra firme' },
            turismo_comercio: { moodDelta: 13, activityDelta: 10, reason: 'Alivio de tasas SIATSEH ante cierre temporal de playas' }
          },
          blocSupportDeltas: { vecinalismo: 8, oposicion_productiva: 7, gremial_ambiental: 5 }
        }
      },
      {
        id: 'opt_crecida_priorizar_campo',
        label: 'Afectar Solo Logística Rural y Barcazas para Rescate Ganadero ($95M)',
        summary: 'Mitiga pérdidas en islas y ArreBeef con bajo gasto, pero el sector turístico costero queda sin alivio.',
        effects: {
          treasuryDelta: -95,
          riskDelta: -1,
          mitigateHazard: 'cattle',
          agentEffects: {
            ganaderos_arrebeef: { moodDelta: 10, activityDelta: 8, reason: 'Prioridad en barcazas y recepción de ganado isleño' },
            turismo_comercio: { moodDelta: -5, activityDelta: -4, reason: 'Sector costero reclama ayuda ante playas bajo agua' }
          },
          blocSupportDeltas: { vecinalismo: 7, oposicion_productiva: -4 }
        }
      },
      {
        id: 'opt_crecida_esperar_bajante',
        label: 'Mantener Guardia Mínima de Defensa Civil sin Partida Extra',
        summary: 'Cuida la tesorería municipal pero agrava el malestar de ganaderos isleños y comerciantes costeros.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 7,
          agentEffects: {
            ganaderos_arrebeef: { moodDelta: -8, activityDelta: -6, reason: 'Evacuación desordenada encarece traslado y pastoreo en tierra firme' },
            turismo_comercio: { moodDelta: -9, activityDelta: -6, reason: 'Descontento por falta de contención ante temporada perdida' }
          },
          blocSupportDeltas: { vecinalismo: -7, oposicion_productiva: -6 }
        }
      }
    ]
  },
  {
    id: 'exp_emergencia_anegamiento',
    isEmergency: true,
    category: 'Emergencia Rural · El Niño',
    title: 'Anegamiento en Cuarteles Rurales: Retención de Red Vial y Caminos Cortados',
    actors: 'Sociedad Rural · FAA · Escuelas Rurales de Mutti, Zino y El Júpiter',
    summary:
      'Las precipitaciones reiteradas dejaron caminos rurales intransitables entre Paraje Mutti, Paraje Zino y El Júpiter, frenando el transporte escolar y la salida de cereal.',
    options: [
      {
        id: 'opt_anegamiento_bombeo_tosca',
        label: 'Operativo de Bombeo, Zanjeo y Tosca de Emergencia ($170M)',
        summary: 'Desagota zonas bajas, recupera transitabilidad y evita rebelión fiscal rural.',
        effects: {
          treasuryDelta: -170,
          riskDelta: -3,
          mitigateHazard: true,
          nodeEffects: {
            paraje_mutti: { roadDelta: 10, satisfactionDelta: 6 },
            paraje_zino: { roadDelta: 9, satisfactionDelta: 6 },
            el_jupiter: { roadDelta: 9, satisfactionDelta: 5 }
          },
          agentEffects: {
            productores_rurales: { moodDelta: 12, activityDelta: 10, reason: 'Desagote y repaso urgente de caminos hacia RP 51' }
          },
          blocSupportDeltas: { vecinalismo: 9, oposicion_productiva: 5 }
        }
      },
      {
        id: 'opt_anegamiento_prorroga_vial',
        label: 'Prorrogar Vencimientos de Tasa de Red Vial sin Obra Extra',
        summary: 'Calma tensiones con productores sin gastar caja hoy, aunque baja la recaudación rural del mes.',
        effects: {
          treasuryDelta: -60,
          riskDelta: 0,
          agentEffects: {
            productores_rurales: { moodDelta: 6, activityDelta: 2, reason: 'Alivio financiero ante demora en cosecha' }
          },
          blocSupportDeltas: { oposicion_productiva: 5, vecinalismo: 2 }
        }
      }
    ]
  },
  {
    id: 'exp_emergencia_granizo',
    isEmergency: true,
    category: 'Emergencia Climática',
    title: 'Temporal de Granizo y Daños en El Paraíso, Zino y Redes COOSPRAL',
    actors: 'COOSPRAL · Cooperativas ACA / AFA · Productores de El Paraíso y Zino',
    summary:
      'Una fuerte tormenta con granizo dañó cultivos de maíz/soja y provocó cortes eléctricos y voladuras de techos en galpones de acopio.',
    options: [
      {
        id: 'opt_granizo_fondo_cooperativo',
        label: 'Fondo Conjunto con COOSPRAL y Declaración de Emergencia ($140M)',
        summary: 'Restablece rápidamente la red eléctrica rural y gestiona prórrogas provinciales para chacareros.',
        effects: {
          treasuryDelta: -140,
          riskDelta: -3,
          mitigateHazard: true,
          nodeEffects: {
            el_paraiso: { satisfactionDelta: 6, servicesDelta: 5 },
            paraje_zino: { satisfactionDelta: 6 }
          },
          agentEffects: {
            productores_rurales: { moodDelta: 11, activityDelta: 8, reason: 'Asistencia técnica y rápida reposición energética con COOSPRAL' },
            turismo_comercio: { moodDelta: 5, activityDelta: 4, reason: 'Normalización eléctrica en locales y galpones' }
          },
          blocSupportDeltas: { oficialismo: 5, vecinalismo: 7 }
        }
      },
      {
        id: 'opt_granizo_solo_defensa',
        label: 'Asistencia Básica con Cuadrillas Municipales ($45M)',
        summary: 'Atiende únicamente despeje de árboles y edificios públicos.',
        effects: {
          treasuryDelta: -45,
          riskDelta: 2,
          agentEffects: {
            productores_rurales: { moodDelta: -4, activityDelta: -3, reason: 'Productores esperan mayor acompañamiento municipal' }
          },
          blocSupportDeltas: { vecinalismo: -3 }
        }
      }
    ]
  },
  {
    id: 'exp_emergencia_sequia',
    isEmergency: true,
    category: 'Emergencia Hídrica · La Niña',
    title: 'Sequía y Bajante Crítica del Paraná: Calado Restringido y Rindes Bajos',
    actors: 'Bunge · Pescadores Artesanales · Sociedad Rural · Prefectura',
    summary:
      'La bajante extrema deja bancos de arena en la costa de Ramallo y la falta de lluvia recorta los rindes agrícolas en el partido.',
    options: [
      {
        id: 'opt_sequia_dragado_y_alivio',
        label: 'Dragado de Emergencia en Caleta y Crédito Puente Rural ($160M)',
        summary: 'Mantiene operativa la caleta de pescadores y amortigua la caída de actividad agropecuaria.',
        effects: {
          treasuryDelta: -160,
          riskDelta: -3,
          mitigateHazard: true,
          nodeEffects: {
            ramallo: { satisfactionDelta: 5 },
            paraje_zino: { satisfactionDelta: 4 }
          },
          agentEffects: {
            pescadores_ambiental: { moodDelta: 12, activityDelta: 10, reason: 'Dragado habilita salida de embarcaciones de la caleta' },
            productores_rurales: { moodDelta: 9, activityDelta: 6, reason: 'Acompañamiento fiscal ante pérdida de rinde por La Niña' }
          },
          blocSupportDeltas: { gremial_ambiental: 7, vecinalismo: 7 }
        }
      },
      {
        id: 'opt_sequia_ajuste_pasivo',
        label: 'Esperar Repunte desde la Alta Cuenca sin Erogación Extra',
        summary: 'Preserva reservas en caja mientras se resiente el movimiento portuario y rural.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 4,
          agentEffects: {
            pescadores_ambiental: { moodDelta: -6, activityDelta: -5, reason: 'Caleta aislada por bancos de arena' }
          },
          blocSupportDeltas: { gremial_ambiental: -5 }
        }
      }
    ]
  }
];

const DOSSIER_CATALOG = [
  {
    id: 'exp_ternium_renovacion',
    triggerMonth: 3,
    category: 'Fiscal / Gran Industria',
    title: 'Renegociación de Tasa Seguridad e Higiene con Ternium',
    actors: 'Ternium Planta Gral. Savio · HCD · UOM San Nicolás-Ramallo',
    summary:
      'Representantes de la acería solicitan revisar el esquema de liquidación de la TSIH ante la volatilidad del mercado siderúrgico. Su aporte sostiene cerca de un cuarto de los recursos propios.',
    options: [
      {
        id: 'opt_acuerdo_inversion',
        label: 'Sostener Acuerdo Indexado + Mesa de Proveedores COMIRSA',
        summary: 'Mantiene los $725M/mes indexados, evita cautelares y suma empleo local.',
        effects: {
          treasuryDelta: -90,
          riskDelta: -4,
          policyChanges: { industrialTaxRegime: 'acuerdo' },
          nodeEffects: { villa_gral_savio: { employmentDelta: 65, satisfactionDelta: 4 } },
          blocSupportDeltas: { oficialismo: 6, oposicion_productiva: 6 }
        }
      },
      {
        id: 'opt_promocion_escoria',
        label: 'Conceder Alivio Tributario (-15%) a cambio de Escoria Gratis',
        summary: 'Reduce levemente la presión fiscal, mejora la relación con la industria y abarata caminos.',
        effects: {
          treasuryDelta: 140,
          riskDelta: -2,
          policyChanges: { industrialTaxRegime: 'promocion' },
          nodeEffects: { paraje_mutti: { roadDelta: 6 }, paraje_zino: { roadDelta: 6 } },
          blocSupportDeltas: { oposicion_productiva: 12, vecinalismo: 5, gremial_ambiental: -4 }
        }
      },
      {
        id: 'opt_presion_alicuota',
        label: 'Exigir Declaración sobre Facturación Bruta (+45% TSIH)',
        summary: 'Intenta capturar mayor renta siderúrgica unilateralmente; alto riesgo de medida cautelar federal.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 10,
          policyChanges: { industrialTaxRegime: 'presion_fiscal' },
          blocSupportDeltas: { gremial_ambiental: 8, oposicion_productiva: -14, oficialismo: -5 }
        }
      }
    ]
  },
  {
    id: 'exp_cout_industria_cat3',
    triggerMonth: 5,
    category: 'COUT · Ley 11.459 (NCA)',
    title: 'Planta Química Cat. 3 (NCA 34) Solicita Excepción Fuera de COMIRSA',
    actors: 'Inversor Químico · Ministerio de Ambiente PBA · UPVA · COMIRSA',
    summary:
      'Una firma química de Tercera Categoría (alto impacto ambiental) ofrece radicarse en Ramallo, pero pide una excepción al COUT sobre Área Complementaria cerca de viviendas en lugar de ir a Zona Industrial Exclusiva (IE).',
    options: [
      {
        id: 'opt_cat3_redirigir_comirsa',
        label: 'Exigir Radicación en IE COMIRSA + CAA Provincial (-$120M)',
        summary: 'Respeta el COUT 2024 y la Ley 11.459, aporta empleo en Savio y suma respaldo ambiental.',
        effects: {
          treasuryDelta: -120,
          riskDelta: -4,
          nodeEffects: { villa_gral_savio: { employmentDelta: 110, satisfactionDelta: 3 } },
          agentEffects: {
            pescadores_ambiental: { moodDelta: 8, reason: 'Cumplimiento estricto del COUT y CAA provincial para Cat. 3' }
          },
          blocSupportDeltas: { gremial_ambiental: 10, oficialismo: 5, oposicion_productiva: -2 }
        }
      },
      {
        id: 'opt_cat3_audiencia_cortina',
        label: 'Aprobar Estudio Mixto con Cortina Forestal en Borde IE (-$60M)',
        summary: 'Solución intermedia condicionada a barrera verde y monitoreo de efluentes.',
        effects: {
          treasuryDelta: -60,
          riskDelta: 1,
          nodeEffects: { villa_gral_savio: { employmentDelta: 75 } },
          blocSupportDeltas: { oposicion_productiva: 5, gremial_ambiental: -3 }
        }
      },
      {
        id: 'opt_cat3_excepcion_directa',
        label: 'Otorgar Excepción COUT por Decreto (+$380M)',
        summary: 'Ingreso fiscal inmediato, pero viola la Ley 11.459/8912 y dispara rechazo ambiental e institucional.',
        effects: {
          treasuryDelta: 380,
          riskDelta: 14,
          nodeEffects: { villa_ramallo: { satisfactionDelta: -7 } },
          agentEffects: {
            pescadores_ambiental: { moodDelta: -14, reason: 'Excepción irregular para industria contaminante Cat. 3' }
          },
          blocSupportDeltas: { gremial_ambiental: -15, vecinalismo: -6, oposicion_productiva: 6 }
        }
      }
    ]
  },
  {
    id: 'exp_paritaria_salud',
    triggerMonth: 6,
    category: 'Gremial y Salud Pública',
    title: 'Paritaria Tensa y Guardias Críticas en Hospital Gomendio',
    actors: 'STMR · ATE · SOEM · CICOP · Hospital José María Gomendio',
    summary:
      'Los cuatro sindicatos municipales reclaman recomposición del módulo salarial e insumos de guardia para evitar derivaciones masivas hacia San Nicolás.',
    options: [
      {
        id: 'opt_paritaria_plena',
        label: 'Aprobar Paritaria + Refuerzo de Guardias ($280M)',
        summary: 'Desactiva medidas de fuerza, mejora la atención sanitaria y fortalece al bloque gremial.',
        effects: {
          treasuryDelta: -280,
          riskDelta: -5,
          unionMoodDelta: 18,
          strikeActive: false,
          nodeEffects: { ramallo: { servicesDelta: 6, satisfactionDelta: 5 } },
          blocSupportDeltas: { gremial_ambiental: 12, oficialismo: 4, oposicion_productiva: -5 }
        }
      },
      {
        id: 'opt_bono_escalonado',
        label: 'Acordar Suma Fija No Remunerativa ($120M) y Diálogo Abierto',
        summary: 'Contiene parcialmente el conflicto con bajo costo fiscal, aunque sin resolver los básicos.',
        effects: {
          treasuryDelta: -120,
          riskDelta: 0,
          unionMoodDelta: 6,
          blocSupportDeltas: { oficialismo: 3, gremial_ambiental: 2 }
        }
      },
      {
        id: 'opt_techo_salarial',
        label: 'Cerrar Paritaria por Decreto sin Aumento Adicional',
        summary: 'Cuida la tesorería inmediata pero dispara conflictividad gremial y satura derivaciones.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 9,
          unionMoodDelta: -22,
          neighborEffects: { san_nicolas: { hospitalReferralsLoadDelta: 14 } },
          blocSupportDeltas: { gremial_ambiental: -15, oposicion_productiva: 5, oficialismo: -6 }
        }
      }
    ]
  },
  {
    id: 'exp_quemas_bajante',
    triggerMonth: 8,
    category: 'Ambiental y Fluvial',
    title: 'Humo de Islas de las Lechiguanas y Reclamo de Pescadores',
    actors: 'Pescadores Artesanales · Entre Ríos · Prefectura · Defensa Civil',
    summary:
      'Las quemas en las islas entrerrianas cubren de humo la costa y la RN 9, mientras la bajante y las areneras dificultan el ingreso a la caleta del puerto.',
    options: [
      {
        id: 'opt_emergencia_caleta',
        label: 'Asistencia a Caleta Artesanal y Alerta Vial en RN 9 ($160M)',
        summary: 'Draga el acceso pesquero, coordina vigías en la autopista y protege la costa.',
        effects: {
          treasuryDelta: -160,
          riskDelta: -4,
          nodeEffects: {
            ramallo: { satisfactionDelta: 5, employmentDelta: 35 },
            el_tonelero: { satisfactionDelta: 6 }
          },
          neighborEffects: { entre_rios: { smokeRiskDelta: -18 } },
          blocSupportDeltas: { gremial_ambiental: 10, oficialismo: 4 }
        }
      },
      {
        id: 'opt_priorizar_areneras',
        label: 'Priorizar Extracción de Áridos y Despacho Portuario',
        summary: 'Recauda tasas de extracción costera pero agrava el malestar de pescadores y ambientalistas.',
        effects: {
          treasuryDelta: 150,
          riskDelta: 5,
          nodeEffects: {
            ramallo: { satisfactionDelta: -4 },
            el_tonelero: { satisfactionDelta: -7 }
          },
          blocSupportDeltas: { gremial_ambiental: -12, oposicion_productiva: 6 }
        }
      },
      {
        id: 'opt_comite_interprovincial',
        label: 'Convocar Comité Fluvial con Entre Ríos y San Pedro ($70M)',
        summary: 'Enfoque institucional moderado que comparte costos de patrullaje ribereño.',
        effects: {
          treasuryDelta: -70,
          riskDelta: -2,
          neighborEffects: {
            entre_rios: { smokeRiskDelta: -10 },
            san_pedro: { tourismSynergyDelta: 5 }
          },
          blocSupportDeltas: { vecinalismo: 4, gremial_ambiental: 4 }
        }
      }
    ]
  },
  {
    id: 'exp_arrebeef_china',
    triggerMonth: 10,
    category: 'Agroindustria y Empleo',
    title: 'Caída de Exportaciones Vacunas a China Impacta en ArreBeef',
    actors: 'Frigorífico ArreBeef · Sindicato de la Carne · Pérez Millán · La Violeta',
    summary:
      'El ajuste de precios y cupos en el mercado asiático reduce los turnos de faena en Pérez Millán y pone en riesgo cientos de empleos en la zona sur.',
    options: [
      {
        id: 'opt_fondo_reconversion',
        label: 'Exención Temporal TSIH + Impulso a Pet Food / Cuota Hilton ($190M)',
        summary: 'Sostiene los planteles en Pérez Millán y acelera diversificación de alto valor.',
        effects: {
          treasuryDelta: -190,
          riskDelta: -4,
          nodeEffects: { perez_millan: { employmentDelta: 90, satisfactionDelta: 6 } },
          blocSupportDeltas: { vecinalismo: 12, gremial_ambiental: 5 }
        }
      },
      {
        id: 'opt_mediacion_laboral',
        label: 'Mesa de Sostenimiento con Provincia y La Violeta ($80M)',
        summary: 'Activa programas de asistencia compartida manteniendo parte de la actividad.',
        effects: {
          treasuryDelta: -80,
          riskDelta: 0,
          nodeEffects: { perez_millan: { satisfactionDelta: 2 } },
          blocSupportDeltas: { vecinalismo: 5, oficialismo: 3 }
        }
      },
      {
        id: 'opt_cobro_estricto_pm',
        label: 'Mantener Cobro Tributario Estricto sin Subsidios',
        summary: 'Preserva caja municipal en el corto plazo pero golpea el empleo y el ánimo en Pérez Millán.',
        effects: {
          treasuryDelta: 60,
          riskDelta: 7,
          nodeEffects: { perez_millan: { employmentDelta: -120, satisfactionDelta: -8 } },
          blocSupportDeltas: { vecinalismo: -14, gremial_ambiental: -8 }
        }
      }
    ]
  },
  {
    id: 'exp_cout_loteo_rural_5133',
    triggerMonth: 11,
    category: 'COUT · Suelo Rural y Ord. 5133/15',
    title: 'Presión Inmobiliaria para Lotear Suelo Agrícola (Franja 300 m)',
    actors: 'Desarrolladores · Sociedad Rural · Vecinalismo · Escuelas Rurales',
    summary:
      'Un grupo inmobiliario propone fraccionar un campo productivo clasificado como Área Rural (R) entre Villa Ramallo y Paraje Zino. Los chacareros advierten que generará una nueva zona de exclusión de agroquímicos de 300 m.',
    options: [
      {
        id: 'opt_loteo_redirigir_complementaria',
        label: 'Rechazar Loteo Rural y Redirigir a Área Complementaria (C)',
        summary: 'Preserva la Zona Núcleo agrícola y encauza la expansión urbana donde ya existe infraestructura.',
        effects: {
          treasuryDelta: 0,
          riskDelta: -3,
          agentEffects: {
            productores_rurales: { moodDelta: 10, reason: 'Defensa del Área Rural Productiva en el COUT' }
          },
          blocSupportDeltas: { vecinalismo: 10, oficialismo: 3 }
        }
      },
      {
        id: 'opt_loteo_cortina_especial',
        label: 'Exigir Cortina Forestal de 100 m y Servicios al Desarrollador (-$110M)',
        summary: 'Habilita crecimiento acotado con mitigación ambiental y resguardo fitosanitario.',
        effects: {
          treasuryDelta: -110,
          riskDelta: 1,
          nodeEffects: { villa_ramallo: { satisfactionDelta: 3 } },
          blocSupportDeltas: { oposicion_productiva: 5, vecinalismo: -3 }
        }
      },
      {
        id: 'opt_loteo_habilitar_rural',
        label: 'Habilitar Loteo Disperso por Excepción (+$240M)',
        summary: 'Suma recaudación inmediata pero fragmenta la Zona Núcleo y enfrenta al agro.',
        effects: {
          treasuryDelta: 240,
          riskDelta: 9,
          agentEffects: {
            productores_rurales: { moodDelta: -13, activityDelta: -6, reason: 'Loteos en Área Rural recortan hectáreas productivas por Ord. 5133/15' }
          },
          blocSupportDeltas: { vecinalismo: -12, gremial_ambiental: -5, oposicion_productiva: 6 }
        }
      }
    ]
  },
  {
    id: 'exp_rebelion_red_vial',
    triggerMonth: 13,
    category: 'Ruralidad y Caminos',
    title: 'Asamblea de Sociedad Rural y FAA en Paraje Zino por Red Vial',
    actors: 'Sociedad Rural de Ramallo · FAA · Club Paraje Zino · Mutti · El Júpiter',
    summary:
      'Productores de los cuarteles interiores denuncian roturas tras las lluvias en caminos hacia la RP 51 y amenazan con retener la Tasa de Red Vial.',
    options: [
      {
        id: 'opt_plan_entoscado',
        label: 'Lanzar Plan de Motoniveladoras y Entoscado de Emergencia ($240M)',
        summary: 'Eleva el presupuesto vial rural, repara Mutti, Zino y El Júpiter y normaliza la cobrabilidad.',
        effects: {
          treasuryDelta: -240,
          riskDelta: -4,
          policyChanges: { ruralRoadBudget: 380, ruralRoadTaxMultiplier: 1.0 },
          nodeEffects: {
            paraje_mutti: { roadDelta: 12, satisfactionDelta: 7 },
            paraje_zino: { roadDelta: 10, satisfactionDelta: 7 },
            el_jupiter: { roadDelta: 10, satisfactionDelta: 6 }
          },
          blocSupportDeltas: { vecinalismo: 11, oposicion_productiva: 9 }
        }
      },
      {
        id: 'opt_rebaja_tasa_vial',
        label: 'Bajar Alícuota de Red Vial al 85% sin Gasto Extra',
        summary: 'Desactiva la protesta tributaria reduciendo recaudación rural futura.',
        effects: {
          treasuryDelta: 0,
          riskDelta: -1,
          policyChanges: { ruralRoadTaxMultiplier: 0.85 },
          blocSupportDeltas: { oposicion_productiva: 8, vecinalismo: 3, oficialismo: -4 }
        }
      },
      {
        id: 'opt_intimacion_fiscal',
        label: 'Intimar Pagos de Red Vial por Vía de Apremio',
        summary: 'Endurece la recaudación pero quiebra la relación con el interior rural y el Vecinalismo.',
        effects: {
          treasuryDelta: 90,
          riskDelta: 8,
          nodeEffects: {
            paraje_mutti: { satisfactionDelta: -8 },
            paraje_zino: { satisfactionDelta: -9 }
          },
          blocSupportDeltas: { vecinalismo: -12, oposicion_productiva: -10 }
        }
      }
    ]
  },
  {
    id: 'exp_tonelero_puerto',
    triggerMonth: 16,
    category: 'Patrimonio vs. Inversión',
    title: 'Inversor Portuario Solicita Loteo sobre Barrancas de El Tonelero',
    actors: 'Operadores Privados · Suprema Corte PBA · Ambientalistas · Turismo',
    summary:
      'Un consorcio ofrece una fuerte inversión inicial para instalar dársenas privadas sobre el humedal histórico de Paso El Tonelero.',
    options: [
      {
        id: 'opt_rechazar_tonelero',
        label: 'Rechazar Loteo y Redirigir Inversión hacia Ramallo / COMIRSA ($90M)',
        summary: 'Protege el sitio histórico de Mansilla y el bosque nativo evitando amparos judiciales.',
        effects: {
          treasuryDelta: -90,
          riskDelta: -5,
          policyChanges: { toneleroStatus: 'protegido' },
          nodeEffects: {
            el_tonelero: { satisfactionDelta: 7 },
            el_paraiso: { satisfactionDelta: 4 }
          },
          blocSupportDeltas: { gremial_ambiental: 14, oficialismo: 3 }
        }
      },
      {
        id: 'opt_auditoria_ambiental',
        label: 'Exigir Estudio de Impacto y Ceder Zona Periférica Fuera del Humedal',
        summary: 'Busca un punto intermedio con bajo aporte económico y mínimo impacto ambiental.',
        effects: {
          treasuryDelta: 120,
          riskDelta: 1,
          nodeEffects: { ramallo: { employmentDelta: 55 } },
          blocSupportDeltas: { oposicion_productiva: 5, gremial_ambiental: -3 }
        }
      },
      {
        id: 'opt_habilitar_desmonte',
        label: 'Aprobar Loteo Portuario Directo en El Tonelero (+$520M)',
        summary: 'Inyección rápida en tesorería, pero dispara amparos judiciales y alto riesgo de Intervención.',
        effects: {
          treasuryDelta: 520,
          riskDelta: 16,
          policyChanges: { toneleroStatus: 'loteo_portuario_forzado' },
          nodeEffects: { el_tonelero: { satisfactionDelta: -15 } },
          blocSupportDeltas: { gremial_ambiental: -18, oposicion_productiva: 7 }
        }
      }
    ]
  },
  {
    id: 'exp_commuters_sannicolas',
    triggerMonth: 19,
    category: 'Relación Interdistrital',
    title: 'Convenio Integral con San Nicolás por Puente, UTN y Derivaciones',
    actors: 'Municipalidad de San Nicolás · UTN Reg. SN · Hospital San Felipe · COMIRSA',
    summary:
      'San Nicolás propone actualizar el convenio de cogestión de COMIRSA, becas tecnológicas en la UTN y compensación por el tráfico diario en el puente del Arroyo Ramallo.',
    options: [
      {
        id: 'opt_alianza_estrategica',
        label: 'Firmar Convenio UTN + COMIRSA + Acceso Sánchez ($170M)',
        summary: 'Potencia el talento técnico para Polo IT y mejora el vínculo con San Nicolás.',
        effects: {
          treasuryDelta: -170,
          riskDelta: -4,
          nodeEffects: { villa_gral_savio: { employmentDelta: 110, roadDelta: 8, satisfactionDelta: 5 } },
          neighborEffects: { san_nicolas: { comirsaCooperationDelta: 8, utnTalentSupplyDelta: 10 } },
          blocSupportDeltas: { oficialismo: 6, oposicion_productiva: 7 }
        }
      },
      {
        id: 'opt_peaje_puente',
        label: 'Imponer Tasa Extra al Tránsito Pesado en Acceso Sánchez',
        summary: 'Aumenta ingresos viales pero genera fricción logística con transportistas y San Nicolás.',
        effects: {
          treasuryDelta: 130,
          riskDelta: 3,
          policyChanges: { truckDimensionTaxMultiplier: 1.25 },
          neighborEffects: { san_nicolas: { comirsaCooperationDelta: -8 } },
          blocSupportDeltas: { oposicion_productiva: -7, oficialismo: 3 }
        }
      },
      {
        id: 'opt_prorroga_simple',
        label: 'Prorrogar Convenio Actual sin Nuevas Partidas',
        summary: 'Mantiene el statu quo sin comprometer caja ni sumar mejoras.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 0,
          blocSupportDeltas: { oficialismo: 2 }
        }
      }
    ]
  },
  {
    id: 'exp_cosecha_playa',
    triggerMonth: 22,
    category: 'Logística y Puertos',
    title: 'Colapso de Camiones Cerealeros en RP 51 y Acceso a Puerto Bunge',
    actors: 'Bunge Argentina · ACA / AFA · Centros de Transportistas · Vecinos de Ramallo',
    summary:
      'Más de 16.000 camiones mensuales desde Arrecifes, Pergamino y la RP 51 saturan las banquinas y el acceso urbano hacia las terminales portuarias.',
    options: [
      {
        id: 'opt_turnos_digitales',
        label: 'Ordenar Turnos Digitales (Slot-Booking) + Playas Auxiliares ($210M)',
        summary: 'Descongestiona Villa Ramallo y Ramallo Pueblo y optimiza el flujo de granos.',
        effects: {
          treasuryDelta: -210,
          riskDelta: -5,
          nodeEffects: {
            ramallo: { roadDelta: 10, satisfactionDelta: 6 },
            villa_ramallo: { roadDelta: 10, satisfactionDelta: 6 }
          },
          blocSupportDeltas: { oposicion_productiva: 8, vecinalismo: 6, oficialismo: 5 }
        }
      },
      {
        id: 'opt_tasa_congestion',
        label: 'Aplicar Multas y Tasa de Estadia en Banquinas (+$180M)',
        summary: 'Recauda sobre el transporte pesado pero genera bloqueos parciales de transportistas.',
        effects: {
          treasuryDelta: 180,
          riskDelta: 4,
          policyChanges: { truckDimensionTaxMultiplier: 1.3 },
          nodeEffects: { villa_ramallo: { satisfactionDelta: -4 } },
          blocSupportDeltas: { oposicion_productiva: -6, gremial_ambiental: 3 }
        }
      },
      {
        id: 'opt_desvio_provisorio',
        label: 'Habilitar Desvíos Rurales por El Júpiter y El Paraíso ($60M)',
        summary: 'Saca los camiones de la planta urbana a costa de mayor desgaste en caminos vecinales.',
        effects: {
          treasuryDelta: -60,
          riskDelta: 1,
          nodeEffects: {
            ramallo: { satisfactionDelta: 4 },
            el_jupiter: { roadDelta: -7, satisfactionDelta: -4 }
          },
          blocSupportDeltas: { vecinalismo: -5, oficialismo: 3 }
        }
      }
    ]
  }
];


// --- src/data/climateData.js ---
// Datos del ciclo macroclimático (El Niño / Neutro / La Niña), afectaciones naturales, agentes sociales/económicos y objetivos de mandato

function createSeededRng(seed = 202604) {
  let a = Number(seed) >>> 0;
  if (a === 0) a = 202604;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLIMATE_PHASES = {
  el_nino: {
    id: 'el_nino',
    name: 'El Niño (Húmedo)',
    shortName: 'El Niño',
    icon: '🌧️',
    color: '#38bdf8',
    riverOffset: 0.78,
    rainBias: 0.65,
    smokeBias: 0.15,
    summary: 'Precipitaciones sobre lo normal en la Zona Núcleo y crecidas recurrentes del Río Paraná.'
  },
  neutro: {
    id: 'neutro',
    name: 'Fase Neutra',
    shortName: 'Neutro',
    icon: '⛅',
    color: '#94a3b8',
    riverOffset: 0.0,
    rainBias: 0.35,
    smokeBias: 0.3,
    summary: 'Régimen hídrico y térmico cercano al promedio histórico en Ramallo y la Hidrovía.'
  },
  la_nina: {
    id: 'la_nina',
    name: 'La Niña (Seco)',
    shortName: 'La Niña',
    icon: '🌵',
    color: '#f59e0b',
    riverOffset: -1.05,
    rainBias: 0.15,
    smokeBias: 0.75,
    summary: 'Déficit de lluvias, bajante pronunciada del Paraná y mayor riesgo de incendios en las islas.'
  }
};

function getRiverAlertLevel(meters) {
  if (meters >= 4.0) {
    return { id: 'evacuacion', label: 'Evacuación', color: '#ef4444', severity: 3 };
  }
  if (meters >= 3.5) {
    return { id: 'alerta', label: 'Alerta', color: '#f97316', severity: 2 };
  }
  if (meters < 1.8) {
    return { id: 'bajante', label: 'Bajante', color: '#f59e0b', severity: 1 };
  }
  return { id: 'normal', label: 'Normal', color: '#38bdf8', severity: 0 };
}

const NATURAL_HAZARDS = [
  {
    id: 'lluvias_optimas',
    name: 'Lluvias Oportunas en Zona Núcleo',
    shortBadge: 'Rinde Récord',
    icon: '🌾',
    kind: 'positive',
    phases: ['el_nino', 'neutro'],
    weight: 28,
    durationMonths: 2,
    weatherId: 'cosecha_optima',
    riverDelta: 0.18,
    harvestFactor: 1.18,
    commercialFactor: 1.06,
    portFactor: 1.09,
    ruralRoadDelta: 0,
    evacuateCattlePct: 0,
    beachDamage: 0,
    smokeDelta: -8,
    affectedNodes: ['paraje_zino', 'perez_millan', 'ramallo'],
    mitigatingWorks: [],
    dossierId: null,
    agentEffects: {
      productores_rurales: { moodDelta: 12, activityDelta: 10, reason: 'Lluvias oportunas dispararon rindes récord de soja y maíz' },
      ganaderos_arrebeef: { moodDelta: 5, activityDelta: 6, reason: 'Buena oferta de pasturas y grano forrajero' },
      turismo_comercio: { moodDelta: 4, activityDelta: 5, reason: 'Mayor consumo comercial tras ingreso de cosecha' }
    },
    description:
      'Precipitaciones bien distribuidas potencian la cosecha gruesa en Paraje Zino, Mutti y Pérez Millán, impulsando los embarques en Puerto Bunge y la actividad comercial.'
  },
  {
    id: 'anegamiento_rural',
    name: 'Exceso Hídrico y Anegamiento de Caminos Rurales',
    shortBadge: 'Anegamiento',
    icon: '🚜',
    kind: 'danger',
    phases: ['el_nino'],
    weight: 24,
    durationMonths: 2,
    weatherId: 'lluvia_sudestada',
    riverDelta: 0.35,
    harvestFactor: 0.84,
    commercialFactor: 0.94,
    portFactor: 0.92,
    ruralRoadDelta: -10,
    evacuateCattlePct: 0,
    beachDamage: 0,
    smokeDelta: -10,
    affectedNodes: ['paraje_mutti', 'paraje_zino', 'el_jupiter', 'las_bahamas'],
    mitigatingWorks: ['work_entoscado_mutti', 'work_acceso_el_jupiter', 'ord_consorcio_vial', 'ord_plan_hidrico_nino'],
    dossierId: 'exp_emergencia_anegamiento',
    agentEffects: {
      productores_rurales: { moodDelta: -14, activityDelta: -12, reason: 'Lotes anegados y caminos de tierra intransitables en los cuarteles' },
      ganaderos_arrebeef: { moodDelta: -5, activityDelta: -4, reason: 'Demoras de camiones jaula hacia Pérez Millán por barro' }
    },
    description:
      'Lluvias acumuladas de El Niño saturan las napas y anegan los caminos de tierra en Mutti, Zino, El Júpiter y Las Bahamas, frenando la salida de cereal.'
  },
  {
    id: 'crecida_parana_alerta',
    name: 'Crecida del Paraná — Nivel de Alerta (3,8 m)',
    shortBadge: 'Paraná Alerta',
    icon: '🌊',
    kind: 'warning',
    phases: ['el_nino'],
    weight: 22,
    durationMonths: 2,
    weatherId: 'crecida_parana',
    riverDelta: 0.85,
    targetMinRiver: 3.78,
    harvestFactor: 0.96,
    commercialFactor: 0.86,
    portFactor: 0.96,
    ruralRoadDelta: -3,
    evacuateCattlePct: 0.25,
    beachDamage: 1,
    smokeDelta: -12,
    affectedNodes: ['entre_rios', 'ramallo', 'el_tonelero'],
    mitigatingWorks: ['work_defensa_costanera_ramallo', 'work_corrales_emergencia_ganado', 'ord_plan_hidrico_nino'],
    dossierId: null,
    agentEffects: {
      ganaderos_arrebeef: { moodDelta: -10, activityDelta: -6, reason: 'Inicio de traslado preventivo de ganado desde Islas de las Lechiguanas' },
      turismo_comercio: { moodDelta: -12, activityDelta: -10, reason: 'Agua alta cubre sectores de playa y reduce el turismo ribereño' },
      pescadores_ambiental: { moodDelta: -4, activityDelta: -4, reason: 'Correntada fuerte en la caleta artesanal de Ramallo' }
    },
    description:
      'El repunte del Paraná alcanza el nivel de Alerta: obliga a iniciar el cruce de hacienda desde las Islas de las Lechiguanas a campos en tierra firme y recorta las playas de Ramallo.'
  },
  {
    id: 'crecida_parana_evacuacion',
    name: 'Crecida Extraordinaria del Paraná — Evacuación (>4,2 m)',
    shortBadge: 'Evacuación Río',
    icon: '🚨',
    kind: 'danger',
    phases: ['el_nino'],
    weight: 20,
    durationMonths: 2,
    weatherId: 'crecida_parana',
    riverDelta: 1.35,
    targetMinRiver: 4.28,
    harvestFactor: 0.92,
    commercialFactor: 0.74,
    portFactor: 0.9,
    ruralRoadDelta: -5,
    evacuateCattlePct: 0.55,
    beachDamage: 2,
    smokeDelta: -15,
    affectedNodes: ['entre_rios', 'ramallo', 'perez_millan', 'el_tonelero'],
    mitigatingWorks: ['work_defensa_costanera_ramallo', 'work_corrales_emergencia_ganado', 'ord_plan_hidrico_nino'],
    dossierId: 'exp_emergencia_crecida_evacuacion',
    agentEffects: {
      ganaderos_arrebeef: { moodDelta: -18, activityDelta: -12, reason: 'Evacuación urgente de miles de vacas isleñas hacia campos continentales y faena forzada en ArreBeef' },
      turismo_comercio: { moodDelta: -20, activityDelta: -18, reason: 'Playas y costanera de Ramallo tapadas por el río: caída abrupta de hotelería y gastronomía' },
      pescadores_ambiental: { moodDelta: -8, activityDelta: -8, reason: 'Inundación total de humedales insulares y clausura preventiva de caleta' },
      productores_rurales: { moodDelta: -6, activityDelta: -4, reason: 'Sobrecarga de hacienda evacuada sobre pasturas y caminos rurales de Ramallo' }
    },
    description:
      'El Paraná supera los 4 metros (Evacuación): inunda las Islas de las Lechiguanas forzando la evacuación de hacienda hacia campos de Ramallo y anega las playas turísticas de la costa.'
  },
  {
    id: 'sudestada_arroyos',
    name: 'Sudestada y Desborde de Arroyos Ramallo / Las Hermanas',
    shortBadge: 'Arroyos Altos',
    icon: '⛈️',
    kind: 'warning',
    phases: ['el_nino', 'neutro'],
    weight: 16,
    durationMonths: 1,
    weatherId: 'lluvia_sudestada',
    riverDelta: 0.48,
    harvestFactor: 0.95,
    commercialFactor: 0.92,
    portFactor: 0.93,
    ruralRoadDelta: -6,
    evacuateCattlePct: 0,
    beachDamage: 1,
    smokeDelta: -8,
    affectedNodes: ['el_jupiter', 'villa_gral_savio', 'ramallo'],
    mitigatingWorks: ['work_acceso_el_jupiter', 'work_acceso_sanchez', 'work_defensa_costanera_ramallo'],
    dossierId: null,
    agentEffects: {
      industria_gremios: { moodDelta: -8, activityDelta: -6, reason: 'Congestión y retrasos en el puente del Arroyo Ramallo para los operarios hacia Ternium' },
      productores_rurales: { moodDelta: -6, activityDelta: -5, reason: 'Cortes temporales en caminos rurales del Cuartel X (El Júpiter)' },
      turismo_comercio: { moodDelta: -6, activityDelta: -6, reason: 'Marejada del sudeste afectó la ribera durante el fin de semana' }
    },
    description:
      'Vientos del sudeste repuntan la desembocadura y desbordan los arroyos Ramallo y Las Hermanas, complicando pasos rurales hacia El Júpiter y el acceso a Sánchez.'
  },
  {
    id: 'granizo_tormenta',
    name: 'Tormenta Severa con Granizo en Zona Núcleo',
    shortBadge: 'Granizo',
    icon: '🌨️',
    kind: 'danger',
    phases: ['el_nino', 'neutro', 'la_nina'],
    weight: 14,
    durationMonths: 1,
    weatherId: 'granizo_tormenta',
    riverDelta: 0.15,
    harvestFactor: 0.86,
    commercialFactor: 0.93,
    portFactor: 0.94,
    ruralRoadDelta: -4,
    evacuateCattlePct: 0,
    beachDamage: 0,
    smokeDelta: -5,
    affectedNodes: ['paraje_zino', 'el_paraiso', 'villa_ramallo'],
    mitigatingWorks: ['ord_plan_hidrico_nino'],
    dossierId: 'exp_emergencia_granizo',
    agentEffects: {
      productores_rurales: { moodDelta: -13, activityDelta: -12, reason: 'Daños puntuales por granizo sobre lotes agrícolas en El Paraíso y Zino' },
      turismo_comercio: { moodDelta: -6, activityDelta: -5, reason: 'Daños menores en galpones, redes de COOSPRAL y comercios urbanos' }
    },
    description:
      'Celdas convectivas severas descargan piedra y ráfagas sobre el corredor de El Paraíso, Paraje Zino y Villa Ramallo, dañando cultivos y tendidos.'
  },
  {
    id: 'sequia_bajante',
    name: 'Déficit Hídrico y Bajante Severa del Paraná',
    shortBadge: 'Sequía / Bajante',
    icon: '🏜️',
    kind: 'danger',
    phases: ['la_nina'],
    weight: 32,
    durationMonths: 2,
    weatherId: 'bajante_parana',
    riverDelta: -0.95,
    targetMaxRiver: 1.5,
    harvestFactor: 0.78,
    commercialFactor: 0.94,
    portFactor: 0.84,
    ruralRoadDelta: 2,
    evacuateCattlePct: 0,
    beachDamage: 0,
    smokeDelta: 28,
    affectedNodes: ['paraje_mutti', 'paraje_zino', 'hidrovia_mundo', 'ramallo'],
    mitigatingWorks: ['work_caleta_costanera', 'ord_plan_hidrico_nino'],
    dossierId: 'exp_emergencia_sequia',
    agentEffects: {
      productores_rurales: { moodDelta: -16, activityDelta: -15, reason: 'La Niña recorta rindes agrícolas en el partido y merma la cobranza rural' },
      pescadores_ambiental: { moodDelta: -10, activityDelta: -12, reason: 'Bancos de arena bloquean la caleta artesanal de Ramallo' },
      ganaderos_arrebeef: { moodDelta: -6, activityDelta: -5, reason: 'Menor disponibilidad de pasturas naturales en secano' }
    },
    description:
      'La fase La Niña combina déficit pluvial en el campo con bajante crítica en el km 325 de la Hidrovía, reduciendo el calado de los buques y los rindes.'
  },
  {
    id: 'humo_quemas_islas',
    name: 'Quemas en las Islas de las Lechiguanas y Nube de Humo',
    shortBadge: 'Humo Islas',
    icon: '🌫️',
    kind: 'warning',
    phases: ['la_nina', 'neutro'],
    weight: 26,
    durationMonths: 2,
    weatherId: 'humo_islas',
    riverDelta: -0.35,
    harvestFactor: 0.97,
    commercialFactor: 0.9,
    portFactor: 0.95,
    ruralRoadDelta: 0,
    evacuateCattlePct: 0,
    beachDamage: 0,
    smokeDelta: 52,
    affectedNodes: ['entre_rios', 'el_tonelero', 'ramallo'],
    mitigatingWorks: ['work_parque_historico_tonelero', 'ord_reserva_tonelero'],
    dossierId: null,
    agentEffects: {
      pescadores_ambiental: { moodDelta: -15, activityDelta: -10, reason: 'Quemas de pastizales frente a Ramallo y pérdida de apicultura insular' },
      turismo_comercio: { moodDelta: -10, activityDelta: -8, reason: 'Aire irrespirable y baja visibilidad en la RN 9 desalientan escapadas' },
      ganaderos_arrebeef: { moodDelta: -5, activityDelta: -4, reason: 'Fuego sobre sectores de pastoreo en las islas entrerrianas' }
    },
    description:
      'Incendios en los pajonales de Entre Ríos cubren de humo el casco urbano de Ramallo, Paso El Tonelero y la Autopista RN 9.'
  }
];

const SOCIAL_AGENTS_INITIAL = [
  {
    id: 'productores_rurales',
    name: 'Productores Rurales / FAA / Sociedad Rural',
    icon: '🌾',
    sector: 'Agro y Cuarteles Rurales (Zino, Mutti, El Júpiter, Las Bahamas)',
    mood: 74,
    activity: 76,
    linkedBlocId: 'vecinalismo',
    linkedNodes: ['paraje_zino', 'paraje_mutti', 'el_jupiter', 'las_bahamas'],
    lastReason: 'Inicio de campaña bajo fase El Niño con buenos perfiles de humedad.'
  },
  {
    id: 'ganaderos_arrebeef',
    name: 'Ganaderos Isleños y Frigorífico ArreBeef',
    icon: '🐄',
    sector: 'Islas de las Lechiguanas ↔ Campos de Ramallo y Pérez Millán',
    mood: 72,
    activity: 75,
    linkedBlocId: 'vecinalismo',
    linkedNodes: ['entre_rios', 'perez_millan'],
    lastReason: '18.500 cabezas pastando en las islas entrerrianas en equilibrio normal.'
  },
  {
    id: 'turismo_comercio',
    name: 'Turismo Costero, Playas y Comercio (SIATSEH)',
    icon: '🏖️',
    sector: 'Costanera de Ramallo, El Paraíso y Centros Comerciales',
    mood: 75,
    activity: 76,
    linkedBlocId: 'oposicion_productiva',
    linkedNodes: ['ramallo', 'villa_ramallo', 'el_paraiso'],
    lastReason: 'Temporada ribereña y comercial operando con playas habilitadas.'
  },
  {
    id: 'pescadores_ambiental',
    name: 'Pescadores Artesanales y Red Ambiental',
    icon: '🐟',
    sector: 'Caleta de Ramallo, Humedal El Tonelero y Delta',
    mood: 72,
    activity: 72,
    linkedBlocId: 'gremial_ambiental',
    linkedNodes: ['ramallo', 'el_tonelero', 'entre_rios'],
    lastReason: 'Caleta operativa y humedal protegido en El Tonelero.'
  },
  {
    id: 'industria_gremios',
    name: 'Industria Pesada, Puertos y Gremios',
    icon: '🏭',
    sector: 'Ternium, COMIRSA, Bunge, Fiplasto y STMR / UOM',
    mood: 74,
    activity: 78,
    linkedBlocId: 'oficialismo',
    linkedNodes: ['villa_gral_savio', 'ramallo'],
    lastReason: 'Planta Gral. Savio y complejos portuarios en régimen estable.'
  }
];

const MANDATE_OBJECTIVES = [
  {
    id: 'obj_estabilidad_fiscal',
    title: 'Caja Sana y Cuentas Aprobadas',
    description: 'Alcanzá al menos 6 meses de gestión con deuda flotante en $0M, riesgo de intervención <= 20% y equilibrio fiscal mensual positivo.',
    rewardText: '+$250 M en Tesorería · +6% apoyo Oficialismo',
    rewardTreasury: 250,
    rewardRiskDelta: -4,
    rewardBlocDeltas: { oficialismo: 6 }
  },
  {
    id: 'obj_resiliencia_climatica',
    title: 'Escudo Ante El Niño y Crecidas',
    description: 'Inaugurá Defensas Costeras en Ramallo y Corrales de Emergencia en Pérez Millán (o sancioná el Plan Hídrico en el HCD).',
    rewardText: '+$220 M · -6% Riesgo · +8% apoyo Vecinalismo',
    rewardTreasury: 220,
    rewardRiskDelta: -6,
    rewardBlocDeltas: { vecinalismo: 8, gremial_ambiental: 5 }
  },
  {
    id: 'obj_polo_sinergias',
    title: 'Reconversión Productiva y Polo IT',
    description: 'Activá al menos 3 Sinergias Industriales/IT en el partido para diversificar los ingresos más allá de Ternium.',
    rewardText: '+$300 M · +8% apoyo Oposición Productiva',
    rewardTreasury: 300,
    rewardRiskDelta: -4,
    rewardBlocDeltas: { oposicion_productiva: 8, oficialismo: 4 }
  },
  {
    id: 'obj_equilibrio_territorial',
    title: 'Integración de Parajes y 5 Localidades',
    description: 'Mantené la satisfacción vecinal promedio >= 78% y la red vial rural >= 75% tras completar al menos 2 obras locales.',
    rewardText: '+$200 M · +6% en todos los bloques del HCD',
    rewardTreasury: 200,
    rewardRiskDelta: -5,
    rewardBlocDeltas: { oficialismo: 6, vecinalismo: 6, oposicion_productiva: 6, gremial_ambiental: 6 }
  }
];


// --- src/core/simulation.js ---






const WEATHER_STATES = {
  soleado: {
    id: 'soleado',
    name: 'Despejado',
    icon: '☀️',
    roadPenalty: 0,
    portFactor: 1.0,
    commercialFactor: 1.0,
    satisfactionDelta: 0
  },
  cosecha_optima: {
    id: 'cosecha_optima',
    name: 'Cosecha Óptima',
    icon: '🌾',
    roadPenalty: 0,
    portFactor: 1.08,
    commercialFactor: 1.06,
    satisfactionDelta: 1
  },
  lluvia_sudestada: {
    id: 'lluvia_sudestada',
    name: 'Lluvia / Sudestada',
    icon: '🌧️',
    roadPenalty: -4,
    portFactor: 0.96,
    commercialFactor: 0.97,
    satisfactionDelta: -1
  },
  crecida_parana: {
    id: 'crecida_parana',
    name: 'Crecida del Paraná',
    icon: '🌊',
    roadPenalty: -5,
    portFactor: 0.92,
    commercialFactor: 0.84,
    satisfactionDelta: -2
  },
  granizo_tormenta: {
    id: 'granizo_tormenta',
    name: 'Tormenta y Granizo',
    icon: '⛈️',
    roadPenalty: -5,
    portFactor: 0.94,
    commercialFactor: 0.92,
    satisfactionDelta: -2
  },
  bajante_parana: {
    id: 'bajante_parana',
    name: 'Bajante del Paraná',
    icon: '⚠️',
    roadPenalty: 0,
    portFactor: 0.88,
    commercialFactor: 0.98,
    satisfactionDelta: -1
  },
  humo_islas: {
    id: 'humo_islas',
    name: 'Humo de Islas (Entre Ríos)',
    icon: '🌫️',
    roadPenalty: 0,
    portFactor: 0.95,
    commercialFactor: 0.94,
    satisfactionDelta: -3
  }
};

class RamalloSimulation {
  constructor(options = {}) {
    this.reset(options);
  }

  reset(options = {}) {
    this.seed = options.seed !== undefined ? Number(options.seed) : 202604;
    this.rng = createSeededRng(this.seed);
    this.month = 1;
    this.year = 2026;
    this.isIntervened = false;
    this.interventionReason = null;
    this.interventionReport = null;

    // Tesorería y riesgo de intervención (en Millones de Pesos $M)
    this.treasury = 2450; // Reserva inicial en caja ($2.450M)
    this.floatingDebt = 0; // Deuda flotante con proveedores
    this.interventionRisk = 14; // 0 a 100% (100% = Intervención Provincial/HCD)
    this.consecutiveDeficitMonths = 0;

    // Clonar datos de mapa y nodos
    this.grid = buildInitialGrid();
    this.localities = structuredClone(LOCALITIES);
    this.parajes = structuredClone(PARAJES);
    this.neighbors = structuredClone(NEIGHBORS);
    this.anchorCompanies = structuredClone(ANCHOR_COMPANIES);
    this.synergyProjects = structuredClone(SYNERGY_PROJECTS).map((proj) => ({
      ...proj,
      active: false,
      unlockedMonth: null
    }));

    // Dotación de personal municipal (según Presupuesto 2026 de Ramallo)
    this.staff = {
      adminCentral: 442,
      hospitalGomendio: 390,
      concejoDeliberante: 30,
      temporarios: 78,
      salarioPromedioMensualM: 2.85, // Costo salarial + cargas + guardias médicas por cargo en $M/mes
      unionMood: 74, // Humor de STMR, ATE, SOEM y CICOP (0-100)
      strikeActive: false
    };

    // Políticas fiscales e impositivas del Ejecutivo Municipal
    this.policies = {
      // 'acuerdo' ($725M/mes fijo indexado con Ternium), 'promocion' (-15% tasa, incentiva sinergias), 'presion_fiscal' (+45% tasa, riesgo de cautelar judicial)
      industrialTaxRegime: 'acuerdo',
      terniumLawsuitActive: false, // Si Ternium presenta medida cautelar en la Justicia Federal
      commercialTaxMultiplier: 1.0, // 0.8 a 1.3 (SIATSEH)
      tsuMultiplier: 1.0, // 0.8 a 1.3 (Tasa Servicios Urbanos Vecinos)
      ruralRoadTaxMultiplier: 1.0, // 0.8 a 1.3 (Tasa Red Vial Campo)
      truckDimensionTaxMultiplier: 1.0, // 0.7 a 1.4 (Tasa Pesos y Dimensiones a camiones)
      urbanMaintenanceBudget: 490, // $M/mes para barrido, luminarias COOSPRAL, Línea 500
      ruralRoadBudget: 320, // $M/mes para motoniveladoras y entoscado en cuarteles
      hospitalSuppliesBudget: 360, // $M/mes en insumos del Hospital Gomendio (además de sueldos)
      toneleroStatus: 'protegido' // 'protegido' | 'reserva_activa' | 'loteo_portuario_forzado'
    };

    this.completedWorks = new Set();
    this.playerStructures = [];
    this.nextStructureId = 1;
    this.monthsElapsed = 1;
    this.cout = {
      ordinanceYear: 2024,
      phytosanitaryBufferActive: false,
      rezoningsApproved: 0,
      rezoningsRejected: 0,
      rezoningHistory: []
    };
    this.council = {
      totalSeats: 16,
      majorityNeeded: 9,
      blocs: structuredClone(HCD_INITIAL_BLOCS),
      passedOrdinances: [],
      lastElectionMonth: 1,
      nextElectionMonthsLeft: 23,
      lastAuditPassed: true
    };
    this.activeDossier = null;
    this.resolvedDossiers = [];
    this.triggeredDossierIds = new Set();
    this.emergencyDossierCooldowns = {};
    this._pendingEmergencyDossierId = null;
    this.lastCouncilVote = null;

    // Sistema Macroclimático (arranca en fase El Niño con ciclos plurianuales y pronóstico)
    this.climate = {
      phaseId: 'el_nino',
      phaseMonthsElapsed: 0,
      phaseDuration: 12 + Math.floor(this.rng() * 7),
      nextPhaseId: this.rng() < 0.72 ? 'neutro' : 'la_nina',
      forecastNote: 'El Niño activo: probabilidad de lluvias sobre lo normal y repunte del Paraná en los próximos meses.',
      activeHazard: null,
      monthsSinceLastHazard: 1,
      hazardCooldowns: {},
      harvestFactor: 1.0,
      beachTourismFactor: 1.0,
      evacuatedCattleHeads: 0,
      riverAlert: getRiverAlertLevel(3.25)
    };
    this.agents = structuredClone(SOCIAL_AGENTS_INITIAL);
    this.objectives = MANDATE_OBJECTIVES.map((o) => ({
      ...o,
      completed: false,
      completedPeriod: null
    }));
    this.healthyFiscalMonthsStreak = 0;

    this.weather = { ...WEATHER_STATES.soleado, season: this.getSeason(this.month) };
    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.history = [
      {
        month: this.month,
        year: this.year,
        treasury: this.treasury,
        floatingDebt: this.floatingDebt,
        monthlyBalance: this.lastBudgetBreakdown.monthlyBalance,
        revenue: this.lastBudgetBreakdown.revenues.total,
        expenses: this.lastBudgetBreakdown.expenses.total,
        satisfaction: this.averageSatisfaction,
        interventionRisk: this.interventionRisk,
        weatherId: this.weather.id,
        riverLevel: this.neighbors.find((n) => n.id === 'entre_rios')?.metrics.riverLevelMeters || 3.1
      }
    ];
    this.eventLog = [
      {
        month: 1,
        year: 2026,
        type: 'info',
        title: 'Inicio de Gestión 2026 · Escenario El Niño Activo',
        text: 'El HCD convalidó el acuerdo con Ternium ($725M/mes) y el Presupuesto 2026. El ciclo El Niño trae lluvias abundantes y riesgo de crecida del Paraná sobre islas y playas.'
      }
    ];
  }

  get totalStaffCount() {
    return (
      this.staff.adminCentral +
      this.staff.hospitalGomendio +
      this.staff.concejoDeliberante +
      this.staff.temporarios
    );
  }

  get totalPopulation() {
    const locPop = this.localities.reduce((acc, l) => acc + l.population, 0);
    const parPop = this.parajes.reduce((acc, p) => acc + p.population, 0);
    return locPop + parPop;
  }

  get totalEmployment() {
    const locEmp = this.localities.reduce((acc, l) => acc + l.employment, 0);
    const parEmp = this.parajes.reduce((acc, p) => acc + p.employment, 0);
    return locEmp + parEmp;
  }

  get staffPerThousandInhabitants() {
    return Number(((this.totalStaffCount / this.totalPopulation) * 1000).toFixed(2));
  }

  get averageSatisfaction() {
    const totalPop = this.totalPopulation;
    let weighted = 0;
    for (const l of this.localities) weighted += l.satisfaction * l.population;
    for (const p of this.parajes) weighted += p.satisfaction * p.population;
    return Math.round(weighted / totalPop);
  }

  get averageRuralRoadCondition() {
    const sum = this.parajes.reduce((acc, p) => acc + p.roadCondition, 0);
    return Math.round(sum / this.parajes.length);
  }

  get activeCoutExceptions() {
    const structExceptions = this.playerStructures.filter((s) => s.coutViolation);
    const synExceptions = this.synergyProjects.filter((s) => s.active && s.coutViolation);
    return [...structExceptions, ...synExceptions];
  }

  get activeCoutExceptionsCount() {
    return this.activeCoutExceptions.length;
  }

  getNodeById(id) {
    return (
      this.localities.find((l) => l.id === id) ||
      this.parajes.find((p) => p.id === id) ||
      this.neighbors.find((n) => n.id === id) ||
      null
    );
  }

  calculateMonthlyBudget() {
    // 1. INGRESOS MENSUALES ($M)
    // A. Tasa Seguridad e Higiene (TSIH) - Grandes Contribuyentes
    let terniumRevenue = 725;
    let otherBigIndustryRevenue = 595; // Bunge ($210M) + ArreBeef ($155M) + Fiplasto ($85M) + COMIRSA/ACA ($145M)

    // Ajuste por mercado internacional (Hidrovía / Mundo), clima y humor de productores/ganaderos
    const worldNode = this.neighbors.find((n) => n.id === 'hidrovia_mundo');
    const beefFactor = worldNode.metrics.beefExportIndex / 100;
    const soyFactor = worldNode.metrics.soyPriceUSD / 410;
    const harvestFactor = this.climate ? this.climate.harvestFactor : 1.0;

    const ruralAgent = this.agents ? this.agents.find((a) => a.id === 'productores_rurales') : null;
    const cattleAgent = this.agents ? this.agents.find((a) => a.id === 'ganaderos_arrebeef') : null;
    const tourismAgent = this.agents ? this.agents.find((a) => a.id === 'turismo_comercio') : null;

    const ruralActivityFactor = ruralAgent ? 0.85 + (ruralAgent.activity / 100) * 0.2 : 1.0;
    const cattleActivityFactor = cattleAgent ? 0.82 + (cattleAgent.activity / 100) * 0.24 : 1.0;
    const tourismActivityFactor = tourismAgent ? 0.82 + (tourismAgent.activity / 100) * 0.24 : 1.0;

    // Penalidad adicional a ArreBeef si hay mucha hacienda evacuada de islas sin corrales de contingencia
    const evacuatedHeads = this.climate ? this.climate.evacuatedCattleHeads : 0;
    const hasCorrales = this.completedWorks.has('work_corrales_emergencia_ganado');
    const cattleOverflowFactor =
      evacuatedHeads > 4500 && !hasCorrales ? 0.91 : evacuatedHeads > 4500 ? 0.97 : 1.0;

    otherBigIndustryRevenue = Math.round(
      210 * soyFactor * harvestFactor * ruralActivityFactor +
        155 * beefFactor * cattleActivityFactor * cattleOverflowFactor +
        85 +
        145
    );

    if (this.policies.industrialTaxRegime === 'promocion') {
      terniumRevenue = Math.round(terniumRevenue * 0.88);
      otherBigIndustryRevenue = Math.round(otherBigIndustryRevenue * 0.85);
    } else if (this.policies.industrialTaxRegime === 'presion_fiscal') {
      if (this.policies.terniumLawsuitActive) {
        // Cautelar federal activa: Ternium deposita solo una parte en cuenta judicial
        terniumRevenue = 260;
        otherBigIndustryRevenue = Math.round(otherBigIndustryRevenue * 0.78);
      } else {
        terniumRevenue = Math.round(terniumRevenue * 1.42);
        otherBigIndustryRevenue = Math.round(otherBigIndustryRevenue * 1.28);
      }
    }

    // Ingresos y mantenimiento de construcciones directas del jugador en la grilla
    const escoriaSynergy = this.synergyProjects.find(
      (s) => s.id === 'syn_escoria_premoldeados' && s.active
    );
    let playerIndRev = 0;
    let playerComRev = 0;
    let playerTsuRev = 0;
    let playerRuralRev = 0;
    let playerTruckRev = 0;
    let playerWorksMaint = 0;

    for (const st of this.playerStructures) {
      if (st.revenueType === 'industrial') {
        playerIndRev += st.monthlyRevenue;
      } else if (st.revenueType === 'comercial') {
        playerComRev += st.monthlyRevenue;
      } else if (st.revenueType === 'tsu') {
        playerTsuRev += st.monthlyRevenue;
      } else if (st.revenueType === 'rural') {
        playerRuralRev += st.monthlyRevenue;
      } else if (st.revenueType === 'portuario') {
        const half = Math.round(st.monthlyRevenue * 0.5);
        playerIndRev += half;
        playerTruckRev += st.monthlyRevenue - half;
      }
      if (st.toolId === 'infra_camino_escoria' && escoriaSynergy) {
        playerWorksMaint += st.monthlyMaintenance * 0.75;
      } else {
        playerWorksMaint += st.monthlyMaintenance;
      }
    }

    // Bonus TSIH por proyectos de Sinergia activos y obras en COMIRSA
    const synergyTSIHBonus = this.synergyProjects
      .filter((s) => s.active)
      .reduce((acc, s) => acc + s.monthlyTSIHBonus, 0);

    const workIndustrialBonus = this.completedWorks.has('work_subestacion_comirsa') ? 90 : 0;

    const totalIndustrialTSIH =
      terniumRevenue +
      otherBigIndustryRevenue +
      synergyTSIHBonus +
      workIndustrialBonus +
      playerIndRev;

    // B. TSIH Comercial y PyMEs (SIATSEH - Villa Ramallo y Ramallo)
    const vr = this.localities.find((l) => l.id === 'villa_ramallo');
    const ram = this.localities.find((l) => l.id === 'ramallo');
    const commercialActivityFactor = (vr.satisfaction + ram.satisfaction) / 150;
    const commercialWorkBonus =
      (this.completedWorks.has('work_caleta_costanera') ? 45 : 0) +
      (this.completedWorks.has('work_defensa_costanera_ramallo') ? 35 : 0) +
      (this.completedWorks.has('work_centro_comercial_vr') ? 60 : 0) +
      (this.completedWorks.has('work_circuito_turismo_rural') ? 35 : 0) +
      (this.completedWorks.has('work_parque_historico_tonelero') ? 30 : 0);

    const commercialWeatherFactor = this.weather ? this.weather.commercialFactor : 1.0;
    const beachFactor = this.climate ? this.climate.beachTourismFactor : 1.0;
    const commercialTSIH = Math.round(
      (380 * commercialActivityFactor + commercialWorkBonus + playerComRev) *
        this.policies.commercialTaxMultiplier *
        commercialWeatherFactor *
        beachFactor *
        tourismActivityFactor
    );

    // C. Tasa de Servicios Urbanos (TSU - Vecinos)
    // En municipios bonaerenses la cobrabilidad depende de la satisfacción con el servicio
    const avgSat = this.averageSatisfaction;
    const tsuCompliance = Math.max(0.35, Math.min(0.88, avgSat / 105));
    const vecinosTSU = Math.round(
      (430 * tsuCompliance + playerTsuRev) * this.policies.tsuMultiplier
    );

    // D. Tasa de Red Vial (Campo / Productores Rurales)
    const ruralRoadCond = this.averageRuralRoadCondition;
    let ruralCompliance = Math.max(0.3, Math.min(0.95, ruralRoadCond / 82));
    if (this.policies.ruralRoadTaxMultiplier > 1.15 && ruralRoadCond < 65) {
      // Rebelión fiscal del campo si suben la tasa y los caminos están rotos
      ruralCompliance *= 0.55;
    }
    if (ruralAgent && ruralAgent.mood < 48) {
      ruralCompliance *= 0.85;
    }
    // Loteos residenciales dispersos sobre Área Rural (R) reducen superficie productiva por franja fitosanitaria (Ord. 5133/15)
    const ruralHousingSprawlCount = this.playerStructures.filter(
      (s) => s.toolId === 'zone_residencial' && s.coutViolation && this.grid[s.y]?.[s.x]?.coutZone === 'R'
    ).length;
    const ruralSprawlPenalty = ruralHousingSprawlCount > 0
      ? Math.max(0.85, 1 - ruralHousingSprawlCount * (this.cout?.phytosanitaryBufferActive ? 0.008 : 0.015))
      : 1.0;
    const campoRedVial = Math.round(
      (395 * ruralCompliance * ruralSprawlPenalty + playerRuralRev) * this.policies.ruralRoadTaxMultiplier
    );

    // E. Tasa de Tránsito Pesado (Pesos y Dimensiones)
    const truckWorkBonus =
      (this.completedWorks.has('work_playa_camiones_vr') ? 55 : 0) +
      (this.completedWorks.has('work_acceso_sanchez') ? 85 : 0);
    const portWeatherFactor = this.weather ? this.weather.portFactor : 1.0;
    const transitoPesado = Math.round(
      (255 * soyFactor * harvestFactor + truckWorkBonus + playerTruckRev) *
        this.policies.truckDimensionTaxMultiplier *
        portWeatherFactor
    );

    // F. Coparticipación Provincial (CUD ~0,22533%)
    const coparticipacion = 1390;

    const totalRevenue =
      totalIndustrialTSIH +
      commercialTSIH +
      vecinosTSU +
      campoRedVial +
      transitoPesado +
      coparticipacion;

    // 2. EGRESOS MENSUALES ($M)
    const wageAdmin = Math.round(
      (this.staff.adminCentral + this.staff.concejoDeliberante + this.staff.temporarios) *
        this.staff.salarioPromedioMensualM
    );
    const wageHospital = Math.round(
      this.staff.hospitalGomendio * this.staff.salarioPromedioMensualM
    );
    const totalWages = wageAdmin + wageHospital;

    // Ahorro en mantenimiento vial si está activa la Planta de Premoldeados de Escoria Siderúrgica
    const roadSavingFactor = escoriaSynergy
      ? 1 - escoriaSynergy.roadMaintenanceSavingPct / 100
      : 1.0;
    const effectiveRuralRoadExpense = Math.round(
      this.policies.ruralRoadBudget * roadSavingFactor
    );

    // Mantenimiento de obras locales ejecutadas y construcciones del jugador
    let worksMaintenance = Math.round(playerWorksMaint);
    for (const loc of [...this.localities, ...this.parajes]) {
      for (const w of loc.localWorks || []) {
        if (this.completedWorks.has(w.id)) {
          worksMaintenance += w.monthlyMaintenance;
        }
      }
    }

    const debtService = Math.round(this.floatingDebt * 0.04); // Intereses por mora con proveedores

    const totalExpenses =
      totalWages +
      this.policies.hospitalSuppliesBudget +
      this.policies.urbanMaintenanceBudget +
      effectiveRuralRoadExpense +
      worksMaintenance +
      debtService;

    const monthlyBalance = totalRevenue - totalExpenses;

    return {
      revenues: {
        terniumTSIH: terniumRevenue,
        otherIndustrialTSIH:
          otherBigIndustryRevenue + synergyTSIHBonus + workIndustrialBonus + playerIndRev,
        totalIndustrialTSIH,
        commercialTSIH,
        vecinosTSU,
        campoRedVial,
        transitoPesado,
        coparticipacion,
        total: totalRevenue
      },
      expenses: {
        wageAdmin,
        wageHospital,
        totalWages,
        hospitalSupplies: this.policies.hospitalSuppliesBudget,
        urbanMaintenance: this.policies.urbanMaintenanceBudget,
        ruralRoadMaintenance: effectiveRuralRoadExpense,
        worksMaintenance,
        debtService,
        total: totalExpenses
      },
      shares: {
        industrialPct: Math.round((totalIndustrialTSIH / totalRevenue) * 100),
        terniumPctOfOwnResources: Math.round(
          (terniumRevenue / (totalRevenue - coparticipacion)) * 100
        ),
        commercialPct: Math.round((commercialTSIH / totalRevenue) * 100),
        vecinosAndCampoPct: Math.round(
          ((vecinosTSU + campoRedVial + transitoPesado) / totalRevenue) * 100
        ),
        coparticipacionPct: Math.round((coparticipacion / totalRevenue) * 100),
        wageShareOfExpensesPct: Math.round((totalWages / totalExpenses) * 100),
        hospitalShareOfExpensesPct: Math.round(
          ((wageHospital + this.policies.hospitalSuppliesBudget) / totalExpenses) * 100
        )
      },
      playerBuiltCount: this.playerStructures.length,
      monthlyBalance
    };
  }

  getSeason(month) {
    if (month === 12 || month === 1 || month === 2) return 'Verano';
    if (month >= 3 && month <= 5) return 'Otoño';
    if (month >= 6 && month <= 8) return 'Invierno';
    return 'Primavera';
  }

  getMitigationFactor(hazard) {
    if (!hazard || hazard.kind === 'positive') return 0;
    let total = 0;
    const works = hazard.mitigatingWorks || [];
    for (const wId of works) {
      if (this.completedWorks.has(wId)) {
        total += wId === 'work_defensa_costanera_ramallo' || wId === 'work_corrales_emergencia_ganado' ? 0.25 : 0.18;
      }
      if (this.council && this.council.passedOrdinances.includes(wId)) {
        total += 0.2;
      }
    }
    const playerRoads = this.playerStructures.filter((s) => s.toolId === 'infra_camino_escoria').length;
    if (hazard.id === 'anegamiento_rural' && playerRoads > 0) {
      total += Math.min(0.2, playerRoads * 0.05);
    }
    return Math.min(0.55, Number(total.toFixed(2)));
  }

  applyNaturalHazard(hazardDef) {
    const mitigation = this.getMitigationFactor(hazardDef);
    const dmgScale = hazardDef.kind === 'positive' ? 1 : 1 - mitigation;

    const er = this.neighbors.find((n) => n.id === 'entre_rios');
    const sp = this.neighbors.find((n) => n.id === 'san_pedro');

    if (hazardDef.kind === 'positive') {
      this.climate.harvestFactor = hazardDef.harvestFactor;
      this.climate.beachTourismFactor = 1.04;
    } else {
      const harvestPenalty = 1 - hazardDef.harvestFactor;
      this.climate.harvestFactor = Number((1 - harvestPenalty * dmgScale).toFixed(2));
      if (hazardDef.beachDamage > 0) {
        const tourismDrop = Math.max(0.05, (1 - hazardDef.commercialFactor) * dmgScale);
        this.climate.beachTourismFactor = Number(Math.max(0.68, 1 - tourismDrop).toFixed(2));
      } else {
        this.climate.beachTourismFactor = 1.0;
      }
    }

    // Nivel del Paraná y evacuación de hacienda de las Islas de las Lechiguanas hacia tierra firme
    if (er && er.metrics) {
      let nextRiver = er.metrics.riverLevelMeters + (hazardDef.riverDelta || 0);
      if (typeof hazardDef.targetMinRiver === 'number') {
        nextRiver = Math.max(nextRiver, hazardDef.targetMinRiver);
      }
      if (typeof hazardDef.targetMaxRiver === 'number') {
        nextRiver = Math.min(nextRiver, hazardDef.targetMaxRiver);
      }
      er.metrics.riverLevelMeters = Number(Math.max(1.1, Math.min(4.75, nextRiver)).toFixed(2));

      if (hazardDef.evacuateCattlePct > 0) {
        const totalHerds = er.metrics.islandCattleHeads + (er.metrics.mainlandEvacuatedCattle || 0);
        const pct = hazardDef.evacuateCattlePct * (1 - mitigation * 0.45);
        const desiredEvacuated = Math.round(totalHerds * pct);
        const deltaMove = Math.max(0, desiredEvacuated - (er.metrics.mainlandEvacuatedCattle || 0));
        er.metrics.islandCattleHeads = Math.max(2500, er.metrics.islandCattleHeads - deltaMove);
        er.metrics.mainlandEvacuatedCattle = (er.metrics.mainlandEvacuatedCattle || 0) + deltaMove;
        this.climate.evacuatedCattleHeads = er.metrics.mainlandEvacuatedCattle;
      }

      if (hazardDef.beachDamage >= 2) {
        er.metrics.beachStatus = this.completedWorks.has('work_defensa_costanera_ramallo')
          ? 'Con restricciones parciales'
          : 'Clausuradas por crecida';
        if (sp && sp.metrics) sp.metrics.tourismSynergy = Math.max(40, sp.metrics.tourismSynergy - 8);
      } else if (hazardDef.beachDamage === 1) {
        er.metrics.beachStatus = 'Playas reducidas (Alerta)';
      }

      if (hazardDef.smokeDelta) {
        er.metrics.smokeRisk = Math.max(
          8,
          Math.min(95, er.metrics.smokeRisk + Math.round(hazardDef.smokeDelta * dmgScale))
        );
      }
    }

    // Impacto sobre nodos afectados (caminos rurales y satisfacción)
    if (hazardDef.ruralRoadDelta) {
      const roadChange = Math.round(hazardDef.ruralRoadDelta * dmgScale);
      for (const nId of hazardDef.affectedNodes || []) {
        const node = this.getNodeById(nId);
        if (node && typeof node.roadCondition === 'number') {
          node.roadCondition = Math.max(20, Math.min(98, node.roadCondition + roadChange));
        }
      }
    }

    const satStep = hazardDef.kind === 'positive' ? 3 : -Math.max(1, Math.round(4 * dmgScale));
    for (const nId of hazardDef.affectedNodes || []) {
      const node = this.getNodeById(nId);
      if (node && typeof node.satisfaction === 'number') {
        node.satisfaction = Math.max(18, Math.min(98, node.satisfaction + satStep));
      }
    }

    // Impacto en los 5 Agentes Sociales y Económicos
    if (hazardDef.agentEffects && Array.isArray(this.agents)) {
      for (const [agId, agEff] of Object.entries(hazardDef.agentEffects)) {
        const agent = this.agents.find((a) => a.id === agId);
        if (!agent) continue;
        const mDelta =
          agEff.moodDelta >= 0 ? agEff.moodDelta : Math.round(agEff.moodDelta * dmgScale);
        const aDelta =
          agEff.activityDelta >= 0 ? agEff.activityDelta : Math.round(agEff.activityDelta * dmgScale);
        agent.mood = Math.max(10, Math.min(98, agent.mood + mDelta));
        agent.activity = Math.max(15, Math.min(98, agent.activity + aDelta));
        if (agEff.reason) {
          agent.lastReason = agEff.reason;
        }
      }
    }

    this.climate.activeHazard = {
      ...hazardDef,
      monthsLeft: hazardDef.durationMonths || 1,
      mitigationPct: Math.round(mitigation * 100),
      mitigatedByDossier: false
    };
    this.climate.monthsSinceLastHazard = 0;
    this.climate.hazardCooldowns[hazardDef.id] = 4;

    if (
      hazardDef.dossierId &&
      this.monthsElapsed >= 4 &&
      !this.activeDossier &&
      (this.emergencyDossierCooldowns[hazardDef.dossierId] || 0) <= 0
    ) {
      this._pendingEmergencyDossierId = hazardDef.dossierId;
    }

    const mitText =
      mitigation > 0
        ? ` Tus obras preventivas mitigaron un ${Math.round(mitigation * 100)}% del impacto.`
        : '';
    this.logEvent(
      hazardDef.kind === 'positive' ? 'success' : hazardDef.kind === 'danger' ? 'danger' : 'warning',
      `${hazardDef.icon} ${hazardDef.name}`,
      `${hazardDef.description}${mitText}`
    );
  }

  updateClimateAndHazards() {
    const season = this.getSeason(this.month);

    // Reducir cooldowns
    for (const key of Object.keys(this.climate.hazardCooldowns)) {
      if (this.climate.hazardCooldowns[key] > 0) this.climate.hazardCooldowns[key] -= 1;
    }
    for (const key of Object.keys(this.emergencyDossierCooldowns)) {
      if (this.emergencyDossierCooldowns[key] > 0) this.emergencyDossierCooldowns[key] -= 1;
    }

    // 1. Ciclo plurianual El Niño / Neutro / La Niña (cada 12-18 meses)
    this.climate.phaseMonthsElapsed += 1;
    if (this.climate.phaseMonthsElapsed >= this.climate.phaseDuration) {
      const prevPhase = CLIMATE_PHASES[this.climate.phaseId];
      this.climate.phaseId = this.climate.nextPhaseId;
      this.climate.phaseMonthsElapsed = 0;
      this.climate.phaseDuration = 12 + Math.floor(this.rng() * 7);

      if (this.climate.phaseId === 'el_nino') {
        this.climate.nextPhaseId = this.rng() < 0.72 ? 'neutro' : 'la_nina';
      } else if (this.climate.phaseId === 'la_nina') {
        this.climate.nextPhaseId = this.rng() < 0.72 ? 'neutro' : 'el_nino';
      } else {
        this.climate.nextPhaseId = this.rng() < 0.52 ? 'el_nino' : 'la_nina';
      }

      const newPhase = CLIMATE_PHASES[this.climate.phaseId];
      this.logEvent(
        this.climate.phaseId === 'el_nino' ? 'warning' : 'info',
        `Cambio de Ciclo Macroclimático: ${prevPhase.shortName} → ${newPhase.name}`,
        newPhase.summary
      );
    }

    // 2. Evolución de afectación natural activa o sorteo de nueva afectación (~cada 3-4 meses)
    let triggeredNewHazard = false;
    if (this.climate.activeHazard) {
      this.climate.activeHazard.monthsLeft -= 1;
      if (this.climate.activeHazard.monthsLeft <= 0) {
        this.climate.activeHazard = null;
        this.climate.harvestFactor = 1.0;
        this.climate.beachTourismFactor = 1.0;
      }
    }

    if (!this.climate.activeHazard) {
      this.climate.monthsSinceLastHazard += 1;
      const m = this.climate.monthsSinceLastHazard;
      const triggerProb = m < 2 ? 0 : m === 2 ? 0.24 : m === 3 ? 0.52 : m === 4 ? 0.78 : 1.0;

      if (this.rng() < triggerProb) {
        const candidates = NATURAL_HAZARDS.filter(
          (h) =>
            h.phases.includes(this.climate.phaseId) &&
            (this.climate.hazardCooldowns[h.id] || 0) <= 0
        );
        const pool =
          candidates.length > 0
            ? candidates
            : NATURAL_HAZARDS.filter((h) => h.phases.includes(this.climate.phaseId));
        const totalWeight = pool.reduce((acc, h) => acc + h.weight, 0);
        let roll = this.rng() * totalWeight;
        let chosen = pool[0];
        for (const h of pool) {
          roll -= h.weight;
          if (roll <= 0) {
            chosen = h;
            break;
          }
        }
        this.applyNaturalHazard(chosen);
        triggeredNewHazard = true;
      }
    }

    // 3. Actualizar clima visual de la estación cuando no hay un evento específico fijando el estado
    const phase = CLIMATE_PHASES[this.climate.phaseId];
    let weatherKey = 'soleado';
    if (this.climate.activeHazard) {
      weatherKey = this.climate.activeHazard.weatherId;
    } else {
      const r = this.rng();
      if (this.climate.phaseId === 'el_nino') {
        if (r < 0.45) weatherKey = 'lluvia_sudestada';
        else if (this.month === 3 || this.month === 4 || this.month === 11) weatherKey = 'cosecha_optima';
      } else if (this.climate.phaseId === 'la_nina') {
        if (this.month === 7 || this.month === 8 || r < 0.35) {
          weatherKey = r < 0.5 ? 'bajante_parana' : 'humo_islas';
        }
      } else if (this.month === 3 || this.month === 4 || this.month === 11) {
        weatherKey = 'cosecha_optima';
      } else if (r < 0.28) {
        weatherKey = 'lluvia_sudestada';
      }
    }
    this.weather = { ...WEATHER_STATES[weatherKey], season };

    // 4. Retorno gradual de hacienda desde tierra firme si el Paraná vuelve a nivel normal
    const er = this.neighbors.find((n) => n.id === 'entre_rios');
    if (er && er.metrics && !triggeredNewHazard && !this.climate.activeHazard) {
      const seasonalDelta = Math.sin((this.month / 12) * Math.PI * 2) * 0.4;
      const targetRiver = Math.max(1.35, Math.min(3.85, 2.75 + phase.riverOffset + seasonalDelta));
      er.metrics.riverLevelMeters = Number(
        (er.metrics.riverLevelMeters * 0.65 + targetRiver * 0.35).toFixed(2)
      );
      if (er.metrics.riverLevelMeters < 3.4 && (er.metrics.mainlandEvacuatedCattle || 0) > 0) {
        const returned = Math.min(
          er.metrics.mainlandEvacuatedCattle,
          Math.max(1200, Math.round(er.metrics.mainlandEvacuatedCattle * 0.55))
        );
        er.metrics.mainlandEvacuatedCattle -= returned;
        er.metrics.islandCattleHeads += returned;
        this.climate.evacuatedCattleHeads = er.metrics.mainlandEvacuatedCattle;
      }
      if (er.metrics.riverLevelMeters < 3.45) {
        er.metrics.beachStatus = 'Habilitadas';
      }
    }

    if (er && er.metrics) {
      this.climate.riverAlert = getRiverAlertLevel(er.metrics.riverLevelMeters);
    }

    // 5. Pronóstico anticipado de 2-3 meses
    const remMonths = Math.max(0, this.climate.phaseDuration - this.climate.phaseMonthsElapsed);
    const nextPhaseObj = CLIMATE_PHASES[this.climate.nextPhaseId];
    if (remMonths <= 3) {
      this.climate.forecastNote = `Pronóstico (2–3 meses): transición probable hacia ${nextPhaseObj.name} en ~${Math.max(1, remMonths)} mes(es).`;
    } else if (this.climate.phaseId === 'el_nino') {
      this.climate.forecastNote =
        'Pronóstico trimestral: persiste El Niño; riesgo alto de crecida del Paraná (>3,5 m) y lluvias sobre lo normal.';
    } else if (this.climate.phaseId === 'la_nina') {
      this.climate.forecastNote =
        'Pronóstico trimestral: persiste La Niña; déficit hídrico en campos y riesgo de bajante y quemas en islas.';
    } else {
      this.climate.forecastNote =
        'Pronóstico trimestral: régimen Neutral con chaparrones aislados y calado estable en la Hidrovía.';
    }
  }

  updateAgentsDynamics() {
    if (!Array.isArray(this.agents)) return;
    const avgRoad = this.averageRuralRoadCondition;
    const ram = this.getNodeById('ramallo');
    const sat = this.averageSatisfaction;
    const er = this.neighbors.find((n) => n.id === 'entre_rios');
    const riverMeters = er ? er.metrics.riverLevelMeters : 3.0;

    for (const ag of this.agents) {
      let targetMood = 70;
      let targetActivity = 74;

      if (ag.id === 'productores_rurales') {
        const taxPenalty = (this.policies.ruralRoadTaxMultiplier - 1) * 32;
        const ruralSprawlCount = this.playerStructures.filter(
          (s) => s.toolId === 'zone_residencial' && s.coutViolation && this.grid[s.y]?.[s.x]?.coutZone === 'R'
        ).length;
        const sprawlMoodPenalty = ruralSprawlCount * (this.cout?.phytosanitaryBufferActive ? 1.5 : 3);
        targetMood = avgRoad * 0.72 + 24 - taxPenalty - sprawlMoodPenalty + (this.climate.harvestFactor - 1) * 45;
        targetActivity = 72 * this.climate.harvestFactor + (avgRoad - 65) * 0.35;
      } else if (ag.id === 'ganaderos_arrebeef') {
        const evacPenalty = (this.climate.evacuatedCattleHeads / 1000) * (this.completedWorks.has('work_corrales_emergencia_ganado') ? 0.6 : 1.5);
        targetMood = 76 - evacPenalty - (riverMeters >= 3.5 ? 8 : 0);
        targetActivity = 78 - evacPenalty * 0.8;
      } else if (ag.id === 'turismo_comercio') {
        const taxPenalty = (this.policies.commercialTaxMultiplier - 1) * 28;
        const ramSat = ram ? ram.satisfaction : sat;
        targetMood = ramSat * 0.65 + 24 - taxPenalty - (1 - this.climate.beachTourismFactor) * 55;
        targetActivity = 76 * this.climate.beachTourismFactor - taxPenalty * 0.5;
      } else if (ag.id === 'pescadores_ambiental') {
        const smoke = er ? er.metrics.smokeRisk : 18;
        const tonBonus = this.policies.toneleroStatus === 'loteo_portuario_forzado' ? -28 : 8;
        const envViolationCount = this.activeCoutExceptions.filter((ex) => {
          const cx = ex.x ?? ex.gridCoords?.x;
          const cy = ex.y ?? ex.gridCoords?.y;
          const cz = this.grid[cy]?.[cx]?.coutZone;
          return cz === 'PA' || ex.ncaCategory === 3 || ex.toolId === 'infra_muelle_logistico';
        }).length;
        targetMood = 76 - smoke * 0.4 + tonBonus - Math.min(18, envViolationCount * 4);
        targetActivity = 74 - smoke * 0.25;
      } else if (ag.id === 'industria_gremios') {
        const taxPenalty = this.policies.industrialTaxRegime === 'presion_fiscal' ? -18 : 6;
        targetMood = this.staff.unionMood * 0.68 + 22 + taxPenalty - (this.staff.strikeActive ? 14 : 0);
        targetActivity = 80 - (this.staff.strikeActive ? 16 : 0) - (this.policies.terniumLawsuitActive ? 12 : 0);
      }

      ag.mood = Math.round(Math.max(10, Math.min(98, ag.mood * 0.82 + targetMood * 0.18)));
      ag.activity = Math.round(Math.max(15, Math.min(98, ag.activity * 0.8 + targetActivity * 0.2)));
    }
  }

  checkMandateObjectives() {
    if (!Array.isArray(this.objectives)) return;

    const ruralAgent = this.agents.find((a) => a.id === 'productores_rurales');
    const budget = this.lastBudgetBreakdown || this.calculateMonthlyBudget();

    if (
      this.floatingDebt === 0 &&
      this.interventionRisk <= 20 &&
      budget.monthlyBalance > 0
    ) {
      this.healthyFiscalMonthsStreak += 1;
    } else {
      this.healthyFiscalMonthsStreak = 0;
    }

    const checks = {
      obj_estabilidad_fiscal:
        this.monthsElapsed >= 6 &&
        this.floatingDebt === 0 &&
        this.interventionRisk <= 20 &&
        budget.monthlyBalance > 0,
      obj_resiliencia_climatica:
        (this.completedWorks.has('work_defensa_costanera_ramallo') &&
          this.completedWorks.has('work_corrales_emergencia_ganado')) ||
        this.council.passedOrdinances.includes('ord_plan_hidrico_nino'),
      obj_polo_sinergias: this.synergyProjects.filter((s) => s.active).length >= 3,
      obj_equilibrio_territorial:
        this.averageSatisfaction >= 78 &&
        this.averageRuralRoadCondition >= 75 &&
        this.completedWorks.size >= 2 &&
        (!ruralAgent || ruralAgent.mood >= 65)
    };

    for (const obj of this.objectives) {
      if (obj.completed || !checks[obj.id]) continue;
      obj.completed = true;
      obj.completedPeriod = `Mes ${this.month} / ${this.year}`;
      this.treasury += obj.rewardTreasury || 0;
      if (typeof obj.rewardRiskDelta === 'number') {
        this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + obj.rewardRiskDelta));
      }
      if (obj.rewardBlocDeltas && this.council) {
        for (const [bId, delta] of Object.entries(obj.rewardBlocDeltas)) {
          const bloc = this.council.blocs.find((b) => b.id === bId);
          if (bloc) bloc.support = Math.max(5, Math.min(100, bloc.support + delta));
        }
      }
      this.logEvent(
        'success',
        `🏆 Objetivo de Mandato Cumplido: ${obj.title}`,
        `Recompensa acreditada: ${obj.rewardText}.`
      );
    }
  }

  getMapAlerts() {
    const alerts = [];
    const haz = this.climate?.activeHazard;
    if (haz) {
      const targetNode = (haz.affectedNodes && haz.affectedNodes[0]) || 'ramallo';
      alerts.push({
        nodeId: targetNode,
        icon: haz.icon,
        label: haz.shortBadge,
        severity: haz.kind
      });
      if (haz.evacuateCattlePct > 0 && targetNode !== 'entre_rios') {
        alerts.push({
          nodeId: 'entre_rios',
          icon: '🐄',
          label: 'Traslado Haciendas',
          severity: 'warning'
        });
      }
    }
    if (this.policies.terniumLawsuitActive) {
      alerts.push({
        nodeId: 'villa_gral_savio',
        icon: '⚖️',
        label: 'Cautelar Ternium',
        severity: 'danger'
      });
    }
    if (this.staff.strikeActive) {
      alerts.push({
        nodeId: 'ramallo',
        icon: '🪧',
        label: 'Paro Municipal',
        severity: 'danger'
      });
    }
    return alerts;
  }

  // Avanza un mes la simulación regional
  stepMonth() {
    if (this.isIntervened) return this.lastBudgetBreakdown;

    this.month += 1;
    if (this.month > 12) {
      this.month = 1;
      this.year += 1;
    }
    this.monthsElapsed += 1;

    this.updateClimateAndHazards();

    // 1. Evaluar riesgo de litigio judicial si se aplica presión fiscal excesiva sobre Grandes Contribuyentes
    if (
      this.policies.industrialTaxRegime === 'presion_fiscal' &&
      !this.policies.terniumLawsuitActive
    ) {
      // Alta probabilidad de que Ternium recurra a la Justicia Federal como en el conflicto real 2024-2025
      if (this.month % 2 === 0 || this.consecutiveDeficitMonths >= 0) {
        this.policies.terniumLawsuitActive = true;
        this.interventionRisk = Math.min(100, this.interventionRisk + 12);
        this.logEvent(
          'warning',
          'Medida Cautelar de Ternium en la Justicia Federal',
          'Ante la suba unilateral de la Tasa de Seguridad e Higiene, Ternium obtuvo una cautelar federal y deposita pagos parciales en cuenta judicial. La recaudación industrial cayó abruptamente.'
        );
      }
    } else if (this.policies.industrialTaxRegime !== 'presion_fiscal') {
      if (this.policies.terniumLawsuitActive) {
        this.policies.terniumLawsuitActive = false;
        this.logEvent(
          'success',
          'Paz Fiscal Restablecida con Grandes Contribuyentes',
          'Se desistieron los apremios y cautelares cruzadas. Ternium retoma el desembolso regular mensual.'
        );
      }
    }

    // 2. Calcular presupuesto del mes y actualizar Tesorería y Deuda Flotante
    const budget = this.calculateMonthlyBudget();
    this.lastBudgetBreakdown = budget;
    this.treasury += budget.monthlyBalance;

    if (this.treasury < 0) {
      this.floatingDebt += Math.abs(this.treasury);
      this.treasury = 0;
      this.consecutiveDeficitMonths += 1;
    } else {
      this.consecutiveDeficitMonths = Math.max(0, this.consecutiveDeficitMonths - 1);
      if (this.floatingDebt > 0 && this.treasury > 300) {
        const paydown = Math.min(this.floatingDebt, Math.round(this.treasury * 0.4));
        this.floatingDebt -= paydown;
        this.treasury -= paydown;
      }
    }

    // 3. Dinámica de Servicios Urbanos, Salud (Hospital Gomendio) y Caminos Rurales
    const staffRatioFactor = this.staff.adminCentral / 442;
    const hospitalStaffFactor = this.staff.hospitalGomendio / 390;
    const urbanBudgetFactor = this.policies.urbanMaintenanceBudget / 490;
    const ruralBudgetFactor = this.policies.ruralRoadBudget / 320;
    const hospitalSuppliesFactor = this.policies.hospitalSuppliesBudget / 360;

    // Si hay huelga municipal activa, los servicios caen
    const strikePenalty = this.staff.strikeActive ? -10 : 0;

    for (const loc of this.localities) {
      const targetServices = Math.min(
        98,
        Math.max(
          25,
          Math.round(52 * urbanBudgetFactor + 24 * staffRatioFactor + strikePenalty)
        )
      );
      loc.servicesLevel = Math.round(loc.servicesLevel * 0.65 + targetServices * 0.35);

      const taxBurdenPenalty =
        (this.policies.tsuMultiplier - 1) * 18 +
        (this.policies.commercialTaxMultiplier - 1) * 12;

      const healthFactor = Math.min(
        1.2,
        (hospitalStaffFactor + hospitalSuppliesFactor) / 2
      );

      const targetSatisfaction = Math.min(
        96,
        Math.max(
          15,
          Math.round(
            loc.servicesLevel * 0.55 +
              healthFactor * 28 +
              16 -
              taxBurdenPenalty +
              strikePenalty +
              this.weather.satisfactionDelta
          )
        )
      );
      loc.satisfaction = Math.round(loc.satisfaction * 0.7 + targetSatisfaction * 0.3);

      // Crecimiento vegetativo y migratorio leve según empleo y satisfacción
      if (loc.satisfaction > 72) {
        loc.population += Math.round(loc.population * 0.0015);
      }
    }

    // Estado de los caminos rurales en Parajes
    const hasEscoriaSynergy = this.synergyProjects.some(
      (s) => s.id === 'syn_escoria_premoldeados' && s.active
    );
    for (const par of this.parajes) {
      let weatherRoadPenalty = this.weather.roadPenalty;
      if (weatherRoadPenalty < 0) {
        const hasNearbyPlayerRoad = this.getCellsInRadius(par.coords.x, par.coords.y, 3).some(
          (c) => c.playerRoad
        );
        if (hasEscoriaSynergy || hasNearbyPlayerRoad) {
          weatherRoadPenalty = -1;
        }
      }

      const targetRoad = Math.min(
        96,
        Math.max(20, Math.round(68 * ruralBudgetFactor) + weatherRoadPenalty)
      );
      par.roadCondition = Math.round(par.roadCondition * 0.72 + targetRoad * 0.28);

      const ruralTaxPenalty = (this.policies.ruralRoadTaxMultiplier - 1) * 22;
      par.satisfaction = Math.min(
        95,
        Math.max(
          20,
          Math.round(par.roadCondition * 0.75 + 22 - ruralTaxPenalty + this.weather.satisfactionDelta)
        )
      );
    }

    // 4. Dinámica con Partidos Vecinos
    this.updateNeighborsDynamics(hospitalStaffFactor, hospitalSuppliesFactor);

    // 5. Evaluar humor gremial municipal (STMR, ATE, SOEM, CICOP)
    if (this.staff.unionMood < 42 && !this.staff.strikeActive) {
      this.staff.strikeActive = true;
      this.logEvent(
        'danger',
        'Paro por Tiempo Indeterminado de Sindicatos Municipales (STMR / ATE / CICOP)',
        'El atraso salarial o los recortes de planta dispararon medidas de fuerza en el corralón y guardias mínimas en el Hospital Gomendio.'
      );
    } else if (this.staff.unionMood >= 52 && this.staff.strikeActive) {
      this.staff.strikeActive = false;
      this.logEvent(
        'success',
        'Levantamiento del Paro Municipal',
        'Tras el acuerdo en la mesa paritaria, se normalizan la recolección y la atención en el Hospital Gomendio.'
      );
    }

    // 6. Eventos dinámicos regionales del Sandbox y evolución de Agentes Sociales/Económicos
    this.triggerPeriodicRegionalEvents();
    this.updateAgentsDynamics();

    // 7. Dinámica del Concejo Deliberante (HCD), Rendición de Cuentas y Elecciones
    this.updateCouncilSupport();
    this.council.nextElectionMonthsLeft = 24 - (this.monthsElapsed % 24 || 24);

    if (this.month === 12) {
      const auditProj = this.getCouncilVoteProjection('ord_rendicion_aval');
      this.council.lastAuditPassed = auditProj.willPass;
      if (auditProj.willPass) {
        this.interventionRisk = Math.max(0, Math.round(this.interventionRisk - 6));
        this.logEvent(
          'success',
          `Rendición de Cuentas ${this.year} Aprobada en el HCD (${auditProj.votesFor}/16)`,
          'El Concejo Deliberante respaldó la ejecución anual de cuentas (-6% riesgo de intervención).'
        );
      } else {
        this.interventionRisk = Math.min(100, Math.round(this.interventionRisk + 10));
        this.logEvent(
          'danger',
          `Rendición de Cuentas ${this.year} Rechazada en el HCD (${auditProj.votesFor}/16)`,
          'Falta de mayoría en el Concejo para aprobar las cuentas anuales (+10% riesgo de intervención).'
        );
      }
    }

    if (this.monthsElapsed % 24 === 0) {
      this.runCouncilElections();
    }

    // 8. Calcular el Riesgo de Intervención (0 a 100%)
    this.updateInterventionRisk(budget, hospitalStaffFactor, hospitalSuppliesFactor);

    // 9. Evaluar Objetivos de Mandato y disparar Expediente interactivo si corresponde
    this.checkMandateObjectives();
    this.checkAndTriggerDossier();

    const erSnap = this.neighbors.find((n) => n.id === 'entre_rios');
    this.history.push({
      month: this.month,
      year: this.year,
      treasury: this.treasury,
      floatingDebt: this.floatingDebt,
      monthlyBalance: budget.monthlyBalance,
      revenue: budget.revenues.total,
      expenses: budget.expenses.total,
      satisfaction: this.averageSatisfaction,
      interventionRisk: this.interventionRisk,
      weatherId: this.weather.id,
      riverLevel: erSnap ? erSnap.metrics.riverLevelMeters : 3.1
    });

    return budget;
  }

  updateNeighborsDynamics(hospitalStaffFactor, hospitalSuppliesFactor) {
    const sn = this.neighbors.find((n) => n.id === 'san_nicolas');
    const perg = this.neighbors.find((n) => n.id === 'pergamino_arrecifes');
    const er = this.neighbors.find((n) => n.id === 'entre_rios');

    // Si el Hospital Gomendio se deteriora, suben las derivaciones hacia el Hospital San Felipe de San Nicolás
    const healthScore = (hospitalStaffFactor + hospitalSuppliesFactor) / 2;
    sn.metrics.hospitalReferralsLoad = Math.max(
      10,
      Math.min(85, Math.round((1.35 - healthScore) * 65))
    );

    // El flujo de camiones desde Pergamino y Arrecifes por la RP 51 depende del estado vial, la cosecha y la tasa al camión
    const truckPenalty = (this.policies.truckDimensionTaxMultiplier - 1) * 3500;
    const harvestMult = this.climate ? this.climate.harvestFactor : 1.0;
    perg.metrics.grainTrucksPerMonth = Math.max(
      7500,
      Math.round((14500 * harvestMult) - truckPenalty + (this.averageRuralRoadCondition - 65) * 60)
    );

    // Ciclo del Paraná cuando no hay evento climático forzando el hidrómetro
    if (er && er.metrics && !this.climate?.activeHazard) {
      if (this.weather && this.weather.id === 'bajante_parana') {
        er.metrics.riverLevelMeters = Math.min(er.metrics.riverLevelMeters, 1.55);
        er.metrics.smokeRisk = Math.max(er.metrics.smokeRisk, 28);
      } else if (this.weather && this.weather.id === 'humo_islas') {
        er.metrics.riverLevelMeters = Math.min(er.metrics.riverLevelMeters, 1.95);
        er.metrics.smokeRisk = Math.max(er.metrics.smokeRisk, 62);
      } else {
        er.metrics.smokeRisk = Math.max(12, Math.round(er.metrics.smokeRisk * 0.8 + 18 * 0.2));
      }
      this.climate.riverAlert = getRiverAlertLevel(er.metrics.riverLevelMeters);
    }
  }

  triggerPeriodicRegionalEvents() {
    // Eventos contextuales basados en la realidad económica y ambiental de Ramallo
    if (this.month === 4 && this.year === 2026) {
      const world = this.neighbors.find((n) => n.id === 'hidrovia_mundo');
      world.metrics.soyPriceUSD = 438;
      this.logEvent(
        'info',
        'Pico de Cosecha Gruesa en la Zona Núcleo',
        'Ingresan más de 15.000 camiones por la RP 51 y la RN 9 hacia la terminal Bunge y acopios de ACA/AFA. Sube la recaudación comercial y de tránsito pesado.'
      );
    } else if (this.month === 8 && this.year === 2026) {
      const er = this.neighbors.find((n) => n.id === 'entre_rios');
      er.metrics.smokeRisk = Math.max(er.metrics.smokeRisk, 68);
      this.logEvent(
        'warning',
        'Bajante Estacional y Quemas en las Islas de las Lechiguanas',
        'El humo desde Entre Ríos reduce la visibilidad en la Autopista RN 9 y los sedimentos complican la caleta de pescadores artesanales de Ramallo.'
      );
    }
  }

  updateInterventionRisk(budget, hospitalStaffFactor, hospitalSuppliesFactor) {
    let delta = -2; // Si la gestión está ordenada, el riesgo baja gradualmente

    // 1. Desequilibrio financiero y Deuda Flotante (Observaciones del Tribunal de Cuentas)
    if (this.floatingDebt > 1500) delta += 10;
    if (this.floatingDebt > 3500) delta += 16;
    if (this.consecutiveDeficitMonths >= 2) delta += 8;
    if (budget.monthlyBalance < -600) delta += 9;

    // 2. Crisis en el Hospital José María Gomendio
    if (hospitalStaffFactor < 0.78 || hospitalSuppliesFactor < 0.7) {
      delta += 12;
    }

    // 3. Huelga municipal prolongada o malestar vecinal extremo
    if (this.staff.strikeActive) delta += 11;
    if (this.averageSatisfaction < 48) delta += 12;
    if (this.averageRuralRoadCondition < 42) delta += 7;

    // 4. Conflicto judicial con Ternium + crisis de caja
    if (this.policies.terniumLawsuitActive && budget.monthlyBalance < 0) {
      delta += 9;
    }

    // 5. Conflicto ambiental en El Tonelero y excepciones COUT sin regularizar
    if (this.policies.toneleroStatus === 'loteo_portuario_forzado') {
      delta += 14;
    }
    if (this.activeCoutExceptionsCount > 0) {
      delta += Math.min(8, this.activeCoutExceptionsCount * 2);
    }

    this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + delta));

    if (this.interventionRisk >= 100) {
      this.triggerIntervention(budget);
    }
  }

  triggerIntervention(budget) {
    this.isIntervened = true;
    const causes = [];

    if (this.floatingDebt > 1500 || this.consecutiveDeficitMonths >= 2) {
      causes.push(
        `Cesación de pagos y deuda flotante acumulada por $${this.floatingDebt}M con proveedores y contratistas.`
      );
    }
    if (this.staff.strikeActive) {
      causes.push(
        'Paralización de servicios comunales por conflicto gremial con STMR, ATE, SOEM y CICOP.'
      );
    }
    if (this.staff.hospitalGomendio < 310 || this.policies.hospitalSuppliesBudget < 250) {
      causes.push(
        'Desfinanciamiento crítico del Ente Descentralizado Hospital José María Gomendio y colapso de derivaciones hacia San Nicolás.'
      );
    }
    if (this.policies.terniumLawsuitActive) {
      causes.push(
        'Judicialización de la Tasa de Seguridad e Higiene con grandes contribuyentes sin plan de contingencia fiscal.'
      );
    }
    if (this.policies.toneleroStatus === 'loteo_portuario_forzado') {
      causes.push(
        'Fallo de la Suprema Corte bonaerense por daño ambiental en los humedales e incumbencias históricas del Paso El Tonelero.'
      );
    }
    if (this.activeCoutExceptionsCount > 0) {
      causes.push(
        `Incumplimiento reiterado del COUT y Ley 11.459 (${this.activeCoutExceptionsCount} excepción/es urbanística/s sin regularizar en el HCD).`
      );
    }
    if (causes.length === 0) {
      causes.push(
        'Pérdida generalizada de gobernabilidad, deterioro de la red vial y rechazo de la Rendición de Cuentas en el Concejo Deliberante.'
      );
    }

    this.interventionReason = causes[0];
    this.interventionReport = {
      period: `Mes ${this.month} / Año ${this.year}`,
      causes,
      finalTreasury: this.treasury,
      finalDebt: this.floatingDebt,
      finalSatisfaction: this.averageSatisfaction,
      staffCount: this.totalStaffCount,
      activeSynergiesCount: this.synergyProjects.filter((s) => s.active).length,
      lastBalance: budget.monthlyBalance
    };

    this.logEvent(
      'danger',
      'DECRETO DE INTERVENCIÓN MUNICIPAL',
      `El Honorable Tribunal de Cuentas y la Provincia dispusieron la Intervención del Municipio de Ramallo. Causa principal: ${this.interventionReason}`
    );
  }

  // Helpers espaciales para construcción directa en la grilla 56x56
  getNeighbors4(x, y) {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    const res = [];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
        res.push(this.grid[ny][nx]);
      }
    }
    return res;
  }

  getCellsInRadius(x, y, radius) {
    const res = [];
    const minX = Math.max(0, x - radius);
    const maxX = Math.min(GRID_SIZE - 1, x + radius);
    const minY = Math.max(0, y - radius);
    const maxY = Math.min(GRID_SIZE - 1, y + radius);
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        if (cx === x && cy === y) continue;
        res.push(this.grid[cy][cx]);
      }
    }
    return res;
  }

  findNearestRamalloNode(x, y) {
    const candidates = [...this.localities, ...this.parajes];
    let best = candidates[0];
    let bestDist = Infinity;
    for (const node of candidates) {
      const d = Math.hypot(x - node.coords.x, y - node.coords.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  isProtectedCoreCell(cell) {
    const isCenter = [...this.localities, ...this.parajes, ...this.neighbors].some(
      (n) => n.coords.x === cell.x && n.coords.y === cell.y
    );
    if (isCenter) return true;
    return Boolean(cell.building && !cell.playerBuilt && !cell.synergyId);
  }

  canBuildAt(toolId, x, y, synergyId = null) {
    const baseInvalid = (reason) => ({
      valid: false,
      reason,
      effectiveCost: 0,
      bonuses: [],
      warnings: [],
      nearestNode: null,
      estimatedRevenue: 0,
      satisfactionDelta: 0,
      interventionRiskDelta: 0,
      isBridge: false,
      coutZone: null,
      coutCompliance: null,
      ncaCategory: null
    });

    if (this.isIntervened) {
      return baseInvalid('El municipio está intervenido.');
    }
    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) {
      return baseInvalid('Coordenadas fuera de los límites del mapa.');
    }

    const cell = this.grid[y][x];
    const nearestNode = this.findNearestRamalloNode(x, y);

    if (toolId === 'inspect') {
      return {
        valid: true,
        reason: '',
        effectiveCost: 0,
        bonuses: [],
        warnings: [],
        nearestNode,
        estimatedRevenue: 0,
        satisfactionDelta: 0,
        interventionRiskDelta: 0,
        isBridge: false,
        coutZone: cell.coutZone || null,
        coutCompliance: null,
        ncaCategory: null
      };
    }

    if (toolId === 'tool_demolish') {
      if (!cell.playerBuilt && !cell.playerRoad && !cell.playerRail) {
        return baseInvalid('Solo podés demoler obras o caminos construidos durante tu gestión.');
      }
      return {
        valid: true,
        reason: '',
        effectiveCost: 20,
        bonuses: ['Reembolso del 30% del costo de construcción'],
        warnings: [],
        nearestNode,
        estimatedRevenue: 0,
        satisfactionDelta: 0,
        interventionRiskDelta: 0,
        isBridge: false,
        coutZone: cell.coutZone || null,
        coutCompliance: null,
        ncaCategory: null
      };
    }

    if (toolId === 'place_synergy') {
      const project = this.synergyProjects.find((s) => s.id === synergyId);
      if (!project) return baseInvalid('Proyecto de sinergia inexistente.');
      if (project.active) return baseInvalid('Este proyecto de sinergia ya está en funcionamiento.');

      if (
        cell.type === TILE_TYPES.NEIGHBOR_LAND ||
        cell.type === TILE_TYPES.ISLAND ||
        cell.type === TILE_TYPES.RIVER ||
        cell.type === TILE_TYPES.CREEK
      ) {
        return baseInvalid('Solo podés ubicar plantas de sinergia en tierra firme dentro del Partido de Ramallo.');
      }
      if (this.isProtectedCoreCell(cell) || cell.playerBuilt || cell.synergyId || cell.road || cell.rail) {
        return baseInvalid('Parcela ocupada por edificio, traza vial o ferroviaria.');
      }

      const discount = this.policies.industrialTaxRegime === 'promocion' ? 0.85 : 1.0;
      const effectiveCost = Math.round(project.investmentCost * discount);
      const warnings = [];
      const coutCompliance = evaluateCoutCompliance('place_synergy', cell.coutZone, project.ncaCategory);
      let interventionRiskDelta = -5 + coutCompliance.riskDelta;

      if (!coutCompliance.compliant && coutCompliance.warning) {
        warnings.push(coutCompliance.warning);
      }

      return {
        valid: true,
        reason: '',
        effectiveCost,
        bonuses: [`+${project.jobsCreated} empleos en ${nearestNode.name}`],
        warnings,
        nearestNode,
        estimatedRevenue: project.monthlyTSIHBonus,
        satisfactionDelta: 5 + coutCompliance.satisfactionDelta,
        interventionRiskDelta,
        isBridge: false,
        coutZone: cell.coutZone || null,
        coutCompliance,
        ncaCategory: project.ncaCategory || null
      };
    }

    const tool = BUILD_TOOL_MAP[toolId];
    if (!tool) return baseInvalid('Herramienta de construcción desconocida.');

    if (cell.type === TILE_TYPES.NEIGHBOR_LAND) {
      return baseInvalid('Fuera de jurisdicción: pertenece a un partido vecino.');
    }
    if (cell.type === TILE_TYPES.ISLAND) {
      return baseInvalid('Las Islas de las Lechiguanas pertenecen a Entre Ríos.');
    }
    if (cell.type === TILE_TYPES.RIVER) {
      return baseInvalid('No se puede construir sobre el canal navegable del Río Paraná.');
    }
    if (!tool.allowedTerrains || !tool.allowedTerrains.includes(cell.type)) {
      return baseInvalid(`Terreno "${cell.type}" no apto para ${tool.name}.`);
    }

    const bonuses = [];
    const warnings = [];
    let effectiveCost = tool.cost;
    let isBridge = false;

    if (toolId === 'infra_camino_escoria') {
      if (cell.road) return baseInvalid('Ya existe una traza vial en esta parcela.');
      if (cell.building || cell.playerBuilt || cell.synergyId) {
        return baseInvalid('Hay una edificación ocupando esta parcela.');
      }
      isBridge = cell.type === TILE_TYPES.CREEK;
      const hasEscoria = this.synergyProjects.some(
        (s) => s.id === 'syn_escoria_premoldeados' && s.active
      );
      effectiveCost = Math.round(tool.cost * (isBridge ? 2 : 1) * (hasEscoria ? 0.75 : 1));
      if (isBridge) bonuses.push('Puente municipal sobre arroyo (2× costo)');
      if (hasEscoria) bonuses.push('Descuento -25% por Planta de Escoria Siderúrgica');
    } else if (toolId === 'infra_desvio_ferro') {
      if (cell.rail) return baseInvalid('Ya existe una vía férrea en esta parcela.');
      if (cell.building && !cell.playerBuilt) {
        return baseInvalid('Hay un edificio base ocupando esta parcela.');
      }
    } else {
      if (this.isProtectedCoreCell(cell) || cell.playerBuilt || cell.synergyId) {
        return baseInvalid('La parcela ya contiene un edificio o equipamiento.');
      }
      if (cell.road || cell.rail) {
        return baseInvalid('No podés construir edificios sobre una traza vial o ferroviaria.');
      }
      if (tool.requiresRiverAdjacency) {
        const adj4 = this.getNeighbors4(x, y);
        const touchesRiver = adj4.some((n) => n.type === TILE_TYPES.RIVER);
        if (!touchesRiver) {
          return baseInvalid('Requiere ubicarse en la costa lindera al Río Paraná.');
        }
      }
    }

    // Evaluación de conformidad legal COUT y Ley 11.459 (NCA)
    const coutCompliance = evaluateCoutCompliance(toolId, cell.coutZone, tool.ncaCategory || null);

    // Cálculo de adyacencia (bonificaciones y conflictos territoriales)
    const adj1 = this.getCellsInRadius(x, y, 1);
    const adj2 = this.getCellsInRadius(x, y, 2);
    const adj4 = this.getCellsInRadius(x, y, 4);

    const hasRoadOrRailAdj = adj1.some((c) => Boolean(c.road || c.rail));
    const hasIndustrialNearby = adj2.some((c) => c.type === TILE_TYPES.INDUSTRIAL);
    const hasResidentialNearby = adj2.some(
      (c) => c.type === TILE_TYPES.URBAN || c.playerToolId === 'zone_residencial'
    );
    const hasParkBuffer = adj2.some((c) => c.playerToolId === 'srv_reserva_parque');
    const nearAnchorCluster = adj4.some(
      (c) => c.type === TILE_TYPES.INDUSTRIAL || c.type === TILE_TYPES.PORT
    );

    let estimatedRevenue = tool.baseRevenue || 0;
    let satisfactionDelta = tool.satisfactionDelta || 0;
    let interventionRiskDelta = tool.interventionRiskDelta || 0;

    if (!coutCompliance.compliant) {
      let extraRisk = coutCompliance.riskDelta;
      if (toolId === 'zone_residencial' && cell.coutZone === 'R' && this.cout?.phytosanitaryBufferActive) {
        extraRisk = Math.max(3, coutCompliance.riskDelta - 2);
      }
      interventionRiskDelta += extraRisk;
      satisfactionDelta += coutCompliance.satisfactionDelta;
      if (coutCompliance.warning) warnings.push(coutCompliance.warning);
    }

    if (toolId === 'zone_residencial') {
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.25);
        bonuses.push('Acceso vial/ferroviario cercano (+25% TSU)');
      }
      if (hasIndustrialNearby && !hasParkBuffer) {
        satisfactionDelta -= 3;
        warnings.push('Fricción urbana: viviendas linderas a industria (-3 satisf.)');
      }
      if (cell.type === TILE_TYPES.BARRANCA || hasParkBuffer) {
        satisfactionDelta += 2;
        bonuses.push('Entorno costero/verde (+2 satisf.)');
      }
    } else if (toolId === 'zone_comercial') {
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.35);
        bonuses.push('Acceso directo a corredor vial/ferroviario (+35%)');
      }
      if (nearestNode && (nearestNode.id === 'villa_ramallo' || nearestNode.id === 'ramallo')) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.15);
        bonuses.push('Centralidad comercial (+15%)');
      }
    } else if (toolId === 'zone_industrial_cat1') {
      if (nearAnchorCluster) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.3);
        bonuses.push('Sinergia de clúster industrial (+30%)');
      }
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.15);
        bonuses.push('Logística vial/ferroviaria (+15%)');
      }
      bonuses.push('NCA Cat. 1: compatible sin fricción urbana');
    } else if (toolId === 'zone_industrial') {
      if (nearAnchorCluster) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.3);
        bonuses.push('Sinergia de clúster industrial (+30%)');
      }
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.15);
        bonuses.push('Logística vial/ferroviaria (+15%)');
      }
      if (hasResidentialNearby && !hasParkBuffer) {
        satisfactionDelta -= 3;
        warnings.push('Conflicto por ruido/tránsito junto a viviendas (-3 satisf.)');
      }
    } else if (toolId === 'zone_industrial_cat3') {
      if (nearAnchorCluster) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.3);
        bonuses.push('Sinergia de clúster pesado (+30%)');
      }
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.15);
        bonuses.push('Logística vial/ferroviaria (+15%)');
      }
      if (hasParkBuffer) {
        bonuses.push('Cortina forestal de amortiguación CAA activa');
      } else {
        satisfactionDelta -= 2;
        warnings.push('Requiere cortina forestal de amortiguación CAA (-2 satisf.)');
        if (hasResidentialNearby) {
          satisfactionDelta -= 4;
          interventionRiskDelta += 4;
          warnings.push('Industria Cat. 3 junto a viviendas sin barrera verde (+4% riesgo)');
        }
      }
    } else if (toolId === 'infra_muelle_logistico') {
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.2);
        bonuses.push('Conexión terrestre al muelle (+20%)');
      }
    } else if (toolId === 'infra_desvio_ferro') {
      if (nearAnchorCluster) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.25);
        bonuses.push('Carga ferroviaria junto a polo industrial (+25%)');
      }
    } else if (toolId === 'srv_reserva_parque') {
      if (cell.type === TILE_TYPES.WETLAND || cell.coutZone === 'PA') {
        interventionRiskDelta -= 2;
        bonuses.push('Protección ambiental en humedal/barranca');
      }
    }

    return {
      valid: true,
      reason: '',
      effectiveCost,
      bonuses,
      warnings,
      nearestNode,
      estimatedRevenue,
      satisfactionDelta,
      interventionRiskDelta,
      isBridge,
      coutZone: cell.coutZone || null,
      coutCompliance,
      ncaCategory: tool.ncaCategory || null
    };
  }

  buildAt(toolId, x, y, synergyId = null) {
    if (toolId === 'tool_demolish') {
      return this.demolishAt(x, y);
    }
    if (toolId === 'place_synergy') {
      return this.activateSynergy(synergyId, { x, y });
    }

    const check = this.canBuildAt(toolId, x, y);
    if (!check.valid) {
      return { ok: false, message: check.reason };
    }
    if (this.treasury < check.effectiveCost) {
      return {
        ok: false,
        message: `Fondos insuficientes en Tesorería. Necesitás $${check.effectiveCost}M y disponés de $${this.treasury}M.`
      };
    }

    const tool = BUILD_TOOL_MAP[toolId];
    const cell = this.grid[y][x];

    this.treasury -= check.effectiveCost;

    // Respaldar estado original de la celda para permitir demolición limpia
    cell.originalType ??= cell.type;
    cell.originalRoad ??= cell.road;
    cell.originalRail ??= cell.rail;
    cell.originalBuilding ??= cell.building;
    cell.originalNodeId ??= cell.nodeId;
    cell.originalNodeKind ??= cell.nodeKind;

    if (toolId === 'infra_camino_escoria') {
      cell.road = check.isBridge ? 'Puente Municipal Consolidado' : 'Camino Municipal Consolidado';
      cell.playerRoad = true;
    } else if (toolId === 'infra_desvio_ferro') {
      cell.rail = 'Desvío Ferroviario Industrial';
      cell.playerRail = true;
    } else {
      cell.playerBuilt = true;
      cell.playerToolId = toolId;
      cell.building = tool.name;
      cell.nodeId = cell.nodeId || check.nearestNode.id;
      cell.nodeKind = cell.nodeKind || check.nearestNode.kind;

      if (toolId === 'zone_residencial') {
        cell.type = TILE_TYPES.URBAN;
      } else if (
        toolId === 'zone_industrial' ||
        toolId === 'zone_industrial_cat1' ||
        toolId === 'zone_industrial_cat3'
      ) {
        cell.type = TILE_TYPES.INDUSTRIAL;
      } else if (toolId === 'infra_muelle_logistico') {
        cell.type = TILE_TYPES.PORT;
      } else if (
        (toolId === 'zone_comercial' || toolId === 'srv_caps_escuela') &&
        (cell.type === TILE_TYPES.PAMPA || cell.type === TILE_TYPES.BARRANCA)
      ) {
        cell.type = TILE_TYPES.URBAN;
      }
    }

    const isCoutViolation = Boolean(check.coutCompliance && !check.coutCompliance.compliant);
    const structure = {
      id: `str_${this.nextStructureId++}`,
      toolId,
      name: tool.name,
      x,
      y,
      nodeId: check.nearestNode.id,
      cost: check.effectiveCost,
      monthlyMaintenance: tool.monthlyMaintenance || 0,
      population: tool.population || 0,
      jobs: tool.jobs || 0,
      revenueType: tool.revenueType,
      monthlyRevenue: check.estimatedRevenue,
      satisfactionDelta: check.satisfactionDelta,
      roadBoost: tool.roadBoost || 0,
      ncaCategory: tool.ncaCategory || null,
      coutZoneAtBuild: cell.coutZone || null,
      coutViolation: isCoutViolation,
      coutViolationSeverity: check.coutCompliance ? check.coutCompliance.severity : 'none'
    };
    this.playerStructures.push(structure);

    if (isCoutViolation && check.coutCompliance) {
      this._applyCoutViolationPolitics(check.coutCompliance, `${tool.name} fuera de norma COUT en (${x}, ${y})`);
    }

    const targetNode = this.getNodeById(structure.nodeId);
    if (targetNode) {
      targetNode.population += structure.population;
      targetNode.employment += structure.jobs;
      if (structure.satisfactionDelta) {
        targetNode.satisfaction = Math.max(
          15,
          Math.min(98, targetNode.satisfaction + structure.satisfactionDelta)
        );
      }
      if (structure.roadBoost && targetNode.roadCondition !== undefined) {
        targetNode.roadCondition = Math.min(98, targetNode.roadCondition + structure.roadBoost);
      }
    }

    if (check.interventionRiskDelta) {
      this.interventionRisk = Math.max(
        0,
        Math.min(100, this.interventionRisk + check.interventionRiskDelta)
      );
    }

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();

    const extraNotes = [...check.bonuses, ...check.warnings].join(' · ');
    this.logEvent(
      check.warnings.length > 0 ? 'warning' : 'info',
      `${tool.name} en ${check.nearestNode.name} (${x}, ${y})`,
      `Inversión $${check.effectiveCost}M.${extraNotes ? ` ${extraNotes}.` : ''}`
    );

    if (this.interventionRisk >= 100 && !this.isIntervened) {
      this.triggerIntervention(this.lastBudgetBreakdown);
    }

    return { ok: true, structure, check };
  }

  demolishAt(x, y) {
    const check = this.canBuildAt('tool_demolish', x, y);
    if (!check.valid) {
      return { ok: false, message: check.reason };
    }

    const cell = this.grid[y][x];
    const matching = this.playerStructures.filter((s) => s.x === x && s.y === y);
    const totalCost = matching.reduce((acc, s) => acc + s.cost, 0);
    const netRefund = Math.round(totalCost * 0.3) - 20;

    this.treasury = Math.max(0, this.treasury + netRefund);

    for (const st of matching) {
      const node = this.getNodeById(st.nodeId);
      if (node) {
        node.population = Math.max(0, node.population - st.population);
        node.employment = Math.max(0, node.employment - st.jobs);
        if (st.satisfactionDelta) {
          node.satisfaction = Math.max(15, Math.min(98, node.satisfaction - st.satisfactionDelta));
        }
        if (st.roadBoost && node.roadCondition !== undefined) {
          node.roadCondition = Math.max(20, node.roadCondition - st.roadBoost);
        }
      }
    }

    this.playerStructures = this.playerStructures.filter((s) => !(s.x === x && s.y === y));

    if (cell.originalType !== undefined) cell.type = cell.originalType;
    cell.road = cell.originalRoad ?? null;
    cell.rail = cell.originalRail ?? null;
    cell.building = cell.originalBuilding ?? null;
    cell.nodeId = cell.originalNodeId ?? null;
    cell.nodeKind = cell.originalNodeKind ?? null;

    delete cell.playerBuilt;
    delete cell.playerToolId;
    delete cell.playerRoad;
    delete cell.playerRail;

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.logEvent(
      'info',
      `Parcela Demolida (${x}, ${y})`,
      `Se retiraron ${matching.length} obra(s) del jugador. Reembolso neto: ${netRefund >= 0 ? `+$${netRefund}M` : `-$${Math.abs(netRefund)}M`}.`
    );

    return { ok: true, refund: netRefund, removedCount: matching.length };
  }

  // Activar un proyecto de Sinergia Industrial / IT en el Partido (en sede sugerida o en celda elegida)
  activateSynergy(synergyId, customCoords = null) {
    if (this.isIntervened) {
      return { ok: false, message: 'El municipio está intervenido.' };
    }

    const project = this.synergyProjects.find((s) => s.id === synergyId);
    if (!project) {
      return { ok: false, message: 'Proyecto de sinergia inexistente.' };
    }
    if (project.active) {
      return { ok: false, message: 'Este proyecto de sinergia ya está en funcionamiento.' };
    }

    let check = null;
    if (customCoords) {
      check = this.canBuildAt('place_synergy', customCoords.x, customCoords.y, synergyId);
      if (!check.valid) {
        return { ok: false, message: check.reason };
      }
    }

    // Si el régimen industrial es de promoción, las empresas cofinancian un 15% adicional
    const discount = this.policies.industrialTaxRegime === 'promocion' ? 0.85 : 1.0;
    const effectiveCost = Math.round(project.investmentCost * discount);

    if (this.treasury < effectiveCost) {
      return {
        ok: false,
        message: `Fondos insuficientes en Tesorería. Necesitás $${effectiveCost}M y disponés de $${this.treasury}M.`
      };
    }

    this.treasury -= effectiveCost;
    project.active = true;
    project.unlockedMonth = `${this.month}/${this.year}`;

    if (customCoords) {
      project.gridCoords = { x: customCoords.x, y: customCoords.y };
      project.toCoords = { x: customCoords.x, y: customCoords.y };
      if (check.nearestNode) {
        project.targetLocalityId = check.nearestNode.id;
      }
    }

    // Actualizar localidad receptora y grilla isométrica
    const targetNode = this.getNodeById(project.targetLocalityId);
    if (targetNode) {
      targetNode.employment += project.jobsCreated;
      targetNode.satisfaction = Math.min(98, targetNode.satisfaction + 5);
    }

    const { x, y } = project.gridCoords;
    let coutCompliance = check ? check.coutCompliance : null;
    if (this.grid[y] && this.grid[y][x]) {
      const cell = this.grid[y][x];
      if (!coutCompliance) {
        coutCompliance = evaluateCoutCompliance('place_synergy', cell.coutZone, project.ncaCategory);
      }
      cell.originalType ??= cell.type;
      cell.originalBuilding ??= cell.building;
      cell.originalNodeId ??= cell.nodeId;
      cell.originalNodeKind ??= cell.nodeKind;
      cell.type = TILE_TYPES.INDUSTRIAL;
      cell.synergyId = project.id;
      cell.building = project.name;
      if (targetNode) {
        cell.nodeId = cell.nodeId || targetNode.id;
        cell.nodeKind = cell.nodeKind || targetNode.kind;
      }
    }

    project.coutViolation = Boolean(coutCompliance && !coutCompliance.compliant);
    project.coutViolationSeverity = coutCompliance ? coutCompliance.severity : 'none';

    const riskDelta = check ? check.interventionRiskDelta : -5 + (coutCompliance ? coutCompliance.riskDelta : 0);
    this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + riskDelta));

    if (project.coutViolation && coutCompliance) {
      this._applyCoutViolationPolitics(coutCompliance, `${project.name} radicada por excepción COUT`);
    }

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.checkMandateObjectives();

    this.logEvent(
      (check && check.warnings.length > 0) || project.coutViolation ? 'warning' : 'success',
      `Nueva Sinergia Productiva Activa: ${project.name}`,
      `Se invirtieron $${effectiveCost}M en (${x}, ${y}). Genera +${project.jobsCreated} empleos en ${targetNode ? targetNode.name : 'el partido'} y +$${project.monthlyTSIHBonus}M/mes en TSIH.${check && check.warnings.length ? ` ${check.warnings.join(' · ')}` : project.coutViolation && coutCompliance?.warning ? ` ${coutCompliance.warning}` : ''}`
    );

    if (this.interventionRisk >= 100 && !this.isIntervened) {
      this.triggerIntervention(this.lastBudgetBreakdown);
    }

    return { ok: true, project, effectiveCost, check };
  }

  // Ejecutar una Obra Pública Local en una Localidad o Paraje
  executeLocalWork(nodeId, workId) {
    if (this.isIntervened) {
      return { ok: false, message: 'El municipio está intervenido.' };
    }
    if (this.completedWorks.has(workId)) {
      return { ok: false, message: 'Esta obra pública ya fue inaugurada.' };
    }

    const node = this.getNodeById(nodeId);
    if (!node || !node.localWorks) {
      return { ok: false, message: 'Localidad o paraje no válido.' };
    }

    const work = node.localWorks.find((w) => w.id === workId);
    if (!work) {
      return { ok: false, message: 'Obra no encontrada.' };
    }

    // Si la Planta de Escoria Siderúrgica está activa, las obras viales cuestan un 20% menos
    const hasEscoria = this.synergyProjects.some(
      (s) => s.id === 'syn_escoria_premoldeados' && s.active
    );
    const effectiveCost = hasEscoria ? Math.round(work.cost * 0.8) : work.cost;

    if (this.treasury < effectiveCost) {
      return {
        ok: false,
        message: `Caja insuficiente ($${this.treasury}M disponibles vs. $${effectiveCost}M requeridos).`
      };
    }

    this.treasury -= effectiveCost;
    this.completedWorks.add(work.id);

    if (work.effects.satisfaction) {
      node.satisfaction = Math.min(98, node.satisfaction + work.effects.satisfaction);
    }
    if (work.effects.servicesLevel && node.servicesLevel !== undefined) {
      node.servicesLevel = Math.min(98, node.servicesLevel + work.effects.servicesLevel);
    }
    if (work.effects.roadCondition && node.roadCondition !== undefined) {
      node.roadCondition = Math.min(98, node.roadCondition + work.effects.roadCondition);
    }
    if (work.effects.employment) {
      node.employment += work.effects.employment;
    }
    if (work.effects.interventionRiskDelta) {
      this.interventionRisk = Math.max(
        0,
        Math.min(100, this.interventionRisk + work.effects.interventionRiskDelta)
      );
    }

    // Impacto directo de la obra pública local en los bloques afines del HCD
    const fallbackHcdDeltas =
      work.effects.hcdBlocDeltas ||
      (node.kind === 'paraje' || node.id === 'perez_millan' || node.id === 'el_paraiso'
        ? { vecinalismo: 8 }
        : node.id === 'villa_gral_savio' || node.id === 'villa_ramallo'
          ? { oposicion_productiva: 7, oficialismo: 4 }
          : { gremial_ambiental: 7, oficialismo: 5 });

    const hcdSummary = [];
    if (this.council && Array.isArray(this.council.blocs)) {
      for (const [bId, delta] of Object.entries(fallbackHcdDeltas)) {
        const bloc = this.council.blocs.find((b) => b.id === bId);
        if (bloc) {
          bloc.support = Math.max(5, Math.min(100, bloc.support + delta));
          hcdSummary.push(`${bloc.name} +${delta}%`);
        }
      }
    }

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.checkMandateObjectives();

    this.logEvent(
      'success',
      `Obra Inaugurada en ${node.name}: ${work.name}`,
      `Inversión de $${effectiveCost}M completada. ${work.description}${hcdSummary.length ? ` Respaldo HCD: ${hcdSummary.join(' · ')}.` : ''}`
    );

    return { ok: true, work, effectiveCost, hcdDeltas: fallbackHcdDeltas };
  }

  // Gestión de Personal y Paritarias Municipales
  adjustStaff(action) {
    if (this.isIntervened) return;

    if (action === 'hire_hospital') {
      this.staff.hospitalGomendio += 25;
      this.staff.unionMood = Math.min(100, this.staff.unionMood + 6);
      this.logEvent(
        'info',
        'Incorporación de Profesionales en el Hospital Gomendio',
        'Se sumaron 25 médicos, enfermeros y técnicos a la planta del ente descentralizado (CICOP).'
      );
    } else if (action === 'hire_admin') {
      this.staff.adminCentral += 25;
      this.staff.unionMood = Math.min(100, this.staff.unionMood + 4);
      this.logEvent(
        'info',
        'Ampliación de Cuadrillas de Servicios Públicos',
        'Se sumaron 25 agentes a la planta municipal para reforzar corralón, bacheo y delegaciones.'
      );
    } else if (action === 'rationalize_staff') {
      this.staff.adminCentral = Math.max(300, this.staff.adminCentral - 20);
      this.staff.temporarios = Math.max(20, this.staff.temporarios - 15);
      this.staff.unionMood = Math.max(10, this.staff.unionMood - 18);
      this.logEvent(
        'warning',
        'Recorte de Cargos Temporarios y Congelamiento de Vacantes',
        'Se redujeron 35 cargos para aliviar el gasto corriente. Los sindicatos STMR y ATE se declararon en estado de alerta.'
      );
    } else if (action === 'grant_paritaria') {
      this.staff.salarioPromedioMensualM = Number(
        (this.staff.salarioPromedioMensualM * 1.1).toFixed(2)
      );
      this.staff.unionMood = Math.min(100, this.staff.unionMood + 18);
      this.staff.strikeActive = false;
      this.logEvent(
        'success',
        'Acuerdo Paritario con STMR, ATE, SOEM y CICOP',
        'Se otorgó una recomposición del 10% al módulo municipal. Sube el peso de la masa salarial pero se garantiza la paz social.'
      );
    }

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
  }

  updatePolicy(key, value) {
    if (this.isIntervened) return;
    if (key in this.policies) {
      this.policies[key] = value;

      if (key === 'toneleroStatus' && value === 'loteo_portuario_forzado') {
        this.logEvent(
          'danger',
          'Conflicto Socioambiental y Judicial en Paso El Tonelero',
          'Habilitar desmontes en las barrancas y humedales de El Tonelero disparó amparos judiciales y protestas vecinales.'
        );
      }

      this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    }
  }

  getCouncilVoteProjection(ordinanceId = null) {
    const ord = ordinanceId ? HCD_ORDINANCES.find((o) => o.id === ordinanceId) : null;
    if (!this.council || !Array.isArray(this.council.blocs)) {
      return { votesFor: 0, votesAgainst: 16, majorityNeeded: 9, willPass: false, breakdown: [] };
    }

    let votesFor = 0;
    let votesAgainst = 0;
    const breakdown = this.council.blocs.map((bloc) => {
      const focusBonus = ord && ord.focusBlocId === bloc.id ? 10 : 0;
      const effectiveSupport = Math.min(100, Math.max(0, Math.round(bloc.support + focusBonus)));
      const inFavor = effectiveSupport >= 55;
      if (inFavor) {
        votesFor += bloc.seats;
      } else {
        votesAgainst += bloc.seats;
      }
      return {
        id: bloc.id,
        name: bloc.name,
        seats: bloc.seats,
        color: bloc.color,
        support: bloc.support,
        effectiveSupport,
        inFavor
      };
    });

    const majorityNeeded = this.council.majorityNeeded || 9;
    return {
      votesFor,
      votesAgainst,
      majorityNeeded,
      willPass: votesFor >= majorityNeeded,
      breakdown
    };
  }

  updateCouncilSupport() {
    if (!this.council || !Array.isArray(this.council.blocs)) return;
    const sat = this.averageSatisfaction;
    const roadAvg = this.averageRuralRoadCondition;
    const pm = this.getNodeById('perez_millan');
    const pmSat = pm ? pm.satisfaction : sat;

    let regimeDelta = 0;
    if (this.policies.industrialTaxRegime === 'promocion') regimeDelta = 12;
    else if (this.policies.industrialTaxRegime === 'presion_fiscal') regimeDelta = -15;
    else if (this.policies.industrialTaxRegime === 'acuerdo') regimeDelta = 4;

    const ruralAgent = this.agents ? this.agents.find((a) => a.id === 'productores_rurales') : null;
    const tourismAgent = this.agents ? this.agents.find((a) => a.id === 'turismo_comercio') : null;
    const fishingAgent = this.agents ? this.agents.find((a) => a.id === 'pescadores_ambiental') : null;
    const indAgent = this.agents ? this.agents.find((a) => a.id === 'industria_gremios') : null;

    for (const bloc of this.council.blocs) {
      let target = bloc.support;
      if (bloc.id === 'oficialismo') {
        const debtPenalty = this.floatingDebt > 1500 ? -15 : 0;
        const riskPenalty = this.interventionRisk > 65 ? -18 : 0;
        const indShift = indAgent ? (indAgent.mood - 70) * 0.25 : 0;
        target = sat * 0.95 + debtPenalty + riskPenalty + indShift;
      } else if (bloc.id === 'vecinalismo') {
        const ruralShift = ruralAgent ? (ruralAgent.mood - 70) * 0.25 : 0;
        target = roadAvg * 0.55 + pmSat * 0.45 - 6 + ruralShift;
      } else if (bloc.id === 'oposicion_productiva') {
        const tsuPenalty = (this.policies.tsuMultiplier - 1.0) * 35;
        const roadTaxPenalty = (this.policies.ruralRoadTaxMultiplier - 1.0) * 35;
        const comShift = tourismAgent ? (tourismAgent.mood - 70) * 0.22 : 0;
        target = 50 + regimeDelta - tsuPenalty - roadTaxPenalty + comShift;
      } else if (bloc.id === 'gremial_ambiental') {
        const strikePenalty = this.staff.strikeActive ? -15 : 0;
        let envDelta = 0;
        if (this.policies.toneleroStatus === 'loteo_portuario_forzado') envDelta = -25;
        else if (this.policies.toneleroStatus === 'protegido' || this.policies.toneleroStatus === 'reserva_activa') envDelta = 8;
        const envShift = fishingAgent ? (fishingAgent.mood - 70) * 0.2 : 0;
        target = this.staff.unionMood * 0.78 + strikePenalty + envDelta + envShift;
      }
      bloc.support = Math.round(Math.max(5, Math.min(100, bloc.support * 0.85 + target * 0.15)));
    }
  }

  negotiateInCouncil(blocId) {
    if (this.isIntervened) {
      return { ok: false, message: 'El municipio se encuentra intervenido.' };
    }
    const cost = 180;
    const bloc = this.council.blocs.find((b) => b.id === blocId);
    if (!bloc) {
      return { ok: false, message: 'Bloque del HCD no encontrado.' };
    }
    if (this.treasury < cost) {
      return { ok: false, message: `Tesorería insuficiente: se requieren $${cost} M.` };
    }

    this.treasury -= cost;
    bloc.support = Math.min(100, bloc.support + 18);
    this.logEvent(
      'info',
      `Acuerdo en Comisión con ${bloc.name}`,
      `Se reasignaron $${cost} M a partidas prioritarias del bloque (+18% apoyo en el HCD).`
    );
    return { ok: true, bloc, cost };
  }

  voteOrdinance(ordinanceId) {
    if (this.isIntervened) {
      return { ok: false, message: 'El municipio se encuentra intervenido.' };
    }
    const ord = HCD_ORDINANCES.find((o) => o.id === ordinanceId);
    if (!ord) {
      return { ok: false, message: 'Ordenanza no encontrada.' };
    }

    const alreadyPassed = ord.repeatableYearly
      ? this.council.lastRendicionAvalYear === this.year
      : this.council.passedOrdinances.includes(ord.id);
    if (alreadyPassed) {
      return { ok: false, message: 'Esta ordenanza ya cuenta con sanción vigente.' };
    }
    if (this.treasury < ord.cost) {
      return { ok: false, message: `Tesorería insuficiente (costo $${ord.cost} M).` };
    }

    const projection = this.getCouncilVoteProjection(ord.id);
    this.lastCouncilVote = {
      ordinanceId: ord.id,
      name: ord.name,
      votesFor: projection.votesFor,
      votesAgainst: projection.votesAgainst,
      willPass: projection.willPass,
      month: this.month,
      year: this.year
    };

    const eff = ord.effects || {};
    if (!projection.willPass) {
      if (typeof eff.rejectRiskDelta === 'number') {
        this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + eff.rejectRiskDelta));
      }
      const message = `Ordenanza rechazada en el HCD (${projection.votesFor} a ${projection.votesAgainst}, requiere 9).`;
      this.logEvent('warning', `HCD Rechazó: ${ord.name}`, message);
      return {
        ok: false,
        rejected: true,
        votesFor: projection.votesFor,
        votesAgainst: projection.votesAgainst,
        ordinance: ord,
        message
      };
    }

    this.treasury -= ord.cost;
    if (ord.repeatableYearly) {
      this.council.lastRendicionAvalYear = this.year;
    }
    if (!this.council.passedOrdinances.includes(ord.id)) {
      this.council.passedOrdinances.push(ord.id);
    }

    if (typeof eff.riskDelta === 'number') {
      this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + eff.riskDelta));
    }
    if (eff.employmentNodeId && typeof eff.employmentDelta === 'number') {
      const node = this.getNodeById(eff.employmentNodeId);
      if (node && typeof node.employment === 'number') {
        node.employment = Math.max(0, node.employment + eff.employmentDelta);
      }
    }
    if (typeof eff.allParajesRoadDelta === 'number') {
      for (const p of this.parajes) {
        p.roadCondition = Math.max(0, Math.min(100, p.roadCondition + eff.allParajesRoadDelta));
      }
    }
    if (eff.toneleroStatus) {
      this.policies.toneleroStatus = eff.toneleroStatus;
    }
    if (eff.phytosanitaryBufferActive && this.cout) {
      this.cout.phytosanitaryBufferActive = true;
    }
    if (eff.expandComirsaIE) {
      for (const pt of COMIRSA_EXPANSION_CELLS) {
        const c = this.grid[pt.y]?.[pt.x];
        if (
          c &&
          c.coutZone &&
          c.type !== TILE_TYPES.WETLAND &&
          c.type !== TILE_TYPES.RIVER &&
          c.type !== TILE_TYPES.CREEK &&
          c.type !== TILE_TYPES.NEIGHBOR_LAND
        ) {
          c.coutZone = 'IE';
          this._recheckCoutComplianceAt(pt.x, pt.y);
        }
      }
    }
    if (eff.nodeSatisfactionDeltas) {
      for (const [nodeId, delta] of Object.entries(eff.nodeSatisfactionDeltas)) {
        const node = this.getNodeById(nodeId);
        if (node && typeof node.satisfaction === 'number') {
          node.satisfaction = Math.max(0, Math.min(100, node.satisfaction + delta));
        }
      }
    }
    if (eff.blocSupportDeltas) {
      for (const [blocId, delta] of Object.entries(eff.blocSupportDeltas)) {
        const bloc = this.council.blocs.find((b) => b.id === blocId);
        if (bloc) {
          bloc.support = Math.max(5, Math.min(100, bloc.support + delta));
        }
      }
    }
    if (eff.agentEffects && Array.isArray(this.agents)) {
      for (const [agId, agEff] of Object.entries(eff.agentEffects)) {
        const agent = this.agents.find((a) => a.id === agId);
        if (!agent) continue;
        if (typeof agEff.moodDelta === 'number') {
          agent.mood = Math.max(10, Math.min(98, agent.mood + agEff.moodDelta));
        }
        if (typeof agEff.activityDelta === 'number') {
          agent.activity = Math.max(15, Math.min(98, agent.activity + agEff.activityDelta));
        }
        if (agEff.reason) {
          agent.lastReason = agEff.reason;
        }
      }
    }
    if (eff.mitigateHazard && this.climate) {
      if (this.climate.activeHazard) {
        this.climate.activeHazard.mitigatedByDossier = true;
      }
      if (eff.mitigateHazard === true || eff.mitigateHazard === 'all') {
        this.climate.harvestFactor = Math.max(this.climate.harvestFactor, 0.96);
        this.climate.beachTourismFactor = Math.max(this.climate.beachTourismFactor, 0.9);
      }
      const er = this.neighbors.find((n) => n.id === 'entre_rios');
      if (er && er.metrics) {
        if ((er.metrics.mainlandEvacuatedCattle || 0) > 0) {
          const stabilized = Math.round(er.metrics.mainlandEvacuatedCattle * 0.25);
          er.metrics.mainlandEvacuatedCattle = Math.max(0, er.metrics.mainlandEvacuatedCattle - stabilized);
          er.metrics.islandCattleHeads += stabilized;
          this.climate.evacuatedCattleHeads = er.metrics.mainlandEvacuatedCattle;
        }
        if (eff.mitigateHazard === true && er.metrics.beachStatus === 'Clausuradas por crecida') {
          er.metrics.beachStatus = 'Asistencia a Costanera';
        }
      }
    }

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.checkMandateObjectives();
    this.logEvent(
      'success',
      `HCD Sancionó: ${ord.name}`,
      `Aprobada por ${projection.votesFor} votos contra ${projection.votesAgainst}. ${ord.description}`
    );
    return {
      ok: true,
      passed: true,
      votesFor: projection.votesFor,
      votesAgainst: projection.votesAgainst,
      ordinance: ord
    };
  }

  runCouncilElections() {
    const govScore =
      this.averageSatisfaction * 0.55 +
      this.averageRuralRoadCondition * 0.2 +
      (100 - this.interventionRisk) * 0.25;

    const oficialismoSeats = Math.max(4, Math.min(10, Math.round(4 + (govScore - 40) * 0.12)));
    const rem = 16 - oficialismoSeats;
    const vecSeats = Math.max(
      1,
      Math.min(rem - 2, Math.round(rem * (this.averageRuralRoadCondition < 60 ? 0.42 : 0.30)))
    );
    const gremSeats = Math.max(
      1,
      Math.min(rem - vecSeats - 1, Math.round(rem * (this.staff.unionMood < 55 ? 0.34 : 0.22)))
    );
    const opoSeats = 16 - oficialismoSeats - vecSeats - gremSeats;

    const seatMap = {
      oficialismo: oficialismoSeats,
      vecinalismo: vecSeats,
      oposicion_productiva: opoSeats,
      gremial_ambiental: gremSeats
    };

    for (const bloc of this.council.blocs) {
      if (bloc.id in seatMap) {
        bloc.seats = seatMap[bloc.id];
      }
    }
    this.council.lastElectionMonth = this.monthsElapsed;
    this.council.nextElectionMonthsLeft = 24;

    const isExecutive = this.monthsElapsed % 48 === 0;
    const summary = this.council.blocs.map((b) => `${b.name}: ${b.seats}`).join(' · ');
    this.logEvent(
      'success',
      isExecutive ? 'Elecciones Ejecutivas y del HCD (48 meses)' : 'Elecciones Legislativas del HCD (24 meses)',
      `Renovación de las 16 bancas del Concejo: ${summary}.`
    );
    return seatMap;
  }

  checkAndTriggerDossier() {
    if (this.isIntervened || this.activeDossier) return null;

    // 1. Priorizar expedientes programados del mes exacto (ej. Mes 3 Ternium) para no perder hitos clave
    const dueScheduled = DOSSIER_CATALOG.find(
      (d) => !this.triggeredDossierIds.has(d.id) && this.monthsElapsed >= d.triggerMonth
    );
    if (dueScheduled && this.monthsElapsed === dueScheduled.triggerMonth) {
      this.triggeredDossierIds.add(dueScheduled.id);
      this.activeDossier = structuredClone(dueScheduled);
      this.logEvent(
        'warning',
        `Expediente en Despacho: ${dueScheduled.title}`,
        `${dueScheduled.category} · ${dueScheduled.actors}`
      );
      return this.activeDossier;
    }

    // 2. Expediente de emergencia climática pendiente
    if (this._pendingEmergencyDossierId) {
      const emId = this._pendingEmergencyDossierId;
      this._pendingEmergencyDossierId = null;
      const emDossier = EMERGENCY_DOSSIERS.find((d) => d.id === emId);
      if (emDossier) {
        this.emergencyDossierCooldowns[emId] = 6;
        this.activeDossier = structuredClone(emDossier);
        this.logEvent(
          'warning',
          `Expediente de Emergencia: ${emDossier.title}`,
          `${emDossier.category} · ${emDossier.actors}`
        );
        return this.activeDossier;
      }
    }

    if (!dueScheduled) return null;

    this.triggeredDossierIds.add(dueScheduled.id);
    this.activeDossier = structuredClone(dueScheduled);
    this.logEvent(
      'warning',
      `Expediente en Despacho: ${dueScheduled.title}`,
      `${dueScheduled.category} · ${dueScheduled.actors}`
    );
    return this.activeDossier;
  }

  resolveDossier(optionId) {
    if (this.isIntervened) {
      return { ok: false, message: 'El municipio se encuentra intervenido.' };
    }
    if (!this.activeDossier) {
      return { ok: false, message: 'No hay ningún expediente activo para resolver.' };
    }
    const dossier = this.activeDossier;
    const option = dossier.options.find((o) => o.id === optionId);
    if (!option) {
      return { ok: false, message: 'Opción de expediente inválida.' };
    }

    const eff = option.effects || {};
    if (typeof eff.treasuryDelta === 'number') {
      this.treasury += eff.treasuryDelta;
      if (this.treasury < 0) {
        this.floatingDebt += Math.abs(this.treasury);
        this.treasury = 0;
      }
    }
    if (typeof eff.riskDelta === 'number') {
      this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + eff.riskDelta));
    }
    if (typeof eff.unionMoodDelta === 'number') {
      this.staff.unionMood = Math.max(5, Math.min(100, this.staff.unionMood + eff.unionMoodDelta));
    }
    if (typeof eff.strikeActive === 'boolean') {
      this.staff.strikeActive = eff.strikeActive;
    }
    if (eff.policyChanges) {
      for (const [key, val] of Object.entries(eff.policyChanges)) {
        if (key in this.policies) {
          this.policies[key] = val;
        }
      }
    }
    if (eff.nodeEffects) {
      for (const [nodeId, nEff] of Object.entries(eff.nodeEffects)) {
        const node = this.getNodeById(nodeId);
        if (!node || !nEff) continue;
        if (typeof nEff.employmentDelta === 'number' && typeof node.employment === 'number') {
          node.employment = Math.max(0, node.employment + nEff.employmentDelta);
        }
        if (typeof nEff.satisfactionDelta === 'number' && typeof node.satisfaction === 'number') {
          node.satisfaction = Math.max(0, Math.min(100, node.satisfaction + nEff.satisfactionDelta));
        }
        if (typeof nEff.roadDelta === 'number' && typeof node.roadCondition === 'number') {
          node.roadCondition = Math.max(0, Math.min(100, node.roadCondition + nEff.roadDelta));
        }
        if (typeof nEff.servicesDelta === 'number' && typeof node.servicesLevel === 'number') {
          node.servicesLevel = Math.max(0, Math.min(100, node.servicesLevel + nEff.servicesDelta));
        }
      }
    }
    if (eff.neighborEffects) {
      for (const [nId, nbEff] of Object.entries(eff.neighborEffects)) {
        const nb = this.getNodeById(nId);
        if (!nb || !nb.metrics || !nbEff) continue;
        for (const [k, delta] of Object.entries(nbEff)) {
          const metricKey = k.endsWith('Delta') ? k.slice(0, -5) : k;
          if (typeof delta === 'number' && metricKey in nb.metrics) {
            nb.metrics[metricKey] = Math.max(0, Math.min(100, nb.metrics[metricKey] + delta));
          }
        }
      }
    }
    if (eff.blocSupportDeltas) {
      for (const [blocId, delta] of Object.entries(eff.blocSupportDeltas)) {
        const bloc = this.council.blocs.find((b) => b.id === blocId);
        if (bloc) {
          bloc.support = Math.max(5, Math.min(100, bloc.support + delta));
        }
      }
    }
    if (eff.agentEffects && Array.isArray(this.agents)) {
      for (const [agId, agEff] of Object.entries(eff.agentEffects)) {
        const agent = this.agents.find((a) => a.id === agId);
        if (!agent) continue;
        if (typeof agEff.moodDelta === 'number') {
          agent.mood = Math.max(10, Math.min(98, agent.mood + agEff.moodDelta));
        }
        if (typeof agEff.activityDelta === 'number') {
          agent.activity = Math.max(15, Math.min(98, agent.activity + agEff.activityDelta));
        }
        if (agEff.reason) {
          agent.lastReason = agEff.reason;
        }
      }
    }
    if (eff.mitigateHazard && this.climate) {
      if (this.climate.activeHazard) {
        this.climate.activeHazard.mitigatedByDossier = true;
      }
      if (eff.mitigateHazard === true || eff.mitigateHazard === 'all') {
        this.climate.harvestFactor = Math.max(this.climate.harvestFactor, 0.96);
        this.climate.beachTourismFactor = Math.max(this.climate.beachTourismFactor, 0.9);
      }
      const er = this.neighbors.find((n) => n.id === 'entre_rios');
      if (er && er.metrics) {
        if ((er.metrics.mainlandEvacuatedCattle || 0) > 0) {
          const stabilized = Math.round(er.metrics.mainlandEvacuatedCattle * 0.25);
          er.metrics.mainlandEvacuatedCattle = Math.max(0, er.metrics.mainlandEvacuatedCattle - stabilized);
          er.metrics.islandCattleHeads += stabilized;
          this.climate.evacuatedCattleHeads = er.metrics.mainlandEvacuatedCattle;
        }
        if (eff.mitigateHazard === true && er.metrics.beachStatus === 'Clausuradas por crecida') {
          er.metrics.beachStatus = 'Asistencia a Costanera';
        }
      }
    }

    this.resolvedDossiers.unshift({
      id: dossier.id,
      title: dossier.title,
      category: dossier.category,
      optionId: option.id,
      optionLabel: option.label,
      month: this.month,
      year: this.year
    });
    this.activeDossier = null;
    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.checkMandateObjectives();

    this.logEvent(
      'info',
      `Expediente Resuelto: ${dossier.title}`,
      `Resolución adoptada: ${option.label}`
    );
    return { ok: true, dossier, option };
  }

  _applyCoutViolationPolitics(compliance, reasonText) {
    if (!compliance) return;
    if (compliance.blocDeltas && this.council?.blocs) {
      for (const [bId, delta] of Object.entries(compliance.blocDeltas)) {
        const bloc = this.council.blocs.find((b) => b.id === bId);
        if (bloc) bloc.support = Math.max(5, Math.min(100, bloc.support + delta));
      }
    }
    if (compliance.agentDeltas && Array.isArray(this.agents)) {
      for (const [agId, delta] of Object.entries(compliance.agentDeltas)) {
        const agent = this.agents.find((a) => a.id === agId);
        if (agent) {
          agent.mood = Math.max(10, Math.min(98, agent.mood + delta));
          agent.lastReason = reasonText;
        }
      }
    }
  }

  _recheckCoutComplianceAt(x, y) {
    const cell = this.grid[y]?.[x];
    if (!cell || !cell.coutZone) return;
    for (const st of this.playerStructures) {
      if (st.x !== x || st.y !== y) continue;
      const comp = evaluateCoutCompliance(st.toolId, cell.coutZone, st.ncaCategory);
      st.coutViolation = !comp.compliant;
      st.coutViolationSeverity = comp.severity;
    }
    for (const proj of this.synergyProjects) {
      if (!proj.active || !proj.gridCoords) continue;
      if (proj.gridCoords.x === x && proj.gridCoords.y === y) {
        const comp = evaluateCoutCompliance('place_synergy', cell.coutZone, proj.ncaCategory);
        proj.coutViolation = !comp.compliant;
        proj.coutViolationSeverity = comp.severity;
      }
    }
  }

  getRezoneVoteProjection(x, y, targetZone) {
    const invalid = (reason) => ({
      valid: false,
      reason,
      fromZone: null,
      targetZone,
      cost: COUT_REZONE_COST,
      votesFor: 0,
      votesAgainst: 16,
      majorityNeeded: 9,
      willPass: false,
      breakdown: []
    });

    if (this.isIntervened) return invalid('El municipio está intervenido.');
    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) {
      return invalid('Coordenadas fuera del mapa.');
    }
    const cell = this.grid[y][x];
    if (!cell || !cell.coutZone) {
      return invalid('La parcela no posee zonificación COUT editable.');
    }
    if (!COUT_ZONES[targetZone]) {
      return invalid('Zona COUT de destino desconocida.');
    }
    if (this.isProtectedCoreCell(cell)) {
      return invalid('No se pueden rezonificar edificios históricos o centros urbanos base.');
    }
    if (cell.coutZone === targetZone) {
      return invalid(`La parcela ya pertenece a ${COUT_ZONES[targetZone].name}.`);
    }

    const fromZone = cell.coutZone;
    const blocModifiers = {
      oficialismo: 4,
      vecinalismo: 0,
      oposicion_productiva: 0,
      gremial_ambiental: 0
    };

    if (targetZone === 'PA') {
      blocModifiers.gremial_ambiental += 14;
      blocModifiers.vecinalismo += 4;
      blocModifiers.oposicion_productiva -= 6;
    } else if (fromZone === 'PA') {
      blocModifiers.gremial_ambiental -= 22;
      blocModifiers.vecinalismo -= 6;
      blocModifiers.oposicion_productiva += 6;
    } else if (targetZone === 'IE' || targetZone === 'ZP') {
      blocModifiers.oposicion_productiva += 12;
      blocModifiers.gremial_ambiental -= 8;
      if (fromZone === 'R') blocModifiers.vecinalismo -= 6;
      if (fromZone === 'U') blocModifiers.gremial_ambiental -= 10;
    } else if (targetZone === 'C' || targetZone === 'U') {
      blocModifiers.oficialismo += 4;
      blocModifiers.oposicion_productiva += 5;
      if (fromZone === 'R') blocModifiers.vecinalismo -= 4;
    } else if (targetZone === 'R') {
      blocModifiers.vecinalismo += 10;
      blocModifiers.gremial_ambiental += 4;
    }

    let votesFor = 0;
    let votesAgainst = 0;
    const breakdown = (this.council?.blocs || []).map((bloc) => {
      const mod = blocModifiers[bloc.id] || 0;
      const effectiveSupport = Math.min(100, Math.max(0, Math.round(bloc.support + mod)));
      const inFavor = effectiveSupport >= 55;
      if (inFavor) votesFor += bloc.seats;
      else votesAgainst += bloc.seats;
      return {
        id: bloc.id,
        name: bloc.name,
        seats: bloc.seats,
        color: bloc.color,
        support: bloc.support,
        effectiveSupport,
        inFavor
      };
    });

    const majorityNeeded = this.council?.majorityNeeded || 9;
    return {
      valid: true,
      reason: '',
      fromZone,
      targetZone,
      cost: COUT_REZONE_COST,
      votesFor,
      votesAgainst,
      majorityNeeded,
      willPass: votesFor >= majorityNeeded,
      breakdown
    };
  }

  proposeRezoneCell(x, y, targetZone) {
    const proj = this.getRezoneVoteProjection(x, y, targetZone);
    if (!proj.valid) {
      return { ok: false, message: proj.reason };
    }
    if (this.treasury < proj.cost) {
      return { ok: false, message: `Tesorería insuficiente (se requieren $${proj.cost} M).` };
    }

    const fromMeta = COUT_ZONES[proj.fromZone];
    const toMeta = COUT_ZONES[targetZone];

    if (!proj.willPass) {
      this.cout.rezoningsRejected += 1;
      this.interventionRisk = Math.min(100, this.interventionRisk + 2);
      const message = `El HCD rechazó rezonificar (${x}, ${y}) de ${fromMeta.code} a ${toMeta.code} (${proj.votesFor}/16 votos, requiere 9).`;
      this.logEvent('warning', 'Rezonificación COUT Rechazada en HCD', message);
      return {
        ok: false,
        rejected: true,
        votesFor: proj.votesFor,
        votesAgainst: proj.votesAgainst,
        message
      };
    }

    this.treasury -= proj.cost;
    const cell = this.grid[y][x];
    cell.coutZone = targetZone;
    this.cout.rezoningsApproved += 1;
    this.cout.rezoningHistory.unshift({
      x,
      y,
      fromZone: proj.fromZone,
      targetZone,
      month: this.month,
      year: this.year
    });

    const hadViolationBefore =
      this.playerStructures.some((s) => s.x === x && s.y === y && s.coutViolation) ||
      this.synergyProjects.some((p) => p.active && p.gridCoords?.x === x && p.gridCoords?.y === y && p.coutViolation);

    this._recheckCoutComplianceAt(x, y);

    const hasViolationAfter =
      this.playerStructures.some((s) => s.x === x && s.y === y && s.coutViolation) ||
      this.synergyProjects.some((p) => p.active && p.gridCoords?.x === x && p.gridCoords?.y === y && p.coutViolation);

    const regularized = hadViolationBefore && !hasViolationAfter;
    if (regularized) {
      this.interventionRisk = Math.max(0, this.interventionRisk - 4);
    }

    // Repercusión política leve por cambio de uso del suelo
    if (targetZone === 'PA') {
      const grem = this.council.blocs.find((b) => b.id === 'gremial_ambiental');
      if (grem) grem.support = Math.min(100, grem.support + 5);
    } else if (proj.fromZone === 'PA') {
      const grem = this.council.blocs.find((b) => b.id === 'gremial_ambiental');
      if (grem) grem.support = Math.max(5, grem.support - 8);
    } else if (targetZone === 'IE' || targetZone === 'ZP') {
      const opo = this.council.blocs.find((b) => b.id === 'oposicion_productiva');
      if (opo) opo.support = Math.min(100, opo.support + 4);
    }

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
    this.logEvent(
      'success',
      `HCD Aprobó Rezonificación COUT (${x}, ${y})`,
      `Parcela pasó de ${fromMeta.name} (${fromMeta.code}) a ${toMeta.name} (${toMeta.code}) por ${proj.votesFor}/16 votos.${regularized ? ' Se regularizó la excepción COUT existente (-4% riesgo).' : ''}`
    );

    return {
      ok: true,
      passed: true,
      fromZone: proj.fromZone,
      targetZone,
      votesFor: proj.votesFor,
      votesAgainst: proj.votesAgainst,
      regularized
    };
  }

  logEvent(type, title, text) {
    this.eventLog.unshift({
      month: this.month,
      year: this.year,
      type,
      title,
      text
    });
    if (this.eventLog.length > 40) {
      this.eventLog.pop();
    }
  }
}


// --- src/render/spriteAtlas.js ---
// Atlas de sprites isométricos procedurales pre-renderizados (64x64 px, ancla base en x=32, y=52)

class SpriteAtlas {
  constructor() {
    this.size = 64;
    this.anchorX = 32;
    this.anchorY = 52;
    this.cache = new Map();

    if (typeof document !== 'undefined') {
      this.buildAll();
    }
  }

  createSpriteCanvas(drawFn) {
    const canvas = document.createElement('canvas');
    canvas.width = this.size;
    canvas.height = this.size;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, this.anchorX, this.anchorY);
    return canvas;
  }

  isoBox(ctx, cx, cy, w, h, topC, leftC, rightC, strokeC = 'rgba(15,23,42,0.45)') {
    const hw = w / 2;
    const hh = w / 4;

    // Techo
    ctx.beginPath();
    ctx.moveTo(cx, cy - h - hh);
    ctx.lineTo(cx + hw, cy - h);
    ctx.lineTo(cx, cy - h + hh);
    ctx.lineTo(cx - hw, cy - h);
    ctx.closePath();
    ctx.fillStyle = topC;
    ctx.fill();
    if (strokeC) {
      ctx.strokeStyle = strokeC;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Pared izquierda
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - h);
    ctx.lineTo(cx, cy - h + hh);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.fillStyle = leftC;
    ctx.fill();
    if (strokeC) ctx.stroke();

    // Pared derecha
    ctx.beginPath();
    ctx.moveTo(cx, cy - h + hh);
    ctx.lineTo(cx + hw, cy - h);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.closePath();
    ctx.fillStyle = rightC;
    ctx.fill();
    if (strokeC) ctx.stroke();
  }

  gabledRoof(ctx, cx, cy, w, baseH, ridgeH, leftSlopeC, rightSlopeC) {
    const hw = w / 2;
    const hh = w / 4;
    // Cumbrera alineada de arriba-izquierda a abajo-derecha
    const r1x = cx - hw * 0.5;
    const r1y = cy - baseH - hh * 0.5 - ridgeH;
    const r2x = cx + hw * 0.5;
    const r2y = cy - baseH + hh * 0.5 - ridgeH;

    // Faldón izquierdo
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - baseH);
    ctx.lineTo(cx, cy - baseH + hh);
    ctx.lineTo(r2x, r2y);
    ctx.lineTo(r1x, r1y);
    ctx.closePath();
    ctx.fillStyle = leftSlopeC;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Faldón derecho / hastial frontal
    ctx.beginPath();
    ctx.moveTo(cx, cy - baseH + hh);
    ctx.lineTo(cx + hw, cy - baseH);
    ctx.lineTo(r2x, r2y);
    ctx.closePath();
    ctx.fillStyle = rightSlopeC;
    ctx.fill();
    ctx.stroke();

    // Faldón trasero derecho
    ctx.beginPath();
    ctx.moveTo(cx, cy - baseH - hh);
    ctx.lineTo(cx + hw, cy - baseH);
    ctx.lineTo(r2x, r2y);
    ctx.lineTo(r1x, r1y);
    ctx.closePath();
    ctx.fillStyle = rightSlopeC;
    ctx.fill();
    ctx.stroke();
  }

  cylinder(ctx, cx, cy, rx, h, topC, bodyLeftC, bodyRightC) {
    const ry = rx * 0.52;
    const grad = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
    grad.addColorStop(0, bodyLeftC);
    grad.addColorStop(0.55, bodyLeftC);
    grad.addColorStop(1, bodyRightC);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(cx - rx, cy - h);
    ctx.lineTo(cx + rx, cy - h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx, cy - h, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = topC;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  tree(ctx, cx, cy, crownR = 4.5, trunkH = 4, color = '#16a34a') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - 1, cy - trunkH, 2, trunkH + 1);
    ctx.beginPath();
    ctx.arc(cx, cy - trunkH - crownR * 0.55, crownR, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - crownR * 0.25, cy - trunkH - crownR * 0.75, crownR * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
  }

  buildAll() {
    // 1. Planta General Savio (Ternium): 2 altos hornos oscuros + pasarela + nave roja + 2 chimeneas
    this.cache.set(
      'ternium_plant',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx + 6, cy + 2, 22, 11, '#ef4444', '#b91c1c', '#7f1d1d');
        this.cylinder(ctx, cx - 10, cy - 3, 5.5, 22, '#94a3b8', '#475569', '#1e293b');
        this.cylinder(ctx, cx - 1, cy - 7, 5.5, 25, '#cbd5e1', '#64748b', '#334155');
        // Pasarela superior
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 22);
        ctx.lineTo(cx + 2, cy - 28);
        ctx.stroke();
        // Dos chimeneas
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx + 9, cy - 33, 3.2, 20);
        ctx.fillRect(cx + 14, cy - 29, 2.8, 17);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx + 9, cy - 33, 3.2, 3);
      })
    );

    // 2. Parque Industrial COMIRSA: 2 naves celeste/acero + torre 500 kV
    this.cache.set(
      'comirsa_park',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 7, cy - 1, 18, 10, '#cbd5e1', '#64748b', '#475569');
        this.gabledRoof(ctx, cx - 7, cy - 1, 18, 10, 4, '#38bdf8', '#0284c7');
        this.isoBox(ctx, cx + 8, cy + 4, 18, 9, '#cbd5e1', '#94a3b8', '#64748b');
        this.gabledRoof(ctx, cx + 8, cy + 4, 18, 9, 4, '#60a5fa', '#2563eb');
        // Torre eléctrica 500 kV
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 14);
        ctx.lineTo(cx - 12, cy - 32);
        ctx.lineTo(cx - 10, cy - 14);
        ctx.moveTo(cx - 17, cy - 27);
        ctx.lineTo(cx - 7, cy - 27);
        ctx.stroke();
      })
    );

    // 3. Complejo Portuario Bunge: 4 silos blancos + pasarela + brazo portuario
    this.cache.set(
      'bunge_port',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 2, 28, 4, '#38bdf8', '#0284c7', '#0369a1');
        const silos = [
          [cx - 9, cy - 2],
          [cx - 3, cy - 5],
          [cx + 3, cy - 2],
          [cx + 9, cy - 5]
        ];
        for (const [sx, sy] of silos) {
          this.cylinder(ctx, sx, sy, 3.8, 19, '#f8fafc', '#e2e8f0', '#94a3b8');
        }
        // Pasarela superior + brazo de embarque
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 23);
        ctx.lineTo(cx + 10, cy - 26);
        ctx.lineTo(cx + 16, cy - 16);
        ctx.stroke();
      })
    );

    // 4. Planta Fiplasto: nave con techo chapa, estiba de troncos y chimenea blanca
    this.cache.set(
      'fiplasto_mill',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 3, cy + 1, 22, 11, '#cbd5e1', '#94a3b8', '#64748b');
        this.gabledRoof(ctx, cx - 3, cy + 1, 22, 11, 5, '#e2e8f0', '#94a3b8');
        // Estiba de troncos de eucalipto
        ctx.fillStyle = '#92400e';
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(cx + 9, cy + 2 - i * 2.5, 9, 2);
        }
        // Chimenea blanca
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(cx - 10, cy - 30, 3.5, 19);
      })
    );

    // 5. Hospital José María Gomendio: edificio blanco en L con cruz roja
    this.cache.set(
      'hospital_gomendio',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 4, cy - 1, 20, 12, '#f8fafc', '#e2e8f0', '#cbd5e1');
        this.isoBox(ctx, cx + 6, cy + 4, 14, 10, '#ffffff', '#e2e8f0', '#cbd5e1');
        // Cruz roja en techo
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx - 6, cy - 16, 4.5, 1.8);
        ctx.fillRect(cx - 4.7, cy - 17.5, 1.8, 4.5);
        // Franja de ingreso ambulancias
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx + 3, cy + 2, 5, 2);
      })
    );

    // 6. Frigorífico ArreBeef + ArreBeef Energía (biodigestor domo verde)
    this.cache.set(
      'arrebeef_plant',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 5, cy + 1, 22, 11, '#f8fafc', '#cbd5e1', '#94a3b8');
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(cx - 12, cy - 6, 10, 2);
        // Domo verde del megabiodigestor
        ctx.beginPath();
        ctx.arc(cx + 10, cy + 1, 7.5, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = '#16a34a';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + 10, cy + 1, 7.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e';
        ctx.fill();
      })
    );

    // 7. Cooperativa Agrícola (ACA) y AFA: 3 silos cónicos plateados + galpón
    this.cache.set(
      'cooperativa_silos',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 6, cy + 3, 18, 9, '#22c55e', '#e2e8f0', '#cbd5e1');
        const positions = [
          [cx + 6, cy - 2],
          [cx + 12, cy + 1],
          [cx + 1, cy - 5]
        ];
        for (const [sx, sy] of positions) {
          this.cylinder(ctx, sx, sy, 3.6, 15, '#e2e8f0', '#cbd5e1', '#64748b');
        }
      })
    );

    // 8. Estación Ferroviaria clásica (ladrillo + techo teja rojo + andén)
    this.cache.set(
      'train_station',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 3, 24, 3, '#cbd5e1', '#94a3b8', '#64748b');
        this.isoBox(ctx, cx, cy, 18, 9, '#f8fafc', '#b45309', '#92400e');
        this.gabledRoof(ctx, cx, cy, 19, 9, 4.5, '#dc2626', '#991b1b');
      })
    );

    // 9. Paraje Rural / Escuela de Campo
    this.cache.set(
      'paraje_rural',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 2, cy + 1, 14, 7, '#f8fafc', '#f1f5f9', '#cbd5e1');
        this.gabledRoof(ctx, cx - 2, cy + 1, 15, 7, 3.5, '#d97706', '#b45309');
        this.tree(ctx, cx + 9, cy + 2, 4, 4, '#15803d');
      })
    );

    // 10. Planta de Sinergia Industrial / Tecnológica
    this.cache.set(
      'synergy_plant',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 1, 22, 12, '#22d3ee', '#0891b2', '#0e7490');
        // Paneles solares en el techo
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(cx - 5, cy - 15, 10, 4);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(cx - 5, cy - 15, 10, 4);
      })
    );

    // 11. Campus Data Center Regional 500 kV
    this.cache.set(
      'synergy_datacenter',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 2, cy + 1, 24, 13, '#f8fafc', '#cbd5e1', '#94a3b8');
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(cx - 10, cy - 7, 8, 2.2);
        ctx.fillRect(cx - 10, cy - 3, 8, 2.2);
        // Unidades chiller en techo + torre enlace
        this.isoBox(ctx, cx - 4, cy - 12, 7, 3, '#22d3ee', '#0284c7', '#0369a1');
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy - 10);
        ctx.lineTo(cx + 8, cy - 26);
        ctx.stroke();
      })
    );

    // 12. Construcciones directas del jugador (Opción A)
    this.cache.set(
      'zone_residencial',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 5, cy, 11, 7, '#fef3c7', '#fde68a', '#fcd34d');
        this.gabledRoof(ctx, cx - 5, cy, 12, 7, 3.5, '#ea580c', '#c2410c');
        this.isoBox(ctx, cx + 6, cy + 3, 11, 8, '#fffbeb', '#fef3c7', '#fde68a');
        this.gabledRoof(ctx, cx + 6, cy + 3, 12, 8, 3.5, '#dc2626', '#991b1b');
        this.tree(ctx, cx - 1, cy + 5, 3, 3, '#22c55e');
      })
    );

    this.cache.set(
      'zone_comercial',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 1, 18, 14, '#7dd3fc', '#0284c7', '#0369a1');
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(cx - 6, cy - 10, 5, 2.2);
        ctx.fillRect(cx - 6, cy - 6, 5, 2.2);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx + 1, cy - 13, 6, 2);
      })
    );

    this.cache.set(
      'zone_industrial_cat1',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 1, 18, 9, '#7dd3fc', '#0284c7', '#0369a1');
        this.gabledRoof(ctx, cx, cy + 1, 18, 9, 2.6, '#e2e8f0', '#94a3b8');
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 5, cy - 6, 4, 2);
      })
    );

    this.cache.set(
      'zone_industrial',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 1, cy + 1, 20, 11, '#fbbf24', '#d97706', '#92400e');
        this.gabledRoof(ctx, cx - 1, cy + 1, 20, 11, 3.5, '#94a3b8', '#64748b');
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(cx + 6, cy - 23, 2.8, 12);
      })
    );

    this.cache.set(
      'zone_industrial_cat3',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 2, cy + 1, 22, 12, '#f87171', '#b91c1c', '#7f1d1d');
        this.cylinder(ctx, cx + 8, cy + 1, 4.2, 11, '#e2e8f0', '#94a3b8', '#64748b');
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - 7, cy - 26, 2.8, 14);
        ctx.fillRect(cx - 1, cy - 28, 2.8, 16);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx - 7, cy - 24, 2.8, 2);
        ctx.fillRect(cx - 1, cy - 26, 2.8, 2);
      })
    );

    this.cache.set(
      'infra_muelle_logistico',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 2, 24, 5, '#38bdf8', '#0284c7', '#0369a1');
        // Contenedores
        this.isoBox(ctx, cx - 5, cy - 2, 8, 5, '#ef4444', '#dc2626', '#991b1b');
        // Grúa pórtico amarilla
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + 3, cy - 2);
        ctx.lineTo(cx + 3, cy - 20);
        ctx.lineTo(cx + 14, cy - 16);
        ctx.stroke();
      })
    );

    this.cache.set(
      'srv_caps_escuela',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 1, 18, 10, '#f8fafc', '#e2e8f0', '#cbd5e1');
        this.gabledRoof(ctx, cx, cy + 1, 19, 10, 3, '#ef4444', '#b91c1c');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 2, cy - 14, 4, 1.6);
      })
    );

    this.cache.set(
      'srv_reserva_parque',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.tree(ctx, cx - 7, cy, 4.2, 4, '#22c55e');
        this.tree(ctx, cx + 6, cy + 1, 4.6, 5, '#16a34a');
        this.tree(ctx, cx, cy + 4, 4.0, 4, '#15803d');
        this.tree(ctx, cx - 1, cy - 3, 3.8, 4, '#4ade80');
        this.tree(ctx, cx + 7, cy - 3, 3.6, 3.5, '#166534');
      })
    );

    // 13. Manzanas urbanas base (3 variantes)
    this.cache.set(
      'urban_0',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 4, cy, 10, 7, '#e2e8f0', '#cbd5e1', '#94a3b8');
        this.gabledRoof(ctx, cx - 4, cy, 11, 7, 2.8, '#b45309', '#92400e');
        this.isoBox(ctx, cx + 5, cy + 3, 9, 10, '#cbd5e1', '#94a3b8', '#64748b');
      })
    );
    this.cache.set(
      'urban_1',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx, cy + 1, 13, 12, '#f1f5f9', '#94a3b8', '#64748b');
        this.tree(ctx, cx - 7, cy + 3, 3.2, 3, '#16a34a');
      })
    );
    this.cache.set(
      'urban_2',
      this.createSpriteCanvas((ctx, cx, cy) => {
        this.isoBox(ctx, cx - 3, cy + 1, 11, 6, '#fef3c7', '#e2e8f0', '#94a3b8');
        this.gabledRoof(ctx, cx - 3, cy + 1, 12, 6, 3, '#dc2626', '#991b1b');
        this.tree(ctx, cx + 6, cy + 2, 3.5, 3, '#22c55e');
      })
    );
  }

  getSprite(key) {
    if (!key) return null;
    return this.cache.get(key) || null;
  }

  resolveCellSpriteKey(cell) {
    if (cell.synergyId) {
      return cell.synergyId === 'syn_datacenter_500kv'
        ? 'synergy_datacenter'
        : 'synergy_plant';
    }
    if (cell.playerBuilt && cell.playerToolId) {
      return cell.playerToolId;
    }
    if (cell.building) {
      const b = cell.building;
      if (b.includes('Ternium')) return 'ternium_plant';
      if (b.includes('COMIRSA')) return 'comirsa_park';
      if (b.includes('Bunge')) return 'bunge_port';
      if (b.includes('Fiplasto')) return 'fiplasto_mill';
      if (b.includes('Hospital')) return 'hospital_gomendio';
      if (b.includes('ArreBeef')) return 'arrebeef_plant';
      if (b.includes('Cooperativa')) return 'cooperativa_silos';
      if (b.includes('Estación')) return 'train_station';
      if (cell.nodeKind === 'paraje') return 'paraje_rural';
    }
    if (cell.nodeKind === 'localidad') {
      const idx = (cell.x * 3 + cell.y * 5) % 3;
      return `urban_${idx}`;
    }
    return null;
  }
}


// --- src/render/isometricRenderer.js ---



class IsometricRenderer {
  constructor(canvas, simulation, onSelectNode, onCellAction = null, onCancelTool = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sim = simulation;
    this.onSelectNode = onSelectNode;
    this.onCellAction = onCellAction;
    this.onCancelTool = onCancelTool;
    this.spriteAtlas = new SpriteAtlas();

    // Dimensiones base de celda isométrica ajustadas para grilla 56x56 (3.136 celdas)
    this.tileW = 24;
    this.tileH = 12;
    this.elevationScale = 6;

    // Cámara (pan y zoom)
    this.camera = {
      x: 0,
      y: 55,
      zoom: 1.05
    };

    this.hoveredCell = null;
    this.selectedCell = { x: 22, y: 12 };
    this.selectedNodeId = 'ramallo';
    this.overlayMode = 'territorio'; // 'territorio' | 'sinergias' | 'vial_ambiental'
    this.trafficMode = 'etiquetas'; // 'etiquetas' | 'iconos' | 'oculto'
    this.labelMode = 'compactas'; // 'compactas' | 'hover' | 'ocultas'
    this.weatherEffectsEnabled = true;
    this.activeTool = 'inspect';
    this.pendingSynergyId = null;

    // Flujos animados que siguen polilíneas exactas sobre rutas, vías y río
    this.particles = this.initFlowParticles();
    this.initAtmosphereParticles();
    this.animTime = 0;

    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.pointerMoved = false;

    this.bindEvents();
    this.resize();
  }

  initAtmosphereParticles() {
    this.rainDrops = Array.from({ length: 75 }, (_, i) => ({
      x: ((i * 137) % 1000) / 1000,
      y: ((i * 293) % 1000) / 1000,
      speed: 0.014 + (i % 5) * 0.003,
      len: 12 + (i % 4) * 4,
      alpha: 0.25 + (i % 3) * 0.1
    }));

    this.smokeBanks = Array.from({ length: 9 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: 0.12 + ((i * 173) % 70) / 100,
      r: 75 + (i % 4) * 28,
      speed: 0.00045 + (i % 3) * 0.00018,
      alpha: 0.11 + (i % 3) * 0.03
    }));

    this.chimneySmoke = Array.from({ length: 18 }, (_, i) => ({
      phase: (i * 0.17) % 1,
      speed: 0.006 + (i % 3) * 0.002,
      slot: i % 3
    }));
  }

  setActiveTool(toolId, synergyId = null) {
    this.activeTool = toolId || 'inspect';
    this.pendingSynergyId = synergyId;
    this.canvas.style.cursor = this.activeTool === 'inspect' ? 'grab' : 'crosshair';
  }

  initFlowParticles() {
    return FLOW_ROUTES.map((route) => {
      const segments = [];
      let totalLength = 0;
      for (let i = 0; i < route.waypoints.length - 1; i++) {
        const a = route.waypoints[i];
        const b = route.waypoints[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        segments.push({ a, b, len, startDist: totalLength });
        totalLength += len;
      }
      return {
        ...route,
        t: route.startT || 0,
        segments,
        totalLength
      };
    });
  }

  samplePolyline(particle, t) {
    const targetDist = t * particle.totalLength;
    for (const seg of particle.segments) {
      if (targetDist <= seg.startDist + seg.len || seg === particle.segments[particle.segments.length - 1]) {
        const localT = seg.len > 0 ? Math.max(0, Math.min(1, (targetDist - seg.startDist) / seg.len)) : 0;
        return {
          x: seg.a.x + (seg.b.x - seg.a.x) * localT,
          y: seg.a.y + (seg.b.y - seg.a.y) * localT,
          dx: seg.b.x - seg.a.x,
          dy: seg.b.y - seg.a.y
        };
      }
    }
    const last = particle.waypoints[particle.waypoints.length - 1];
    return { x: last.x, y: last.y, dx: 1, dy: 0 };
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this._resizeObserver.observe(this.canvas.parentElement);
    }

    this.canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.pointerMoved = false;
      this.dragStart = { x: e.clientX - this.camera.x, y: e.clientY - this.camera.y };
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      if (this.isDragging) {
        const dx = e.clientX - this.dragStart.x - this.camera.x;
        const dy = e.clientY - this.dragStart.y - this.camera.y;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          this.pointerMoved = true;
        }
        this.camera.x = e.clientX - this.dragStart.x;
        this.camera.y = e.clientY - this.dragStart.y;
        return;
      }

      this.hoveredCell = this.screenToGrid(mx, my);
    });

    this.canvas.addEventListener('click', (e) => {
      if (this.pointerMoved) return;
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const cell = this.screenToGrid(mx, my);
      if (!cell) return;

      if (this.activeTool !== 'inspect') {
        if (this.onCellAction) {
          this.onCellAction(cell, this.activeTool, this.pendingSynergyId);
        }
        return;
      }

      if (cell.nodeId) {
        this.selectedNodeId = cell.nodeId;
        this.selectedCell = { x: cell.x, y: cell.y };
        if (this.onSelectNode) this.onSelectNode(cell.nodeId, cell);
      } else {
        // Buscar el nodo más cercano si hizo clic cerca de una etiqueta o sobre parcela rural/COUT
        const nearest = this.findNearestNode(cell.x, cell.y);
        if (cell.coutZone) {
          this.selectedCell = { x: cell.x, y: cell.y };
          if (nearest && nearest.dist <= 8.0) {
            this.selectedNodeId = nearest.id;
          }
          if (this.onSelectNode) this.onSelectNode(this.selectedNodeId, cell);
        } else if (nearest && nearest.dist <= 4.0) {
          this.selectedNodeId = nearest.id;
          this.selectedCell = { x: cell.x, y: cell.y };
          if (this.onSelectNode) this.onSelectNode(nearest.id, cell);
        }
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (this.activeTool !== 'inspect') {
        e.preventDefault();
        this.setActiveTool('inspect', null);
        if (this.onCancelTool) this.onCancelTool();
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        this.setZoom(this.camera.zoom * factor);
      },
      { passive: false }
    );
  }

  setZoom(newZoom) {
    this.camera.zoom = Math.max(0.55, Math.min(2.8, newZoom));
  }

  centerCamera() {
    if (!this.canvas.width || !this.canvas.height) return;
    const mapW = GRID_SIZE * this.tileW;
    const mapH = GRID_SIZE * this.tileH;
    const fitZoom = Math.min(
      (this.canvas.width * 0.94) / mapW,
      (this.canvas.height * 0.94) / mapH
    );
    this.camera.zoom = Math.max(0.55, Math.min(2.8, fitZoom));
    this.camera.x = this.canvas.width * 0.5;
    const renderedH = mapH * this.camera.zoom;
    this.camera.y = Math.max(18, (this.canvas.height - renderedH) * 0.5);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w <= 0 || h <= 0) return;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.camera.x === 0) {
      this.centerCamera();
    }
    this.render();
  }

  gridToScreen(gx, gy, elevation = 0) {
    const tw = this.tileW * this.camera.zoom;
    const th = this.tileH * this.camera.zoom;
    const elev = elevation * this.elevationScale * this.camera.zoom;

    const sx = this.camera.x + (gx - gy) * (tw / 2);
    const sy = this.camera.y + (gx + gy) * (th / 2) - elev;
    return { x: sx, y: sy };
  }

  // Inversión algebraica O(1) con búsqueda de radio 3 para 3.136 celdas
  screenToGrid(sx, sy) {
    const tw = this.tileW * this.camera.zoom;
    const th = this.tileH * this.camera.zoom;
    const dx = (sx - this.camera.x) / (tw / 2);
    const dy = (sy - this.camera.y - 6 * this.camera.zoom) / (th / 2);

    const approxX = Math.round((dx + dy) / 2);
    const approxY = Math.round((dy - dx) / 2);

    let bestCell = null;
    let bestDist = Infinity;
    const threshold = 16 * this.camera.zoom;

    const minX = Math.max(0, approxX - 3);
    const maxX = Math.min(GRID_SIZE - 1, approxX + 3);
    const minY = Math.max(0, approxY - 3);
    const maxY = Math.min(GRID_SIZE - 1, approxY + 3);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const cell = this.sim.grid[y][x];
        const pt = this.gridToScreen(x, y, cell.elevation);
        const dist = Math.hypot(sx - pt.x, sy - (pt.y + 6 * this.camera.zoom));
        if (dist < threshold && dist < bestDist) {
          bestDist = dist;
          bestCell = cell;
        }
      }
    }
    return bestCell;
  }

  findNearestNode(gx, gy) {
    const allNodes = [
      ...this.sim.localities,
      ...this.sim.parajes,
      ...this.sim.neighbors
    ];
    let best = null;
    let bestDist = Infinity;
    for (const n of allNodes) {
      const d = Math.hypot(gx - n.coords.x, gy - n.coords.y);
      if (d < bestDist) {
        bestDist = d;
        best = { id: n.id, dist: d };
      }
    }
    return best;
  }

  getTilePalette(cell) {
    if (this.overlayMode === 'cout') {
      if (cell.coutZone && COUT_ZONES[cell.coutZone]) {
        return COUT_ZONES[cell.coutZone].palette;
      }
      if (cell.type === TILE_TYPES.NEIGHBOR_LAND) {
        return { top: '#1e293b', left: '#0f172a', right: '#020617' };
      }
    }

    if (this.overlayMode === 'vial_ambiental') {
      if (cell.type === TILE_TYPES.WETLAND) {
        return { top: '#10b981', left: '#059669', right: '#047857' };
      }
      if (cell.road) {
        return { top: '#f59e0b', left: '#d97706', right: '#b45309' };
      }
    }

    switch (cell.type) {
      case TILE_TYPES.RIVER:
        return { top: '#1d4ed8', left: '#1e40af', right: '#1e3a8a' };
      case TILE_TYPES.ISLAND:
        return { top: '#15803d', left: '#166534', right: '#14532d' };
      case TILE_TYPES.CREEK:
        return { top: '#0284c7', left: '#0369a1', right: '#075985' };
      case TILE_TYPES.WETLAND:
        return { top: '#0d9488', left: '#0f766e', right: '#115e59' };
      case TILE_TYPES.BARRANCA:
        return { top: '#65a30d', left: '#854d0e', right: '#713f12' };
      case TILE_TYPES.URBAN:
        return { top: '#64748b', left: '#475569', right: '#334155' };
      case TILE_TYPES.INDUSTRIAL:
        return { top: '#dc2626', left: '#991b1b', right: '#7f1d1d' };
      case TILE_TYPES.PORT:
        return { top: '#0ea5e9', left: '#0284c7', right: '#0369a1' };
      case TILE_TYPES.NEIGHBOR_LAND:
        return { top: '#3f6212', left: '#365314', right: '#1a2e05' };
      case TILE_TYPES.PAMPA:
      default: {
        const season = this.sim.weather ? this.sim.weather.season : 'Verano';
        const isEven = (cell.x + cell.y) % 2 === 0;
        if (season === 'Otoño') {
          return isEven
            ? { top: '#6b7f1e', left: '#4d5b13', right: '#3f4b0f' }
            : { top: '#848b24', left: '#4d5b13', right: '#3f4b0f' };
        }
        if (season === 'Invierno') {
          return isEven
            ? { top: '#3f6820', left: '#2f4d18', right: '#253f12' }
            : { top: '#497426', left: '#2f4d18', right: '#253f12' };
        }
        if (season === 'Primavera') {
          return isEven
            ? { top: '#4f8a18', left: '#396610', right: '#2c500b' }
            : { top: '#5d9e1f', left: '#396610', right: '#2c500b' };
        }
        return isEven
          ? { top: '#4d7c0f', left: '#3f6212', right: '#365314' }
          : { top: '#5c8f16', left: '#3f6212', right: '#365314' };
      }
    }
  }

  drawIsometricTile(cell) {
    const ctx = this.ctx;
    const tw = this.tileW * this.camera.zoom;
    const th = this.tileH * this.camera.zoom;
    const depth = (cell.elevation * this.elevationScale + 3) * this.camera.zoom;
    const center = this.gridToScreen(cell.x, cell.y, cell.elevation);

    const palette = this.getTilePalette(cell);

    const pTop = { x: center.x, y: center.y };
    const pRight = { x: center.x + tw / 2, y: center.y + th / 2 };
    const pBottom = { x: center.x, y: center.y + th };
    const pLeft = { x: center.x - tw / 2, y: center.y + th / 2 };

    // Cara superior del diamante
    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(pLeft.x, pLeft.y);
    ctx.closePath();
    ctx.fillStyle = palette.top;
    ctx.fill();

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // Cara lateral izquierda
    ctx.beginPath();
    ctx.moveTo(pLeft.x, pLeft.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(pBottom.x, pBottom.y + depth);
    ctx.lineTo(pLeft.x, pLeft.y + depth);
    ctx.closePath();
    ctx.fillStyle = palette.left;
    ctx.fill();

    // Cara lateral derecha
    ctx.beginPath();
    ctx.moveTo(pBottom.x, pBottom.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pRight.x, pRight.y + depth);
    ctx.lineTo(pBottom.x, pBottom.y + depth);
    ctx.closePath();
    ctx.fillStyle = palette.right;
    ctx.fill();

    // Brillo animado del Paraná, bancos de arena en bajante e inundación en crecida
    const erNode = this.sim.neighbors ? this.sim.neighbors.find((n) => n.id === 'entre_rios') : null;
    const riverMeters = erNode && erNode.metrics ? erNode.metrics.riverLevelMeters : 3.1;
    const activeHazardId = this.sim.climate && this.sim.climate.activeHazard ? this.sim.climate.activeHazard.id : null;

    if (cell.type === TILE_TYPES.RIVER) {
      const waveAlpha = (riverMeters >= 3.5 ? 0.14 : 0.08) + 0.09 * Math.sin(this.animTime * 2 + cell.x * 0.7 + cell.y * 0.4);
      ctx.beginPath();
      ctx.moveTo(pLeft.x + tw * 0.25, pLeft.y);
      ctx.lineTo(pRight.x - tw * 0.25, pRight.y);
      ctx.strokeStyle = riverMeters >= 4.0
        ? `rgba(125, 211, 252, ${waveAlpha.toFixed(2)})`
        : `rgba(186, 230, 253, ${waveAlpha.toFixed(2)})`;
      ctx.lineWidth = (riverMeters >= 3.5 ? 1.5 : 1.2) * this.camera.zoom;
      ctx.stroke();

      if (
        riverMeters < 1.8 &&
        (cell.x + cell.y) % 4 === 0
      ) {
        ctx.beginPath();
        ctx.ellipse(
          center.x,
          center.y + th * 0.55,
          tw * 0.16,
          th * 0.16,
          0,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = '#d6b272';
        ctx.fill();
      }
    }

    // Agua del Paraná invadiendo Islas de las Lechiguanas y playas/barrancas de Ramallo en Alerta/Evacuación
    if (riverMeters >= 3.5 && (cell.type === TILE_TYPES.ISLAND || cell.type === TILE_TYPES.BARRANCA)) {
      const isEvac = riverMeters >= 4.0;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.closePath();
      ctx.fillStyle =
        cell.type === TILE_TYPES.ISLAND
          ? isEvac
            ? 'rgba(29, 78, 216, 0.58)'
            : 'rgba(29, 78, 216, 0.34)'
          : isEvac
            ? 'rgba(37, 99, 235, 0.62)'
            : 'rgba(37, 99, 235, 0.36)';
      ctx.fill();
    }

    // Charcos de anegamiento rural en campos bajos cuando ocurre exceso hídrico de El Niño
    if (
      activeHazardId === 'anegamiento_rural' &&
      cell.type === TILE_TYPES.PAMPA &&
      !cell.building &&
      !cell.playerBuilt &&
      (cell.x * 5 + cell.y * 3) % 7 === 0
    ) {
      ctx.beginPath();
      ctx.ellipse(
        center.x,
        center.y + th * 0.5,
        tw * 0.22,
        th * 0.22,
        0,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.fill();
    }

    // Surcos agrícolas sutiles en pampa libre cuando hay zoom
    if (
      cell.type === TILE_TYPES.PAMPA &&
      this.camera.zoom >= 0.85 &&
      !cell.building &&
      !cell.playerBuilt &&
      !cell.road &&
      !cell.rail &&
      (cell.x + cell.y) % 3 === 0
    ) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 0.8 * this.camera.zoom;
      ctx.beginPath();
      ctx.moveTo(pLeft.x + tw * 0.28, pLeft.y - th * 0.08);
      ctx.lineTo(pRight.x - tw * 0.28, pRight.y + th * 0.08);
      ctx.moveTo(pLeft.x + tw * 0.34, pLeft.y + th * 0.06);
      ctx.lineTo(pRight.x - tw * 0.22, pRight.y + th * 0.22);
      ctx.stroke();
    }

    // Vegetación ribereña en Islas de las Lechiguanas y humedal El Tonelero
    if (
      (cell.type === TILE_TYPES.ISLAND || cell.type === TILE_TYPES.WETLAND) &&
      !cell.building &&
      !cell.playerBuilt &&
      (cell.x * 7 + cell.y * 11) % 3 === 0
    ) {
      const z = this.camera.zoom;
      ctx.fillStyle = cell.type === TILE_TYPES.WETLAND ? '#0f766e' : '#166534';
      ctx.beginPath();
      ctx.arc(center.x - 2 * z, center.y + th * 0.35, 2.3 * z, 0, Math.PI * 2);
      ctx.arc(center.x + 2.2 * z, center.y + th * 0.48, 1.9 * z, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arroyo Las Hermanas (interior)
    if (cell.creek && cell.type !== TILE_TYPES.CREEK) {
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y + th * 0.25);
      ctx.lineTo(pBottom.x, pBottom.y - th * 0.25);
      const isSwollen = activeHazardId === 'sudestada_arroyos' || activeHazardId === 'anegamiento_rural';
      ctx.strokeStyle = isSwollen ? '#7dd3fc' : '#38bdf8';
      ctx.lineWidth = (isSwollen ? 3.2 : 2.2) * this.camera.zoom;
      ctx.stroke();
    }

    // Límite catastral (Arroyo Ramallo / Pergamino / Recto El Paraíso–Gobernador Castro)
    if (cell.borderLine) {
      ctx.save();
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6 * this.camera.zoom;
      ctx.stroke();
      ctx.restore();
    }

    // Dibujar Rutas (RN 9, RP 51 y Caminos/Puentes del jugador)
    if (cell.road) {
      const isRN9 = cell.road.includes('RN 9');
      const isPlayerBridge = cell.playerRoad && cell.type === TILE_TYPES.CREEK;
      ctx.beginPath();
      ctx.moveTo(pLeft.x + tw * 0.18, pLeft.y - th * 0.12);
      ctx.lineTo(pRight.x - tw * 0.18, pRight.y + th * 0.12);
      ctx.strokeStyle = isRN9 ? '#fbbf24' : isPlayerBridge ? '#f59e0b' : '#e2e8f0';
      ctx.lineWidth = (isRN9 ? 3.2 : isPlayerBridge ? 3.4 : 2.1) * this.camera.zoom;
      ctx.stroke();

      if (isPlayerBridge) {
        // Barandas de puente municipal sobre arroyo
        ctx.beginPath();
        ctx.moveTo(pLeft.x + tw * 0.18, pLeft.y - th * 0.12 - 2.4 * this.camera.zoom);
        ctx.lineTo(pRight.x - tw * 0.18, pRight.y + th * 0.12 - 2.4 * this.camera.zoom);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.1 * this.camera.zoom;
        ctx.stroke();
      }
    }

    // Dibujar Vías Férreas (Mitre y Belgrano)
    if (cell.rail) {
      const isBelgrano = cell.rail.includes('Belgrano');
      ctx.save();
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.moveTo(pLeft.x + tw * 0.22, pLeft.y);
      ctx.lineTo(pRight.x - tw * 0.22, pRight.y);
      ctx.strokeStyle = isBelgrano ? '#fb923c' : '#cbd5e1';
      ctx.lineWidth = 1.8 * this.camera.zoom;
      ctx.stroke();
      ctx.restore();
    }

    // Resaltar nodo seleccionado, parcela seleccionada, excepciones COUT o celda bajo el cursor
    if (cell.nodeId && cell.nodeId === this.selectedNodeId) {
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.closePath();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (
      this.overlayMode === 'cout' &&
      ((cell.playerBuilt && this.sim.playerStructures?.some((s) => s.x === cell.x && s.y === cell.y && s.coutViolation)) ||
        (cell.synergyId && this.sim.synergyProjects?.some((p) => p.active && p.gridCoords?.x === cell.x && p.gridCoords?.y === cell.y && p.coutViolation)))
    ) {
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.closePath();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    if (this.selectedCell && this.selectedCell.x === cell.x && this.selectedCell.y === cell.y) {
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.closePath();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }

    if (
      this.hoveredCell &&
      this.hoveredCell.x === cell.x &&
      this.hoveredCell.y === cell.y
    ) {
      let hoverFill = 'rgba(255, 255, 255, 0.32)';
      if (this.activeTool !== 'inspect') {
        const check = this.sim.canBuildAt(this.activeTool, cell.x, cell.y, this.pendingSynergyId);
        if (!check.valid) {
          hoverFill = 'rgba(239, 68, 68, 0.48)';
        } else if (check.coutCompliance && !check.coutCompliance.compliant) {
          hoverFill = 'rgba(245, 158, 11, 0.52)';
        } else {
          hoverFill = 'rgba(34, 197, 94, 0.45)';
        }
      }
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pBottom.x, pBottom.y);
      ctx.lineTo(pLeft.x, pLeft.y);
      ctx.closePath();
      ctx.fillStyle = hoverFill;
      ctx.fill();
    }

    // Dibujar edificios 3D isométricos sobre la celda
    if (cell.playerBuilt || cell.building || cell.type === TILE_TYPES.URBAN) {
      this.drawBuildingOnCell(cell, center);
    }
  }

  drawBuildingOnCell(cell, center) {
    const ctx = this.ctx;
    const z = this.camera.zoom;
    const th = this.tileH * z;

    const spriteKey = this.spriteAtlas.resolveCellSpriteKey(cell);
    const sprite = this.spriteAtlas.getSprite(spriteKey);
    if (sprite) {
      const drawSize = 40 * z;
      const anchorY = center.y + th * 0.85;
      const sx = center.x - drawSize / 2;
      const sy = anchorY - (this.spriteAtlas.anchorY / this.spriteAtlas.size) * drawSize;
      ctx.drawImage(sprite, sx, sy, drawSize, drawSize);
      return;
    }

    // Respaldo geométrico si no hay sprite cargado
    const bx = center.x;
    const by = center.y + 4 * z;
    if (cell.synergyId) {
      this.drawIsoBox(bx, by, 10 * z, 14 * z, '#06b6d4', '#0891b2', '#0e7490');
    } else if (cell.type === TILE_TYPES.INDUSTRIAL) {
      this.drawIsoBox(bx, by, 12 * z, 16 * z, '#f87171', '#dc2626', '#991b1b');
    } else if (cell.type === TILE_TYPES.PORT) {
      this.drawIsoBox(bx, by, 10 * z, 15 * z, '#38bdf8', '#0284c7', '#0369a1');
    } else if (cell.nodeKind === 'localidad') {
      const h = ((cell.x * 7 + cell.y * 13) % 6) + 6;
      this.drawIsoBox(bx, by, 9 * z, h * z, '#e2e8f0', '#94a3b8', '#64748b');
    } else if (cell.nodeKind === 'paraje') {
      this.drawIsoBox(bx, by, 7 * z, 7 * z, '#fef08a', '#ca8a04', '#a16207');
    }
  }

  drawIsoBox(x, y, width, height, topColor, leftColor, rightColor) {
    const ctx = this.ctx;
    const hw = width / 2;
    const hh = width / 4;

    // Techo
    ctx.beginPath();
    ctx.moveTo(x, y - height - hh);
    ctx.lineTo(x + hw, y - height);
    ctx.lineTo(x, y - height + hh);
    ctx.lineTo(x - hw, y - height);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();

    // Pared izquierda
    ctx.beginPath();
    ctx.moveTo(x - hw, y - height);
    ctx.lineTo(x, y - height + hh);
    ctx.lineTo(x, y + hh);
    ctx.lineTo(x - hw, y);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();

    // Pared derecha
    ctx.beginPath();
    ctx.moveTo(x, y - height + hh);
    ctx.lineTo(x + hw, y - height);
    ctx.lineTo(x + hw, y);
    ctx.lineTo(x, y + hh);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
  }

  drawSynergyArcs() {
    const ctx = this.ctx;
    const projectsToShow =
      this.overlayMode === 'sinergias'
        ? this.sim.synergyProjects
        : this.sim.synergyProjects.filter((s) => s.active);

    for (const proj of projectsToShow) {
      const fromPt = this.gridToScreen(proj.fromCoords.x, proj.fromCoords.y, 1.5);
      const toPt = this.gridToScreen(proj.toCoords.x, proj.toCoords.y, 1.5);
      const midX = (fromPt.x + toPt.x) / 2;
      const midY = Math.min(fromPt.y, toPt.y) - 42 * this.camera.zoom;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fromPt.x, fromPt.y);
      ctx.quadraticCurveTo(midX, midY, toPt.x, toPt.y);

      if (proj.active) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.6 * this.camera.zoom;
        ctx.setLineDash([8, 4]);
        ctx.lineDashOffset = -this.animTime * 25;
      } else {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.4 * this.camera.zoom;
        ctx.setLineDash([4, 4]);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  drawVehicleGlyph(pt, angle, kind, z) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(angle);

    if (kind === 'ship') {
      // Estela de agua
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.4 * z;
      ctx.beginPath();
      ctx.moveTo(-16 * z, -2 * z);
      ctx.lineTo(-7 * z, 0);
      ctx.lineTo(-16 * z, 2 * z);
      ctx.stroke();

      // Casco de buque Panamax con proa puntiaguda
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(9 * z, 0);
      ctx.lineTo(4 * z, -3.5 * z);
      ctx.lineTo(-8 * z, -3.5 * z);
      ctx.lineTo(-8 * z, 3.5 * z);
      ctx.lineTo(4 * z, 3.5 * z);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-5 * z, -2 * z, 4 * z, 4 * z);
    } else if (kind === 'barge') {
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(-6 * z, -3 * z, 12 * z, 6 * z);
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 1 * z;
      ctx.strokeRect(-6 * z, -3 * z, 12 * z, 6 * z);
    } else if (kind.startsWith('train')) {
      const carColor = kind === 'train_belgrano' ? '#fb923c' : '#38bdf8';
      // Dos vagones + locomotora
      ctx.fillStyle = carColor;
      ctx.fillRect(-13 * z, -2.5 * z, 6 * z, 5 * z);
      ctx.fillRect(-6 * z, -2.5 * z, 6 * z, 5 * z);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(1 * z, -2.8 * z, 6 * z, 5.6 * z);
    } else if (kind === 'bus') {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-6 * z, -2.6 * z, 12 * z, 5.2 * z);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(2 * z, -1.8 * z, 3 * z, 3.6 * z);
    } else {
      // Camión con acoplado (cereal / ArreBeef / RN9)
      const trailerColor =
        kind === 'truck_beef' ? '#e2e8f0' : kind === 'truck_rn9' ? '#f59e0b' : '#fde047';
      ctx.fillStyle = trailerColor;
      ctx.fillRect(-8 * z, -2.4 * z, 9 * z, 4.8 * z);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(1.5 * z, -2.2 * z, 4 * z, 4.4 * z);
    }

    ctx.restore();
  }

  drawFlowParticles() {
    if (this.trafficMode === 'oculto') return;

    const ctx = this.ctx;
    const z = this.camera.zoom;

    for (const p of this.particles) {
      p.t = (p.t + p.speed) % 1;
      const sample = this.samplePolyline(p, p.t);
      const elev = p.kind === 'ship' || p.kind === 'barge' ? 0.1 : 1.2;
      const pt = this.gridToScreen(sample.x, sample.y, elev);
      const nextPt = this.gridToScreen(
        sample.x + sample.dx * 0.05,
        sample.y + sample.dy * 0.05,
        elev
      );
      const angle = Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x);

      this.drawVehicleGlyph(pt, angle, p.kind, z);

      if (this.trafficMode === 'etiquetas') {
        const icon =
          p.kind === 'ship'
            ? '🚢'
            : p.kind === 'barge'
              ? '⛴️'
              : p.kind.startsWith('train')
                ? '🚂'
                : p.kind === 'bus'
                  ? '🚌'
                  : '🚛';
        const tag = `${icon} ${p.label}`;
        const fontSize = Math.max(9, Math.round(9.5 * z));
        ctx.save();
        ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
        const w = ctx.measureText(tag).width + 10 * z;
        const h = 15 * z;
        const lx = pt.x - w / 2;
        const ly = pt.y - 18 * z;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.roundRect(lx, ly, w, h, 4 * z);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, pt.x, ly + h / 2);
        ctx.restore();
      }
    }
  }

  drawNodeLabels() {
    if (this.labelMode === 'ocultas') return;

    const ctx = this.ctx;

    const offsets = {
      villa_gral_savio: { dx: -82, dy: 14 },
      ramallo: { dx: 54, dy: -30 },
      villa_ramallo: { dx: -66, dy: 24 },
      perez_millan: { dx: 68, dy: 12 },
      el_paraiso: { dx: -54, dy: -22 },
      las_bahamas: { dx: -56, dy: 14 },
      el_tonelero: { dx: 44, dy: -22 },
      paraje_zino: { dx: -44, dy: 18 },
      paraje_mutti: { dx: -42, dy: 18 },
      el_jupiter: { dx: 46, dy: 16 },
      san_pedro: { dx: 48, dy: -6 },
      hidrovia_mundo: { dx: 10, dy: -10 }
    };

    const neighborShortNames = {
      san_nicolas: '⇄ San Nicolás',
      pergamino_arrecifes: '⇄ Pergamino / Arrecifes',
      san_pedro: '⇄ San Pedro',
      entre_rios: '⇄ Entre Ríos (Islas)',
      hidrovia_mundo: '⇄ Hidrovía / Mundo'
    };

    const allNodes = [
      ...this.sim.localities.map((n) => ({ ...n, badgeBg: n.color, isMain: true })),
      ...this.sim.parajes.map((n) => ({ ...n, badgeBg: '#94a3b8', isMain: false })),
      ...this.sim.neighbors.map((n) => ({
        ...n,
        badgeBg: '#64748b',
        isMain: false,
        isNeighbor: true
      }))
    ];

    for (const node of allNodes) {
      const isSelected = node.id === this.selectedNodeId;
      const isHovered = this.hoveredCell && this.hoveredCell.nodeId === node.id;
      if (this.labelMode === 'hover' && !isSelected && !isHovered) {
        continue;
      }

      const cell = this.sim.grid[node.coords.y][node.coords.x];
      const pt = this.gridToScreen(node.coords.x, node.coords.y, cell.elevation + 1.4);

      const fontSize = node.isMain ? 10.5 : 9.5;
      ctx.font = `${node.isMain || isSelected ? '700' : '600'} ${fontSize}px Inter, system-ui, sans-serif`;
      const text = node.isNeighbor
        ? neighborShortNames[node.id] || `⇄ ${node.name}`
        : node.name;
      const textW = ctx.measureText(text).width;
      const padX = 6;
      const dotSpace = node.isNeighbor ? 0 : 10;
      const boxW = textW + padX * 2 + dotSpace;
      const boxH = node.isMain ? 18 : 15;

      const offset = offsets[node.id] || { dx: 0, dy: 0 };
      const rawLx = pt.x + offset.dx - boxW / 2;
      const rawLy = pt.y + offset.dy - boxH / 2;
      const lx = Math.max(8, Math.min(this.canvas.width - boxW - 8, rawLx));
      const ly = Math.max(42, Math.min(this.canvas.height - 65 - boxH, rawLy));

      ctx.save();

      // Línea guía fina desde el ancla del nodo hacia el borde más cercano de la etiqueta
      if (!node.isNeighbor && (offset.dx !== 0 || offset.dy !== 0)) {
        const edgeX = Math.max(lx, Math.min(lx + boxW, pt.x));
        const edgeY = Math.max(ly, Math.min(ly + boxH, pt.y));
        ctx.strokeStyle = isSelected ? 'rgba(125, 211, 252, 0.85)' : 'rgba(226, 232, 240, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(edgeX, edgeY);
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#38bdf8' : node.badgeBg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isSelected ? 'rgba(2, 132, 199, 0.9)' : 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = isSelected ? '#7dd3fc' : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = isSelected ? 1.5 : 0.9;

      ctx.beginPath();
      ctx.roundRect(lx, ly, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();

      if (!node.isNeighbor) {
        ctx.fillStyle = node.badgeBg;
        ctx.beginPath();
        ctx.arc(lx + padX + 3, ly + boxH / 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, lx + padX + dotSpace, ly + boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  drawPlacementPreview() {
    if (this.activeTool === 'inspect' || !this.hoveredCell) return;

    const cell = this.hoveredCell;
    const check = this.sim.canBuildAt(this.activeTool, cell.x, cell.y, this.pendingSynergyId);
    const ctx = this.ctx;
    const z = this.camera.zoom;
    const tw = this.tileW * z;
    const th = this.tileH * z;
    const center = this.gridToScreen(cell.x, cell.y, cell.elevation);

    const pTop = { x: center.x, y: center.y };
    const pRight = { x: center.x + tw / 2, y: center.y + th / 2 };
    const pBottom = { x: center.x, y: center.y + th };
    const pLeft = { x: center.x - tw / 2, y: center.y + th / 2 };

    const hasWarnings = check.valid && check.warnings.length > 0;
    const fillColor = !check.valid
      ? 'rgba(239, 68, 68, 0.5)'
      : hasWarnings
        ? 'rgba(245, 158, 11, 0.5)'
        : 'rgba(34, 197, 94, 0.45)';
    const strokeColor = !check.valid ? '#f87171' : hasWarnings ? '#fbbf24' : '#4ade80';

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pRight.x, pRight.y);
    ctx.lineTo(pBottom.x, pBottom.y);
    ctx.lineTo(pLeft.x, pLeft.y);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Píldora flotante con costo / validación
    let pillText = '';
    if (!check.valid) {
      pillText = `✕ ${check.reason}`;
    } else if (this.activeTool === 'tool_demolish') {
      pillText = `🚜 Demoler (neto +30% - $20M)`;
    } else if (hasWarnings) {
      pillText = `⚠️ $${check.effectiveCost} M · ${check.warnings[0]}`;
    } else {
      const bonusNote = check.bonuses.length > 0 ? ` · ${check.bonuses[0]}` : '';
      pillText = `✓ $${check.effectiveCost} M${bonusNote}`;
    }

    const fontSize = Math.max(10, Math.round(10.5 * z));
    ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
    const boxW = ctx.measureText(pillText).width + 14;
    const boxH = 20;
    const bx = Math.max(8, Math.min(this.canvas.width - boxW - 8, center.x - boxW / 2));
    const by = Math.max(8, center.y - 28 * z);

    ctx.fillStyle = !check.valid ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, bx + boxW / 2, by + boxH / 2);
    ctx.restore();
  }

  drawWeatherAndAtmosphere() {
    if (!this.weatherEffectsEnabled) return;

    const ctx = this.ctx;
    const z = this.camera.zoom;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const weatherId = this.sim.weather ? this.sim.weather.id : 'soleado';

    // 1. Penachos de humo suave en chimeneas industriales (Ternium, Fiplasto y PyMEs)
    const emitters = [
      { x: 12, y: 12, elevation: 1 },
      { x: 24, y: 10, elevation: 1 }
    ];
    for (const st of this.sim.playerStructures) {
      if (st.toolId === 'zone_industrial') {
        emitters.push({ x: st.x, y: st.y, elevation: 1 });
      }
    }

    for (const puff of this.chimneySmoke) {
      puff.phase = (puff.phase + puff.speed) % 1;
      for (const em of emitters) {
        const pt = this.gridToScreen(em.x, em.y, em.elevation);
        const px = pt.x + 5 * z + puff.phase * 12 * z + Math.sin(this.animTime + puff.slot) * 2 * z;
        const py = pt.y - 20 * z - puff.phase * 18 * z;
        const radius = (2.2 + puff.phase * 3.5) * z;
        const alpha = (1 - puff.phase) * 0.28;
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Efecto según clima actual
    if (
      weatherId === 'lluvia_sudestada' ||
      weatherId === 'crecida_parana' ||
      weatherId === 'granizo_tormenta'
    ) {
      ctx.fillStyle = weatherId === 'granizo_tormenta' ? 'rgba(15, 23, 42, 0.30)' : 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle =
        weatherId === 'granizo_tormenta'
          ? 'rgba(224, 242, 254, 0.62)'
          : 'rgba(186, 230, 253, 0.42)';
      ctx.lineWidth = weatherId === 'granizo_tormenta' ? 1.5 : 1.1;
      ctx.beginPath();
      for (const drop of this.rainDrops) {
        const mult = weatherId === 'granizo_tormenta' ? 1.45 : 1.0;
        drop.x = (drop.x + drop.speed * 0.32 * mult) % 1;
        drop.y = (drop.y + drop.speed * mult) % 1;
        const dx = drop.x * w;
        const dy = drop.y * h;
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + drop.len * 0.35, dy + drop.len);
      }
      ctx.stroke();

      if (weatherId === 'granizo_tormenta') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        for (let i = 0; i < 24; i++) {
          const d = this.rainDrops[i];
          ctx.fillRect((d.x * w + i * 17) % w, (d.y * h + i * 11) % h, 2.5, 2.5);
        }
      }
    } else if (weatherId === 'humo_islas') {
      ctx.fillStyle = 'rgba(120, 113, 108, 0.16)';
      ctx.fillRect(0, 0, w, h);

      for (const bank of this.smokeBanks) {
        bank.x = (bank.x - bank.speed + 1) % 1;
        bank.y = (bank.y + bank.speed * 0.45) % 1;
        const bx = bank.x * w;
        const by = bank.y * h;
        const grad = ctx.createRadialGradient(bx, by, bank.r * 0.1, bx, by, bank.r);
        grad.addColorStop(0, `rgba(214, 211, 209, ${bank.alpha})`);
        grad.addColorStop(1, 'rgba(214, 211, 209, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(bx, by, bank.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weatherId === 'cosecha_optima') {
      const sunGrad = ctx.createLinearGradient(0, 0, 0, h * 0.35);
      sunGrad.addColorStop(0, 'rgba(250, 204, 21, 0.10)');
      sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h * 0.35);
    }
  }

  drawMapAlertBadges() {
    if (!this.sim || typeof this.sim.getMapAlerts !== 'function') return;
    const alerts = this.sim.getMapAlerts();
    if (!alerts || alerts.length === 0) return;

    const ctx = this.ctx;
    const pulse = 0.78 + 0.22 * Math.sin(this.animTime * 4.5);

    for (let i = 0; i < alerts.length; i++) {
      const alert = alerts[i];
      const node = this.sim.getNodeById(alert.nodeId);
      if (!node || !node.coords) continue;

      const cell = this.sim.grid[node.coords.y]?.[node.coords.x];
      const pt = this.gridToScreen(node.coords.x, node.coords.y, (cell ? cell.elevation : 1) + 2.8);
      const tag = `${alert.icon} ${alert.label}`;

      ctx.save();
      ctx.font = '700 9.5px Inter, system-ui, sans-serif';
      const boxW = ctx.measureText(tag).width + 12;
      const boxH = 16;
      const lx = Math.max(8, Math.min(this.canvas.width - boxW - 8, pt.x - boxW / 2));
      const ly = Math.max(40, Math.min(this.canvas.height - 68 - boxH, pt.y - 26 - i * 4));

      const bg =
        alert.severity === 'danger'
          ? `rgba(185, 28, 28, ${pulse.toFixed(2)})`
          : alert.severity === 'positive'
            ? `rgba(21, 128, 61, ${pulse.toFixed(2)})`
            : `rgba(180, 83, 9, ${pulse.toFixed(2)})`;
      const stroke =
        alert.severity === 'danger' ? '#fca5a5' : alert.severity === 'positive' ? '#86efac' : '#fde047';

      ctx.fillStyle = bg;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lx, ly, boxW, boxH, 99);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, lx + boxW / 2, ly + boxH / 2 + 0.5);
      ctx.restore();
    }
  }

  render() {
    this.animTime += 0.016;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Fondo atmosférico
    const grad = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Orden de pintado isométrico (de atrás hacia adelante)
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        this.drawIsometricTile(this.sim.grid[y][x]);
      }
    }

    this.drawSynergyArcs();
    this.drawPlacementPreview();
    this.drawFlowParticles();
    this.drawWeatherAndAtmosphere();
    this.drawNodeLabels();
    this.drawMapAlertBadges();
  }
}


// --- src/ui/fiscalCharts.js ---
// Gráficos fiscales SVG autocontenidos (cero dependencias externas, compatibles con Node y navegador)

function formatSignedMoney(value, suffix = ' M/mes') {
  const num = Number(value) || 0;
  const formatted = Math.abs(num).toLocaleString('es-AR');
  return `${num >= 0 ? '+' : '-'}$${formatted}${suffix}`;
}

function renderRevenueDonutSvg(budget) {
  const rev = budget.revenues;
  const total = Math.max(1, rev.total);

  const items = [
    { label: 'Ternium TSIH', value: rev.terniumTSIH, color: '#ef4444' },
    { label: 'Otras Ind. / Sinerg.', value: rev.otherIndustrialTSIH, color: '#f97316' },
    { label: 'Coparticipación', value: rev.coparticipacion, color: '#3b82f6' },
    { label: 'Comercio SIATSEH', value: rev.commercialTSIH, color: '#06b6d4' },
    {
      label: 'Vecinos / Campo / Cam.',
      value: rev.vecinosTSU + rev.campoRedVial + rev.transitoPesado,
      color: '#22c55e'
    }
  ];

  const cx = 56;
  const cy = 65;
  const r = 38;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const circles = items
    .map((item) => {
      const pct = item.value / total;
      const segLen = Math.max(0, pct * circ);
      const circle = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${item.color}" stroke-width="16" stroke-dasharray="${segLen.toFixed(2)} ${(circ - segLen).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
      offset += segLen;
      return circle;
    })
    .join('');

  const legend = items
    .map((item, idx) => {
      const y = 20 + idx * 21;
      const pct = Math.round((item.value / total) * 100);
      return `
        <rect x="114" y="${y - 8}" width="8" height="8" rx="2" fill="${item.color}" />
        <text x="126" y="${y}" fill="#cbd5e1" font-size="9.5" font-family="Inter,system-ui,sans-serif">${item.label}</text>
        <text x="255" y="${y}" text-anchor="end" fill="#f8fafc" font-weight="700" font-size="9.5" font-family="Inter,system-ui,sans-serif">${pct}%</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 260 130" width="100%" role="img" aria-label="Composición de ingresos municipales">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1e293b" stroke-width="16" />
      ${circles}
      <text x="${cx}" y="${cy - 3}" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-family="Inter,system-ui,sans-serif">Ingresos</text>
      <text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#f8fafc" font-weight="700" font-size="11" font-family="Inter,system-ui,sans-serif">$${total.toLocaleString('es-AR')}M</text>
      ${legend}
    </svg>
  `;
}

function renderExpenseBarsSvg(budget) {
  const exp = budget.expenses;
  const total = Math.max(1, exp.total);

  const bars = [
    { label: 'Sueldos Admin / HCD', value: exp.wageAdmin, color: '#38bdf8' },
    {
      label: 'Hospital Gomendio (Total)',
      value: exp.wageHospital + exp.hospitalSupplies,
      color: '#f43f5e'
    },
    { label: 'Mantenimiento Urbano', value: exp.urbanMaintenance, color: '#eab308' },
    { label: 'Red Vial Rural', value: exp.ruralRoadMaintenance, color: '#a3e635' },
    {
      label: 'Obras y Deuda Flotante',
      value: exp.worksMaintenance + exp.debtService,
      color: '#a855f7'
    }
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const barMaxW = 148;
  const barX = 136;

  const rows = bars
    .map((b, idx) => {
      const y = 18 + idx * 21;
      const w = Math.max(2, (b.value / maxVal) * barMaxW);
      const pct = Math.round((b.value / total) * 100);
      return `
        <text x="4" y="${y}" fill="#cbd5e1" font-size="9.5" font-family="Inter,system-ui,sans-serif">${b.label}</text>
        <rect x="${barX}" y="${y - 8}" width="${barMaxW}" height="9" rx="3" fill="rgba(15,23,42,0.75)" />
        <rect x="${barX}" y="${y - 8}" width="${w.toFixed(1)}" height="9" rx="3" fill="${b.color}" />
        <text x="356" y="${y}" text-anchor="end" fill="#f8fafc" font-weight="700" font-size="9.5" font-family="Inter,system-ui,sans-serif">$${b.value}M (${pct}%)</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 360 116" width="100%" role="img" aria-label="Estructura de gastos municipales">
      ${rows}
    </svg>
  `;
}

function renderHistoryChartSvg(history) {
  const safeHist = Array.isArray(history) && history.length > 0
    ? history
    : [{ month: 1, year: 2026, treasury: 0, monthlyBalance: 0, satisfaction: 74, interventionRisk: 14 }];

  const slice = safeHist.slice(-18);
  const padL = 12;
  const padR = 12;
  const padT = 22;
  const padB = 22;
  const plotW = 360 - padL - padR;
  const plotH = 128 - padT - padB;

  const maxTreasury = Math.max(1000, ...slice.map((h) => Number(h.treasury) || 0));
  const last = slice[slice.length - 1];

  const getX = (idx) => {
    if (slice.length === 1) return padL + plotW * 0.15;
    return padL + (idx / (slice.length - 1)) * plotW;
  };
  const getTreasuryY = (val) => {
    const ratio = Math.max(0, Math.min(1, (Number(val) || 0) / maxTreasury));
    return padT + plotH - ratio * plotH;
  };
  const getPctY = (val) => {
    const ratio = Math.max(0, Math.min(1, (Number(val) || 0) / 100));
    return padT + plotH - ratio * plotH;
  };

  const treasuryPts = slice.map((h, i) => `${getX(i).toFixed(1)},${getTreasuryY(h.treasury).toFixed(1)}`);
  const riskPts = slice.map((h, i) => `${getX(i).toFixed(1)},${getPctY(h.interventionRisk).toFixed(1)}`);
  const satPts = slice.map((h, i) => `${getX(i).toFixed(1)},${getPctY(h.satisfaction).toFixed(1)}`);

  let treasurySeries = '';
  let riskSeries = '';
  let satSeries = '';

  if (slice.length === 1) {
    const x0 = getX(0).toFixed(1);
    treasurySeries = `<circle cx="${x0}" cy="${getTreasuryY(last.treasury).toFixed(1)}" r="3.5" fill="#38bdf8" />`;
    riskSeries = `<circle cx="${x0}" cy="${getPctY(last.interventionRisk).toFixed(1)}" r="3" fill="#f87171" />`;
    satSeries = `<circle cx="${x0}" cy="${getPctY(last.satisfaction).toFixed(1)}" r="3" fill="#4ade80" />`;
  } else {
    const firstX = getX(0).toFixed(1);
    const lastX = getX(slice.length - 1).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    const areaD = `M ${firstX},${baseY} L ${treasuryPts.join(' L ')} L ${lastX},${baseY} Z`;

    treasurySeries = `
      <path d="${areaD}" fill="rgba(56, 189, 248, 0.16)" />
      <polyline fill="none" stroke="#38bdf8" stroke-width="2" points="${treasuryPts.join(' ')}" />
      <circle cx="${lastX}" cy="${getTreasuryY(last.treasury).toFixed(1)}" r="3" fill="#38bdf8" />
    `;
    riskSeries = `<polyline fill="none" stroke="#f87171" stroke-width="1.6" stroke-dasharray="4 3" points="${riskPts.join(' ')}" />`;
    satSeries = `<polyline fill="none" stroke="#4ade80" stroke-width="1.5" points="${satPts.join(' ')}" />`;
  }

  const bal = Number(last.monthlyBalance) || 0;
  const balTxt = formatSignedMoney(bal, 'M/mes');
  const balColor = bal >= 0 ? '#4ade80' : '#f87171';

  return `
    <svg viewBox="0 0 360 128" width="100%" role="img" aria-label="Evolución histórica de Tesorería, Riesgo de Intervención y Satisfacción">
      <line x1="${padL}" y1="${padT + plotH}" x2="${360 - padR}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.28)" stroke-width="1" />
      <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${360 - padR}" y2="${padT + plotH * 0.5}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3" />
      ${treasurySeries}
      ${satSeries}
      ${riskSeries}
      <text x="8" y="13" fill="#38bdf8" font-weight="700" font-size="8.8" font-family="Inter,system-ui,sans-serif">● Caja $${(Number(last.treasury) || 0).toLocaleString('es-AR')}M</text>
      <text x="190" y="13" text-anchor="middle" fill="${balColor}" font-weight="700" font-size="8.8" font-family="Inter,system-ui,sans-serif">Bal: ${balTxt}</text>
      <text x="352" y="13" text-anchor="end" fill="#f87171" font-size="8.8" font-family="Inter,system-ui,sans-serif">┈ Riesgo ${last.interventionRisk}%</text>
      <text x="12" y="121" fill="#94a3b8" font-size="9" font-family="Inter,system-ui,sans-serif">Inicio ${slice[0].month}/${slice[0].year}</text>
      <text x="180" y="121" text-anchor="middle" fill="#4ade80" font-size="9" font-family="Inter,system-ui,sans-serif">— Satisfacción ${last.satisfaction}%</text>
      <text x="348" y="121" text-anchor="end" fill="#94a3b8" font-size="9" font-family="Inter,system-ui,sans-serif">Actual ${last.month}/${last.year}</text>
    </svg>
  `;
}


// --- src/main.js ---







function randomSessionSeed() {
  return Math.floor(Date.now() % 1000000000) + Math.floor(Math.random() * 100000);
}

const sim = new RamalloSimulation({ seed: randomSessionSeed() });
const canvas = document.getElementById('iso-canvas');

let selectedNodeId = 'ramallo';
let selectedCellCoords = { x: 22, y: 12 };
let autoPlayInterval = null;
let activeToolId = 'inspect';
let pendingSynergyId = null;

const renderer = new IsometricRenderer(
  canvas,
  sim,
  (nodeId, cell = null) => {
    if (cell) {
      selectedCellCoords = { x: cell.x, y: cell.y };
    }
    selectNode(nodeId, Boolean(cell));
  },
  (cell, toolId, synergyId) => {
    handleGridBuildAction(cell, toolId, synergyId);
  },
  () => {
    setActiveBuildTool('inspect', null);
    showToast('Modo Inspección activado');
  }
);

function setActiveBuildTool(toolId, synergyId = null) {
  activeToolId = toolId || 'inspect';
  pendingSynergyId = synergyId;
  renderer.setActiveTool(activeToolId, pendingSynergyId);
  renderBuildToolbar();
}

function handleGridBuildAction(cell, toolId, synergyId) {
  const res = sim.buildAt(toolId, cell.x, cell.y, synergyId);
  if (!res.ok) {
    showToast(res.message, true);
    return;
  }

  if (toolId === 'tool_demolish') {
    const sign = res.refund >= 0 ? '+' : '-';
    showToast(`Parcela demolida (${cell.x}, ${cell.y}) · Neto: ${sign}$${Math.abs(res.refund)} M`);
  } else if (toolId === 'place_synergy') {
    setActiveBuildTool('inspect', null);
    renderer.overlayMode = 'sinergias';
    updateOverlayButtons();
    const warn = res.check && res.check.warnings.length ? ` · ${res.check.warnings[0]}` : '';
    showToast(`Sinergia radicada en (${cell.x}, ${cell.y}): ${res.project.name}${warn}`);
  } else {
    const notes = [...res.check.bonuses, ...res.check.warnings];
    const extra = notes.length ? ` (${notes[0]})` : '';
    showToast(`${res.structure.name} en ${res.check.nearestNode.name} -$${res.structure.cost} M${extra}`);
  }

  refreshAllUI();
}

function renderBuildToolbar() {
  const toolbar = document.getElementById('build-toolbar');
  if (!toolbar) return;

  const hasEscoria = sim.synergyProjects.some(
    (s) => s.id === 'syn_escoria_premoldeados' && s.active
  );

  let placingBanner = '';
  if (activeToolId === 'place_synergy' && pendingSynergyId) {
    const proj = sim.synergyProjects.find((s) => s.id === pendingSynergyId);
    placingBanner = `
      <div class="synergy-placing-banner">
        <span>📍 Ubicando en el mapa: <strong>${proj ? proj.name : pendingSynergyId}</strong></span>
        <button id="btn-cancel-synergy-place" class="btn-secondary">Cancelar (Esc)</button>
      </div>
    `;
  }

  const toolsHtml = BUILD_TOOLS.map((tool) => {
    const isActive = activeToolId === tool.id;
    const isDemolish = tool.id === 'tool_demolish';
    let costText = 'Inspección';
    if (tool.id === 'tool_demolish') {
      costText = '+30% / -$20M';
    } else if (tool.cost > 0) {
      const effCost =
        tool.id === 'infra_camino_escoria' && hasEscoria ? Math.round(tool.cost * 0.75) : tool.cost;
      costText = `$${effCost}M · -$${tool.monthlyMaintenance}M`;
    }

    return `
      <button
        class="build-tool-btn ${isActive ? 'active' : ''} ${isActive && isDemolish ? 'demolish-active' : ''}"
        data-tool-id="${tool.id}"
        title="${tool.description}"
      >
        <span class="build-tool-title">${tool.icon} ${tool.name}</span>
        <span class="build-tool-cost">${costText}</span>
      </button>
    `;
  }).join('');

  toolbar.innerHTML = placingBanner + toolsHtml;

  const cancelBtn = document.getElementById('btn-cancel-synergy-place');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => setActiveBuildTool('inspect', null));
  }

  toolbar.querySelectorAll('[data-tool-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.toolId;
      setActiveBuildTool(tid, null);
      const t = BUILD_TOOL_MAP[tid];
      if (t && tid !== 'inspect') {
        showToast(`${t.icon} ${t.name}: hacé clic sobre el mapa (clic derecho o Esc para cancelar)`);
      }
    });
  });
}

function showToast(msg, isError = false) {
  const banner = document.getElementById('toast-banner');
  banner.textContent = msg;
  banner.style.background = isError ? '#dc2626' : '#0284c7';
  banner.classList.remove('hidden');
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => {
    banner.classList.add('hidden');
  }, 3600);
}

function selectNode(nodeId, keepCell = false) {
  selectedNodeId = nodeId;
  renderer.selectedNodeId = nodeId;
  if (!keepCell) {
    const n = sim.getNodeById(nodeId);
    if (n && n.coords) {
      selectedCellCoords = { x: n.coords.x, y: n.coords.y };
      renderer.selectedCell = { ...selectedCellCoords };
    }
  }
  renderNodePills();
  renderInspectorTab();
}

function renderNodePills() {
  const locContainer = document.getElementById('pills-localidades');
  const parContainer = document.getElementById('pills-parajes');
  const vecContainer = document.getElementById('pills-vecinos');

  locContainer.innerHTML = sim.localities
    .map(
      (l) =>
        `<button class="node-pill ${l.id === selectedNodeId ? 'active' : ''}" data-node="${l.id}">${l.name}</button>`
    )
    .join('');

  parContainer.innerHTML = sim.parajes
    .map(
      (p) =>
        `<button class="node-pill ${p.id === selectedNodeId ? 'active' : ''}" data-node="${p.id}">${p.name}</button>`
    )
    .join('');

  vecContainer.innerHTML = sim.neighbors
    .map(
      (n) =>
        `<button class="node-pill ${n.id === selectedNodeId ? 'active' : ''}" data-node="${n.id}">⇄ ${n.name}</button>`
    )
    .join('');

  document.querySelectorAll('.node-pill[data-node]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const workspace = document.querySelector('.workspace-grid');
      if (workspace && workspace.classList.contains('dock-collapsed')) {
        workspace.classList.remove('dock-collapsed');
        const toggleDockBtn = document.getElementById('btn-toggle-dock');
        if (toggleDockBtn) toggleDockBtn.textContent = '◧ Ocultar Panel';
        renderer.resize();
        renderer.centerCamera();
        renderer.render();
        requestAnimationFrame(() => {
          renderer.resize();
          renderer.centerCamera();
          renderer.render();
        });
      }
      selectNode(btn.dataset.node);
      // Cambiar a la pestaña de inspector si estaba en otra
      activateTab('tab-inspector');
    });
  });
}

function updateTopHUD() {
  const budget = sim.calculateMonthlyBudget();
  sim.lastBudgetBreakdown = budget;

  document.getElementById('hud-date').textContent = `Mes ${sim.month} / ${sim.year}`;
  const weatherEl = document.getElementById('hud-weather');
  if (weatherEl && sim.weather) {
    const phase = sim.climate ? CLIMATE_PHASES[sim.climate.phaseId] : null;
    const er = sim.neighbors.find((n) => n.id === 'entre_rios');
    const riverM = er && er.metrics ? er.metrics.riverLevelMeters.toFixed(1).replace('.', ',') : '3,1';
    const alertLvl = sim.climate ? sim.climate.riverAlert : null;
    const alertTag = alertLvl && alertLvl.severity >= 2 ? ` (${alertLvl.label})` : '';
    weatherEl.textContent = `${phase ? phase.icon : sim.weather.icon} ${phase ? phase.shortName : sim.weather.season} · Río ${riverM}m${alertTag}`;
    weatherEl.style.color = alertLvl && alertLvl.severity >= 2 ? alertLvl.color : '#94a3b8';
  }
  document.getElementById('hud-treasury').textContent = `$${sim.treasury.toLocaleString('es-AR')} M`;
  const debtEl = document.getElementById('hud-debt');
  debtEl.textContent = `Deuda flotante: $${sim.floatingDebt.toLocaleString('es-AR')} M`;
  debtEl.style.color = sim.floatingDebt > 0 ? '#fca5a5' : '#94a3b8';

  const balEl = document.getElementById('hud-balance');
  balEl.textContent = formatSignedMoney(budget.monthlyBalance, ' M/mes');
  balEl.style.color = budget.monthlyBalance >= 0 ? '#4ade80' : '#f87171';

  const climateTabBtn = document.getElementById('tab-btn-climate');
  if (climateTabBtn) {
    const haz = sim.climate?.activeHazard;
    climateTabBtn.textContent = haz ? `Clima ${haz.icon}` : 'Clima/Actores';
  }

  document.getElementById('hud-ternium-share').textContent =
    `Ternium: ${budget.shares.terniumPctOfOwnResources}% rec. propia`;

  document.getElementById('hud-pop').textContent =
    `${sim.totalPopulation.toLocaleString('es-AR')} hab.`;
  document.getElementById('hud-emp').textContent =
    `${sim.totalEmployment.toLocaleString('es-AR')} empleos`;

  document.getElementById('hud-staff').textContent = `${sim.totalStaffCount} cargos`;
  document.getElementById('hud-staff-ratio').textContent =
    `${sim.staffPerThousandInhabitants} c/1.000 hab.`;

  document.getElementById('hud-satisfaction').textContent = `${sim.averageSatisfaction}%`;
  document.getElementById('hud-roads').textContent =
    `Red vial rural: ${sim.averageRuralRoadCondition}%`;

  const risk = sim.interventionRisk;
  document.getElementById('hud-risk-val').textContent = `${risk}%`;
  const bar = document.getElementById('hud-risk-bar');
  bar.style.width = `${risk}%`;
  if (risk < 35) {
    bar.style.backgroundColor = '#22c55e';
    document.getElementById('hud-risk-status').textContent = 'Gobernabilidad estable';
  } else if (risk < 70) {
    bar.style.backgroundColor = '#f59e0b';
    document.getElementById('hud-risk-status').textContent = 'Observación del HCD / Tribunal';
  } else {
    bar.style.backgroundColor = '#ef4444';
    document.getElementById('hud-risk-status').textContent = '¡Peligro inminente de Intervención!';
  }

  if (sim.isIntervened) {
    showInterventionModal();
  }

  const dossierBtn = document.getElementById('btn-open-dossier');
  if (dossierBtn) {
    dossierBtn.classList.toggle('hidden', !(sim.activeDossier && !sim.isIntervened));
  }
}

function renderInspectorTab() {
  const container = document.getElementById('inspector-content');
  const node = sim.getNodeById(selectedNodeId);
  if (!node) return;

  // Caso 1: Nodo Vecino / Exterior
  if (!node.kind) {
    const metricsHtml = Object.entries(node.metrics)
      .map(([k, v]) => {
        const labels = {
          dailyCommutersToRamallo: 'Operarios que cruzan el puente a diario',
          comirsaCooperation: 'Integración Parque COMIRSA',
          hospitalReferralsLoad: 'Derivaciones Hospital Gomendio → San Felipe',
          utnTalentSupply: 'Aporte de ingenieros UTN San Nicolás',
          grainTrucksPerMonth: 'Camiones de cereal por RP 51 / mes',
          laVioletaIntegration: 'Simbiosis comunitaria La Violeta – Pérez Millán',
          intaTechTransfer: 'Transferencia tecnológica INTA Pergamino',
          tourismSynergy: 'Corredor turístico Vuelta de Obligado – Tonelero',
          ruralBorderCooperation: 'Coordinación vial La Buena Moza / El Paraíso',
          agroExchange: 'Intercambio frutihortícola y cerealero',
          islandCattleHeads: 'Cabezas de ganado en Islas de las Lechiguanas',
          mainlandEvacuatedCattle: 'Hacienda evacuada a campos de Ramallo',
          beachStatus: 'Estado de playas costeras (Ramallo)',
          smokeRisk: 'Riesgo de humo por quemas en el Delta',
          riverLevelMeters: 'Nivel hidrométrico Río Paraná (m)',
          soyPriceUSD: 'Precio Soja FOB Puerto Ramallo (US$/t)',
          beefExportIndex: 'Índice de exportación cárnica (China / Hilton)',
          steelDemandIndex: 'Demanda industrial de acero laminado',
          panamaxShipsPerMonth: 'Buques Panamax en muelles de Ramallo / mes'
        };
        return `<div class="stat-box"><span>${labels[k] || k}</span><strong>${v}</strong></div>`;
      })
      .join('');

    container.innerHTML = `
      <div class="panel-section">
        <h3>
          <span>⇄ ${node.name}</span>
          <span class="badge-kind">Jurisdicción Vecina / Exterior</span>
        </h3>
        <p class="panel-subtitle">${node.direction} · ${node.role}</p>
        <p class="work-desc">${node.summary}</p>
        <div class="stats-grid-2">${metricsHtml}</div>
      </div>
    `;
    return;
  }

  // Caso 2: Localidad o Paraje del Partido de Ramallo
  const worksHtml = (node.localWorks || [])
    .map((w) => {
      const done = sim.completedWorks.has(w.id);
      const hasEscoria = sim.synergyProjects.some(
        (s) => s.id === 'syn_escoria_premoldeados' && s.active
      );
      const effCost = hasEscoria ? Math.round(w.cost * 0.8) : w.cost;

      const hcdTags = w.effects.hcdBlocDeltas
        ? Object.entries(w.effects.hcdBlocDeltas)
            .map(([bId, d]) => {
              const b = sim.council?.blocs.find((x) => x.id === bId);
              return `${b ? b.name : bId} +${d}%`;
            })
            .join(' · ')
        : '';
      const climateBadge = w.effects.floodMitigation
        ? ' · 🛡️ Amortigua crecidas y playas'
        : w.effects.cattleMitigation
          ? ' · 🐄 Recibe hacienda isleña evacuada'
          : '';

      return `
        <div class="work-card">
          <div class="work-header">
            <h4>${w.name}</h4>
            <span class="cost-pill">${done ? 'Inaugurada ✓' : `$${effCost} M`}</span>
          </div>
          <p class="work-desc">${w.description}</p>
          ${hcdTags || climateBadge ? `<p class="work-desc" style="color:#93c5fd;font-size:10.5px;">Impacto HCD/Clima: ${hcdTags}${climateBadge}</p>` : ''}
          ${
            done
              ? `<button class="btn-secondary" disabled>Obra en operación (Mant: $${w.monthlyMaintenance}M/mes)</button>`
              : `<button class="btn-primary btn-exec-work" data-node="${node.id}" data-work="${w.id}">Ejecutar Obra ($${effCost} M)</button>`
          }
        </div>
      `;
    })
    .join('');

  const nodeStructures = sim.playerStructures.filter((s) => s.nodeId === node.id);
  const nodeExtraRevenue = nodeStructures.reduce((acc, s) => acc + s.monthlyRevenue, 0);

  container.innerHTML = `
    <div class="panel-section">
      <h3>
        <span>${node.name}</span>
        <span class="badge-kind">${node.kind === 'localidad' ? 'Localidad Principal' : 'Paraje Rural'}</span>
      </h3>
      <p class="panel-subtitle">${node.subtitle}</p>

      <div class="stats-grid-2">
        <div class="stat-box">
          <span>Población Residente</span>
          <strong>${node.population.toLocaleString('es-AR')} hab.</strong>
        </div>
        <div class="stat-box">
          <span>Puestos de Trabajo</span>
          <strong>${node.employment.toLocaleString('es-AR')}</strong>
        </div>
        <div class="stat-box">
          <span>Satisfacción Vecinal</span>
          <strong>${node.satisfaction}%</strong>
        </div>
        <div class="stat-box">
          <span>Estado Vial / Servicios</span>
          <strong>${node.roadCondition}% ${node.servicesLevel ? `/ Serv: ${node.servicesLevel}%` : ''}</strong>
        </div>
      </div>

      ${
        nodeStructures.length > 0
          ? `<p class="work-desc" style="margin-top:6px;color:#7dd3fc;">
              <strong>Construcciones de tu gestión en la zona:</strong> ${nodeStructures.length} parcela(s) · <strong>+$${nodeExtraRevenue} M/mes</strong> estimados en tasas.
            </p>`
          : ''
      }

      ${
        node.commutersFromSanNicolas
          ? `<p class="work-desc" style="margin-top:6px;color:#fde047;">
              <strong>Flujo interdistrital:</strong> +${node.commutersFromSanNicolas.toLocaleString('es-AR')} trabajadores cruzan cada día el puente del Arroyo Ramallo desde San Nicolás hacia la Planta General Savio (ubicada en este partido).
            </p>`
          : ''
      }
    </div>

    ${renderSelectedCellCoutHtml()}

    <div class="panel-section">
      <h3>Rasgos Estructurales y Corredores</h3>
      <p class="panel-subtitle">${node.corridors.join(' · ')}</p>
      <ul class="trait-list">
        ${node.fixedTraits.map((t) => `<li>• ${t}</li>`).join('')}
      </ul>
    </div>

    <div class="panel-section">
      <h3>Obras Públicas y Proyectos en ${node.name}</h3>
      ${worksHtml || '<p class="work-desc">Sin obras pendientes.</p>'}
    </div>
  `;

  container.querySelectorAll('.btn-exec-work').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = sim.executeLocalWork(btn.dataset.node, btn.dataset.work);
      if (res.ok) {
        showToast(`Obra inaugurada: ${res.work.name}`);
        refreshAllUI();
      } else {
        showToast(res.message, true);
      }
    });
  });

  bindCoutInspectorEvents(container);
}

function renderSelectedCellCoutHtml() {
  const cell = sim.grid[selectedCellCoords.y]?.[selectedCellCoords.x];
  if (!cell || !cell.coutZone || !COUT_ZONES[cell.coutZone]) {
    return `
      <div class="panel-section">
        <h3><span>Parcela y Zonificación COUT</span><span class="badge-kind">Ley 8912/77</span></h3>
        <p class="work-desc">Hacé clic sobre cualquier parcela dentro del Partido de Ramallo para ver su zona COUT (U, C, IE, ZP, R, PA) o proponer su rezonificación en el HCD.</p>
      </div>
    `;
  }

  const zMeta = COUT_ZONES[cell.coutZone];
  const structViolation = sim.playerStructures.find(
    (s) => s.x === cell.x && s.y === cell.y && s.coutViolation
  );
  const synViolation = sim.synergyProjects.find(
    (p) => p.active && p.gridCoords?.x === cell.x && p.gridCoords?.y === cell.y && p.coutViolation
  );
  const hasViolation = Boolean(structViolation || synViolation);
  const isProtectedCore = sim.isProtectedCoreCell(cell);

  const targetOptions = COUT_ZONE_LIST.filter((z) => z.id !== cell.coutZone);
  const defaultTarget = targetOptions[0]?.id || 'C';
  const defaultProj = !isProtectedCore
    ? sim.getRezoneVoteProjection(cell.x, cell.y, defaultTarget)
    : null;

  return `
    <div class="panel-section">
      <h3>
        <span>Parcela (${cell.x}, ${cell.y}) · COUT 2024</span>
        <span class="cout-zone-pill" style="background:${zMeta.color};">${zMeta.code} · ${zMeta.shortName}</span>
      </h3>
      <div class="cout-parcel-card">
        <div style="font-size:11px;color:#e2e8f0;font-weight:700;">${zMeta.name}</div>
        <div style="font-size:10.5px;color:#93c5fd;margin-top:2px;">Indicadores: ${zMeta.indicators}</div>
        <div style="font-size:10.5px;color:#cbd5e1;margin-top:3px;">${zMeta.summary}</div>
        ${
          hasViolation
            ? `<div style="margin-top:6px;padding:5px 7px;border-radius:6px;background:rgba(239,68,68,0.2);border:1px solid #ef4444;color:#fca5a5;font-size:10.5px;">
                ⚠️ <strong>Excepción COUT sin regularizar:</strong> la obra en esta parcela viola el uso vigente. Podés rezonificarla en el HCD o demolerla.
              </div>`
            : ''
        }
        ${
          isProtectedCore
            ? `<div style="margin-top:6px;font-size:10.5px;color:#94a3b8;">Parcela con equipamiento o edificio base protegido (no rezonificable).</div>`
            : `<div style="margin-top:8px;border-top:1px solid rgba(148,163,184,0.2);padding-top:7px;">
                <label for="sel-rezone-target" style="display:block;font-size:10.5px;color:#cbd5e1;margin-bottom:4px;">Proponer Rezonificación en HCD ($${COUT_REZONE_COST} M · Ley 8912):</label>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  <select id="sel-rezone-target" style="flex:1;min-width:140px;font-size:11px;padding:4px 6px;border-radius:5px;background:#1e293b;color:#f8fafc;border:1px solid #475569;">
                    ${targetOptions
                      .map((z) => `<option value="${z.id}">${z.code} — ${z.name}</option>`)
                      .join('')}
                  </select>
                  <span id="rezone-vote-badge" class="badge-kind" style="background:${defaultProj?.willPass ? '#0284c7' : '#b45309'};color:#fff;">
                    ${defaultProj ? `${defaultProj.votesFor}/16 votos` : ''}
                  </span>
                </div>
                <div style="display:flex;gap:6px;margin-top:6px;">
                  <button id="btn-propose-rezone" class="btn-primary" style="flex:1;font-size:11px;" ${sim.isIntervened ? 'disabled' : ''}>
                    Proponer Rezonificación ($${COUT_REZONE_COST} M)
                  </button>
                  <button id="btn-view-cout-map" class="btn-secondary" style="font-size:11px;">🗺️ Ver Mapa COUT</button>
                </div>
              </div>`
        }
      </div>
    </div>
  `;
}

function bindCoutInspectorEvents(container) {
  const sel = container.querySelector('#sel-rezone-target');
  const badge = container.querySelector('#rezone-vote-badge');
  const btnRezone = container.querySelector('#btn-propose-rezone');
  const btnMap = container.querySelector('#btn-view-cout-map');

  if (sel && badge) {
    sel.addEventListener('change', () => {
      const proj = sim.getRezoneVoteProjection(selectedCellCoords.x, selectedCellCoords.y, sel.value);
      badge.textContent = `${proj.votesFor}/16 votos`;
      badge.style.background = proj.willPass ? '#0284c7' : '#b45309';
    });
  }

  if (btnRezone && sel) {
    btnRezone.addEventListener('click', () => {
      const res = sim.proposeRezoneCell(selectedCellCoords.x, selectedCellCoords.y, sel.value);
      if (res.ok) {
        const regTxt = res.regularized ? ' · Excepción regularizada ✓' : '';
        showToast(`Rezonificación (${selectedCellCoords.x}, ${selectedCellCoords.y}) → ${res.targetZone} aprobada (${res.votesFor}/16)${regTxt}`);
      } else {
        showToast(res.message, true);
      }
      refreshAllUI();
    });
  }

  if (btnMap) {
    btnMap.addEventListener('click', () => {
      renderer.overlayMode = 'cout';
      updateOverlayButtons();
    });
  }
}

function renderBudgetTab() {
  const container = document.getElementById('budget-content');
  const b = sim.calculateMonthlyBudget();

  container.innerHTML = `
    <div class="panel-section">
      <h3>
        <span>Tablero Gráfico Fiscal y Evolución</span>
        <span class="badge-kind">${sim.weather.icon} ${sim.weather.season}</span>
      </h3>
      <div class="chart-card">
        <div class="chart-card-title">Composición de Ingresos ($${b.revenues.total.toLocaleString('es-AR')} M/mes)</div>
        <div class="chart-svg-wrap">${renderRevenueDonutSvg(b)}</div>
      </div>
      <div class="chart-card">
        <div class="chart-card-title">Estructura de Gastos ($${b.expenses.total.toLocaleString('es-AR')} M/mes)</div>
        <div class="chart-svg-wrap">${renderExpenseBarsSvg(b)}</div>
      </div>
      <div class="chart-card">
        <div class="chart-card-title">Serie Histórica: Tesorería, Riesgo e Inversión</div>
        <div class="chart-svg-wrap">${renderHistoryChartSvg(sim.history)}</div>
      </div>
    </div>

    <div class="panel-section">
      <h3>
        <span>¿De dónde sale la plata? (Ingresos Mensuales)</span>
        <span class="badge-kind">$${b.revenues.total.toLocaleString('es-AR')} M/mes</span>
      </h3>
      <div class="budget-row">
        <span>TSIH Ternium (Planta Gral. Savio) ${sim.policies.terniumLawsuitActive ? '⚠️ [Cautelar Judicial]' : ''}</span>
        <strong>$${b.revenues.terniumTSIH} M (${b.shares.terniumPctOfOwnResources}% rec. propia)</strong>
      </div>
      <div class="budget-row">
        <span>TSIH Bunge, ArreBeef, Fiplasto, COMIRSA y Sinergias</span>
        <strong>$${b.revenues.otherIndustrialTSIH} M</strong>
      </div>
      <div class="budget-row">
        <span>TSIH Comercio y PyMEs (SIATSEH Villa Ramallo / Ramallo)</span>
        <strong>$${b.revenues.commercialTSIH} M (${b.shares.commercialPct}%)</strong>
      </div>
      <div class="budget-row">
        <span>Tasa de Servicios Urbanos (TSU Vecinos)</span>
        <strong>$${b.revenues.vecinosTSU} M</strong>
      </div>
      <div class="budget-row">
        <span>Tasa de Red Vial (Campo / Cuarteles Rurales)</span>
        <strong>$${b.revenues.campoRedVial} M</strong>
      </div>
      <div class="budget-row">
        <span>Tasa Tránsito Pesado (Pesos y Dimensiones Camiones)</span>
        <strong>$${b.revenues.transitoPesado} M</strong>
      </div>
      <div class="budget-row">
        <span>Coparticipación Provincial (CUD 0,22533%)</span>
        <strong>$${b.revenues.coparticipacion} M (${b.shares.coparticipacionPct}%)</strong>
      </div>
      <div class="budget-row total-row">
        <span>Total Recursos Mensuales</span>
        <strong>$${b.revenues.total.toLocaleString('es-AR')} M</strong>
      </div>
    </div>

    <div class="panel-section">
      <h3>
        <span>Estructura de Gastos y Personal Municipal</span>
        <span class="badge-kind">$${b.expenses.total.toLocaleString('es-AR')} M/mes</span>
      </h3>
      <div class="budget-row">
        <span>Sueldos Administración Central (${sim.staff.adminCentral} perm. + ${sim.staff.temporarios} temp. + ${sim.staff.concejoDeliberante} HCD)</span>
        <strong>$${b.expenses.wageAdmin} M</strong>
      </div>
      <div class="budget-row">
        <span>Sueldos Hospital J. M. Gomendio (${sim.staff.hospitalGomendio} cargos)</span>
        <strong>$${b.expenses.wageHospital} M</strong>
      </div>
      <div class="budget-row">
        <span>Insumos y Guardias Hospital Gomendio (Peso Hospital: ${b.shares.hospitalShareOfExpensesPct}%)</span>
        <strong>$${b.expenses.hospitalSupplies} M</strong>
      </div>
      <div class="budget-row">
        <span>Mantenimiento Urbano (Alumbrado COOSPRAL, Recolección, Línea 500)</span>
        <strong>$${b.expenses.urbanMaintenance} M</strong>
      </div>
      <div class="budget-row">
        <span>Mantenimiento Red Vial Rural (Motoniveladoras y Entoscado)</span>
        <strong>$${b.expenses.ruralRoadMaintenance} M</strong>
      </div>
      <div class="budget-row">
        <span>Mantenimiento de Obras Nuevas e Intereses Deuda Flotante</span>
        <strong>$${b.expenses.worksMaintenance + b.expenses.debtService} M</strong>
      </div>
      <div class="budget-row total-row">
        <span>Resultado Fiscal Mensual (Masa salarial: ${b.shares.wageShareOfExpensesPct}% del gasto)</span>
        <strong style="color:${b.monthlyBalance >= 0 ? '#4ade80' : '#f87171'}">
          ${formatSignedMoney(b.monthlyBalance, ' M/mes')}
        </strong>
      </div>
    </div>

    <div class="panel-section">
      <h3>Política Fiscal y Ordenanza Impositiva</h3>

      <div class="control-group">
        <label>
          <span>Régimen TSIH Grandes Contribuyentes (Ternium, Bunge, ArreBeef)</span>
        </label>
        <select id="sel-industrial-regime">
          <option value="acuerdo" ${sim.policies.industrialTaxRegime === 'acuerdo' ? 'selected' : ''}>
            Acuerdo Consensuado ($725M/mes Ternium indexado - Paz Judicial)
          </option>
          <option value="promocion" ${sim.policies.industrialTaxRegime === 'promocion' ? 'selected' : ''}>
            Promoción Industrial (-15% alícuota, abarata 15% activar Sinergias)
          </option>
          <option value="presion_fiscal" ${sim.policies.industrialTaxRegime === 'presion_fiscal' ? 'selected' : ''}>
            Suba Unilateral (+45% alícuota — Alto riesgo de Cautelar Federal)
          </option>
        </select>
      </div>

      <div class="control-group">
        <label>
          <span>Alícuota TSU Vecinos y Comercio (SIATSEH)</span>
          <strong>${Math.round(sim.policies.tsuMultiplier * 100)}%</strong>
        </label>
        <input id="rng-tsu" type="range" min="0.8" max="1.35" step="0.05" value="${sim.policies.tsuMultiplier}" />
      </div>

      <div class="control-group">
        <label>
          <span>Alícuota Tasa Red Vial (Campo) y Pesos/Dimensiones Camiones</span>
          <strong>${Math.round(sim.policies.ruralRoadTaxMultiplier * 100)}%</strong>
        </label>
        <input id="rng-rural-tax" type="range" min="0.8" max="1.35" step="0.05" value="${sim.policies.ruralRoadTaxMultiplier}" />
      </div>

      <div class="control-group">
        <label>
          <span>Presupuesto Mensual Red Vial Rural y Servicios Urbanos</span>
          <strong>$${sim.policies.ruralRoadBudget + sim.policies.urbanMaintenanceBudget} M/mes</strong>
        </label>
        <input id="rng-maint-budget" type="range" min="200" max="520" step="20" value="${sim.policies.ruralRoadBudget}" />
      </div>

      <div class="control-group">
        <label>
          <span>Política Territorial en Paso El Tonelero (Barrancas y Humedal)</span>
        </label>
        <select id="sel-tonelero">
          <option value="protegido" ${sim.policies.toneleroStatus === 'protegido' ? 'selected' : ''}>
            Reserva Histórica y Humedal Protegido (Consenso Social)
          </option>
          <option value="loteo_portuario_forzado" ${sim.policies.toneleroStatus === 'loteo_portuario_forzado' ? 'selected' : ''}>
            Habilitar Desmonte Industrial en El Tonelero (Alto Riesgo Judicial/Ambiental)
          </option>
        </select>
      </div>
    </div>

    <div class="panel-section">
      <h3>
        <span>Dotación de Personal y Paritaria (STMR / ATE / SOEM / CICOP)</span>
        <span class="badge-kind">Humor Gremial: ${sim.staff.unionMood}%</span>
      </h3>
      <p class="work-desc">
        Dotación actual: <strong>${sim.totalStaffCount} cargos</strong> (${sim.staffPerThousandInhabitants} cada 1.000 hab.).
        ${sim.staff.strikeActive ? '<strong style="color:#f87171;">¡PARO MUNICIPAL ACTIVO!</strong>' : 'Servicios funcionando con normalidad.'}
      </p>
      <div class="btn-group-wrap">
        <button class="btn-secondary" data-staff-action="grant_paritaria">Otorgar Paritaria (+10% Módulo)</button>
        <button class="btn-secondary" data-staff-action="hire_hospital">+25 Profesionales Hospital Gomendio</button>
        <button class="btn-secondary" data-staff-action="hire_admin">+25 Agentes Servicios Urbanos</button>
        <button class="btn-ghost" data-staff-action="rationalize_staff">Recortar 35 Cargos (-Gasto / -Humor)</button>
      </div>
    </div>
  `;

  document.getElementById('sel-industrial-regime').addEventListener('change', (e) => {
    sim.updatePolicy('industrialTaxRegime', e.target.value);
    refreshAllUI();
  });

  document.getElementById('rng-tsu').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    sim.updatePolicy('tsuMultiplier', val);
    sim.updatePolicy('commercialTaxMultiplier', val);
    refreshAllUI();
  });

  document.getElementById('rng-rural-tax').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    sim.updatePolicy('ruralRoadTaxMultiplier', val);
    sim.updatePolicy('truckDimensionTaxMultiplier', val);
    refreshAllUI();
  });

  document.getElementById('rng-maint-budget').addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    sim.updatePolicy('ruralRoadBudget', val);
    sim.updatePolicy('urbanMaintenanceBudget', Math.round(val * 1.45));
    refreshAllUI();
  });

  document.getElementById('sel-tonelero').addEventListener('change', (e) => {
    sim.updatePolicy('toneleroStatus', e.target.value);
    refreshAllUI();
  });

  container.querySelectorAll('[data-staff-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sim.adjustStaff(btn.dataset.staffAction);
      refreshAllUI();
    });
  });
}

function renderSynergiesTab() {
  const container = document.getElementById('synergies-content');
  const discount = sim.policies.industrialTaxRegime === 'promocion' ? 0.85 : 1.0;

  const cardsHtml = sim.synergyProjects
    .map((proj) => {
      const effCost = Math.round(proj.investmentCost * discount);
      const targetNode = sim.getNodeById(proj.targetLocalityId);
      const ncaInfo = NCA_CATEGORIES[proj.ncaCategory || 2];
      const allowedTxt = ncaInfo ? ncaInfo.allowedCoutZones.join(', ') : 'IE, ZP';

      return `
        <div class="synergy-card ${proj.active ? 'active-synergy' : ''}">
          <div class="work-header">
            <div>
              <span class="badge-kind">${proj.category} · ${targetNode ? targetNode.name : ''}</span>
              <span class="badge-kind nca-badge-${proj.ncaCategory || 2}" title="Ley 11.459 (${ncaInfo?.ncaRange || ''}) · COUT apto: ${allowedTxt}">
                ${ncaInfo ? `NCA Cat. ${ncaInfo.category}` : 'NCA Cat. 2'} (${allowedTxt})
              </span>
              <h4 style="margin-top:3px;">${proj.name}</h4>
            </div>
            <span class="cost-pill">${proj.active ? 'Activa ✓' : `$${effCost} M`}</span>
          </div>
          <p class="work-desc">${proj.description}</p>
          <div class="synergy-chain">
            ${proj.inputs
              .map(
                (inp) =>
                  `<div><strong>Insumo de ${inp.source}:</strong> ${inp.item}</div>`
              )
              .join('')}
            <div style="margin-top:4px;color:#4ade80;">
              <strong>➔ Nuevo Producto en Ramallo:</strong> ${proj.newProduct}
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:#cbd5e1;">
            <span>Impacto: <strong>+${proj.jobsCreated} empleos</strong> · <strong>+$${proj.monthlyTSIHBonus}M/mes TSIH</strong></span>
            ${
              proj.active
                ? `<span style="color:#22d3ee;font-weight:700;">Operando desde ${proj.unlockedMonth}</span>`
                : `<div style="display:flex;gap:6px;">
                    <button class="btn-primary btn-place-synergy" data-syn="${proj.id}">📍 Ubicar en Mapa ($${effCost} M)</button>
                    <button class="btn-secondary btn-activate-synergy" data-syn="${proj.id}">Sede Sugerida</button>
                  </div>`
            }
          </div>
        </div>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="panel-section">
      <h3>Ecología Industrial, Economía Circular y Polo IT</h3>
      <p class="work-desc">
        Conectá los productos y subproductos de <strong>Ternium, Bunge, ArreBeef, Fiplasto y las Cooperativas (ACA/AFA)</strong> para fabricar bienes finales y servicios tecnológicos dentro del Partido de Ramallo.
      </p>
      ${cardsHtml}
    </div>
  `;

  container.querySelectorAll('.btn-place-synergy').forEach((btn) => {
    btn.addEventListener('click', () => {
      const synId = btn.dataset.syn;
      setActiveBuildTool('place_synergy', synId);
      renderer.overlayMode = 'territorio';
      updateOverlayButtons();
      showToast('Hacé clic sobre una parcela libre de Ramallo para radicar esta Sinergia');
    });
  });

  container.querySelectorAll('.btn-activate-synergy').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = sim.activateSynergy(btn.dataset.syn);
      if (res.ok) {
        renderer.overlayMode = 'sinergias';
        updateOverlayButtons();
        showToast(`Sinergia en marcha: ${res.project.name}`);
        refreshAllUI();
      } else {
        showToast(res.message, true);
      }
    });
  });
}

function renderNeighborsAndEventsTab() {
  const container = document.getElementById('neighbors-content');
  const er = sim.neighbors.find((n) => n.id === 'entre_rios');
  const riverM = er && er.metrics ? er.metrics.riverLevelMeters : 3.1;
  const riverPct = Math.max(2, Math.min(98, ((riverM - 1.0) / 3.8) * 100));
  const riverAlert = sim.climate ? sim.climate.riverAlert : { label: 'Normal', color: '#38bdf8' };
  const phase = sim.climate ? CLIMATE_PHASES[sim.climate.phaseId] : CLIMATE_PHASES.el_nino;
  const remMonths = sim.climate ? Math.max(1, sim.climate.phaseDuration - sim.climate.phaseMonthsElapsed) : 12;
  const haz = sim.climate ? sim.climate.activeHazard : null;

  const hazardHtml = haz
    ? `
      <div class="hazard-alert-card ${haz.kind === 'danger' ? 'danger' : haz.kind === 'positive' ? 'positive' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong>${haz.icon} ${haz.name}</strong>
          <span class="badge-kind">${haz.monthsLeft} mes(es)</span>
        </div>
        <p class="work-desc" style="margin-top:4px;margin-bottom:2px;">${haz.description}</p>
        ${haz.mitigationPct > 0 ? `<div style="font-size:10.5px;color:#4ade80;">🛡️ Mitigación activa por obras/HCD: -${haz.mitigationPct}% de impacto</div>` : ''}
      </div>
    `
    : '<p class="work-desc" style="margin-top:6px;">Sin afectaciones climáticas extremas activas este mes.</p>';

  const agentsHtml = (sim.agents || [])
    .map((ag) => {
      const barColor = ag.mood >= 65 ? '#22c55e' : ag.mood >= 48 ? '#f59e0b' : '#ef4444';
      const linkedBloc = sim.council?.blocs.find((b) => b.id === ag.linkedBlocId);
      return `
        <div class="agent-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong>${ag.icon} ${ag.name}</strong>
            <span style="color:${barColor};font-weight:700;">Humor ${ag.mood}% · Act ${ag.activity}%</span>
          </div>
          <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${ag.sector}${linkedBloc ? ` · Bloque HCD: ${linkedBloc.name}` : ''}</div>
          <div class="hcd-support-bar">
            <div class="hcd-support-fill" style="width:${ag.mood}%;background:${barColor};"></div>
          </div>
          <div style="font-size:10.5px;color:#cbd5e1;">${ag.lastReason}</div>
        </div>
      `;
    })
    .join('');

  const neighborsHtml = sim.neighbors
    .map(
      (n) => `
      <div class="work-card" style="cursor:pointer;" data-jump-neighbor="${n.id}">
        <div class="work-header">
          <h4>⇄ ${n.name}</h4>
          <span class="badge-kind">${n.direction.split('(')[0]}</span>
        </div>
        <p class="work-desc">${n.summary}</p>
      </div>
    `
    )
    .join('');

  const eventsHtml = sim.eventLog
    .map(
      (ev) => `
      <div class="event-item ${ev.type}">
        <div class="event-meta">Mes ${ev.month} / ${ev.year}</div>
        <div class="event-title">${ev.title}</div>
        <div class="event-text">${ev.text}</div>
      </div>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="panel-section">
      <h3>
        <span>${phase.icon} Macroclima e Hidrómetro Paraná</span>
        <span class="badge-kind" style="background:${riverAlert.color};color:#0f172a;font-weight:700;">Río ${riverM.toFixed(2)}m · ${riverAlert.label}</span>
      </h3>
      <div class="climate-phase-banner">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;">
          <strong style="color:${phase.color};">${phase.name}</strong>
          <span style="color:#94a3b8;">~${remMonths} meses rest.</span>
        </div>
        <div style="font-size:10.5px;color:#cbd5e1;margin-top:3px;">${sim.climate?.forecastNote || phase.summary}</div>
        <div class="river-gauge-bar" title="Bajante <1,8m · Normal 1,8-3,5m · Alerta 3,5m · Evacuación >=4,0m">
          <div class="river-gauge-marker" style="left:${riverPct.toFixed(1)}%;"></div>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:9.5px;color:#94a3b8;">
          <span>Bajante 1,8m</span><span>Normal</span><span>Alerta 3,5m</span><span>Evac. 4,0m+</span>
        </div>
        <div class="stats-grid-2" style="margin-top:8px;">
          <div class="stat-box"><span>Ganado Islas / Evacuado</span><strong>${(er?.metrics.islandCattleHeads || 0).toLocaleString('es-AR')} / ${(er?.metrics.mainlandEvacuatedCattle || 0).toLocaleString('es-AR')}</strong></div>
          <div class="stat-box"><span>Playas Costeras / Cosecha</span><strong>${er?.metrics.beachStatus || 'Habilitadas'} · ${Math.round((sim.climate?.harvestFactor || 1) * 100)}%</strong></div>
        </div>
        ${hazardHtml}
      </div>
    </div>
    <div class="panel-section">
      <h3>Agentes Sociales y Económicos (5)</h3>
      ${agentsHtml}
    </div>
    <div class="panel-section">
      <h3>Bitácora de Gestión y Eventos Regionales</h3>
      ${eventsHtml}
    </div>
    <div class="panel-section">
      <h3>Interacción con Partidos Vecinos y Mercados</h3>
      ${neighborsHtml}
    </div>
  `;

  container.querySelectorAll('[data-jump-neighbor]').forEach((card) => {
    card.addEventListener('click', () => {
      selectNode(card.dataset.jumpNeighbor);
      activateTab('tab-inspector');
    });
  });
}

function renderCouncilTab() {
  const container = document.getElementById('council-content');
  if (!container) return;

  const proj = sim.getCouncilVoteProjection();
  const dotsHtml = proj.breakdown
    .map((b) =>
      Array.from({ length: b.seats })
        .map(
          () =>
            `<span class="hcd-seat-dot ${b.inFavor ? '' : 'against'}" style="background:${b.color};" title="${b.name} (${b.effectiveSupport}% · ${b.inFavor ? 'A favor' : 'En contra'})"></span>`
        )
        .join('')
    )
    .join('');

  const activeDossierHtml = sim.activeDossier
    ? `
      <div class="panel-section" style="border-color:#f59e0b; background:rgba(120,53,15,0.25);">
        <h3>📂 Expediente en Despacho <span class="badge-kind" style="background:#b45309;color:#fff;">Urgente</span></h3>
        <div class="panel-subtitle">${sim.activeDossier.title}</div>
        <p style="font-size:11.5px;color:#cbd5e1;margin-bottom:8px;">${sim.activeDossier.summary}</p>
        <button id="btn-council-open-dossier" class="btn-primary" style="width:100%;">Resolver Expediente Ahora</button>
      </div>
    `
    : '';

  const blocsHtml = proj.breakdown
    .map((b) => {
      const orig = sim.council.blocs.find((x) => x.id === b.id);
      return `
        <div class="hcd-bloc-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
            <strong style="color:${b.color};">${b.name} (${b.seats} bancas)</strong>
            <span>${b.support}% apoyo · ${b.inFavor ? '✅ Vota Sí' : '⛔ Vota No'}</span>
          </div>
          <div style="font-size:11px;color:#94a3b8;">Foco: ${orig ? orig.focus : ''}</div>
          <div class="hcd-support-bar">
            <div class="hcd-support-fill" style="width:${b.support}%;background:${b.color};"></div>
          </div>
          <button class="btn-secondary" data-negotiate-bloc="${b.id}" style="width:100%;font-size:11px;">
            🤝 Negociar en Comisión ($180 M · +18% apoyo)
          </button>
        </div>
      `;
    })
    .join('');

  const ordinancesHtml = HCD_ORDINANCES.map((ord) => {
    const alreadyPassed = ord.repeatableYearly
      ? sim.council.lastRendicionAvalYear === sim.year
      : sim.council.passedOrdinances.includes(ord.id);
    const ordProj = sim.getCouncilVoteProjection(ord.id);
    return `
      <div class="hcd-bloc-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">
          <strong>${ord.name}</strong>
          <span class="badge-kind" style="background:${alreadyPassed ? '#059669' : ordProj.willPass ? '#0284c7' : '#b45309'};color:#fff;">
            ${alreadyPassed ? 'Sancionada ✓' : `${ordProj.votesFor}/16 votos`}
          </span>
        </div>
        <div style="font-size:11px;color:#cbd5e1;margin-bottom:6px;">${ord.description}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-size:11px;color:#93c5fd;">Costo: $${ord.cost} M</span>
          <button
            class="btn-primary"
            data-vote-ordinance="${ord.id}"
            ${alreadyPassed || sim.isIntervened ? 'disabled' : ''}
            style="font-size:11px;padding:5px 9px;"
          >
            ${alreadyPassed ? 'Sancionada ✓' : 'Someter a Votación'}
          </button>
        </div>
      </div>
    `;
  }).join('');

  const historyHtml = sim.resolvedDossiers.length
    ? sim.resolvedDossiers
        .map(
          (d) => `
          <div class="hcd-bloc-card">
            <div style="font-size:10.5px;color:#94a3b8;">Mes ${d.month} / ${d.year} · ${d.category}</div>
            <div style="font-weight:700;color:#e2e8f0;">${d.title}</div>
            <div style="font-size:11px;color:#38bdf8;margin-top:2px;">Decisión: ${d.optionLabel}</div>
          </div>
        `
        )
        .join('')
    : '<p style="font-size:11.5px;color:#94a3b8;">Aún no se resolvieron expedientes ejecutivos.</p>';

  const objectivesHtml = (sim.objectives || [])
    .map(
      (obj) => `
      <div class="objective-card ${obj.completed ? 'completed' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong>${obj.completed ? '✅' : '🎯'} ${obj.title}</strong>
          <span class="badge-kind" style="background:${obj.completed ? '#059669' : '#334155'};color:#fff;">
            ${obj.completed ? obj.completedPeriod : 'En curso'}
          </span>
        </div>
        <div style="color:#cbd5e1;margin-top:2px;">${obj.description}</div>
        <div style="color:#93c5fd;font-size:10px;margin-top:3px;">Recompensa: ${obj.rewardText}</div>
      </div>
    `
    )
    .join('');

  container.innerHTML = `
    <div class="panel-section">
      <h3>Objetivos de Mandato <span class="badge-kind">${(sim.objectives || []).filter((o) => o.completed).length}/4</span></h3>
      ${objectivesHtml}
    </div>
    <div class="panel-section">
      <h3>Honorable Concejo Deliberante <span class="badge-kind">16 Bancas</span></h3>
      <div class="hcd-seats-row">${dotsHtml}</div>
      <div class="stats-grid-2">
        <div class="stat-box"><span>Proyección de Votos</span><strong>${proj.votesFor} / 16 (May: 9)</strong></div>
        <div class="stat-box"><span>Próxima Elección HCD</span><strong>En ${sim.council.nextElectionMonthsLeft} meses</strong></div>
      </div>
      <div style="font-size:11px;color:${sim.council.lastAuditPassed ? '#4ade80' : '#fca5a5'};margin-top:4px;">
        Última Rendición de Cuentas anual: <strong>${sim.council.lastAuditPassed ? 'Aprobada' : 'Observada / Rechazada'}</strong>
      </div>
    </div>
    ${activeDossierHtml}
    <div class="panel-section">
      <h3>Control Territorial COUT 2024 <span class="badge-kind">${sim.activeCoutExceptionsCount} excep.</span></h3>
      <div class="stats-grid-2">
        <div class="stat-box"><span>Excepciones sin Regularizar</span><strong style="color:${sim.activeCoutExceptionsCount > 0 ? '#fca5a5' : '#4ade80'};">${sim.activeCoutExceptionsCount}</strong></div>
        <div class="stat-box"><span>Rezonificaciones HCD</span><strong>${sim.cout?.rezoningsApproved || 0} aprob.</strong></div>
      </div>
      <div style="font-size:11px;color:#cbd5e1;margin-top:5px;">
        Resguardo Fitosanitario Ord. 5133/15: <strong>${sim.cout?.phytosanitaryBufferActive ? 'Reglamentado ✓' : 'Pendiente en HCD'}</strong>
      </div>
      <button id="btn-council-cout-map" class="btn-secondary" style="width:100%;margin-top:6px;font-size:11px;">🗺️ Ver Mapa de Zonificación COUT</button>
    </div>
    <div class="panel-section">
      <h3>Bloques Políticos y Negociación</h3>
      ${blocsHtml}
    </div>
    <div class="panel-section">
      <h3>Ordenanzas para Tratar</h3>
      ${ordinancesHtml}
    </div>
    <div class="panel-section">
      <h3>Expedientes Resueltos (${sim.resolvedDossiers.length})</h3>
      ${historyHtml}
    </div>
  `;

  const openDossierBtn = document.getElementById('btn-council-open-dossier');
  if (openDossierBtn) {
    openDossierBtn.addEventListener('click', openDossierModal);
  }

  const councilCoutBtn = document.getElementById('btn-council-cout-map');
  if (councilCoutBtn) {
    councilCoutBtn.addEventListener('click', () => {
      renderer.overlayMode = 'cout';
      updateOverlayButtons();
    });
  }

  container.querySelectorAll('[data-negotiate-bloc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = sim.negotiateInCouncil(btn.dataset.negotiateBloc);
      showToast(res.ok ? `Acuerdo cerrado con ${res.bloc.name} (-$${res.cost} M)` : res.message, !res.ok);
      refreshAllUI();
    });
  });

  container.querySelectorAll('[data-vote-ordinance]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = sim.voteOrdinance(btn.dataset.voteOrdinance);
      if (res.ok && res.passed) {
        showToast(`HCD aprobó: ${res.ordinance.name} (${res.votesFor}/16 votos)`);
      } else {
        showToast(res.message, true);
      }
      refreshAllUI();
    });
  });
}

function openDossierModal() {
  if (!sim.activeDossier) return;
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    document.getElementById('btn-auto-play').textContent = '⏱ Auto: Pausa';
  }

  const d = sim.activeDossier;
  document.getElementById('dossier-badge').textContent = `EXPEDIENTE · ${d.category.toUpperCase()}`;
  document.getElementById('dossier-title').textContent = d.title;
  document.getElementById('dossier-actors').textContent = `Actores involucrados: ${d.actors}`;
  document.getElementById('dossier-summary').textContent = d.summary;

  const optsEl = document.getElementById('dossier-options');
  optsEl.innerHTML = d.options
    .map(
      (opt) => `
      <button class="dossier-option-btn" data-dossier-opt="${opt.id}">
        <div class="dossier-option-title">${opt.label}</div>
        <div class="dossier-option-desc">${opt.summary}</div>
      </button>
    `
    )
    .join('');

  optsEl.querySelectorAll('[data-dossier-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = sim.resolveDossier(btn.dataset.dossierOpt);
      closeDossierModal();
      refreshAllUI();
      showToast(res.ok ? `Expediente resuelto: ${res.option.label}` : res.message, !res.ok);
    });
  });

  document.getElementById('dossier-modal').classList.remove('hidden');
}

function closeDossierModal() {
  const modal = document.getElementById('dossier-modal');
  if (modal) modal.classList.add('hidden');
}

function showInterventionModal() {
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    document.getElementById('btn-auto-play').textContent = '⏱ Auto: Pausa';
  }

  const modal = document.getElementById('intervention-modal');
  const box = document.getElementById('intervention-details');
  const rep = sim.interventionReport;

  box.innerHTML = `
    <p style="margin-bottom:8px;"><strong>Fecha de Intervención:</strong> ${rep.period}</p>
    <p style="margin-bottom:6px;color:#fca5a5;"><strong>Causales determinadas por el Tribunal de Cuentas:</strong></p>
    <ul class="trait-list" style="margin-bottom:10px;">
      ${rep.causes.map((c) => `<li>• ${c}</li>`).join('')}
    </ul>
    <div class="stats-grid-2">
      <div class="stat-box"><span>Deuda Flotante Acumulada</span><strong>$${rep.finalDebt} M</strong></div>
      <div class="stat-box"><span>Último Balance Mensual</span><strong>${formatSignedMoney(rep.lastBalance, ' M/mes')}</strong></div>
      <div class="stat-box"><span>Satisfacción Vecinal</span><strong>${rep.finalSatisfaction}%</strong></div>
      <div class="stat-box"><span>Sinergias Desarrolladas</span><strong>${rep.activeSynergiesCount} / 8</strong></div>
    </div>
  `;

  modal.classList.remove('hidden');
}

function activateTab(tabId) {
  document.querySelectorAll('.dock-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId);
  });
}

function updateOverlayButtons() {
  document.querySelectorAll('[data-overlay]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.overlay === renderer.overlayMode);
  });
  const legend = document.getElementById('map-legend');
  if (legend) {
    if (renderer.overlayMode === 'cout') {
      legend.innerHTML = COUT_ZONE_LIST.map(
        (z) => `<span><i class="dot" style="background:${z.color}"></i> ${z.code}: ${z.shortName}</span>`
      ).join('');
    } else {
      legend.innerHTML = `
        <span><i class="dot" style="background:#fbbf24"></i> Autopista RN 9 / RP 51</span>
        <span><i class="dot" style="background:#cbd5e1"></i> FC Mitre</span>
        <span><i class="dot" style="background:#fb923c"></i> FC Belgrano (Pérez Millán)</span>
        <span><i class="dot" style="background:#38bdf8"></i> Arroyo Ramallo / Las Hermanas</span>
        <span><i class="dot" style="background:#facc15"></i> Límite Recto El Paraíso–Gob. Castro</span>
        <span><i class="dot" style="background:#22d3ee"></i> Sinergia Activa</span>
      `;
    }
  }
}

function refreshAllUI() {
  updateTopHUD();
  renderNodePills();
  renderBuildToolbar();
  renderInspectorTab();
  renderBudgetTab();
  renderCouncilTab();
  renderSynergiesTab();
  renderNeighborsAndEventsTab();
}

// Eventos de botones globales
document.querySelectorAll('.dock-tab').forEach((btn) => {
  btn.addEventListener('click', () => activateTab(btn.dataset.tab));
});

document.getElementById('btn-step-month').addEventListener('click', () => {
  const hadDossier = Boolean(sim.activeDossier);
  sim.stepMonth();
  refreshAllUI();
  if (!hadDossier && sim.activeDossier && !sim.isIntervened) {
    openDossierModal();
  }
});

document.getElementById('btn-auto-play').addEventListener('click', (e) => {
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    e.target.textContent = '⏱ Auto: Pausa';
  } else {
    autoPlayInterval = setInterval(() => {
      if (!sim.isIntervened) {
        const hadDossier = Boolean(sim.activeDossier);
        sim.stepMonth();
        refreshAllUI();
        if (!hadDossier && sim.activeDossier && !sim.isIntervened) {
          openDossierModal();
        }
      }
    }, 2200);
    e.target.textContent = '⏱ Auto: Activo';
  }
});

document.getElementById('btn-open-dossier').addEventListener('click', () => {
  openDossierModal();
});

document.getElementById('btn-dossier-defer').addEventListener('click', () => {
  closeDossierModal();
});

document.getElementById('btn-reset').addEventListener('click', () => {
  sim.reset({ seed: randomSessionSeed() });
  setActiveBuildTool('inspect', null);
  document.getElementById('intervention-modal').classList.add('hidden');
  closeDossierModal();
  refreshAllUI();
  showToast('Partida reiniciada en Enero 2026 (Ciclo El Niño)');
});

document.getElementById('btn-modal-restart').addEventListener('click', () => {
  sim.reset({ seed: randomSessionSeed() });
  setActiveBuildTool('inspect', null);
  document.getElementById('intervention-modal').classList.add('hidden');
  closeDossierModal();
  refreshAllUI();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeToolId !== 'inspect') {
    setActiveBuildTool('inspect', null);
    showToast('Modo Inspección activado');
  }
});

document.querySelectorAll('[data-overlay]').forEach((btn) => {
  btn.addEventListener('click', () => {
    renderer.overlayMode = btn.dataset.overlay;
    updateOverlayButtons();
  });
});

const TRAFFIC_MODE_LABELS = {
  etiquetas: '🚛 Tránsito: Etiquetas',
  iconos: '🚛 Tránsito: Solo Vehículos',
  oculto: '🚛 Tránsito: Oculto'
};
const TRAFFIC_MODES = ['etiquetas', 'iconos', 'oculto'];

document.getElementById('btn-traffic-mode').addEventListener('click', (e) => {
  const nextIdx = (TRAFFIC_MODES.indexOf(renderer.trafficMode) + 1) % TRAFFIC_MODES.length;
  renderer.trafficMode = TRAFFIC_MODES[nextIdx];
  e.target.textContent = TRAFFIC_MODE_LABELS[renderer.trafficMode];
  e.target.classList.toggle('active', renderer.trafficMode !== 'oculto');
});

document.getElementById('btn-weather-fx').addEventListener('click', (e) => {
  renderer.weatherEffectsEnabled = !renderer.weatherEffectsEnabled;
  e.target.textContent = renderer.weatherEffectsEnabled ? '🌦️ Clima: ON' : '🌦️ Clima: OFF';
  e.target.classList.toggle('active', renderer.weatherEffectsEnabled);
});

const LABEL_MODE_LABELS = {
  compactas: '🏷️ Etiquetas: Compactas',
  hover: '🏷️ Etiquetas: Al Pasar',
  ocultas: '🏷️ Etiquetas: Ocultas'
};
const LABEL_MODES = ['compactas', 'hover', 'ocultas'];

document.getElementById('btn-label-mode').addEventListener('click', (e) => {
  const nextIdx = (LABEL_MODES.indexOf(renderer.labelMode) + 1) % LABEL_MODES.length;
  renderer.labelMode = LABEL_MODES[nextIdx];
  e.target.textContent = LABEL_MODE_LABELS[renderer.labelMode];
  e.target.classList.toggle('active', renderer.labelMode !== 'ocultas');
});

document.getElementById('btn-zoom-in').addEventListener('click', () => {
  renderer.setZoom(renderer.camera.zoom * 1.15);
});

document.getElementById('btn-zoom-out').addEventListener('click', () => {
  renderer.setZoom(renderer.camera.zoom * 0.85);
});

document.getElementById('btn-zoom-reset').addEventListener('click', () => {
  renderer.centerCamera();
});

document.getElementById('btn-toggle-dock').addEventListener('click', (e) => {
  const workspace = document.querySelector('.workspace-grid');
  if (!workspace) return;
  const collapsed = workspace.classList.toggle('dock-collapsed');
  e.target.textContent = collapsed ? '◨ Mostrar Panel' : '◧ Ocultar Panel';
  renderer.resize();
  renderer.centerCamera();
  renderer.render();
  requestAnimationFrame(() => {
    renderer.resize();
    renderer.centerCamera();
    renderer.render();
  });
});

const hudClimateCard = document.getElementById('hud-climate-card');
if (hudClimateCard) {
  hudClimateCard.addEventListener('click', () => {
    const workspace = document.querySelector('.workspace-grid');
    if (workspace && workspace.classList.contains('dock-collapsed')) {
      workspace.classList.remove('dock-collapsed');
      const toggleDockBtn = document.getElementById('btn-toggle-dock');
      if (toggleDockBtn) toggleDockBtn.textContent = '◧ Ocultar Panel';
      renderer.resize();
      renderer.centerCamera();
      renderer.render();
    }
    activateTab('tab-neighbors');
  });
}

document.getElementById('btn-toggle-extra-nodes').addEventListener('click', (e) => {
  const extraRows = document.getElementById('extra-node-rows');
  if (!extraRows) return;
  const isHidden = extraRows.classList.toggle('hidden');
  e.target.textContent = isHidden ? 'Parajes / Vecinos ▾' : 'Ocultar ▴';
  e.target.classList.toggle('active', !isHidden);
});

// Actualizar tooltip del mapa según celda bajo el cursor y herramienta activa
function updateTooltipLoop() {
  const tooltip = document.getElementById('map-tooltip');
  const c = renderer.hoveredCell;
  if (c) {
    if (activeToolId !== 'inspect') {
      const check = sim.canBuildAt(activeToolId, c.x, c.y, pendingSynergyId);
      const tName =
        activeToolId === 'place_synergy'
          ? 'Ubicar Sinergia'
          : (BUILD_TOOL_MAP[activeToolId]?.name || activeToolId);
      if (!check.valid) {
        tooltip.innerHTML = `<strong>${tName}</strong> en (${c.x}, ${c.y}): <span style="color:#fca5a5;">${check.reason}</span>`;
      } else {
        const coutBadge = check.coutZone && COUT_ZONES[check.coutZone]
          ? check.coutCompliance && !check.coutCompliance.compliant
            ? ` · <span style="color:#fbbf24;">⚠️ Excepción COUT [${check.coutZone}]</span>`
            : ` · <span style="color:#4ade80;">COUT [${check.coutZone}] Conforme ✓</span>`
          : '';
        const notes = [...check.bonuses, ...check.warnings].join(' · ');
        const rev = check.estimatedRevenue > 0 ? ` · Ingreso est.: +$${check.estimatedRevenue} M/mes` : '';
        tooltip.innerHTML = `<strong>${tName}</strong> en (${c.x}, ${c.y}) [${check.nearestNode.name}]${coutBadge} · Costo: <strong>$${check.effectiveCost} M</strong>${rev}${notes ? ` · ${notes}` : ''}`;
      }
    } else {
      const parts = [`Celda (${c.x}, ${c.y})`];
      if (c.coutZone && COUT_ZONES[c.coutZone]) {
        const z = COUT_ZONES[c.coutZone];
        parts.push(`<span style="color:${z.color};font-weight:700;">COUT [${z.code}] ${z.shortName}</span> (${z.indicators})`);
      }
      const hasExc =
        sim.playerStructures.some((s) => s.x === c.x && s.y === c.y && s.coutViolation) ||
        sim.synergyProjects.some((p) => p.active && p.gridCoords?.x === c.x && p.gridCoords?.y === c.y && p.coutViolation);
      if (hasExc) parts.push('<span style="color:#fca5a5;font-weight:700;">⚠️ Excepción COUT activa</span>');
      if (c.label) parts.push(`<strong>${c.label}</strong>`);
      if (c.building && c.building !== c.label) parts.push(`Edificio: ${c.building}`);
      if (c.road) parts.push(`Vía: ${c.road}`);
      if (c.rail) parts.push(`Ferrocarril: ${c.rail}`);
      if (c.creek) parts.push(`Curso hídrico: ${c.creek}`);
      if (c.borderLine) parts.push(`Límite: ${c.borderLine}`);
      tooltip.innerHTML = parts.join(' · ');
    }
  }
  renderer.render();
  requestAnimationFrame(updateTooltipLoop);
}

refreshAllUI();
requestAnimationFrame(updateTooltipLoop);


})();
