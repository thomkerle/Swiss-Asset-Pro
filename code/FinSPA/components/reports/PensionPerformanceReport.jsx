const React = require('react');
const { useState, useEffect, useRef, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('../Icons.jsx') || (({name}) => <span>[{name}]</span>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || window.__FinSPAModules?.['data/DataEngine.jsx']?.exports || {};

const { getAssetValueAtDate = () => 0, generateMonthEnds = (s,e) => [s,e] } = DataEngine;

const ReportHeader = safeRequire('../ReportHeader.jsx') || (({title, subtitle}) => <div className="mb-8 border-b pb-4"><h2 className="text-3xl font-extrabold">{title}</h2><p>{subtitle}</p></div>);
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center">Chart fehlt</div>);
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
  const l = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  return ({ de: 'de-CH', en: 'en-US', fr: 'fr-CH', it: 'it-CH' }[l] || 'de-CH');
};
const formatIsoDate = (isoStr, locale = 'de-CH') => {
  if (!isoStr || isoStr === '-') return '-';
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

// Offizielle Schweizer Säule-3a-Höchstabzüge (BSV / ESTV, inkl. Erhöhung per 01.01.2027)
const PILLAR_3A_BSV_TABLE = [
  { fromYear: 2027, small: 7373, large: 36864 },
  { fromYear: 2025, small: 7258, large: 36288 },
  { fromYear: 2023, small: 7056, large: 35280 },
  { fromYear: 2021, small: 6883, large: 34416 },
  { fromYear: 2019, small: 6826, large: 34128 },
  { fromYear: 2017, small: 6768, large: 33840 }
];

const getBsvPillar3aBounds = (year) => {
  const y = Number(year) || new Date().getFullYear();
  for (const entry of PILLAR_3A_BSV_TABLE) {
    if (y >= entry.fromYear) return { small: entry.small, large: entry.large };
  }
  return { small: 6768, large: 33840 };
};

const getEffectivePillar3aLimit = (year, employmentStatus, annualNetIncome, settings = {}) => {
  const y = Number(year) || new Date().getFullYear();
  const bounds = getBsvPillar3aBounds(y);
  const yearOverride = Number(settings?.pillar3aLimits?.[y]);
  if (yearOverride > 0) return { limit: yearOverride, smallCap: bounds.small, largeCap: bounds.large, isCustom: true, incomeCapped: false };

  const customOverride = Number(settings?.pillar3aMaxLimit);
  if (customOverride > 0) return { limit: customOverride, smallCap: bounds.small, largeCap: bounds.large, isCustom: true, incomeCapped: false };

  if (employmentStatus === 'self_employed') {
    const inc = Number(annualNetIncome || 0);
    if (inc > 0) {
      const twentyPct = Math.round(inc * 0.20);
      return {
        limit: Math.min(twentyPct, bounds.large),
        smallCap: bounds.small,
        largeCap: bounds.large,
        isCustom: false,
        incomeCapped: twentyPct < bounds.large
      };
    }
    return { limit: bounds.large, smallCap: bounds.small, largeCap: bounds.large, isCustom: false, incomeCapped: false };
  }
  return { limit: bounds.small, smallCap: bounds.small, largeCap: bounds.large, isCustom: false, incomeCapped: false };
};

const PensionPerformanceReport = ({ data, activeAssets, dateRange, isTreeVisible, setIsTreeVisible, updateTreeData, fCur, t }) => {
  const reportRef = useRef(null);
  const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';
  
  const [calcMethod, setCalcMethod] = useState('cumulative');
  const [activeTableTab, setActiveTableTab] = useState('yearly');

  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const locale = getActiveLocale(data);
  const todayStr = dateRange?.to || getLocalTodayStr();
  const currentCalendarYear = parseIsoLocal(todayStr).getFullYear();

  const [employmentStatus, setEmploymentStatus] = useState(() => data?.settings?.employmentStatus || 'employed');
  const [annualNetIncome, setAnnualNetIncome] = useState(() => data?.settings?.annualNetIncome ?? '');

  useEffect(() => {
    if (data?.settings?.employmentStatus) setEmploymentStatus(data.settings.employmentStatus);
  }, [data?.settings?.employmentStatus]);

  useEffect(() => {
    if (data?.settings?.annualNetIncome !== undefined) setAnnualNetIncome(data.settings.annualNetIncome);
  }, [data?.settings?.annualNetIncome]);

  const handleEmploymentStatusChange = (nextStatus) => {
    setEmploymentStatus(nextStatus);
    if (typeof updateTreeData === 'function') {
      updateTreeData({
        settings: {
          ...(data?.settings || {}),
          employmentStatus: nextStatus
        }
      });
    }
  };

  const handleAnnualNetIncomeChange = (valStr) => {
    const parsed = valStr === '' ? '' : Math.max(0, Number(valStr));
    setAnnualNetIncome(parsed);
    if (typeof updateTreeData === 'function') {
      updateTreeData({
        settings: {
          ...(data?.settings || {}),
          annualNetIncome: parsed
        }
      });
    }
  };

  const pillar3aLimitInfo = useMemo(() => {
    return getEffectivePillar3aLimit(currentCalendarYear, employmentStatus, annualNetIncome, data?.settings);
  }, [currentCalendarYear, employmentStatus, annualNetIncome, data?.settings]);

  const maxPillar3aLimit = pillar3aLimitInfo.limit;
  const maxBuyInCapYear = pillar3aLimitInfo.smallCap; // Gesetzliche Nachzahlungs-Obergrenze = kleine 3a (2026: 7'258 / ab 2027: 7'373)

  const pensionClasses = ['pension_cash', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'pension_fund'];
  const pensionAssets = useMemo(() => {
    return (activeAssets || []).filter(a => pensionClasses.includes(a.assetClass));
  }, [activeAssets]);
  
  const pillar2Assets = useMemo(() => pensionAssets.filter(a => a.assetClass === 'pension_cash'), [pensionAssets]);
  const pillar3Assets = useMemo(() => pensionAssets.filter(a => ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'pension_fund'].includes(a.assetClass)), [pensionAssets]);

  const {
    pillar3aNewMoneyYTD,
    remaining3aRoom,
    pct3aUsed,
    gapYearsList,
    totalHistoricalGaps,
    maxBuyInThisYear,
    isOrdinaryFull
  } = useMemo(() => {
      const depositsByYear = {};

      pillar3Assets.forEach(asset => {
          const isForeign = asset.currency && asset.currency !== baseCurrency;
          (asset.bookings || []).forEach(bk => {
              if (bk._isAutoValuation || !bk.date || bk.date.length < 4) return;

              const bType = String(bk.type || '');
              if (bType === 'Split' || bType === 'Wertanpassung') return;
              const sub = String(bk.subCategory || bk.category || '').toLowerCase();
              const comment = String(bk.comment || '').toLowerCase();

              const isInternalShift = 
                  sub.includes('zins') || 
                  sub.includes('dividende') || 
                  sub.includes('umbuchung') || 
                  sub.includes('übertrag') || 
                  sub.includes('transfer');

              if (isInternalShift) return;

              const isRegularDeposit = (bType === 'Einzahlung');
              const isDirectFundDeposit = (bType === 'Kauf') && (
                  sub.includes('direkteinzahlung') || 
                  sub.includes('neugeld') || 
                  sub.includes('einzahlung') ||
                  sub.includes('nachzahlung') ||
                  sub.includes('einkauf') ||
                  comment.includes('#neugeld') ||
                  comment.includes('#nachzahlung')
              );

              if (isRegularDeposit || isDirectFundDeposit) {
                  const yr = Number(bk.date.substring(0, 4));
                  const amt = Number(bk.amount || 0);
                  const rate = isForeign ? (parseFloat(String(bk.bookingExchangeRate || asset.exchangeRate || 1).replace(',', '.')) || 1) : 1;
                  depositsByYear[yr] = (depositsByYear[yr] || 0) + (amt * rate);
              }
          });
      });

      const ytdDeposits = depositsByYear[currentCalendarYear] || 0;
      const remaining = Math.max(0, maxPillar3aLimit - ytdDeposits);
      const pct = maxPillar3aLimit > 0 ? Math.min(100, (ytdDeposits / maxPillar3aLimit) * 100) : 0;

      // Nachträglicher Einkauf (ab Steuerjahr 2026 für Beitragslücken ab 2025, max. 10 Jahre zurück)
      const gaps = [];
      let sumGaps = 0;
      if (currentCalendarYear >= 2026) {
          const firstGapYear = Math.max(2025, currentCalendarYear - 10);
          for (let y = firstGapYear; y < currentCalendarYear; y++) {
              const yrLim = getEffectivePillar3aLimit(y, employmentStatus, annualNetIncome, data?.settings).limit;
              const paid = depositsByYear[y] || 0;
              const gapAmt = Math.max(0, yrLim - paid);
              if (gapAmt > 1) {
                  gaps.push({ year: y, limit: yrLim, paid, gap: gapAmt });
                  sumGaps += gapAmt;
              }
          }
      }

      const maxBuyIn = currentCalendarYear >= 2026 ? Math.min(sumGaps, maxBuyInCapYear) : 0;

      return {
          pillar3aNewMoneyYTD: ytdDeposits,
          remaining3aRoom: remaining,
          pct3aUsed: pct,
          gapYearsList: gaps,
          totalHistoricalGaps: sumGaps,
          maxBuyInThisYear: maxBuyIn,
          isOrdinaryFull: remaining <= 0.01
      };
  }, [pillar3Assets, currentCalendarYear, maxPillar3aLimit, maxBuyInCapYear, employmentStatus, annualNetIncome, data?.settings, baseCurrency]);

  const earliestDate = useMemo(() => {
      if (dateRange?.from) return dateRange.from;
      let minD = getLocalTodayStr();
      pensionAssets.forEach(asset => {
          (asset.balances || []).forEach(b => { if (b.date && b.date < minD) minD = b.date; });
          (asset.bookings || []).forEach(b => { if (b.date && b.date < minD) minD = b.date; });
      });
      return minD;
  }, [dateRange?.from, pensionAssets]);

  const calculateCumulativeStats = (asset, targetDate) => {
      const investedInBase = DataEngine.getInvestedCapitalAtDate ? DataEngine.getInvestedCapitalAtDate(asset, targetDate, activeAssets, baseCurrency) : 0;
      const isForeign = asset.currency && asset.currency !== baseCurrency;
      const fallbackRate = isForeign ? (parseFloat(String(asset.exchangeRate || 1).replace(',', '.')) || 1) : 1;
      
      let yieldsBase = 0;
      (asset.bookings || []).forEach(bk => {
          if (bk._isAutoValuation || bk.type === 'Split') return;
          if (bk.date && bk.date <= targetDate) {
              const bkRate = isForeign
                ? (parseFloat(String(bk.bookingExchangeRate || asset.exchangeRate || 1).replace(',', '.')) || fallbackRate)
                : 1;
              if (bk.type === 'Dividende') yieldsBase += Number(bk.amount || 0) * bkRate;
              if (bk.type === 'Einzahlung' && bk.subCategory === 'Zinsen') yieldsBase += Number(bk.amount || 0) * bkRate;
              if (bk.type === 'Zinszahlung' && Number(bk.amount || 0) > 0) yieldsBase += Number(bk.amount || 0) * bkRate;
          }
      });
      
      return { 
          invested: investedInBase, 
          yields: yieldsBase, 
          delta: investedInBase 
      };
  };

  const calculatePeriodicStats = (asset, startDate, targetDate) => {
      const hasHistoryBeforeStart = (asset.balances || []).some(b => b.date <= startDate) || 
                                    (asset.bookings || []).some(b => b.date <= startDate);
      
      const actualStart = hasHistoryBeforeStart ? (getAssetValueAtDate(asset, startDate, activeAssets, baseCurrency) || 0) : 0;
      const cumStart = calculateCumulativeStats(asset, startDate);
      const cumTarget = calculateCumulativeStats(asset, targetDate);

      return { 
          invested: actualStart + (cumTarget.invested - cumStart.invested), 
          yields: cumTarget.yields - cumStart.yields,
          delta: cumTarget.invested - cumStart.invested 
      };
  };

  const { monthlyDataPoints, currentStats } = useMemo(() => {
      let monthlyDates = generateMonthEnds(earliestDate, todayStr);
      if (!monthlyDates.includes(earliestDate)) monthlyDates.push(earliestDate);
      if (!monthlyDates.includes(todayStr)) monthlyDates.push(todayStr);
      
      monthlyDates = [...new Set(monthlyDates)].sort((a, b) => a.localeCompare(b));

      if (monthlyDates.length < 2) {
          monthlyDates.unshift(subtractMonthsSafe(todayStr, 1));
      }

      let points = monthlyDates.map(targetDate => {
          let p2Invested = 0, p2Actual = 0, p2Yields = 0, p2Delta = 0, p2PriceProfit = 0;
          let p3Invested = 0, p3Actual = 0, p3Yields = 0, p3Delta = 0, p3PriceProfit = 0;

          pillar2Assets.forEach(asset => {
              const stats = calcMethod === 'cumulative' 
                  ? calculateCumulativeStats(asset, targetDate)
                  : calculatePeriodicStats(asset, earliestDate, targetDate);
              const act = getAssetValueAtDate(asset, targetDate, activeAssets, baseCurrency);
              
              let pp = act - stats.invested;
              if (['pension_cash', 'pension_3a_cash', 'pension_3a_managed'].includes(asset.assetClass)) pp -= stats.yields;

              p2Invested += stats.invested;
              p2Yields += stats.yields;
              p2Delta += stats.delta || 0;
              p2Actual += act;
              p2PriceProfit += pp;
          });

          pillar3Assets.forEach(asset => {
              const stats = calcMethod === 'cumulative' 
                  ? calculateCumulativeStats(asset, targetDate)
                  : calculatePeriodicStats(asset, earliestDate, targetDate);
              const act = getAssetValueAtDate(asset, targetDate, activeAssets, baseCurrency);
              
              let pp = act - stats.invested;
              if (['pension_cash', 'pension_3a_cash', 'pension_3a_managed'].includes(asset.assetClass)) pp -= stats.yields;

              p3Invested += stats.invested;
              p3Yields += stats.yields;
              p3Delta += stats.delta || 0;
              p3Actual += act;
              p3PriceProfit += pp;
          });

          const totalInvested = p2Invested + p3Invested;
          const totalActual = p2Actual + p3Actual;
          const totalYields = p2Yields + p3Yields;
          const totalDelta = p2Delta + p3Delta;
          
          const priceProfit = p2PriceProfit + p3PriceProfit;
          const profit = priceProfit + totalYields;

          return {
              dateStr: targetDate,
              p2: { invested: p2Invested, actual: p2Actual, yields: p2Yields, delta: p2Delta },
              p3: { invested: p3Invested, actual: p3Actual, yields: p3Yields, delta: p3Delta },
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
          pension_cash: { invested: 0, actual: 0, yields: 0, delta: 0 },
          pension_3a_cash: { invested: 0, actual: 0, yields: 0, delta: 0 },
          pension_3a_fund: { invested: 0, actual: 0, yields: 0, delta: 0 },
          pension_3a_managed: { invested: 0, actual: 0, yields: 0, delta: 0 },
          pension_fund: { invested: 0, actual: 0, yields: 0, delta: 0 }
      };

      pensionAssets.forEach(asset => {
          const stats = calcMethod === 'cumulative'
              ? calculateCumulativeStats(asset, todayStr)
              : calculatePeriodicStats(asset, earliestDate, todayStr);
          const act = getAssetValueAtDate(asset, todayStr, activeAssets, baseCurrency);
          if (cStats[asset.assetClass]) {
              cStats[asset.assetClass].invested += stats.invested;
              cStats[asset.assetClass].yields += stats.yields;
              cStats[asset.assetClass].delta += stats.delta || 0;
              cStats[asset.assetClass].actual += act;
          }
      });

      return { monthlyDataPoints: points, currentStats: cStats };
  }, [earliestDate, todayStr, pillar2Assets, pillar3Assets, pensionAssets, calcMethod, activeAssets, baseCurrency]);

  const latestData = monthlyDataPoints[monthlyDataPoints.length - 1]?.total || { invested: 0, actual: 0, delta: 0, priceProfit: 0, profit: 0, priceRoi: 0, roi: 0 };
  const latestP3 = monthlyDataPoints[monthlyDataPoints.length - 1]?.p3 || { invested: 0, actual: 0 };
  const latestP2 = monthlyDataPoints[monthlyDataPoints.length - 1]?.p2 || { invested: 0, actual: 0 };

  const yearlyPerformance = useMemo(() => {
      const yearsSet = new Set();
      monthlyDataPoints.forEach(dp => {
          yearsSet.add(dp.dateStr.substring(0, 4));
      });
      const years = Array.from(yearsSet).sort();

      return years.map(yr => {
          const yNum = Number(yr);
          const startD = yNum === Number(years[0]) ? earliestDate : `${yNum - 1}-12-31`;
          const endD = (yr === `${currentCalendarYear}`) ? todayStr : `${yr}-12-31`;

          let startVal = 0;
          let endVal = 0;
          let yearDeposits = 0;
          let yearYields = 0;

          pensionAssets.forEach(a => {
              startVal += getAssetValueAtDate(a, startD, activeAssets, baseCurrency);
              endVal += getAssetValueAtDate(a, endD, activeAssets, baseCurrency);

              (a.bookings || []).forEach(bk => {
                  if (!bk._isAutoValuation && bk.type !== 'Split' && bk.date && bk.date.startsWith(yr)) {
                      const sub = String(bk.subCategory || bk.category || '').toLowerCase();
                      const bType = String(bk.type || '');
                      const isYield = bType === 'Dividende' || sub.includes('zins');
                      
                      const rate = parseFloat(String(bk.bookingExchangeRate || a.exchangeRate || 1).replace(',', '.'));
                      const amt = Number(bk.amount || 0) * rate;

                      if (isYield) {
                          yearYields += amt;
                      } else if (bType === 'Einzahlung' || (bType === 'Kauf' && sub.includes('direkteinzahlung'))) {
                          yearDeposits += amt;
                      } else if (bType === 'Auszahlung') {
                          yearDeposits -= amt;
                      }
                  }
              });
          });

          const netGain = endVal - startVal - yearDeposits;
          const totalAnnualReturn = netGain + yearYields;
          
          const baseCap = startVal + (yearDeposits / 2);
          const annualPerformancePct = baseCap > 0 ? (totalAnnualReturn / baseCap) * 100 : 0;

          return {
              year: yr,
              startVal,
              endVal,
              deposits: yearDeposits,
              yields: yearYields,
              netGain,
              totalAnnualReturn,
              performancePct: annualPerformancePct
          };
      });
  }, [monthlyDataPoints, earliestDate, todayStr, currentCalendarYear, pensionAssets, activeAssets]);



  const repTitle = safeT(t, 'repPensionTitle', "Vorsorge & Pensionskasse");
  const employmentStatusLabel = employmentStatus === 'self_employed'
    ? safeT(t, 'labelSelfEmployedShort', 'Selbstständig (ohne PK)')
    : safeT(t, 'labelEmployedShort', 'Angestellt (mit PK)');
  const repSub = `${safeT(t, 'statusAsOf', 'Stichtag:')} ${formatIsoDate(todayStr, locale)} | ${employmentStatusLabel} | ${safeT(t, 'kpiPillar3aNewMoneyYear', 'Säule 3a Neugeld {year}').replace('{year}', currentCalendarYear)}: ${fCur(pillar3aNewMoneyYTD, baseCurrency)} / max. ${fCur(maxPillar3aLimit, baseCurrency)}`;

  useEffect(() => {
    const buildReportData = async () => {
        const transCalcMethod = calcMethod === 'cumulative' ? safeT(t, 'calcCumulative', 'Kumuliert') : safeT(t, 'calcPeriodic', 'Zeitraum-isoliert');
        
        const kpis = [
            { label: safeT(t, 'kpiPensionWealthTotal', 'Vorsorgevermögen Gesamt'), value: fCur(latestData.actual, baseCurrency), sub: `PK: ${fCur(latestP2.actual, baseCurrency)} | 3a: ${fCur(latestP3.actual, baseCurrency)}`, color: '#2563eb' },
            { label: safeT(t, 'kpiPillar3aNewMoneyYear', `Säule 3a Neugeld ${currentCalendarYear}`).replace('{year}', currentCalendarYear), value: fCur(pillar3aNewMoneyYTD, baseCurrency), sub: `${pct3aUsed.toFixed(1)}% / max. ${fCur(maxPillar3aLimit, baseCurrency)}`, color: '#10b981' },
            { label: safeT(t, 'kpiPillar3aRemaining', 'Verbleibend Säule 3a'), value: fCur(remaining3aRoom, baseCurrency), sub: safeT(t, 'descRemainingRoomYear', `Restlicher Spielraum ${currentCalendarYear}`).replace('{year}', currentCalendarYear), color: remaining3aRoom > 0 ? '#f59e0b' : '#10b981' },
            { label: `${safeT(t, 'labelTotalReturn', 'Total Return')} (${transCalcMethod})`, value: `${latestData.profit >= 0 ? '+' : ''}${fCur(latestData.profit, baseCurrency)}`, sub: `ROI: ${latestData.roi.toFixed(2)}%`, color: latestData.profit >= 0 ? '#6366f1' : '#ef4444' }
        ];

        let chartsData = [];
        if (PdfToolkit && typeof PdfToolkit.captureCharts === 'function') {
            chartsData = await PdfToolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
        }

        const tableHeaders = [
            safeT(t, 'colMonth', 'Jahr'),
            safeT(t, 'startValue', 'Startwert'),
            safeT(t, 'inflows', 'Einzahlungen'),
            safeT(t, 'endValue', 'Endwert'),
            safeT(t, 'colNetValueGain', 'Wertzuwachs (Netto)'),
            safeT(t, 'colPerformanceAnnual', 'Performance p.a.')
        ];
        
        const tableBody = yearlyPerformance.slice().reverse().map(yp => [
            yp.year,
            fCur(yp.startVal, baseCurrency),
            `+${fCur(yp.deposits, baseCurrency)}`,
            fCur(yp.endVal, baseCurrency),
            `${yp.totalAnnualReturn >= 0 ? '+' : ''}${fCur(yp.totalAnnualReturn, baseCurrency)}`,
            `${yp.performancePct >= 0 ? '+' : ''}${yp.performancePct.toFixed(2)} %`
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
          colWidthsPct: [0.12, 0.18, 0.18, 0.18, 0.18, 0.16],
          colAligns: ['left', 'right', 'right', 'right', 'right', 'right'],
          kpis,
          chartsData, 
          data
        });
      } catch (err) {
        console.error("[FinBundle Pro] PDF Export Error im PensionPerformanceReport:", err);
      }
    };

    const handleBatchExport = (e) => {
        const exportPromise = new Promise(async (resolve) => {
            try {
                const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
                resolve({
                    order: 10, 
                    title: repTitle,
                    subtitle: repSub,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.12, 0.18, 0.18, 0.18, 0.18, 0.16],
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
  }, [monthlyDataPoints, yearlyPerformance, fCur, t, repTitle, repSub, data, calcMethod, pillar3aNewMoneyYTD, remaining3aRoom, pct3aUsed, currentCalendarYear, maxPillar3aLimit, latestData, latestP2, latestP3]);

  const chartLabelsMonths = monthlyDataPoints.map(d => {
      const dateObj = parseIsoLocal(d.dateStr);
      return `${('0'+(dateObj.getMonth()+1)).slice(-2)}.${dateObj.getFullYear().toString().slice(-2)}`;
  });

  if (pensionAssets.length === 0) {
    return (
      <div className="max-w-6xl px-4 md:px-8 pb-12">
        <div className="bg-gray-50 dark:bg-slate-900 border-2 border-dashed border-gray-300 dark:border-slate-700 rounded-xl p-10 text-center text-gray-500">
          <Icon name="Info" size={32} className="mx-auto mb-3 opacity-50"/>
          <p>{safeT(t, 'msgNoPensionAssetsFound', 'Keine Pensionskassen oder Säule 3a Konten im Portfolio gefunden.')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12" ref={reportRef}>
      
      <div className="print-hide flex flex-col gap-3 bg-slate-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl p-4 mb-6 shadow-sm">
         <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
           {/* Erwerbsstatus (Angestellt mit PK vs. Selbstständig ohne PK) */}
           <div className="flex flex-wrap items-center gap-2.5">
             <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
               <Icon name="Shield" size={14} className="text-emerald-500" />
               {safeT(t, 'label3aStatusPrefix', 'Säule 3a Status')} ({currentCalendarYear}):
             </span>
             <div className="flex bg-gray-200/70 dark:bg-slate-800 p-0.5 rounded-lg border dark:border-slate-700 text-xs font-semibold">
               <button
                 type="button"
                 onClick={() => handleEmploymentStatusChange('employed')}
                 className={`px-3 py-1 rounded-md transition-all cursor-pointer ${employmentStatus === 'employed' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
               >
                 {safeT(t, 'labelEmployedShort', 'Angestellt (mit PK)')}
               </button>
               <button
                 type="button"
                 onClick={() => handleEmploymentStatusChange('self_employed')}
                 className={`px-3 py-1 rounded-md transition-all cursor-pointer ${employmentStatus === 'self_employed' ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-bold' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
               >
                 {safeT(t, 'labelSelfEmployedShort', 'Selbstständig (ohne PK)')}
               </button>
             </div>

             {employmentStatus === 'self_employed' && (
               <div className="flex items-center gap-1.5 text-xs">
                 <span className="text-gray-500 dark:text-gray-400 font-semibold">{safeT(t, 'labelNetIncomeShort', 'Netto-Eink.')}:</span>
                 <input
                   type="number"
                   min="0"
                   step="1000"
                   value={annualNetIncome}
                   onChange={(e) => handleAnnualNetIncomeChange(e.target.value)}
                   placeholder={safeT(t, 'placeholderMaxDefault', 'max. 20%')}
                   className="w-28 px-2 py-1 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                   title={safeT(t, 'tooltipSelfEmployed20Pct', 'Optionales Netto-Erwerbseinkommen p.a. zur Berechnung der 20%-Limite (leer = gesetzlicher Höchstbetrag)')}
                 />
               </div>
             )}
           </div>

           {/* Berechnungsmethode */}
           <div className="flex flex-wrap items-center gap-2">
             <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
               <Icon name="Activity" size={14} className="text-blue-500" />
               {safeT(t, 'labelCalcMethodShort', 'Methode')}:
             </span>
             <div className="flex bg-gray-200/70 dark:bg-slate-800 p-0.5 rounded-lg border dark:border-slate-700 text-xs font-semibold">
               <button 
                 type="button"
                 onClick={() => setCalcMethod('cumulative')}
                 className={`px-3 py-1 rounded-md transition-all cursor-pointer ${calcMethod === 'cumulative' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
               >
                 {safeT(t, 'labelCalcCumulativeFull', 'Kumuliert')}
               </button>
               <button 
                 type="button"
                 onClick={() => setCalcMethod('periodic')}
                 className={`px-3 py-1 rounded-md transition-all cursor-pointer ${calcMethod === 'periodic' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
               >
                 {safeT(t, 'labelCalcPeriodicInterval', 'Zeitraum')}
               </button>
             </div>
           </div>
         </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-5 mb-5 sm:mb-8 p-1">
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-blue-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
               <Icon name="Shield" size={14} className="text-blue-500"/>
               {safeT(t, 'labelPensionWealthTotalHeader', 'GESAMTVERMÖGEN VORSORGE')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-slate-900 dark:text-white truncate">
               {fCur(latestData.actual, baseCurrency)}
            </div>
            <div className="text-xs text-gray-400 mt-2">
               PK: {fCur(latestP2.actual, baseCurrency)} | 3a: {fCur(latestP3.actual, baseCurrency)}
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-emerald-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center justify-between">
               <span className="flex items-center gap-1.5">
                  <Icon name="Calendar" size={14} className="text-emerald-500"/>
                  {safeT(t, 'labelPillar3aNewMoneyHeader', '3A NEUGELD {year}').replace('{year}', currentCalendarYear)}
               </span>
               <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded">
                  {pct3aUsed.toFixed(1)}%
               </span>
            </div>
            <div className="font-black text-lg sm:text-2xl text-emerald-600 dark:text-emerald-400 truncate">
               {fCur(pillar3aNewMoneyYTD, baseCurrency)}
            </div>
            
            <div className="w-full h-1.5 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
               <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct3aUsed}%` }}></div>
            </div>
            <div className="text-[11px] text-gray-400 mt-1 flex justify-between">
               <span>{safeT(t, 'labelPillar3aRoomMax', 'Max: {val}').replace('{val}', fCur(maxPillar3aLimit, baseCurrency))}</span>
               <span className="font-medium text-slate-600 dark:text-slate-300">{safeT(t, 'labelPillar3aRoomRest', 'Rest: {val}').replace('{val}', fCur(remaining3aRoom, baseCurrency))}</span>
            </div>
         </div>

         <div className={`border p-6 rounded-2xl shadow-sm overflow-hidden ${latestData.priceProfit >= 0 ? 'bg-green-50/50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : 'bg-red-50/50 border-red-200 dark:bg-red-900/20'}`}>
            <div className="text-xs font-bold uppercase tracking-wider mb-2 text-green-800 dark:text-green-300 flex items-center gap-2">
               <Icon name="TrendingUp" size={14}/>
               {safeT(t, 'labelPriceEffectProfitHeader', 'KURSEFFEKT / GEWINN')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-green-700 dark:text-green-400 truncate">
               {latestData.priceProfit > 0 ? '+' : ''}{fCur(latestData.priceProfit, baseCurrency)}
            </div>
            <div className="text-xs text-green-600/70 dark:text-green-400/70 mt-2">
               ({latestData.priceRoi > 0 ? '+' : ''}{safeT(t, 'descPriceRoiPercent', '{roi}% Kurs-Rendite').replace('{roi}', latestData.priceRoi.toFixed(2))})
            </div>
         </div>

         <div className={`border p-6 rounded-2xl shadow-sm overflow-hidden ${latestData.profit >= 0 ? 'bg-indigo-50/50 border-indigo-200 dark:bg-indigo-900/20 dark:border-indigo-800' : 'bg-orange-50/50 border-orange-200 dark:bg-orange-900/20'}`}>
            <div className="text-xs font-bold uppercase tracking-wider mb-2 text-indigo-800 dark:text-indigo-300 flex items-center gap-2">
               <Icon name="Activity" size={14}/>
               {safeT(t, 'labelTotalReturnWithYieldsHeader', 'TOTAL RETURN (INKL. ERTRÄGE)')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-indigo-700 dark:text-indigo-400 truncate">
               {latestData.profit > 0 ? '+' : ''}{fCur(latestData.profit, baseCurrency)}
            </div>
            <div className="text-xs text-indigo-600/70 dark:text-indigo-400/70 mt-2">
               {safeT(t, 'descTotalRoiPercent', 'Gesamtrendite: {roi}%').replace('{roi}', `${latestData.roi > 0 ? '+' : ''}${latestData.roi.toFixed(2)}`)}
            </div>
         </div>
      </div>

      {/* Säule 3a Nachzahlungs- & Beitragslücken-Check (ab 2026 für Lücken ab 2025, max. kleine 3a pro Jahr) */}
      {currentCalendarYear >= 2026 && gapYearsList.length > 0 && (
        <div className="bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-4 sm:p-5 mb-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <Icon name="Sparkles" size={15} className="text-emerald-600 dark:text-emerald-400" />
                {safeT(t, 'title3aBuyInPotential', `Nachträglicher 3a-Einkauf ${currentCalendarYear} (Beitragslücken ab 2025)`).replace('{year}', currentCalendarYear)}
              </h4>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
                {isOrdinaryFull
                  ? safeT(t, 'desc3aBuyInReady', `Dein ordentlicher Jahresbeitrag ${currentCalendarYear} ist ausgeschöpft. Du kannst offene Lücken ab 2025 bis max. ${fCur(maxBuyInCapYear, baseCurrency)} nachzahlen.`)
                  : safeT(t, 'desc3aBuyInPrerequisite', `Voraussetzung: Zuerst muss der ordentliche Beitrag ${currentCalendarYear} (${fCur(maxPillar3aLimit, baseCurrency)}, noch offen: ${fCur(remaining3aRoom, baseCurrency)}) voll einbezahlt werden. Danach ist ein Einkauf bis max. ${fCur(maxBuyInCapYear, baseCurrency)} (kleine 3a) möglich.`)}
              </p>
              <div className="flex flex-wrap gap-2 pt-1.5">
                {gapYearsList.map(g => (
                  <span key={g.year} className="text-[11px] font-mono bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 rounded-lg text-slate-700 dark:text-slate-300">
                    <strong>{g.year}:</strong> {safeT(t, 'labelGapShort', 'Lücke')} {fCur(g.gap, baseCurrency)} <span className="text-gray-400">({fCur(g.paid, baseCurrency)} / {fCur(g.limit, baseCurrency)})</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="shrink-0 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-3 px-4 text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {safeT(t, 'labelMaxBuyInYear', `Max. Nachzahlung ${currentCalendarYear}`).replace('{year}', currentCalendarYear)}
              </div>
              <div className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                +{fCur(maxBuyInThisYear, baseCurrency)}
              </div>
              <div className="text-[10px] text-gray-400 font-mono">
                {safeT(t, 'labelTotalMaxDeductible', 'Total max.')}: {fCur(maxPillar3aLimit + maxBuyInThisYear, baseCurrency)}
              </div>
            </div>
          </div>
        </div>
      )}

      <h3 className="font-bold text-lg mb-4 text-slate-800 dark:text-slate-200">{safeT(t, 'titlePensionCatBreakdown', 'Gliederung nach Vorsorge-Kategorien')}</h3>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        {pensionClasses.map(cls => {
            const stats = currentStats[cls];
            if (stats.invested === 0 && stats.actual === 0 && stats.yields === 0) return null;
            
            let priceProfit = stats.actual - stats.invested;
            if (['pension_cash', 'pension_3a_cash', 'pension_3a_managed'].includes(cls)) {
                priceProfit -= stats.yields;
            }
            
            const totalProfit = priceProfit + stats.yields;
            const roi = stats.invested > 0 ? (totalProfit / stats.invested) * 100 : 0;
            const isPos = totalProfit >= 0;
            
            const titleMap = { 
                'pension_cash': safeT(t, 'acPensionCash', 'Pensionskasse (2. Säule)'), 
                'pension_3a_cash': safeT(t, 'acPension3aCash', '3a Sparkonto'), 
                'pension_3a_fund': safeT(t, 'acPension3aFund', '3a Wertschriftenfonds'),
                'pension_3a_managed': safeT(t, 'acPension3aManaged', '3a Verwaltetes Depot'),
                'pension_fund': safeT(t, 'acPensionFund', 'Vorsorgefonds')
            };
            const iconMap = { 'pension_cash': 'Building', 'pension_3a_cash': 'Lock', 'pension_3a_fund': 'TrendingUp', 'pension_3a_managed': 'Activity', 'pension_fund': 'TrendingUp' };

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
                            <span className="text-gray-500">{safeT(t, 'labelYields', 'Erträge')}:</span>
                            <span className="font-mono text-indigo-500">+{fCur(stats.yields, baseCurrency)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500">{safeT(t, 'labelMarketValueHeader', 'Marktwert')}:</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{fCur(stats.actual, baseCurrency)}</span>
                        </div>
                    </div>
                    <div className={`mt-4 pt-3 border-t border-gray-100 dark:border-slate-800 flex justify-between font-bold text-xs ${isPos ? 'text-indigo-600 dark:text-indigo-400' : 'text-orange-600 dark:text-orange-400'}`}>
                        <span>{safeT(t, 'labelReturnShort', 'Ertrag:')} {isPos ? '+' : ''}{fCur(totalProfit, baseCurrency)}</span>
                        <span>{isPos ? '+' : ''}{roi.toFixed(1)}%</span>
                    </div>
                </div>
            );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-8 mb-6 sm:mb-8">
         
         <div 
            className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
            data-pdf-title={safeT(t, 'titleHistTrackPillar2And3', 'Historischer Verlauf 2. und 3. Säule')}
         >
             <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                 <Icon name="TrendingUp" className="text-blue-500" /> {safeT(t, 'titleHistTrackPillar2And3', 'Historischer Verlauf 2. und 3. Säule')}
             </h3>
             <div style={{ width: '100%', height: '300px' }}>
                 <UniversalChart 
                     engine={activeChartEngine}
                     type="line"
                     labels={chartLabelsMonths}
                     datasets={[
                         {
                             name: safeT(t, 'colPillar2', 'Pensionskasse (2. Säule)'),
                             data: monthlyDataPoints.map(d => d.p2.actual),
                             backgroundColor: '#2563eb', 
                             valueFormatter: fCur
                         },
                         {
                             name: safeT(t, 'colPillar3a', 'Säule 3a (Vorsorge)'),
                             data: monthlyDataPoints.map(d => d.p3.actual),
                             backgroundColor: '#10b981', 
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
            data-pdf-title={safeT(t, 'titleAnnualDepositsVsYieldsPdf', 'Jährliche Einzahlungen vs. Ertrag')}
         >
             <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                 <Icon name="Calendar" className="text-purple-500" /> {safeT(t, 'titleAnnualDepositsVsYields', 'Jährliche Einzahlungen vs. Wertzuwachs')}
             </h3>
             <div style={{ width: '100%', height: '300px' }}>
                 <UniversalChart 
                     engine={activeChartEngine}
                     type="bar"
                     labels={yearlyPerformance.map(y => y.year)}
                     datasets={[
                         {
                             name: safeT(t, 'labelNetDeposits', 'Netto-Einzahlungen'),
                             data: yearlyPerformance.map(y => y.deposits),
                             backgroundColor: '#3b82f6',
                             valueFormatter: fCur
                         },
                         {
                             name: safeT(t, 'labelPureValueGrowthNet', 'Reiner Wertzuwachs (Gewinn)'),
                             data: yearlyPerformance.map(y => y.totalAnnualReturn),
                             backgroundColor: '#10b981',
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

      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
         <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex justify-between items-center">
             <div className="font-bold text-gray-700 dark:text-gray-300">
                 {safeT(t, 'titleHistEvalPerformance', 'Historische Auswertung & Performance')}
             </div>
             <div className="flex gap-2">
                 <button 
                     onClick={() => setActiveTableTab('yearly')}
                     className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeTableTab === 'yearly' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-gray-400'}`}
                 >
                     {safeT(t, 'btnYearlyOverview', 'Jahresübersicht')}
                 </button>
                 <button 
                     onClick={() => setActiveTableTab('monthly')}
                     className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeTableTab === 'monthly' ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-gray-400'}`}
                 >
                     {safeT(t, 'btnMonthlyDetail', 'Monatsdetail')}
                 </button>
             </div>
         </div>

         {activeTableTab === 'yearly' && (
             <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                   <thead className="text-xs text-gray-500 uppercase bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800">
                      <tr>
                         <th className="px-6 py-4">{safeT(t, 'colMonth', 'Jahr')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'startValue', 'Startwert')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'inflows', 'Einzahlungen')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'endValue', 'Endwert')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colNetValueGain', 'Wertzuwachs (Netto)')}</th>
                         <th className="px-6 py-4 text-right">{safeT(t, 'colPerformanceAnnual', 'Performance p.a.')}</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-100 dark:divide-slate-800 font-mono">
                      {yearlyPerformance.slice().reverse().map((yp, i) => (
                          <tr key={i} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                              <td className="px-6 py-3.5 font-bold font-sans text-slate-800 dark:text-slate-200 bg-gray-50/20 dark:bg-slate-900/10">
                                  {yp.year} {yp.year === `${currentCalendarYear}` ? '(YTD)' : ''}
                              </td>
                              <td className="px-4 py-3.5 text-right text-gray-500">{fCur(yp.startVal, baseCurrency)}</td>
                              <td className="px-4 py-3.5 text-right text-blue-600 dark:text-blue-400">+{fCur(yp.deposits, baseCurrency)}</td>
                              <td className="px-4 py-3.5 text-right font-bold text-slate-800 dark:text-slate-200">{fCur(yp.endVal, baseCurrency)}</td>
                              <td className={`px-4 py-3.5 text-right font-bold ${yp.totalAnnualReturn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                                  {yp.totalAnnualReturn >= 0 ? '+' : ''}{fCur(yp.totalAnnualReturn, baseCurrency)}
                              </td>
                              <td className={`px-6 py-3.5 text-right font-bold ${yp.performancePct >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-600'}`}>
                                  {yp.performancePct >= 0 ? '+' : ''}{yp.performancePct.toFixed(2)} %
                              </td>
                          </tr>
                      ))}
                   </tbody>
                </table>
             </div>
         )}

         {activeTableTab === 'monthly' && (
             <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm text-left relative">
                   <thead className="text-xs text-gray-500 uppercase bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 sticky top-0 z-10 shadow-sm">
                      <tr>
                         <th className="px-6 py-4">{safeT(t, 'colMonth', 'Monat')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colPillar2Invested', 'PK Inv.')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colPillar2Value', 'PK Wert')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colPillar3Invested', '3a Inv.')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colPillar3Value', '3a Wert')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colTotalInvested', 'Total Inv.')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'colTotalValue', 'Total Wert')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'labelPriceProfit', 'Kursgewinn')}</th>
                         <th className="px-4 py-4 text-right">{safeT(t, 'labelYields', 'Erträge')}</th>
                         <th className="px-6 py-4 text-right">{safeT(t, 'labelTotalReturn', 'Total Return')}</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-gray-100 dark:divide-slate-800 font-mono">
                      {monthlyDataPoints.slice().reverse().map((d, i) => {
                          const dateObj = parseIsoLocal(d.dateStr);
                          const displayDate = dateObj.toLocaleDateString(locale, { month: 'short', year: 'numeric' });

                          return (
                              <tr key={i} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                                  <td className="px-6 py-3 font-bold font-sans text-slate-800 dark:text-slate-200 bg-gray-50/20 dark:bg-slate-900/10 whitespace-nowrap">
                                      {displayDate}
                                  </td>
                                  <td className="px-4 py-3 text-right text-slate-400">{fCur(d.p2.invested, baseCurrency)}</td>
                                  <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">{fCur(d.p2.actual, baseCurrency)}</td>
                                  <td className="px-4 py-3 text-right text-slate-400">{fCur(d.p3.invested, baseCurrency)}</td>
                                  <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300">{fCur(d.p3.actual, baseCurrency)}</td>
                                  <td className="px-4 py-3 text-right text-slate-500">{fCur(d.total.invested, baseCurrency)}</td>
                                  <td className="px-4 py-3 text-right font-bold text-slate-800 dark:text-slate-200">{fCur(d.total.actual, baseCurrency)}</td>
                                  <td className={`px-4 py-3 text-right ${d.total.priceProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600'}`}>
                                     {d.total.priceProfit > 0 ? '+' : ''}{fCur(d.total.priceProfit, baseCurrency)}
                                  </td>
                                  <td className="px-4 py-3 text-right text-blue-600 dark:text-blue-400">+{fCur(d.total.yields, baseCurrency)}</td>
                                  <td className={`px-6 py-3 text-right font-bold ${d.total.profit >= 0 ? 'text-indigo-600 dark:text-indigo-400' : 'text-orange-600'}`}>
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

module.exports = PensionPerformanceReport;