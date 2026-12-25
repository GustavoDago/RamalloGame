import { GRID_SIZE, TILE_TYPES, FLOW_ROUTES } from '../data/mapData.js';
import { COUT_ZONES } from '../data/coutData.js';
import { SpriteAtlas } from './spriteAtlas.js';

export class IsometricRenderer {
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
      costa_brava: { dx: 46, dy: 16 },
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
