const React = require('react');
const { useEffect, useRef, useState, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('../Icons.jsx') || window.Icon || (({name, size = 16}) => <span style={{fontSize: size}}>[{name}]</span>);
const ReportHeader = safeRequire('../ReportHeader.jsx') || window.ReportHeader || (({title, subtitle}) => <div className="mb-8 border-b pb-4"><h2 className="text-3xl font-extrabold">{title}</h2><p>{subtitle}</p></div>);
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center">Chart fehlt</div>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || window.DataEngine || {};

const { getTotalWealthAtDate = () => 0, generateMonthEnds = () => [] } = DataEngine;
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
const addMonthsSafe = (baseDate, months) => {
  const target = new Date(baseDate.getFullYear(), baseDate.getMonth() + months, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(baseDate.getDate(), maxDay));
  return target;
};

const FutureReport = ({ data, activeAssets, dateRange, isTreeVisible, setIsTreeVisible, fCur, t }) => {
  const reportRef = useRef(null);
  const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';

  const safeAssets = activeAssets || [];
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const locale = getActiveLocale(data);
  const reportEndDate = dateRange?.to || getLocalTodayStr();
  const defaultFromDate = `${parseIsoLocal(reportEndDate).getFullYear() - 1}-01-01`;
  const safeFromDate = dateRange?.from || defaultFromDate;
  const reportTodayDate = useMemo(() => parseIsoLocal(reportEndDate), [reportEndDate]);

  // RC8 (2027-fähig): Interaktiver Projektionshorizont (5 / 10 / 15 / 20 Jahre) & optionale Sparrate
  const [horizonYears, setHorizonYears] = useState(5);
  const [customSavingsInput, setCustomSavingsInput] = useState('');

  const { histDates, currentWealth, computedMonthlySavings } = useMemo(() => {
      const dates = generateMonthEnds(safeFromDate, reportEndDate);
      const safeDates = dates.length >= 2 ? dates : [safeFromDate, reportEndDate];
      const cWealth = getTotalWealthAtDate(safeAssets, reportEndDate, baseCurrency);

      let netDeposits = 0;
      const monthsCount = Math.max(1, safeDates.length - 1);

      safeAssets.forEach(a => {
          const isForeign = a.currency && a.currency !== baseCurrency;
          (a.bookings || []).forEach(bk => {
              if (bk._isAutoValuation) return;
              const bType = String(bk.type || '').toLowerCase();
              if (bType === 'split' || bType === 'wertanpassung') return;
              if (bk.date && bk.date >= safeFromDate && bk.date <= reportEndDate) {
                  const sub = String(bk.subCategory || bk.category || '').toLowerCase();
                  if (sub.includes('umbuchung') || sub.includes('transfer')) return;
                  const rate = isForeign ? (parseFloat(String(bk.bookingExchangeRate || a.exchangeRate || 1).replace(',', '.')) || 1) : 1;
                  const amt = Number(bk.amount || 0) * rate;

                  if (['einzahlung', 'kauf'].includes(bType) && !sub.includes('zins') && !sub.includes('dividende')) {
                      netDeposits += amt;
                  } else if (['auszahlung', 'verkauf'].includes(bType) && !sub.includes('zins')) {
                      netDeposits -= amt;
                  }
              }
          });
      });

      let calcMonthlyRate = netDeposits / monthsCount;
      if (isNaN(calcMonthlyRate) || calcMonthlyRate < 0) calcMonthlyRate = 0;

      return {
          histDates: safeDates,
          currentWealth: cWealth,
          computedMonthlySavings: calcMonthlyRate
      };
  }, [safeAssets, safeFromDate, reportEndDate, baseCurrency]);

  const monthlySavingsRate = customSavingsInput !== '' && !isNaN(Number(customSavingsInput)) && Number(customSavingsInput) >= 0
      ? Number(customSavingsInput)
      : computedMonthlySavings;

  const scenarios = useMemo(() => [
      { rate: 0.00, label: safeT(t, 'scen0Percent', '0% (Nur Sparen)'), key: '0%', color: '#94a3b8' },
      { rate: 0.02, label: safeT(t, 'scen2Percent', '2% p.a. (Defensiv)'), key: '2%', color: '#0ea5e9' },
      { rate: 0.04, label: safeT(t, 'scen4Percent', '4% p.a. (Moderat)'), key: '4%', color: '#10b981' },
      { rate: 0.06, label: safeT(t, 'scen6Percent', '6% p.a. (Realistisch)'), key: '6%', color: '#f59e0b' },
      { rate: 0.08, label: safeT(t, 'scen8Percent', '8% p.a. (Optimistisch)'), key: '8%', color: '#ef4444' }
  ], [t]);

  const horizonMonths = horizonYears * 12;

  const { 
      chartMonthLabels, 
      projectionCurves, 
      milestonesTable, 
      endResultsHorizon
  } = useMemo(() => {
      const stepMonths = horizonYears <= 5 ? 1 : (horizonYears <= 10 ? 2 : 3);
      const months = [];
      for (let m = 0; m <= horizonMonths; m += stepMonths) months.push(m);
      if (months[months.length - 1] !== horizonMonths) months.push(horizonMonths);

      const labels = months.map(m => {
          const d = addMonthsSafe(reportTodayDate, m);
          return `${('0' + (d.getMonth() + 1)).slice(-2)}.${d.getFullYear().toString().slice(-2)}`;
      });

      const futureScenarios = (data?.scenarios || []).filter(sc => {
          const scDate = parseIsoLocal(sc.date);
          return scDate > reportTodayDate;
      });

      const calcValAtMonth = (scRate, m) => {
          if (m === 0) return currentWealth;
          const futureDate = addMonthsSafe(reportTodayDate, m);
          let val = 0;
          if (scRate === 0) {
              val = currentWealth + (monthlySavingsRate * m);
          } else {
              const monthlyRate = scRate / 12;
              const compoundFactor = Math.pow(1 + monthlyRate, m);
              val = (currentWealth * compoundFactor) + (monthlySavingsRate * ((compoundFactor - 1) / monthlyRate));
          }
          futureScenarios.forEach(s => {
              const sDate = parseIsoLocal(s.date);
              if (sDate <= futureDate) val += Number(s.impact || 0);
          });
          return Math.max(0, val);
      };

      const curves = scenarios.map(sc => ({
          ...sc,
          data: months.map(m => calcValAtMonth(sc.rate, m))
      }));

      const milestoneYearsList = horizonYears === 5
          ? [0, 1, 2, 3, 5]
          : (horizonYears === 10
              ? [0, 1, 3, 5, 7, 10]
              : (horizonYears === 15 ? [0, 1, 3, 5, 10, 15] : [0, 1, 5, 10, 15, 20]));

      const tableRows = milestoneYearsList.map(yr => {
          const m = yr * 12;
          const targetYear = reportTodayDate.getFullYear() + yr;
          const lbl = yr === 0
              ? safeT(t, 'msTodayStatusQuo', 'Heute (Status Quo)')
              : `${safeT(t, 'msInPrefix', 'In')} ${yr} ${yr === 1 ? safeT(t, 'labelYearSingle', 'Jahr') : safeT(t, 'labelYearsPlural', 'Jahren')} (${targetYear})`;
          const rowObj = { label: lbl, months: m };
          scenarios.forEach(sc => {
              rowObj[sc.key] = calcValAtMonth(sc.rate, m);
          });
          rowObj.compoundGain6 = (rowObj['6%'] || 0) - (rowObj['0%'] || 0);
          return rowObj;
      });

      const final0 = calcValAtMonth(0.00, horizonMonths);
      const final2 = calcValAtMonth(0.02, horizonMonths);
      const final4 = calcValAtMonth(0.04, horizonMonths);
      const final6 = calcValAtMonth(0.06, horizonMonths);
      const final8 = calcValAtMonth(0.08, horizonMonths);

      return {
          chartMonthLabels: labels,
          projectionCurves: curves,
          milestonesTable: tableRows,
          endResultsHorizon: {
              final0,
              final2,
              final4,
              final6,
              final8,
              compoundLeverage6: final6 - final0,
              totalDepositsHorizon: monthlySavingsRate * horizonMonths
          }
      };
  }, [currentWealth, monthlySavingsRate, scenarios, data?.scenarios, reportTodayDate, horizonYears, horizonMonths, t]);

  const repTitle = safeT(t, 'titleFutureAnalysisReport', "Zukunftsanalyse & Vermögensprojektion");
  const repSub = safeT(t, 'subFutureAnalysisReport', `Extrapolation ab {date} | Angenommener Sparbetrag: ~{amount}/Mt.`)
    .replace('{date}', formatIsoDate(reportEndDate, locale))
    .replace('{amount}', fCur(monthlySavingsRate));

  useEffect(() => {
    const buildReportData = async () => {
        const kpis = [
            { label: safeT(t, 'kpiStartCapitalToday', 'Startvermögen (Heute)'), value: fCur(currentWealth), sub: `${safeT(t, 'statusAsOf', 'Stichtag:')} ${formatIsoDate(reportEndDate, locale)}`, color: '#2563eb' },
            { label: safeT(t, 'kpiSavingsRateBasis', 'Ø Sparquote (Basis)'), value: `${fCur(monthlySavingsRate)}/Mt.`, sub: safeT(t, 'descDepositsHorizon', `+{amount} in ${horizonYears} Jahren`).replace('{amount}', fCur(endResultsHorizon.totalDepositsHorizon)), color: '#10b981' },
            { label: safeT(t, 'kpiProj5Y6Pct', `Projektion ${horizonYears}J (6% p.a.)`), value: fCur(endResultsHorizon.final6), sub: safeT(t, 'descRealisticMarketScen', 'Realistisches Marktszenario'), color: '#f59e0b' },
            { label: safeT(t, 'kpiCompoundLeverage6Pct', 'Zinseszins-Hebel (6%)'), value: `+${fCur(endResultsHorizon.compoundLeverage6)}`, sub: safeT(t, 'descCompoundLeverageSub', 'Reiner Ertragsgewinn vs. Sparen'), color: '#8b5cf6' }
        ];

        let chartsData = [];
        if (PdfToolkit && typeof PdfToolkit.captureCharts === 'function') {
             chartsData = await PdfToolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
        }

        const tableHeaders = [
            safeT(t, 'colTimeHorizon', 'Zeithorizont'),
            safeT(t, 'scen0Percent', '0% (Nur Sparen)'),
            '2% p.a.',
            '4% p.a.',
            '6% p.a.',
            '8% p.a.',
            safeT(t, 'colCompound6Pct', 'Zinseszins (6%)')
        ];

        const tableBody = milestonesTable.map(row => [
            row.label,
            fCur(row['0%']),
            fCur(row['2%']),
            fCur(row['4%']),
            fCur(row['6%']),
            fCur(row['8%']),
            row.months > 0 ? `+${fCur(row.compoundGain6)}` : '-'
        ]);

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
          colWidthsPct: [0.22, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13],
          colAligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right'],
          kpis,
          chartsData,
          data
        });
      } catch (err) { 
          console.error("[FinBundle Pro] PDF Export Error im FutureReport:", err); 
      }
    };

    const handleBatchExport = (e) => {
        const exportPromise = new Promise(async (resolve) => {
            try {
                const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
                resolve({
                    order: 9, 
                    title: repTitle,
                    subtitle: repSub,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.22, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13],
                    colAligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right'],
                    kpis,
                    chartsData
                });
            } catch (err) {
                console.error("[FinBundle Pro] Batch Export Error im FutureReport:", err);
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
  }, [milestonesTable, currentWealth, monthlySavingsRate, endResultsHorizon, reportEndDate, fCur, data, repTitle, repSub, t]);

  if (currentWealth === 0) {
      return (
          <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12 relative">
             <div className="bg-gray-50 dark:bg-slate-900 border-2 border-dashed border-gray-300 dark:border-slate-700 rounded-xl p-10 text-center text-gray-500">
                <Icon name="AlertTriangle" size={32} className="mx-auto mb-3 opacity-50"/>
                <p>{safeT(t, 'msgNotEnoughAssetsForProj', 'Nicht genügend Vermögenswerte zum Stichtag vorhanden, um eine Projektion zu berechnen.')}</p>
             </div>
          </div>
      );
  }

  const stackedComponentLabels = [
      safeT(t, 'scenShort0', '0% Sparen'),
      safeT(t, 'scenShort2', '2% Defensiv'),
      safeT(t, 'scenShort4', '4% Moderat'),
      safeT(t, 'scenShort6', '6% Realist.'),
      safeT(t, 'scenShort8', '8% Optimist.')
  ];
  const startCapitalFixed = Array(5).fill(currentWealth);
  const savingsFixed = Array(5).fill(endResultsHorizon.totalDepositsHorizon);
  const compoundYields = [
      0,
      Math.max(0, endResultsHorizon.final2 - currentWealth - endResultsHorizon.totalDepositsHorizon),
      Math.max(0, endResultsHorizon.final4 - currentWealth - endResultsHorizon.totalDepositsHorizon),
      Math.max(0, endResultsHorizon.final6 - currentWealth - endResultsHorizon.totalDepositsHorizon),
      Math.max(0, endResultsHorizon.final8 - currentWealth - endResultsHorizon.totalDepositsHorizon)
  ];

  return (
    <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12 relative" ref={reportRef}>

      {/* Interaktive Simulations-Steuerung (2027-fähig bis +20 Jahre) */}
      <div className="print-hide bg-gray-50/80 dark:bg-slate-900/70 border border-gray-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon name="Calendar" size={14} className="text-blue-500" />
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{safeT(t, 'labelHorizonSelect', 'Projektionshorizont')}:</span>
          <div className="inline-flex bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-0.5 gap-0.5 text-xs font-bold">
            {[5, 10, 15, 20].map(yr => (
              <button
                key={yr}
                type="button"
                onClick={() => setHorizonYears(yr)}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  horizonYears === yr
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700'
                }`}
              >
                {yr}J ({reportTodayDate.getFullYear() + yr})
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-slate-600 dark:text-slate-300">{safeT(t, 'labelCustomSavingsRate', 'Sparrate/Mt.')} ({baseCurrency}):</span>
          <input
            type="number"
            min="0"
            step="50"
            placeholder={Math.round(computedMonthlySavings).toString()}
            value={customSavingsInput}
            onChange={e => setCustomSavingsInput(e.target.value)}
            className="w-28 px-2.5 py-1 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
          />
          {customSavingsInput !== '' && (
            <button
              type="button"
              onClick={() => setCustomSavingsInput('')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              title={safeT(t, 'btnResetToAuto', 'Auf berechneten Schnitt zurücksetzen')}
            >
              Auto
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-5 mb-5 sm:mb-8 p-1">
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-blue-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="Target" size={14} className="text-blue-500"/>
                {safeT(t, 'labelStartCapitalHeader', 'STARTKAPITAL (HEUTE)')}
            </div>
            <div className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                {fCur(currentWealth)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {safeT(t, 'descBasisForCompoundCurves', 'Basis für alle Zinseszins-Kurven')}
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-emerald-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="Activity" size={14} className="text-emerald-500"/>
                {safeT(t, 'labelAssumedSavingsRateHeader', 'ANGENOMMENE SPARQUOTE')}
            </div>
            <div className="text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 truncate">
                ~{fCur(monthlySavingsRate)}/Mt.
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {safeT(t, 'descSavingsHorizonEigen', `+{amount} Eigenersparnis in ${horizonYears} Jahren`).replace('{amount}', fCur(endResultsHorizon.totalDepositsHorizon))}
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-amber-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="TrendingUp" size={14} className="text-amber-500"/>
                {safeT(t, 'labelProj5Y6PctHeader', `PROGNOSE ${horizonYears}J (6% P.A.)`)}
            </div>
            <div className="text-lg sm:text-2xl font-black text-amber-600 dark:text-amber-400 truncate">
                {fCur(endResultsHorizon.final6)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {safeT(t, 'descRealisticLongTrend', 'Realistischer langfristiger Markttrend')}
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-purple-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="Zap" size={14} className="text-purple-500"/>
                {safeT(t, 'labelCompoundLeverageHeader', 'ZINSESZINS-HEBEL (6%)')}
            </div>
            <div className="text-lg sm:text-2xl font-black text-purple-600 dark:text-purple-400 truncate">
                +{fCur(endResultsHorizon.compoundLeverage6)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {safeT(t, 'descExtraCompoundYield', 'Zusätzlicher Ertrag durch Zinseszins')}
            </div>
         </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-8 mb-6 sm:mb-10">
        
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleProj5YPdf', 'Vermögensprojektion 5 Jahre')}>
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                <Icon name="TrendingUp" className="text-blue-500" /> {safeT(t, 'titleGrowthCurvesHorizon', `Wachstumskurven (${horizonYears}-Jahres-Projektion)`)}
            </h3>
            <div style={{ width: '100%', height: '360px' }}>
                <UniversalChart 
                    engine={activeChartEngine}
                    type="line"
                    labels={chartMonthLabels}
                    datasets={projectionCurves.map(c => ({
                        name: c.label,
                        data: c.data,
                        backgroundColor: c.color,
                        valueFormatter: fCur
                    }))}
                    options={{
                        grid: { top: 28, bottom: 72, left: '3%', right: '3%', containLabel: true },
                        legend: {
                            type: 'scroll',
                            bottom: 0,
                            itemGap: 12,
                            itemWidth: 10,
                            itemHeight: 10,
                            textStyle: { fontSize: 11 }
                        },
                        xAxis: {
                            axisLabel: {
                                interval: 'auto',
                                hideOverlap: true,
                                margin: 10,
                                fontSize: 10.5
                            }
                        }
                    }}
                    height="100%"
                />
            </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleComp5YPdf', 'Zusammensetzung nach 5 Jahren')}>
            <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                <Icon name="Layers" className="text-emerald-500" /> {safeT(t, 'titleEndWealthHorizonBuilding', `Endvermögens-Aufbau nach ${horizonYears} Jahren`)}
            </h3>
            <div style={{ width: '100%', height: '360px' }}>
                <UniversalChart 
                    engine={activeChartEngine}
                    type="bar"
                    labels={stackedComponentLabels}
                    datasets={[
                        {
                            name: safeT(t, 'labelStartCapitalComponent', 'Startkapital'),
                            data: startCapitalFixed,
                            backgroundColor: '#64748b',
                            stack: 'total',
                            valueFormatter: fCur
                        },
                        {
                            name: safeT(t, 'labelSavingsHorizonComponent', `Sparleistung (${horizonYears}J)`),
                            data: savingsFixed,
                            backgroundColor: '#3b82f6',
                            stack: 'total',
                            valueFormatter: fCur
                        },
                        {
                            name: safeT(t, 'labelCompoundYieldComponent', 'Zinseszins'),
                            data: compoundYields,
                            backgroundColor: '#10b981',
                            stack: 'total',
                            valueFormatter: fCur
                        }
                    ]}
                    options={{
                        grid: {
                            top: 25,
                            bottom: 65,
                            left: '3%',
                            right: '3%',
                            containLabel: true
                        },
                        legend: {
                            type: 'plain',
                            bottom: 0,
                            itemGap: 14,
                            itemWidth: 10,
                            itemHeight: 10,
                            textStyle: { fontSize: 11 }
                        },
                        xAxis: {
                            axisLabel: {
                                interval: 0,
                                rotate: 20,
                                fontSize: 10.5,
                                margin: 10
                            }
                        }
                    }}
                    height="100%"
                />
            </div>
        </div>

      </div>

      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden mb-8">
          <div className="p-3.5 sm:p-5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/30 flex flex-wrap justify-between items-center gap-2">
              <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Icon name="Calendar" className="text-slate-500" /> {safeT(t, 'titleMilestoneProjTable', 'Meilenstein-Projektion & Zinseszins-Hebel')}
              </h3>
              <span className="text-xs text-gray-500 font-medium">
                  {safeT(t, 'descMilestoneBasis', 'Basis: {amount}/Monat Sparbetrag').replace('{amount}', fCur(monthlySavingsRate))}
              </span>
          </div>

          <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                  <thead className="bg-white dark:bg-slate-900 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-800 text-xs uppercase font-bold">
                      <tr>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap">{safeT(t, 'colTimeHorizon', 'Zeithorizont')}</th>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap text-right">{safeT(t, 'scen0Percent', '0% (Nur Sparen)')}</th>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap text-right">2% p.a.</th>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap text-right">4% p.a.</th>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap text-right">6% p.a.</th>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap text-right">8% p.a.</th>
                          <th className="p-2.5 sm:p-4 whitespace-nowrap text-right text-purple-600 dark:text-purple-400">{safeT(t, 'colCompound6Pct', 'Zinseszins (6%)')}</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-800 font-mono">
                      {milestonesTable.map((row, idx) => (
                          <tr key={idx} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30 transition-colors">
                              <td className="p-2.5 sm:p-4 whitespace-nowrap font-bold font-sans text-slate-800 dark:text-slate-200">
                                  {row.label}
                              </td>
                              <td className="p-2.5 sm:p-4 whitespace-nowrap text-right text-gray-500">{fCur(row['0%'])}</td>
                              <td className="p-2.5 sm:p-4 whitespace-nowrap text-right text-sky-600 dark:text-sky-400">{fCur(row['2%'])}</td>
                              <td className="p-2.5 sm:p-4 whitespace-nowrap text-right text-emerald-600 dark:text-emerald-400">{fCur(row['4%'])}</td>
                              <td className="p-2.5 sm:p-4 whitespace-nowrap text-right font-bold text-amber-600 dark:text-amber-400">{fCur(row['6%'])}</td>
                              <td className="p-2.5 sm:p-4 whitespace-nowrap text-right text-rose-600 dark:text-rose-400">{fCur(row['8%'])}</td>
                              <td className="p-2.5 sm:p-4 whitespace-nowrap text-right font-bold text-purple-600 dark:text-purple-400">
                                  {row.months > 0 ? `+${fCur(row.compoundGain6)}` : '-'}
                              </td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
      </div>
    </div>
  );
};

module.exports = FutureReport;