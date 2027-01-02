/**
 * @file Sparkline.jsx
 * @description Ausgelagerter interaktiver SVG-Sparkline mit Hover-Tooltip für Asset- & Bank-Header (RC10).
 */

const React = require('react');
const { useState, useEffect } = React;

const Sparkline = ({ dataSeries, dateSeries, title, secondarySeries = null, primaryLabel = '', secondaryLabel = '', pctOverride = null }) => {
    const [hoveredIdx, setHoveredIdx] = useState(null);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
    const [isPrivacyMode, setIsPrivacyMode] = useState(() =>
        typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)
    );

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPriv = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
        window.addEventListener('finspa-privacy-change', onPriv);
        return () => window.removeEventListener('finspa-privacy-change', onPriv);
    }, []);

    if (!dataSeries || dataSeries.length < 2) return null;
    
    let startIndex = 0;
    while (startIndex < dataSeries.length - 1 && dataSeries[startIndex] === 0) {
        startIndex++;
    }
    let plotData = dataSeries.slice(startIndex);
    let plotDates = dateSeries ? dateSeries.slice(startIndex) : [];
    let plotSecondary = secondarySeries ? secondarySeries.slice(startIndex) : null;
    if (plotData.length < 2) {
        plotData = dataSeries;
        plotDates = dateSeries || [];
        plotSecondary = secondarySeries;
    }

    const min = Math.min(...plotData);
    const max = Math.max(...plotData);
    const range = max - min || 1;

    const secMin = plotSecondary && plotSecondary.length === plotData.length ? Math.min(...plotSecondary) : 0;
    const secMax = plotSecondary && plotSecondary.length === plotData.length ? Math.max(...plotSecondary) : 1;
    const secRange = secMax - secMin || 1;
    
    const timestamps = plotDates.map(dateStr => new Date(dateStr).getTime());
    const minTime = timestamps.length > 0 ? timestamps[0] : 0;
    const maxTime = timestamps.length > 0 ? timestamps[timestamps.length - 1] : 0;
    const timeRange = maxTime - minTime || 1; 
    
    const paddingX = 7;
    const paddingY = 7;
    const bottomPadding = 16; 
    const width = 216;   
    const height = 74; 

    const chartHeight = height - bottomPadding;

    const getX = (i) => {
        let xPct;
        if (timestamps.length === plotData.length && timeRange > 0) {
            xPct = (timestamps[i] - minTime) / timeRange;
        } else {
            xPct = plotData.length > 1 ? i / (plotData.length - 1) : 0;
        }
        return paddingX + xPct * (width - paddingX * 2);
    };

    const getCoords = (d, i) => {
        const x = getX(i);
        const y = chartHeight - paddingY - ((d - min) / range) * (chartHeight - paddingY * 2);
        return { x, y };
    };

    const getSecCoords = (d, i) => {
        const x = getX(i);
        const y = chartHeight - paddingY - ((d - secMin) / secRange) * (chartHeight - paddingY * 2);
        return { x, y };
    };

    const points = plotData.map((d, i) => `${getCoords(d, i).x},${getCoords(d, i).y}`).join(' L ');
    const secPoints = (plotSecondary && plotSecondary.length === plotData.length)
        ? plotSecondary.map((d, i) => `${getSecCoords(d, i).x},${getSecCoords(d, i).y}`).join(' L ')
        : null;
    const firstPt = getCoords(plotData[0], 0);
    const lastPt = getCoords(plotData[plotData.length - 1], plotData.length - 1);
    const areaPath = `M ${firstPt.x},${chartHeight} L ${points} L ${lastPt.x},${chartHeight} Z`;

    const firstVal = plotData[0];
    const lastVal = plotData[plotData.length - 1];
    const computedPct = pctOverride !== null ? pctOverride : (Math.abs(firstVal) > 1e-6 ? ((lastVal - firstVal) / Math.abs(firstVal)) * 100 : null);
    const isPositive = computedPct !== null ? computedPct >= 0 : lastVal >= firstVal;
    const strokeColor = isPositive ? '#10b981' : '#ef4444'; 
    const gradientId = `sparkline-grad-${title.replace(/[^a-zA-Z0-9]/g, '')}-${plotData.length}`;

    const handleMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const clientX = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
        const mouseX = rect.width > 0 ? ((clientX - rect.left) / rect.width) * width : 0;
        
        let closestIdx = 0;
        let minDiff = Infinity;
        
        for (let i = 0; i < plotData.length; i++) {
            const ptX = getCoords(plotData[i], i).x;
            const diff = Math.abs(mouseX - ptX);
            if (diff < minDiff) {
                minDiff = diff;
                closestIdx = i;
            }
        }
        
        setHoveredIdx(closestIdx);
        const coords = getCoords(plotData[closestIdx], closestIdx);
        const cssX = rect.width > 0 ? (coords.x / width) * rect.width : coords.x;
        const clampedLocalX = Math.min(Math.max(cssX, 36), Math.max(36, (rect.width || width) - 36));
        const placeBelow = rect.top < 75;
        setTooltipPos({
            x: coords.x,
            y: coords.y,
            fixedLeft: rect.left + clampedLocalX,
            fixedTop: placeBelow ? (rect.bottom + 8) : (rect.top - 6),
            placeBelow
        });
    };

    return (
        <div className="flex flex-col items-center justify-center shrink-0 group relative" title={title}>
            <div className="bg-gray-50/80 dark:bg-slate-800/40 border border-gray-200 dark:border-slate-700/60 rounded-xl px-2 pt-2 pb-1 shadow-xs transition-all duration-300 group-hover:shadow-md group-hover:border-gray-300 dark:group-hover:border-slate-600 relative">
                <svg 
                    viewBox={`0 0 ${width} ${height}`}
                    className="w-[156px] h-[56px] sm:w-[216px] sm:h-[74px] overflow-visible cursor-crosshair"
                    onMouseMove={handleMouseMove}
                    onTouchStart={handleMouseMove}
                    onTouchMove={handleMouseMove}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onTouchEnd={() => setHoveredIdx(null)}
                >
                    <defs>
                        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.2" />
                            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
                        </linearGradient>
                    </defs>
                    
                    <line x1={paddingX} y1={firstPt.y} x2={width - paddingX} y2={firstPt.y} stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3,3" className="dark:stroke-slate-600" />
                    <line x1={paddingX} y1={chartHeight} x2={width - paddingX} y2={chartHeight} stroke="#e2e8f0" strokeWidth="1" strokeLinecap="round" className="dark:stroke-slate-700" />
                    <line x1={paddingX} y1={paddingY - 3} x2={paddingX} y2={chartHeight} stroke="#e2e8f0" strokeWidth="1" strokeLinecap="round" className="dark:stroke-slate-700" />

                    {(() => {
                        const ticks = [];
                        let lastMonth = -1;
                        let lastYear = -1;
                        plotDates.forEach((dateStr, i) => {
                            if (!dateStr) return;
                            const [yyyy, mm] = dateStr.split('-');
                            const year = parseInt(yyyy, 10);
                            const month = parseInt(mm, 10);
                            if (month !== lastMonth || year !== lastYear || i === 0) {
                                ticks.push({ i, year, month, dateStr });
                                lastMonth = month;
                                lastYear = year;
                            }
                        });
                        
                        const renderTicks = [];
                        let lastX = -50;
                        ticks.forEach(t => {
                            const x = getCoords(plotData[t.i], t.i).x;
                            if (x - lastX > 22) { 
                                renderTicks.push({ ...t, x });
                                lastX = x;
                            }
                        });

                        const monthNames = ['J','F','M','A','M','J','J','A','S','O','N','D'];
                        
                        return renderTicks.map((t, idx) => {
                            const isJan = t.month === 1;
                            const showYear = isJan || (idx === 0 && renderTicks.length < 5);
                            const label = showYear ? `'${t.year.toString().slice(-2)}` : monthNames[t.month - 1];
                            
                            return (
                                <g key={idx}>
                                    <line x1={t.x} y1={chartHeight} x2={t.x} y2={chartHeight + 2.5} stroke="#cbd5e1" className="dark:stroke-slate-600" strokeWidth="1" />
                                    <text x={t.x} y={chartHeight + 12} fontSize={showYear ? "9.5" : "8.5"} fontWeight={showYear ? "bold" : "normal"} fill="#94a3b8" className="dark:fill-slate-500" textAnchor="middle">
                                        {label}
                                    </text>
                                </g>
                            );
                        });
                    })()}

                    <path d={areaPath} fill={`url(#${gradientId})`} />
                    <path d={`M ${points}`} fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />

                    {secPoints && (
                        <path d={`M ${secPoints}`} fill="none" stroke="#6366f1" strokeWidth="1.6" strokeDasharray="3,2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
                    )}
                    
                    {plotData.map((d, i) => {
                        const { x, y } = getCoords(d, i);
                        const isLast = i === plotData.length - 1;
                        const isCurrentHovered = hoveredIdx === i;
                        return (
                            <circle 
                                key={i} 
                                cx={x} 
                                cy={y} 
                                r={isCurrentHovered ? "4" : (isLast ? "2.5" : "1.4")} 
                                className="fill-white dark:fill-slate-900 transition-all pointer-events-none" 
                                stroke={strokeColor} 
                                strokeWidth={isCurrentHovered ? "2" : (isLast ? "1.5" : "1")} 
                            />
                        );
                    })}

                    {hoveredIdx !== null && (
                        <line 
                            x1={getCoords(plotData[hoveredIdx], hoveredIdx).x} 
                            y1={paddingY - 3} 
                            x2={getCoords(plotData[hoveredIdx], hoveredIdx).x} 
                            y2={chartHeight} 
                            stroke={strokeColor} 
                            strokeWidth="1" 
                            strokeDasharray="2,2"
                            className="pointer-events-none"
                        />
                    )}
                </svg>

                {hoveredIdx !== null && (
                    <div 
                        className="fixed bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white text-[10px] py-1.5 px-2.5 rounded-lg shadow-2xl pointer-events-none z-[9999] transition-all duration-75 font-mono border border-slate-700 whitespace-nowrap"
                        style={{
                            left: `${tooltipPos.fixedLeft ?? (Math.min(Math.max(tooltipPos.x - 40, 0), width - 75))}px`,
                            top: `${tooltipPos.fixedTop ?? 0}px`,
                            transform: tooltipPos.placeBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)'
                        }}
                    >
                        <div className="font-semibold text-slate-300 text-center text-[9px] mb-0.5">{plotDates[hoveredIdx] ? ((typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(plotDates[hoveredIdx]) : plotDates[hoveredIdx]) : ''}</div>
                        <div className="font-bold text-center text-emerald-300">
                            {primaryLabel ? `${primaryLabel}: ` : ''}{isPrivacyMode ? '••••' : ((typeof window !== 'undefined' && window.FinBundleFormat?.formatNumber) ? window.FinBundleFormat.formatNumber(plotData[hoveredIdx], null, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : plotData[hoveredIdx].toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
                        </div>
                        {plotSecondary && plotSecondary[hoveredIdx] !== undefined && (
                            <div className="font-bold text-center text-indigo-300 mt-0.5">
                                {secondaryLabel ? `${secondaryLabel}: ` : ''}{isPrivacyMode ? '••••' : ((typeof window !== 'undefined' && window.FinBundleFormat?.formatNumber) ? window.FinBundleFormat.formatNumber(plotSecondary[hoveredIdx], null, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : plotSecondary[hoveredIdx].toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
                            </div>
                        )}
                    </div>
                )}
            </div>
            <div className="flex items-center justify-center gap-1.5 mt-1.5">
                <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{title}</span>
                {computedPct !== null && isFinite(computedPct) && (
                    <span className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded ${isPositive ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'}`}>
                        {computedPct >= 0 ? '+' : ''}{computedPct.toFixed(1)}%
                    </span>
                )}
            </div>
        </div>
    );
};

// --- PLATTFORMUNABHÄNGIGER AUDIO-RECORDER FÜR WEB & WEBVIEW2 ---

module.exports = Sparkline;
