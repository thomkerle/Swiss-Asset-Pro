/**
 * @file UniversalChart.jsx
 * @description Einheitlicher Wrapper für ECharts, Chart.js und Plotly (RC8).
 * Unterstützt Bar, Line, Pie/Doughnut, Candlestick (OHLC) + gemischte Indikatoren (SMA/EMA/Bollinger),
 * automatische Theme-Synchronisation (Dark Mode) sowie ResizeObserver und PdfToolkit-Exporte.
 */

const React = require('react');
const { useEffect, useRef, useState } = React;

const defaultColors = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#475569', '#0891b2', '#ca8a04', '#0d9488', '#e11d48'];

const UniversalChart = ({ 
    engine = 'echarts', 
    type = 'bar',       
    title = '',
    xAxisName = '',      
    yAxisName = '',      
    labels = [],
    datasets = [],      
    height = '300px',
    horizontal = false,
    stacked = false,
    showDataLabels,
    options = {},
    xAxisType = 'category',
    isTimeSeries = false
}) => {
    const containerRef = useRef(null);
    const chartInstanceRef = useRef(null);
    const [isDarkTheme, setIsDarkTheme] = useState(() =>
        typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    );
    const [isPrivacyMode, setIsPrivacyMode] = useState(() =>
        typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)
    );

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onPriv = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
        window.addEventListener('finspa-privacy-change', onPriv);
        return () => window.removeEventListener('finspa-privacy-change', onPriv);
    }, []);

    const resolveShowLabels = showDataLabels !== undefined ? showDataLabels : false;

    const resolveEngine = (eng) => {
        const s = String(eng || '').toLowerCase();
        if (s.includes('plotly')) return 'plotly';
        if (s.includes('chartjs') || s.includes('jchart') || s.includes('chart.js')) return 'chartjs';
        return 'echarts'; 
    };

    const getDsName = (ds, idx) => {
        if (typeof ds.label === 'string') return ds.label;
        if (typeof ds.name === 'string') return ds.name;
        if (ds.label && typeof ds.label.text === 'string') return ds.label.text;
        return `Datensatz ${idx + 1}`;
    };

    // Reagiert sofort auf Light/Dark-Mode Wechsel
    useEffect(() => {
        if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        const obs = new MutationObserver(() => {
            setIsDarkTheme(document.documentElement.classList.contains('dark'));
        });
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => obs.disconnect();
    }, []);

    const cleanupCharts = () => {
        if (chartInstanceRef.current) {
            if (typeof chartInstanceRef.current.destroy === 'function') {
                chartInstanceRef.current.destroy();
            } else if (typeof chartInstanceRef.current.dispose === 'function') {
                chartInstanceRef.current.dispose();
            }
            chartInstanceRef.current = null;
        }
        
        if (containerRef.current) {
            if (resolveEngine(engine) === 'plotly' && window.Plotly && containerRef.current.firstChild) {
                try {
                    window.Plotly.purge(containerRef.current.firstChild);
                } catch (e) {}
            }
            containerRef.current.innerHTML = '';
        }
    };

    useEffect(() => {
        cleanupCharts();
        if (!containerRef.current) return;

        const isDark = isDarkTheme;
        const textColor = isDark ? '#cbd5e1' : '#475569';
        const lineColor = isDark ? '#334155' : '#f1f5f9';
        const fontFamily = 'system-ui, -apple-system, sans-serif';
        
        const isStacked = stacked || datasets.some(ds => ds.stack);
        const currentEngine = resolveEngine(engine);
        const isPieOrDoughnut = type === 'pie' || type === 'doughnut';
        const isCandlestick = type === 'candlestick' || datasets.some(ds => ds.type === 'candlestick');

        // ----------------------------------------------------------------------
        // ENGINE: CHART.JS (Candlestick fällt automatisch auf Close-Linie zurück)
        // ----------------------------------------------------------------------
        if (currentEngine === 'chartjs') {
            if (!window.Chart) {
                containerRef.current.innerHTML = '<div class="flex h-full items-center justify-center text-red-500 font-medium text-sm p-4 text-center">Chart.js Bibliothek nicht gefunden.</div>';
                return;
            }

            const canvas = document.createElement('canvas');
            containerRef.current.appendChild(canvas);
            const ctx = canvas.getContext('2d');
            const chartJsType = isCandlestick ? 'line' : type;

            chartInstanceRef.current = new window.Chart(ctx, {
                type: chartJsType,
                data: {
                    labels: labels,
                    datasets: datasets.map((ds, idx) => {
                        let bgColor;
                        let borderColor;
                        const dsType = ds.type === 'candlestick' ? 'line' : (ds.type || chartJsType);
                        const mappedData = ds.type === 'candlestick'
                            ? (ds.data || []).map(v => Array.isArray(v) ? v[1] : v)
                            : ds.data;

                        if (isPieOrDoughnut) {
                            bgColor = Array.isArray(ds.backgroundColor) 
                                ? ds.backgroundColor 
                                : labels.map((_, i) => defaultColors[i % defaultColors.length]);
                            borderColor = isDark ? '#0f172a' : '#ffffff';
                        } else {
                            const color = ds.itemStyle?.color || ds.backgroundColor || defaultColors[idx % defaultColors.length];
                            bgColor = dsType === 'line' ? color + '1A' : color;
                            borderColor = color;
                        }

                        return {
                            label: getDsName(ds, idx), 
                            type: isPieOrDoughnut ? undefined : dsType,
                            data: mappedData,
                            backgroundColor: bgColor, 
                            borderColor: borderColor, 
                            borderDash: ds.lineStyle?.type === 'dashed' ? [5, 4] : undefined,
                            borderWidth: isPieOrDoughnut ? 2 : (ds.lineStyle?.width || (dsType === 'line' ? 2 : 1)), 
                            fill: dsType === 'line' && !ds.lineStyle, 
                            spanGaps: true,
                            tension: 0,
                            pointRadius: 0, 
                            pointHoverRadius: 5 
                        };
                    })
                },
                options: {
                    animation: false,
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: horizontal ? 'y' : 'x', 
                    scales: isPieOrDoughnut ? {
                        x: { display: false },
                        y: { display: false }
                    } : {
                        x: { 
                            beginAtZero: horizontal ? (chartJsType !== 'line') : false,
                            grid: { color: lineColor },
                            ticks: { 
                                color: textColor, 
                                font: { family: fontFamily },
                                maxRotation: 35,
                                minRotation: 20
                            },
                            stacked: chartJsType === 'bar' ? isStacked : false,
                            title: { display: !!xAxisName, text: xAxisName, color: textColor, font: { family: fontFamily, weight: 'bold', size: 12 } }
                        },
                        y: { 
                            beginAtZero: horizontal ? false : (chartJsType !== 'line'),
                            grid: { color: lineColor },
                            ticks: { 
                                color: textColor, 
                                font: { family: fontFamily },
                                maxTicksLimit: options?.yAxis?.splitNumber || 5,
                                callback: isPrivacyMode ? () => '••••' : options?.yAxis?.axisLabel?.formatter
                            },
                            stacked: chartJsType === 'bar' ? isStacked : false,
                            title: { display: !!yAxisName, text: yAxisName, color: textColor, font: { family: fontFamily, weight: 'bold', size: 12 } }
                        }
                    },
                    plugins: {
                        title: { display: !!title, text: title, color: textColor, font: { family: fontFamily, size: 14 } },
                        legend: { 
                            display: options?.legend?.show !== false,
                            position: 'bottom',
                            labels: { color: textColor, usePointStyle: true, font: { family: fontFamily } } 
                        },
                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    const ds = datasets[context.datasetIndex];
                                    let val = context.raw !== undefined ? context.raw : context.parsed;
                                    if (typeof val === 'object' && val !== null) {
                                        val = val.y !== undefined ? val.y : val.x;
                                    }
                                    const formattedVal = isPrivacyMode ? '••••' : (ds && ds.valueFormatter ? ds.valueFormatter(val) : val);
                                    return (context.dataset.label || '') + ': ' + formattedVal;
                                }
                            }
                        }
                    }
                }
            });
        } 
        
        // ----------------------------------------------------------------------
        // ENGINE: ECHARTS
        // ----------------------------------------------------------------------
        else if (currentEngine === 'echarts') {
            if (!window.echarts) {
                containerRef.current.innerHTML = '<div class="flex h-full items-center justify-center text-red-500 font-medium text-sm p-4 text-center">ECharts Bibliothek nicht gefunden.</div>';
                return;
            }

            const chartDiv = document.createElement('div');
            chartDiv.style.width = '100%';
            chartDiv.style.height = '100%';
            containerRef.current.appendChild(chartDiv);

            const myChart = window.echarts.init(chartDiv);
            chartInstanceRef.current = myChart;

            let chartColors;
            if (isPieOrDoughnut) {
                chartColors = Array.isArray(datasets[0]?.backgroundColor) ? datasets[0].backgroundColor : defaultColors;
            } else {
                chartColors = datasets.map((ds, idx) => {
                    let c = ds.itemStyle?.color || ds.backgroundColor || defaultColors[idx % defaultColors.length];
                    return Array.isArray(c) ? (horizontal ? [...c].reverse()[0] : c[0]) : c;
                });
            }

            let option = {};

            if (isPieOrDoughnut) {
                const pieFormatter = datasets[0]?.valueFormatter;
                option = {
                    color: chartColors,
                    animation: false,
                    title: { text: title, left: 'center', textStyle: { color: textColor, fontFamily } },
                    tooltip: { 
                        trigger: 'item', 
                        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                        borderColor: isDark ? '#334155' : '#e2e8f0', 
                        borderWidth: 1, 
                        padding: [10, 14],
                        textStyle: { color: isDark ? '#cbd5e1' : '#334155', fontSize: 12, fontFamily },
                        formatter: function(params) {
                            const val = isPrivacyMode ? '••••' : (pieFormatter ? pieFormatter(params.value) : params.value);
                            return `<b>${params.name}</b><br/>${val} (${params.percent}%)`;
                        }
                    },
                    legend: { 
                        show: true, 
                        type: 'scroll', 
                        bottom: 0, 
                        icon: 'circle', 
                        itemWidth: 10,        
                        itemHeight: 10,
                        itemGap: 16,          
                        textStyle: { color: textColor, fontSize: 12, fontFamily } 
                    }, 
                    series: [{
                        name: datasets[0]?.label || '',
                        type: 'pie',
                        center: options?.legend?.show === false ? ['50%', '50%'] : ['50%', '45%'],
                        radius: type === 'doughnut'
                            ? (options?.legend?.show === false ? ['50%', '82%'] : ['45%', '75%'])
                            : (options?.legend?.show === false ? '80%' : '70%'),
                        label: { show: resolveShowLabels },
                        data: labels.map((lbl, idx) => ({
                            name: lbl,
                            value: datasets[0]?.data[idx] || 0
                        }))
                    }]
                };
            } else {
                const numericHeight = parseInt(String(height || '300'), 10) || 300;
                const isCompactChart = numericHeight <= 270;
                const hideLegend = options?.legend?.show === false;
                const hasLongLabels = labels.some(l => typeof l === 'string' && l.length > 9);
                const shouldRotateX = !horizontal && !isCompactChart && (labels.length > 5 || hasLongLabels);
                const rotateAngle = options?.xAxis?.axisLabel?.rotate !== undefined ? options.xAxis.axisLabel.rotate : (shouldRotateX ? 25 : 0);
                const bottomMargin = hideLegend
                    ? (rotateAngle > 0 ? 44 : 18)
                    : (shouldRotateX ? 75 : ((xAxisName || horizontal) ? 65 : 45));
                const autoInterval = (labels.length > 12 || isCompactChart) ? 'auto' : 0;

                const categoryAxis = { 
                    type: 'category', 
                    name: horizontal ? yAxisName : xAxisName,
                    nameLocation: 'center',
                    nameGap: horizontal ? 60 : 40,
                    nameTextStyle: { color: textColor, fontFamily, fontSize: 11, fontWeight: 'bold' },
                    data: horizontal ? [...labels].reverse() : labels, 
                    axisLabel: { 
                        color: textColor, fontSize: 11, fontFamily,
                        margin: 10, interval: autoInterval, 
                        rotate: rotateAngle
                    },
                    axisTick: { show: false },
                    axisLine: { lineStyle: { color: isDark ? '#475569' : '#cbd5e1' } }
                };
                
                const valueAxis = { 
                    type: 'value',
                    scale: type === 'line' || isCandlestick,
                    splitNumber: isCompactChart ? 4 : 5,
                    name: horizontal ? xAxisName : yAxisName,
                    nameLocation: 'center',
                    nameGap: horizontal ? 50 : 35, 
                    nameTextStyle: { color: textColor, fontFamily, fontSize: 11, fontWeight: 'bold' },
                    splitLine: { lineStyle: { type: 'dashed', color: lineColor, width: 1 } }, 
                    axisLabel: { color: textColor, fontSize: isCompactChart ? 10 : 11, fontFamily, ...(isPrivacyMode ? { formatter: () => '••••' } : {}) },
                    axisLine: { show: false },
                    axisTick: { show: false }
                };

                option = {
                    color: chartColors, 
                    animation: false, 
                    title: { text: title, textStyle: { color: textColor, fontFamily } },
                    legend: { 
                        show: true, 
                        type: 'scroll', 
                        bottom: 0, 
                        icon: 'circle', 
                        itemWidth: 10, 
                        itemHeight: 10, 
                        itemGap: 16,
                        textStyle: { color: textColor, fontSize: 11, fontFamily } 
                    },
                    tooltip: { 
                        trigger: 'axis', 
                        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                        borderColor: isDark ? '#334155' : '#e2e8f0', borderWidth: 1, padding: [10, 14],
                        textStyle: { color: isDark ? '#cbd5e1' : '#334155', fontSize: 12, fontFamily },
                        formatter: (params) => {
                            if (!Array.isArray(params) || params.length === 0) return '';
                            let tooltipHtml = `<div style="font-weight:bold; margin-bottom:4px;">${params[0].name || ''}</div>`;
                            params.forEach(item => {
                                if (item.seriesType === 'candlestick' && Array.isArray(item.value) && item.value.length >= 5) {
                                    const [, open, close, low, high] = item.value;
                                    tooltipHtml += isPrivacyMode
                                        ? `<div style="margin-bottom:2px;"><b>${item.seriesName}</b><br/>O: •••• | C: ••••</div>`
                                        : `<div style="margin-bottom:2px;"><b>${item.seriesName}</b><br/>O: ${Number(open).toFixed(2)} | C: ${Number(close).toFixed(2)}<br/>L: ${Number(low).toFixed(2)} | H: ${Number(high).toFixed(2)}</div>`;
                                    return;
                                }
                                if (item.value === null || item.value === undefined) return;
                                const ds = datasets[item.seriesIndex];
                                const formattedVal = isPrivacyMode ? '••••' : (ds && ds.valueFormatter ? ds.valueFormatter(item.value) : (typeof item.value === 'number' ? item.value.toFixed(2) : item.value));
                                tooltipHtml += `<div><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${item.color};margin-right:6px;"></span>${item.seriesName}: <b>${formattedVal}</b></div>`;
                            });
                            return tooltipHtml;
                        }
                    },
                    grid: { top: 35, left: 15, right: horizontal ? 45 : 15, bottom: bottomMargin, containLabel: true },
                    xAxis: horizontal ? valueAxis : categoryAxis,
                    yAxis: horizontal ? categoryAxis : valueAxis,
                    series: datasets.map((ds, idx) => {
                        const seriesType = ds.type || type;
                        const itemColor = ds.itemStyle?.color || chartColors[idx];
                        const stackGroup = ds.stack || (isStacked ? 'total' : undefined);

                        if (seriesType === 'candlestick') {
                            return {
                                name: getDsName(ds, idx),
                                type: 'candlestick',
                                itemStyle: {
                                    color: '#10b981',
                                    color0: '#ef4444',
                                    borderColor: '#10b981',
                                    borderColor0: '#ef4444'
                                },
                                data: ds.data || []
                            };
                        }

                        if (seriesType === 'line') {
                            const isIndicatorLine = Boolean(ds.lineStyle || ds.symbol === 'none');
                            return {
                                name: getDsName(ds, idx),
                                type: 'line',
                                smooth: false,
                                connectNulls: true,
                                symbol: ds.symbol || 'circle',
                                showSymbol: false,
                                itemStyle: ds.itemStyle || { color: itemColor },
                                lineStyle: ds.lineStyle || { width: 2 },
                                areaStyle: isIndicatorLine || isCandlestick ? undefined : { opacity: 0.1, color: itemColor },
                                data: horizontal ? [...(ds.data || [])].reverse() : (ds.data || []),
                                label: {
                                    show: ds.label?.show !== undefined ? ds.label.show : resolveShowLabels,
                                    position: 'top',
                                    formatter: (params) => isPrivacyMode ? '••••' : (ds.valueFormatter ? ds.valueFormatter(params.value) : params.value),
                                    textStyle: { color: textColor, fontSize: 10, fontWeight: 'bold' }
                                }
                            };
                        }

                        return {
                            name: getDsName(ds, idx), 
                            type: seriesType, 
                            itemStyle: { color: itemColor }, 
                            stack: stackGroup, 
                            data: (horizontal ? [...(ds.data || [])].reverse() : (ds.data || [])).map((val, i) => {
                                if (val === null || val === undefined) return null;
                                let c = itemColor;
                                if (Array.isArray(ds.backgroundColor)) {
                                    c = horizontal ? [...ds.backgroundColor].reverse()[i] : ds.backgroundColor[i];
                                }
                                return {
                                    value: val, 
                                    itemStyle: { color: c, borderRadius: horizontal ? [0, 3, 3, 0] : (val >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3]) }
                                };
                            }),
                            label: {
                                show: ds.label?.show !== undefined ? ds.label.show : resolveShowLabels, 
                                position: 'top',
                                formatter: (params) => isPrivacyMode ? '••••' : (ds.valueFormatter ? ds.valueFormatter(params.value) : params.value),
                                textStyle: { color: textColor, fontSize: 10, fontWeight: 'bold' }
                            }
                        };
                    })
                };
            }

            if (options && typeof options === 'object') {
                if (options.grid && option.grid) Object.assign(option.grid, options.grid);
                if (options.legend && option.legend) Object.assign(option.legend, options.legend);
                if (options.xAxis && option.xAxis) {
                    const mergedXLabel = options.xAxis.axisLabel
                        ? { ...(option.xAxis.axisLabel || {}), ...options.xAxis.axisLabel }
                        : option.xAxis.axisLabel;
                    Object.assign(option.xAxis, options.xAxis);
                    if (mergedXLabel) option.xAxis.axisLabel = mergedXLabel;
                }
                if (options.yAxis && option.yAxis) {
                    const mergedYLabel = options.yAxis.axisLabel
                        ? { ...(option.yAxis.axisLabel || {}), ...options.yAxis.axisLabel }
                        : option.yAxis.axisLabel;
                    Object.assign(option.yAxis, options.yAxis);
                    if (mergedYLabel) option.yAxis.axisLabel = mergedYLabel;
                }
            }
            if (isPrivacyMode && !isPieOrDoughnut) {
                const targetValAxis = horizontal ? option.xAxis : option.yAxis;
                if (targetValAxis) {
                    targetValAxis.axisLabel = { ...(targetValAxis.axisLabel || {}), formatter: () => '••••' };
                }
            }

            myChart.setOption(option);
            
            const handleResize = () => { try { myChart.resize(); } catch (e) {} };
            window.addEventListener('resize', handleResize);
            let ro = null;
            if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
                ro = new ResizeObserver(handleResize);
                ro.observe(containerRef.current);
            }
            return () => {
                window.removeEventListener('resize', handleResize);
                if (ro) ro.disconnect();
                cleanupCharts();
            };
        } 
        
        // ----------------------------------------------------------------------
        // ENGINE: PLOTLY (mit vollständigem Pie/Doughnut- & Candlestick-Support)
        // ----------------------------------------------------------------------
        else if (currentEngine === 'plotly') {
            if (!window.Plotly) {
                containerRef.current.innerHTML = '<div class="flex h-full items-center justify-center text-red-500 font-medium text-sm p-4 text-center">Plotly.js Bibliothek nicht gefunden.</div>';
                return;
            }

            const plotlyDiv = document.createElement('div');
            plotlyDiv.style.width = '100%';
            plotlyDiv.style.height = '100%';
            containerRef.current.appendChild(plotlyDiv);

            let data = [];
            let layout = {
                title: title, font: { family: fontFamily, color: textColor },
                margin: { t: title ? 40 : 20, b: isPieOrDoughnut ? 35 : 55, l: isPieOrDoughnut ? 20 : 50, r: 25 },
                autosize: true, colorway: defaultColors,
                barmode: type === 'bar' ? (isStacked ? 'stack' : 'group') : undefined, 
                paper_bgcolor: 'transparent', plot_bgcolor: 'transparent',
                showlegend: options?.legend?.show !== false,
                legend: { orientation: 'h', y: -0.15, x: 0.5, xanchor: 'center', font: { color: textColor } }
            };

            if (isPieOrDoughnut) {
                data = [{
                    type: 'pie',
                    labels: labels,
                    values: datasets[0]?.data || [],
                    hole: type === 'doughnut' ? 0.48 : 0,
                    marker: { colors: Array.isArray(datasets[0]?.backgroundColor) ? datasets[0].backgroundColor : defaultColors },
                    textinfo: resolveShowLabels ? 'label+percent' : 'percent',
                    hoverinfo: isPrivacyMode ? 'label+percent' : 'label+value+percent'
                }];
            } else {
                layout.xaxis = { type: horizontal ? 'linear' : 'category', gridcolor: lineColor, tickfont: { color: textColor }, rangeslider: { visible: false }, ...(isPrivacyMode && horizontal ? { showticklabels: false } : {}) };
                layout.yaxis = { type: horizontal ? 'category' : 'linear', gridcolor: lineColor, tickfont: { color: textColor }, ...(isPrivacyMode && !horizontal ? { showticklabels: false } : {}) };
                if (isPrivacyMode) layout.hovermode = false;

                data = datasets.map((ds, idx) => {
                    const dsType = ds.type || type;
                    if (dsType === 'candlestick') {
                        return {
                            type: 'candlestick',
                            x: labels,
                            open: (ds.data || []).map(v => Array.isArray(v) ? v[0] : null),
                            close: (ds.data || []).map(v => Array.isArray(v) ? v[1] : null),
                            low: (ds.data || []).map(v => Array.isArray(v) ? v[2] : null),
                            high: (ds.data || []).map(v => Array.isArray(v) ? v[3] : null),
                            name: getDsName(ds, idx),
                            increasing: { line: { color: '#10b981' } },
                            decreasing: { line: { color: '#ef4444' } }
                        };
                    }
                    const plotlyType = dsType === 'line' ? 'scatter' : 'bar';
                    return {
                        x: horizontal ? ds.data : labels,
                        y: horizontal ? labels : ds.data,
                        orientation: horizontal ? 'h' : 'v',
                        name: getDsName(ds, idx), 
                        type: plotlyType,
                        mode: dsType === 'line' ? 'lines' : undefined,
                        line: dsType === 'line' ? { color: ds.itemStyle?.color || defaultColors[idx % defaultColors.length], dash: ds.lineStyle?.type === 'dashed' ? 'dash' : 'solid' } : undefined
                    };
                });
            }

            window.Plotly.newPlot(plotlyDiv, data, layout, { responsive: true, displayModeBar: false });
            let ro = null;
            if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
                ro = new ResizeObserver(() => {
                    try { window.Plotly.Plots.resize(plotlyDiv); } catch (e) {}
                });
                ro.observe(containerRef.current);
            }
            return () => {
                if (ro) ro.disconnect();
                cleanupCharts();
            };
        }

        return () => cleanupCharts();
    }, [engine, type, title, xAxisName, yAxisName, labels, datasets, horizontal, stacked, showDataLabels, options, isDarkTheme, isPrivacyMode]);

    return (
        <div className="universal-chart-wrapper relative w-full flex flex-col items-center justify-center" style={{ height: height }} ref={containerRef} />
    );
};

module.exports = UniversalChart;
