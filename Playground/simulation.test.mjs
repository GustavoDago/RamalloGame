import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import esbuild from './node_modules/esbuild/lib/main.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Bundle Playground/simulation.ts in memory with a pure-Node stub for ./utils
const buildResult = await esbuild.build({
  entryPoints: [path.join(__dirname, 'simulation.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  plugins: [
    {
      name: 'stub-browser-utils',
      setup(build) {
        build.onResolve({filter: /^\.\/utils$/}, () => ({
          path: 'virtual-pure-utils',
          namespace: 'virtual',
        }));
        build.onLoad({filter: /.*/, namespace: 'virtual'}, () => ({
          contents: `
            export function clamp(val, min, max) {
              return Math.min(max, Math.max(min, val));
            }
            export function createSeededRandom(seed) {
              let s = seed | 0;
              return () => {
                s = (s + 0x6d2b79f5) | 0;
                let t = Math.imul(s ^ (s >>> 15), s | 1);
                t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
                return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
              };
            }
          `,
          loader: 'js',
        }));
      },
    },
  ],
});

const bundledCode = buildResult.outputFiles[0].text;
const dataUrl = `data:text/javascript;base64,${Buffer.from(bundledCode, 'utf8').toString('base64')}`;
const sim = await import(dataUrl);

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err instanceof Error ? err.stack : String(err)}`);
    failed += 1;
  }
}

/** Helper to force-activate a module cleanly in tests for scenario setup. */
function activateModuleInstant(state, moduleId, dualMode) {
  let s = {...state, treasury: Math.max(state.treasury, 10000)};
  const res = sim.attachModule(s, moduleId, dualMode);
  assert.equal(
    res.ok,
    true,
    `Expected ${moduleId} to attach cleanly, got: ${res.message}`,
  );
  s = res.state;
  const att = sim.getAttachment(s, moduleId);
  const steps = att.monthsRemaining;
  for (let i = 0; i < steps; i++) {
    s = {...s, pendingExpediente: null};
    s = sim.advanceMonth(s, true).state;
  }
  const activeAtt = sim.getAttachment(s, moduleId);
  assert.equal(
    activeAtt.status,
    'active',
    `Expected ${moduleId} to become active after ${steps} months`,
  );
  return s;
}

console.log('\n=== Intendencia de Ramallo — Modo Estrategia 2040 Test Suite ===\n');

test('1. Catalog integrity: 24 unique modules, 11 anchors (1..3 slots), 10x scale, 8 base synergies intact', () => {
  assert.equal(sim.MODULAR_MODULES.length, 24, 'Must define all 24 modules');
  assert.equal(sim.MODULAR_ANCHORS.length, 11, 'Must define all 11 anchors');

  const expectedIds = [
    'M1.1-PRK', 'M1.2-PRK', 'M1.3-PRK',
    'M2.1-ACE', 'M2.2-ACE', 'M2.3-PRT', 'M2.4-MAD',
    'M3.1-FRG', 'M3.2-FRG', 'M3.3-COP',
    'MC.1-COO', 'MC.2-COO', 'MC.3-COO',
    'M4.1-E1', 'M4.2-E2', 'M4.3-E3',
    'M5.1-FER', 'M5.2-HOS', 'M5.3-PAL',
    'M6.1-TRN', 'M6.2-ZEE',
    'M7.1-GEO', 'M7.2-TER', 'M7.3-PAT',
  ];
  const actualIds = sim.MODULAR_MODULES.map((m) => m.id);
  for (const id of expectedIds) {
    assert.ok(actualIds.includes(id), `Missing module ID ${id}`);
  }
  assert.equal(new Set(actualIds).size, 24, 'All 24 module IDs must be unique');

  // Verify 1 M CR_real = 10 M CR_nom bridge on every module
  for (const mod of sim.MODULAR_MODULES) {
    assert.equal(mod.capexNom, mod.capexReal * 10, `${mod.id} capexNom = 10x capexReal`);
    assert.equal(
      mod.monthlyNetNom,
      Math.round(mod.monthlyNetReal * 10),
      `${mod.id} monthlyNetNom = 10x monthlyNetReal`,
    );
  }

  // Verify finite slots 1..3 on all 11 anchors and full module coverage
  const anchorCovered = new Set();
  for (const anchor of sim.MODULAR_ANCHORS) {
    assert.ok(
      anchor.maxSlots >= 1 && anchor.maxSlots <= 3,
      `Anchor ${anchor.id} maxSlots (${anchor.maxSlots}) must be in 1..3`,
    );
    for (const mId of anchor.moduleIds) {
      assert.ok(!anchorCovered.has(mId), `Duplicate module ${mId} across anchors`);
      anchorCovered.add(mId);
    }
  }
  assert.equal(anchorCovered.size, 24, 'All 24 modules assigned across 11 anchors');
  assert.ok(
    sim.MODULAR_ANCHORS.some((a) => a.id === 'coospral_water'),
    'coospral_water anchor must exist',
  );

  // Verify 8 1st-order synergies preserved without duplication
  const state = sim.createInitialSimState();
  assert.equal(state.synergies.length, 8, '8 base 1st-order synergies preserved');
  for (const syn of state.synergies) {
    assert.ok(!actualIds.includes(syn.id), `Base synergy ${syn.id} must not duplicate modular IDs`);
  }
});

test('2. COOSPRAL placement at (108,70) & (82,70), avoiding camino_mitre_tierra (86,68), & Month 1 baselines', () => {
  const state = sim.createInitialSimState();
  const rootTile = sim.getTile(state.tiles, 108, 70);
  const vrTile = sim.getTile(state.tiles, 82, 70);
  const mitreDirtTile = sim.getTile(state.tiles, 86, 68);

  assert.equal(rootTile?.landmark?.kind, 'coospral_water');
  assert.equal(rootTile?.landmark?.id, 'lm_coospral');
  assert.equal(rootTile?.landmark?.isRoot, true);
  assert.equal(vrTile?.landmark?.kind, 'coospral_water');
  assert.equal(vrTile?.landmark?.id, 'lm_coospral_vr');
  assert.equal(mitreDirtTile?.trunkRoad, 'dirt', '(86,68) camino_mitre_tierra preserved');
  assert.equal(mitreDirtTile?.landmark, undefined, '(86,68) not overwritten by COOSPRAL');

  assert.equal(sim.getAnchorForTile(rootTile), 'coospral_water');
  assert.equal(sim.getAnchorForTile(vrTile), 'coospral_water');

  // Exact Month 1 contracts
  assert.deepEqual(state.waterService, {
    waterSupplyCapacityM3Day: 14000,
    wastewaterTreatmentPct: 62,
    reclaimedWaterM3Day: 0,
    coospralNetworkStressPct: 24,
    coolingReliefMW: 0,
  });
  assert.deepEqual(state.talentAudit, {
    eestTalentIndex: 32,
    humanSkillCoveragePct: 72,
    auditorCertLevel: 0,
    reprogrammedLegacyCount: 0,
  });
  assert.deepEqual(state.geoparkThermal, {
    geoparkVisitorIndex: 18,
    barrancaConservationPct: 74,
    thermalEffluentDeltaC: 0,
    campingHermanasBufferOk: true,
    lasHermanasCarryingCapPct: 32,
    paInfractionCount: 0,
  });
  assert.equal(state.strategyPhase, 1);
  assert.equal(state.aiEngIndex, 1.0);
  assert.equal(state.firmPowerMW, 180);
  assert.equal(state.riverCoolingBudgetMW, 420);
});

test('3. Real prerequisite locks: EEST >= 38/40/45, Cert >= 1/2, MC.1-COO, Doble Llave, AI compression <= 45%', () => {
  let state = sim.createInitialSimState();
  state = {...state, treasury: 50000};

  // Before EEST & AI inflection: locked checks
  const evalM32 = sim.evaluateModuleAttachment(state, 'M3.2-FRG');
  assert.equal(evalM32.canAttach, false);
  assert.ok(evalM32.reasons.some((r) => r.includes('38')), 'M3.2-FRG requires EEST >= 38');
  assert.ok(evalM32.reasons.some((r) => r.includes('M3.1-FRG')), 'M3.2-FRG requires M3.1-FRG');

  const evalM24 = sim.evaluateModuleAttachment(state, 'M2.4-MAD');
  assert.equal(evalM24.canAttach, false);
  assert.ok(evalM24.reasons.some((r) => r.includes('40')), 'M2.4-MAD requires EEST >= 40');

  const evalM23 = sim.evaluateModuleAttachment(state, 'M2.3-PRT');
  assert.equal(evalM23.canAttach, false);
  assert.ok(evalM23.reasons.some((r) => r.includes('45')), 'M2.3-PRT requires EEST >= 45');
  assert.ok(evalM23.reasons.some((r) => r.includes('Nivel 1')), 'M2.3-PRT requires Cert >= 1');

  const evalMc2 = sim.evaluateModuleAttachment(state, 'MC.2-COO');
  assert.equal(evalMc2.canAttach, false);
  assert.ok(evalMc2.reasons.some((r) => r.includes('MC.1-COO')), 'MC.2-COO requires MC.1-COO');

  const evalMc3 = sim.evaluateModuleAttachment(state, 'MC.3-COO');
  assert.equal(evalMc3.canAttach, false);
  assert.ok(evalMc3.reasons.some((r) => r.includes('MC.1-COO')), 'MC.3-COO requires MC.1-COO');

  const evalM72 = sim.evaluateModuleAttachment(state, 'M7.2-TER');
  assert.equal(evalM72.canAttach, false);
  assert.ok(evalM72.reasons.some((r) => r.includes('MC.1-COO')), 'M7.2-TER requires MC.1-COO');
  assert.ok(evalM72.reasons.some((r) => r.includes('Nivel 1')), 'M7.2-TER requires Cert >= 1');

  const evalM61 = sim.evaluateModuleAttachment(state, 'M6.1-TRN');
  assert.equal(evalM61.canAttach, false);
  assert.ok(evalM61.reasons.some((r) => r.includes('Doble Llave')), 'M6.1-TRN requires Doble Llave');
  assert.ok(evalM61.reasons.some((r) => r.includes('Mes 19')), 'M6.1-TRN requires Tycoons window Mes 19+');

  const evalM62 = sim.evaluateModuleAttachment(state, 'M6.2-ZEE');
  assert.equal(evalM62.canAttach, false);
  assert.ok(evalM62.reasons.some((r) => r.includes('Doble Llave')), 'M6.2-ZEE requires Doble Llave');
  assert.ok(evalM62.reasons.some((r) => r.includes('Nivel 2')), 'M6.2-ZEE requires Cert >= 2');

  // Verify AI build compression capped at 45% and never violates floorPhysicalMonths
  assert.ok(sim.computeAiCompression(1.0) === 0);
  assert.ok(sim.computeAiCompression(100.0) <= 0.45);
  const m61Def = sim.getModuleDef('M6.1-TRN');
  assert.equal(
    sim.computeEffectiveBuildMonths(m61Def, 50),
    m61Def.floorPhysicalMonths,
    'Physical floor must never be breached by AI compression',
  );

  // Activate M4.1-E1 -> talent jumps 32 -> 52, cert jumps 0 -> 1
  state = activateModuleInstant(state, 'M4.1-E1');
  assert.equal(state.talentAudit.eestTalentIndex, 52);
  assert.equal(state.talentAudit.auditorCertLevel, 1);

  // Now M2.3-PRT unlocks!
  assert.equal(sim.evaluateModuleAttachment(state, 'M2.3-PRT').canAttach, true);

  // Activate M4.3-E3 -> cert jumps to 3 (floor(76/25)=3), unlocks M5.3-PAL
  state = activateModuleInstant(state, 'M4.3-E3');
  assert.ok(state.talentAudit.auditorCertLevel >= 2);
  state = activateModuleInstant(state, 'M5.3-PAL');
  assert.equal(state.dobleLlaveActive, true, 'Doble Llave active once M4.3-E3 + M5.3-PAL active');

  // Advance to Month 19+ to confirm AI inflection (>=1.8 at Month 10+) and Tycoons window
  while ((state.year - 2026) * 12 + state.month < 19) {
    state = {...state, pendingExpediente: null, treasury: 50000};
    state = sim.advanceMonth(state, true).state;
  }
  assert.ok(state.aiEngIndex >= 1.8, 'aiEngIndex >= 1.80 after Month 10');
  assert.equal(state.strategyPhase, 2, 'Phase 2 starts at Month 19');
  assert.equal(sim.evaluateModuleAttachment(state, 'M6.1-TRN', 'r').canAttach, true);
  assert.equal(sim.evaluateModuleAttachment(state, 'M6.2-ZEE', 'K').canAttach, true);

  // Attach M6.1-TRN in r mode, then toggle to K mode
  state = activateModuleInstant(state, 'M6.1-TRN', 'r');
  const rkBefore = state.rkSpectrum;
  const renBefore = state.variableRenewableMW;
  const toggleRes = sim.toggleDualModuleMode(state, 'M6.1-TRN', 'K');
  assert.equal(toggleRes.ok, true);
  state = toggleRes.state;
  assert.equal(sim.getAttachment(state, 'M6.1-TRN').dualMode, 'K');
  assert.ok(state.rkSpectrum > rkBefore, 'Toggling M6.1-TRN to K shifts rkSpectrum positive');
  assert.ok(state.variableRenewableMW < renBefore, 'Toggling M6.1-TRN to K switches solar-BESS to 500 kV firm power');
});

test('4. Cross-sector loops: COOSPRAL water relief, 2027 500 kV crowding-out & M1.3-PRK mitigation', () => {
  let state = sim.createInitialSimState();
  state = {...state, treasury: 50000};

  // Activate MC.1-COO + MC.2-COO
  state = activateModuleInstant(state, 'MC.1-COO');
  assert.ok(state.waterService.wastewaterTreatmentPct >= 95);
  assert.ok(state.waterService.reclaimedWaterM3Day >= 7800);

  state = activateModuleInstant(state, 'MC.2-COO');
  assert.equal(state.waterService.coolingReliefMW, 45, 'MC.2-COO provides +45 MW river cooling relief');
  assert.ok(state.waterService.waterSupplyCapacityM3Day > 20000);

  // Advance into 2027+ (Month 20) without M1.3-PRK -> crowding-out rises
  while ((state.year - 2026) * 12 + state.month < 20) {
    state = {...state, pendingExpediente: null, treasury: 50000};
    state = sim.advanceMonth(state, true).state;
  }
  const crowdingWithoutM13 = state.energyCrowdingOutPct;
  assert.ok(crowdingWithoutM13 > 10, `Expected 2027 crowding-out > 10%, got ${crowdingWithoutM13}`);

  // Activate M4.3-E3 (Cert >= 2) + M1.3-PRK -> crowding-out drops sharply
  state = activateModuleInstant(state, 'M4.3-E3');
  state = activateModuleInstant(state, 'M1.3-PRK');
  for (let i = 0; i < 4; i++) {
    state = {...state, pendingExpediente: null, treasury: 50000};
    state = sim.advanceMonth(state, true).state;
  }
  assert.ok(
    state.energyCrowdingOutPct < crowdingWithoutM13,
    `M1.3-PRK must cut crowding-out (${state.energyCrowdingOutPct} < ${crowdingWithoutM13})`,
  );
});

test('5. A° Las Hermanas / Camping Club Independiente exclusion, PA protection & thermal closure penalty', () => {
  let state = sim.createInitialSimState();
  state = {...state, treasury: 50000};
  state = activateModuleInstant(state, 'MC.1-COO');
  state = activateModuleInstant(state, 'M4.1-E1');

  // Verify exclusion zone rejects Camping box (124, 74) and Paso El Tonelero PA (81, 35)
  assert.equal(sim.isInsideHermanasExclusion(124, 74), true);
  assert.equal(sim.isInsidePasoToneleroPA(81, 35), true);

  const badCamping = sim.evaluateModuleAttachment(state, 'M7.2-TER', undefined, [124, 74]);
  assert.equal(badCamping.canAttach, false);
  assert.ok(badCamping.reasons.some((r) => r.includes('Camping')));

  const badPA = sim.evaluateModuleAttachment(state, 'M7.2-TER', undefined, [81, 35]);
  assert.equal(badPA.canAttach, false);
  assert.ok(badPA.reasons.some((r) => r.includes('PA')));

  // Dry C parcel (116, 92) is accepted!
  const goodDry = sim.evaluateModuleAttachment(state, 'M7.2-TER', undefined, [116, 92]);
  assert.equal(goodDry.canAttach, true);

  // Activate M7.2-TER + M7.1-GEO WITHOUT M7.3-PAT -> carrying cap exceeds 100% -> triggers thermal closure penalty!
  state = activateModuleInstant(state, 'M7.2-TER');
  const incomeBeforeClosure = state.budget.modularIncome;
  assert.ok(incomeBeforeClosure >= 140);

  // Trigger thermal breach via Expediente option (exact penalty check)
  const expThermal = sim.SCHEDULED_COUT_EXPEDIENTES[22];
  assert.ok(expThermal, 'Month 22 Aguas Termales Expediente must exist');
  const badOption = expThermal.options.find((o) => o.triggerThermalClosure);
  assert.ok(badOption, 'Must include thermal closure option');

  const preRisk = state.interventionRisk;
  const preStress = state.watershedStressIndex;
  const preAmb = state.agents.find((a) => a.id === 'ambiental').mood;
  const preLab = state.hcdBlocks.find((b) => b.id === 'laboral').support;

  state = sim.resolveExpediente({...state, pendingExpediente: expThermal}, badOption);

  assert.equal(state.thermalClosed, true, 'Thermal complex must be closed');
  assert.equal(sim.getAttachment(state, 'M7.2-TER').status, 'suspended');
  assert.equal(state.interventionRisk, Math.min(100, preRisk + 14), '+14% risk penalty');
  assert.equal(state.watershedStressIndex, Math.min(100, preStress + 18), '+18 watershed stress penalty');
  assert.equal(state.agents.find((a) => a.id === 'ambiental').mood, Math.max(0, preAmb - 16), '-16 ambiental penalty');
  assert.equal(state.hcdBlocks.find((b) => b.id === 'laboral').support, Math.max(0, preLab - 12), '-12 laboral penalty');
  assert.ok(
    state.budget.modularIncome < incomeBeforeClosure,
    'Thermal canon must be suspended during thermal closure',
  );
});

test('6. Streamlined municipal policy stances & +3 Meses pacing helper', () => {
  let state = sim.createInitialSimState();
  const baseNet = state.budget.netBalance;

  state = sim.setMunicipalPolicyStance(state, 'austeridad');
  assert.equal(state.policyStance, 'austeridad');
  assert.ok(state.budget.netBalance > baseNet, 'Austeridad improves net balance');

  state = sim.setMunicipalPolicyStance(state, 'expansion_social');
  assert.equal(state.policyStance, 'expansion_social');
  assert.ok(state.budget.netBalance < baseNet, 'Expansión Social increases spending');

  state = sim.setMunicipalPolicyStance(state, 'equilibrio');
  assert.equal(state.policyStance, 'equilibrio');

  const res = sim.advanceMonths(state, 3, true);
  assert.ok(res.monthsAdvanced >= 1 && res.monthsAdvanced <= 3);
});

test('7. All 3 Victory Archetypes and all 4 Collapse States evaluate cleanly', () => {
  const base = sim.createInitialSimState();

  // 4 Collapse States
  assert.equal(
    sim.evaluateVictoryAndCollapse({...base, interventionRisk: 100}).collapseReason,
    'intervencion_fiscal',
  );
  assert.equal(
    sim.evaluateVictoryAndCollapse({...base, corporateCaptureRisk: 85}).collapseReason,
    'captura_corporativa',
  );
  assert.equal(
    sim.evaluateVictoryAndCollapse({...base, watershedStressIndex: 92}).collapseReason,
    'colapso_hidrico_ambiental',
  );
  assert.equal(
    sim.evaluateVictoryAndCollapse({
      ...base,
      year: 2033,
      month: 2,
      energyCrowdingOutPct: 40,
      talentAudit: {...base.talentAudit, eestTalentIndex: 32},
    }).collapseReason,
    'obsolescencia_2033',
  );

  // Helper to construct active module list cleanly
  const mkActive = (ids) =>
    ids.map((id) => {
      const def = sim.getModuleDef(id);
      return {
        moduleId: id,
        anchorId: def.anchorId,
        slotIndex: def.slotIndex,
        status: 'active',
        monthsRemaining: 0,
        totalBuildMonths: def.baseBuildMonths,
        loadRatio: 1,
        placedGx: def.gx,
        placedGz: def.gz,
      };
    });

  // Victory 1: Polo K
  const poloKState = sim.recomputeStrategyMetrics({
    ...base,
    rkSpectrum: 45,
    sovereignFund: 600,
    interventionRisk: 12,
    corporateCaptureRisk: 22,
    watershedStressIndex: 30,
    democraticLegitimacy: 78,
    modularAttachments: mkActive([
      'M1.1-PRK', 'M2.1-ACE', 'M2.3-PRT', 'MC.1-COO',
      'MC.2-COO', 'M4.1-E1', 'M4.3-E3', 'M5.3-PAL',
    ]),
  });
  assert.equal(
    sim.evaluateVictoryAndCollapse(poloKState).victoryArchetype,
    'polo_k',
  );

  // Victory 2: Polo r
  const poloRState = sim.recomputeStrategyMetrics({
    ...base,
    rkSpectrum: -48,
    sovereignFund: 550,
    interventionRisk: 10,
    corporateCaptureRisk: 15,
    watershedStressIndex: 20,
    energyCrowdingOutPct: 4,
    democraticLegitimacy: 84,
    modularAttachments: mkActive([
      'M1.2-PRK', 'M2.4-MAD', 'M3.1-FRG', 'M3.3-COP',
      'MC.1-COO', 'M4.2-E2', 'M7.1-GEO', 'M7.3-PAT',
    ]),
  });
  assert.equal(
    sim.evaluateVictoryAndCollapse(poloRState).victoryArchetype,
    'polo_r',
  );

  // Victory 3: Híbrida Soberana
  const hybridState = sim.recomputeStrategyMetrics({
    ...base,
    rkSpectrum: 4,
    sovereignFund: 700,
    interventionRisk: 12,
    corporateCaptureRisk: 18,
    watershedStressIndex: 25,
    energyCrowdingOutPct: 6,
    democraticLegitimacy: 86,
    modularAttachments: mkActive([
      'M1.3-PRK', 'MC.1-COO', 'MC.2-COO', 'M4.1-E1',
      'M4.2-E2', 'M4.3-E3', 'M5.2-HOS', 'M5.3-PAL',
    ]),
  });
  assert.equal(
    sim.evaluateVictoryAndCollapse(hybridState).victoryArchetype,
    'hibrida_soberana',
  );
});

test('8. Bug fixes: (a) Local Work tiles reserved in evaluatePlacement; (b) demolish updates locality & prevents park/CAPS risk spam', () => {
  let state = sim.createInitialSimState();

  // (a) Planned Local Work tile (104, 66) -> w_hospital_guardia must be blocked
  const workTileCheck = sim.evaluatePlacement(state, 104, 66, 'park_forest');
  assert.equal(workTileCheck.valid, false, 'Planned Local Work tile (104,66) must be reserved');
  assert.ok(workTileCheck.reason?.includes('Guardia Hospital'), 'Should explain work reservation');

  // Complete the work and confirm it remains blocked
  const execRes = sim.executeLocalWork(state, 'ramallo', 'w_hospital_guardia');
  assert.equal(execRes.ok, true);
  state = execRes.state;
  const completedWorkCheck = sim.evaluatePlacement(state, 104, 66, 'park_forest');
  assert.equal(completedWorkCheck.valid, false, 'Completed Local Work tile (104,66) must stay reserved');

  // (b) Park / CAPS build + demolish spam must NOT reduce risk or inflate locality satisfaction
  // Find a valid empty U tile in ramallo
  const emptyTile = state.tiles.find(
    (t) =>
      t.localityId === 'ramallo' &&
      t.coutZone === 'U' &&
      t.terrain === 'urban_ground' &&
      !t.landmark &&
      !t.building &&
      !t.synergyId &&
      t.trunkRoad === 'none' &&
      t.trunkRail === 'none' &&
      sim.evaluatePlacement(state, t.gx, t.gz, 'park_forest').valid,
  );
  assert.ok(emptyTile, 'Should find a free urban tile in Ramallo');

  state = {...state, interventionRisk: 30};
  const riskStart = state.interventionRisk;
  const locSatStart = state.localities.find((l) => l.id === 'ramallo').satisfaction;

  const built = sim.applyTileAction(state, emptyTile.gx, emptyTile.gz, 'park_forest');
  assert.equal(built.ok, true);
  assert.equal(built.state.interventionRisk, riskStart - 2, 'Park lowers risk by 2');
  assert.ok(
    built.state.localities.find((l) => l.id === 'ramallo').satisfaction > locSatStart,
    'Park increases locality satisfaction',
  );

  const demolished = sim.applyTileAction(built.state, emptyTile.gx, emptyTile.gz, 'demolish');
  assert.equal(demolished.ok, true);
  assert.equal(
    demolished.state.interventionRisk,
    riskStart,
    'Demolishing park restores exact original risk (no risk-spam exploit!)',
  );
  assert.equal(
    demolished.state.localities.find((l) => l.id === 'ramallo').satisfaction,
    locSatStart,
    'Demolishing park restores locality satisfaction',
  );
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) {
  process.exit(1);
}
