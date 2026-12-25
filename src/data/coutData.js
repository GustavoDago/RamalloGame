// Datos del Código de Ordenamiento Urbano y Territorial (COUT 2024 - Decreto-Ley 8912/77)
// y Categorización Industrial por Nivel de Complejidad Ambiental (NCA - Ley Provincial 11.459)

export const COUT_ZONES = {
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

export const COUT_ZONE_LIST = Object.values(COUT_ZONES);

export const NCA_CATEGORIES = {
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

export const COUT_REZONE_COST = 140;

export const COUT_TOOL_ALLOWED_ZONES = {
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

export const COMIRSA_EXPANSION_CELLS = [
  { x: 16, y: 12 }, { x: 17, y: 12 }, { x: 18, y: 12 },
  { x: 16, y: 13 }, { x: 17, y: 13 }, { x: 18, y: 13 },
  { x: 16, y: 14 }, { x: 17, y: 14 }, { x: 18, y: 14 },
  { x: 16, y: 15 }, { x: 17, y: 15 }, { x: 18, y: 15 },
  { x: 16, y: 16 }, { x: 17, y: 16 }, { x: 18, y: 16 },
  { x: 16, y: 17 }, { x: 17, y: 17 }, { x: 18, y: 17 }
];

export function evaluateCoutCompliance(toolId, coutZone, ncaCategory = null) {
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
