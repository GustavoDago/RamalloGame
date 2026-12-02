import test from 'node:test';
import assert from 'node:assert/strict';
import { RamalloSimulation, WEATHER_STATES } from '../src/core/simulation.js';
import { GRID_SIZE, TILE_TYPES, FLOW_ROUTES } from '../src/data/mapData.js';
import { SpriteAtlas } from '../src/render/spriteAtlas.js';
import {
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

test('10. Sistema climático y estacional: evolución determinista y registro histórico completo', () => {
  const sim = new RamalloSimulation();
  assert.equal(sim.weather.id, WEATHER_STATES.soleado.id);
  assert.equal(sim.weather.season, 'Verano');
  assert.equal(sim.history.length, 1);

  const seenWeathers = new Set([sim.weather.id]);
  for (let i = 0; i < 7; i++) {
    sim.stepMonth();
    seenWeathers.add(sim.weather.id);
    if (sim.month === 7) {
      assert.equal(sim.weather.id, 'bajante_parana');
      const er7 = sim.getNodeById('entre_rios');
      assert.equal(er7.metrics.riverLevelMeters, 1.45);
    }
  }

  assert.equal(sim.month, 8);
  assert.equal(sim.weather.id, 'humo_islas');
  assert.equal(sim.weather.season, 'Invierno');

  const er8 = sim.getNodeById('entre_rios');
  assert.ok(er8.metrics.smokeRisk >= 68);
  assert.ok(seenWeathers.has('cosecha_optima'));
  assert.ok(seenWeathers.has('lluvia_sudestada'));
  assert.ok(seenWeathers.has('bajante_parana'));
  assert.ok(seenWeathers.has('humo_islas'));
  assert.equal(sim.history.length, 8);
  assert.ok(sim.history[7].revenue > 0);
  assert.ok(sim.history[7].expenses > 0);

  // Verificar resolución de claves en SpriteAtlas de forma segura bajo Node
  const atlas = new SpriteAtlas();
  assert.equal(atlas.resolveCellSpriteKey(sim.grid[12][12]), 'ternium_plant');
  assert.equal(atlas.resolveCellSpriteKey(sim.grid[41][29]), 'arrebeef_plant');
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
