const React = require('react');
const { useEffect, useRef, useState, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const ReportHeader = safeRequire('../ReportHeader.jsx') || window.ReportHeader || (() => <div>Header</div>);
const Icon = safeRequire('../Icons.jsx') || window.Icon || (({name}) => <span className="text-xs">[{name}]</span>);
const { getAssetValueAtDate, generateMonthEnds } = safeRequire('../../data/DataEngine.jsx') || window.DataEngine || {};
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center text-gray-500">UniversalChart fehlt</div>);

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

const LiquidityReport = ({ data, activeAssets, dateRange, isTreeVisible, setIsTreeVisible, fCur, t }) => {
  const reportRef = useRef(null);
  const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const locale = getActiveLocale(data);
  const targetDate = dateRange?.to || getLocalTodayStr();

  const [viewTab, setViewTab] = useState('overview');

  const {
      liquidAssets, illiquidAssets, liquidTotal, illiquidTotal, pureCashTotal,
      catCash, catSecurities, catPension, catRealEstate, grandTotal,
      liquidPercent, illiquidPercent, cashPercentOfLiquid
  } = useMemo(() => {
      let lTot = 0, ilTot = 0, pCashTot = 0;
      let cCash = 0, cSec = 0, cPen = 0, cRE = 0;
      const lAssets = [];
      const ilAssets = [];
      const safeAssets = activeAssets || [];

      const isAssetTrulyIlliquid = (a) => {
        const ac = (a.assetClass || '').toLowerCase();
        const nm = (a.name || '').toLowerCase();
        const is3b = nm.includes('3b') || ac.includes('3b');
        const isLockedPension = !is3b && (ac.includes('pension') || nm.includes('3a') || nm.includes('pensionskasse') || nm.includes('bvg'));
        if (['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'realestate', 'mortgage'].includes(ac) || isLockedPension) {
          return true;
        }
        return false;
      };

      safeAssets.forEach(a => {
        const val = getAssetValueAtDate(a, targetDate, safeAssets, baseCurrency);
        if (val === 0) return;

        const ac = (a.assetClass || 'cash').toLowerCase();
        const forcedIlliquid = isAssetTrulyIlliquid(a);
        const isLiquid = forcedIlliquid ? false : (a.isLiquid !== undefined ? Boolean(a.isLiquid) : !['stock', 'fund', 'managed_fund', 'crypto'].includes(ac));
        
        if (ac === 'cash' || ac === 'credit_card') { cCash += val; pCashTot += val; }
        else if (['stock', 'fund', 'crypto', 'managed_fund'].includes(ac)) cSec += val;
        else if (ac.includes('pension')) cPen += val;
        else if (['realestate', 'mortgage'].includes(ac)) cRE += val;

        if (isLiquid) {
          lTot += val;
          lAssets.push({ name: a.name, val, class: a.assetClass });
        } else {
          ilTot += val;
          ilAssets.push({ name: a.name, val, class: a.assetClass });
        }
      });

      const gTot = lTot + ilTot;
      return {
          liquidAssets: lAssets,
          illiquidAssets: ilAssets,
          liquidTotal: lTot,
          illiquidTotal: ilTot,
          pureCashTotal: pCashTot,
          catCash: cCash,
          catSecurities: cSec,
          catPension: cPen,
          catRealEstate: cRE,
          grandTotal: gTot,
          liquidPercent: gTot > 0 ? (lTot / gTot) * 100 : 0,
          illiquidPercent: gTot > 0 ? (ilTot / gTot) * 100 : 0,
          cashPercentOfLiquid: lTot > 0 ? (pCashTot / lTot) * 100 : 0
      };
  }, [activeAssets, targetDate, baseCurrency]);

  const { historyLabels, historyHardCash, historyLiquid, historyIlliquid } = useMemo(() => {
      const fromDate = dateRange?.from || `${parseIsoLocal(targetDate).getFullYear() - 1}-01-01`;
      let dates = generateMonthEnds ? generateMonthEnds(fromDate, targetDate) : [];
      if (!dates.includes(targetDate)) dates.push(targetDate);
      dates = [...new Set(dates)].sort();

      const safeAssets = activeAssets || [];
      const hardCashArr = [];
      const liquidArr = [];
      const illiquidArr = [];

      dates.forEach(d => {
          let dHard = 0;
          let dLiq = 0;
          let dIlliq = 0;

          safeAssets.forEach(a => {
              const val = getAssetValueAtDate(a, d, safeAssets, baseCurrency);
              if (val === 0) return;

              const ac = (a.assetClass || 'cash').toLowerCase();
              const isLockedClass = ['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'realestate', 'mortgage'].includes(ac);
              const isLiquid = isLockedClass ? false : (a.isLiquid !== undefined ? Boolean(a.isLiquid) : !['stock', 'fund', 'managed_fund', 'crypto'].includes(ac));

              if (ac === 'cash' || ac === 'credit_card') dHard += val;
              if (isLiquid) dLiq += val;
              else dIlliq += val;
          });

          hardCashArr.push(dHard);
          liquidArr.push(dLiq);
          illiquidArr.push(dIlliq);
      });

      const labels = dates.map(d => {
          const parts = d.split('-');
          return `${parts[2]}.${parts[1]}.${parts[0].slice(-2)}`;
      });

      return {
          historyLabels: labels,
          historyHardCash: hardCashArr,
          historyLiquid: liquidArr,
          historyIlliquid: illiquidArr
      };
  }, [activeAssets, dateRange, targetDate, baseCurrency]);

  const labelLiquid = safeT(t, 'labelAvailable', 'Verfügbar (Liquide)');
  const labelIlliquid = safeT(t, 'labelTiedUp', 'Gebunden (Illiquide)');
  const labelHard = safeT(t, 'labelHardLiquidity', 'Harte Liquidität (Cash)');

  useEffect(() => {
    const buildReportData = async () => {
        const tableHeaders = [
          safeT(t, 'labelLiqType', 'Liquiditäts-Typ'), 
          safeT(t, 'name', 'Anlage / Asset'),
          safeT(t, 'amount', 'Betrag')
        ];
        
        const tableBody = [];
        liquidAssets.sort((a,b) => b.val - a.val).forEach(a => { 
            tableBody.push([labelLiquid, a.name, fCur(a.val)]); 
        });
        
        illiquidAssets.sort((a,b) => b.val - a.val).forEach(a => { 
            tableBody.push([labelIlliquid, a.name, fCur(a.val)]); 
        });

        const kpis = [
            { label: safeT(t, 'totalWealth', 'Gesamtkapital'), value: fCur(grandTotal), sub: `${safeT(t, 'statusAsOf', 'Stichtag:')} ${formatIsoDate(targetDate, locale)}`, color: '#3b82f6' },
            { label: labelLiquid, value: fCur(liquidTotal), sub: safeT(t, 'descSharePercent', '{pct}% Anteil').replace('{pct}', liquidPercent.toFixed(1)), color: '#0ea5e9' },
            { label: labelIlliquid, value: fCur(illiquidTotal), sub: safeT(t, 'descSharePercent', '{pct}% Anteil').replace('{pct}', illiquidPercent.toFixed(1)), color: '#f59e0b' },
            { label: safeT(t, 'labelHardLiquidity', 'Harte Liquidität'), value: fCur(pureCashTotal), sub: `${cashPercentOfLiquid.toFixed(0)}${safeT(t, 'labelPctOfLiq', '% d. Liq.')}`, color: '#10b981' }
        ];

        let chartsData = [];
        if (PdfToolkit && typeof PdfToolkit.captureCharts === 'function') {
             chartsData = await PdfToolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
        }

        return { chartsData, tableHeaders, tableBody, kpis };
    };

    const handlePdfExport = async () => {
      try {
        if (!PdfToolkit) return;
        const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
        const subtitleText = `${safeT(t, 'repLiqSubTied', 'Verfügbare vs. gebundene Mittel per')} ${formatIsoDate(targetDate, locale)}`;

        await PdfToolkit.exportReport({
          title: safeT(t, 'repLiqTitle', 'Liquiditätsrisiko'),
          subtitle: subtitleText,
          tableHeaders,
          tableBody,
          colWidthsPct: [0.26, 0.50, 0.24],
          colAligns: ['left', 'left', 'right'],
          kpis,
          chartsData,
          data
        });
      } catch (err) {
        console.error("[FinBundle Pro] PDF Export Error im LiquidityReport:", err);
      }
    };

    const handleBatchExport = (e) => {
        const exportPromise = new Promise(async (resolve) => {
            try {
                const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
                const subtitleText = `${safeT(t, 'repLiqSubTied', 'Verfügbare vs. gebundene Mittel per')} ${formatIsoDate(targetDate, locale)}`;

                resolve({
                    order: 3, 
                    title: safeT(t, 'repLiqTitle', 'Liquiditätsrisiko'),
                    subtitle: subtitleText,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.26, 0.50, 0.24],
                    colAligns: ['left', 'left', 'right'],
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
  }, [liquidAssets, illiquidAssets, grandTotal, fCur, t, targetDate, labelLiquid, labelIlliquid, data, liquidPercent, illiquidPercent, pureCashTotal, cashPercentOfLiquid]);

  const renderMiniBar = (value, max, colorClass) => {
      const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
      return (
          <div className="w-24 h-1.5 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden flex-shrink-0 mt-1">
              <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }}></div>
          </div>
      );
  };

  if (grandTotal === 0) {
    return (
      <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12 relative">
        <div className="bg-gray-50 dark:bg-slate-900 border-2 border-dashed border-gray-300 dark:border-slate-700 rounded-xl p-10 text-center text-gray-500">
          <Icon name="Inbox" size={32} className="mx-auto mb-3 opacity-50"/>
          <p>{safeT(t, 'noAssetsFoundDate', 'Keine Vermögenswerte zum gewählten Stichtag gefunden.')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12 relative" ref={reportRef}>
      
      <div className="pdf-combined-export-block w-full bg-white dark:bg-transparent">
          
          <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-5 mb-5 sm:mb-8 p-1">
             <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-blue-500 overflow-hidden">
                <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                    <Icon name="PieChart" size={14} className="text-blue-500"/>
                    <span>{safeT(t, 'totalWealth', 'Gesamtkapital')}</span>
                </div>
                <div className="w-full" style={{ containerType: 'inline-size' }}>
                    <div className="font-black text-slate-900 dark:text-white whitespace-nowrap overflow-hidden text-ellipsis pb-1" style={{ fontSize: 'clamp(1.125rem, 12cqw, 1.875rem)' }} title={fCur(grandTotal)}>
                        <span>{fCur(grandTotal)}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-400 mt-1 flex gap-1">
                    <span>{safeT(t, 'statusAsOf', 'Stichtag:')}</span> 
                    <span>{formatIsoDate(targetDate, locale)}</span>
                </div>
             </div>

             <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-sky-500 overflow-hidden">
                <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Icon name="Droplet" size={14} className="text-sky-500"/>
                      <span>{labelLiquid}</span>
                    </span>
                    <span className="bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 px-2 py-0.5 rounded font-bold text-[10px]">
                      <span>{liquidPercent.toFixed(1)}%</span>
                    </span>
                </div>
                <div className="w-full" style={{ containerType: 'inline-size' }}>
                    <div className="font-black text-slate-900 dark:text-white whitespace-nowrap overflow-hidden text-ellipsis pb-1" style={{ fontSize: 'clamp(1.125rem, 12cqw, 1.875rem)' }} title={fCur(liquidTotal)}>
                        <span>{fCur(liquidTotal)}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-400 mt-1">
                    <span>{safeT(t, 'descLiquidFunds', 'Flexibel abrufbares Vermögen')}</span>
                </div>
             </div>

             <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-amber-500 overflow-hidden">
                <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Icon name="Lock" size={14} className="text-amber-500"/>
                      <span>{labelIlliquid}</span>
                    </span>
                    <span className="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-500 px-2 py-0.5 rounded font-bold text-[10px]">
                      <span>{illiquidPercent.toFixed(1)}%</span>
                    </span>
                </div>
                <div className="w-full" style={{ containerType: 'inline-size' }}>
                    <div className="font-black text-slate-900 dark:text-white whitespace-nowrap overflow-hidden text-ellipsis pb-1" style={{ fontSize: 'clamp(1.125rem, 12cqw, 1.875rem)' }} title={fCur(illiquidTotal)}>
                        <span>{fCur(illiquidTotal)}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-400 mt-1">
                    <span>{safeT(t, 'descIlliquidFunds', 'Langfristig gebundenes Kapital')}</span>
                </div>
             </div>

             <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-emerald-500 overflow-hidden">
                <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Icon name="DollarSign" size={14} className="text-emerald-500"/>
                      <span>{safeT(t, 'labelHardLiquidity', 'Harte Liquidität')}</span>
                    </span>
                    <span className="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded font-bold text-[10px] flex gap-0.5">
                      <span>{cashPercentOfLiquid.toFixed(0)}</span>
                      <span>{safeT(t, 'labelPctOfLiq', '% d. Liq.')}</span>
                    </span>
                </div>
                <div className="w-full" style={{ containerType: 'inline-size' }}>
                    <div className="font-black text-slate-900 dark:text-white whitespace-nowrap overflow-hidden text-ellipsis pb-1" style={{ fontSize: 'clamp(1.125rem, 12cqw, 1.875rem)' }} title={fCur(pureCashTotal)}>
                        <span>{fCur(pureCashTotal)}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-400 mt-1">
                    <span>{(() => {
                      const items = [...(data?.budget?.expenses || []), ...(data?.budget?.subscriptions || [])];
                      const mOut = items.reduce((s, it) => {
                        const amt = Number(it.amount || 0);
                        const f = String(it.frequency || 'monthly').toLowerCase();
                        if (f === 'yearly' || f === 'jährlich') return s + amt / 12;
                        if (f === 'semi-annually' || f === 'halbjährlich') return s + amt / 6;
                        if (f === 'quarterly' || f === 'vierteljährlich') return s + amt / 3;
                        return s + amt;
                      }, 0);
                      if (mOut > 0 && pureCashTotal > 0) {
                        const monthsCovered = (pureCashTotal / mOut).toFixed(1);
                        return `${safeT(t, 'labelRunwayPrefix', 'Notgroschen')}: ~${monthsCovered} ${safeT(t, 'labelMonths', 'Monate')}`;
                      }
                      return safeT(t, 'descCashFunds', 'Sofort verfügbare Geldmittel');
                    })()}</span>
                </div>
             </div>
          </div>

          {(() => {
            if (!ReportSvgCharts.SemiGaugeSvg) return null;
            const bItems = [...(data?.budget?.expenses || []), ...(data?.budget?.subscriptions || [])];
            const mBurn = bItems.reduce((s, it) => {
              const amt = Number(it.amount || 0);
              const f = String(it.frequency || 'monthly').toLowerCase();
              if (f === 'yearly' || f === 'jährlich') return s + amt / 12;
              if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return s + amt / 6;
              if (f === 'quarterly' || f === 'vierteljährlich') return s + amt / 3;
              if (f === 'weekly' || f === 'wöchentlich') return s + (amt * 52) / 12;
              if (f === 'bi-weekly' || f === 'zweiwöchentlich') return s + (amt * 26) / 12;
              return s + amt;
            }, 0);
            const hasBurn = mBurn > 0 && pureCashTotal > 0;
            const runwayMonths = hasBurn ? (pureCashTotal / mBurn) : 0;
            const gaugeVal = hasBurn ? Math.min(12, runwayMonths) : cashPercentOfLiquid;
            const gaugeMax = hasBurn ? 12 : 100;
            const isPriv = typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode);
            const gAccent = hasBurn
              ? (runwayMonths >= 6 ? '#10b981' : (runwayMonths >= 3 ? '#f59e0b' : '#ef4444'))
              : '#2563eb';
            return (
              <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 mb-6 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleRunwayGauge', 'Liquiditäts- & Notgroschen-Runway')}>
                <div className="flex flex-col md:flex-row items-center gap-4">
                  <div className="w-full md:w-1/2">
                    <ReportSvgCharts.SemiGaugeSvg
                      title={hasBurn ? safeT(t, 'titleRunwayGauge', 'Notgroschen-Runway (Ziel: 6–12 Monate)') : safeT(t, 'labelCashShareLiquid', 'Cash-Anteil an liquider Reserve')}
                      value={gaugeVal}
                      min={0}
                      max={gaugeMax}
                      centerValue={hasBurn ? `${runwayMonths.toFixed(1)} M` : `${Number(cashPercentOfLiquid || 0).toFixed(0)}%`}
                      centerSub={hasBurn ? (runwayMonths >= 6 ? safeT(t, 'labelRunwaySolid', 'Komfortabler Puffer') : (runwayMonths >= 3 ? safeT(t, 'labelRunwayOk', 'Solide Basis') : safeT(t, 'labelRunwayLow', 'Aufstocken prüfen'))) : safeT(t, 'labelHardLiquidity', 'Harte Liquidität')}
                      accentColor={gAccent}
                      zones={hasBurn
                        ? [{ upToPct: 25, color: '#ef4444' }, { upToPct: 50, color: '#f59e0b' }, { upToPct: 100, color: '#10b981' }]
                        : [{ upToPct: 20, color: '#f59e0b' }, { upToPct: 60, color: '#2563eb' }, { upToPct: 100, color: '#10b981' }]}
                      ticks={hasBurn
                        ? [{ pct: 0, label: '0M' }, { pct: 25, label: '3M' }, { pct: 50, label: '6M' }, { pct: 100, label: '12M+' }]
                        : [{ pct: 0, label: '0%' }, { pct: 50, label: '50%' }, { pct: 100, label: '100%' }]}
                      height={186}
                    />
                  </div>
                  <div className="w-full md:w-1/2 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                    <h4 className="font-black text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <Icon name="Droplet" size={15} className="text-blue-600 dark:text-blue-400" />
                      <span>{safeT(t, 'titleRunwayGaugeCard', 'Liquiditäts-Check (Vektor-Gauge)')}</span>
                    </h4>
                    <p className="leading-relaxed">
                      {hasBurn
                        ? safeT(t, 'descRunwayGauge', 'Zeigt, wie viele Monate deine sofort verfügbaren Bar-/Kontomittel deine geplanten Budgetausgaben decken.')
                        : safeT(t, 'descRunwayGaugeNoBudget', 'Hinterlege Budget-Ausgaben für die exakte Runway-Berechnung in Monaten. Aktuell wird der Cash-Anteil an der liquiden Reserve gezeigt.')}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px]">
                      <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-slate-800">Cash: <strong>{fCur(pureCashTotal)}</strong></span>
                      {hasBurn && <span className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-slate-800">{safeT(t, 'colMonthlyNorm', 'Pro Monat')}: <strong>{isPriv ? '••••' : fCur(mBurn)}</strong></span>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-8 mb-6 sm:mb-10">
            
            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleStructureOverview', 'Struktur-Übersicht')}>
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                    <Icon name="PieChart" className="text-indigo-500"/> <span>{safeT(t, 'titleStructureOverview', 'Struktur-Übersicht')}</span>
                </h3>
                <div style={{ width: '100%', height: '320px' }}>
                  <UniversalChart
                    engine={activeChartEngine}
                    type="doughnut"
                    height="100%"
                    labels={[labelLiquid, labelIlliquid]}
                    datasets={[{
                      data: [liquidTotal, illiquidTotal],
                      backgroundColor: ['#0ea5e9', '#f59e0b'],
                      valueFormatter: fCur 
                    }]}
                      options={{
                            legend: { type: 'scroll', bottom: 0, itemGap: 12, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
                            series: [{ center: ['50%', '43%'], radius: ['38%', '66%'] }]
                        }}
                    />
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block" data-pdf-title={safeT(t, 'titleLiqHistory', 'Historischer Liquiditätsverlauf')}>
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                    <Icon name="TrendingUp" className="text-blue-500"/> <span>{safeT(t, 'titleLiqHistory', 'Historischer Liquiditätsverlauf')}</span>
                </h3>
                <div style={{ width: '100%', height: '320px' }}>
                  <UniversalChart
                    engine={activeChartEngine}
                    type="line"
                    height="100%"
                    labels={historyLabels}
                    datasets={[
                      {
                        label: labelHard,
                        data: historyHardCash,
                        backgroundColor: '#10b981',
                        valueFormatter: fCur
                      },
                      {
                        label: labelLiquid,
                        data: historyLiquid,
                        backgroundColor: '#0ea5e9',
                        valueFormatter: fCur
                      },
                      {
                        label: labelIlliquid,
                        data: historyIlliquid,
                        backgroundColor: '#f59e0b',
                        valueFormatter: fCur
                      }
                    ]}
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
      </div>

      <h3 className="font-bold text-lg mb-4 text-slate-800 dark:text-slate-200">
          {safeT(t, 'labelBreakdownDetails', 'Detaillierte Aufschlüsselung')}
      </h3>

      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden mb-10">
         <div className="flex border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 p-2 gap-2">
             <button onClick={() => setViewTab('overview')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${viewTab === 'overview' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>{safeT(t, 'tabTopPositions', 'Top Positionen')}</button>
             <button onClick={() => setViewTab('details')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${viewTab === 'details' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}>{safeT(t, 'tabAllAssets', 'Alle Assets anzeigen')}</button>
         </div>

         <div className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div>
                    <h4 className="font-extrabold text-lg text-gray-800 dark:text-gray-100 flex items-center gap-3 border-b border-gray-100 dark:border-slate-800 pb-3 mb-4">
                        <div className="p-2 bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-400 rounded-lg">
                            <Icon name="Droplet" size={18}/> 
                        </div>
                        {labelLiquid}
                    </h4>
                    <ul className="space-y-1">
                        {liquidAssets.sort((a,b) => b.val - a.val).slice(0, viewTab === 'overview' ? 5 : 999).map((item, idx) => (
                            <li key={idx} className="flex justify-between items-center group/item p-2 hover:bg-gray-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors">
                                <div className="truncate pr-4 flex-1">
                                    <div className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-gray-300 dark:bg-slate-600 group-hover/item:bg-sky-400 transition-colors"></span>
                                        <span>{item.name}</span>
                                    </div>
                                    <div className="ml-3.5">
                                        {renderMiniBar(item.val, liquidAssets[0]?.val || 1, 'bg-sky-500')}
                                    </div>
                                </div>
                                <div className="text-sm font-black font-mono text-slate-900 dark:text-white shrink-0"><span>{fCur(item.val)}</span></div>
                            </li>
                        ))}
                        {viewTab === 'overview' && liquidAssets.length > 5 && (
                            <div className="text-xs text-center text-gray-400 pt-3 pb-1 italic font-medium flex justify-center gap-1">
                                <span>{safeT(t, 'textAnd', '... und')}</span> 
                                <span>{liquidAssets.length - 5}</span> 
                                <span>{safeT(t, 'textMore', 'weitere')}</span>
                            </div>
                        )}
                    </ul>
                </div>

                <div>
                    <h4 className="font-extrabold text-lg text-gray-800 dark:text-gray-100 flex items-center gap-3 border-b border-gray-100 dark:border-slate-800 pb-3 mb-4">
                        <div className="p-2 bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-500 rounded-lg">
                            <Icon name="Lock" size={18}/> 
                        </div>
                        {labelIlliquid}
                    </h4>
                    <ul className="space-y-1">
                        {illiquidAssets.sort((a,b) => b.val - a.val).slice(0, viewTab === 'overview' ? 5 : 999).map((item, idx) => (
                            <li key={idx} className="flex justify-between items-center group/item p-2 hover:bg-gray-50 dark:hover:bg-slate-800/50 rounded-lg transition-colors">
                                <div className="truncate pr-4 flex-1">
                                    <div className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate flex items-center gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-gray-300 dark:bg-slate-600 group-hover/item:bg-amber-400 transition-colors"></span>
                                        <span>{item.name}</span>
                                    </div>
                                    <div className="ml-3.5">
                                        {renderMiniBar(item.val, illiquidAssets[0]?.val || 1, 'bg-amber-500')}
                                    </div>
                                </div>
                                <div className="text-sm font-black font-mono text-slate-900 dark:text-white shrink-0"><span>{fCur(item.val)}</span></div>
                            </li>
                        ))}
                        {viewTab === 'overview' && illiquidAssets.length > 5 && (
                            <div className="text-xs text-center text-gray-400 pt-3 pb-1 italic font-medium flex justify-center gap-1">
                                <span>{safeT(t, 'textAnd', '... und')}</span> 
                                <span>{illiquidAssets.length - 5}</span> 
                                <span>{safeT(t, 'textMore', 'weitere')}</span>
                            </div>
                        )}
                    </ul>
                </div>
            </div>
         </div>
      </div>
    </div>
  );
};

module.exports = LiquidityReport;