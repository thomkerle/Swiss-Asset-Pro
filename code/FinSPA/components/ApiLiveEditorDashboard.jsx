// ApiLiveEditorDashboard.jsx
const React = require('react');
const { useState, useEffect, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('../components/Icons.jsx') || (({name}) => <span>[{name}]</span>);
const UniversalChart = safeRequire('./../api/UniversalChart.jsx') || safeRequire('../api/UniversalChart.jsx') || (() => <div>UniversalChart Modul nicht gefunden</div>);
const ApiSyncEngine = safeRequire('.././api/ApiSyncEngine.jsx') || { fetchAssetPrice: async () => null, fetchHybrid: async () => null, fetchFundamentals: async () => null };
const DataEngine = safeRequire('../data/DataEngine.jsx') || {};
const LogoService = safeRequire('../api/LogoService.js') || safeRequire('./../api/LogoService.js') || (typeof window !== 'undefined' && window.LogoService) || null;
const AssetLogo = safeRequire('./AssetLogo.jsx') || safeRequire('../components/AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;
const WorkspaceHeader = safeRequire('./WorkspaceHeader.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['components/WorkspaceHeader.jsx']?.exports) || null;

const { 
    getAllAssets = () => [], 
    formatCurrency = (val) => val,
    getAssetPriceAtDate = () => 0,
    getAssetRawValueAtDate = () => 0,
    generateMonthEnds = (s, e) => [s, e]
} = DataEngine;

const safeT = (t, key, fallback) => {
    if (!t) return fallback;
    const res = t(key);
    return (res && res !== key) ? res : fallback;
};

// Hilfsfunktion zur Formatierung großer Zahlen (Market Cap)
const formatCompactNumber = (number) => {
    if (!number) return '-';
    const n = Number(number);
    if (n >= 1e9) return (n / 1e9).toFixed(2) + ' B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + ' M';
    if (n >= 1e3) return (n / 1e3).toFixed(2) + ' K';
    return n.toLocaleString('de-CH');
};

const createFreshEditorCache = (sessionId = null) => ({
    projectSessionId: sessionId || (typeof window !== 'undefined' && window.__finbundleProjectSessionId) || 'default',
    activeTab: 'grid',
    selectedAssets: new Set(),
    searchTerm: '',
    onlyValidTickers: true,
    sparklineMode: 'market',
    chartTimeframe: '6m',
    chartMode: 'normalized',
    indicator: 'none',
    useBaseFx: false,
    liveMetrics: {},
    sparklineFxRates: {},
    historyChartData: null,
    intradayChartData: null,
    expandedFundamentals: {}
});

const editorCache = createFreshEditorCache();

const resetEditorCache = (nextSessionId = null) => {
    const fresh = createFreshEditorCache(nextSessionId);
    Object.keys(fresh).forEach(k => { editorCache[k] = fresh[k]; });
};

if (typeof window !== 'undefined') {
    window.__finbundleResetLiveEditorCache = resetEditorCache;
}

// Hilfsfunktion für überlaufsichere Monatsberechnung (2027-sicher)
const subtractMonthsSafe = (baseDate, months) => {
    const target = new Date(baseDate.getFullYear(), baseDate.getMonth() - months, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(baseDate.getDate(), maxDay));
    return target;
};

// Split-fähige Berechnung für Wertpapiere (Bestand, Kurs, Wert + Dividenden)
const getSplitAdjustedAssetMetricsAtDate = (asset, dateStr) => {
    const bookings = [...(asset?.bookings || [])]
        .filter(b => !b._isAutoValuation && b.date <= dateStr)
        .sort((a, b) => {
            const dDiff = new Date(a.date) - new Date(b.date);
            return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
        });

    let shares = 0;
    let price = 0;
    let accDiv = 0;

    bookings.forEach(b => {
        if (b.type === 'Split') {
            const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
            if (ratio > 0) {
                shares = shares * ratio;
                if (price > 0) price = price / ratio;
            }
            return;
        }
        if (['Kauf', 'Einzahlung'].includes(b.type) && b.shares) shares += Number(b.shares);
        if (['Verkauf', 'Auszahlung'].includes(b.type) && b.shares) shares -= Number(b.shares);
        if (b.type === 'Dividende') accDiv += Number(b.amount || 0);
        if (['Kauf', 'Verkauf', 'Wertanpassung'].includes(b.type) && Number(b.price) > 0) {
            price = Number(b.price);
        }
    });

    if (price <= 0) price = Number(getAssetPriceAtDate(asset, dateStr)) || Number(asset?.price) || 0;
    const rawValue = (shares > 0 && price > 0) ? (shares * price) : (getAssetRawValueAtDate(asset, dateStr) || 0);
    return { shares, price, rawValue, accDiv, totalWithDiv: rawValue + accDiv };
};

const AssetGridSparkline = ({ asset, dates, isBaseCurrency, fxRates, baseCurrency, sparklineMode = 'market', t }) => {
    const currency = isBaseCurrency ? baseCurrency : asset.currency;
    
    const history = useMemo(() => {
        return dates.map(d => {
            const metrics = getSplitAdjustedAssetMetricsAtDate(asset, d);
            let nativeVal;
            if (sparklineMode === 'total') {
                nativeVal = metrics.totalWithDiv;
            } else {
                nativeVal = metrics.price > 0 ? metrics.price : (metrics.rawValue || 0);
            }

            if (isBaseCurrency && asset.currency !== baseCurrency) {
                const rate = fxRates?.[asset.currency]?.[d] || Number(asset.exchangeRate) || 1;
                return nativeVal * rate;
            }
            return nativeVal;
        });
    }, [asset, dates, isBaseCurrency, fxRates, baseCurrency, sparklineMode]);

    if (!history || history.length < 2 || history.every(v => v === 0 || v === history[0])) {
        return (
            <div className="flex flex-col items-center">
                <div className="w-[124px] h-[46px] bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 rounded-xl p-1.5 flex items-center justify-center shadow-sm text-[10px] text-gray-400 italic">
                    N/A
                </div>
                <span className="text-[9px] font-bold text-slate-400 uppercase mt-1.5 tracking-wider">
                    {safeT(t, 'sparklinePerformance', 'Performance')} ({currency})
                </span>
            </div>
        );
    }

    const min = Math.min(...history);
    const max = Math.max(...history);
    const range = (max - min) || 0.0001;
    
    const first = history[0];
    const last = history[history.length - 1];
    const isUp = last >= first;
    
    const colorStroke = isUp ? '#10b981' : '#f43f5e';

    const width = 110;
    const height = 34;
    const padX = 6;
    const padY = 6;

    const ptsObj = history.map((val, i) => {
        const x = padX + (i / (history.length - 1)) * (width - 2 * padX);
        const y = (height - padY) - ((val - min) / range) * (height - 2 * padY);
        return { x, y, val };
    });

    const linePath = `M ${ptsObj.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`;
    const areaPath = `${linePath} L ${(width - padX).toFixed(1)},${height} L ${padX},${height} Z`;

    const firstY = ptsObj[0].y;
    const pctChange = first > 0 ? ((last - first) / first) * 100 : 0;
    const safeId = String(asset.id || 'asset').replace(/[^a-zA-Z0-9_-]/g, '');
    const gradId = `spark-grad-${safeId}-${currency}-${sparklineMode}`;

    return (
        <div className="flex flex-col items-center">
            <div className="w-[124px] h-[46px] bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/70 rounded-xl flex items-center justify-center shadow-sm hover:shadow transition-shadow">
                <svg width={width} height={height} className="overflow-visible">
                    <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={colorStroke} stopOpacity="0.35" />
                            <stop offset="100%" stopColor={colorStroke} stopOpacity="0.0" />
                        </linearGradient>
                    </defs>
                    <line x1={padX} y1={firstY} x2={width - padX} y2={firstY} stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="3,3" className="dark:stroke-slate-600" />
                    <path d={areaPath} fill={`url(#${gradId})`} />
                    <path d={linePath} fill="none" stroke={colorStroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    {ptsObj.map((p, idx) => (
                        <circle key={idx} cx={p.x} cy={p.y} r="2" fill="#ffffff" stroke={colorStroke} strokeWidth="1.5" className="dark:fill-slate-900" />
                    ))}
                    {ptsObj.length > 0 && (
                        <circle cx={ptsObj[ptsObj.length - 1].x} cy={ptsObj[ptsObj.length - 1].y} r="3.5" fill="#ffffff" stroke={colorStroke} strokeWidth="2" className="dark:fill-slate-900" />
                    )}
                </svg>
            </div>
            <div className="flex items-center gap-1 mt-1.5">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                    {sparklineMode === 'total' ? safeT(t, 'sparklineTotalShort', 'Abs.+Div.') : safeT(t, 'sparklineMarketShort', 'Börse')} ({currency})
                </span>
                {first > 0 && (
                    <span className={`text-[9px] font-mono font-black px-1 rounded ${isUp ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'}`}>
                        {pctChange >= 0 ? '+' : ''}{pctChange.toFixed(1)}%
                    </span>
                )}
            </div>
        </div>
    );
};

const calculateSMA = (data, periods) => {
    return data.map((val, idx) => {
        if (idx < periods - 1) return null;
        let sum = 0;
        for (let i = 0; i < periods; i++) sum += data[idx - i];
        return sum / periods;
    });
};

const calculateEMA = (data, periods) => {
    const k = 2 / (periods + 1);
    let emaArray = [];
    let emaPrev = null;
    for (let i = 0; i < data.length; i++) {
        if (i < periods - 1) {
            emaArray.push(null);
        } else if (i === periods - 1) {
            let sum = 0;
            for (let j = 0; j < periods; j++) sum += data[i - j];
            emaPrev = sum / periods;
            emaArray.push(emaPrev);
        } else {
            emaPrev = (data[i] * k) + (emaPrev * (1 - k));
            emaArray.push(emaPrev);
        }
    }
    return emaArray;
};

const calculateBollingerBands = (data, periods = 20, multiplier = 2) => {
    const middle = [];
    const upper = [];
    const lower = [];
    for (let i = 0; i < data.length; i++) {
        if (i < periods - 1) {
            middle.push(null);
            upper.push(null);
            lower.push(null);
            continue;
        }
        let sum = 0;
        let validCount = 0;
        for (let j = 0; j < periods; j++) {
            const v = data[i - j];
            if (v !== null && v !== undefined && !isNaN(v)) {
                sum += v;
                validCount++;
            }
        }
        if (validCount < periods) {
            middle.push(null);
            upper.push(null);
            lower.push(null);
            continue;
        }
        const mean = sum / periods;
        let varianceSum = 0;
        for (let j = 0; j < periods; j++) {
            const diff = data[i - j] - mean;
            varianceSum += diff * diff;
        }
        const stdDev = Math.sqrt(varianceSum / periods);
        middle.push(Number(mean.toFixed(4)));
        upper.push(Number((mean + multiplier * stdDev).toFixed(4)));
        lower.push(Number((mean - multiplier * stdDev).toFixed(4)));
    }
    return { middle, upper, lower };
};

const ApiLiveEditorDashboard = ({ data, updateTreeData, fCur, t, showToast, setModalObj, setSelectedNode, setActiveReport, setViewMode, isTreeVisible, setIsTreeVisible }) => {
    const currentProjSess = (typeof window !== 'undefined' && window.__finbundleProjectSessionId) || 'default';
    if (editorCache.projectSessionId !== currentProjSess) {
        resetEditorCache(currentProjSess);
    }
    const [activeTab, setActiveTab] = useState(editorCache.activeTab); 
    const [selectedAssets, setSelectedAssets] = useState(editorCache.selectedAssets);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isSyncingLogos, setIsSyncingLogos] = useState(false);
    const [logoSyncProgress, setLogoSyncProgress] = useState('');
    
    const [searchTerm, setSearchTerm] = useState(editorCache.searchTerm);
    const [onlyValidTickers, setOnlyValidTickers] = useState(editorCache.onlyValidTickers);
    const [sparklineMode, setSparklineMode] = useState(editorCache.sparklineMode || 'market');
    
    const [chartTimeframe, setChartTimeframe] = useState(editorCache.chartTimeframe); 
    const [chartMode, setChartMode] = useState(editorCache.chartMode);
    const [indicator, setIndicator] = useState(editorCache.indicator);
    const [useBaseFx, setUseBaseFx] = useState(editorCache.useBaseFx);
    
    const [historyChartData, setHistoryChartData] = useState(editorCache.historyChartData);
    const [intradayChartData, setIntradayChartData] = useState(editorCache.intradayChartData);
    const [isLoadingCharts, setIsLoadingCharts] = useState(false);

    const [liveMetrics, setLiveMetrics] = useState(editorCache.liveMetrics);
    const [isFetchingMetrics, setIsFetchingMetrics] = useState(false);
    
    const [sparklineFxRates, setSparklineFxRates] = useState(editorCache.sparklineFxRates);
    const [expandedFundamentals, setExpandedFundamentals] = useState(editorCache.expandedFundamentals);
    const effPlatform = (typeof window !== 'undefined' && window.__finbundleActivePlatform) || null;
    const isTouchOrTileMode = Boolean(effPlatform?.isAndroid || effPlatform?.preferTileHub || effPlatform?.isTouch || (typeof window !== 'undefined' && window.innerWidth < 768));
    const [showMobileGridTools, setShowMobileGridTools] = useState(false);
    const [liveViewPref, setLiveViewPref] = useState(() => {
        try { return localStorage.getItem('finbundle_liveeditor_view_pref') || 'auto'; } catch (e) { return 'auto'; }
    });
    const useLiveCardsView = liveViewPref === 'cards' || (liveViewPref === 'auto' && isTouchOrTileMode);
    const toggleLiveViewPref = () => {
        setLiveViewPref(prev => {
            const curCards = prev === 'cards' || (prev === 'auto' && isTouchOrTileMode);
            const next = curCards ? 'table' : 'cards';
            try { localStorage.setItem('finbundle_liveeditor_view_pref', next); } catch (e) {}
            return next;
        });
    };

    useEffect(() => {
        editorCache.activeTab = activeTab;
        editorCache.selectedAssets = selectedAssets;
        editorCache.searchTerm = searchTerm;
        editorCache.onlyValidTickers = onlyValidTickers;
        editorCache.sparklineMode = sparklineMode;
        editorCache.chartTimeframe = chartTimeframe;
        editorCache.chartMode = chartMode;
        editorCache.indicator = indicator;
        editorCache.useBaseFx = useBaseFx;
        editorCache.liveMetrics = liveMetrics;
        editorCache.sparklineFxRates = sparklineFxRates;
        editorCache.historyChartData = historyChartData;
        editorCache.intradayChartData = intradayChartData;
        editorCache.expandedFundamentals = expandedFundamentals;
    }, [
        activeTab, selectedAssets, searchTerm, onlyValidTickers, sparklineMode, 
        chartTimeframe, chartMode, indicator, useBaseFx, 
        liveMetrics, sparklineFxRates, historyChartData, intradayChartData, expandedFundamentals
    ]);

    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const finKeys = data?.settings?.finApiKeys || {};
    const hasKeys = !!(finKeys.eodhd || finKeys.alphavantage);

    const editableAssets = useMemo(() => {
        const assets = getAllAssets(data?.banks || []);
        return assets.filter(a => 
            !a.isArchived && 
            ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund', 'managed_fund', 'pension_3a_managed'].includes(a.assetClass)
        );
    }, [data?.banks]);

    const filteredAssets = useMemo(() => {
        return editableAssets.filter(a => {
            const matchesSearch = a.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                (a.ticker && a.ticker.toLowerCase().includes(searchTerm.toLowerCase()));
            const hasTicker = !onlyValidTickers || (a.ticker && a.ticker.trim().length > 0);
            return matchesSearch && hasTicker;
        });
    }, [editableAssets, searchTerm, onlyValidTickers]);

    const sparklineDates = useMemo(() => {
        const today = new Date();
        const sixMonthsAgo = subtractMonthsSafe(today, 6);
        const startStr = sixMonthsAgo.toISOString().split('T')[0];
        const endStr = today.toISOString().split('T')[0];
        const d = generateMonthEnds(startStr, endStr);
        if (d.length > 0 && d[d.length - 1] !== endStr) d.push(endStr);
        return d;
    }, []);

    useEffect(() => {
        const fetchFx = async () => {
            const currencies = [...new Set(editableAssets.map(a => a.currency).filter(c => c && c !== baseCurrency))];
            if (currencies.length === 0) return;

            const startStr = sparklineDates[0];
            const endStr = sparklineDates[sparklineDates.length - 1];
            let newRates = { ...sparklineFxRates };
            let updated = false;

            for (const cur of currencies) {
                if (newRates[cur] && Object.keys(newRates[cur]).length > 0) continue; 
                try {
                    let resData = null;
                    try {
                        const res = await ApiSyncEngine.fetchCached(`https://api.frankfurter.dev/v1/${startStr}..${endStr}?base=${cur}&symbols=${baseCurrency}`, 24 * 60);
                        resData = res;
                    } catch(e) {}
                    
                    if (!resData) {
                        const res2 = await ApiSyncEngine.fetchCached(`https://api.frankfurter.app/${startStr}..${endStr}?base=${cur}&symbols=${baseCurrency}`, 24 * 60);
                        resData = res2;
                    }

                    if (resData && resData.rates) {
                        const curRates = {};
                        sparklineDates.forEach(d => {
                            let dt = new Date(d);
                            let rate = 1;
                            for (let i = 0; i < 7; i++) {
                                const ds = dt.toISOString().split('T')[0];
                                if (resData.rates[ds] && resData.rates[ds][baseCurrency]) {
                                    rate = resData.rates[ds][baseCurrency];
                                    break;
                                }
                                dt.setDate(dt.getDate() - 1);
                            }
                            curRates[d] = rate;
                        });
                        newRates[cur] = curRates;
                        updated = true;
                    }
                } catch (e) {
                    console.warn("FX fetch failed for grid sparklines", e);
                }
            }
            if (updated) setSparklineFxRates(newRates);
        };
        fetchFx();
    }, [editableAssets, baseCurrency, sparklineDates, sparklineFxRates]);

    const getLatestPriceInfo = (asset) => {
        if (!asset.bookings || asset.bookings.length === 0) return { price: asset.price || 0, date: '-' };
        const sorted = [...asset.bookings].sort((a,b) => new Date(b.date) - new Date(a.date));
        const lastSync = sorted.find(b => b.type === 'Wertanpassung' && b.subCategory === 'API Kurs-Sync');
        if (lastSync) return { price: lastSync.price, date: lastSync.date, isApi: true };
        
        const lastPrice = sorted.find(b => ['Kauf', 'Verkauf', 'Wertanpassung'].includes(b.type) && Number(b.price) > 0);
        return { price: lastPrice ? lastPrice.price : (asset.price || 0), date: lastPrice ? lastPrice.date : '-', isApi: false };
    };

    const toggleAssetSelection = (id) => {
        const newSet = new Set(selectedAssets);
        if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
        setSelectedAssets(newSet);
    };

    const handleSelectAll = (e) => {
        if (e.target.checked) setSelectedAssets(new Set(filteredAssets.map(a => a.id)));
        else setSelectedAssets(new Set());
    };

    const [loadingFundId, setLoadingFundId] = useState(null);
    const eodhdPlan = data?.settings?.eodhdPlan || 'auto';
    const setEodhdPlan = (nextPlan) => {
        if (ApiSyncEngine) ApiSyncEngine._fundamentalsUnavailable = false;
        updateTreeData({
            settings: {
                ...(data?.settings || {}),
                eodhdPlan: nextPlan
            }
        });
        if (showToast) showToast(`${safeT(t, 'labelEodhdPlan', 'EODHD Abo-Stufe')}: ${nextPlan}`, 'info');
    };

    // Atomares Mehrfeld-Update (verhindert Überschreiben von forwardYield durch payoutMonths!)
    const handleInlineUpdateMulti = (assetId, updatesObj) => {
        if (!updatesObj || typeof updatesObj !== 'object') return;
        const updateRecursive = (nodes) => nodes.map(n => {
            if (n.id === assetId) return { ...n, ...updatesObj };
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
        });
        updateTreeData({ banks: updateRecursive(data.banks) });
    };

    const handleInlineUpdate = (assetId, field, value) => {
        handleInlineUpdateMulti(assetId, { [field]: value });
    };

    const formatDateLocal = (isoStr) => {
        if (!isoStr || isoStr === '-') return '-';
        if (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) {
            return window.FinBundleFormat.formatDate(isoStr, data?.settings || {});
        }
        return isoStr;
    };

    const handleToggleFundamentals = async (asset, forceRefresh = false) => {
        if (!forceRefresh && expandedFundamentals[asset.id]) {
            const newExp = { ...expandedFundamentals };
            delete newExp[asset.id];
            setExpandedFundamentals(newExp);
            return;
        }

        if (!asset.ticker) {
            showToast(safeT(t, 'msgNeedsTickerForFund', 'Bitte zuerst einen Ticker eintragen.'), 'warning');
            return;
        }

        setLoadingFundId(asset.id);
        try {
            const latestP = getLatestPriceInfo(asset)?.price || asset.price || 0;
            const fundData = await ApiSyncEngine.fetchFundamentals({
                ticker: asset.ticker,
                finKeys,
                currentPrice: latestP,
                eodhdPlan,
                forceRefresh
            });

            if (fundData) {
                setExpandedFundamentals(prev => ({ ...prev, [asset.id]: fundData }));
                if (forceRefresh && showToast) {
                    showToast(`${asset.ticker}: ${safeT(t, 'msgAllWorldRefreshed', 'All-World-Profil & Dividendenhistorie neu geladen.')}`, 'success');
                }
            } else {
                showToast(safeT(t, 'msgFundFetchFailed', 'Konnte keine Daten für diesen Ticker abrufen (Ticker/Key/Limit prüfen).'), 'error');
            }
        } catch (err) {
            showToast(`${safeT(t, 'msgFundFetchFailed', 'Abruf fehlgeschlagen:')} ${err.message}`, 'error');
        } finally {
            setLoadingFundId(null);
        }
    };

    const handleBulkFetchAllWorld = async () => {
        if (!hasKeys || !finKeys.eodhd) {
            showToast(safeT(t, 'toastReqEodhdLive', 'Für das All-World-Profil wird ein EODHD API-Key benötigt.'), 'error');
            return;
        }
        const targets = selectedAssets.size > 0
            ? filteredAssets.filter(a => selectedAssets.has(a.id) && a.ticker)
            : filteredAssets.filter(a => a.ticker).slice(0, 12);
        if (targets.length === 0) return;

        setIsFetchingMetrics(true);
        let nextExp = { ...expandedFundamentals };
        let loaded = 0;
        try {
            for (const asset of targets) {
                setLoadingFundId(asset.id);
                const latestP = getLatestPriceInfo(asset)?.price || asset.price || 0;
                const d = await ApiSyncEngine.fetchFundamentals({
                    ticker: asset.ticker,
                    finKeys,
                    currentPrice: latestP,
                    eodhdPlan
                }).catch(() => null);
                if (d) {
                    nextExp[asset.id] = d;
                    loaded++;
                }
            }
            setExpandedFundamentals(nextExp);
            showToast(`${loaded} ${safeT(t, 'msgAllWorldBatchDone', 'All-World-Profile & Dividendenhistorien geladen.')}`, loaded > 0 ? 'success' : 'info');
        } finally {
            setLoadingFundId(null);
            setIsFetchingMetrics(false);
        }
    };

    const applyAutoValuation = (assetNode) => {
        let copy = { ...assetNode, bookings: [...assetNode.bookings] };
        copy.bookings.sort((a,b) => new Date(a.date) - new Date(b.date));
  
        let totalShares = 0; 
        let runningPrincipalRaw = 0; 
        let finalBookings = []; 
        let lastBookingDate = new Date().toISOString().split('T')[0];
        let latestPrice = 0;
  
        copy.bookings.filter(b => !(b._isAutoValuation || (b.subCategory || '').includes('Auto-Anpassung'))).forEach(b => {
            finalBookings.push(b); 
            if (b.date > lastBookingDate) lastBookingDate = b.date;

            if (b.type === 'Split') {
                const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
                if (ratio > 0) {
                    totalShares = totalShares * ratio;
                    if (latestPrice > 0) latestPrice = latestPrice / ratio;
                }
                return;
            }
  
            if (['Kauf', 'Einzahlung'].includes(b.type)) {
                if (b.shares) totalShares += Number(b.shares);
                runningPrincipalRaw += Number(b.amount || 0);
            } else if (['Verkauf', 'Auszahlung'].includes(b.type)) {
                if (b.shares) totalShares -= Number(b.shares);
                runningPrincipalRaw -= Number(b.amount || 0);
            } else if (b.type === 'Wertanpassung') {
                runningPrincipalRaw += Number(b.amount || 0);
            }
            if (Number(b.price) > 0) latestPrice = Number(b.price);
        });
  
        const currentPriceToUse = latestPrice > 0 ? latestPrice : (Number(assetNode.price) || 0);
        if (currentPriceToUse > 0) copy.price = currentPriceToUse;
  
        if (totalShares > 0 && currentPriceToUse > 0) {
            const expectedCurrentValue = totalShares * currentPriceToUse;
            const diff = expectedCurrentValue - runningPrincipalRaw;
  
            if (Math.abs(diff) > 0.01) {
                const todayStr = new Date().toISOString().split('T')[0];
                finalBookings.push({
                    id: Math.random().toString(36).substr(2, 9), 
                    date: todayStr > lastBookingDate ? todayStr : lastBookingDate, 
                    type: 'Wertanpassung',
                    subCategory: `Auto-Anpassung (Aktueller Kurs)`,
                    amount: Number(diff.toFixed(2)), 
                    bookingExchangeRate: assetNode.exchangeRate || 1, 
                    _isAutoValuation: true 
                });
            }
        }
        copy.bookings = finalBookings.sort((a,b) => new Date(b.date) - new Date(a.date));
        return copy;
    };

    const fetchLiveMetrics = async () => {
        if (!hasKeys || !finKeys.eodhd) {
            showToast(safeT(t, 'toastReqEodhdLive', 'Für Live-Metriken wird ein EODHD API-Key benötigt.'), 'error');
            return;
        }

        const assetsToFetch = (selectedAssets.size > 0
            ? filteredAssets.filter(a => selectedAssets.has(a.id) && a.ticker)
            : filteredAssets.filter(a => a.ticker));
        if (assetsToFetch.length === 0) return;

        setIsFetchingMetrics(true);
        let newMetrics = { ...liveMetrics };

        try {
            if (typeof ApiSyncEngine.fetchRealTimeBatch === 'function') {
                const batchMap = await ApiSyncEngine.fetchRealTimeBatch({
                    tickers: assetsToFetch.map(a => a.ticker),
                    finKeys,
                    ttlMinutes: 5
                });
                assetsToFetch.forEach(asset => {
                    const keyTk = String(asset.ticker || '').trim().toUpperCase();
                    const q = batchMap[keyTk];
                    if (q && q.price > 0) {
                        newMetrics[asset.id] = {
                            price: q.price,
                            change: q.change || 0,
                            change_p: q.change_p || 0,
                            volume: q.volume || 0
                        };
                    }
                });
            } else {
                for (const asset of assetsToFetch) {
                    try {
                        const rtJson = await ApiSyncEngine.fetchCached(`https://eodhd.com/api/real-time/${asset.ticker}?api_token=${finKeys.eodhd}&fmt=json`, 5);
                        if (rtJson && rtJson.close !== undefined && rtJson.close !== 'NA') {
                            newMetrics[asset.id] = {
                                price: Number(rtJson.close),
                                change: Number(rtJson.change || 0),
                                change_p: Number(rtJson.change_p || 0),
                                volume: Number(rtJson.volume || 0)
                            };
                        }
                    } catch (e) {}
                }
            }
        } finally {
            setLiveMetrics(newMetrics);
            setIsFetchingMetrics(false);
            showToast(safeT(t, 'toastLiveMetricsUpdated', 'Live-Marktdaten aktualisiert & Intraday-Snapshot gecacht.'), 'success');
        }
    };

    const handleBulkLogoSync = async () => {
        if (!LogoService || !updateTreeData) return;
        const targets = selectedAssets.size > 0
            ? filteredAssets.filter(a => selectedAssets.has(a.id))
            : [...filteredAssets, ...(data?.banks || []).filter(b => !b.isArchived)];
        if (targets.length === 0) return;
        setIsSyncingLogos(true);
        setLogoSyncProgress(`0/${targets.length}`);
        try {
            const res = await LogoService.batchFetchLogos({
                nodes: targets,
                existingCache: data?.logoCache || {},
                finKeys,
                force: false,
                onProgress: ({ current, total, name }) => setLogoSyncProgress(`${current}/${total} ${name}`)
            });
            updateTreeData({ logoCache: res.updatedCache });
            if (showToast) {
                showToast(`Logos: ${res.foundCount} neu geladen, ${res.skippedCount} bereits gecacht, ${res.failedCount} nicht gefunden.`, res.foundCount > 0 ? 'success' : 'info');
            }
        } catch (err) {
            if (showToast) showToast('Logo-Batch-Sync Fehler: ' + err.message, 'error');
        } finally {
            setIsSyncingLogos(false);
            setLogoSyncProgress('');
        }
    };

    const handleBulkSync = async () => {
        if (!hasKeys) {
            showToast(safeT(t, 'msgNoFinApiKeys', 'Keine API-Keys konfiguriert.'), 'error');
            return;
        }

        const assetsToSync = filteredAssets.filter(a => selectedAssets.has(a.id));
        if (assetsToSync.length === 0) return;

        setIsSyncing(true);
        let successCount = 0;
        let failCount = 0;

        let banksCopy = JSON.parse(JSON.stringify(data.banks));

        for (const asset of assetsToSync) {
            if (!asset.ticker && !asset.isin) {
                failCount++;
                continue;
            }

            try {
                const result = await ApiSyncEngine.fetchAssetPrice({
                    assetNode: asset, finKeys, baseCurrency, showToast: null, safeT, t
                });

                if (result && result.price > 0) {
                    const { price, provider, apiDate, currentFxRate, ticker } = result;
                    const fromCurrency = asset.currency;
                    
                    const updateNodeRecursive = (nodes) => {
                        for (let i=0; i<nodes.length; i++) {
                            if (nodes[i].id === asset.id) {
                                let nodeToUpdate = nodes[i];
                                nodeToUpdate.price = price;
                                nodeToUpdate.exchangeRate = currentFxRate;
                                if (ticker && !nodeToUpdate.ticker) nodeToUpdate.ticker = ticker;
                                
                                let bookings = [...(nodeToUpdate.bookings || [])];
                                const syncSubCat = safeT(t, 'catApiPriceSync', 'API Kurs-Sync');
                                const existingSyncIdx = bookings.findIndex(b => b.date === apiDate && b.type === 'Wertanpassung' && (b.subCategory === 'API Kurs-Sync' || b.subCategory === syncSubCat));
                                
                                const newBooking = {
                                    id: Math.random().toString(36).substr(2, 9), date: apiDate, type: 'Wertanpassung',
                                    subCategory: 'API Kurs-Sync', price: price, amount: 0, bookingExchangeRate: currentFxRate,
                                    comment: `#${provider.replace(/\s+/g, '')} Kurs (FX: 1 ${fromCurrency} = ${currentFxRate} ${baseCurrency})`
                                };

                                if (existingSyncIdx >= 0) bookings[existingSyncIdx] = newBooking;
                                else bookings.push(newBooking);

                                nodeToUpdate.bookings = bookings;
                                nodes[i] = applyAutoValuation(nodeToUpdate);
                                return true;
                            }
                            if (nodes[i].children && updateNodeRecursive(nodes[i].children)) return true;
                        }
                        return false;
                    };
                    
                    updateNodeRecursive(banksCopy);
                    successCount++;
                } else {
                    failCount++;
                }
            } catch (err) {
                failCount++;
            }
            
            await new Promise(r => setTimeout(r, 250));
        }

        updateTreeData({ banks: banksCopy });
        setIsSyncing(false);
        showToast(safeT(t, 'msgBulkSyncFinished', `Sync beendet: ${successCount} aktualisiert, ${failCount} fehlgeschlagen.`), successCount > 0 ? 'success' : 'warning');
    };

    const fetchChartData = async () => {
        if (!hasKeys || !finKeys.eodhd) {
            showToast(safeT(t, 'toastReqEodhdCharts', 'Für historische & Intraday-Charts wird ein EODHD API-Key benötigt.'), 'error');
            return;
        }

        const assetsToCompare = editableAssets.filter(a => selectedAssets.has(a.id) && a.ticker);
        if (assetsToCompare.length === 0) {
            showToast(safeT(t, 'toastReqAssetTicker', 'Bitte wähle mindestens ein Asset mit hinterlegtem Ticker aus.'), 'warning');
            return;
        }
        if (chartMode === 'candlestick' && assetsToCompare.length > 1) {
            showToast(safeT(t, 'toastReqSingleAssetCandle', 'Für Candlesticks bitte nur ein einzelnes Asset auswählen.'), 'warning');
            return;
        }

        setIsLoadingCharts(true);
        const toDate = new Date();
        let fromDate = new Date(toDate.getTime());
        
        if (chartTimeframe === '1m') { fromDate = subtractMonthsSafe(toDate, 1); }
        else if (chartTimeframe === '6m') { fromDate = subtractMonthsSafe(toDate, 6); }
        else if (chartTimeframe === 'ytd') { fromDate = new Date(toDate.getFullYear(), 0, 1); }
        else if (chartTimeframe === '1y') { fromDate = subtractMonthsSafe(toDate, 12); }
        else if (chartTimeframe === '5y') { fromDate = subtractMonthsSafe(toDate, 60); }

        const unbufferedStartDateStr = fromDate.toISOString().split('T')[0];
        let neededBuffer = 0;
        if (indicator === 'sma50') neededBuffer = 50;
        else if (indicator === 'sma200') neededBuffer = 200;
        else if (indicator === 'ema20' || indicator === 'bollinger') neededBuffer = 20;

        if (neededBuffer > 0) {
            fromDate.setDate(fromDate.getDate() - Math.ceil(neededBuffer * 1.5)); 
        }

        const fmtFrom = fromDate.toISOString().split('T')[0];
        const fmtTo = toDate.toISOString().split('T')[0];

        const intraFromDate = new Date();
        intraFromDate.setDate(intraFromDate.getDate() - 14);
        const unixIntraFrom = Math.floor(intraFromDate.getTime() / 1000);
        const unixTo = Math.floor(toDate.getTime() / 1000);

        let seriesHistoryData = [];
        let seriesIntradayData = [];
        let commonHistoryDates = new Set();
        let commonIntradayDates = new Set();
        let fxRatesCache = {};

        if (useBaseFx) {
            const uniqueCurrencies = [...new Set(assetsToCompare.map(a => a.currency).filter(c => c && c !== baseCurrency))];
            for (const cur of uniqueCurrencies) {
                let rates = null;
                try {
                    const res = await ApiSyncEngine.fetchCached(`https://api.frankfurter.dev/v1/${fmtFrom}..${fmtTo}?base=${cur}&symbols=${baseCurrency}`, 12 * 60);
                    if (res && res.rates && Object.keys(res.rates).length > 0) rates = res.rates;
                } catch(e) { }

                if (!rates) {
                    try {
                        const res = await ApiSyncEngine.fetchCached(`https://api.frankfurter.app/${fmtFrom}..${fmtTo}?base=${cur}&symbols=${baseCurrency}`, 12 * 60);
                        if (res && res.rates && Object.keys(res.rates).length > 0) rates = res.rates;
                    } catch(e) { }
                }

                if (rates) {
                    fxRatesCache[cur] = rates;
                } else {
                    fxRatesCache[cur] = { "fallback": 1 };
                }
            }
        }

        for (const asset of assetsToCompare) {
            try {
                const urlHist = `https://eodhd.com/api/eod/${asset.ticker}?from=${fmtFrom}&to=${fmtTo}&period=d&api_token=${finKeys.eodhd}&fmt=json`;
                const urlIntra = `https://eodhd.com/api/intraday/${asset.ticker}?api_token=${finKeys.eodhd}&interval=5m&fmt=json&from=${unixIntraFrom}&to=${unixTo}`;
                const urlRealTime = `https://eodhd.com/api/real-time/${asset.ticker}?api_token=${finKeys.eodhd}&fmt=json`;

                const [jsonHist, jsonIntra] = await Promise.all([
                    ApiSyncEngine.fetchCached(urlHist, 12 * 60).catch(() => null), // EOD wird 12h gecacht
                    ApiSyncEngine.fetchCached(urlIntra, 5).catch(() => null)       // Intraday wird 5 Min gecacht
                ]);

                if (Array.isArray(jsonHist) && jsonHist.length > 0) {
                    let dataPoints = jsonHist.map(point => {
                        const fxDate = point.date;
                        let rate = 1;
                        if (useBaseFx && asset.currency && asset.currency !== baseCurrency) {
                            const cache = fxRatesCache[asset.currency];
                            if (cache && !cache.fallback) {
                                if (cache[fxDate] && cache[fxDate][baseCurrency]) rate = cache[fxDate][baseCurrency];
                                else {
                                    let dt = new Date(fxDate);
                                    for(let i=0; i<7; i++) {
                                        dt.setDate(dt.getDate()-1);
                                        if (cache[dt.toISOString().split('T')[0]] && cache[dt.toISOString().split('T')[0]][baseCurrency]) {
                                            rate = cache[dt.toISOString().split('T')[0]][baseCurrency];
                                            break;
                                        }
                                    }
                                }
                            }
                        }
                        return { date: point.date, open: Number(point.open)*rate, high: Number(point.high)*rate, low: Number(point.low)*rate, close: Number(point.close)*rate };
                    });
                    dataPoints.forEach(p => commonHistoryDates.add(p.date));
                    seriesHistoryData.push({ asset: asset.name, data: dataPoints });
                }

                let intraDataPoints = [];
                if (Array.isArray(jsonIntra) && jsonIntra.length > 0) {
                    const validPoints = jsonIntra.filter(p => p.datetime);
                    if (validPoints.length > 0) {
                        const allAvailableDates = [...new Set(validPoints.map(p => p.datetime.split(' ')[0]))].sort();
                        const lastTradingDay = allAvailableDates[allAvailableDates.length - 1];
                        intraDataPoints = validPoints.filter(p => p.datetime.startsWith(lastTradingDay));
                        if (typeof ApiSyncEngine.saveIntradaySeries === 'function') {
                            ApiSyncEngine.saveIntradaySeries(asset.ticker, intraDataPoints);
                        }
                    }
                }

                // Fallback für $19.99 EODHD All-World Abo: aktuellen Live-Quote abrufen, lokal als Snapshot cachen & gesamten Tagesverlauf aus Cache laden!
                if (intraDataPoints.length === 0) {
                    try {
                        const rtJson = await ApiSyncEngine.fetchCached(urlRealTime, 5);
                        if (rtJson && rtJson.close !== undefined && rtJson.close !== 'NA' && typeof ApiSyncEngine.recordIntradayPoint === 'function') {
                            ApiSyncEngine.recordIntradayPoint(asset.ticker, {
                                open: Number(rtJson.open || rtJson.previousClose || rtJson.close),
                                high: Number(rtJson.high || rtJson.close),
                                low: Number(rtJson.low || rtJson.close),
                                close: Number(rtJson.close),
                                previousClose: Number(rtJson.previousClose || 0)
                            });
                        }
                    } catch (rtErr) {
                        console.warn("Intraday RT Snapshot fehlgeschlagen:", rtErr);
                    }
                    if (typeof ApiSyncEngine.getIntradayPoints === 'function') {
                        const cachedIntra = ApiSyncEngine.getIntradayPoints(asset.ticker);
                        if (cachedIntra && Array.isArray(cachedIntra.points) && cachedIntra.points.length > 0) {
                            intraDataPoints = cachedIntra.points;
                        }
                    }
                }

                if (intraDataPoints.length > 0) {
                    const formattedIntra = intraDataPoints.map(point => {
                        const pointDateStr = point.datetime || point.date;
                        return { 
                            date: pointDateStr, 
                            open: Number(point.open), 
                            high: Number(point.high), 
                            low: Number(point.low), 
                            close: Number(point.close) 
                        };
                    });
                    formattedIntra.forEach(p => commonIntradayDates.add(p.date));
                    seriesIntradayData.push({ asset: asset.name, data: formattedIntra });
                }

            } catch (e) {
                console.warn(`Fehler beim Fetch für ${asset.ticker}`, e);
            }
        }

        const buildChartState = (seriesData, commonDates, isIntraday) => {
            if (seriesData.length === 0) return null;
            const sortedDates = Array.from(commonDates).sort();
            const datasets = [];

            seriesData.forEach((series, sIndex) => {
                let lastClose = null;
                const filledCloses = sortedDates.map(date => {
                    const pt = series.data.find(d => d.date === date);
                    if (pt) { lastClose = pt.close; return pt.close; }
                    return lastClose; 
                });

                if (chartMode === 'candlestick') {
                    const candleData = sortedDates.map(date => {
                        const pt = series.data.find(d => d.date === date);
                        return pt ? [pt.open, pt.close, pt.low, pt.high] : null; 
                    });
                    datasets.push({ label: series.asset, type: 'candlestick', data: candleData });
                } else {
                    const startValStr = isIntraday ? sortedDates[0] : unbufferedStartDateStr;
                    const firstValidPrice = series.data.find(d => d.date >= startValStr)?.close || 1;
                    const normalizedData = sortedDates.map(date => {
                        const pt = series.data.find(d => d.date === date);
                        if (!pt) return null; 
                        return chartMode === 'normalized' ? ((pt.close / firstValidPrice) * 100) - 100 : pt.close;
                    });
                    datasets.push({
                        label: series.asset, type: 'line', data: normalizedData,
                        valueFormatter: chartMode === 'normalized' ? (val) => `${val.toFixed(2)}%` : (val) => val.toFixed(2)
                    });
                }

                if (indicator !== 'none' && chartMode !== 'normalized') {
                    let indData = [];
                    let color = sIndex === 0 ? '#f59e0b' : '#3b82f6';
                    if (indicator === 'sma50') {
                        indData = calculateSMA(filledCloses, 50);
                        datasets.push({ label: `SMA 50`, type: 'line', data: indData, itemStyle: { color }, lineStyle: { type: 'dashed', width: 2 }, symbol: 'none' });
                    } else if (indicator === 'sma200') {
                        indData = calculateSMA(filledCloses, 200);
                        datasets.push({ label: `SMA 200`, type: 'line', data: indData, itemStyle: { color: '#ef4444' }, lineStyle: { type: 'dashed', width: 2 }, symbol: 'none' });
                    } else if (indicator === 'ema20') {
                        indData = calculateEMA(filledCloses, 20);
                        datasets.push({ label: `EMA 20`, type: 'line', data: indData, itemStyle: { color: '#8b5cf6' }, lineStyle: { type: 'solid', width: 2 }, symbol: 'none' });
                    } else if (indicator === 'bollinger') {
                        const bb = calculateBollingerBands(filledCloses, 20, 2);
                        datasets.push({ label: `BB Upper (20,2)`, type: 'line', data: bb.upper, itemStyle: { color: '#0ea5e9' }, lineStyle: { type: 'dashed', width: 1.5 }, symbol: 'none' });
                        datasets.push({ label: `BB SMA 20`, type: 'line', data: bb.middle, itemStyle: { color: '#f59e0b' }, lineStyle: { type: 'solid', width: 1.5 }, symbol: 'none' });
                        datasets.push({ label: `BB Lower (20,2)`, type: 'line', data: bb.lower, itemStyle: { color: '#0ea5e9' }, lineStyle: { type: 'dashed', width: 1.5 }, symbol: 'none' });
                    }
                }
            });

            let displayDates = sortedDates;
            if (neededBuffer > 0 && !isIntraday) {
                let cutIndex = sortedDates.findIndex(d => d >= unbufferedStartDateStr);
                if (cutIndex < 0) cutIndex = 0;
                displayDates = sortedDates.slice(cutIndex);
                datasets.forEach(ds => { ds.data = ds.data.slice(cutIndex); });
            }

            return { labels: displayDates, datasets };
        };

        setHistoryChartData(buildChartState(seriesHistoryData, commonHistoryDates, false));
        setIntradayChartData(buildChartState(seriesIntradayData, commonIntradayDates, true));
        setIsLoadingCharts(false);
    };

    const apiStatusLabel = hasKeys
        ? safeT(t, 'wsApiConnected', 'API verbunden')
        : safeT(t, 'wsApiMissing', 'API-Key fehlt');

    return (
        <div className="h-full bg-gray-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col overflow-hidden">
            {WorkspaceHeader && (
                <WorkspaceHeader
                    data={data}
                    activeView="liveEditor"
                    iconName="Cloud"
                    accentTitle="LiveEditor"
                    badge={hasKeys ? (finKeys?.eodhd ? 'EODHD • API' : 'Alpha Vantage') : apiStatusLabel}
                    subtitle={safeT(t, 'subLiveEditor', 'Zentrale Verwaltung und Live-Abgleich aller börsengehandelten Assets.')}
                    isTreeVisible={isTreeVisible}
                    setIsTreeVisible={setIsTreeVisible}
                    setViewMode={setViewMode}
                    setActiveReport={setActiveReport}
                    setSelectedNode={setSelectedNode}
                    setModalObj={setModalObj}
                    t={t}
                    tabs={[
                        { id: 'grid', label: safeT(t, 'liveEditorTabGrid', 'Data Grid'), icon: 'List', active: activeTab === 'grid', onClick: () => setActiveTab('grid') },
                        { id: 'charts', label: safeT(t, 'liveEditorTabCharts', 'Chart Vergleiche'), icon: 'TrendingUp', active: activeTab === 'charts', onClick: () => setActiveTab('charts') }
                    ]}
                    controls={
                        <button
                            type="button"
                            onClick={() => setModalObj && setModalObj({ type: 'settings' })}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                hasKeys
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70'
                            }`}
                            title={safeT(t, 'fileSettings', 'Einstellungen')}
                        >
                            <span className={`w-1.5 h-1.5 rounded-full ${hasKeys ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                            <span>{apiStatusLabel}</span>
                        </button>
                    }
                />
            )}

            {/* BODY */}
            <div className={`flex-1 overflow-y-auto finspa-scrollbar p-3 sm:p-5 pb-20 sm:pb-6 flex flex-col min-h-0 ${effPlatform?.preferTileHub ? 'max-w-6xl mx-auto w-full' : 'w-full'}`}>
            {!hasKeys && (
                <div className="mb-6 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 p-4 rounded-xl flex items-start gap-3 shrink-0">
                    <Icon name="AlertTriangle" className="text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
                    <div>
                        <h4 className="font-bold text-amber-800 dark:text-amber-400 text-sm">{safeT(t, 'warnNoApiKeysTitle', 'Fehlende API Konfiguration')}</h4>
                        <p className="text-amber-700 dark:text-amber-500/80 text-xs mt-1">{safeT(t, 'warnNoApiKeysDesc', 'Um Live-Kurse abzurufen, müssen in den Einstellungen gültige API Keys für EODHD oder Alpha Vantage hinterlegt werden.')}</p>
                    </div>
                </div>
            )}

            {activeTab === 'grid' && (
                <div className="flex-1 flex flex-col min-h-0">
                    <div className="bg-gray-50 dark:bg-slate-900 p-2.5 sm:p-3 border border-b-0 border-gray-200 dark:border-slate-800 rounded-t-xl shrink-0 space-y-2">
                        {/* Immer sichtbare kompakte Hauptzeile (auf Phone/Tablet sofort Platz für die Asset-Karten!) */}
                        <div className="flex items-center justify-between gap-2 flex-wrap lg:flex-nowrap">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                <div className="relative flex-1 min-w-[140px] max-w-xs">
                                    <Icon name="Search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        placeholder={safeT(t, 'liveEditorSearchPlaceholder', 'Assets durchsuchen...')}
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
                                    />
                                </div>

                                {/* Auf Phone/Tablet (< lg): 1-Tap Ausklapp-Button für Filter & Batch-Aktionen */}
                                <button
                                    type="button"
                                    onClick={() => setShowMobileGridTools(v => !v)}
                                    className={`lg:hidden px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                                        showMobileGridTools
                                            ? 'bg-blue-600 border-blue-600 text-white'
                                            : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                    }`}
                                >
                                    <Icon name="Filter" size={13} className={showMobileGridTools ? 'text-white' : ''} />
                                    <span>{safeT(t, 'btnFilterActions', 'Filter & Aktionen')}</span>
                                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${showMobileGridTools ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                                        {selectedAssets.size}/{filteredAssets.length}
                                    </span>
                                    <Icon name={showMobileGridTools ? 'ChevronUp' : 'ChevronDown'} size={11} className={showMobileGridTools ? 'text-white' : ''} />
                                </button>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="hidden lg:inline text-xs font-mono font-bold text-gray-500 dark:text-gray-400 mr-1">
                                    {selectedAssets.size} / {filteredAssets.length} {safeT(t, 'liveEditorMarked', 'markiert')}
                                </span>

                                <button
                                    type="button"
                                    onClick={toggleLiveViewPref}
                                    className={`hidden sm:flex items-center gap-1.5 text-xs font-bold border px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                                        useLiveCardsView
                                            ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-blue-400'
                                    }`}
                                    title={useLiveCardsView ? safeT(t, 'titleSwitchToTableView', 'Zur Tabellenansicht wechseln') : safeT(t, 'titleSwitchToCardView', 'Zur Touch-Kartenansicht wechseln')}
                                >
                                    <Icon name={useLiveCardsView ? 'LayoutGrid' : 'Table'} size={13} />
                                    <span className="hidden xl:inline">{useLiveCardsView ? safeT(t, 'labelCardsView', 'Karten') : safeT(t, 'labelTableView', 'Tabelle')}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleBulkSync}
                                    disabled={isSyncing || selectedAssets.size === 0 || !hasKeys}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors shrink-0 ${isSyncing || selectedAssets.size === 0 || !hasKeys ? 'bg-gray-200 text-gray-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500 border border-gray-200 dark:border-slate-700' : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'}`}
                                    title={safeT(t, 'btnBulkSync', 'Markierte aktualisieren')}
                                >
                                    <Icon name={isSyncing ? 'Loader' : 'RefreshCw'} className={isSyncing ? 'animate-spin' : ''} size={13} />
                                    <span className="hidden sm:inline">{isSyncing ? safeT(t, 'btnSyncRunning', 'Sync läuft...') : safeT(t, 'btnBulkSync', 'Markierte aktualisieren')}</span>
                                </button>
                            </div>
                        </div>

                        {/* Sekundäre Filter & Batch-Aktionen: auf Desktop immer sichtbar (lg:flex), auf Phone/Tablet per Klick ausklappbar */}
                        <div className={`${showMobileGridTools ? 'flex' : 'hidden lg:flex'} flex-wrap justify-between items-center gap-2 pt-2 border-t border-gray-200/70 dark:border-slate-800`}>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={onlyValidTickers}
                                        onChange={(e) => setOnlyValidTickers(e.target.checked)}
                                        className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                                    />
                                    {safeT(t, 'liveEditorOnlyTicker', 'Nur mit Ticker')}
                                </label>

                                <select
                                    value={eodhdPlan}
                                    onChange={(e) => setEodhdPlan(e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                                    title={safeT(t, 'titleEodhdPlanSelect', 'EODHD Abo-Stufe wählen (vermeidet unnötige 403-Calls auf /api/fundamentals/)')}
                                >
                                    <option value="auto">EODHD: Auto</option>
                                    <option value="allworld">All-World ($19.99)</option>
                                    <option value="intraday">Intraday ($29.99)</option>
                                    <option value="fundamentals">Fundamentals ($59.99)</option>
                                </select>

                                <div className="inline-flex items-center bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 text-[11px] font-bold">
                                    <button
                                        type="button"
                                        onClick={() => setSparklineMode('market')}
                                        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${sparklineMode === 'market' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-800 dark:hover:text-gray-200'}`}
                                        title={safeT(t, 'titleSparklineMarket', 'Reine Börsenkurs-Performance')}
                                    >
                                        {safeT(t, 'sparklineMarketBtn', 'Spikes: Börse')}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSparklineMode('total')}
                                        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${sparklineMode === 'total' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-800 dark:hover:text-gray-200'}`}
                                        title={safeT(t, 'titleSparklineTotal', 'Absolute Performance inkl. kumulierter Dividenden')}
                                    >
                                        {safeT(t, 'sparklineTotalBtn', 'Absolut (+Div.)')}
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={fetchLiveMetrics}
                                    disabled={isFetchingMetrics || !hasKeys}
                                    className="flex items-center gap-1.5 text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-45"
                                >
                                    {isFetchingMetrics ? <Icon name="Loader" className="animate-spin" size={13}/> : <Icon name="Activity" size={13}/>}
                                    <span>{safeT(t, 'btnLoadLiveMetrics', 'Live-Kurse')}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={handleBulkFetchAllWorld}
                                    disabled={isFetchingMetrics || !finKeys?.eodhd}
                                    className="flex items-center gap-1.5 text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-45"
                                    title={safeT(t, 'titleBulkAllWorld', 'Lädt EODHD All-World-Profile, Dividendenhistorie, Splits, RSI & SMA')}
                                >
                                    <Icon name="DollarSign" size={13} />
                                    <span>{safeT(t, 'btnLoadAllWorldBatch', 'Div. & Profile')}</span>
                                </button>

                                {LogoService && (
                                    <button
                                        type="button"
                                        onClick={handleBulkLogoSync}
                                        disabled={isSyncingLogos || filteredAssets.length === 0}
                                        className="flex items-center gap-1.5 text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-45"
                                        title={safeT(t, 'titleBulkLogos', 'Lädt fehlende Firmen- & Banklogos in den lokalen Offline-Cache')}
                                    >
                                        <Icon name={isSyncingLogos ? 'Loader' : 'Image'} className={isSyncingLogos ? 'animate-spin' : ''} size={13} />
                                        <span>{isSyncingLogos ? `${logoSyncProgress}` : (selectedAssets.size > 0 ? safeT(t, 'btnLogosSelected', 'Logos (Mark.)') : safeT(t, 'btnLogosAll', 'Logos'))}</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={toggleLiveViewPref}
                                    className={`sm:hidden flex items-center gap-1.5 text-xs font-bold border px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                                        useLiveCardsView
                                            ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700'
                                    }`}
                                >
                                    <Icon name={useLiveCardsView ? 'LayoutGrid' : 'Table'} size={13} />
                                    <span>{useLiveCardsView ? safeT(t, 'labelCardsView', 'Karten') : safeT(t, 'labelTableView', 'Tabelle')}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 overflow-auto border border-gray-200 dark:border-slate-700 rounded-b-xl finspa-scrollbar">
                        {useLiveCardsView ? (
                            <div className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 bg-gray-50/50 dark:bg-slate-950/30">
                                {filteredAssets.length === 0 ? (
                                    <div className="col-span-full p-8 text-center text-gray-500 italic text-xs">
                                        {safeT(t, 'msgNoAssetsFound', 'Keine passenden Assets gefunden.')}
                                    </div>
                                ) : filteredAssets.map(asset => {
                                    const { price, date, isApi } = getLatestPriceInfo(asset);
                                    const isSelected = selectedAssets.has(asset.id);
                                    const metrics = liveMetrics[asset.id];
                                    const fundData = expandedFundamentals[asset.id];
                                    const isFundExpanded = !!fundData;
                                    const acMap = { stock: ['acStock', 'Aktie'], fund: ['acFund', 'Fonds / ETF'], crypto: ['acCrypto', 'Krypto'], pension_fund: ['acPensionFund', 'Vorsorge Fonds'], pension_3a_fund: ['acPension3aFund', 'Säule 3a Fonds'], managed_fund: ['acManagedFund', 'Verwaltet'], pension_3a_managed: ['acPension3aManaged', '3a Verwaltet'] };
                                    const acEntry = acMap[asset.assetClass];
                                    const acLbl = acEntry ? safeT(t, acEntry[0], acEntry[1]) : asset.assetClass;
                                    const rawY = Number(fundData?.yield || 0);
                                    const yieldPct = rawY > 0 ? Number((rawY > 1 ? rawY : rawY * 100).toFixed(2)) : 0;

                                    return (
                                        <div
                                            key={`livecard_${asset.id}`}
                                            className={`fb-android-tile p-3.5 rounded-2xl bg-white dark:bg-slate-900 border transition-all flex flex-col justify-between gap-3 ${
                                                isSelected
                                                    ? 'border-blue-500 ring-2 ring-blue-500/15 bg-blue-50/20 dark:bg-blue-950/20'
                                                    : 'border-slate-200 dark:border-slate-800'
                                            }`}
                                        >
                                            {/* Kopfzeile: Auswahl + Logo + Name + Preis */}
                                            <div className="flex items-start justify-between gap-2.5">
                                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => toggleAssetSelection(asset.id)}
                                                        className="w-4 h-4 mt-1 text-blue-600 rounded cursor-pointer shrink-0"
                                                    />
                                                    {AssetLogo && (
                                                        <AssetLogo node={asset} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={32} showMonogram={true} rounded="rounded-lg" />
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-bold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 break-words">
                                                            {asset.name}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-400 font-semibold mt-1">
                                                            <span>{acLbl}</span>
                                                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{asset.currency}</span>
                                                            {Number(asset.ter) > 0 && <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">TER {asset.ter}%</span>}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="text-right shrink-0">
                                                    <div className="font-mono font-extrabold text-sm text-slate-900 dark:text-white tabular-nums">
                                                        {price > 0
                                                            ? (fCur ? fCur(price, asset.currency || baseCurrency) : `${price.toFixed(2)} ${asset.currency || baseCurrency}`)
                                                            : '–'}
                                                    </div>
                                                    {metrics && (
                                                        <div className={`text-[11px] font-mono font-bold tabular-nums ${metrics.change >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                            {metrics.change >= 0 ? '+' : ''}{Number(metrics.change_p || 0).toFixed(2)}%
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Ticker-Eingabe + Profil/Dividenden Button */}
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={asset.ticker || ''}
                                                    onChange={e => handleInlineUpdate(asset.id, 'ticker', e.target.value.toUpperCase())}
                                                    placeholder="z.B. AAPL.US"
                                                    className="fb-touch-field flex-1 min-w-0 px-3 py-1.5 text-xs font-mono font-bold uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleFundamentals(asset)}
                                                    disabled={loadingFundId === asset.id}
                                                    className={`fb-touch-btn px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                                                        isFundExpanded
                                                            ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400'
                                                    }`}
                                                >
                                                    <Icon name={loadingFundId === asset.id ? 'Loader' : 'BarChart2'} size={13} className={loadingFundId === asset.id ? 'animate-spin' : (isFundExpanded ? 'text-white' : '')} />
                                                    <span>{safeT(t, 'btnDetailsShort', 'Profil')}</span>
                                                </button>
                                            </div>

                                            {/* Sparkline & Sync-Status */}
                                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center gap-2 overflow-hidden">
                                                    <AssetGridSparkline
                                                        asset={asset}
                                                        dates={sparklineDates}
                                                        isBaseCurrency={false}
                                                        baseCurrency={baseCurrency}
                                                        sparklineMode={sparklineMode}
                                                        t={t}
                                                    />
                                                </div>
                                                {isApi ? (
                                                    <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-1 rounded-lg text-[10px] font-bold font-mono shrink-0">
                                                        <Icon name="Check" size={11} /> {formatDateLocal(date)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400 italic shrink-0">
                                                        {formatDateLocal(date)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Kompaktes Profil / Dividenden-Panel direkt in der Touch-Karte */}
                                            {isFundExpanded && (
                                                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                                                            {fundData.sector || fundData.source || 'All-World Profil'}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleFundamentals(asset, true)}
                                                            disabled={loadingFundId === asset.id}
                                                            className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-blue-600 dark:text-blue-400 cursor-pointer shrink-0"
                                                        >
                                                            <Icon name="RefreshCw" size={11} />
                                                        </button>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                                                        {yieldPct > 0 && (
                                                            <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold">
                                                                Yield: {yieldPct.toFixed(2)}%
                                                            </div>
                                                        )}
                                                        {Number(fundData.high52) > 0 && (
                                                            <div className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                                                                52W: {Number(fundData.low52 || 0).toFixed(1)}–{Number(fundData.high52).toFixed(1)}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                        <table className="w-full text-left text-sm border-collapse bg-white dark:bg-slate-900">
                            <thead className="bg-gray-100 dark:bg-slate-800 sticky top-0 z-10 shadow-sm">
                                <tr>
                                    <th className="p-3 w-10 border-b border-gray-200 dark:border-slate-700">
                                        <input type="checkbox" checked={selectedAssets.size === filteredAssets.length && filteredAssets.length > 0} onChange={handleSelectAll} className="w-4 h-4 text-blue-600 rounded cursor-pointer" />
                                    </th>
                                    <th className="p-3 font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">{safeT(t, 'colAssetName', 'Asset Name')}</th>
                                    <th className="p-3 font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">{safeT(t, 'colTicker', 'Ticker (API)')}</th>
                                    <th className="p-3 font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700 text-right">{safeT(t, 'colToday', 'Heute (%)')}</th>
                                    <th className="p-3 font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700 text-right">{safeT(t, 'colLocalPrice', 'Lokaler Kurs')}</th>
                                    <th className="p-3 font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700 text-center w-64">{safeT(t, 'colTrend', 'Trend (6M)')}</th>
                                    <th className="p-3 font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-slate-700">{safeT(t, 'colLastSync', 'Letzter API Sync')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                                {filteredAssets.map(asset => {
                                    const { price, date, isApi } = getLatestPriceInfo(asset);
                                    const isSelected = selectedAssets.has(asset.id);
                                    const metrics = liveMetrics[asset.id];
                                    const fundData = expandedFundamentals[asset.id];
                                    const isFundExpanded = !!fundData;
                                    
                                    return (
                                        <React.Fragment key={asset.id}>
                                            <tr className={`hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors ${isSelected ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''}`}>
                                                <td className="p-3 text-center">
                                                    <input type="checkbox" checked={isSelected} onChange={() => toggleAssetSelection(asset.id)} className="w-4 h-4 text-blue-600 rounded cursor-pointer" />
                                                </td>
                                                <td className="p-3">
                                                    <div className="flex items-center gap-2.5">
                                                        {AssetLogo && (
                                                            <AssetLogo node={asset} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={26} showMonogram={true} rounded="rounded-lg" />
                                                        )}
                                                        <div className="min-w-0">
                                                    <div className="font-bold text-slate-800 dark:text-slate-200">{asset.name}</div>
                                                    <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold flex flex-wrap items-center gap-1.5 mt-0.5">
                                                        <span>{(() => {
                                                            const acMap = { stock: ['acStock', 'Aktie'], fund: ['acFund', 'Fonds / ETF'], crypto: ['acCrypto', 'Krypto'], pension_fund: ['acPensionFund', 'Vorsorge Fonds'], pension_3a_fund: ['acPension3aFund', 'Säule 3a Fonds'], managed_fund: ['acManagedFund', 'Verwaltet'], pension_3a_managed: ['acPension3aManaged', '3a Verwaltet'] };
                                                            const entry = acMap[asset.assetClass];
                                                            return entry ? safeT(t, entry[0], entry[1]) : asset.assetClass;
                                                        })()}</span>
                                                        <span className="bg-gray-100 dark:bg-slate-800 px-1 py-0.5 rounded">{asset.currency}</span>
                                                        {Number(asset.ter) > 0 && <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1 py-0.5 rounded font-mono">TER {asset.ter}%</span>}
                                                        {Number(asset.targetWeight) > 0 && <span className="bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 px-1 py-0.5 rounded font-mono">Ziel {asset.targetWeight}%</span>}
                                                    </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-3 flex items-center gap-2">
                                                    <input 
                                                        type="text" 
                                                        value={asset.ticker || ''} 
                                                        onChange={e => handleInlineUpdate(asset.id, 'ticker', e.target.value.toUpperCase())}
                                                        placeholder="z.B. AAPL.US"
                                                        className="w-28 p-1.5 text-xs font-mono uppercase bg-transparent border border-gray-300 dark:border-slate-600 rounded hover:bg-white dark:hover:bg-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleFundamentals(asset)}
                                                        disabled={loadingFundId === asset.id}
                                                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                                                            isFundExpanded
                                                                ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                                                : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600'
                                                        }`}
                                                        title={safeT(t, 'btnShowFundamentals', 'All-World-Profil, Dividendenhistorie & Kennzahlen anzeigen')}
                                                    >
                                                        <Icon name={loadingFundId === asset.id ? 'Loader' : 'BarChart2'} size={13} className={loadingFundId === asset.id ? 'animate-spin' : ''} />
                                                        <span className="hidden lg:inline">{safeT(t, 'btnDetailsShort', 'Profil')}</span>
                                                    </button>
                                                </td>
                                                <td className="p-3 text-right">
                                                    {metrics ? (
                                                        <div className={`font-mono font-bold ${metrics.change >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                            {metrics.change >= 0 ? '+' : ''}{metrics.change_p.toFixed(2)}%
                                                            <div className="text-[10px] opacity-70">
                                                                {metrics.change >= 0 ? '+' : ''}{metrics.change.toFixed(2)} {asset.currency}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-300 dark:text-slate-600">-</span>
                                                    )}
                                                </td>
                                                <td className="p-3 text-right">
                                                    <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                                        {price > 0 ? (
                                                            asset.currency && asset.currency !== baseCurrency ? (
                                                                <div className="flex flex-col items-end">
                                                                    <span>{fCur ? fCur(price * (asset.exchangeRate || 1), baseCurrency) : (price * (asset.exchangeRate || 1)).toLocaleString('de-CH', {minimumFractionDigits: 2})}</span>
                                                                    <span className="text-[10px] text-gray-500 mt-0.5 whitespace-nowrap">
                                                                        {fCur ? fCur(price, asset.currency) : price.toLocaleString('de-CH', {minimumFractionDigits: 2})} | FX: {asset.exchangeRate || 1}
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                fCur ? fCur(price, baseCurrency) : price.toLocaleString('de-CH', {minimumFractionDigits: 2})
                                                            )
                                                        ) : '-'}
                                                    </div>
                                                    {metrics && metrics.price && metrics.price !== price && (
                                                        <div className="text-[10px] text-blue-500 font-mono mt-1" title="Kurs der Live-Metrik">Live: {metrics.price.toFixed(2)}</div>
                                                    )}
                                                </td>
                                                
                                                <td className="p-3 align-middle">
                                                    <div className="flex justify-center gap-4">
                                                        <AssetGridSparkline 
                                                            asset={asset} 
                                                            dates={sparklineDates} 
                                                            isBaseCurrency={false} 
                                                            baseCurrency={baseCurrency} 
                                                            sparklineMode={sparklineMode}
                                                            t={t}
                                                        />
                                                        
                                                        {asset.currency && asset.currency !== baseCurrency && (
                                                            <AssetGridSparkline 
                                                                asset={asset} 
                                                                dates={sparklineDates} 
                                                                isBaseCurrency={true} 
                                                                fxRates={sparklineFxRates} 
                                                                baseCurrency={baseCurrency} 
                                                                sparklineMode={sparklineMode}
                                                                t={t}
                                                            />
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="p-3">
                                                    {isApi ? (
                                                        <span className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-1 rounded text-xs font-bold font-mono">
                                                            <Icon name="Check" size={12}/> {formatDateLocal(date)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs text-gray-400 italic">Nie (Manuell: {formatDateLocal(date)})</span>
                                                    )}
                                                </td>
                                            </tr>
                                            {isFundExpanded && (() => {
                                                const rawY = Number(fundData.yield || 0);
                                                const yieldPct = rawY > 0 ? Number((rawY > 1 ? rawY : rawY * 100).toFixed(2)) : 0;
                                                const curAssetYield = Number(asset.forwardYield || 0);
                                                const isYieldApplied = yieldPct > 0 && Math.abs(curAssetYield - yieldPct) < 0.05;
                                                const divHistory = Array.isArray(fundData.dividendHistory) ? fundData.dividendHistory : [];
                                                const splitHistory = Array.isArray(fundData.splitHistory) ? fundData.splitHistory : [];
                                                const h52 = Number(fundData.high52 || 0);
                                                const l52 = Number(fundData.low52 || 0);
                                                const curP = Number(fundData.lastClose || metrics?.price || price || 0);
                                                const rangePct = (h52 > l52 && curP > 0) ? Math.max(0, Math.min(100, ((curP - l52) / (h52 - l52)) * 100)) : null;

                                                const svgDivs = divHistory.slice(0, 12).reverse();
                                                const maxSvgDiv = Math.max(0.0001, ...svgDivs.map(d => Number(d.value || 0)));

                                                return (
                                                <tr className="bg-gray-50/90 dark:bg-slate-900/90 border-b border-gray-200 dark:border-slate-800">
                                                    <td colSpan="7" className="p-4 sm:p-5">
                                                        <div className="bg-white dark:bg-slate-950/70 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xs">
                                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100 dark:border-slate-800">
                                                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                                                    <span className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                                                        <Icon name="Globe" size={14} className="text-blue-600 dark:text-blue-400" />
                                                                        <span>{fundData.source === 'eodhd_fundamentals' ? 'EODHD Fundamentals + All-World' : (fundData.source === 'alphavantage' ? 'Alpha Vantage Overview' : 'EODHD All-World Profil ($19.99)')}</span>
                                                                    </span>
                                                                    {fundData.endpointsOk?.eod && <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">EOD ✓ ({fundData.eodCount || 0}T)</span>}
                                                                    {fundData.endpointsOk?.div && <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Dividenden ✓ ({divHistory.length})</span>}
                                                                    {fundData.endpointsOk?.splits && <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[10px] font-bold text-blue-700 dark:text-blue-300">Splits ✓ ({splitHistory.length})</span>}
                                                                    {fundData.yieldBasisNote && <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 text-[10px] font-mono text-gray-500">Basis: {fundData.yieldBasisNote}</span>}
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleToggleFundamentals(asset, true)}
                                                                    disabled={loadingFundId === asset.id}
                                                                    className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                                                                >
                                                                    <Icon name={loadingFundId === asset.id ? 'Loader' : 'RefreshCw'} size={12} className={loadingFundId === asset.id ? 'animate-spin' : ''} />
                                                                    <span>{safeT(t, 'btnReloadLive', 'Neu laden')}</span>
                                                                </button>
                                                            </div>

                                                            {Array.isArray(fundData.errors) && fundData.errors.length > 0 && (
                                                                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-800 dark:text-amber-300 font-mono">
                                                                    {fundData.errors.join(' | ')}
                                                                </div>
                                                            )}

                                                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                                                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 col-span-2 sm:col-span-1 lg:col-span-2 flex flex-col justify-between gap-2">
                                                                    <div>
                                                                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{safeT(t, 'fundDivYield', 'Div. Rendite (TTM)')}</div>
                                                                        <div className="flex items-baseline gap-2 mt-0.5">
                                                                            <span className="font-mono font-black text-base text-slate-900 dark:text-white">
                                                                                {yieldPct > 0 ? `${yieldPct.toFixed(2)}%` : '—'}
                                                                            </span>
                                                                            {fundData.ttmDividend > 0 && (
                                                                                <span className="text-[10px] font-mono text-gray-500">
                                                                                    ({fundData.ttmDividend.toFixed(3)} {asset.currency}/Stk.)
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {yieldPct > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                const updates = { forwardYield: yieldPct };
                                                                                if (Array.isArray(fundData.payoutMonths) && fundData.payoutMonths.length > 0) {
                                                                                    updates.payoutMonths = fundData.payoutMonths.join(',');
                                                                                }
                                                                                if (fundData.inferredInterval) {
                                                                                    updates.payoutFrequency = fundData.inferredInterval;
                                                                                }
                                                                                if (fundData.exDate) {
                                                                                    updates.exDividendDate = fundData.exDate;
                                                                                }
                                                                                handleInlineUpdateMulti(asset.id, updates);
                                                                                if (showToast) {
                                                                                    const mTxt = updates.payoutMonths ? ` • Mt: ${updates.payoutMonths}` : '';
                                                                                    showToast(`${asset.name}: ${safeT(t, 'msgYieldApplied', 'Dividendenrendite übernommen')} (${yieldPct.toFixed(2)}%${mTxt})`, 'success');
                                                                                }
                                                                            }}
                                                                            className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                                                                isYieldApplied
                                                                                    ? 'bg-emerald-600 text-white'
                                                                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                                                                            }`}
                                                                        >
                                                                            <Icon name="Check" size={12} />
                                                                            <span>
                                                                                {isYieldApplied
                                                                                    ? `${safeT(t, 'lblYieldSaved', 'Übernommen')} (${curAssetYield.toFixed(2)}%)`
                                                                                    : safeT(t, 'btnApplyYieldAndMonths', 'Rendite & Monate übernehmen')}
                                                                            </span>
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800">
                                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{safeT(t, 'fundExDate', 'Letztes Ex-Datum')}</div>
                                                                    <div className="font-mono font-bold text-sm text-slate-800 dark:text-slate-100 mt-1">{formatDateLocal(fundData.exDate)}</div>
                                                                    {fundData.payoutMonths?.length > 0 && (
                                                                        <div className="text-[10px] font-mono text-gray-500 mt-0.5 truncate" title={fundData.payoutMonths.join(', ')}>
                                                                            Mt: {fundData.payoutMonths.join(', ')}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800">
                                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{safeT(t, 'fund52W', '52W Tief / Hoch')}</div>
                                                                    <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-100 mt-1">
                                                                        {h52 > 0 && l52 > 0 ? `${l52.toFixed(2)} – ${h52.toFixed(2)}` : '—'}
                                                                    </div>
                                                                    {rangePct !== null && (
                                                                        <div className="mt-2">
                                                                            <div className="h-1.5 w-full bg-gray-200 dark:bg-slate-700 rounded-full relative">
                                                                                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${rangePct}%` }} />
                                                                                <span className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-slate-900 dark:bg-white border-2 border-blue-500" style={{ left: `calc(${rangePct}% - 5px)` }} />
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800">
                                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">RSI (14) / 1J</div>
                                                                    <div className="font-mono font-black text-sm text-slate-800 dark:text-slate-100 mt-1">
                                                                        {fundData.rsi14 !== null && fundData.rsi14 !== undefined ? Number(fundData.rsi14).toFixed(1) : '—'}
                                                                    </div>
                                                                    {fundData.return1Y !== null && fundData.return1Y !== undefined && (
                                                                        <div className={`text-[11px] font-mono font-bold mt-0.5 ${fundData.return1Y >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                                            1J: {fundData.return1Y >= 0 ? '+' : ''}{Number(fundData.return1Y).toFixed(1)}%
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800">
                                                                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">SMA 50 / 200</div>
                                                                    <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-100 mt-1">
                                                                        {fundData.sma50 ? Number(fundData.sma50).toFixed(2) : '—'} / {fundData.sma200 ? Number(fundData.sma200).toFixed(2) : '—'}
                                                                    </div>
                                                                    {fundData.lastSplit && (
                                                                        <div className="text-[10px] font-mono text-gray-500 mt-1 truncate">Split: {fundData.lastSplit}</div>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-gray-100 dark:border-slate-800">
                                                                <div className="lg:col-span-7">
                                                                    <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2 flex items-center justify-between">
                                                                        <span>{safeT(t, 'titleDividendHistory', 'Dividenden-Historie (EODHD /api/div)')}</span>
                                                                        <span className="font-mono">{divHistory.length} {safeT(t, 'labelEntries', 'Einträge')}</span>
                                                                    </div>
                                                                    {divHistory.length === 0 ? (
                                                                        <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-900 border border-dashed border-gray-200 dark:border-slate-800 text-xs text-gray-400 text-center">
                                                                            {safeT(t, 'msgNoDivHistory', 'Keine Dividenden-Historie für diesen Ticker gefunden (z. B. thesaurierender ETF oder Wachstumstitel).')}
                                                                        </div>
                                                                    ) : (
                                                                        <div className="max-h-48 overflow-y-auto finspa-scrollbar border border-gray-200 dark:border-slate-800 rounded-xl">
                                                                            <table className="w-full text-left text-xs">
                                                                                <thead className="bg-gray-50 dark:bg-slate-900 sticky top-0 text-[10px] uppercase text-gray-500">
                                                                                    <tr>
                                                                                        <th className="py-1.5 px-3">Ex-Datum</th>
                                                                                        <th className="py-1.5 px-3">Zahltag</th>
                                                                                        <th className="py-1.5 px-3 text-right">Betrag / Stk.</th>
                                                                                        <th className="py-1.5 px-3 text-right">Periode</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="divide-y divide-gray-100 dark:divide-slate-800/70 font-mono">
                                                                                    {divHistory.slice(0, 24).map((d, di) => (
                                                                                        <tr key={di} className="hover:bg-gray-50 dark:hover:bg-slate-900/50">
                                                                                            <td className="py-1.5 px-3 text-slate-700 dark:text-slate-200">{formatDateLocal(d.date)}</td>
                                                                                            <td className="py-1.5 px-3 text-gray-500">{formatDateLocal(d.paymentDate)}</td>
                                                                                            <td className="py-1.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                                                                                {Number(d.value).toFixed(4)} {d.currency || asset.currency}
                                                                                            </td>
                                                                                            <td className="py-1.5 px-3 text-right text-gray-400 font-sans text-[10px]">{d.period || '—'}</td>
                                                                                        </tr>
                                                                                    ))}
                                                                                </tbody>
                                                                            </table>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                                                                    {svgDivs.length > 0 && (
                                                                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800">
                                                                            <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                                                                                {safeT(t, 'titleDivTrendChart', 'Ausschüttungsverlauf (letzte 12)')}
                                                                            </div>
                                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 96" width="100%" height="96" data-pdf-chart="true" data-pdf-title={`${asset.name} Dividends`}>
                                                                                {svgDivs.map((dv, idx) => {
                                                                                    const step = 304 / Math.max(1, svgDivs.length);
                                                                                    const bw = Math.max(8, step - 6);
                                                                                    const bh = Math.max(4, (Number(dv.value || 0) / maxSvgDiv) * 64);
                                                                                    const bx = 8 + idx * step;
                                                                                    const by = 74 - bh;
                                                                                    return (
                                                                                        <g key={idx}>
                                                                                            <rect x={bx.toFixed(1)} y={by.toFixed(1)} width={bw.toFixed(1)} height={bh.toFixed(1)} rx="3" fill="#10b981" />
                                                                                            <text x={(bx + bw / 2).toFixed(1)} y="88" textAnchor="middle" fill="#64748b" fontSize="7.5" fontFamily="Arial, sans-serif">
                                                                                                {String(dv.date || '').slice(2, 7)}
                                                                                            </text>
                                                                                        </g>
                                                                                    );
                                                                                })}
                                                                            </svg>
                                                                        </div>
                                                                    )}

                                                                    {splitHistory.length > 0 && (
                                                                        <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 text-[11px]">
                                                                            <div className="text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">Splits ({splitHistory.length})</div>
                                                                            <div className="flex flex-wrap gap-1.5 font-mono">
                                                                                {splitHistory.slice(0, 6).map((sp, si) => (
                                                                                    <span key={si} className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                                                                                        {formatDateLocal(sp.date)}: {sp.splitFrom}:{sp.splitTo}
                                                                                    </span>
                                                                                ))}
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                                );
                                            })()}
                                        </React.Fragment>
                                    );
                                })}
                                {filteredAssets.length === 0 && (
                                    <tr>
                                        <td colSpan="7" className="p-8 text-center text-gray-500 italic">
                                            {safeT(t, 'msgNoAssetsFound', 'Keine passenden Assets gefunden.')}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                        )}
                    </div>
                </div>
            )}

            {activeTab === 'charts' && (
                <div className="flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-3.5 sm:p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                                <Icon name="Activity" size={18} className="text-blue-600 dark:text-blue-400 shrink-0"/>
                                <span>{safeT(t, 'titlePerformanceAnalyser', 'Performance Analyser')}</span>
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{safeT(t, 'subPerformanceAnalyser', 'Historische Daten inkl. Indikatoren und Intraday-Support.')}</p>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row sm:items-center flex-wrap gap-2.5 bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-xl border border-gray-200 dark:border-slate-700">
                            <div className="flex flex-wrap items-center gap-2">
                                <select 
                                    value={chartMode} 
                                    onChange={(e) => setChartMode(e.target.value)}
                                    className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                                >
                                    <option value="normalized">{safeT(t, 'chartModeRelative', 'Relativ (%)')}</option>
                                    <option value="absolute">{safeT(t, 'chartModeAbsolute', 'Absolut (Preis)')}</option>
                                    <option value="candlestick">{safeT(t, 'chartModeCandlestick', 'Candlestick (OHLC)')}</option>
                                </select>

                                <select 
                                    value={indicator} 
                                    onChange={(e) => setIndicator(e.target.value)}
                                    disabled={chartMode === 'normalized'}
                                    className={`bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer ${chartMode === 'normalized' ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    <option value="none">{safeT(t, 'indicatorNone', 'Kein Indikator')}</option>
                                    <option value="sma50">SMA 50</option>
                                    <option value="sma200">SMA 200</option>
                                    <option value="ema20">EMA 20</option>
                                    <option value="bollinger">Bollinger Bands</option>
                                </select>

                                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-600 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer select-none" title={`Historische Kurse in ${baseCurrency} umrechnen`}>
                                    <input type="checkbox" checked={useBaseFx} onChange={e => setUseBaseFx(e.target.checked)} className="rounded text-blue-600" />
                                    <span>FX: {baseCurrency}</span>
                                </label>
                            </div>

                            <div className="hidden lg:block w-px h-6 bg-gray-300 dark:bg-slate-600"></div>
                            
                            <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
                                <div className="inline-flex bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 gap-0.5">
                                    {['1m', '6m', 'ytd', '1y', '5y'].map(tf => (
                                        <button 
                                            key={tf} 
                                            type="button"
                                            onClick={() => setChartTimeframe(tf)}
                                            className={`px-2.5 py-1 text-xs font-bold rounded-md uppercase transition-colors cursor-pointer ${chartTimeframe === tf ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800'}`}
                                        >
                                            {tf}
                                        </button>
                                    ))}
                                </div>
                                
                                <button 
                                    type="button"
                                    onClick={fetchChartData}
                                    disabled={isLoadingCharts || selectedAssets.size === 0 || !hasKeys}
                                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${isLoadingCharts || selectedAssets.size === 0 || !hasKeys ? 'bg-gray-200 text-gray-400 cursor-not-allowed dark:bg-slate-700' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-xs cursor-pointer'}`}
                                >
                                    {isLoadingCharts ? <Icon name="Loader" className="animate-spin text-white" size={13}/> : <Icon name="Play" className="text-white" size={13}/>}
                                    <span>{safeT(t, 'btnRenderChart', 'Rendern')}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="relative grid grid-cols-1 xl:grid-cols-2 gap-4">
                        {isLoadingCharts && (
                            <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center rounded-2xl">
                                <Icon name="Loader" className="animate-spin text-blue-500 mb-3" size={30} />
                                <p className="font-bold text-xs sm:text-sm text-slate-700 dark:text-slate-300">{safeT(t, 'msgLoadingMarketData', 'Lade Marktdaten...')}</p>
                            </div>
                        )}
                        
                        <div className="bg-slate-50/40 dark:bg-slate-950/40 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden">
                            <div className="px-4 py-2.5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-900/60 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between">
                                <span>{safeT(t, 'titleHistoryEod', 'Historie (EOD)')} — {chartTimeframe.toUpperCase()}</span>
                            </div>
                            <div className="relative h-[280px] sm:h-[340px] w-full p-2.5 sm:p-4">
                                {historyChartData && historyChartData.datasets.length > 0 ? (
                                    <UniversalChart 
                                        engine={data?.settings?.chartEngine || 'echarts'} 
                                        type={chartMode === 'candlestick' ? 'candlestick' : 'line'} 
                                        height="100%" 
                                        labels={historyChartData.labels} 
                                        datasets={historyChartData.datasets} 
                                    />
                                ) : (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
                                        <Icon name="BarChart2" size={42} className="mb-3 opacity-20 text-blue-500"/>
                                        <p className="text-xs sm:text-sm">{safeT(t, 'msgNoHistoryData', 'Keine Historiendaten.')}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-slate-50/40 dark:bg-slate-950/40 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden">
                            <div className="px-4 py-2.5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-900/60 text-xs font-bold text-slate-600 dark:text-slate-300">
                                {safeT(t, 'titleIntraday', 'Intraday / Real-Time - Aktueller Handelstag')}
                            </div>
                            <div className="relative h-[280px] sm:h-[340px] w-full p-2.5 sm:p-4">
                                {intradayChartData && intradayChartData.datasets.length > 0 ? (
                                    <UniversalChart 
                                        engine={data?.settings?.chartEngine || 'echarts'} 
                                        type={chartMode === 'candlestick' ? 'candlestick' : 'line'} 
                                        height="100%" 
                                        labels={intradayChartData.labels} 
                                        datasets={intradayChartData.datasets} 
                                    />
                                ) : (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 text-center px-4">
                                        <Icon name="Activity" size={42} className="mb-3 opacity-20 text-blue-500"/>
                                        <p className="text-xs sm:text-sm font-bold">{safeT(t, 'msgNoIntradayData', 'Keine Intraday-Daten.')}</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            </div>
        </div>
    );
};

module.exports = ApiLiveEditorDashboard;