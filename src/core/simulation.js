import {
  buildInitialGrid,
  GRID_SIZE,
  LOCALITIES,
  PARAJES,
  NEIGHBORS,
  TILE_TYPES
} from '../data/mapData.js';
import {
  COUT_ZONES,
  NCA_CATEGORIES,
  COUT_REZONE_COST,
  COMIRSA_EXPANSION_CELLS,
  evaluateCoutCompliance
} from '../data/coutData.js';
import { ANCHOR_COMPANIES, SYNERGY_PROJECTS } from '../data/synergiesData.js';
import { BUILD_TOOL_MAP } from '../data/buildablesData.js';
import { HCD_INITIAL_BLOCS, HCD_ORDINANCES, DOSSIER_CATALOG, EMERGENCY_DOSSIERS } from '../data/dossiersData.js';
import {
  createSeededRng,
  CLIMATE_PHASES,
  getRiverAlertLevel,
  NATURAL_HAZARDS,
  SOCIAL_AGENTS_INITIAL,
  MANDATE_OBJECTIVES
} from '../data/climateData.js';

export const WEATHER_STATES = {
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

export class RamalloSimulation {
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
