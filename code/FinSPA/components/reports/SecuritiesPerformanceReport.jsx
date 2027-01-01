const React = require('react');
const { useState, useEffect, useRef, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('../Icons.jsx') || (({name}) => <span>[{name}]</span>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || window.__FinSPAModules?.['data/DataEngine.jsx']?.exports || window.DataEngine || {};

const { getAssetValueAtDate = () => 0, generateMonthEnds = (s,e) => [s,e] } = DataEngine;

const ReportHeader = safeRequire('../ReportHeader.jsx') || (({title, subtitle}) => <div className="mb-8 border-b pb-4"><h2 className="text-3xl font-extrabold">{title}</h2><p>{subtitle}</p></div>);
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center">Chart fehlt</div>);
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
const PerformanceEngine = (() => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const k = Object.keys(window.__FinSPAModules).find(x => x === 'utils/PerformanceEngine.js' || x.endsWith('/PerformanceEngine.js'));
      if (k && typeof window.require === 'function') return window.require(k);
    }
  } catch (e) {}
  try { return require('../../utils/PerformanceEngine.js'); } catch (e) { return (typeof window !== 'undefined' && window.FinBundlePerformance) || null; }
})();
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
const subtractMonthsSafe = (dateInput, months) => {
  const base = dateInput instanceof Date ? dateInput : parseIsoLocal(dateInput);
  const target = new Date(base.getFullYear(), base.getMonth() - months, 1);
  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(base.getDate(), maxDay));
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`;
};

const SecuritiesPerformanceReport = ({ data, activeAssets, dateRange, isTreeVisible, setIsTreeVisible, fCur, t }) => {
  const reportRef = useRef(null);
  const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';
  
  const [calcMethod, setCalcMethod] = useState('cumulative');
  const [activeTableTab, setActiveTableTab] = useState('positions');
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const locale = getActiveLocale(data);
  const todayStr = dateRange?.to || getLocalTodayStr();

  const securitiesClasses = ['stock', 'fund', 'managed_fund'];
  const securitiesAssets = useMemo(() => {
    return (activeAssets || []).filter(a => securitiesClasses.includes(a.assetClass));
  }, [activeAssets]);
  

  const earliestDate = useMemo(() => {
      if (dateRange?.from) return dateRange.from;
      let minD = getLocalTodayStr();
      securitiesAssets.forEach(asset => {
          (asset.balances || []).forEach(b => { if (b.date && b.date < minD) minD = b.date; });
          (asset.bookings || []).forEach(b => { if (b.date && b.date < minD) minD = b.date; });
      });
      return minD;
  }, [dateRange?.from, securitiesAssets]);

  // Einmaliger O(log B)-Evaluator für alle Wertschriften & FX-Kurse (geteilt zwischen Zeitreihe & TWR/XIRR!)
  const portfolioEval = useMemo(() => {
      if (DataEngine && typeof DataEngine.createPortfolioEvaluator === 'function' && securitiesAssets.length > 0) {
          return DataEngine.createPortfolioEvaluator(securitiesAssets, activeAssets, baseCurrency);
      }
      return null;
  }, [securitiesAssets, activeAssets, baseCurrency]);

  const { monthlyDataPoints, currentStats, positionRows } = useMemo(() => {
      let monthlyDates = generateMonthEnds(earliestDate, todayStr);
      if (!monthlyDates.includes(earliestDate)) monthlyDates.push(earliestDate);
      if (!monthlyDates.includes(todayStr)) monthlyDates.push(todayStr);

      monthlyDates = [...new Set(monthlyDates)].sort();

      if (monthlyDates.length < 2) {
          monthlyDates.unshift(subtractMonthsSafe(todayStr, 1));
      }

      // Fallback für ältere DataEngine ohne createPortfolioEvaluator
      const fallbackCumStats = (asset, targetDate) => {
          const investedInBase = DataEngine.getInvestedCapitalAtDate ? DataEngine.getInvestedCapitalAtDate(asset, targetDate, activeAssets, baseCurrency) : 0;
          const isForeign = asset.currency && asset.currency !== baseCurrency;
          const assetRate = parseFloat(String(asset.exchangeRate || '1').replace(',', '.')) || 1;
          let totalDividendsBase = 0;
          const bks = asset.bookings || [];
          for (let i = 0; i < bks.length; i++) {
              const bk = bks[i];
              if (!bk || bk._isAutoValuation || bk.type === 'Split') continue;
              if (bk.date && bk.date <= targetDate) {
                  const rawType = String(bk.type || '').toLowerCase();
                  const catStr = String(bk.subCategory || bk.category || '').toLowerCase();
                  if (rawType === 'dividende' || rawType === 'ausschüttung' || catStr.includes('dividende')) {
                      const bkRate = parseFloat(String(bk.bookingExchangeRate || '0').replace(',', '.'));
                      const rate = isForeign ? ((bkRate && bkRate !== 1) ? bkRate : assetRate) : 1;
                      totalDividendsBase += Number(bk.amount || 0) * rate;
                  }
              }
          }
          return { invested: investedInBase, yields: totalDividendsBase };
      };

      const isPeriodic = calcMethod === 'periodic';

      // Pro Asset einmalig Evaluator + (im Zeitraum-Modus) Start-Basis vorberechnen (statt 1x pro Monat!)
      const preparedAssets = securitiesAssets.map(asset => {
          const ev = portfolioEval ? portfolioEval.getEvaluator(asset) : null;
          let startActual = 0;
          let startInv = 0;
          let startYields = 0;
          if (isPeriodic) {
              const hasHist = ev
                  ? ev.hasHistoryOnOrBefore(earliestDate)
                  : ((asset.balances || []).some(b => b.date <= earliestDate) || (asset.bookings || []).some(b => b.date <= earliestDate));
              startActual = hasHist ? (ev ? ev.getValueAt(earliestDate) : (getAssetValueAtDate(asset, earliestDate, activeAssets, baseCurrency) || 0)) : 0;
              if (ev) {
                  startInv = ev.getInvestedAt(earliestDate);
                  startYields = ev.getDividendsBaseAt(earliestDate);
              } else {
                  const cs = fallbackCumStats(asset, earliestDate);
                  startInv = cs.invested;
                  startYields = cs.yields;
              }
          }
          return {
              asset,
              ev,
              cls: asset.assetClass,
              startActual,
              startInv,
              startYields
          };
      });

      const evalAssetAt = (p, targetDate) => {
          let cumInv = 0;
          let cumYields = 0;
          let act = 0;
          if (p.ev) {
              cumInv = p.ev.getInvestedAt(targetDate);
              cumYields = p.ev.getDividendsBaseAt(targetDate);
              act = p.ev.getValueAt(targetDate);
          } else {
              const cs = fallbackCumStats(p.asset, targetDate);
              cumInv = cs.invested;
              cumYields = cs.yields;
              act = getAssetValueAtDate(p.asset, targetDate, activeAssets, baseCurrency);
          }
          if (isPeriodic) {
              const delta = cumInv - p.startInv;
              return {
                  invested: p.startActual + delta,
                  yields: cumYields - p.startYields,
                  delta,
                  actual: act
              };
          }
          return {
              invested: cumInv,
              yields: cumYields,
              delta: cumInv,
              actual: act
          };
      };

      let points = monthlyDates.map(targetDate => {
          let stockInvested = 0, stockActual = 0, stockYields = 0, stockDelta = 0, stockPriceProfit = 0;
          let fundInvested = 0, fundActual = 0, fundYields = 0, fundDelta = 0, fundPriceProfit = 0;
          let managedInvested = 0, managedActual = 0, managedYields = 0, managedDelta = 0, managedPriceProfit = 0;

          for (let i = 0; i < preparedAssets.length; i++) {
              const p = preparedAssets[i];
              const st = evalAssetAt(p, targetDate);
              if (p.cls === 'stock') {
                  stockInvested += st.invested;
                  stockYields += st.yields;
                  stockDelta += st.delta;
                  stockActual += st.actual;
                  stockPriceProfit += (st.actual - st.invested);
              } else if (p.cls === 'fund') {
                  fundInvested += st.invested;
                  fundYields += st.yields;
                  fundDelta += st.delta;
                  fundActual += st.actual;
                  fundPriceProfit += (st.actual - st.invested);
              } else if (p.cls === 'managed_fund') {
                  managedInvested += st.invested;
                  managedYields += st.yields;
                  managedDelta += st.delta;
                  managedActual += st.actual;
                  managedPriceProfit += (st.actual - st.invested - st.yields);
              }
          }

          const totalInvested = stockInvested + fundInvested + managedInvested;
          const totalActual = stockActual + fundActual + managedActual;
          const totalYields = stockYields + fundYields + managedYields;
          const totalDelta = stockDelta + fundDelta + managedDelta;
          const priceProfit = stockPriceProfit + fundPriceProfit + managedPriceProfit;
          const profit = priceProfit + totalYields;

          return {
              dateStr: targetDate,
              stocks: { invested: stockInvested, actual: stockActual, yields: stockYields, delta: stockDelta },
              funds: { invested: fundInvested, actual: fundActual, yields: fundYields, delta: fundDelta },
              managed: { invested: managedInvested, actual: managedActual, yields: managedYields, delta: managedDelta },
              total: {
                  invested: totalInvested,
                  actual: totalActual,
                  yields: totalYields,
                  delta: totalDelta,
                  priceProfit: priceProfit,
                  priceRoi: totalInvested > 0 ? (priceProfit / totalInvested) * 100 : 0,
                  profit: profit,
                  roi: totalInvested > 0 ? (profit / totalInvested) * 100 : 0
              }
          };
      });

      const firstValidIndex = points.findIndex(d => d.total.invested > 0 || d.total.actual > 0 || d.total.yields !== 0);
      if (firstValidIndex > 0) {
          points = points.slice(firstValidIndex);
      }

      const cStats = {
          stock: { invested: 0, actual: 0, yields: 0, delta: 0 },
          fund: { invested: 0, actual: 0, yields: 0, delta: 0 },
          managed_fund: { invested: 0, actual: 0, yields: 0, delta: 0 }
      };

      const posList = [];
      for (let i = 0; i < preparedAssets.length; i++) {
          const p = preparedAssets[i];
          const asset = p.asset;
          const st = evalAssetAt(p, todayStr);
          if (cStats[p.cls]) {
              cStats[p.cls].invested += st.invested;
              cStats[p.cls].yields += st.yields;
              cStats[p.cls].delta += st.delta;
              cStats[p.cls].actual += st.actual;
          }
          let pp = st.actual - st.invested;
          if (p.cls === 'managed_fund') pp -= st.yields;
          const totProfit = pp + st.yields;
          const roi = st.invested > 0 ? (totProfit / st.invested) * 100 : 0;
          if (st.actual > 0 || st.invested > 0 || st.yields > 0) {
              posList.push({
                  id: asset.id,
                  name: asset.name,
                  ticker: asset.ticker || asset.isin || '',
                  assetClass: p.cls,
                  currency: asset.currency || baseCurrency,
                  invested: st.invested,
                  actual: st.actual,
                  priceProfit: pp,
                  yields: st.yields,
                  totalProfit: totProfit,
                  roi
              });
          }
      }

      posList.sort((a, b) => b.totalProfit - a.totalProfit);
      return { monthlyDataPoints: points, currentStats: cStats, positionRows: posList };
  }, [earliestDate, todayStr, securitiesAssets, calcMethod, activeAssets, baseCurrency, portfolioEval]);

  const latestData = monthlyDataPoints[monthlyDataPoints.length - 1]?.total || { invested: 0, actual: 0, delta: 0, priceProfit: 0, profit: 0, priceRoi: 0, roi: 0 };

  const perfMetrics = useMemo(() => {
    if (!PerformanceEngine || typeof PerformanceEngine.computePortfolioPerformanceMetrics !== 'function' || securitiesAssets.length === 0) {
      return { xirrPct: null, twrCumPct: null, twrAnnPct: null, totalPriceEffectBase: latestData.priceProfit || 0, totalFxEffectBase: 0, totalDividendEffectBase: latestData.yields || 0, foreignAssetsCount: 0, byAssetId: {} };
    }
    return PerformanceEngine.computePortfolioPerformanceMetrics({
      assets: securitiesAssets,
      allAssets: activeAssets,
      startDate: calcMethod === 'periodic' ? earliestDate : null,
      endDate: todayStr,
      baseCurrency,
      DataEngine,
      portfolioEval
    });
  }, [securitiesAssets, activeAssets, calcMethod, earliestDate, todayStr, baseCurrency, portfolioEval]);

  const repTitle = safeT(t, 'titleSecuritiesReport', "Wertschriften & Portfolio Performance");
  const repSub = safeT(t, 'subSecuritiesReport', `Aktien, Fonds/ETFs & Managed Accounts per {date}`).replace('{date}', formatIsoDate(todayStr, locale));

  useEffect(() => {
    const buildReportData = async () => {
        const transCalcMethod = calcMethod === 'cumulative' ? safeT(t, 'calcCumulative', 'Kumuliert') : safeT(t, 'calcPeriodic', 'Zeitraum-isoliert');
        
        const kpis = [
            { label: safeT(t, 'marketValueEnd', 'Marktwert Gesamt'), value: fCur(latestData.actual, baseCurrency), sub: safeT(t, 'descActivePositionsTotal', `{count} Positionen aktiv`).replace('{count}', securitiesAssets.length), color: '#2563eb' },
            { label: safeT(t, 'labelNetInvested', 'Netto Investiert'), value: fCur(latestData.invested, baseCurrency), sub: safeT(t, 'descCalcMethodSub', `{method} berechnet`).replace('{method}', transCalcMethod), color: '#64748b' },
            { label: safeT(t, 'labelPriceProfit', 'Kursgewinn'), value: `${latestData.priceProfit >= 0 ? '+' : ''}${fCur(latestData.priceProfit, baseCurrency)}`, sub: `${latestData.priceRoi >= 0 ? '+' : ''}${safeT(t, 'descPriceRoiSub', `{roi}% Kurs-ROI`).replace('{roi}', latestData.priceRoi.toFixed(2))}`, color: latestData.priceProfit >= 0 ? '#10b981' : '#ef4444' },
            { label: safeT(t, 'labelTotalReturnDiv', 'Total Return (inkl. Div)'), value: `${latestData.profit >= 0 ? '+' : ''}${fCur(latestData.profit, baseCurrency)}`, sub: `TWR: ${perfMetrics.twrCumPct !== null ? `${perfMetrics.twrCumPct > 0 ? '+' : ''}${perfMetrics.twrCumPct.toFixed(1)}%` : '—'} | XIRR: ${perfMetrics.xirrPct !== null ? `${perfMetrics.xirrPct > 0 ? '+' : ''}${perfMetrics.xirrPct.toFixed(1)}% p.a.` : '—'}`, color: latestData.profit >= 0 ? '#2563eb' : '#f59e0b' }
        ];

        let chartsData = [];
        if (PdfToolkit && typeof PdfToolkit.captureCharts === 'function') {
            chartsData = await PdfToolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
        }

        const tableHeaders = [
            safeT(t, 'colMonth', 'Monat'),
            safeT(t, 'colStocksInv', 'Aktien Inv.'),
            safeT(t, 'colStocksVal', 'Aktien Wert'),
            safeT(t, 'colFundsInv', 'Fonds Inv.'),
            safeT(t, 'colFundsVal', 'Fonds Wert'),
            safeT(t, 'colManagedInv', 'Verwaltet Inv.'),
            safeT(t, 'colManagedVal', 'Verwaltet Wert'),
            safeT(t, 'colTotalInvested', 'Total Inv.'),
            safeT(t, 'colTotalValue', 'Total Wert'),
            safeT(t, 'labelPriceProfit', 'Kursgewinn'),
            safeT(t, 'labelDividends', 'Dividenden'),
            safeT(t, 'labelTotalReturn', 'Total Return')
        ];
        
        const tableBody = monthlyDataPoints.slice().reverse().map(d => {
            const dateObj = parseIsoLocal(d.dateStr);
            const formattedDate = dateObj.toLocaleDateString(locale, { month: 'short', year: 'numeric' }); 
            return [
              formattedDate, 
              fCur(d.stocks.invested, baseCurrency), fCur(d.stocks.actual, baseCurrency), 
              fCur(d.funds.invested, baseCurrency), fCur(d.funds.actual, baseCurrency), 
              fCur(d.managed.invested, baseCurrency), fCur(d.managed.actual, baseCurrency), 
              fCur(d.total.invested, baseCurrency), fCur(d.total.actual, baseCurrency),
              `${d.total.priceProfit > 0 ? '+' : ''}${fCur(d.total.priceProfit, baseCurrency)}`, 
              `+${fCur(d.total.yields, baseCurrency)}`, 
              `${d.total.roi > 0 ? '+' : ''}${d.total.roi.toFixed(2)} %`
            ];
        });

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
          colWidthsPct: [0.10, 0.08, 0.09, 0.08, 0.09, 0.08, 0.09, 0.09, 0.10, 0.08, 0.06, 0.06],
          colAligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right'],
          kpis,
          chartsData, 
          data
        });
      } catch (err) {
        console.error("[FinBundle Pro] PDF Export Error im SecuritiesPerformanceReport:", err);
      }
    };

    const handleBatchExport = (e) => {
        const exportPromise = new Promise(async (resolve) => {
            try {
                const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
                resolve({
                    order: 12, 
                    title: repTitle,
                    subtitle: repSub,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.10, 0.08, 0.09, 0.08, 0.09, 0.08, 0.09, 0.09, 0.10, 0.08, 0.06, 0.06],
                    colAligns: ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right'],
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
  }, [monthlyDataPoints, perfMetrics, fCur, t, repTitle, repSub, data, calcMethod, latestData, securitiesAssets.length]);

  const chartLabels = monthlyDataPoints.map(d => {
      const dateObj = parseIsoLocal(d.dateStr);
      return `${('0'+(dateObj.getMonth()+1)).slice(-2)}.${dateObj.getFullYear().toString().slice(-2)}`;
  });

  if (securitiesAssets.length === 0) {
    return (
      <div className="max-w-6xl px-4 md:px-8 pb-12">
        <div className="bg-gray-50 dark:bg-slate-900 border-2 border-dashed border-gray-300 dark:border-slate-700 rounded-xl p-10 text-center text-gray-500">
          <Icon name="Info" size={32} className="mx-auto mb-3 opacity-50"/>
          <p>{safeT(t, 'msgNoSecuritiesAssetsFound', 'Keine Aktien, Fonds oder verwaltete Vermögen im Portfolio gefunden.')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12" ref={reportRef}>

      {/* Steuerungsleiste */}
      <div className="print-hide flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-4 mb-8 gap-3 shadow-sm">
         <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <Icon name="Activity" size={14} className="text-blue-500"/>
            {safeT(t, 'labelCalcMethodDashMetrics', 'Berechnungsmethode für Dashboard-Metriken:')}
         </div>
         <div className="flex bg-gray-200/60 dark:bg-slate-800 p-1 rounded-lg border dark:border-slate-700 text-xs font-semibold self-stretch sm:self-auto justify-between sm:justify-start">
            <button 
                onClick={() => setCalcMethod('cumulative')}
                className={`px-4 py-1.5 rounded-md transition-all ${calcMethod === 'cumulative' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm font-bold' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
            >
                {safeT(t, 'labelCalcCumulativeFull', 'Kumuliert (Gesamthistorie)')}
            </button>
            <button 
                onClick={() => setCalcMethod('periodic')}
                className={`px-4 py-1.5 rounded-md transition-all ${calcMethod === 'periodic' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm font-bold' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
            >
                {safeT(t, 'labelCalcPeriodicInterval', 'Perioden-isoliert (Intervall)')}
            </button>
         </div>
      </div>

      {/* KPI Dashboard Grid */}
      <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-5 mb-5 sm:mb-8 p-1">
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-blue-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">
                {safeT(t, 'labelNetInvested', 'NETTO INVESTIERT')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-slate-900 dark:text-white truncate">
                {fCur(latestData.invested, baseCurrency)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {calcMethod === 'cumulative' ? safeT(t, 'descSecuritiesInvested', 'Summe aller Käufe minus Verkäufe') : safeT(t, 'descWorkingCapitalPeriod', 'Arbeitendes Kapital im Zeitraum')}
            </div>
         </div>
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-emerald-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2">{safeT(t, 'labelMarketValueToday', 'MARKTWERT AKTUELL')}</div>
            <div className="font-black text-lg sm:text-2xl text-emerald-600 dark:text-emerald-400 truncate">
                {fCur(latestData.actual, baseCurrency)}
            </div>
            <div className="text-xs text-gray-400 mt-2">{safeT(t, 'statusAsOf', 'Stand per')} {formatIsoDate(todayStr, locale)}</div>
         </div>
         
         <div className={`border p-6 rounded-2xl shadow-sm overflow-hidden ${latestData.priceProfit >= 0 ? 'bg-green-50/50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : 'bg-red-50/50 border-red-200 dark:bg-red-900/20'}`}>
            <div className="text-xs font-bold uppercase tracking-wider mb-2 text-green-700 dark:text-green-300">
                {safeT(t, 'labelPriceEffectProfitHeader', 'KURSGEWINN (UNREALISIERT)')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-green-700 dark:text-green-400 truncate">
                {latestData.priceProfit > 0 ? '+' : ''}{fCur(latestData.priceProfit, baseCurrency)}
            </div>
            <div className="text-xs text-green-600/70 dark:text-green-400/70 mt-2">
                {safeT(t, 'descPriceRoiShort', `Kurs-ROI: ${latestData.priceRoi > 0 ? '+' : ''}${latestData.priceRoi.toFixed(2)}%`).replace('{roi}', `${latestData.priceRoi > 0 ? '+' : ''}${latestData.priceRoi.toFixed(2)}`)}
            </div>
         </div>
         
         <div className={`border p-6 rounded-2xl shadow-sm overflow-hidden ${latestData.profit >= 0 ? 'bg-indigo-50/50 border-indigo-200 dark:bg-indigo-900/20 dark:border-indigo-800' : 'bg-orange-50/50 border-orange-200 dark:border-orange-900/20'}`}>
            <div className="text-xs font-bold uppercase tracking-wider mb-2 text-indigo-700 dark:text-indigo-300">
                {safeT(t, 'labelTotalReturnWithYieldsHeader', 'TOTAL RETURN (INKL. DIV.)')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-indigo-700 dark:text-indigo-400 truncate">
                {latestData.profit > 0 ? '+' : ''}{fCur(latestData.profit, baseCurrency)}
            </div>
            <div className="text-xs text-indigo-600/70 dark:text-indigo-400/70 mt-2">
                {safeT(t, 'descDividendsRoiSub', `Dividenden: +${fCur(latestData.yields, baseCurrency)} (${latestData.roi.toFixed(2)}% ROI)`).replace('{val}', fCur(latestData.yields, baseCurrency)).replace('{roi}', latestData.roi.toFixed(2))}
            </div>
         </div>
      </div>

      {/* RC14 Welle 3: Bankübliche Renditekennzahlen (TWR / XIRR) & Kurs- vs. Währungseffekt */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5 mb-6">
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center justify-between">
            <span>{safeT(t, 'kpiTwrTitle', 'TWR (Zeitgewichtet)')}</span>
            <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-mono text-[9px]">Bank-Std.</span>
          </div>
          <div className={`font-black font-mono text-lg sm:text-xl mt-1.5 ${(perfMetrics.twrCumPct ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {perfMetrics.twrCumPct !== null ? `${perfMetrics.twrCumPct > 0 ? '+' : ''}${perfMetrics.twrCumPct.toFixed(2)}%` : '—'}
          </div>
          <div className="text-[11px] text-gray-400 mt-1 font-mono">
            {perfMetrics.twrAnnPct !== null
              ? `${safeT(t, 'lblAnnualized', 'p.a.')}: ${perfMetrics.twrAnnPct > 0 ? '+' : ''}${perfMetrics.twrAnnPct.toFixed(2)}%`
              : safeT(t, 'hintTwrClean', 'Unabhängig von Ein-/Auszahlungen')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center justify-between">
            <span>{safeT(t, 'kpiXirrTitle', 'XIRR (Geldgewichtet)')}</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[9px]">p.a.</span>
          </div>
          <div className={`font-black font-mono text-lg sm:text-xl mt-1.5 ${(perfMetrics.xirrPct ?? 0) >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {perfMetrics.xirrPct !== null ? `${perfMetrics.xirrPct > 0 ? '+' : ''}${perfMetrics.xirrPct.toFixed(2)}%` : '—'}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            {safeT(t, 'hintXirrMoneyWeighted', 'Effektive Jahresrendite auf dein Kapital')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {safeT(t, 'kpiPurePriceEffect', 'Reiner Kurseffekt (Lokal)')}
          </div>
          <div className={`font-black font-mono text-lg sm:text-xl mt-1.5 ${perfMetrics.totalPriceEffectBase >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {perfMetrics.totalPriceEffectBase > 0 ? '+' : ''}{fCur(perfMetrics.totalPriceEffectBase, baseCurrency)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            {safeT(t, 'hintPurePriceEffect', 'Börsenperformance ohne Wechselkurseinfluss')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center justify-between">
            <span>{safeT(t, 'kpiFxEffectTitle', 'Währungseffekt (FX)')}</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-mono text-[9px]">{perfMetrics.foreignAssetsCount} FX</span>
          </div>
          <div className={`font-black font-mono text-lg sm:text-xl mt-1.5 ${perfMetrics.totalFxEffectBase >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {perfMetrics.totalFxEffectBase > 0 ? '+' : ''}{fCur(perfMetrics.totalFxEffectBase, baseCurrency)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            {safeT(t, 'hintFxEffectDesc', 'Einfluss der Fremdwährungs-Wechselkurse')}
          </div>
        </div>
      </div>

      {ReportSvgCharts.AttributionSplitSvg && (Math.abs(perfMetrics.totalPriceEffectBase) > 0.01 || Math.abs(perfMetrics.totalFxEffectBase) > 0.01 || Math.abs(perfMetrics.totalDividendEffectBase) > 0.01) && (
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 mb-6 shadow-xs chart-export-block" data-pdf-title={safeT(t, 'titlePerformanceSplitChart', 'Rendite-Attribution: Kurs vs. Währung vs. Dividenden')}>
          <h3 className="font-bold text-sm sm:text-base mb-2 text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Icon name="Sliders" size={15} className="text-blue-600 dark:text-blue-400" />
            <span>{safeT(t, 'titlePerformanceSplitChart', 'Rendite-Attribution: Kurs vs. Währung vs. Dividenden')}</span>
          </h3>
          <ReportSvgCharts.AttributionSplitSvg
            title={safeT(t, 'titlePerformanceSplitChart', 'Rendite-Attribution: Kurs vs. Währung vs. Dividenden')}
            isPrivacyMode={typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)}
            formatValue={(v) => fCur(v, baseCurrency)}
            items={[
              { label: safeT(t, 'lblAttrPrice', 'Kurseffekt'), value: perfMetrics.totalPriceEffectBase, color: perfMetrics.totalPriceEffectBase >= 0 ? '#10b981' : '#ef4444' },
              { label: safeT(t, 'lblAttrFx', 'Währungseffekt (FX)'), value: perfMetrics.totalFxEffectBase, color: perfMetrics.totalFxEffectBase >= 0 ? '#0ea5e9' : '#f97316' },
              { label: safeT(t, 'labelDividends', 'Dividenden'), value: perfMetrics.totalDividendEffectBase, color: '#2563eb' },
              { label: safeT(t, 'labelTotalReturn', 'Total Return'), value: perfMetrics.totalProfitBase, color: perfMetrics.totalProfitBase >= 0 ? '#059669' : '#dc2626' }
            ]}
          />
        </div>
      )}

      {/* Assetklassen Aufschlüsselung */}
      <h3 className="font-bold text-lg mb-4 text-slate-800 dark:text-slate-200">{safeT(t, 'titleSecuritiesClassesBreakdown', 'Klassenaufschlüsselung (Aktien, Fonds & Verwaltet)')}</h3>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {securitiesClasses.map(cls => {
            const stats = currentStats[cls];
            if (stats.invested === 0 && stats.actual === 0 && stats.yields === 0) return null;
            
            let priceProfit = stats.actual - stats.invested;
            if (cls === 'managed_fund') priceProfit -= stats.yields; 

            const totalProfit = priceProfit + stats.yields;
            const roi = stats.invested > 0 ? (totalProfit / stats.invested) * 100 : 0;
            const isPos = totalProfit >= 0;
            
            const titleMap = { 
                'stock': safeT(t, 'labelStocksDirect', 'Aktien (Direktinvestments)'), 
                'fund': safeT(t, 'acFundLong', 'Fonds / ETFs'),
                'managed_fund': safeT(t, 'acManagedFundLong', 'Verwaltetes Depot')
            };
            const iconMap = { 'stock': 'TrendingUp', 'fund': 'PieChart', 'managed_fund': 'Activity' };

            return (
                <div key={cls} className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm flex flex-col">
                    <div className="flex items-center gap-2 mb-4 text-slate-800 dark:text-slate-200 font-bold border-b border-gray-100 dark:border-slate-800 pb-3">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400">
                           <Icon name={iconMap[cls]} size={16} />
                        </div>
                        <span className="truncate text-sm">{titleMap[cls]}</span>
                    </div>
                    <div className="space-y-2.5 text-xs flex-1">
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500">{safeT(t, 'labelInvestedHeader', 'Investiert')}:</span>
                            <span className="font-mono">{fCur(stats.invested, baseCurrency)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500">{safeT(t, 'labelDividends', 'Dividenden')}:</span>
                            <span className="font-mono text-indigo-500">+{fCur(stats.yields, baseCurrency)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500">{safeT(t, 'labelMarketValueHeader', 'Marktwert')}:</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{fCur(stats.actual, baseCurrency)}</span>
                        </div>
                    </div>
                    <div className={`mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 flex justify-between font-bold text-xs ${isPos ? 'text-indigo-600 dark:text-indigo-400' : 'text-orange-600 dark:text-orange-400'}`}>
                        <span>{safeT(t, 'labelResult', 'Ergebnis:')} {isPos ? '+' : ''}{fCur(totalProfit, baseCurrency)}</span>
                        <span>{isPos ? '+' : ''}{roi.toFixed(1)}%</span>
                    </div>
                </div>
            );
        })}
      </div>

      {ReportSvgCharts.DivergingBarSvg && positionRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 mb-6 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleDivergingRoiChart', 'Gewinner vs. Verlierer (ROI %)')}>
          <h3 className="font-bold text-sm sm:text-base mb-2 text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Icon name="BarChart2" size={16} className="text-blue-500" />
            <span>{safeT(t, 'titleDivergingRoiChart', 'Gewinner vs. Verlierer (ROI %)')}</span>
          </h3>
          <ReportSvgCharts.DivergingBarSvg
            title={safeT(t, 'titleDivergingRoiChart', 'Gewinner vs. Verlierer (ROI %)')}
            items={positionRows.map(p => ({ label: p.name, value: Number(p.roi || 0) }))}
            maxRows={10}
            suffix="%"
          />
        </div>
      )}

      {/* Diagramme */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8 mb-6 sm:mb-8">
         
         <div 
            className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
            data-pdf-title={safeT(t, 'titleDevStocksPdf', 'Performance Aktien Portfolio')}
         >
             <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                 <Icon name="TrendingUp" className="text-blue-500" /> {safeT(t, 'titleDevStocksChart', 'Entwicklung Aktien')}
             </h3>
             <div style={{ width: '100%', height: '300px' }}>
                 <UniversalChart 
                     engine={activeChartEngine}
                     type="line"
                     labels={chartLabels}
                     datasets={[
                         {
                             name: safeT(t, 'labelInvestedHeader', 'Investiert'),
                             data: monthlyDataPoints.map(d => d.stocks.invested),
                             backgroundColor: '#475569', 
                             valueFormatter: fCur
                         },
                         {
                             name: safeT(t, 'labelMarketValueHeader', 'Marktwert'),
                             data: monthlyDataPoints.map(d => d.stocks.actual),
                             backgroundColor: '#10b981', 
                             valueFormatter: fCur
                         },
                         {
                             name: safeT(t, 'labelTotalReturn', 'Total Return'),
                             data: monthlyDataPoints.map(d => d.stocks.actual + d.stocks.yields),
                             backgroundColor: '#6366f1',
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
            className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
            data-pdf-title={safeT(t, 'titleDevFundsManagedPdf', 'Performance Fonds & Managed Accounts')}
         >
             <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                 <Icon name="PieChart" className="text-indigo-500" /> {safeT(t, 'titleDevFundsManagedChart', 'Entwicklung Fonds & Managed Accounts')}
             </h3>
             <div style={{ width: '100%', height: '300px' }}>
                 <UniversalChart 
                     engine={activeChartEngine}
                     type="line"
                     labels={chartLabels}
                     datasets={[
                         {
                             name: safeT(t, 'colFundsVal', 'Fonds Wert'),
                             data: monthlyDataPoints.map(d => d.funds.actual),
                             backgroundColor: '#0ea5e9', 
                             valueFormatter: fCur
                         },
                         {
                             name: safeT(t, 'labelManagedValue', 'Verwaltet Wert'),
                             data: monthlyDataPoints.map(d => d.managed.actual),
                             backgroundColor: '#8b5cf6', 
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

      </div>

      {/* Einzelpositionen & Monatliche Historie */}
      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
         <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex flex-wrap justify-between items-center gap-3">
             <div className="font-bold text-gray-700 dark:text-gray-300">
                 {activeTableTab === 'positions'
                   ? `${safeT(t, 'titleSecPositionsRanking', 'Einzelpositionen (Performance-Ranking)')} (${positionRows.length})`
                   : safeT(t, 'titleMonthlySecuritiesHistory', 'Monatliche Wertschriften-Historie & Performance')}
             </div>
             <div className="print-hide flex gap-1.5">
                 <button
                   type="button"
                   onClick={() => setActiveTableTab('positions')}
                   className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${activeTableTab === 'positions' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-gray-400'}`}
                 >
                   {safeT(t, 'tabPositionsRanking', 'Einzelpositionen')}
                 </button>
                 <button
                   type="button"
                   onClick={() => setActiveTableTab('history')}
                   className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${activeTableTab === 'history' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-gray-400'}`}
                 >
                   {safeT(t, 'btnMonthlyDetail', 'Monatshistorie')}
                 </button>
             </div>
         </div>

         {activeTableTab === 'positions' ? (
           <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
             <table className="w-full text-sm text-left relative">
               <thead className="text-xs text-gray-500 uppercase bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm">
                 <tr>
                   <th className="px-4 sm:px-6 py-3.5">{safeT(t, 'colSecurityAsset', 'Wertpapier / Position')}</th>
                   <th className="px-3 py-3.5 text-center">{safeT(t, 'assetClass', 'Klasse')}</th>
                   <th className="px-4 py-3.5 text-right">{safeT(t, 'labelInvestedHeader', 'Investiert')}</th>
                   <th className="px-4 py-3.5 text-right">{safeT(t, 'labelMarketValueHeader', 'Marktwert')}</th>
                   <th className="px-3 py-3.5 text-right">{safeT(t, 'lblAttrPrice', 'Kurseffekt')}</th>
                   <th className="px-3 py-3.5 text-right">{safeT(t, 'lblAttrFxShort', 'FX-Effekt')}</th>
                   <th className="px-3 py-3.5 text-right">{safeT(t, 'labelDividends', 'Dividenden')}</th>
                   <th className="px-3 py-3.5 text-right">XIRR p.a.</th>
                   <th className="px-4 sm:px-6 py-3.5 text-right">{safeT(t, 'labelTotalReturn', 'Total Return')}</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-gray-100 dark:divide-slate-800 font-mono">
                 {positionRows.map((p) => {
                   const m = perfMetrics.byAssetId?.[p.id] || null;
                   const pEff = m ? m.priceEffectBase : p.priceProfit;
                   const fxEff = m ? m.fxEffectBase : 0;
                   const xirr = m ? m.xirrPct : null;
                   return (
                   <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                     <td className="px-4 sm:px-6 py-3 font-sans font-bold text-slate-800 dark:text-slate-200">
                       <div className="flex items-center gap-2">
                         <span className="truncate max-w-[220px]" title={p.name}>{p.name}</span>
                         {p.ticker && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">{p.ticker}</span>}
                         {m?.isForeignCurrency && <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">{p.currency}</span>}
                       </div>
                     </td>
                     <td className="px-3 py-3 text-center font-sans">
                       <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-gray-100 dark:bg-slate-800 text-gray-500">{p.assetClass}</span>
                     </td>
                     <td className="px-4 py-3 text-right text-slate-500">{fCur(p.invested, baseCurrency)}</td>
                     <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white">{fCur(p.actual, baseCurrency)}</td>
                     <td className={`px-3 py-3 text-right whitespace-nowrap ${pEff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                       {pEff > 0 ? '+' : ''}{fCur(pEff, baseCurrency)}
                     </td>
                     <td className={`px-3 py-3 text-right whitespace-nowrap ${!m?.isForeignCurrency ? 'text-gray-400' : (fxEff >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400')}`}>
                       {m?.isForeignCurrency ? `${fxEff > 0 ? '+' : ''}${fCur(fxEff, baseCurrency)}` : '—'}
                     </td>
                     <td className="px-3 py-3 text-right text-blue-600 dark:text-blue-400 whitespace-nowrap">+{fCur(p.yields, baseCurrency)}</td>
                     <td className={`px-3 py-3 text-right font-bold whitespace-nowrap ${xirr === null ? 'text-gray-400' : (xirr >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}`}>
                       {xirr !== null ? `${xirr > 0 ? '+' : ''}${xirr.toFixed(1)}%` : '—'}
                     </td>
                     <td className={`px-4 sm:px-6 py-3 text-right font-bold whitespace-nowrap ${p.totalProfit >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-orange-600'}`}>
                       {p.totalProfit > 0 ? '+' : ''}{fCur(p.totalProfit, baseCurrency)} <span className="text-[11px] opacity-80">({p.roi > 0 ? '+' : ''}{p.roi.toFixed(1)}%)</span>
                     </td>
                   </tr>
                   );
                 })}
               </tbody>
             </table>
           </div>
         ) : (
         <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
            <table className="w-full text-sm text-left relative">
               <thead className="text-xs text-gray-500 uppercase bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm">
                  <tr>
                     <th className="px-6 py-4">{safeT(t, 'colMonth', 'Monat')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colStocksInv', 'Aktien Inv.')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colStocksVal', 'Aktien Wert')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colFundsInv', 'Fonds Inv.')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colFundsVal', 'Fonds Wert')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colManagedInv', 'Verwaltet Inv.')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colManagedVal', 'Verwaltet Wert')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colTotalInvested', 'Total Inv.')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'colTotalValue', 'Total Wert')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'labelPriceProfit', 'Kursgewinn')}</th>
                     <th className="px-4 py-4 text-right">{safeT(t, 'labelDividends', 'Dividenden')}</th>
                     <th className="px-6 py-4 text-right">{safeT(t, 'labelTotalReturn', 'Total Return')}</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                  {monthlyDataPoints.slice().reverse().map((d, i) => {
                      const dateObj = parseIsoLocal(d.dateStr);
                      const displayDate = dateObj.toLocaleDateString(locale, { month: 'short', year: 'numeric' });

                      return (
                          <tr key={i} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                              <td className="px-6 py-3 font-bold text-slate-800 dark:text-slate-200 bg-gray-50/20 dark:bg-slate-900/10 whitespace-nowrap">
                                  {displayDate}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-slate-400">{fCur(d.stocks.invested, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">{fCur(d.stocks.actual, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono text-slate-400">{fCur(d.funds.invested, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">{fCur(d.funds.actual, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono text-slate-400">{fCur(d.managed.invested, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300">{fCur(d.managed.actual, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono text-slate-500">{fCur(d.total.invested, baseCurrency)}</td>
                              <td className="px-4 py-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">{fCur(d.total.actual, baseCurrency)}</td>
                              <td className={`px-4 py-3 text-right font-mono whitespace-nowrap ${d.total.priceProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600'}`}>
                                 {d.total.priceProfit > 0 ? '+' : ''}{fCur(d.total.priceProfit, baseCurrency)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-blue-600 dark:text-blue-400 whitespace-nowrap">+{fCur(d.total.yields, baseCurrency)}</td>
                              <td className={`px-6 py-3 text-right font-bold whitespace-nowrap ${d.total.profit >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-orange-600'}`}>
                                 {d.total.roi > 0 ? '+' : ''}{d.total.roi.toFixed(2)} %
                              </td>
                          </tr>
                      );
                  })}
               </tbody>
            </table>
         </div>
         )}
      </div>
    </div>
  );
};

module.exports = SecuritiesPerformanceReport;