// Datos del ciclo macroclimático (El Niño / Neutro / La Niña), afectaciones naturales, agentes sociales/económicos y objetivos de mandato

export function createSeededRng(seed = 202604) {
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

export const CLIMATE_PHASES = {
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

export function getRiverAlertLevel(meters) {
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

export const NATURAL_HAZARDS = [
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
    affectedNodes: ['paraje_mutti', 'paraje_zino', 'costa_brava', 'las_bahamas'],
    mitigatingWorks: ['work_entoscado_mutti', 'work_puente_las_hermanas', 'ord_consorcio_vial', 'ord_plan_hidrico_nino'],
    dossierId: 'exp_emergencia_anegamiento',
    agentEffects: {
      productores_rurales: { moodDelta: -14, activityDelta: -12, reason: 'Lotes anegados y caminos de tierra intransitables en los cuarteles' },
      ganaderos_arrebeef: { moodDelta: -5, activityDelta: -4, reason: 'Demoras de camiones jaula hacia Pérez Millán por barro' }
    },
    description:
      'Lluvias acumuladas de El Niño saturan las napas y anegan los caminos de tierra en Mutti, Zino, Costa Brava y Las Bahamas, frenando la salida de cereal.'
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
    affectedNodes: ['costa_brava', 'villa_gral_savio', 'ramallo'],
    mitigatingWorks: ['work_puente_las_hermanas', 'work_acceso_sanchez', 'work_defensa_costanera_ramallo'],
    dossierId: null,
    agentEffects: {
      industria_gremios: { moodDelta: -8, activityDelta: -6, reason: 'Congestión y retrasos en el puente del Arroyo Ramallo para los operarios hacia Ternium' },
      productores_rurales: { moodDelta: -6, activityDelta: -5, reason: 'Cortes temporales en la cuenca del Arroyo Las Hermanas (Costa Brava)' },
      turismo_comercio: { moodDelta: -6, activityDelta: -6, reason: 'Marejada del sudeste afectó la ribera durante el fin de semana' }
    },
    description:
      'Vientos del sudeste repuntan la desembocadura y desbordan los arroyos Ramallo y Las Hermanas, complicando pasos rurales en Costa Brava y el acceso a Sánchez.'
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

export const SOCIAL_AGENTS_INITIAL = [
  {
    id: 'productores_rurales',
    name: 'Productores Rurales / FAA / Sociedad Rural',
    icon: '🌾',
    sector: 'Agro y Cuarteles Rurales (Zino, Mutti, Costa Brava, Las Bahamas)',
    mood: 74,
    activity: 76,
    linkedBlocId: 'vecinalismo',
    linkedNodes: ['paraje_zino', 'paraje_mutti', 'costa_brava', 'las_bahamas'],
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

export const MANDATE_OBJECTIVES = [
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
