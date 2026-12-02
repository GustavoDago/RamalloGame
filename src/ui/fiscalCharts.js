// Gráficos fiscales SVG autocontenidos (cero dependencias externas, compatibles con Node y navegador)

export function formatSignedMoney(value, suffix = ' M/mes') {
  const num = Number(value) || 0;
  const formatted = Math.abs(num).toLocaleString('es-AR');
  return `${num >= 0 ? '+' : '-'}$${formatted}${suffix}`;
}

export function renderRevenueDonutSvg(budget) {
  const rev = budget.revenues;
  const total = Math.max(1, rev.total);

  const items = [
    { label: 'Ternium TSIH', value: rev.terniumTSIH, color: '#ef4444' },
    { label: 'Otras Ind. / Sinerg.', value: rev.otherIndustrialTSIH, color: '#f97316' },
    { label: 'Coparticipación', value: rev.coparticipacion, color: '#3b82f6' },
    { label: 'Comercio SIATSEH', value: rev.commercialTSIH, color: '#06b6d4' },
    {
      label: 'Vecinos / Campo / Cam.',
      value: rev.vecinosTSU + rev.campoRedVial + rev.transitoPesado,
      color: '#22c55e'
    }
  ];

  const cx = 56;
  const cy = 65;
  const r = 38;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const circles = items
    .map((item) => {
      const pct = item.value / total;
      const segLen = Math.max(0, pct * circ);
      const circle = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${item.color}" stroke-width="16" stroke-dasharray="${segLen.toFixed(2)} ${(circ - segLen).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" />`;
      offset += segLen;
      return circle;
    })
    .join('');

  const legend = items
    .map((item, idx) => {
      const y = 20 + idx * 21;
      const pct = Math.round((item.value / total) * 100);
      return `
        <rect x="114" y="${y - 8}" width="8" height="8" rx="2" fill="${item.color}" />
        <text x="126" y="${y}" fill="#cbd5e1" font-size="9.5" font-family="Inter,system-ui,sans-serif">${item.label}</text>
        <text x="255" y="${y}" text-anchor="end" fill="#f8fafc" font-weight="700" font-size="9.5" font-family="Inter,system-ui,sans-serif">${pct}%</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 260 130" width="100%" role="img" aria-label="Composición de ingresos municipales">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1e293b" stroke-width="16" />
      ${circles}
      <text x="${cx}" y="${cy - 3}" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-family="Inter,system-ui,sans-serif">Ingresos</text>
      <text x="${cx}" y="${cy + 10}" text-anchor="middle" fill="#f8fafc" font-weight="700" font-size="11" font-family="Inter,system-ui,sans-serif">$${total.toLocaleString('es-AR')}M</text>
      ${legend}
    </svg>
  `;
}

export function renderExpenseBarsSvg(budget) {
  const exp = budget.expenses;
  const total = Math.max(1, exp.total);

  const bars = [
    { label: 'Sueldos Admin / HCD', value: exp.wageAdmin, color: '#38bdf8' },
    {
      label: 'Hospital Gomendio (Total)',
      value: exp.wageHospital + exp.hospitalSupplies,
      color: '#f43f5e'
    },
    { label: 'Mantenimiento Urbano', value: exp.urbanMaintenance, color: '#eab308' },
    { label: 'Red Vial Rural', value: exp.ruralRoadMaintenance, color: '#a3e635' },
    {
      label: 'Obras y Deuda Flotante',
      value: exp.worksMaintenance + exp.debtService,
      color: '#a855f7'
    }
  ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const barMaxW = 148;
  const barX = 136;

  const rows = bars
    .map((b, idx) => {
      const y = 18 + idx * 21;
      const w = Math.max(2, (b.value / maxVal) * barMaxW);
      const pct = Math.round((b.value / total) * 100);
      return `
        <text x="4" y="${y}" fill="#cbd5e1" font-size="9.5" font-family="Inter,system-ui,sans-serif">${b.label}</text>
        <rect x="${barX}" y="${y - 8}" width="${barMaxW}" height="9" rx="3" fill="rgba(15,23,42,0.75)" />
        <rect x="${barX}" y="${y - 8}" width="${w.toFixed(1)}" height="9" rx="3" fill="${b.color}" />
        <text x="356" y="${y}" text-anchor="end" fill="#f8fafc" font-weight="700" font-size="9.5" font-family="Inter,system-ui,sans-serif">$${b.value}M (${pct}%)</text>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 360 116" width="100%" role="img" aria-label="Estructura de gastos municipales">
      ${rows}
    </svg>
  `;
}

export function renderHistoryChartSvg(history) {
  const safeHist = Array.isArray(history) && history.length > 0
    ? history
    : [{ month: 1, year: 2026, treasury: 0, monthlyBalance: 0, satisfaction: 74, interventionRisk: 14 }];

  const slice = safeHist.slice(-18);
  const padL = 12;
  const padR = 12;
  const padT = 22;
  const padB = 22;
  const plotW = 360 - padL - padR;
  const plotH = 128 - padT - padB;

  const maxTreasury = Math.max(1000, ...slice.map((h) => Number(h.treasury) || 0));
  const last = slice[slice.length - 1];

  const getX = (idx) => {
    if (slice.length === 1) return padL + plotW * 0.15;
    return padL + (idx / (slice.length - 1)) * plotW;
  };
  const getTreasuryY = (val) => {
    const ratio = Math.max(0, Math.min(1, (Number(val) || 0) / maxTreasury));
    return padT + plotH - ratio * plotH;
  };
  const getPctY = (val) => {
    const ratio = Math.max(0, Math.min(1, (Number(val) || 0) / 100));
    return padT + plotH - ratio * plotH;
  };

  const treasuryPts = slice.map((h, i) => `${getX(i).toFixed(1)},${getTreasuryY(h.treasury).toFixed(1)}`);
  const riskPts = slice.map((h, i) => `${getX(i).toFixed(1)},${getPctY(h.interventionRisk).toFixed(1)}`);
  const satPts = slice.map((h, i) => `${getX(i).toFixed(1)},${getPctY(h.satisfaction).toFixed(1)}`);

  let treasurySeries = '';
  let riskSeries = '';
  let satSeries = '';

  if (slice.length === 1) {
    const x0 = getX(0).toFixed(1);
    treasurySeries = `<circle cx="${x0}" cy="${getTreasuryY(last.treasury).toFixed(1)}" r="3.5" fill="#38bdf8" />`;
    riskSeries = `<circle cx="${x0}" cy="${getPctY(last.interventionRisk).toFixed(1)}" r="3" fill="#f87171" />`;
    satSeries = `<circle cx="${x0}" cy="${getPctY(last.satisfaction).toFixed(1)}" r="3" fill="#4ade80" />`;
  } else {
    const firstX = getX(0).toFixed(1);
    const lastX = getX(slice.length - 1).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    const areaD = `M ${firstX},${baseY} L ${treasuryPts.join(' L ')} L ${lastX},${baseY} Z`;

    treasurySeries = `
      <path d="${areaD}" fill="rgba(56, 189, 248, 0.16)" />
      <polyline fill="none" stroke="#38bdf8" stroke-width="2" points="${treasuryPts.join(' ')}" />
      <circle cx="${lastX}" cy="${getTreasuryY(last.treasury).toFixed(1)}" r="3" fill="#38bdf8" />
    `;
    riskSeries = `<polyline fill="none" stroke="#f87171" stroke-width="1.6" stroke-dasharray="4 3" points="${riskPts.join(' ')}" />`;
    satSeries = `<polyline fill="none" stroke="#4ade80" stroke-width="1.5" points="${satPts.join(' ')}" />`;
  }

  const bal = Number(last.monthlyBalance) || 0;
  const balTxt = formatSignedMoney(bal, 'M/mes');
  const balColor = bal >= 0 ? '#4ade80' : '#f87171';

  return `
    <svg viewBox="0 0 360 128" width="100%" role="img" aria-label="Evolución histórica de Tesorería, Riesgo de Intervención y Satisfacción">
      <line x1="${padL}" y1="${padT + plotH}" x2="${360 - padR}" y2="${padT + plotH}" stroke="rgba(148,163,184,0.28)" stroke-width="1" />
      <line x1="${padL}" y1="${padT + plotH * 0.5}" x2="${360 - padR}" y2="${padT + plotH * 0.5}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3" />
      ${treasurySeries}
      ${satSeries}
      ${riskSeries}
      <text x="8" y="13" fill="#38bdf8" font-weight="700" font-size="8.8" font-family="Inter,system-ui,sans-serif">● Caja $${(Number(last.treasury) || 0).toLocaleString('es-AR')}M</text>
      <text x="190" y="13" text-anchor="middle" fill="${balColor}" font-weight="700" font-size="8.8" font-family="Inter,system-ui,sans-serif">Bal: ${balTxt}</text>
      <text x="352" y="13" text-anchor="end" fill="#f87171" font-size="8.8" font-family="Inter,system-ui,sans-serif">┈ Riesgo ${last.interventionRisk}%</text>
      <text x="12" y="121" fill="#94a3b8" font-size="9" font-family="Inter,system-ui,sans-serif">Inicio ${slice[0].month}/${slice[0].year}</text>
      <text x="180" y="121" text-anchor="middle" fill="#4ade80" font-size="9" font-family="Inter,system-ui,sans-serif">— Satisfacción ${last.satisfaction}%</text>
      <text x="348" y="121" text-anchor="end" fill="#94a3b8" font-size="9" font-family="Inter,system-ui,sans-serif">Actual ${last.month}/${last.year}</text>
    </svg>
  `;
}
