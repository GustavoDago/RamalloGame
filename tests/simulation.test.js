import test from 'node:test';
import assert from 'node:assert/strict';
import { RamalloSimulation, WEATHER_STATES } from '../src/core/simulation.js';
import { GRID_SIZE, TILE_TYPES, FLOW_ROUTES } from '../src/data/mapData.js';
import { COUT_ZONES, COUT_REZONE_COST, evaluateCoutCompliance } from '../src/data/coutData.js';
import { NATURAL_HAZARDS } from '../src/data/climateData.js';
import { SpriteAtlas } from '../src/render/spriteAtlas.js';
import {
  formatSignedMoney,
  renderRevenueDonutSvg,
  renderExpenseBarsSvg,
  renderHistoryChartSvg
} from '../src/ui/fiscalCharts.js';

test('1. Inicialización del mapa isométrico 56x56 (3.136 celdas), 5 localidades, 5 parajes y 5 vecinos', () => {
  const sim = new RamalloSimulation();

  assert.equal(GRID_SIZE, 56);
  assert.equal(sim.grid.length, 56);
  assert.equal(sim.grid[0].length, 56);
  assert.equal(sim.grid.length * sim.grid[0].length, 3136);
  assert.equal(sim.localities.length, 5);
  assert.equal(sim.parajes.length, 5);
  assert.equal(sim.neighbors.length, 5);

  // Verificar que Planta General Savio (Ternium) esté en Villa General Savio dentro de Ramallo
  const savio = sim.getNodeById('villa_gral_savio');
  assert.ok(savio);
  assert.equal(savio.commutersFromSanNicolas, 3500);
  assert.equal(sim.grid[12][12].building, 'Planta Gral. Savio (Ternium)');

  // Verificar ubicación en grilla 56x56: Pérez Millán (x: 31, y: 41) y Paraje Mutti (x: 16, y: 31)
  const pm = sim.getNodeById('perez_millan');
  assert.equal(pm.coords.x, 31);
  assert.equal(pm.coords.y, 41);
  assert.equal(sim.grid[41][29].building, 'Frigorífico ArreBeef + Planta Biogás 1,5 MW');
  assert.equal(sim.grid[41][31].building, 'Estación Pérez Millán (FC Belgrano)');

  const mutti = sim.getNodeById('paraje_mutti');
  assert.equal(mutti.coords.x, 16);
  assert.equal(mutti.coords.y, 31);

  // Verificar cargos del Presupuesto 2026 (940 cargos)
  assert.equal(sim.totalStaffCount, 940);
});

test('2. Cálculo presupuestario: peso de Ternium ($725M/mes), tasas y masa salarial', () => {
  const sim = new RamalloSimulation();
  const budget = sim.calculateMonthlyBudget();

  // Acuerdo con Ternium de $725M/mes
  assert.equal(budget.revenues.terniumTSIH, 725);
  assert.ok(budget.revenues.total > 3500);
  assert.ok(budget.expenses.total > 3000);
  assert.ok(budget.shares.terniumPctOfOwnResources >= 20);
  assert.ok(budget.shares.hospitalShareOfExpensesPct >= 18);
});

test('3. Activación de Sinergias Industriales e IT (ej. Escoria Siderúrgica y Data Center 500kV)', () => {
  const sim = new RamalloSimulation();
  sim.treasury = 6000;

  const empBefore = sim.totalEmployment;
  const budgetBefore = sim.calculateMonthlyBudget();

  const resEscoria = sim.activateSynergy('syn_escoria_premoldeados');
  assert.equal(resEscoria.ok, true);

  const resDC = sim.activateSynergy('syn_datacenter_500kv');
  assert.equal(resDC.ok, true);

  const budgetAfter = sim.calculateMonthlyBudget();
  assert.ok(sim.totalEmployment > empBefore);
  assert.ok(budgetAfter.revenues.totalIndustrialTSIH > budgetBefore.revenues.totalIndustrialTSIH);
  // El mantenimiento vial rural se reduce un 25% gracias a la escoria de alto horno
  assert.ok(budgetAfter.expenses.ruralRoadMaintenance < budgetBefore.expenses.ruralRoadMaintenance);
});

test('4. Presión fiscal excesiva dispara Medida Cautelar de Ternium en Justicia Federal', () => {
  const sim = new RamalloSimulation();
  sim.updatePolicy('industrialTaxRegime', 'presion_fiscal');

  sim.stepMonth();
  assert.equal(sim.policies.terniumLawsuitActive, true);

  const budgetDuringLawsuit = sim.calculateMonthlyBudget();
  assert.equal(budgetDuringLawsuit.revenues.terniumTSIH, 260);
});

test('5. Castigo por desmanejo: se dispara el Decreto de Intervención del Municipio al llegar a 100% de riesgo', () => {
  const sim = new RamalloSimulation();

  // Simular crisis combinada: cautelar fiscal, loteo ambiental en El Tonelero, recorte hospitalario y deuda
  sim.treasury = 0;
  sim.floatingDebt = 4500;
  sim.updatePolicy('industrialTaxRegime', 'presion_fiscal');
  sim.updatePolicy('toneleroStatus', 'loteo_portuario_forzado');
  sim.updatePolicy('hospitalSuppliesBudget', 150);
  sim.staff.strikeActive = true;

  for (let i = 0; i < 6; i++) {
    if (!sim.isIntervened) {
      sim.stepMonth();
    }
  }

  assert.equal(sim.isIntervened, true);
  assert.equal(sim.interventionRisk, 100);
  assert.ok(sim.interventionReport);
  assert.ok(sim.interventionReport.causes.length > 0);
});

test('6. Morfología real de Ramallo: zona Pérez Millán tiene >1.4x más superficie que zona Mutti y rutas válidas', () => {
  const sim = new RamalloSimulation();

  const isInsideRamallo = (cell) =>
    cell.type !== TILE_TYPES.NEIGHBOR_LAND &&
    cell.type !== TILE_TYPES.ISLAND &&
    cell.type !== TILE_TYPES.RIVER;

  let perezMillanArea = 0;
  let muttiArea = 0;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = sim.grid[y][x];
      if (!isInsideRamallo(cell)) continue;
      if (x >= 22 && y >= 28) perezMillanArea += 1;
      if (x < 22 && y >= 22) muttiArea += 1;
    }
  }

  assert.ok(muttiArea > 0);
  assert.ok(
    perezMillanArea > muttiArea * 1.4,
    `Esperado Pérez Millán (${perezMillanArea}) > 1.4x Mutti (${muttiArea})`
  );

  // Verificar que todas las sinergias y rutas de flujo queden dentro de 0..55
  for (const syn of sim.synergyProjects) {
    for (const pt of [syn.gridCoords, syn.fromCoords, syn.toCoords]) {
      assert.ok(pt.x >= 0 && pt.x < GRID_SIZE && pt.y >= 0 && pt.y < GRID_SIZE);
    }
  }
  for (const route of FLOW_ROUTES) {
    assert.ok(route.waypoints.length >= 2);
    for (const wp of route.waypoints) {
      assert.ok(wp.x >= 0 && wp.x < GRID_SIZE && wp.y >= 0 && wp.y < GRID_SIZE);
    }
  }
});

test('7. Validación espacial (canBuildAt): jurisdicción, costa del Paraná para muelles y puente sobre arroyo', () => {
  const sim = new RamalloSimulation();

  // Bloquea construcción fuera de Ramallo (San Nicolás) y sobre canal del río
  const outsideCheck = sim.canBuildAt('zone_residencial', 2, 15);
  assert.equal(outsideCheck.valid, false);
  const riverCheck = sim.canBuildAt('zone_industrial', 22, 8);
  assert.equal(riverCheck.valid, false);

  // Muelle logístico exige celda lindera al Río Paraná
  const inlandDock = sim.canBuildAt('infra_muelle_logistico', 21, 18);
  assert.equal(inlandDock.valid, false);
  const coastalDock = sim.canBuildAt('infra_muelle_logistico', 28, 11);
  assert.equal(coastalDock.valid, true);

  // Camino consolidado permite construir puente sobre el Arroyo Ramallo (2x costo)
  const creekBridge = sim.canBuildAt('infra_camino_escoria', 8, 18);
  assert.equal(creekBridge.valid, true);
  assert.equal(creekBridge.isBridge, true);
  assert.equal(creekBridge.effectiveCost, 90);
});

test('8. Construcción y demolición directa (buildAt / demolishAt): adyacencia, humedal y reembolso', () => {
  const sim = new RamalloSimulation();
  sim.treasury = 5000;

  const popBefore = sim.totalPopulation;
  const budgetBefore = sim.calculateMonthlyBudget();

  // Construir Loteo Residencial en pampa (21, 18) lindera a RP 51 (bonus +25% TSU)
  const buildRes = sim.buildAt('zone_residencial', 21, 18);
  assert.equal(buildRes.ok, true);
  assert.equal(sim.totalPopulation, popBefore + 180);
  assert.equal(sim.treasury, 5000 - 110);
  assert.ok(buildRes.check.estimatedRevenue > 14);

  const budgetAfterRes = sim.calculateMonthlyBudget();
  assert.ok(budgetAfterRes.revenues.vecinosTSU > budgetBefore.revenues.vecinosTSU);
  assert.equal(budgetAfterRes.playerBuiltCount, 1);

  // Construir Industria sobre el humedal El Tonelero (17, 10) dispara advertencia y +12% de riesgo
  const riskBefore = sim.interventionRisk;
  const buildInd = sim.buildAt('zone_industrial', 17, 10);
  assert.equal(buildInd.ok, true);
  assert.ok(buildInd.check.warnings.length > 0);
  assert.equal(sim.interventionRisk, riskBefore + 12);

  // Demoler loteo residencial revierte población y devuelve parte del costo
  const treasuryBeforeDemolish = sim.treasury;
  const demRes = sim.demolishAt(21, 18);
  assert.equal(demRes.ok, true);
  assert.equal(sim.totalPopulation, popBefore);
  assert.equal(sim.treasury, treasuryBeforeDemolish + (Math.round(110 * 0.3) - 20));
  assert.equal(sim.grid[18][21].playerBuilt, undefined);
});

test('9. Colocación libre de Sinergia sobre el mapa (activateSynergy con coordenadas elegidas)', () => {
  const sim = new RamalloSimulation();
  sim.treasury = 6000;

  const res = sim.activateSynergy('syn_datacenter_500kv', { x: 21, y: 17 });
  assert.equal(res.ok, true);
  assert.equal(res.project.gridCoords.x, 21);
  assert.equal(res.project.gridCoords.y, 17);
  assert.equal(sim.grid[17][21].synergyId, 'syn_datacenter_500kv');
});

test('10. Sistema macroclimático El Niño / La Niña: reproducibilidad por seed, pronóstico y rotación de ciclos', () => {
  const simA = new RamalloSimulation({ seed: 123456 });
  const simB = new RamalloSimulation({ seed: 123456 });

  assert.equal(simA.weather.id, WEATHER_STATES.soleado.id);
  assert.equal(simA.weather.season, 'Verano');
  assert.equal(simA.climate.phaseId, 'el_nino');
  assert.ok(simA.climate.forecastNote.includes('El Niño') || simA.climate.forecastNote.includes('Pronóstico'));
  assert.ok(simA.climate.riverAlert);
  assert.equal(simA.history.length, 1);

  const phasesSeen = new Set([simA.climate.phaseId]);
  for (let i = 0; i < 20; i++) {
    simA.treasury = Math.max(simA.treasury, 3500);
    simB.treasury = Math.max(simB.treasury, 3500);
    simA.stepMonth();
    simB.stepMonth();
    phasesSeen.add(simA.climate.phaseId);
    assert.equal(simA.weather.id, simB.weather.id);
    assert.equal(simA.climate.phaseId, simB.climate.phaseId);
  }

  assert.ok(phasesSeen.size >= 2, 'La fase macroclimática debe rotar tras 12-18 meses');
  assert.equal(simA.history.length, 21);
  assert.ok(simA.history[20].revenue > 0);
  assert.ok(simA.history[20].expenses > 0);

  // Verificar resolución de claves en SpriteAtlas de forma segura bajo Node
  const atlas = new SpriteAtlas();
  assert.equal(atlas.resolveCellSpriteKey(simA.grid[12][12]), 'ternium_plant');
  assert.equal(atlas.resolveCellSpriteKey(simA.grid[41][29]), 'arrebeef_plant');
});

test('11. Gráficos fiscales SVG: Donut, Barras e Histórico sin NaN en 1 mes y múltiples meses', () => {
  const sim = new RamalloSimulation();

  const donut1 = renderRevenueDonutSvg(sim.lastBudgetBreakdown);
  const bars1 = renderExpenseBarsSvg(sim.lastBudgetBreakdown);
  const hist1 = renderHistoryChartSvg(sim.history);

  for (const svg of [donut1, bars1, hist1]) {
    assert.ok(svg.includes('<svg'));
    assert.ok(!svg.includes('NaN'));
  }
  assert.ok(donut1.includes('Ternium'));
  assert.ok(bars1.includes('Hospital'));
  assert.ok(hist1.includes('Tesorería'));

  for (let i = 0; i < 4; i++) sim.stepMonth();
  const hist5 = renderHistoryChartSvg(sim.history);
  assert.ok(hist5.includes('<polyline'));
  assert.ok(!hist5.includes('NaN'));
});

test('12. HCD: 16 bancas, rechazo y aprobación tras negociación en comisión, y elecciones cada 24 meses', () => {
  const sim = new RamalloSimulation();

  const initialSeats = sim.council.blocs.reduce((acc, b) => acc + b.seats, 0);
  assert.equal(initialSeats, 16);
  assert.equal(sim.council.majorityNeeded, 9);

  // Bajar apoyo de Vecinalismo y Gremial-Ambiental para forzar rechazo (< 9 votos)
  const vec = sim.council.blocs.find((b) => b.id === 'vecinalismo');
  const grem = sim.council.blocs.find((b) => b.id === 'gremial_ambiental');
  vec.support = 40;
  grem.support = 40;

  const rejected = sim.voteOrdinance('ord_consorcio_vial');
  assert.equal(rejected.ok, false);
  assert.equal(rejected.rejected, true);
  assert.ok(rejected.votesFor < 9);

  // Negociar en comisión con Vecinalismo ($180 M, +18 apoyo -> 58)
  const treasBefore = sim.treasury;
  const neg = sim.negotiateInCouncil('vecinalismo');
  assert.equal(neg.ok, true);
  assert.equal(sim.treasury, treasBefore - 180);
  assert.equal(vec.support, 58);

  const avgRoadBefore = sim.averageRuralRoadCondition;
  const passed = sim.voteOrdinance('ord_consorcio_vial');
  assert.equal(passed.ok, true);
  assert.equal(passed.passed, true);
  assert.ok(passed.votesFor >= 9);
  assert.ok(sim.council.passedOrdinances.includes('ord_consorcio_vial'));
  assert.ok(sim.averageRuralRoadCondition > avgRoadBefore);

  // Avanzar hasta cumplir el mes 24 de gestión para disparar elecciones legislativas del HCD
  while (sim.monthsElapsed < 24) {
    sim.treasury = Math.max(sim.treasury, 3000);
    sim.stepMonth();
  }
  assert.equal(sim.council.lastElectionMonth, 24);
  const postElectionSeats = sim.council.blocs.reduce((acc, b) => acc + b.seats, 0);
  assert.equal(postElectionSeats, 16);
});

test('13. Expedientes Interactivos: disparo programado en Mes 3, resolución y prevención de doble resolución', () => {
  const sim = new RamalloSimulation();
  assert.equal(sim.activeDossier, null);

  sim.stepMonth(); // monthsElapsed = 2
  assert.equal(sim.activeDossier, null);

  sim.stepMonth(); // monthsElapsed = 3 -> dispara exp_ternium_renovacion
  assert.ok(sim.activeDossier);
  assert.equal(sim.activeDossier.id, 'exp_ternium_renovacion');

  const treasBefore = sim.treasury;
  const savioBefore = sim.getNodeById('villa_gral_savio').employment;
  const ofiBefore = sim.council.blocs.find((b) => b.id === 'oficialismo').support;

  const res = sim.resolveDossier('opt_acuerdo_inversion');
  assert.equal(res.ok, true);
  assert.equal(sim.treasury, treasBefore - 90);
  assert.equal(sim.getNodeById('villa_gral_savio').employment, savioBefore + 65);
  assert.ok(sim.council.blocs.find((b) => b.id === 'oficialismo').support >= ofiBefore);
  assert.equal(sim.activeDossier, null);
  assert.equal(sim.resolvedDossiers.length, 1);

  const secondTry = sim.resolveDossier('opt_acuerdo_inversion');
  assert.equal(secondTry.ok, false);
});

test('14. El Niño - Crecida en Evacuación: evacúa vacas isleñas, daña playas/turismo y golpea agentes', () => {
  const sim = new RamalloSimulation({ seed: 999 });
  const er = sim.getNodeById('entre_rios');
  const cattleBefore = er.metrics.islandCattleHeads;
  const comBefore = sim.calculateMonthlyBudget().revenues.commercialTSIH;
  const cattleAgentBefore = sim.agents.find((a) => a.id === 'ganaderos_arrebeef').mood;
  const tourismAgentBefore = sim.agents.find((a) => a.id === 'turismo_comercio').mood;

  const floodDef = NATURAL_HAZARDS.find((h) => h.id === 'crecida_parana_evacuacion');
  sim.monthsElapsed = 5;
  sim.applyNaturalHazard(floodDef);

  assert.ok(er.metrics.riverLevelMeters >= 4.0);
  assert.ok(er.metrics.mainlandEvacuatedCattle > 5000);
  assert.ok(er.metrics.islandCattleHeads < cattleBefore);
  assert.equal(er.metrics.beachStatus, 'Clausuradas por crecida');

  const comAfter = sim.calculateMonthlyBudget().revenues.commercialTSIH;
  assert.ok(comAfter < comBefore);
  assert.ok(sim.agents.find((a) => a.id === 'ganaderos_arrebeef').mood < cattleAgentBefore);
  assert.ok(sim.agents.find((a) => a.id === 'turismo_comercio').mood < tourismAgentBefore);
  assert.ok(sim.getMapAlerts().some((a) => a.nodeId === 'entre_rios'));
});

test('15. Obras preventivas amortiguan El Niño y obras locales fortalecen bloques del HCD', () => {
  const sim = new RamalloSimulation({ seed: 555 });
  sim.treasury = 5000;
  const vecBefore = sim.council.blocs.find((b) => b.id === 'vecinalismo').support;

  const wCostanera = sim.executeLocalWork('ramallo', 'work_defensa_costanera_ramallo');
  const wCorrales = sim.executeLocalWork('perez_millan', 'work_corrales_emergencia_ganado');
  assert.equal(wCostanera.ok, true);
  assert.equal(wCorrales.ok, true);
  assert.ok(sim.council.blocs.find((b) => b.id === 'vecinalismo').support > vecBefore);

  const floodDef = NATURAL_HAZARDS.find((h) => h.id === 'crecida_parana_evacuacion');
  const mitigation = sim.getMitigationFactor(floodDef);
  assert.ok(mitigation >= 0.45);

  sim.applyNaturalHazard(floodDef);
  assert.equal(sim.climate.activeHazard.mitigationPct, Math.round(mitigation * 100));
});

test('16. Expedientes de emergencia reactivos y cumplimiento de Objetivos de Mandato', () => {
  const sim = new RamalloSimulation({ seed: 777 });
  sim.treasury = 8000;

  const floodDef = NATURAL_HAZARDS.find((h) => h.id === 'crecida_parana_evacuacion');
  sim.monthsElapsed = 5;
  sim.applyNaturalHazard(floodDef);
  const triggered = sim.checkAndTriggerDossier();
  assert.ok(triggered);
  assert.equal(triggered.id, 'exp_emergencia_crecida_evacuacion');

  const tourismMoodLow = sim.agents.find((a) => a.id === 'turismo_comercio').mood;
  const resolved = sim.resolveDossier('opt_crecida_asistencia_integral');
  assert.equal(resolved.ok, true);
  assert.ok(sim.agents.find((a) => a.id === 'turismo_comercio').mood > tourismMoodLow);

  // Activar 3 sinergias y cumplir Objetivo de Sinergias
  sim.activateSynergy('syn_escoria_premoldeados');
  sim.activateSynergy('syn_biofertilizantes');
  sim.activateSynergy('syn_datacenter_500kv');
  const synObj = sim.objectives.find((o) => o.id === 'obj_polo_sinergias');
  assert.equal(synObj.completed, true);
  assert.ok(synObj.completedPeriod);
});

test('17. Formato de moneda negativa (-$214 M/mes) y SVG histórico sin NaN ni $-', () => {
  assert.equal(formatSignedMoney(-214), '-$214 M/mes');
  assert.equal(formatSignedMoney(121), '+$121 M/mes');

  const histSvg = renderHistoryChartSvg([
    { month: 1, year: 2026, treasury: 2450, monthlyBalance: 121, satisfaction: 74, interventionRisk: 14 },
    { month: 2, year: 2026, treasury: 2236, monthlyBalance: -214, satisfaction: 72, interventionRisk: 18 }
  ]);
  assert.ok(histSvg.includes('-$214M/mes'));
  assert.ok(!histSvg.includes('$-214'));
  assert.ok(!histSvg.includes('NaN'));
});

test('18. COUT 2024: cobertura de las 6 zonas (U, C, IE, ZP, R, PA), parcelas clave y sedes sugeridas de sinergias', () => {
  const sim = new RamalloSimulation();

  const seenZones = new Set();
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = sim.grid[y][x];
      if (cell.coutZone) seenZones.add(cell.coutZone);
    }
  }
  for (const code of ['U', 'C', 'IE', 'ZP', 'R', 'PA']) {
    assert.ok(seenZones.has(code), `Falta la zona COUT ${code} en la grilla`);
  }

  assert.equal(sim.grid[18][21].coutZone, 'C'); // (21, 18) Área Complementaria
  assert.equal(sim.grid[10][17].coutZone, 'PA'); // (17, 10) El Tonelero
  assert.equal(sim.grid[12][12].coutZone, 'IE'); // (12, 12) Ternium
  assert.equal(sim.grid[11][28].coutZone, 'ZP'); // (28, 11) Costa portuaria

  // Todas las sedes sugeridas de las 8 Sinergias deben ser conformes al COUT según su NCA
  for (const proj of sim.synergyProjects) {
    assert.ok([1, 2, 3].includes(proj.ncaCategory));
    const cell = sim.grid[proj.gridCoords.y][proj.gridCoords.x];
    const comp = evaluateCoutCompliance('place_synergy', cell.coutZone, proj.ncaCategory);
    assert.equal(
      comp.compliant,
      true,
      `Sede sugerida de ${proj.id} (${proj.gridCoords.x},${proj.gridCoords.y}) en ${cell.coutZone} debería ser conforme a Cat. ${proj.ncaCategory}`
    );
  }
});

test('19. Ley 11.459 (NCA): diferenciación Cat. 1, Cat. 2 y Cat. 3 y consecuencias por excepción COUT', () => {
  const sim = new RamalloSimulation();
  sim.treasury = 6000;

  // Cat. 1 en Área Urbana (U) es conforme y sin fricción
  const urbanCell = sim.grid[11][20];
  assert.equal(urbanCell.coutZone, 'U');
  const resCat1 = sim.buildAt('zone_industrial_cat1', 20, 11);
  assert.equal(resCat1.ok, true);
  assert.equal(resCat1.structure.coutViolation, false);

  // Cat. 3 en Zona Industrial Exclusiva (IE) cerca de COMIRSA es conforme
  const ieCell = sim.grid[13][11];
  assert.equal(ieCell.coutZone, 'IE');
  const resCat3Ok = sim.buildAt('zone_industrial_cat3', 11, 13);
  assert.equal(resCat3Ok.ok, true);
  assert.equal(resCat3Ok.structure.coutViolation, false);

  // Cat. 3 en Área Urbana (U) entra como excepción crítica con fuerte suba de riesgo y caída ambiental
  const riskBefore = sim.interventionRisk;
  const gremBefore = sim.council.blocs.find((b) => b.id === 'gremial_ambiental').support;
  const resCat3Bad = sim.buildAt('zone_industrial_cat3', 21, 11);
  assert.equal(resCat3Bad.ok, true);
  assert.equal(resCat3Bad.structure.coutViolation, true);
  assert.equal(resCat3Bad.structure.coutViolationSeverity, 'critica');
  assert.ok(sim.interventionRisk >= riskBefore + 16);
  assert.ok(sim.council.blocs.find((b) => b.id === 'gremial_ambiental').support < gremBefore);
  assert.equal(sim.activeCoutExceptionsCount, 1);

  // Al demoler la excepción, desaparece el conteo activo
  const dem = sim.demolishAt(21, 11);
  assert.equal(dem.ok, true);
  assert.equal(sim.activeCoutExceptionsCount, 0);
});

test('20. Loteo residencial en Área Rural (R): excepción Ord. 5133/15 y mitigación por ordenanza', () => {
  const sim = new RamalloSimulation();
  sim.treasury = 4000;

  // Buscar una celda rural pura libre
  const ruralCell = sim.grid[35][20];
  assert.equal(ruralCell.coutZone, 'R');

  const prodBefore = sim.agents.find((a) => a.id === 'productores_rurales').mood;
  const vecBefore = sim.council.blocs.find((b) => b.id === 'vecinalismo').support;
  const budgetBefore = sim.calculateMonthlyBudget();

  const buildRuralHouse = sim.buildAt('zone_residencial', 20, 35);
  assert.equal(buildRuralHouse.ok, true);
  assert.equal(buildRuralHouse.structure.coutViolation, true);
  assert.ok(sim.agents.find((a) => a.id === 'productores_rurales').mood < prodBefore);
  assert.ok(sim.council.blocs.find((b) => b.id === 'vecinalismo').support < vecBefore);

  const budgetAfter = sim.calculateMonthlyBudget();
  assert.ok(budgetAfter.revenues.campoRedVial <= budgetBefore.revenues.campoRedVial);

  // Sancionar Ordenanza de Resguardo Fitosanitario Ord. 5133/15
  sim.council.blocs.forEach((b) => { b.support = 70; });
  const ordRes = sim.voteOrdinance('ord_franja_fitosanitaria');
  assert.equal(ordRes.ok, true);
  assert.equal(sim.cout.phytosanitaryBufferActive, true);
});

test('21. Rezonificación puntual en HCD (proposeRezoneCell): rechazo, negociación y regularización de excepción', () => {
  const sim = new RamalloSimulation();
  sim.treasury = 5000;

  // Construir Ind. Cat. 3 por excepción sobre parcela Complementaria (21, 18) -> R/C fuera de IE
  const exc = sim.buildAt('zone_industrial_cat3', 21, 18);
  assert.equal(exc.ok, true);
  assert.equal(exc.structure.coutViolation, true);
  assert.equal(sim.activeCoutExceptionsCount, 1);

  // Forzar rechazo en el HCD bajando apoyo de bloques clave
  sim.council.blocs.forEach((b) => { b.support = 40; });
  const rejected = sim.proposeRezoneCell(21, 18, 'IE');
  assert.equal(rejected.ok, false);
  assert.equal(rejected.rejected, true);
  assert.equal(sim.grid[18][21].coutZone, 'C');

  // Negociar mayoría en el HCD y aprobar rezonificación a IE
  sim.negotiateInCouncil('oficialismo');
  sim.negotiateInCouncil('oficialismo');
  sim.negotiateInCouncil('oposicion_productiva');
  const treasBefore = sim.treasury;
  const approved = sim.proposeRezoneCell(21, 18, 'IE');

  assert.equal(approved.ok, true);
  assert.equal(approved.passed, true);
  assert.equal(approved.regularized, true);
  assert.equal(sim.treasury, treasBefore - COUT_REZONE_COST);
  assert.equal(sim.grid[18][21].coutZone, 'IE');
  assert.equal(sim.activeCoutExceptionsCount, 0);
  assert.equal(sim.cout.rezoningsApproved, 1);
});

test('22. Expedientes COUT (Mes 5 y Mes 11) y Ordenanza de Ampliación IE COMIRSA', () => {
  const sim = new RamalloSimulation({ seed: 2026 });
  sim.treasury = 6000;

  // Mes 3: Ternium; avanzar y resolver para llegar a Mes 5 (exp_cout_industria_cat3)
  while (sim.monthsElapsed < 5) {
    if (sim.activeDossier) {
      sim.resolveDossier(sim.activeDossier.options[0].id);
    }
    sim.stepMonth();
  }
  assert.equal(sim.activeDossier?.id, 'exp_cout_industria_cat3');
  const r5 = sim.resolveDossier('opt_cat3_redirigir_comirsa');
  assert.equal(r5.ok, true);

  // Avanzar a Mes 11 para verificar exp_cout_loteo_rural_5133
  while (sim.monthsElapsed < 11) {
    if (sim.activeDossier) {
      sim.resolveDossier(sim.activeDossier.options[0].id);
    }
    sim.stepMonth();
  }
  assert.equal(sim.activeDossier?.id, 'exp_cout_loteo_rural_5133');
  const r11 = sim.resolveDossier('opt_loteo_redirigir_complementaria');
  assert.equal(r11.ok, true);

  // Sancionar Ordenanza de Ampliación COMIRSA y verificar expansión de Zona IE
  sim.council.blocs.forEach((b) => { b.support = 75; });
  assert.equal(sim.grid[14][17].coutZone, 'C');
  const ordComirsa = sim.voteOrdinance('ord_ampliacion_comirsa_cout');
  assert.equal(ordComirsa.ok, true);
  assert.equal(sim.grid[14][17].coutZone, 'IE');
});
