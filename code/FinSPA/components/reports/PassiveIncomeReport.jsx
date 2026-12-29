const React = require('react');
const { useState, useEffect, useRef, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const ReportHeader = safeRequire('../ReportHeader.jsx') || window.ReportHeader || (() => <div>Header</div>);
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center">Chart fehlt</div>);
const { getNormalizedBookings, getAllAssets, getAssetRawValueAtDate, getAssetValueAtDate } = safeRequire('../../data/DataEngine.jsx') || window.DataEngine || {};
const Icon = safeRequire('../Icons.jsx') || (({name}) => <span>[{name}]</span>);
const loadSvgCharts = () => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const k = Object.keys(window.__FinSPAModules).find(x => x.endsWith('ReportSvgCharts.jsx'));
      if (k && typeof window.require === 'function') return window.require(k);
    }
  } catch (e) {}
  try { return require('./ReportSvgCharts.jsx'); } catch (e) { return {}; }
};
const ReportSvgCharts = loadSvgCharts() || {};
const PdfToolkit = safeRequire('../print/PdfToolkit.jsx') || window.PdfToolkit;

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const parseIsoLocal = (isoStr) => {
  if (!isoStr || typeof isoStr !== 'string') return new Date();
  const p = isoStr.split('-').map(Number);
  return (p.length === 3 && !p.some(isNaN)) ? new Date(p[0], p[1] - 1, p[2]) : new Date(isoStr);
};
const getActiveLocale = (data) => {
  if (typeof window !== 'undefined' && window.FinBundleFormat && typeof window.FinBundleFormat.getEffectiveLocale === 'function') {
    return window.FinBundleFormat.getEffectiveLocale(data?.settings || null);
  }
  const l = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  return ({ de: 'de-CH', en: 'en-US', fr: 'fr-CH', it: 'it-CH' }[l] || 'de-CH');
};
const formatIsoDate = (isoStr, locale = 'de-CH') => {
  if (!isoStr || isoStr === '-') return '-';
  if (typeof window !== 'undefined' && window.FinBundleFormat && typeof window.FinBundleFormat.formatDate === 'function') {
    return window.FinBundleFormat.formatDate(isoStr);
  }
  const d = parseIsoLocal(isoStr);
  return isNaN(d.getTime()) ? String(isoStr) : d.toLocaleDateString(locale);
};

const PassiveIncomeReport = ({ data, activeAssets, dateRange, isTreeVisible, setIsTreeVisible, fCur, t }) => {
  const reportRef = useRef(null);

  const chartRef = useRef(null);
  const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const todayStr = getLocalTodayStr();
  const locale = getActiveLocale(data);
  const safeFrom = dateRange?.from || `${new Date().getFullYear() - 1}-01-01`;
  const safeTo = dateRange?.to || todayStr;

  const [activeTab, setActiveTab] = useState('all'); 
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('desc'); 
  const [dividendDisplayMode, setDividendDisplayMode] = useState('net'); // 'net' (abwärtskompatibel!) | 'gross'

  const { totalPassive, totalWithheldTax, hasExplicitTaxBookings, monthlyDataPoints, categoryMap, assetMap, yearlyData, accumulatedData } = useMemo(() => {
    let withheldTaxTot = 0;
    let explicitTaxCount = 0;
    let total = 0;
    const mData = {};
    const yMap = {};
    const cMap = { 'Dividenden': 0, 'Zinsen': 0, 'Mieteinnahmen': 0 };
    const aMap = {};

    const rangeFrom = safeFrom <= safeTo ? safeFrom : safeTo;
    const rangeTo = safeFrom <= safeTo ? safeTo : safeFrom;
    const startStr = rangeFrom.substring(0, 7);
    const endStr = rangeTo.substring(0, 7);

    let [startYear, startMonth] = startStr.split('-').map(Number);
    const [endYear, endMonth] = endStr.split('-').map(Number);

    let safetyGuard = 0;
    if (!isNaN(startYear) && !isNaN(startMonth) && !isNaN(endYear) && !isNaN(endMonth)) {
      while ((startYear < endYear || (startYear === endYear && startMonth <= endMonth)) && safetyGuard < 600) {
        const mKey = `${startYear}-${String(startMonth).padStart(2, '0')}`;
        mData[mKey] = { dateStr: mKey, dividends: 0, interests: 0, rents: 0, total: 0 };
        startMonth++;
        if (startMonth > 12) {
          startMonth = 1;
          startYear++;
        }
        safetyGuard++;
      }
    }

    const allHistoricalAssets = (getAllAssets ? getAllAssets(data?.banks || []) : (activeAssets || [])).filter(a => !a?.isWatchlist);
    const normBookings = getNormalizedBookings ? getNormalizedBookings(allHistoricalAssets) : [];
    
    normBookings.filter(bk => {
        if (!bk.date || bk.date < rangeFrom || bk.date > rangeTo) return false;
        if (String(bk.type || '').toLowerCase() === 'split') return false;
        const isPassiveCat = ['Dividenden', 'Zinsen', 'Mieteinnahmen'].includes(bk.category);
        return bk.type === 'income' && isPassiveCat;
    }).forEach(bk => {
        const taxAmt = Number(bk._taxDeductedBase || 0);
        if (taxAmt > 0) {
          withheldTaxTot += taxAmt;
          explicitTaxCount += 1;
        }
        const val = (dividendDisplayMode === 'net' && bk.category === 'Dividenden' && bk._netBaseValue !== undefined)
          ? Number(bk._netBaseValue || 0)
          : Number(bk._baseValue || 0);
        const mKey = bk.date.substring(0, 7);
        const yKey = bk.date.substring(0, 4);
        const cat = bk.category;
        const assetName = bk.assetName || safeT(t, 'unknown', 'Unbekannt');

        total += val;
        cMap[cat] = (cMap[cat] || 0) + val;
        
        if (mData[mKey]) {
            mData[mKey].total += val;
            if (cat === 'Dividenden') mData[mKey].dividends += val;
            if (cat === 'Zinsen') mData[mKey].interests += val;
            if (cat === 'Mieteinnahmen') mData[mKey].rents += val;
        }

        if (!yMap[yKey]) yMap[yKey] = { year: yKey, dividends: 0, interests: 0, rents: 0, total: 0 };
        yMap[yKey].total += val;
        if (cat === 'Dividenden') yMap[yKey].dividends += val;
        if (cat === 'Zinsen') yMap[yKey].interests += val;
        if (cat === 'Mieteinnahmen') yMap[yKey].rents += val;
        
        if (!aMap[assetName]) aMap[assetName] = { val: 0, cat: cat, count: 0 };
        aMap[assetName].val += val;
        aMap[assetName].count += 1;
    });

    const sortedMonths = Object.keys(mData).sort().map(k => mData[k]);
    const sortedYears = Object.keys(yMap).sort().map(k => yMap[k]);

    let runningTotal = 0;
    const accList = sortedMonths.map(m => {
        runningTotal += m.total;
        return { dateStr: m.dateStr, accumulated: runningTotal };
    });

    return { 
        totalPassive: total,
        totalWithheldTax: withheldTaxTot,
        hasExplicitTaxBookings: explicitTaxCount > 0,
        monthlyDataPoints: sortedMonths, 
        categoryMap: cMap, 
        assetMap: aMap,
        yearlyData: sortedYears,
        accumulatedData: accList
    };
  }, [data?.banks, activeAssets, dateRange, todayStr, t, dividendDisplayMode]);

  const forecast12m = useMemo(() => {
      let annualSumBase = 0;
      const allHistoricalAssets = (getAllAssets ? getAllAssets(data?.banks || []) : (activeAssets || [])).filter(a => !a?.isWatchlist);
      
      allHistoricalAssets.forEach(asset => {
          if (!['stock', 'fund', 'managed_fund', 'pension_fund', 'pension_3a_fund', 'pension_3a_managed'].includes(asset.assetClass)) return;
          const yieldPct = parseFloat(asset.forwardYield || 0);
          if (yieldPct <= 0) return;

          const taxPct = parseFloat(asset.totalTaxes || 0);
          let currentValueNative = getAssetRawValueAtDate ? getAssetRawValueAtDate(asset, todayStr) : 0;
          
          if (!currentValueNative || currentValueNative === 0) {
              const bVal = getAssetValueAtDate ? getAssetValueAtDate(asset, todayStr, allHistoricalAssets, baseCurrency) : 0;
              const fx = parseFloat(String(asset.exchangeRate || 1).replace(',', '.'));
              currentValueNative = fx !== 0 ? bVal / fx : bVal;
          }

          if (currentValueNative <= 0) return;

          const grossNative = currentValueNative * (yieldPct / 100);
          const netNative = grossNative * (1 - (taxPct / 100));
          const fxRate = parseFloat(String(asset.exchangeRate || 1).replace(',', '.'));
          annualSumBase += netNative * fxRate;
      });

      return annualSumBase;
  }, [data?.banks, activeAssets, todayStr]);

  const rawMonthsCount = Math.max(monthlyDataPoints.length, 1);
  const monthlyAverage = totalPassive / rawMonthsCount;
  
  let bestMonth = '-';
  let bestMonthVal = 0;
  monthlyDataPoints.forEach(m => {
      if (m.total > bestMonthVal) {
          bestMonthVal = m.total;
          bestMonth = m.dateStr;
      }
  });

  const processedAssets = useMemo(() => {
    return Object.keys(assetMap)
      .map(name => ({
          name,
          val: assetMap[name].val,
          cat: assetMap[name].cat,
          count: assetMap[name].count,
          percentage: totalPassive > 0 ? (assetMap[name].val / totalPassive) * 100 : 0
      }))
      .filter(item => {
          const matchesTab = activeTab === 'all' || item.cat === activeTab;
          const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
          return matchesTab && matchesSearch;
      })
      .sort((a, b) => {
          if (sortBy === 'desc') return b.val - a.val;
          if (sortBy === 'asc') return a.val - b.val;
          if (sortBy === 'alpha') return a.name.localeCompare(b.name);
          return b.val - a.val;
      });
  }, [assetMap, activeTab, searchQuery, sortBy, totalPassive]);

  const repTitle = safeT(t, 'repPassiveTitle', "Passives Einkommen");
  const repSub = `${formatIsoDate(safeFrom, locale)} ${safeT(t, 'wordTo', 'bis')} ${formatIsoDate(safeTo, locale)} | ${safeT(t, 'subPassiveDetail', 'Cashflow, Akkumulation & Prognose')}`;

  useEffect(() => {
    const buildReportData = async () => {
        const kpis = [
            { label: safeT(t, 'totalNetIncome', 'Gesamtertrag'), value: fCur(totalPassive), sub: safeT(t, 'descCumulatedMonthsCount', `Über ${rawMonthsCount} Monate`).replace('{count}', rawMonthsCount), color: '#10b981' },
            { label: safeT(t, 'monthlyAverage', 'Monatlicher Schnitt'), value: fCur(monthlyAverage), sub: safeT(t, 'descHistoricalAverage', 'Historischer Schnitt'), color: '#3b82f6' },
            { label: safeT(t, 'kpiForecast12mYield', '12M Prognose (Forward Yield)'), value: fCur(forecast12m), sub: safeT(t, 'descExpectedYieldAnnual', 'Erwarteter Cashflow p.a.'), color: '#8b5cf6' },
            { label: safeT(t, 'labelBestMonth', 'Stärkster Monat'), value: bestMonth !== '-' ? bestMonth : '-', sub: fCur(bestMonthVal), color: '#f59e0b' }
        ];

        let chartsData = [];
        if (PdfToolkit && typeof PdfToolkit.captureCharts === 'function') {
            chartsData = await PdfToolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
        }

        const tableHeaders = [
            safeT(t, 'colMonth', 'Monat'),
            safeT(t, 'labelDividends', 'Dividenden'),
            safeT(t, 'labelInterests', 'Zinsen'),
            safeT(t, 'labelRents', 'Mieten'),
            safeT(t, 'colMonthTotal', 'Monatstotal'),
            safeT(t, 'colCumulative', 'Kumuliert')
        ];
        
        let runAcc = 0;
        const tableBody = monthlyDataPoints.map(d => {
            runAcc += d.total;
            const [y, m] = d.dateStr.split('-');
            const formattedDate = new Date(Number(y), Number(m) - 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
            return [
                formattedDate,
                `+${fCur(d.dividends)}`,
                `+${fCur(d.interests)}`,
                `+${fCur(d.rents)}`,
                { text: `+${fCur(d.total)}`, bold: true },
                { text: fCur(runAcc), bold: true }
            ];
        }).reverse();

        return { chartsData, tableHeaders, tableBody, kpis };
    };

    const handlePdfExport = async () => {
      try {
        if (!PdfToolkit) return;
        const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();

        await PdfToolkit.exportReport({
          title: repTitle,
          subtitle: repSub,
          tableHeaders,
          tableBody,
          colWidthsPct: [0.24, 0.15, 0.15, 0.15, 0.16, 0.15],
          colAligns: ['left', 'right', 'right', 'right', 'right', 'right'],
          kpis,
          chartsData,
          data
        });
      } catch (err) {
        console.error("[FinBundle Pro] PDF Export Error im PassiveIncomeReport:", err);
      }
    };

    const handleBatchExport = (e) => {
        const exportPromise = new Promise(async (resolve) => {
            try {
                const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
                resolve({
                    order: 6,
                    title: repTitle,
                    subtitle: repSub,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.24, 0.15, 0.15, 0.15, 0.16, 0.15],
                    colAligns: ['left', 'right', 'right', 'right', 'right', 'right'],
                    kpis,
                    chartsData
                });
            } catch (err) {
                console.error("[FinBundle Pro] Batch Export Error:", err);
                resolve(null);
            }
        });

        if (e.detail && typeof e.detail.registerPromise === 'function') {
            e.detail.registerPromise(exportPromise);
        }
    };

    window.addEventListener('triggerPdfExport', handlePdfExport);
    window.addEventListener('triggerPdfBatchExport', handleBatchExport);
    return () => {
        window.removeEventListener('triggerPdfExport', handlePdfExport);
        window.removeEventListener('triggerPdfBatchExport', handleBatchExport);
    };
  }, [monthlyDataPoints, fCur, t, repTitle, repSub, data, totalPassive, monthlyAverage, forecast12m, bestMonth, bestMonthVal, rawMonthsCount]);

  const chartLabels = monthlyDataPoints.map(d => {
      const [y, m] = d.dateStr.split('-');
      return `${m}.${y.slice(-2)}`;
  });

  return (
    <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12" ref={reportRef}>
      
      {/* Abwärtskompatibler Netto / Brutto Dividenden-Umschalter (RC10) */}
      <div className="print-hide flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl px-4 py-2.5 mb-5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <Icon name="DollarSign" size={13} className="text-emerald-500" />
            <span>{safeT(t, 'passiveDivBasisLabel', 'Dividenden-Basis')}:</span>
          </span>
          <div className="inline-flex bg-gray-200/70 dark:bg-slate-800 p-0.5 rounded-lg border border-gray-200 dark:border-slate-700 font-bold">
            <button
              type="button"
              onClick={() => setDividendDisplayMode('net')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${dividendDisplayMode === 'net' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'}`}
              title={safeT(t, 'passiveDivNetTip', 'Zieht erfasste Quellen-/Verrechnungssteuern ab — 100 % kompatibel mit älteren Netto-Buchungen')}
            >
              {safeT(t, 'passiveDivNetBtn', 'Netto (nach QSt)')}
            </button>
            <button
              type="button"
              onClick={() => setDividendDisplayMode('gross')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${dividendDisplayMode === 'gross' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'}`}
              title={safeT(t, 'passiveDivGrossTip', 'Zeigt erfasste Brutto-Dividenden vor Quellensteuerabzug')}
            >
              {safeT(t, 'passiveDivGrossBtn', 'Brutto (vor QSt)')}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono">
          {hasExplicitTaxBookings ? (
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 font-bold">
              {safeT(t, 'passiveWithheldTaxLabel', 'Erfasste QSt / Rückbehalt')}: {fCur(totalWithheldTax)}
            </span>
          ) : (
            <span className="text-gray-400 font-sans">
              {safeT(t, 'passiveLegacyNetHint', 'Alt-Buchungen ohne QSt-Feld werden einheitlich als Netto übernommen')}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-5 mb-5 sm:mb-8">
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-emerald-500">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">{safeT(t, 'totalNetIncome', 'Gesamtertrag')}</div>
            <div className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">{fCur(totalPassive)}</div>
            <div className="text-xs text-gray-400 mt-2">{safeT(t, 'descCumulatedMonthsCount', `Kumuliert über ${rawMonthsCount} Monate`).replace('{count}', rawMonthsCount)}</div>
         </div>
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-blue-500">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">{safeT(t, 'monthlyAverage', 'Monatlicher Schnitt')}</div>
            <div className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">{fCur(monthlyAverage)}</div>
            <div className="text-xs text-gray-400 mt-2">{safeT(t, 'descHistoricalAverage', 'Bisheriger historischer Schnitt')}</div>
         </div>
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-purple-500">
            <div className="text-purple-600 dark:text-purple-400 text-xs font-bold uppercase tracking-wider mb-2">{safeT(t, 'kpiForecast12mYield', '12M Prognose (Forward Yield)')}</div>
            <div className="text-lg sm:text-2xl font-black text-purple-700 dark:text-purple-300">{fCur(forecast12m)}</div>
            <div className="text-xs text-gray-400 mt-2">{safeT(t, 'descExpectedYieldAnnual', 'Erwartete Netto-Erträge p.a.')}</div>
         </div>
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-amber-500">
             <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">{safeT(t, 'labelBestMonth', 'Stärkster Monat')}</div>
             <div className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white">
                {bestMonth !== '-' ? bestMonth : '-'}
             </div>
             <div className="text-sm font-bold text-amber-600 dark:text-amber-500 mt-1">{bestMonthVal > 0 ? `+${fCur(bestMonthVal)}` : ''}</div>
         </div>
      </div>

      {totalPassive > 0 ? (
          <div className="space-y-8">
            
            {ReportSvgCharts.MonthlyHeatmapSvg && (() => {
              const heatTotals = Array(12).fill(0);
              (monthlyDataPoints || []).forEach(mp => {
                const mIdx = parseInt(String(mp.dateStr || '').split('-')[1], 10) - 1;
                if (mIdx >= 0 && mIdx < 12) heatTotals[mIdx] += Number(mp.total || 0);
              });
              const loc = getActiveLocale(data);
              const mLabels = Array.from({ length: 12 }, (_, i) => {
                try { return new Date(2026, i, 1).toLocaleDateString(loc, { month: 'short' }).replace('.', ''); }
                catch (e) { return String(i + 1); }
              });
              const isPriv = typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode);
              return (
                <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleSeasonalityHeatmap', '12-Monats-Saisonalität (Erträge)')}>
                  <h3 className="font-bold text-sm sm:text-base mb-3 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Icon name="Calendar" size={16} className="text-emerald-500" />
                    <span>{safeT(t, 'titleSeasonalityHeatmap', '12-Monats-Saisonalität (Erträge)')}</span>
                  </h3>
                  <ReportSvgCharts.MonthlyHeatmapSvg
                    title={safeT(t, 'titleSeasonalityHeatmap', '12-Monats-Saisonalität (Erträge)')}
                    monthValues={heatTotals}
                    monthLabels={mLabels}
                    formatValue={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v))}
                    accentHex="#10b981"
                    isPrivacyMode={isPriv}
                  />
                </div>
              );
            })()}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8" ref={chartRef}>
                
                <div 
                   className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
                   data-pdf-title={safeT(t, 'titleMonthlyCashflowByCat', 'Monatlicher Cashflow nach Kategorie')}
                >
                    <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                        <Icon name="BarChart2" className="text-emerald-500" /> {safeT(t, 'titleMonthlyCashflowTrend', 'Monatlicher Cashflow')}
                    </h3>
                    <div style={{ width: '100%', height: '320px' }}>
                        <UniversalChart 
                            engine={activeChartEngine}
                            type="bar"
                            labels={chartLabels}
                            datasets={[
                                {
                                    name: safeT(t, 'labelDividends', 'Dividenden'),
                                    data: monthlyDataPoints.map(d => d.dividends),
                                    backgroundColor: '#10b981', 
                                    valueFormatter: fCur,
                                    stack: 'total'
                                },
                                {
                                    name: safeT(t, 'labelInterests', 'Zinsen'),
                                    data: monthlyDataPoints.map(d => d.interests),
                                    backgroundColor: '#3b82f6', 
                                    valueFormatter: fCur,
                                    stack: 'total'
                                },
                                {
                                    name: safeT(t, 'labelRents', 'Mieten'),
                                    data: monthlyDataPoints.map(d => d.rents),
                                    backgroundColor: '#f59e0b',
                                    valueFormatter: fCur,
                                    stack: 'total'
                                }
                            ]} 
                            height="100%"
                            options={{
                            grid: { top: 28, bottom: 68, left: '3%', right: '3%', containLabel: true },
                            legend: { type: 'scroll', bottom: 0, itemGap: 14, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
                            xAxis: { axisLabel: { interval: 'auto', hideOverlap: true, rotate: 0, margin: 10, fontSize: 10.5 } },
                            yAxis: { axisLabel: { fontSize: 10.5 } }
                        }}
                    />
                    </div>
                </div>

                <div 
                   className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
                   data-pdf-title={safeT(t, 'titleAccumulatedPassiveCashflow', 'Akkumulierter Vermögenszufluss')}
                >
                    <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                        <Icon name="TrendingUp" className="text-blue-500" /> {safeT(t, 'titleAccumulatedPassiveCashflow', 'Akkumulierter Vermögenszufluss')}
                    </h3>
                    <div style={{ width: '100%', height: '320px' }}>
                        <UniversalChart 
                            engine={activeChartEngine}
                            type="line"
                            labels={chartLabels}
                            datasets={[
                                {
                                    name: safeT(t, 'labelAccumulatedReturn', 'Kumulierter Ertrag'),
                                    data: accumulatedData.map(d => d.accumulated),
                                    backgroundColor: '#2563eb', 
                                    valueFormatter: fCur
                                }
                            ]} 
                            height="100%"
                            options={{
                            grid: { top: 28, bottom: 68, left: '3%', right: '3%', containLabel: true },
                            legend: { type: 'scroll', bottom: 0, itemGap: 14, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
                            xAxis: { axisLabel: { interval: 'auto', hideOverlap: true, rotate: 0, margin: 10, fontSize: 10.5 } },
                            yAxis: { axisLabel: { fontSize: 10.5 } }
                        }}
                    />
                    </div>
                </div>

                <div 
                   className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block xl:col-span-2"
                   data-pdf-title={safeT(t, 'titleAnnualReturnDev', 'Jährliche Ertragsentwicklung')}
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                      <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800 dark:text-slate-200">
                          <Icon name="Calendar" className="text-purple-500" /> {safeT(t, 'titleAnnualReturnDev', 'Jährliche Ertragsentwicklung')}
                      </h3>
                      {yearlyData.length >= 2 && (() => {
                        const prevY = yearlyData[yearlyData.length - 2];
                        const curY = yearlyData[yearlyData.length - 1];
                        if (!prevY || prevY.total <= 0) return null;
                        const yoyPct = ((curY.total - prevY.total) / prevY.total) * 100;
                        return (
                          <span className={`text-xs font-mono font-bold px-2.5 py-1 rounded-full ${yoyPct >= 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'}`}>
                            {prevY.year} → {curY.year}: {yoyPct >= 0 ? '+' : ''}{yoyPct.toFixed(1)}% YoY
                          </span>
                        );
                      })()}
                    </div>
                    <div style={{ width: '100%', height: '280px' }}>
                        <UniversalChart 
                            engine={activeChartEngine}
                            type="bar"
                            labels={yearlyData.map(y => y.year)}
                            datasets={[
                                {
                                    name: safeT(t, 'labelDividends', 'Dividenden'),
                                    data: yearlyData.map(y => y.dividends),
                                    backgroundColor: '#10b981',
                                    valueFormatter: fCur,
                                    stack: 'year'
                                },
                                {
                                    name: safeT(t, 'labelInterests', 'Zinsen'),
                                    data: yearlyData.map(y => y.interests),
                                    backgroundColor: '#3b82f6',
                                    valueFormatter: fCur,
                                    stack: 'year'
                                },
                                {
                                    name: safeT(t, 'labelRents', 'Mieten'),
                                    data: yearlyData.map(y => y.rents),
                                    backgroundColor: '#f59e0b',
                                    valueFormatter: fCur,
                                    stack: 'year'
                                }
                            ]} 
                            height="100%"
                            options={{
                            grid: { top: 28, bottom: 68, left: '3%', right: '3%', containLabel: true },
                            legend: { type: 'scroll', bottom: 0, itemGap: 14, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
                            xAxis: { axisLabel: { interval: 'auto', hideOverlap: true, rotate: 0, margin: 10, fontSize: 10.5 } },
                            yAxis: { axisLabel: { fontSize: 10.5 } }
                        }}
                    />
                    </div>
                </div>

            </div>

            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-5 border-b border-gray-100 dark:border-slate-800 space-y-4 bg-gray-50/50 dark:bg-slate-800/30">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800 dark:text-slate-200">
                            <Icon name="Star" className="text-amber-500"/> {safeT(t, 'detailAnalysisTopSources', 'Detailanalyse & Top Quellen')}
                        </h3>
                        <div className="print-hide relative w-full sm:w-64">
                            <input 
                                type="text" placeholder={safeT(t, 'searchAsset', 'Anlage suchen...')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                                className="w-full p-2 pl-8 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 outline-none focus:border-indigo-500 text-slate-800 dark:text-slate-200 shadow-sm"
                            />
                            <div className="absolute left-2.5 top-2.5 text-gray-400"><Icon name="Search" size={14} /></div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 print-hide">
                        <div className="flex gap-1.5 bg-gray-200/60 dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold">
                            <button onClick={() => setActiveTab('all')} className={`px-4 py-1.5 rounded-md transition-all ${activeTab === 'all' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white font-bold' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'}`}>{safeT(t, 'tabAll', 'Alle')}</button>
                            <button onClick={() => setActiveTab('Dividenden')} className={`px-4 py-1.5 rounded-md transition-all ${activeTab === 'Dividenden' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400 font-bold' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'}`}>{safeT(t, 'labelDividends', 'Dividenden')}</button>
                            <button onClick={() => setActiveTab('Zinsen')} className={`px-4 py-1.5 rounded-md transition-all ${activeTab === 'Zinsen' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'}`}>{safeT(t, 'labelInterests', 'Zinsen')}</button>
                            <button onClick={() => setActiveTab('Mieteinnahmen')} className={`px-4 py-1.5 rounded-md transition-all ${activeTab === 'Mieteinnahmen' ? 'bg-white dark:bg-slate-700 shadow-sm text-amber-600 dark:text-amber-400 font-bold' : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'}`}>{safeT(t, 'labelRents', 'Mieten')}</button>
                        </div>
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-500">
                            <span>{safeT(t, 'labelSorting', 'Sortierung:')}</span>
                            <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="bg-transparent border border-gray-300 dark:border-slate-600 rounded-md p-1.5 outline-none text-slate-700 dark:text-slate-300">
                                <option value="desc">{safeT(t, 'sortHighestYield', 'Höchster Ertrag')}</option>
                                <option value="asc">{safeT(t, 'sortLowestYield', 'Niedrigster Ertrag')}</option>
                                <option value="alpha">{safeT(t, 'sortAlphabetical', 'Alphabetisch')}</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                    <table className="w-full text-left text-sm relative">
                        <thead className="bg-white dark:bg-slate-900 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm">
                            <tr>
                                <th className="p-2.5 sm:p-4 whitespace-nowrap font-bold uppercase text-xs">{safeT(t, 'colAssetPosition', 'Asset / Position')}</th>
                                <th className="p-2.5 sm:p-4 whitespace-nowrap font-bold uppercase text-xs">{safeT(t, 'category', 'Kategorie')}</th>
                                <th className="p-2.5 sm:p-4 whitespace-nowrap font-bold uppercase text-xs text-center">{safeT(t, 'colFrequency', 'Frequenz')}</th>
                                <th className="p-2.5 sm:p-4 whitespace-nowrap font-bold uppercase text-xs w-1/3">{safeT(t, 'colWeightingContribution', 'Gewichtung')}</th>
                                <th className="p-2.5 sm:p-4 whitespace-nowrap font-bold uppercase text-xs text-right">{safeT(t, 'totalIncome', 'Gesamtertrag')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                            {processedAssets.length > 0 ? (
                                processedAssets.map((asset, idx) => {
                                    let badgeStyle = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800';
                                    let progressStyle = 'bg-emerald-500';
                                    if (asset.cat === 'Zinsen') {
                                        badgeStyle = 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800';
                                        progressStyle = 'bg-blue-500';
                                    }
                                    if (asset.cat === 'Mieteinnahmen') {
                                        badgeStyle = 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800';
                                        progressStyle = 'bg-amber-500';
                                    }

                                    return (
                                        <tr key={idx} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30 transition-colors">
                                            <td className="p-2.5 sm:p-4 whitespace-nowrap font-bold text-slate-800 dark:text-slate-200">{asset.name}</td>
                                            <td className="p-2.5 sm:p-4 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold tracking-wide ${badgeStyle}`}>
                                                    {safeT(t, asset.cat, asset.cat)}
                                                </span>
                                            </td>
                                            <td className="p-2.5 sm:p-4 whitespace-nowrap text-center font-medium font-mono text-gray-400">
                                                {safeT(t, 'labelPaidCountSuffix', `${asset.count}x bezahlt`).replace('{count}', asset.count)}
                                            </td>
                                            <td className="p-2.5 sm:p-4 whitespace-nowrap">
                                                <div className="flex items-center gap-3">
                                                    <span className="font-mono text-xs text-gray-500 w-10 text-right">{asset.percentage.toFixed(1)}%</span>
                                                    <div className="flex-1 h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                        <div className={`h-full ${progressStyle} rounded-full`} style={{ width: `${asset.percentage}%` }}></div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-2.5 sm:p-4 whitespace-nowrap text-right font-black text-slate-900 dark:text-white font-mono">
                                                {fCur(asset.val)}
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="5" className="p-8 text-center text-gray-400 font-medium">
                                        {safeT(t, 'msgNoMatchingPositionsFilter', 'Keine Positionen entsprechen den aktuellen Filterkriterien.')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 font-bold text-gray-700 dark:text-gray-300">
                    {safeT(t, 'titleMonthlyHistoryBreakdown', 'Monatliche Historie & Aufschlüsselung')}
                </div>
                <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                    <table className="w-full text-sm text-left relative">
                    <thead className="text-xs text-gray-500 uppercase bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm">
                        <tr>
                            <th className="px-6 py-4 font-medium">{safeT(t, 'colMonth', 'Monat')}</th>
                            <th className="px-6 py-4 text-right font-medium text-emerald-600 dark:text-emerald-400">{safeT(t, 'labelDividends', 'Dividenden')}</th>
                            <th className="px-6 py-4 text-right font-medium text-blue-600 dark:text-blue-400">{safeT(t, 'labelInterests', 'Zinsen')}</th>
                            <th className="px-6 py-4 text-right font-medium text-amber-600 dark:text-amber-400">{safeT(t, 'labelRents', 'Mieten')}</th>
                            <th className="px-6 py-4 text-right font-bold text-slate-800 dark:text-slate-200">{safeT(t, 'colMonthTotal', 'Monatstotal')}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                        {monthlyDataPoints.slice().reverse().map((d, i) => {
                            const [y, m] = d.dateStr.split('-');
                            const displayDate = new Date(Number(y), Number(m) - 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });

                            return (
                                <tr key={i} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                                    <td className="px-6 py-3 font-bold text-slate-800 dark:text-slate-200 bg-gray-50/20 dark:bg-slate-900/10">
                                        {displayDate}
                                    </td>
                                    <td className="px-6 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400">{d.dividends > 0 ? `+${fCur(d.dividends)}` : '-'}</td>
                                    <td className="px-6 py-3 text-right font-mono text-blue-600 dark:text-blue-400">{d.interests > 0 ? `+${fCur(d.interests)}` : '-'}</td>
                                    <td className="px-6 py-3 text-right font-mono text-amber-600 dark:text-amber-400">{d.rents > 0 ? `+${fCur(d.rents)}` : '-'}</td>
                                    <td className="px-6 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">{d.total > 0 ? `+${fCur(d.total)}` : '-'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                    </table>
                </div>
            </div>

          </div>
      ) : (
          <div className="bg-gray-50 dark:bg-slate-900 border border-dashed border-gray-300 dark:border-slate-700 rounded-2xl p-12 text-center text-gray-500 mt-6">
             <Icon name="Coins" size={48} className="mx-auto mb-4 opacity-20 text-emerald-500" />
             <p className="font-medium">{safeT(t, 'msgNoPassiveIncomeRecorded', 'Kein passives Einkommen im gewählten Zeitraum verzeichnet.')}</p>
             <p className="text-xs text-gray-400 mt-1">{safeT(t, 'descRecordPassiveIncomeHint', 'Erfasse Dividenden-, Zins- oder Mietbuchungen auf deinen aktiven Assets.')}</p>
          </div>
      )}
    </div>
  );
};

module.exports = PassiveIncomeReport;