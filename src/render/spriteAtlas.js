// Atlas de sprites isométricos procedurales pre-renderizados (64x64 px, ancla base en x=32, y=52)

export class SpriteAtlas {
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
