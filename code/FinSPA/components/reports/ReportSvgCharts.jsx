/**
 * @file ReportSvgCharts.jsx
 * @description Bibliothek innovativer, druckfähiger Vektor-SVG-Charts für FinBundle Pro Reports (RC10).
 * Alle Komponenten nutzen explizite xmlns, viewBox, data-pdf-chart="true", data-pdf-title & Inline-Hex-Farben
 * für gestochen scharfen 2× HiDPI PDF-Druck (Light & Dark Mode sowie Privacy Mode kompatibel).
 */

const React = require('react');

const useIsDark = () => {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
};

const getPalette = (isDark) => isDark ? {
  card: '#0f172a',
  sub: '#1e293b',
  track: '#334155',
  border: '#334155',
  text: '#f1f5f9',
  textSub: '#cbd5e1',
  muted: '#94a3b8'
} : {
  card: '#ffffff',
  sub: '#f8fafc',
  track: '#e2e8f0',
  border: '#cbd5e1',
  text: '#0f172a',
  textSub: '#334155',
  muted: '#64748b'
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));

const arcPath = (cx, cy, r, startAngleDeg, endAngleDeg) => {
  const rad = (deg) => (deg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngleDeg));
  const y1 = cy + r * Math.sin(rad(startAngleDeg));
  const x2 = cx + r * Math.cos(rad(endAngleDeg));
  const y2 = cy + r * Math.sin(rad(endAngleDeg));
  const large = Math.abs(endAngleDeg - startAngleDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

const SemiGaugeSvg = ({
  title = 'Gauge',
  value = 0,
  min = 0,
  max = 100,
  centerValue = '',
  centerSub = '',
  zones = null,
  accentColor = '#2563eb',
  ticks = [],
  height = 190
}) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const pct = clamp(((Number(value) - min) / Math.max(1e-6, max - min)) * 100, 0, 100);
  const cx = 180;
  const cy = 148;
  const r = 108;
  const startDeg = 180;
  const sweepDeg = 180;
  const activeEndDeg = startDeg + (sweepDeg * pct) / 100;

  const activeZones = Array.isArray(zones) && zones.length > 0
    ? zones
    : [{ upToPct: 33, color: '#ef4444' }, { upToPct: 66, color: '#f59e0b' }, { upToPct: 100, color: '#10b981' }];

  let prevPct = 0;
  const needleRad = (activeEndDeg * Math.PI) / 180;
  const nx = cx + (r - 12) * Math.cos(needleRad);
  const ny = cy + (r - 12) * Math.sin(needleRad);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 360 ${height}`}
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', maxWidth: '420px', maxHeight: `${height}px`, margin: '0 auto', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      {activeZones.map((z, idx) => {
        const zStart = startDeg + (sweepDeg * prevPct) / 100;
        const zEnd = startDeg + (sweepDeg * clamp(z.upToPct, prevPct, 100)) / 100;
        prevPct = clamp(z.upToPct, prevPct, 100);
        return (
          <path
            key={idx}
            d={arcPath(cx, cy, r, zStart, zEnd)}
            fill="none"
            stroke={z.color}
            strokeOpacity="0.22"
            strokeWidth="22"
            strokeLinecap="butt"
          />
        );
      })}
      {pct > 0.5 && (
        <path
          d={arcPath(cx, cy, r, startDeg, activeEndDeg)}
          fill="none"
          stroke={accentColor}
          strokeWidth="12"
          strokeLinecap="round"
        />
      )}
      {ticks.map((tk, idx) => {
        const deg = startDeg + (sweepDeg * clamp(tk.pct, 0, 100)) / 100;
        const rad = (deg * Math.PI) / 180;
        const tx = cx + (r + 24) * Math.cos(rad);
        const ty = cy + (r + 24) * Math.sin(rad) + 4;
        return (
          <text key={idx} x={tx.toFixed(1)} y={ty.toFixed(1)} textAnchor="middle" fill={C.muted} fontSize="10" fontWeight="700">
            {tk.label}
          </text>
        );
      })}
      <line x1={cx} y1={cy} x2={nx.toFixed(1)} y2={ny.toFixed(1)} stroke={C.text} strokeWidth="3" strokeLinecap="round" />
      <circle cx={cx} cy={cy} r="6.5" fill={accentColor} stroke={C.card} strokeWidth="2.5" />
      <text x={cx} y={cy - 34} textAnchor="middle" fill={C.text} fontSize="24" fontWeight="900">
        {centerValue}
      </text>
      <text x={cx} y={cy - 16} textAnchor="middle" fill={C.muted} fontSize="10.5" fontWeight="700">
        {centerSub}
      </text>
      {title && (
        <text x={cx} y={height - 10} textAnchor="middle" fill={C.textSub} fontSize="10.5" fontWeight="700">
          {title}
        </text>
      )}
    </svg>
  );
};

const DivergingBarSvg = ({ title = 'Performance', items = [], maxRows = 10, suffix = '%' }) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const clean = (items || [])
    .filter(it => it && isFinite(Number(it.value)))
    .sort((a, b) => Number(b.value) - Number(a.value));
  const selected = clean.length > maxRows
    ? [...clean.slice(0, Math.ceil(maxRows / 2)), ...clean.slice(-Math.floor(maxRows / 2))]
    : clean;

  if (selected.length === 0) return null;

  const prepared = selected.map(it => {
    const val = Number(it.value);
    const isPos = val >= 0;
    const rawLbl = String(it.label || '');
    const labelShort = rawLbl.length > 24 ? `${rawLbl.slice(0, 23)}…` : rawLbl;
    const valTxt = `${isPos ? '+' : ''}${val.toFixed(1)}${suffix}`;
    return { ...it, val, isPos, labelShort, valTxt };
  });

  const maxAbs = Math.max(1, ...prepared.map(it => Math.abs(it.val)));
  const rowH = 26;
  const topPad = 24;
  const h = topPad + prepared.length * rowH + 18;
  const w = 760;
  const labelEndX = 174;
  const plotLeft = 186;
  const plotRight = w - 16;

  const negLens = prepared.filter(it => !it.isPos).map(it => it.valTxt.length);
  const posLens = prepared.filter(it => it.isPos).map(it => it.valTxt.length);
  const hasNeg = negLens.length > 0;
  const hasPos = posLens.length > 0;
  const negValReserve = hasNeg ? Math.min(130, Math.max(60, Math.ceil(Math.max(...negLens) * 7.0) + 14)) : 12;
  const posValReserve = hasPos ? Math.min(130, Math.max(60, Math.ceil(Math.max(...posLens) * 7.0) + 14)) : 12;

  let centerX = Math.round((plotLeft + plotRight) / 2);
  let halfBarW = 180;
  if (hasNeg && hasPos) {
    const barZoneLeft = plotLeft + negValReserve;
    const barZoneRight = plotRight - posValReserve;
    centerX = Math.round((barZoneLeft + barZoneRight) / 2);
    halfBarW = Math.max(60, Math.floor((barZoneRight - barZoneLeft) / 2));
  } else if (hasPos) {
    centerX = plotLeft + 6;
    halfBarW = Math.max(80, Math.floor(plotRight - posValReserve - centerX));
  } else {
    centerX = plotRight - 6;
    halfBarW = Math.max(80, Math.floor(centerX - (plotLeft + negValReserve)));
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', width: '100%', maxHeight: '340px', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      <line x1={centerX} y1={14} x2={centerX} y2={h - 14} stroke={C.border} strokeWidth="1.5" />
      <text x={centerX} y={11} textAnchor="middle" fill={C.muted} fontSize="9.5" fontWeight="700">0{suffix}</text>

      {prepared.map((it, idx) => {
        const y = topPad + idx * rowH;
        const barW = Math.max(3, (Math.abs(it.val) / maxAbs) * halfBarW);
        const bx = it.isPos ? centerX : centerX - barW;

        return (
          <g key={idx}>
            <line x1={12} y1={y + rowH - 3} x2={w - 12} y2={y + rowH - 3} stroke={C.track} strokeOpacity="0.45" strokeWidth="0.7" />
            <text x={labelEndX} y={y + 15} textAnchor="end" fill={C.textSub} fontSize="10.5" fontWeight="700">
              {it.labelShort}
            </text>
            <rect
              x={bx.toFixed(1)}
              y={y + 4}
              width={barW.toFixed(1)}
              height={rowH - 10}
              rx="4"
              fill={it.isPos ? '#10b981' : '#ef4444'}
            />
            <text
              x={it.isPos ? (centerX + barW + 8).toFixed(1) : (centerX - barW - 8).toFixed(1)}
              y={y + 15}
              textAnchor={it.isPos ? 'start' : 'end'}
              fill={it.isPos ? '#059669' : '#dc2626'}
              fontSize="10"
              fontWeight="800"
            >
              {it.valTxt}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const MonthlyHeatmapSvg = ({
  title = 'Monthly Seasonality',
  monthValues = [],
  monthLabels = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
  formatValue = (v) => String(Math.round(v)),
  accentHex = '#10b981',
  isPrivacyMode = false
}) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const vals = Array.from({ length: 12 }, (_, i) => Math.max(0, Number(monthValues[i] || 0)));
  const maxVal = Math.max(1, ...vals);
  const cellW = 48;
  const gap = 5;
  const startX = 18;
  const w = startX * 2 + 12 * cellW + 11 * gap;
  const h = 118;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', width: '100%', maxHeight: '140px', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      {vals.map((v, i) => {
        const x = startX + i * (cellW + gap);
        const ratio = v > 0 ? clamp(v / maxVal, 0.14, 1) : 0;
        const barH = v > 0 ? Math.max(6, ratio * 52) : 3;
        const fillOpacity = v > 0 ? (0.18 + ratio * 0.72).toFixed(2) : '0';
        const txtVal = isPrivacyMode ? '••' : (v > 0 ? formatValue(v) : '—');
        const txtShort = txtVal.length > 8 ? txtVal.slice(0, 8) : txtVal;
        return (
          <g key={i}>
            <rect
              x={x}
              y={22}
              width={cellW}
              height={62}
              rx="8"
              fill={v > 0 ? accentHex : C.sub}
              fillOpacity={v > 0 ? fillOpacity : '1'}
              stroke={v > 0 ? accentHex : C.border}
              strokeOpacity={v > 0 ? '0.45' : '0.6'}
              strokeWidth="1"
            />
            <rect
              x={x + 12}
              y={78 - barH}
              width={cellW - 24}
              height={barH}
              rx="3"
              fill={v > 0 ? accentHex : C.track}
              fillOpacity="0.85"
            />
            <text x={x + cellW / 2} y={15} textAnchor="middle" fill={C.muted} fontSize="10" fontWeight="800">
              {monthLabels[i] || i + 1}
            </text>
            <text x={x + cellW / 2} y={102} textAnchor="middle" fill={v > 0 ? C.text : C.muted} fontSize="9.2" fontWeight="700">
              {txtShort}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const MultiRingSvg = ({ title = 'Progress', rings = [], centerValue = '', centerSub = '' }) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const cx = 110;
  const cy = 100;
  const baseR = 76;
  const step = 18;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 460 200"
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', width: '100%', maxWidth: '520px', maxHeight: '210px', margin: '0 auto', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      {(rings || []).slice(0, 3).map((ring, idx) => {
        const r = baseR - idx * step;
        const pct = clamp(ring.pct, 0, 100);
        const circ = 2 * Math.PI * r;
        const dashOffset = circ * (1 - pct / 100);
        return (
          <g key={idx}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.track} strokeWidth="12" />
            {pct > 0 && (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={ring.color || '#2563eb'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circ.toFixed(2)}
                strokeDashoffset={dashOffset.toFixed(2)}
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            )}
          </g>
        );
      })}
      <text x={cx} y={cy + 4} textAnchor="middle" fill={C.text} fontSize="18" fontWeight="900">{centerValue}</text>
      <text x={cx} y={cy + 20} textAnchor="middle" fill={C.muted} fontSize="9.5" fontWeight="700">{centerSub}</text>

      {(rings || []).slice(0, 3).map((ring, idx) => {
        const ly = 56 + idx * 44;
        return (
          <g key={`lg_${idx}`}>
            <rect x={222} y={ly - 10} width="12" height="12" rx="3" fill={ring.color || '#2563eb'} />
            <text x={242} y={ly} fill={C.text} fontSize="12" fontWeight="800">{ring.label}</text>
            <text x={242} y={ly + 16} fill={C.muted} fontSize="11" fontWeight="700">
              {ring.valueText || `${clamp(ring.pct, 0, 100).toFixed(1)}%`}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const BulletChartSvg = ({ title = 'Budget Bullet Chart', rows = [] }) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const w = 640;
  const h = 24 + (rows || []).length * 44;
  const barX = 160;
  const barMaxW = 330;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', width: '100%', maxHeight: '190px', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      {(rows || []).map((r, idx) => {
        const y = 18 + idx * 44;
        const maxScale = Math.max(100, Number(r.targetPct || 50) * 1.2, Number(r.actualPct || 0));
        const actW = clamp((Number(r.actualPct || 0) / maxScale) * barMaxW, 0, barMaxW);
        const tgtX = barX + clamp((Number(r.targetPct || 0) / maxScale) * barMaxW, 0, barMaxW);
        return (
          <g key={idx}>
            <text x={barX - 12} y={y + 17} textAnchor="end" fill={C.text} fontSize="11.5" fontWeight="800">
              {r.label}
            </text>
            <rect x={barX} y={y + 4} width={barMaxW} height="20" rx="6" fill={C.track} />
            <rect x={barX} y={y + 4} width={actW.toFixed(1)} height="20" rx="6" fill={r.color || '#2563eb'} />
            <line x1={tgtX.toFixed(1)} y1={y - 1} x2={tgtX.toFixed(1)} y2={y + 29} stroke={C.text} strokeWidth="2.5" strokeLinecap="round" />
            <text x={barX + barMaxW + 12} y={y + 18} textAnchor="start" fill={C.textSub} fontSize="10.5" fontWeight="800">
              {r.valueText || `${Number(r.actualPct || 0).toFixed(1)}% / ${r.targetPct}%`}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const StackedRibbonSvg = ({ title = 'Composition', segments = [], totalLabel = '' }) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const pos = (segments || []).filter(s => Number(s.value) > 0);
  const total = pos.reduce((s, x) => s + Number(x.value), 0);
  if (total <= 0) return null;

  const w = 640;
  const h = 92;
  const barX = 16;
  const barW = w - 32;
  let curX = barX;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', width: '100%', maxHeight: '110px', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      <text x={barX} y={18} fill={C.textSub} fontSize="11" fontWeight="800">{title}</text>
      {totalLabel && <text x={w - 16} y={18} textAnchor="end" fill={C.muted} fontSize="11" fontWeight="700">{totalLabel}</text>}
      {pos.map((seg, i) => {
        const segW = Math.max(4, (Number(seg.value) / total) * barW);
        const rx = i === 0 ? 6 : 0;
        const x = curX;
        curX += segW;
        return (
          <rect key={i} x={x.toFixed(1)} y={28} width={segW.toFixed(1)} height={26} rx={rx} fill={seg.color} stroke={C.card} strokeWidth="1.5" />
        );
      })}
      {pos.slice(0, 5).map((seg, i) => {
        const pct = (Number(seg.value) / total) * 100;
        const lx = barX + i * 124;
        return (
          <g key={`l_${i}`}>
            <rect x={lx} y={66} width="10" height="10" rx="2.5" fill={seg.color} />
            <text x={lx + 15} y={75} fill={C.textSub} fontSize="10" fontWeight="700">
              {String(seg.label || '').slice(0, 12)} ({pct.toFixed(0)}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
};


const AttributionSplitSvg = ({
  title = 'Performance Attribution (Price vs. FX vs. Dividends)',
  items = [], // [{ label, value, color }]
  formatValue = (v) => String(Math.round(v)),
  isPrivacyMode = false
}) => {
  const isDark = useIsDark();
  const C = getPalette(isDark);
  const rows = (items || []).filter(it => it && isFinite(Number(it.value)));
  if (rows.length === 0) return null;

  const prepared = rows.map(r => {
    const val = Number(r.value);
    const isPos = val >= 0;
    const rawLbl = String(r.label || '');
    const labelShort = rawLbl.length > 22 ? `${rawLbl.slice(0, 21)}…` : rawLbl;
    const valTxt = isPrivacyMode ? '••••' : `${isPos ? '+' : ''}${formatValue(val)}`;
    return { ...r, val, isPos, labelShort, valTxt };
  });

  const maxAbs = Math.max(1, ...prepared.map(r => Math.abs(r.val)));
  const w = 760;
  const rowH = 34;
  const topPad = 24;
  const h = topPad + prepared.length * rowH + 14;
  const labelEndX = 166;
  const plotLeft = 178;
  const plotRight = w - 16;

  // Dynamische Wert-Spaltenbreite links & rechts reservieren, damit Negativwerte nie ins Zeilenlabel ragen
  const negLens = prepared.filter(r => !r.isPos).map(r => r.valTxt.length);
  const posLens = prepared.filter(r => r.isPos).map(r => r.valTxt.length);
  const hasNeg = negLens.length > 0;
  const hasPos = posLens.length > 0;
  const negValReserve = hasNeg ? Math.min(165, Math.max(76, Math.ceil(Math.max(...negLens) * 7.2) + 14)) : 12;
  const posValReserve = hasPos ? Math.min(165, Math.max(76, Math.ceil(Math.max(...posLens) * 7.2) + 14)) : 12;

  let zeroX = Math.round((plotLeft + plotRight) / 2);
  let maxBarW = 175;
  if (hasNeg && hasPos) {
    const barZoneLeft = plotLeft + negValReserve;
    const barZoneRight = plotRight - posValReserve;
    zeroX = Math.round((barZoneLeft + barZoneRight) / 2);
    maxBarW = Math.max(60, Math.floor((barZoneRight - barZoneLeft) / 2));
  } else if (hasPos) {
    zeroX = plotLeft + 6;
    maxBarW = Math.max(80, Math.floor(plotRight - posValReserve - zeroX));
  } else {
    zeroX = plotRight - 6;
    maxBarW = Math.max(80, Math.floor(zeroX - (plotLeft + negValReserve)));
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      height="100%"
      data-pdf-chart="true"
      data-pdf-title={title}
      style={{ display: 'block', width: '100%', maxHeight: '210px', fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      <line x1={zeroX} y1={14} x2={zeroX} y2={h - 10} stroke={C.border} strokeWidth="1.5" />
      <text x={zeroX} y={11} textAnchor="middle" fill={C.muted} fontSize="9.5" fontWeight="700">0</text>

      {prepared.map((r, idx) => {
        const y = topPad + idx * rowH;
        const barW = Math.max(3, (Math.abs(r.val) / maxAbs) * maxBarW);
        const bx = r.isPos ? zeroX : zeroX - barW;
        const fillCol = r.color || (r.isPos ? '#10b981' : '#ef4444');

        return (
          <g key={idx}>
            <line x1={12} y1={y + rowH - 3} x2={w - 12} y2={y + rowH - 3} stroke={C.track} strokeOpacity="0.45" strokeWidth="0.7" />
            <text x={labelEndX} y={y + 19} textAnchor="end" fill={C.text} fontSize="11" fontWeight="800">
              {r.labelShort}
            </text>
            <rect
              x={bx.toFixed(1)}
              y={y + 6}
              width={barW.toFixed(1)}
              height={18}
              rx="4"
              fill={fillCol}
            />
            <text
              x={r.isPos ? (zeroX + barW + 8).toFixed(1) : (zeroX - barW - 8).toFixed(1)}
              y={y + 19}
              textAnchor={r.isPos ? 'start' : 'end'}
              fill={r.isPos ? '#059669' : '#dc2626'}
              fontSize="10.5"
              fontWeight="800"
            >
              {r.valTxt}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const ReportSvgCharts = {
  SemiGaugeSvg,
  DivergingBarSvg,
  MonthlyHeatmapSvg,
  MultiRingSvg,
  BulletChartSvg,
  StackedRibbonSvg,
  AttributionSplitSvg
};

module.exports = ReportSvgCharts;
