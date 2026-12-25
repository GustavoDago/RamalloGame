import { RamalloSimulation } from './core/simulation.js';
import { IsometricRenderer } from './render/isometricRenderer.js';
import { BUILD_TOOLS, BUILD_TOOL_MAP } from './data/buildablesData.js';
import { COUT_ZONES, COUT_ZONE_LIST, NCA_CATEGORIES, COUT_REZONE_COST } from './data/coutData.js';
import { HCD_ORDINANCES } from './data/dossiersData.js';
import { CLIMATE_PHASES } from './data/climateData.js';
import {
  formatSignedMoney,
  renderRevenueDonutSvg,
  renderExpenseBarsSvg,
  renderHistoryChartSvg
} from './ui/fiscalCharts.js';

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
