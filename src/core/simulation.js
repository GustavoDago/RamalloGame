import {
  buildInitialGrid,
  GRID_SIZE,
  LOCALITIES,
  PARAJES,
  NEIGHBORS,
  TILE_TYPES
} from '../data/mapData.js';
import { ANCHOR_COMPANIES, SYNERGY_PROJECTS } from '../data/synergiesData.js';
import { BUILD_TOOL_MAP } from '../data/buildablesData.js';
import { HCD_INITIAL_BLOCS, HCD_ORDINANCES, DOSSIER_CATALOG } from '../data/dossiersData.js';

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
  constructor() {
    this.reset();
  }

  reset() {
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
    this.lastCouncilVote = null;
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
        weatherId: this.weather.id
      }
    ];
    this.eventLog = [
      {
        month: 1,
        year: 2026,
        type: 'info',
        title: 'Inicio de Gestión Municipal 2026',
        text: 'El Concejo Deliberante convalidó el acuerdo con Ternium ($725M/mes indexados) y el Presupuesto 2026 con 940 cargos. Administrá las 5 localidades y 5 parajes sin caer en causal de Intervención.'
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

    // Ajuste por mercado internacional (Hidrovía / Mundo)
    const worldNode = this.neighbors.find((n) => n.id === 'hidrovia_mundo');
    const beefFactor = worldNode.metrics.beefExportIndex / 100;
    const soyFactor = worldNode.metrics.soyPriceUSD / 410;
    otherBigIndustryRevenue = Math.round(
      210 * soyFactor + 155 * beefFactor + 85 + 145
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
      (this.completedWorks.has('work_centro_comercial_vr') ? 60 : 0) +
      (this.completedWorks.has('work_circuito_turismo_rural') ? 35 : 0) +
      (this.completedWorks.has('work_parque_historico_tonelero') ? 30 : 0);

    const commercialWeatherFactor = this.weather ? this.weather.commercialFactor : 1.0;
    const commercialTSIH = Math.round(
      (380 * commercialActivityFactor + commercialWorkBonus + playerComRev) *
        this.policies.commercialTaxMultiplier *
        commercialWeatherFactor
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
    const campoRedVial = Math.round(
      (395 * ruralCompliance + playerRuralRev) * this.policies.ruralRoadTaxMultiplier
    );

    // E. Tasa de Tránsito Pesado (Pesos y Dimensiones)
    const truckWorkBonus =
      (this.completedWorks.has('work_playa_camiones_vr') ? 55 : 0) +
      (this.completedWorks.has('work_acceso_sanchez') ? 85 : 0);
    const portWeatherFactor = this.weather ? this.weather.portFactor : 1.0;
    const transitoPesado = Math.round(
      (255 * soyFactor + truckWorkBonus + playerTruckRev) *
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

  updateWeather() {
    const season = this.getSeason(this.month);
    let stateKey = 'soleado';
    if (this.month === 3 || this.month === 4 || this.month === 11) {
      stateKey = 'cosecha_optima';
    } else if (this.month === 5 || this.month === 10) {
      stateKey = 'lluvia_sudestada';
    } else if (this.month === 7) {
      stateKey = 'bajante_parana';
    } else if (this.month === 8) {
      stateKey = 'humo_islas';
    }
    this.weather = { ...WEATHER_STATES[stateKey], season };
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

    this.updateWeather();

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

    // 6. Eventos dinámicos regionales del Sandbox
    this.triggerPeriodicRegionalEvents();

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

    // 9. Disparar Expediente interactivo si corresponde por mes de gestión
    this.checkAndTriggerDossier();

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
      weatherId: this.weather.id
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

    // El flujo de camiones desde Pergamino y Arrecifes por la RP 51 depende del estado vial y de la tasa al camión
    const truckPenalty = (this.policies.truckDimensionTaxMultiplier - 1) * 3500;
    perg.metrics.grainTrucksPerMonth = Math.max(
      8000,
      Math.round(14500 - truckPenalty + (this.averageRuralRoadCondition - 65) * 60)
    );

    // Ciclo estacional del río Paraná e islas entrerrianas
    const seasonalDelta = Math.sin((this.month / 12) * Math.PI * 2) * 0.45;
    if (this.weather && this.weather.id === 'bajante_parana') {
      er.metrics.riverLevelMeters = 1.45;
      er.metrics.smokeRisk = 28;
    } else if (this.weather && this.weather.id === 'humo_islas') {
      er.metrics.riverLevelMeters = 1.85;
      er.metrics.smokeRisk = 68;
    } else {
      er.metrics.riverLevelMeters = Number(
        Math.max(1.2, Math.min(4.8, 3.0 + seasonalDelta)).toFixed(2)
      );
      er.metrics.smokeRisk = 18;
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

    // 5. Conflicto ambiental en El Tonelero
    if (this.policies.toneleroStatus === 'loteo_portuario_forzado') {
      delta += 14;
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
      isBridge: false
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
        isBridge: false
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
        isBridge: false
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
      let interventionRiskDelta = -5;

      if (cell.type === TILE_TYPES.WETLAND) {
        interventionRiskDelta = 12;
        warnings.push('⚠️ Invade humedal El Tonelero (+12% Riesgo de Intervención)');
      }

      return {
        valid: true,
        reason: '',
        effectiveCost,
        bonuses: [`+${project.jobsCreated} empleos en ${nearestNode.name}`],
        warnings,
        nearestNode,
        estimatedRevenue: project.monthlyTSIHBonus,
        satisfactionDelta: 5,
        interventionRiskDelta,
        isBridge: false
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
      if (cell.type === TILE_TYPES.WETLAND) {
        interventionRiskDelta += 12;
        warnings.push('⚠️ Daño al humedal Paso El Tonelero (+12% Riesgo de Intervención)');
      }
    } else if (toolId === 'infra_muelle_logistico') {
      if (hasRoadOrRailAdj) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.2);
        bonuses.push('Conexión terrestre al muelle (+20%)');
      }
      if (cell.type === TILE_TYPES.WETLAND) {
        interventionRiskDelta += 12;
        warnings.push('⚠️ Daño al humedal Paso El Tonelero (+12% Riesgo de Intervención)');
      }
    } else if (toolId === 'infra_desvio_ferro') {
      if (nearAnchorCluster) {
        estimatedRevenue = Math.round(estimatedRevenue * 1.25);
        bonuses.push('Carga ferroviaria junto a polo industrial (+25%)');
      }
    } else if (toolId === 'srv_reserva_parque') {
      if (cell.type === TILE_TYPES.WETLAND) {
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
      isBridge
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
      } else if (toolId === 'zone_industrial') {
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
      roadBoost: tool.roadBoost || 0
    };
    this.playerStructures.push(structure);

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
    if (this.grid[y] && this.grid[y][x]) {
      const cell = this.grid[y][x];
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

    const riskDelta = check ? check.interventionRiskDelta : -5;
    this.interventionRisk = Math.max(0, Math.min(100, this.interventionRisk + riskDelta));
    this.lastBudgetBreakdown = this.calculateMonthlyBudget();

    this.logEvent(
      check && check.warnings.length > 0 ? 'warning' : 'success',
      `Nueva Sinergia Productiva Activa: ${project.name}`,
      `Se invirtieron $${effectiveCost}M en (${x}, ${y}). Genera +${project.jobsCreated} empleos directos en ${targetNode ? targetNode.name : 'el partido'} y +$${project.monthlyTSIHBonus}M/mes en recaudación TSIH.${check && check.warnings.length ? ` ${check.warnings.join(' · ')}` : ''}`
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

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();

    this.logEvent(
      'success',
      `Obra Inaugurada en ${node.name}: ${work.name}`,
      `Inversión de $${effectiveCost}M completada. ${work.description}`
    );

    return { ok: true, work, effectiveCost };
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

    for (const bloc of this.council.blocs) {
      let target = bloc.support;
      if (bloc.id === 'oficialismo') {
        const debtPenalty = this.floatingDebt > 1500 ? -15 : 0;
        const riskPenalty = this.interventionRisk > 65 ? -18 : 0;
        target = sat * 0.95 + debtPenalty + riskPenalty;
      } else if (bloc.id === 'vecinalismo') {
        target = roadAvg * 0.55 + pmSat * 0.45 - 6;
      } else if (bloc.id === 'oposicion_productiva') {
        const tsuPenalty = (this.policies.tsuMultiplier - 1.0) * 35;
        const roadTaxPenalty = (this.policies.ruralRoadTaxMultiplier - 1.0) * 35;
        target = 50 + regimeDelta - tsuPenalty - roadTaxPenalty;
      } else if (bloc.id === 'gremial_ambiental') {
        const strikePenalty = this.staff.strikeActive ? -15 : 0;
        let envDelta = 0;
        if (this.policies.toneleroStatus === 'loteo_portuario_forzado') envDelta = -25;
        else if (this.policies.toneleroStatus === 'protegido' || this.policies.toneleroStatus === 'reserva_activa') envDelta = 8;
        target = this.staff.unionMood * 0.78 + strikePenalty + envDelta;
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

    this.lastBudgetBreakdown = this.calculateMonthlyBudget();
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
    const nextDossier = DOSSIER_CATALOG.find(
      (d) => !this.triggeredDossierIds.has(d.id) && this.monthsElapsed >= d.triggerMonth
    );
    if (!nextDossier) return null;

    this.triggeredDossierIds.add(nextDossier.id);
    this.activeDossier = structuredClone(nextDossier);
    this.logEvent(
      'warning',
      `Expediente en Despacho: ${nextDossier.title}`,
      `${nextDossier.category} · ${nextDossier.actors}`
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

    this.logEvent(
      'info',
      `Expediente Resuelto: ${dossier.title}`,
      `Resolución adoptada: ${option.label}`
    );
    return { ok: true, dossier, option };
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
