const React = require('react');
const { useState, useEffect, useMemo, useRef } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('../Icons.jsx') || window.Icon || (({name}) => <span>[{name}]</span>);
const ReportHeader = safeRequire('../ReportHeader.jsx') || window.ReportHeader || (({ title, subtitle, isTreeVisible, setIsTreeVisible }) => (
  <div className="mb-8 border-b border-gray-200 dark:border-slate-800 pb-4">
    <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
       {!isTreeVisible && setIsTreeVisible && <Icon name="ChevronRight" size={24} className="cursor-pointer text-gray-400 hover:text-gray-600 print-hide" onClick={() => setIsTreeVisible(true)} />}
       {title}
    </h2>
    <p className="text-gray-500 mt-2">{subtitle}</p>
  </div>
));
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center text-gray-500">UniversalChart fehlt</div>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || window.__FinSPAModules?.['data/DataEngine.jsx']?.exports || window.DataEngine || {};
const loadBudgetSvgCharts = () => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const k = Object.keys(window.__FinSPAModules).find(x => x.endsWith('ReportSvgCharts.jsx'));
      if (k && typeof window.require === 'function') return window.require(k);
    }
  } catch (e) {}
  try { return require('../reports/ReportSvgCharts.jsx'); } catch (e) { return {}; }
};
const ReportSvgCharts = loadBudgetSvgCharts() || {};
const PdfToolkit = safeRequire('../print/PdfToolkit.jsx') || window.PdfToolkit;

const { getAllAssets = () => [], getNormalizedBookings = () => [] } = DataEngine;

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getActiveLocale = (data) => {
  const l = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  if (typeof window !== 'undefined' && window.FinBundleFormat?.getEffectiveLocale) return window.FinBundleFormat.getEffectiveLocale(data?.settings || null);
  return ({ de: 'de-CH', en: 'en-US', fr: 'fr-CH', it: 'it-CH' }[l] || 'de-CH');
};

const RULE_PRESETS = {
  '50_30_20': { label: '50 / 30 / 20', descKey: 'budgetRulePresetStandard', descFallback: 'Klassisch', needs: 50, wants: 30, savings: 20 },
  '60_20_20': { label: '60 / 20 / 20', descKey: 'budgetRulePresetCh', descFallback: 'Hohe Fixkosten (CH)', needs: 60, wants: 20, savings: 20 },
  '40_20_40': { label: '40 / 20 / 40', descKey: 'budgetRulePresetFire', descFallback: 'FIRE-Fokus', needs: 40, wants: 20, savings: 40 }
};

const BudgetDashboard = ({ data, fCur, t, isTreeVisible, setIsTreeVisible, setSelectedNode, setModalObj, activePlatform = null, setViewMode = null, setActiveReport = null }) => {
    const reportRef = useRef(null);
    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

    const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const locale = getActiveLocale(data);
    const currentYear = new Date().getFullYear();

    const effPlatform = activePlatform || (typeof window !== 'undefined' && window.__finbundleActivePlatform) || null;
    const isTouchOrTileMode = Boolean(effPlatform?.isAndroid || effPlatform?.preferTileHub || effPlatform?.isTouch);

    // Interaktive Ansichts-States
    const [periodMode, setPeriodMode] = useState('monthly'); // 'monthly' | 'yearly'
    const [rulePresetKey, setRulePresetKey] = useState('50_30_20');
    const [listTab, setListTab] = useState('all'); // 'all' | 'incomeSources' | 'expenses' | 'subscriptions'
    const [searchQuery, setSearchQuery] = useState('');
    const [compareYear, setCompareYear] = useState(currentYear);
    const [budgetViewPref, setBudgetViewPref] = useState(() => {
        try { return localStorage.getItem('finbundle_budget_view_pref') || 'auto'; } catch (e) { return 'auto'; }
    });
    const useBudgetCardsView = budgetViewPref === 'cards' || (budgetViewPref === 'auto' && isTouchOrTileMode);
    const toggleBudgetViewPref = () => {
        setBudgetViewPref(prev => {
            const curCards = prev === 'cards' || (prev === 'auto' && isTouchOrTileMode);
            const next = curCards ? 'table' : 'cards';
            try { localStorage.setItem('finbundle_budget_view_pref', next); } catch (e) {}
            return next;
        });
    };
    const [isDark, setIsDark] = useState(() => (typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false));

    useEffect(() => {
        if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        const obs = new MutationObserver(() => setIsDark(document.documentElement.classList.contains('dark')));
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => obs.disconnect();
    }, []);

    const multiplier = periodMode === 'yearly' ? 12 : 1;
    const periodUnitShort = periodMode === 'yearly' ? safeT('labelPerYearShort', '/Jahr') : safeT('labelPerMonthShort', '/Mt.');
    const activeRule = RULE_PRESETS[rulePresetKey] || RULE_PRESETS['50_30_20'];

    const getMonthly = (item) => {
        const amt = Number(item?.amount) || 0;
        const freq = String(item?.frequency || 'monthly').toLowerCase();
        switch (freq) {
            case 'yearly':
            case 'jährlich':
                return amt / 12;
            case 'semi-annually':
            case 'half-yearly':
            case 'halbjährlich':
                return amt / 6;
            case 'quarterly':
            case 'vierteljährlich':
                return amt / 3;
            case 'weekly':
            case 'wöchentlich':
                return (amt * 52) / 12;
            case 'bi-weekly':
            case 'zweiwöchentlich':
                return (amt * 26) / 12;
            case 'monthly':
            case 'monatlich':
            default:
                return amt;
        }
    };

    const getFreqLabel = (freq) => {
        const f = String(freq || 'monthly').toLowerCase();
        if (f === 'yearly' || f === 'jährlich') return safeT('freqYearly', 'Jährlich');
        if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return safeT('freqSemiAnnually', 'Halbjährlich');
        if (f === 'quarterly' || f === 'vierteljährlich') return safeT('freqQuarterly', 'Vierteljährlich');
        if (f === 'weekly' || f === 'wöchentlich') return safeT('freqWeekly', 'Wöchentlich');
        return safeT('freqMonthly', 'Monatlich');
    };

    const formatMoney = (val) => (fCur ? fCur(val, baseCurrency) : `${Number(val || 0).toFixed(2)} ${baseCurrency}`);

    // 1. Konsolidierte Budget-Aggregation
    const {
        incomesMonthly,
        needsMonthly,
        wantsMonthly,
        explicitSavingsMonthly,
        consumptionExpMonthly,
        totalOutflowsMonthly,
        subscriptionsMonthly,
        subscriptionsCount,
        leftoverMonthly,
        effectiveSavingsMonthly,
        allItems,
        topCostDrivers
    } = useMemo(() => {
        const incList = (data?.budget?.incomeSources || []).map(i => ({ ...i, budgetType: 'incomeSources', monthlyVal: getMonthly(i) }));
        const expList = (data?.budget?.expenses || []).map(i => ({ ...i, budgetType: 'expenses', monthlyVal: getMonthly(i) }));
        const subList = (data?.budget?.subscriptions || []).map(i => ({ ...i, budgetType: 'subscriptions', monthlyVal: getMonthly(i) }));

        const incSum = incList.reduce((s, i) => s + i.monthlyVal, 0);
        const subSum = subList.reduce((s, i) => s + i.monthlyVal, 0);

        let nSum = 0, wSum = 0, sSum = 0;
        const outflows = [...expList, ...subList];
        outflows.forEach(item => {
            const cat = item.ruleCategory || 'needs';
            if (cat === 'wants') wSum += item.monthlyVal;
            else if (cat === 'savings') sSum += item.monthlyVal;
            else nSum += item.monthlyVal;
        });

        const consExp = nSum + wSum; // Reine Verbrauchsausgaben (ohne Sparpläne)
        const totOut = nSum + wSum + sSum;
        const left = incSum - totOut;
        const effSave = sSum + Math.max(0, left);

        const combined = [...incList, ...expList, ...subList].sort((a, b) => b.monthlyVal - a.monthlyVal);
        const topCosts = outflows
            .filter(o => o.monthlyVal > 0 && (o.ruleCategory || 'needs') !== 'savings')
            .sort((a, b) => b.monthlyVal - a.monthlyVal)
            .slice(0, 8);

        return {
            incomesMonthly: incSum,
            needsMonthly: nSum,
            wantsMonthly: wSum,
            explicitSavingsMonthly: sSum,
            consumptionExpMonthly: consExp,
            totalOutflowsMonthly: totOut,
            subscriptionsMonthly: subSum,
            subscriptionsCount: subList.length,
            leftoverMonthly: left,
            effectiveSavingsMonthly: effSave,
            allItems: combined,
            topCostDrivers: topCosts
        };
    }, [data?.budget]);

    // 2. Soll-vs.-Ist-Abgleich aus realen Kontobuchungen (2026/2027-fähig)
    const { actualYearStats, availableActualYears } = useMemo(() => {
        const allAssets = (getAllAssets ? getAllAssets(data?.banks || []) : []).filter(a => a && !a.isArchived && !a.isWatchlist);
        const normBookings = getNormalizedBookings ? getNormalizedBookings(allAssets) : [];
        const yrs = new Set([currentYear, currentYear - 1, currentYear + 1]);

        normBookings.forEach(bk => {
            if (bk.date && bk.date.length >= 4) {
                const y = Number(bk.date.substring(0, 4));
                if (!isNaN(y) && y >= 2000 && y <= 2100) yrs.add(y);
            }
        });

        const yearPrefix = `${compareYear}-`;
        const monthsWithData = new Set();
        let actualInc = 0;
        let actualExp = 0;

        normBookings.forEach(bk => {
            if (!bk.date || !bk.date.startsWith(yearPrefix)) return;
            if (bk.type === 'ignore' || bk.type === 'shift') return;
            if (String(bk.type || '').toLowerCase() === 'split' || String(bk.normType || '').toLowerCase() === 'split') return;
            const val = Number(bk._baseValue || 0);
            if (val <= 0) return;

            monthsWithData.add(bk.date.substring(0, 7));
            if (bk.type === 'income') actualInc += val;
            else if (bk.type === 'expense') actualExp += val;
        });

        const activeMonthsCount = monthsWithData.size;
        return {
            availableActualYears: Array.from(yrs).sort((a, b) => b - a),
            actualYearStats: {
                hasData: activeMonthsCount > 0,
                monthsCount: activeMonthsCount,
                avgMonthlyIncome: activeMonthsCount > 0 ? actualInc / activeMonthsCount : 0,
                avgMonthlyExpense: activeMonthsCount > 0 ? actualExp / activeMonthsCount : 0,
                totalIncome: actualInc,
                totalExpense: actualExp
            }
        };
    }, [data?.banks, compareYear, currentYear]);

    // Skalierte Anzeige-Werte (Monatlich oder Jährlich)
    const incomesDisp = incomesMonthly * multiplier;
    const needsDisp = needsMonthly * multiplier;
    const wantsDisp = wantsMonthly * multiplier;
    const explicitSavingsDisp = explicitSavingsMonthly * multiplier;
    const consumptionExpDisp = consumptionExpMonthly * multiplier;
    const leftoverDisp = leftoverMonthly * multiplier;
    const effectiveSavingsDisp = effectiveSavingsMonthly * multiplier;
    const subscriptionsDisp = subscriptionsMonthly * multiplier;

    const pct = (val) => (incomesMonthly > 0 ? (val / incomesMonthly) * 100 : 0);
    const pctRound = (val) => Math.round(pct(val));

    // Chart 1: Allokations-Donut (konsistente Farben + kein doppelter Text)
    const allocationSlices = useMemo(() => {
        const slices = [
            { label: `${safeT('chartLabelFixkosten', 'Fixkosten')} (${safeT('ruleNeedsShort', 'Needs')})`, value: needsDisp, color: '#ef4444' },
            { label: `${safeT('chartLabelLifestyle', 'Lifestyle')} (${safeT('ruleWantsShort', 'Wants')})`, value: wantsDisp, color: '#f97316' },
            { label: safeT('ruleSavings', 'Sparen (Fix)'), value: explicitSavingsDisp, color: '#10b981' }
        ];
        if (leftoverDisp > 0) {
            slices.push({ label: safeT('labelFreeBuffer', 'Freier Puffer'), value: leftoverDisp, color: '#3b82f6' });
        }
        return slices.filter(s => s.value > 0.01);
    }, [needsDisp, wantsDisp, explicitSavingsDisp, leftoverDisp, t]);

    const allocationTotal = allocationSlices.reduce((s, d) => s + d.value, 0);

    // Gefilterte Positionsliste für Tabelle
    const filteredTableItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return allItems.filter(item => {
            if (listTab !== 'all' && item.budgetType !== listTab) return false;
            if (!q) return true;
            return (
                (item.name || '').toLowerCase().includes(q) ||
                (item.noticePeriod || '').toLowerCase().includes(q) ||
                (item.ruleCategory || '').toLowerCase().includes(q)
            );
        });
    }, [allItems, listTab, searchQuery]);

    // 3. PDF-Export Integration (PdfToolkit)
    useEffect(() => {
        const handlePdfExport = async () => {
            try {
                const toolkit = PdfToolkit || (typeof window !== 'undefined' && window.PdfToolkit);
                if (!toolkit || typeof toolkit.exportReport !== 'function') return;

                const kpis = [
                    { label: safeT('incomeSources', 'Einkommen'), value: formatMoney(incomesDisp), sub: `${(data?.budget?.incomeSources || []).length} ${safeT('labelPositionsShort', 'Posten')}`, color: '#10b981' },
                    { label: safeT('labelConsumptionExpenses', 'Verbrauchsausgaben'), value: formatMoney(consumptionExpDisp), sub: `Needs ${pctRound(needsMonthly)}% / Wants ${pctRound(wantsMonthly)}%`, color: '#ef4444' },
                    { label: safeT('labelEffectiveSavings', 'Effektive Sparquote'), value: `${pct(effectiveSavingsMonthly).toFixed(1)}%`, sub: `${formatMoney(effectiveSavingsDisp)} (${safeT('ruleSavingsShort', 'Fix')}: ${formatMoney(explicitSavingsDisp)})`, color: '#6366f1' },
                    { label: safeT('labelNetCashflow', 'Freier Puffer'), value: `${leftoverDisp >= 0 ? '+' : ''}${formatMoney(leftoverDisp)}`, sub: `${safeT('subscriptions', 'Abos')}: ${formatMoney(subscriptionsDisp)}`, color: leftoverDisp >= 0 ? '#2563eb' : '#ef4444' }
                ];

                let chartsData = [];
                if (typeof toolkit.captureCharts === 'function') {
                    chartsData = await toolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
                }

                const tableHeaders = [
                    safeT('budgetName', 'Bezeichnung'),
                    safeT('colGroup', 'Gruppe'),
                    safeT('budgetRuleCat', 'Regel'),
                    safeT('budgetFreq', 'Frequenz'),
                    safeT('colMonthlyNorm', 'Monatlich'),
                    safeT('colAnnualNorm', 'Jährlich')
                ];

                const groupLabelMap = {
                    incomeSources: safeT('incomeSources', 'Einnahmen'),
                    expenses: safeT('expensePositions', 'Ausgaben'),
                    subscriptions: safeT('subscriptions', 'Abos')
                };

                const tableBody = allItems.map(item => [
                    item.name + (item.noticePeriod ? ` (${item.noticePeriod})` : ''),
                    groupLabelMap[item.budgetType] || item.budgetType,
                    item.budgetType === 'incomeSources' ? '-' : (item.ruleCategory || 'needs').toUpperCase(),
                    getFreqLabel(item.frequency),
                    `${item.budgetType === 'incomeSources' ? '+' : '-'}${formatMoney(item.monthlyVal)}`,
                    `${item.budgetType === 'incomeSources' ? '+' : '-'}${formatMoney(item.monthlyVal * 12)}`
                ]);

                tableBody.push([
                    { text: safeT('labelBudgetNetTotal', 'NETTO-ÜBERSCHUSS (PUFFER)'), bold: true },
                    '',
                    `${activeRule.label}`,
                    '',
                    { text: `${leftoverMonthly >= 0 ? '+' : ''}${formatMoney(leftoverMonthly)}`, bold: true, color: leftoverMonthly >= 0 ? '#10b981' : '#ef4444' },
                    { text: `${leftoverMonthly >= 0 ? '+' : ''}${formatMoney(leftoverMonthly * 12)}`, bold: true, color: leftoverMonthly >= 0 ? '#10b981' : '#ef4444' }
                ]);

                await toolkit.exportReport({
                    title: safeT('menuBudget', 'Budget Dashboard'),
                    subtitle: `${periodMode === 'yearly' ? safeT('freqYearly', 'Jährlich') : safeT('freqMonthly', 'Monatlich')} • ${activeRule.label} • ${new Date().toLocaleDateString(locale)}`,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.30, 0.14, 0.12, 0.14, 0.15, 0.15],
                    colAligns: ['left', 'left', 'center', 'center', 'right', 'right'],
                    kpis,
                    chartsData,
                    data
                });
            } catch (err) {
                console.error('[FinBundle Pro] PDF Export Error im BudgetDashboard:', err);
            }
        };

        window.addEventListener('triggerPdfExport', handlePdfExport);
        return () => window.removeEventListener('triggerPdfExport', handlePdfExport);
    }, [allItems, incomesDisp, consumptionExpDisp, effectiveSavingsDisp, explicitSavingsDisp, leftoverDisp, subscriptionsDisp, leftoverMonthly, needsMonthly, wantsMonthly, effectiveSavingsMonthly, periodMode, activeRule, data, locale]);

    const getGroupBadge = (budgetType) => {
        if (budgetType === 'incomeSources') return { label: safeT('labelIncomeShort', 'Einnahme'), cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' };
        if (budgetType === 'subscriptions') return { label: safeT('labelSubShort', 'Abo'), cls: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200 dark:border-purple-800' };
        return { label: safeT('labelExpenseShort', 'Ausgabe'), cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700' };
    };

    const getRuleBadge = (cat) => {
        if (cat === 'wants') return { label: 'Wants', color: '#f97316', cls: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300' };
        if (cat === 'savings') return { label: 'Savings', color: '#10b981', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' };
        return { label: 'Needs', color: '#ef4444', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' };
    };

    const renderRuleBar = ({ label, actualVal, targetPct, isMinTarget = false, colorClass, dotColor, secondaryVal = 0 }) => {
        const actualPct = pct(actualVal);
        const primaryPct = secondaryVal > 0 ? pct(actualVal - secondaryVal) : actualPct;
        const secondaryPct = secondaryVal > 0 ? pct(secondaryVal) : 0;
        const isGood = isMinTarget ? actualPct >= targetPct : actualPct <= targetPct;
        const diffPct = actualPct - targetPct;

        return (
            <div>
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                    <span className="flex items-center gap-2 min-w-0">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                        <span className="truncate">{label}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0 font-mono">
                        <span className={isGood ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}>
                            {actualPct.toFixed(1)}% ({formatMoney(actualVal * multiplier)})
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                            isGood
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                        }`}>
                            {diffPct >= 0 ? '+' : ''}{diffPct.toFixed(1)}%
                        </span>
                    </div>
                </div>
                <div className="relative w-full h-3 bg-gray-100 dark:bg-slate-800 rounded-full overflow-visible">
                    <div className="w-full h-full rounded-full overflow-hidden flex">
                        <div className={`h-full transition-all duration-300 ${colorClass}`} style={{ width: `${Math.min(Math.max(primaryPct, 0), 100)}%` }} />
                        {secondaryPct > 0 && (
                            <div className="h-full bg-blue-500/80 transition-all duration-300" style={{ width: `${Math.min(secondaryPct, Math.max(0, 100 - primaryPct))}%` }} />
                        )}
                    </div>
                    {/* Ziel-Benchmark-Linie */}
                    <div
                        className="absolute -top-1 -bottom-1 w-0.5 bg-slate-900/70 dark:bg-white/80 rounded-full pointer-events-none"
                        style={{ left: `${Math.min(100, Math.max(0, targetPct))}%` }}
                        title={`${safeT('targetBenchmark', 'Ziel')}: ${targetPct}%`}
                    />
                </div>
            </div>
        );
    };

    return (
        <div className="w-full pt-3 sm:pt-5 px-3 sm:px-5 lg:px-6 pb-12 relative h-full overflow-auto finspa-scrollbar bg-slate-50/70 dark:bg-slate-950" ref={reportRef}>
            <div className={effPlatform?.preferTileHub ? 'max-w-6xl mx-auto w-full' : 'w-full'}>
            <ReportHeader
                title={safeT('menuBudget', 'Budget Dashboard')}
                subtitle={safeT('budgetDashboardSub', `Planung, ${activeRule.label}-Benchmark & Soll-Ist-Abgleich`)}
                iconName="PiggyBank"
                iconColor="text-white"
                iconBg="bg-blue-600"
                isTreeVisible={isTreeVisible}
                setIsTreeVisible={setIsTreeVisible}
                t={t}
            >
                <div className="print-hide flex flex-wrap items-center gap-2">
                    {/* Monatlich / Jährlich Umschalter */}
                    <div className="inline-flex bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-0.5 text-xs font-bold">
                        <button
                            type="button"
                            onClick={() => setPeriodMode('monthly')}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${periodMode === 'monthly' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'}`}
                        >
                            {safeT('freqMonthly', 'Monatlich')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setPeriodMode('yearly')}
                            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${periodMode === 'yearly' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'}`}
                        >
                            {safeT('freqYearly', 'Jährlich')} (×12)
                        </button>
                    </div>

                    {/* Einheitliche FinBundle Pro RC10 Schnell-Hinzufügen Buttons */}
                    {setModalObj && (
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setModalObj({ type: 'addBudget', budgetGroup: 'incomeSources' })}
                                className="fb-touch-btn px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                            >
                                <Icon name="Plus" size={13} /> <span>{safeT('labelIncomeShort', 'Einnahme')}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setModalObj({ type: 'addBudget', budgetGroup: 'expenses' })}
                                className="fb-touch-btn px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                            >
                                <Icon name="Plus" size={13} className="text-white" /> <span>{safeT('labelExpenseShort', 'Ausgabe')}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setModalObj({ type: 'addBudget', budgetGroup: 'subscriptions' })}
                                className="fb-touch-btn px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                            >
                                <Icon name="Plus" size={13} /> <span>{safeT('labelSubShort', 'Abo')}</span>
                            </button>
                        </div>
                    )}
                </div>
            </ReportHeader>

            {/* KPI-ZEILE (4 Karten, saubere 2-zeilige Titel ohne abgeschnittene Wörter auf Phones!) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-5 sm:mb-6">
                <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3 sm:p-5 rounded-2xl shadow-xs border-b-4 border-b-emerald-500 flex flex-col justify-between">
                    <div className="text-gray-500 dark:text-gray-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide mb-1.5 flex items-center gap-1.5 leading-tight">
                        <Icon name="TrendingUp" size={13} className="text-emerald-500 shrink-0" />
                        <span className="line-clamp-2 break-words">{safeT('incomeSources', 'Einkommen')}</span>
                    </div>
                    <div className="text-base sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-white truncate tabular-nums" title={formatMoney(incomesDisp)}>
                        {formatMoney(incomesDisp)}
                    </div>
                    <div className="text-[10.5px] text-gray-400 mt-1.5 truncate">
                        {(data?.budget?.incomeSources || []).length} {safeT('labelIncomeSourcesCount', 'Quellen')} • {periodUnitShort}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3 sm:p-5 rounded-2xl shadow-xs border-b-4 border-b-rose-500 flex flex-col justify-between">
                    <div className="text-gray-500 dark:text-gray-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide mb-1.5 flex items-start justify-between gap-1 leading-tight">
                        <span className="flex items-center gap-1.5 min-w-0">
                            <Icon name="CreditCard" size={13} className="text-rose-500 shrink-0" />
                            <span className="line-clamp-2 break-words">{safeT('labelExpensesPluralShort', 'Ausgaben')}</span>
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 shrink-0">
                            {pctRound(consumptionExpMonthly)}%
                        </span>
                    </div>
                    <div className="text-base sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-white truncate tabular-nums" title={formatMoney(consumptionExpDisp)}>
                        {formatMoney(consumptionExpDisp)}
                    </div>
                    <div className="text-[10.5px] text-gray-400 mt-1.5 truncate">
                        {safeT('subscriptions', 'Abos')}: {formatMoney(subscriptionsDisp)} ({subscriptionsCount})
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3 sm:p-5 rounded-2xl shadow-xs border-b-4 border-b-indigo-500 flex flex-col justify-between">
                    <div className="text-gray-500 dark:text-gray-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide mb-1.5 flex items-start justify-between gap-1 leading-tight">
                        <span className="flex items-center gap-1.5 min-w-0">
                            <Icon name="Target" size={13} className="text-indigo-500 shrink-0" />
                            <span className="line-clamp-2 break-words">{safeT('labelSavingsRateShort', 'Sparquote')}</span>
                        </span>
                        <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${pct(effectiveSavingsMonthly) >= activeRule.savings ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'}`}>
                            {pct(effectiveSavingsMonthly).toFixed(1)}%
                        </span>
                    </div>
                    <div className="text-base sm:text-2xl font-extrabold font-mono text-indigo-600 dark:text-indigo-400 truncate tabular-nums" title={formatMoney(effectiveSavingsDisp)}>
                        {formatMoney(effectiveSavingsDisp)}
                    </div>
                    <div className="text-[10.5px] text-gray-400 mt-1.5 truncate">
                        {safeT('ruleSavingsShort', 'Fix-Sparen')}: {formatMoney(explicitSavingsDisp)}
                    </div>
                </div>

                <div className={`bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3 sm:p-5 rounded-2xl shadow-xs border-b-4 flex flex-col justify-between ${leftoverDisp >= 0 ? 'border-b-blue-500' : 'border-b-red-600'}`}>
                    <div className="text-gray-500 dark:text-gray-400 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide mb-1.5 flex items-center gap-1.5 leading-tight">
                        <Icon name="Activity" size={13} className={leftoverDisp >= 0 ? 'text-blue-500 shrink-0' : 'text-red-500 shrink-0'} />
                        <span className="line-clamp-2 break-words">{safeT('labelNetCashflow', 'Freier Puffer')}</span>
                    </div>
                    <div className={`text-base sm:text-2xl font-extrabold font-mono truncate tabular-nums ${leftoverDisp >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-red-600 dark:text-red-400'}`} title={formatMoney(leftoverDisp)}>
                        {leftoverDisp > 0 ? '+' : ''}{formatMoney(leftoverDisp)}
                    </div>
                    <div className="text-[10.5px] text-gray-400 mt-1.5 truncate">
                        {leftoverDisp >= 0
                            ? safeT('netCashflowPositiveDesc', 'Frei verfügbar nach Fix-Sparen')
                            : safeT('netCashflowNegativeDesc', 'Unterdeckung im Budget')}
                    </div>
                </div>
            </div>

            {/* HAUPTBEREICH: DONUT + BENCHMARK-REGELWERK */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 mb-6">
                <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col min-w-0 chart-export-block" data-pdf-title={safeT('allocByCat', 'Budget-Verteilung')}>
                    <h3 className="font-bold text-base sm:text-lg mb-1 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Icon name="PieChart" size={16} className="text-indigo-500" /> {safeT('allocByCat', 'Mittelverteilung')}
                    </h3>
                    <p className="text-xs text-gray-500 mb-4">{safeT('chartDescAllocation', 'Aufteilung des Einkommens nach Regelwerk')} ({periodUnitShort})</p>

                    {allocationSlices.length > 0 ? (
                        <>
                            <div className="w-full h-[225px] relative">
                                <UniversalChart
                                    key={`budget-donut-${periodMode}-${isDark ? 'dark' : 'light'}`}
                                    engine={activeChartEngine}
                                    type="doughnut"
                                    height="100%"
                                    labels={allocationSlices.map(s => s.label)}
                                    datasets={[{
                                        data: allocationSlices.map(s => Number(s.value.toFixed(2))),
                                        backgroundColor: allocationSlices.map(s => s.color),
                                        valueFormatter: formatMoney
                                    }]}
                                    options={{ legend: { show: false } }}
                                />
                            </div>
                            <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800 space-y-1.5 text-xs">
                                {allocationSlices.map((s, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-2">
                                        <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate font-medium">
                                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                                            <span className="truncate">{s.label}</span>
                                        </span>
                                        <span className="font-mono shrink-0">
                                            <strong className="text-slate-900 dark:text-white">{allocationTotal > 0 ? ((s.value / allocationTotal) * 100).toFixed(1) : '0.0'}%</strong>
                                            <span className="text-gray-400 ml-1.5 text-[11px]">({formatMoney(s.value)})</span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="text-gray-400 text-sm flex flex-col items-center justify-center flex-1 py-12 gap-2">
                            <Icon name="Inbox" size={32} className="opacity-25" />
                            <span>{safeT('noBudgetData', 'Keine Budget-Daten vorhanden')}</span>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col min-w-0">
                    <div className="flex flex-wrap justify-between items-start gap-3 mb-2">
                        <div>
                            <h3 className="font-bold text-base sm:text-lg text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                <Icon name="BarChart2" size={16} className="text-blue-500" /> {activeRule.label} {safeT('budgetStructureTitleShort', 'Budget-Benchmark')}
                            </h3>
                            <p className="text-xs text-gray-500 mt-0.5">{safeT('budgetStructureDesc', 'Abgleich deiner geplanten Quoten gegen den Zielwert (schwarze Linie)')}</p>
                        </div>
                        <div className="print-hide inline-flex bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-0.5 text-[11px] font-bold">
                            {Object.entries(RULE_PRESETS).map(([key, preset]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setRulePresetKey(key)}
                                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${rulePresetKey === key ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'}`}
                                    title={safeT(preset.descKey, preset.descFallback)}
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 space-y-6 flex flex-col justify-center mt-4">
                        {renderRuleBar({
                            label: `${safeT('ruleNeeds', 'Needs (Fixkosten & Wohnen)')} — ${safeT('labelMax', 'max.')} ${activeRule.needs}%`,
                            actualVal: needsMonthly,
                            targetPct: activeRule.needs,
                            isMinTarget: false,
                            colorClass: pct(needsMonthly) > activeRule.needs ? 'bg-rose-500' : 'bg-slate-700 dark:bg-slate-400',
                            dotColor: '#ef4444'
                        })}
                        {renderRuleBar({
                            label: `${safeT('ruleWants', 'Wants (Lifestyle & Abos)')} — ${safeT('labelMax', 'max.')} ${activeRule.wants}%`,
                            actualVal: wantsMonthly,
                            targetPct: activeRule.wants,
                            isMinTarget: false,
                            colorClass: pct(wantsMonthly) > activeRule.wants ? 'bg-orange-500' : 'bg-amber-400 dark:bg-amber-500',
                            dotColor: '#f97316'
                        })}
                        {renderRuleBar({
                            label: `${safeT('labelEffectiveSavingsBar', 'Effective Savings (Fix-Sparen + Puffer)')} — ${safeT('labelMin', 'min.')} ${activeRule.savings}%`,
                            actualVal: effectiveSavingsMonthly,
                            secondaryVal: Math.max(0, leftoverMonthly),
                            targetPct: activeRule.savings,
                            isMinTarget: true,
                            colorClass: 'bg-emerald-500',
                            dotColor: '#10b981'
                        })}
                    </div>

                    {ReportSvgCharts.BulletChartSvg && incomesMonthly > 0 && (
                        <div className="mt-5 pt-4 border-t border-gray-100 dark:border-slate-800 chart-export-block" data-pdf-title={`${activeRule.label} Bullet Chart`}>
                            <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-2">
                                {safeT('titleBudgetBulletSvg', 'Druckfähiges Benchmark Bullet-Chart (Vektor-SVG)')}
                            </div>
                            <ReportSvgCharts.BulletChartSvg
                                title={`${activeRule.label} Benchmark`}
                                rows={[
                                    { label: safeT('ruleNeedsShort', 'Needs'), actualPct: pct(needsMonthly), targetPct: activeRule.needs, color: pct(needsMonthly) > activeRule.needs ? '#ef4444' : '#475569' },
                                    { label: safeT('ruleWantsShort', 'Wants'), actualPct: pct(wantsMonthly), targetPct: activeRule.wants, color: pct(wantsMonthly) > activeRule.wants ? '#f97316' : '#f59e0b' },
                                    { label: safeT('ruleSavingsShort', 'Savings'), actualPct: pct(effectiveSavingsMonthly), targetPct: activeRule.savings, color: '#10b981' }
                                ]}
                            />
                        </div>
                    )}

                    {/* Soll-vs.-Ist Kurzabgleich aus echten Buchungen */}
                    <div className="mt-6 pt-4 border-t border-gray-100 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                                <Icon name="Activity" size={13} className="text-blue-500" />
                                {safeT('budgetActualCompareTitle', 'Soll-vs.-Ist-Abgleich (Ø Monat aus Kontobuchungen)')}
                            </span>
                            <div className="print-hide inline-flex items-center gap-1 bg-gray-100 dark:bg-slate-800 rounded-lg p-0.5 text-[10px] font-bold">
                                {availableActualYears.slice(0, 4).map(yr => (
                                    <button
                                        key={yr}
                                        type="button"
                                        onClick={() => setCompareYear(yr)}
                                        className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${compareYear === yr ? 'bg-blue-600 text-white' : 'text-gray-500 dark:text-gray-400'}`}
                                    >
                                        {yr}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {actualYearStats.hasData ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-200/70 dark:border-slate-700/70 rounded-xl p-3 flex justify-between items-center">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase text-gray-400">{safeT('labelActualAvgIncome', 'Ø Ist-Einnahmen')} ({actualYearStats.monthsCount}M)</div>
                                        <div className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400 mt-0.5">
                                            {formatMoney(actualYearStats.avgMonthlyIncome * multiplier)}
                                        </div>
                                    </div>
                                    <div className="text-right font-mono text-[11px]">
                                        <div className="text-gray-400">{safeT('labelBudgetPlan', 'Plan')}: {formatMoney(incomesDisp)}</div>
                                        <div className={`font-bold ${(actualYearStats.avgMonthlyIncome - incomesMonthly) >= 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                                            {(actualYearStats.avgMonthlyIncome - incomesMonthly) >= 0 ? '+' : ''}
                                            {formatMoney((actualYearStats.avgMonthlyIncome - incomesMonthly) * multiplier)}
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-200/70 dark:border-slate-700/70 rounded-xl p-3 flex justify-between items-center">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase text-gray-400">{safeT('labelActualAvgExpense', 'Ø Ist-Ausgaben')} ({actualYearStats.monthsCount}M)</div>
                                        <div className="font-mono font-black text-sm text-rose-600 dark:text-rose-400 mt-0.5">
                                            {formatMoney(actualYearStats.avgMonthlyExpense * multiplier)}
                                        </div>
                                    </div>
                                    <div className="text-right font-mono text-[11px]">
                                        <div className="text-gray-400">{safeT('labelBudgetPlan', 'Plan')}: {formatMoney(consumptionExpDisp)}</div>
                                        <div className={`font-bold ${(actualYearStats.avgMonthlyExpense - consumptionExpMonthly) <= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                            {(actualYearStats.avgMonthlyExpense - consumptionExpMonthly) >= 0 ? '+' : ''}
                                            {formatMoney((actualYearStats.avgMonthlyExpense - consumptionExpMonthly) * multiplier)}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-xs text-gray-400 italic bg-gray-50 dark:bg-slate-800/40 rounded-xl p-2.5 text-center">
                                {safeT('msgNoActualBookingsForYear', `Noch keine Kontobuchungen im Jahr ${compareYear} für den Ist-Abgleich vorhanden.`).replace('{year}', compareYear)}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* TOP KOSTENTREIBER CHART */}
            {topCostDrivers.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm mb-6 chart-export-block" data-pdf-title={safeT('titleTopBudgetDrivers', 'Grösste Ausgaben & Abos')}>
                    <h3 className="font-bold text-base sm:text-lg mb-4 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <Icon name="TrendingDown" size={16} className="text-rose-500" />
                        {safeT('titleTopBudgetDrivers', 'Grösste Ausgaben & Abos')} ({periodMode === 'yearly' ? safeT('freqYearly', 'Jährlich') : safeT('freqMonthly', 'Monatlich')})
                    </h3>
                    <div style={{ width: '100%', height: `${Math.max(200, topCostDrivers.length * 36)}px` }}>
                        <UniversalChart
                            key={`budget-drivers-${periodMode}-${isDark ? 'dark' : 'light'}`}
                            engine={activeChartEngine}
                            type="bar"
                            horizontal={true}
                            height="100%"
                            labels={topCostDrivers.map(d => d.name.length > 26 ? d.name.substring(0, 24) + '...' : d.name)}
                            datasets={[{
                                label: safeT('amount', 'Betrag'),
                                data: topCostDrivers.map(d => Number((d.monthlyVal * multiplier).toFixed(2))),
                                backgroundColor: topCostDrivers.map(d => (d.ruleCategory === 'wants' ? '#f97316' : '#ef4444')),
                                valueFormatter: formatMoney
                            }]}
                            options={{
                                legend: { show: false },
                                grid: { top: 10, bottom: 24, left: 10, right: 20, containLabel: true },
                                xAxis: { axisLabel: { hideOverlap: true, fontSize: 10.5 } },
                                yAxis: { axisLabel: { fontSize: 11 } }
                            }}
                        />
                    </div>
                </div>
            )}

            {/* INTERAKTIVE BUDGET-POSITIONEN & ABO-ÜBERSICHT */}
            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/60 dark:bg-slate-800/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { id: 'all', label: `${safeT('tabAll', 'Alle')} (${allItems.length})` },
                            { id: 'incomeSources', label: `${safeT('incomeSources', 'Einnahmen')} (${(data?.budget?.incomeSources || []).length})` },
                            { id: 'expenses', label: `${safeT('expensePositions', 'Ausgaben')} (${(data?.budget?.expenses || []).length})` },
                            { id: 'subscriptions', label: `${safeT('subscriptions', 'Abos')} (${subscriptionsCount})` }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setListTab(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                    listTab === tab.id
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-700 hover:border-blue-400'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="print-hide flex items-center gap-2 w-full lg:w-auto">
                        <button
                            type="button"
                            onClick={toggleBudgetViewPref}
                            className={`fb-touch-btn px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                                useBudgetCardsView
                                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                                    : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                            }`}
                            title={useBudgetCardsView ? safeT('titleSwitchToTableView', 'Zur Tabellenansicht wechseln') : safeT('titleSwitchToCardView', 'Zur Touch-Kartenansicht wechseln')}
                        >
                            <Icon name={useBudgetCardsView ? 'LayoutGrid' : 'Table'} size={14} />
                            <span>{useBudgetCardsView ? safeT('labelCardsView', 'Karten') : safeT('labelTableView', 'Tabelle')}</span>
                        </button>

                        <div className="relative flex-1 lg:w-64">
                            <Icon name="Search" size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder={safeT('placeholderSearchBudget', 'Position oder Kündigungsfrist suchen...')}
                                className="w-full pl-8 pr-7 py-2 text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
                            />
                            {searchQuery && (
                                <button type="button" onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer">
                                    <Icon name="X" size={12} />
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {filteredTableItems.length > 0 ? (
                    useBudgetCardsView ? (
                        <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 bg-gray-50/40 dark:bg-slate-950/30">
                            {filteredTableItems.map(item => {
                                const gBadge = getGroupBadge(item.budgetType);
                                const rBadge = getRuleBadge(item.ruleCategory);
                                const isInc = item.budgetType === 'incomeSources';
                                const accentCls = isInc
                                    ? 'border-l-emerald-500'
                                    : (item.budgetType === 'subscriptions' ? 'border-l-indigo-500' : 'border-l-blue-500');
                                return (
                                    <div
                                        key={`card_${item.budgetType}_${item.id}`}
                                        onClick={() => setSelectedNode && setSelectedNode({ ...item })}
                                        className={`fb-android-tile p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 border-l-4 ${accentCls} hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer flex flex-col justify-between gap-2.5 select-none`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0 flex-1">
                                                <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 break-words">
                                                    {item.name}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${gBadge.cls}`}>
                                                        {gBadge.label}
                                                    </span>
                                                    {!isInc && (
                                                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${rBadge.cls}`}>
                                                            {rBadge.label}
                                                        </span>
                                                    )}
                                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                                        {getFreqLabel(item.frequency)}
                                                    </span>
                                                    {item.noticePeriod && (
                                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60">
                                                            {item.noticePeriod}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <Icon name="ChevronRight" size={15} className="text-slate-400 shrink-0 mt-0.5" />
                                        </div>

                                        <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                            <span className={`text-base font-extrabold font-mono tabular-nums ${isInc ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                                                {isInc ? '+' : '−'}{formatMoney(item.monthlyVal)} <span className="text-[10px] font-semibold text-slate-400">{safeT('labelPerMonthShort', '/Mt.')}</span>
                                            </span>
                                            <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                                {isInc ? '+' : '−'}{formatMoney(item.monthlyVal * 12)} {safeT('labelPerYearShort', '/Jahr')}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs sm:text-sm">
                            <thead className="bg-white dark:bg-slate-900 text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-800 text-[11px] uppercase font-bold">
                                <tr>
                                    <th className="p-3 sm:p-4">{safeT('budgetName', 'Bezeichnung')}</th>
                                    <th className="p-3 sm:p-4">{safeT('colGroup', 'Gruppe')}</th>
                                    <th className="p-3 sm:p-4 hidden sm:table-cell">{safeT('budgetRuleCat', 'Regel')}</th>
                                    <th className="p-3 sm:p-4 hidden md:table-cell text-center">{safeT('budgetFreq', 'Frequenz')}</th>
                                    <th className="p-3 sm:p-4 text-right">{safeT('colMonthlyNorm', 'Monatlich')}</th>
                                    <th className="p-3 sm:p-4 text-right hidden sm:table-cell">{safeT('colAnnualNorm', 'Jährlich')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                                {filteredTableItems.map(item => {
                                    const gBadge = getGroupBadge(item.budgetType);
                                    const rBadge = getRuleBadge(item.ruleCategory);
                                    const isInc = item.budgetType === 'incomeSources';
                                    return (
                                        <tr
                                            key={`${item.budgetType}_${item.id}`}
                                            onClick={() => setSelectedNode && setSelectedNode({ ...item })}
                                            className="hover:bg-blue-50/50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors group"
                                        >
                                            <td className="p-3 sm:p-4 font-bold text-slate-800 dark:text-slate-100">
                                                <div className="flex items-center gap-2">
                                                    <span className="truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">{item.name}</span>
                                                    {item.noticePeriod && (
                                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60 shrink-0" title={safeT('budgetNotice', 'Kündigungsfrist')}>
                                                            {item.noticePeriod}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-3 sm:p-4">
                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${gBadge.cls}`}>
                                                    {gBadge.label}
                                                </span>
                                            </td>
                                            <td className="p-3 sm:p-4 hidden sm:table-cell">
                                                {isInc ? (
                                                    <span className="text-gray-400 text-xs">-</span>
                                                ) : (
                                                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${rBadge.cls}`}>
                                                        {rBadge.label}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="p-3 sm:p-4 hidden md:table-cell text-center text-xs text-gray-500">
                                                {getFreqLabel(item.frequency)}
                                            </td>
                                            <td className={`p-3 sm:p-4 text-right font-mono font-bold whitespace-nowrap tabular-nums ${isInc ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                                                {isInc ? '+' : '-'}{formatMoney(item.monthlyVal)}
                                            </td>
                                            <td className="p-3 sm:p-4 text-right hidden sm:table-cell font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap tabular-nums">
                                                {isInc ? '+' : '-'}{formatMoney(item.monthlyVal * 12)}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    )
                ) : (
                    <div className="p-10 text-center text-gray-400 text-xs">
                        {safeT('noBudgetData', 'Keine passenden Budget-Positionen gefunden.')}
                    </div>
                )}
            </div>
            </div>
        </div>
    );
};

module.exports = BudgetDashboard;
