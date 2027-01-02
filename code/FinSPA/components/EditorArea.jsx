const React = require('react');
const { useState, useEffect, useRef, useMemo } = React; 

const safeRequire = (modPath, fallback = null) => {
  try {
    if (typeof require === 'function') {
      const res = require(modPath);
      if (res !== undefined && res !== null && !(typeof res === 'object' && Object.keys(res).length === 0)) {
        return res.default || res;
      }
    }
  } catch (e) {}
  if (typeof window !== 'undefined') {
    if (typeof window.require === 'function') {
      try {
        const res = window.require(modPath);
        if (res !== undefined && res !== null && !(typeof res === 'object' && Object.keys(res).length === 0)) {
          return res.default || res;
        }
      } catch (e) {}
    }
    if (window.__FinSPAModules) {
      const cleanTarget = String(modPath || '').replace(/^(\.\/|\.\.\/)+/, '');
      const targetFile = cleanTarget.split('/').pop();
      const keys = Object.keys(window.__FinSPAModules);
      const exactKey = keys.find(k => k === cleanTarget || k.endsWith('/' + cleanTarget));
      const matchKey = exactKey || keys.find(k => k.endsWith('/' + targetFile) || k === targetFile);
      if (matchKey) {
        if (typeof window.require === 'function') {
          try {
            const mod = window.require(matchKey);
            if (mod) return mod.default || mod;
          } catch (e) {}
        }
        const m = window.__FinSPAModules[matchKey];
        if (m) {
          const exp = m.exports?.default || m.exports || m;
          if (exp && !(typeof exp === 'object' && Object.keys(exp).length === 0)) return exp;
        }
      }
    }
  }
  return fallback;
};

const Icon = safeRequire('./Icons.jsx') || (({name}) => <span>[{name}]</span>);
const ProjectSecurityGuard = (() => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const k = Object.keys(window.__FinSPAModules).find(x => x === 'utils/ProjectSecurityGuard.js' || x.endsWith('/ProjectSecurityGuard.js'));
      if (k && typeof window.require === 'function') return window.require(k);
    }
  } catch (e) {}
  try { return require('../utils/ProjectSecurityGuard.js'); } catch (e) { return (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null; }
})();
const FormattedDateInput = (() => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const k = Object.keys(window.__FinSPAModules).find(x => x === 'components/FormattedDateInput.jsx' || x.endsWith('/FormattedDateInput.jsx'));
      if (k && typeof window.require === 'function') {
        const m = window.require(k);
        if (m) return m.default || m;
      }
    }
  } catch (e) {}
  try { const m = require('./FormattedDateInput.jsx'); if (m) return m.default || m; } catch (e) {}
  return ({ value, onChange, className, disabled }) => <input type="date" value={value || ''} onChange={onChange} className={className} disabled={disabled} />;
})();
const AssetLogo = safeRequire('./AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;

const DataEngine = safeRequire('../data/DataEngine.jsx') || {};
const { 
  getAllAssets = (banks) => [], 
  getAssetValueAtDate = () => 0, 
  getAssetRawValueAtDate = () => 0, 
  getAssetSharesAtDate = () => 0, 
  getAssetPriceAtDate = () => 0,
  generateId = () => Math.random().toString(36).substr(2, 9),
  defaultBookingCategories = {},
  getBookingFlow = (bk) => {
      let amt = Number(bk?.amount || 0);
      let isPositive = ['Einzahlung', 'Kauf', 'Wertanpassung', 'Dividende', 'Abzahlung'].includes(bk?.type);
      if (bk?.type === 'Wertanpassung' && amt < 0) { isPositive = false; amt = Math.abs(amt); }
      return { isPositive, amount: amt };
  }
} = DataEngine;

const FinBundleAgentEngine = safeRequire('../../api/FinBundleAgentEngine.js') || safeRequire('../api/FinBundleAgentEngine.js') || (typeof window !== 'undefined' && window.FinBundleAgentEngine);
const FinBundleWriteEngine = safeRequire('../../api/FinBundleWriteEngine.js') || safeRequire('../api/FinBundleWriteEngine.js') || (typeof window !== 'undefined' && window.FinBundleWriteEngine);

const AllocationReport = safeRequire('./reports/AllocationReport.jsx') || (() => <div>AllocationReport</div>);
const LiquidityReport = safeRequire('./reports/LiquidityReport.jsx') || (() => <div>LiquidityReport</div>);
const HistoryReport = safeRequire('./reports/HistoryReport.jsx') || (() => <div>HistoryReport</div>);
const TaxReport = safeRequire('./reports/TaxReport.jsx') || (() => <div>TaxReport</div>);
const CategoryFlowReport = safeRequire('./reports/CategoryFlowReport.jsx') || (() => <div>CategoryFlowReport</div>);
const WaterfallReport = safeRequire('./reports/WaterfallReport.jsx') || (() => <div>WaterfallReport</div>);
const PassiveIncomeReport = safeRequire('./reports/PassiveIncomeReport.jsx') || (() => <div>PassiveIncomeReport</div>);
const TopFlowReport = safeRequire('./reports/TopFlowReport.jsx') || (() => <div>TopFlowReport</div>);
const BookingAnalysisReport = safeRequire('./reports/BookingAnalysisReport.jsx') || (() => <div>BookingAnalysisReport</div>);
const FutureReport = safeRequire('./reports/FutureReport.jsx') || (() => <div>FutureReport</div>);
const ScenariosReport = safeRequire('./reports/ScenariosReport.jsx') || (() => <div>ScenariosReport</div>);
const BudgetDashboard = safeRequire('./budget/BudgetDashboard.jsx') || (() => <div>BudgetDashboard</div>);
const BudgetEditor = safeRequire('./budget/BudgetEditor.jsx') || (() => <div>BudgetEditor</div>);
const AssetOverviewReport = safeRequire('./reports/AssetOverviewReport.jsx') || (() => <div>AssetOverviewReport</div>);
const BookkeeperHomeDashboard = safeRequire('./BookkeeperHomeDashboard.jsx') || (() => <div>BookkeeperHomeDashboard</div>);
const AndroidAccountTileHub = safeRequire('./platform/AndroidAccountTileHub.jsx') || (() => <div>AndroidAccountTileHub</div>);
const PlatformRegistry = safeRequire('../platforms/PlatformRegistry.js') || (typeof window !== 'undefined' && window.FinBundlePlatform) || null;
const PensionPerformanceReport = safeRequire('./reports/PensionPerformanceReport.jsx') || (() => <div>PensionPerformanceReport</div>);
const SecuritiesPerformanceReport = safeRequire('./reports/SecuritiesPerformanceReport.jsx') || (() => <div>SecuritiesPerformanceReport</div>);
const DividendCalendarReport = safeRequire('./reports/DividendCalendarReport.jsx') || (() => <div>DividendCalendarReport</div>);
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || safeRequire('../api/UniversalChart.jsx') || window.UniversalChart || (() => null);
const ApiSyncEngine = safeRequire('../../api/ApiSyncEngine.jsx') || safeRequire('../api/ApiSyncEngine.jsx') || { fetchAssetPrice: async () => null };
const ApiLiveEditorDashboard = safeRequire('./ApiLiveEditorDashboard.jsx') || (({t}) => <div className="p-4">{safeT(t, 'errLiveEditorMissing', 'ApiLiveEditorDashboard.jsx fehlt')}</div>);

// --- ROBUSTER AIDASHBOARD RESOLVER ---
const resolveAiDashboard = () => {
  const candidates = ['./ai/AiDashboard.jsx', '../components/ai/AiDashboard.jsx', 'components/ai/AiDashboard.jsx', 'ai/AiDashboard.jsx'];
  for (const path of candidates) {
    const mod = safeRequire(path);
    if (typeof mod === 'function') return mod;
  }
  if (typeof window !== 'undefined') {
    if (typeof window.AiDashboard === 'function') return window.AiDashboard;
    if (window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const foundKey = keys.find(k => k.toLowerCase().includes('aidashboard'));
      if (foundKey) {
        if (typeof window.require === 'function') {
          try {
            const mod = window.require(foundKey);
            if (mod && typeof (mod.default || mod) === 'function') return mod.default || mod;
          } catch (e) {}
        }
        const m = window.__FinSPAModules[foundKey];
        const exp = m?.exports?.default || m?.exports || m;
        if (typeof exp === 'function') return exp;
      }
    }
  }
  return null;
};
const TopLevelAiDashboard = resolveAiDashboard();

const resolveTradingAgentDashboard = () => {
  const candidates = ['./ai/TradingAgentDashboard.jsx', '../components/ai/TradingAgentDashboard.jsx', 'components/ai/TradingAgentDashboard.jsx', 'ai/TradingAgentDashboard.jsx'];
  for (const path of candidates) {
    const mod = safeRequire(path);
    if (typeof mod === 'function') return mod;
  }
  if (typeof window !== 'undefined') {
    if (typeof window.TradingAgentDashboard === 'function') return window.TradingAgentDashboard;
    if (window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const foundKey = keys.find(k => k.toLowerCase().includes('tradingagentdashboard'));
      if (foundKey) {
        if (typeof window.require === 'function') {
          try {
            const mod = window.require(foundKey);
            if (mod && typeof (mod.default || mod) === 'function') return mod.default || mod;
          } catch (e) {}
        }
        const m = window.__FinSPAModules[foundKey];
        const exp = m?.exports?.default || m?.exports || m;
        if (typeof exp === 'function') return exp;
      }
    }
  }
  return null;
};
const TopLevelTradingAgentDashboard = resolveTradingAgentDashboard();
const ReportHeader = safeRequire('./ReportHeader.jsx') || (() => null);
const NotificationCenterDrawer = safeRequire('./NotificationCenterDrawer.jsx') || safeRequire('../components/NotificationCenterDrawer.jsx');
const ActivityNotificationEngine = safeRequire('../../api/ActivityNotificationEngine.js') || safeRequire('../api/ActivityNotificationEngine.js');

const resolveGetFinSpaApiScript = () => {
  if (typeof window !== 'undefined') {
    if (typeof window.getFinSpaApiScript === 'function') return window.getFinSpaApiScript;
    if (window.FinSpaApiInject && typeof window.FinSpaApiInject.getFinSpaApiScript === 'function') {
      return window.FinSpaApiInject.getFinSpaApiScript;
    }
  }
  const mod = safeRequire('../../api/FinSpaApiInject.js') || safeRequire('../api/FinSpaApiInject.js') || safeRequire('api/FinSpaApiInject.js') || null;
  if (mod && typeof mod.getFinSpaApiScript === 'function') return mod.getFinSpaApiScript;
  if (typeof mod === 'function') return mod;
  return null;
};

// --- ROBUSTER PDFTOOLKIT RESOLVER ---
const resolvePdfToolkit = () => {
  try { 
    const mod = require('./print/PdfToolkit.jsx'); 
    if (mod && (mod.exportReport || mod.default?.exportReport)) return mod.default || mod; 
  } catch(e) {}
  try { 
    const mod = require('../print/PdfToolkit.jsx'); 
    if (mod && (mod.exportReport || mod.default?.exportReport)) return mod.default || mod; 
  } catch(e) {}

  if (typeof window !== 'undefined') {
    if (window.PdfToolkit && typeof window.PdfToolkit.exportReport === 'function') return window.PdfToolkit;
    if (window.PdfExportEngine && typeof window.PdfExportEngine.exportReport === 'function') return window.PdfExportEngine;
    if (window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const foundKey = keys.find(k => k.includes('PdfToolkit') || k.includes('PdfExportEngine'));
      if (foundKey) {
        if (typeof window.require === 'function') {
          try { const mod = window.require(foundKey); if (mod) return mod.default || mod; } catch(e) {}
        }
        const m = window.__FinSPAModules[foundKey];
        if (m) return m.exports?.default || m.exports || m;
      }
    }
  }
  return null;
};

const activePdfToolkit = resolvePdfToolkit();
if (typeof window !== 'undefined' && activePdfToolkit) {
    window.PdfToolkit = activePdfToolkit;
    window.PdfExportEngine = activePdfToolkit;
}

const parseRate = (val) => parseFloat(String(val || '1').replace(',', '.'));

const subtractMonthsSafe = (dateInput, months) => {
    const base = dateInput instanceof Date ? dateInput : new Date(dateInput);
    const target = new Date(base.getFullYear(), base.getMonth() - months, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(base.getDate(), maxDay));
    return target;
};

const hasSplitBookings = (asset) => Array.isArray(asset?.bookings) && asset.bookings.some(b => b.type === 'Split');

const calcSplitAwareSharesAtDate = (asset, dateStr) => {
    if (!hasSplitBookings(asset)) {
        return typeof getAssetSharesAtDate === 'function' ? getAssetSharesAtDate(asset, dateStr) : 0;
    }
    let sh = 0;
    const sorted = [...(asset.bookings || [])]
        .filter(b => !b._isAutoValuation && b.date <= dateStr)
        .sort((a, b) => {
            const dDiff = new Date(a.date) - new Date(b.date);
            return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
        });
    sorted.forEach(b => {
        if (b.type === 'Split') {
            const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
            if (ratio > 0) sh = sh * ratio;
            return;
        }
        if (['Kauf', 'Einzahlung'].includes(b.type) && b.shares) sh += Number(b.shares);
        if (['Verkauf', 'Auszahlung'].includes(b.type) && b.shares) sh -= Number(b.shares);
    });
    return Math.abs(sh) < 1e-8 ? 0 : Number(sh.toFixed(6));
};

const calcSplitAwarePriceAtDate = (asset, dateStr) => {
    if (!hasSplitBookings(asset)) {
        return typeof getAssetPriceAtDate === 'function' ? getAssetPriceAtDate(asset, dateStr) : (Number(asset?.price) || 0);
    }
    let price = 0;
    const sorted = [...(asset.bookings || [])]
        .filter(b => !b._isAutoValuation && b.date <= dateStr)
        .sort((a, b) => {
            const dDiff = new Date(a.date) - new Date(b.date);
            return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
        });
    sorted.forEach(b => {
        if (b.type === 'Split') {
            const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
            if (ratio > 0 && price > 0) price = price / ratio;
            return;
        }
        if (['Kauf', 'Verkauf', 'Wertanpassung'].includes(b.type) && Number(b.price) > 0) {
            price = Number(b.price);
        }
    });
    return price > 0 ? Number(price.toFixed(4)) : (Number(asset?.price) || 0);
};

const calcSplitAwareRawValueAtDate = (asset, dateStr) => {
    const isSec = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(asset?.assetClass);
    if (isSec && hasSplitBookings(asset)) {
        const sh = calcSplitAwareSharesAtDate(asset, dateStr);
        const pr = calcSplitAwarePriceAtDate(asset, dateStr);
        return Number((sh * pr).toFixed(2));
    }
    return typeof getAssetRawValueAtDate === 'function' ? getAssetRawValueAtDate(asset, dateStr) : 0;
};

const calcSplitAwareBaseValueAtDate = (asset, dateStr, allAssetsList, baseCurrency = 'CHF') => {
    const isSec = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(asset?.assetClass);
    if (isSec && hasSplitBookings(asset)) {
        const raw = calcSplitAwareRawValueAtDate(asset, dateStr);
        if (!asset?.currency || String(asset.currency).toUpperCase() === String(baseCurrency).toUpperCase()) {
            return Number(raw.toFixed(2));
        }
        const sorted = [...(asset.bookings || [])]
            .filter(b => !b._isAutoValuation && b.date <= dateStr && Number(b.bookingExchangeRate) > 0 && b.type !== 'Split')
            .sort((a, b) => new Date(b.date) - new Date(a.date));
        const rate = sorted.length > 0 ? parseRate(sorted[0].bookingExchangeRate) : (parseRate(asset.exchangeRate) || 1);
        return Number((raw * rate).toFixed(2));
    }
    return typeof getAssetValueAtDate === 'function' ? getAssetValueAtDate(asset, dateStr, allAssetsList, baseCurrency) : 0;
};


// --- O(N log N) SINGLE-PASS ASSET TIMELINE ENGINE + O(log N) BINARY SEARCH ---
const buildAssetTimeline = (asset, baseCurrency = 'CHF', allAssetsList = []) => {
    const emptyRes = {
        getAtDate: () => ({ shares: 0, price: 0, raw: 0, base: 0, rate: 1, accDivRaw: 0, accDivBase: 0 }),
        sparkDates: [],
        dataTotalRaw: [],
        dataTotalBase: [],
        dataMarketRaw: [],
        dataMarketBase: []
    };
    if (!asset) return emptyRes;

    const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
    const ac = String(asset.assetClass || '').toLowerCase();
    const isSec = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac);
    const isForeign = Boolean(asset.currency && asset.currency !== baseCurrency);
    const assetFallbackRate = parseRate(asset.exchangeRate) || 1;
    const rawBookings = Array.isArray(asset.bookings) ? asset.bookings : [];
    const rawBalances = Array.isArray(asset.balances) ? asset.balances : [];
    const hasSharesMode = isSec && (Number(asset.shares) > 0 || rawBookings.some(b => Number(b?.shares) > 0));

    // Optionaler Fallback-FX aus anderen Assets derselben Währung (einmalig vorberechnet, nicht pro Zeile!)
    let crossFxRate = 0;
    if (isForeign && (!assetFallbackRate || assetFallbackRate === 1) && Array.isArray(allAssetsList)) {
        let bestDate = '';
        for (let i = 0; i < allAssetsList.length; i++) {
            const oa = allAssetsList[i];
            if (!oa || oa.currency !== asset.currency || !Array.isArray(oa.bookings)) continue;
            for (let j = 0; j < oa.bookings.length; j++) {
                const b = oa.bookings[j];
                if (b && b.bookingExchangeRate && Number(b.bookingExchangeRate) !== 1 && b.date && b.date > bestDate) {
                    bestDate = b.date;
                    crossFxRate = parseRate(b.bookingExchangeRate);
                }
            }
        }
    }
    const defaultFx = (assetFallbackRate && assetFallbackRate !== 1) ? assetFallbackRate : (crossFxRate || assetFallbackRate || 1);

    // Alle relevanten Events sammeln und einmalig chronologisch sortieren
    // Priorität am selben Datum: Buchungen (0) vor Salden (1), damit ein Stichtags-Saldo den Tagesendstand exakt setzt (1:1 DataEngine)
    const events = [];
    for (let i = 0; i < rawBookings.length; i++) {
        const b = rawBookings[i];
        if (!b || b._isAutoValuation || !b.date) continue;
        events.push({ kind: 0, date: String(b.date), order: Number(b.customOrder || 0), idx: i, item: b });
    }
    for (let i = 0; i < rawBalances.length; i++) {
        const bal = rawBalances[i];
        if (!bal || !bal.date) continue;
        events.push({ kind: 1, date: String(bal.date), order: 999999, idx: i, item: bal });
    }
    events.sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        if (a.kind !== b.kind) return a.kind - b.kind;
        if (a.order !== b.order) return a.order - b.order;
        return a.idx - b.idx;
    });

    const snapshots = [];
    let sh = 0;
    let hadShareHistory = false;
    let price = 0;
    let lastPriceDate = '';
    let lastSplitDate = '';
    let cashBal = 0;
    let curRate = isForeign ? defaultFx : 1;
    let accDivRaw = 0;
    let accDivBase = 0;

    const resolveEffectiveValues = (dStr) => {
        const effShares = isSec
            ? (hadShareHistory ? (Math.abs(sh) < 1e-8 ? 0 : (sh > 0 ? Number(sh.toFixed(6)) : 0)) : (Number(asset.shares) || 0))
            : 0;
        let effPrice = 1;
        if (isSec) {
            if (lastSplitDate && lastSplitDate >= lastPriceDate && price > 0) {
                effPrice = Number(price.toFixed(4));
            } else if (dStr >= todayStr && Number(asset.price) > 0) {
                effPrice = Number(asset.price);
            } else {
                effPrice = price > 0 ? Number(price.toFixed(4)) : (Number(asset.price) || 0);
            }
        }
        const effRaw = hasSharesMode
            ? (effShares > 0 && effPrice > 0 ? Number((effShares * effPrice).toFixed(2)) : 0)
            : Number(cashBal.toFixed(2));
        const effRate = !isForeign
            ? 1
            : ((dStr >= todayStr && asset.exchangeRate) ? (parseRate(asset.exchangeRate) || curRate || 1) : (curRate || defaultFx || 1));
        const effBase = Number((effRaw * effRate).toFixed(2));
        return { date: dStr, shares: effShares, price: effPrice, raw: effRaw, rate: effRate, base: effBase, accDivRaw, accDivBase };
    };

    let eIdx = 0;
    while (eIdx < events.length) {
        const dStr = events[eIdx].date;
        while (eIdx < events.length && events[eIdx].date === dStr) {
            const ev = events[eIdx];
            const item = ev.item;
            if (ev.kind === 1) {
                // Stichtags-Saldo
                cashBal = Number(item.amount || 0);
                if (isForeign && item.bookingExchangeRate && Number(item.bookingExchangeRate) !== 1) {
                    curRate = parseRate(item.bookingExchangeRate) || curRate;
                }
            } else {
                const bType = String(item.type || '').toLowerCase().trim();
                if (bType === 'split') {
                    const ratio = Number(item.splitRatio) || ((Number(item.splitTo) || 1) / (Number(item.splitFrom) || 1)) || 1;
                    if (ratio > 0) {
                        if (sh > 0) { sh = sh * ratio; hadShareHistory = true; }
                        if (price > 0) price = price / ratio;
                        lastSplitDate = dStr;
                    }
                } else {
                    if (isForeign && item.bookingExchangeRate && Number(item.bookingExchangeRate) !== 1) {
                        curRate = parseRate(item.bookingExchangeRate) || curRate;
                    }
                    if (isSec) {
                        if (['kauf', 'einzahlung', 'dividende', 'ausschüttung'].includes(bType) && item.shares) {
                            sh += Number(item.shares);
                            hadShareHistory = true;
                        }
                        if (['verkauf', 'auszahlung'].includes(bType) && item.shares) {
                            sh -= Number(item.shares);
                            hadShareHistory = true;
                        }
                        if (['kauf', 'verkauf', 'wertanpassung'].includes(bType) && Number(item.price) > 0) {
                            price = Number(item.price);
                            lastPriceDate = dStr;
                        }
                        if (bType === 'dividende') {
                            const divAmt = Number(item.amount || 0);
                            const bRate = item.bookingExchangeRate ? parseRate(item.bookingExchangeRate) : defaultFx;
                            accDivRaw += divAmt;
                            accDivBase += divAmt * bRate;
                        }
                    }
                    if (!hasSharesMode) {
                        const flow = getBookingFlow(item);
                        if (flow.isPositive) cashBal += flow.amount;
                        else cashBal -= flow.amount;
                    }
                }
            }
            eIdx++;
        }
        snapshots.push(resolveEffectiveValues(dStr));
    }

    // Heutigen Stichtag immer am Ende sicherstellen
    if (snapshots.length === 0 || snapshots[snapshots.length - 1].date < todayStr) {
        snapshots.push(resolveEffectiveValues(todayStr));
    }

    const getAtDate = (targetDate) => {
        const dStr = targetDate || todayStr;
        if (snapshots.length === 0) {
            return { shares: 0, price: 0, raw: 0, base: 0, rate: isForeign ? defaultFx : 1, accDivRaw: 0, accDivBase: 0 };
        }
        if (dStr < snapshots[0].date) {
            return {
                shares: isSec && !hadShareHistory ? (Number(asset.shares) || 0) : 0,
                price: isSec ? (Number(asset.price) || 0) : 1,
                raw: 0,
                base: 0,
                rate: isForeign ? defaultFx : 1,
                accDivRaw: 0,
                accDivBase: 0
            };
        }
        let lo = 0, hi = snapshots.length - 1, ans = 0;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (snapshots[mid].date <= dStr) {
                ans = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        const snap = snapshots[ans];
        if (dStr >= todayStr && snap.date < todayStr) {
            return resolveEffectiveValues(dStr);
        }
        return snap;
    };

    // Sparkline-Serien mit max. 96 Stützpunkten (garantiert extrem schnelles SVG-Rendering auch bei 1'000+ Tagen!)
    let sparkPoints = snapshots;
    if (snapshots.length === 1) {
        const prevD = subtractMonthsSafe(new Date(snapshots[0].date), 1).toISOString().split('T')[0];
        sparkPoints = [{ ...snapshots[0], date: prevD }, snapshots[0]];
    } else if (snapshots.length > 96) {
        const sampled = [];
        const step = (snapshots.length - 1) / 95;
        for (let k = 0; k < 95; k++) sampled.push(snapshots[Math.round(k * step)]);
        sampled.push(snapshots[snapshots.length - 1]);
        sparkPoints = sampled;
    }

    const sparkDates = [];
    const dataTotalRaw = [];
    const dataTotalBase = [];
    const dataMarketRaw = [];
    const dataMarketBase = [];
    for (let i = 0; i < sparkPoints.length; i++) {
        const sp = sparkPoints[i];
        sparkDates.push(sp.date);
        if (isSec) {
            const posRaw = sp.shares * sp.price;
            const posBase = posRaw * sp.rate;
            dataTotalRaw.push(posRaw + sp.accDivRaw);
            dataTotalBase.push(posBase + sp.accDivBase);
            dataMarketRaw.push(sp.price);
            dataMarketBase.push(sp.price * sp.rate);
        } else {
            dataTotalRaw.push(sp.raw);
            dataTotalBase.push(sp.base);
            dataMarketRaw.push(sp.raw);
            dataMarketBase.push(sp.base);
        }
    }

    return { getAtDate, sparkDates, dataTotalRaw, dataTotalBase, dataMarketRaw, dataMarketBase };
};

// Semantische Farbcodierung für Buchungstypen (Android Material-3 & Desktop FinTech-Tabelle)
const getBookingTypeVisual = (item, isPositiveType) => {
    const tLow = String(item?.type || '').toLowerCase().trim();
    if (item?._isBal) {
        return {
            badge: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-500/25 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30',
            dot: 'bg-indigo-500',
            accent: 'border-l-indigo-500',
            amount: 'text-indigo-600 dark:text-indigo-400'
        };
    }
    if (tLow === 'split') {
        return {
            badge: 'bg-violet-50 text-violet-700 ring-1 ring-violet-500/25 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-400/30',
            dot: 'bg-violet-500',
            accent: 'border-l-violet-500',
            amount: 'text-violet-600 dark:text-violet-400'
        };
    }
    if (tLow === 'umbuchung' || tLow === 'transfer') {
        return {
            badge: 'bg-sky-50 text-sky-700 ring-1 ring-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-400/30',
            dot: 'bg-sky-500',
            accent: 'border-l-sky-500',
            amount: isPositiveType ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-700 dark:text-sky-300'
        };
    }
    if (tLow === 'gebühr' || tLow === 'gebuehr' || tLow === 'fee') {
        return {
            badge: 'bg-amber-50 text-amber-800 ring-1 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/30',
            dot: 'bg-amber-500',
            accent: 'border-l-amber-500',
            amount: 'text-amber-700 dark:text-amber-400'
        };
    }
    if (tLow === 'kauf') {
        return {
            badge: 'bg-blue-50 text-blue-700 ring-1 ring-blue-500/25 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-400/30',
            dot: 'bg-blue-500',
            accent: 'border-l-blue-500',
            amount: 'text-blue-700 dark:text-blue-300'
        };
    }
    if (tLow === 'wertanpassung') {
        return {
            badge: 'bg-slate-100 text-slate-700 ring-1 ring-slate-400/25 dark:bg-slate-700/60 dark:text-slate-200 dark:ring-slate-500/30',
            dot: 'bg-slate-500',
            accent: 'border-l-slate-400',
            amount: isPositiveType ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
        };
    }
    if (isPositiveType) {
        return {
            badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/30',
            dot: 'bg-emerald-500',
            accent: 'border-l-emerald-500',
            amount: 'text-emerald-600 dark:text-emerald-400'
        };
    }
    return {
        badge: 'bg-rose-50 text-rose-700 ring-1 ring-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/30',
        dot: 'bg-rose-500',
        accent: 'border-l-rose-500',
        amount: 'text-rose-600 dark:text-rose-400'
    };
};

const safeT = (t, key, fallback) => {
    if (!t) return fallback;
    const res = t(key);
    return (res && res !== key) ? res : fallback;
};


// --- AUSGELAGERTE RC10 EDITOR-SUBKOMPONENTEN ---
const loadEditorSub = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  return safeRequire(relPath);
};

const JsonNode = loadEditorSub('components/editor/JsonNode.jsx', './editor/JsonNode.jsx') || (() => null);
const Sparkline = loadEditorSub('components/editor/Sparkline.jsx', './editor/Sparkline.jsx') || (() => null);
const GlobalSearchModal = loadEditorSub('components/editor/GlobalSearchModal.jsx', './editor/GlobalSearchModal.jsx') || (() => null);
const QuickAgentBar = loadEditorSub('components/editor/QuickAgentBar.jsx', './editor/QuickAgentBar.jsx') || (() => null);

const getEditorHostPlatformSnapshot = (isExpanded = false) => {
  const p = (typeof window !== 'undefined' && window.__finbundleActivePlatform) || {};
  const w = typeof window !== 'undefined' ? (window.innerWidth || 1280) : 1280;
  const h = typeof window !== 'undefined' ? (window.innerHeight || 800) : 800;
  const ua = typeof navigator !== 'undefined' ? String(navigator.userAgent || '') : '';
  const os = p.os || (/android/i.test(ua) ? 'android' : (/mac/i.test(ua) ? 'macos' : (/win/i.test(ua) ? 'windows' : (/linux/i.test(ua) ? 'linux' : 'web'))));
  const isAndroid = Boolean(p.isAndroid || os === 'android');
  const isTouch = Boolean(p.isTouch || isAndroid || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
  const formFactor = w < 640 ? 'phone' : (w < 1024 && isTouch ? 'tablet' : (p.formFactor || (w < 1024 ? 'tablet' : 'desktop')));
  return {
    os,
    formFactor,
    isTouch,
    isAndroid,
    useMobileShell: Boolean(p.useMobileShell || isAndroid || w < 768),
    isExpanded: Boolean(isExpanded),
    viewportWidth: w,
    viewportHeight: h
  };
};

// Memoisierte Plugin-Iframe-Komponente (RC17): plattformadaptiv inkl. Vollbild & Live-Resize-Sync
const IsolatedPluginFrame = React.memo(({ pluginId, pluginCode, pluginTitle, data, activeLang, isExpanded = false, reloadTick = 0 }) => {
  const iframeRef = useRef(null);
  const initialDarkRef = useRef(
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const initialExpandedRef = useRef(Boolean(isExpanded));
  const [apiRetryTick, setApiRetryTick] = useState(0);

  const dataFingerprint = useMemo(() => {
    try {
      return `${data?.lastModified || ''}|${(data?.banks || []).length}|${data?.settings?.baseCurrency || ''}|${data?.settings?.employmentStatus || ''}|${activeLang}`;
    } catch (e) { return String(activeLang || 'de'); }
  }, [data?.lastModified, data?.banks, data?.settings?.baseCurrency, data?.settings?.employmentStatus, activeLang]);

  const apiFnAvailable = Boolean(resolveGetFinSpaApiScript());
  useEffect(() => {
    if (apiFnAvailable || apiRetryTick >= 6) return;
    const timer = setTimeout(() => setApiRetryTick(c => c + 1), 150);
    return () => clearTimeout(timer);
  }, [apiFnAvailable, apiRetryTick]);

  useEffect(() => {
    const postPlat = () => {
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'FINSPA_SET_PLATFORM', platform: getEditorHostPlatformSnapshot(isExpanded) },
          '*'
        );
      } catch (e) {}
    };
    postPlat();
    const t1 = setTimeout(postPlat, 180);
    window.addEventListener('resize', postPlat);
    window.addEventListener('orientationchange', postPlat);
    return () => {
      clearTimeout(t1);
      window.removeEventListener('resize', postPlat);
      window.removeEventListener('orientationchange', postPlat);
    };
  }, [isExpanded, reloadTick]);

  const srcDocHtml = useMemo(() => {
    const cleanHtml = (ProjectSecurityGuard && typeof ProjectSecurityGuard.sanitizeAiHtml === 'function')
      ? ProjectSecurityGuard.sanitizeAiHtml(pluginCode || '')
      : String(pluginCode || '');
    const safeWidgetData = (ProjectSecurityGuard && typeof ProjectSecurityGuard.createSafeWidgetData === 'function')
      ? ProjectSecurityGuard.createSafeWidgetData(data)
      : data;
    const isDarkNow = typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : initialDarkRef.current;
    initialDarkRef.current = isDarkNow;
    const securityPreamble = (ProjectSecurityGuard && typeof ProjectSecurityGuard.getIframeSecurityPreamble === 'function')
      ? ProjectSecurityGuard.getIframeSecurityPreamble()
      : '';
    const offlineTailwindBlock = (ProjectSecurityGuard && typeof ProjectSecurityGuard.buildOfflineTailwindStyleBlock === 'function')
      ? ProjectSecurityGuard.buildOfflineTailwindStyleBlock()
      : '';
    const hostPlat = getEditorHostPlatformSnapshot(initialExpandedRef.current);
    const apiScriptFn = resolveGetFinSpaApiScript();
    const apiScriptBlock = typeof apiScriptFn === 'function'
      ? apiScriptFn(activeLang, safeWidgetData, isDarkNow, hostPlat)
      : '';

    const docLow = cleanHtml.toLowerCase();
    const hasViewportMeta = docLow.includes('name="viewport"') || docLow.includes("name='viewport'");
    const viewportMetaTag = hasViewportMeta ? '' : '<meta name="viewport" content="width=device-width, initial-scale=1.0">';

    const injectedScripts = `
    ${viewportMetaTag}
    ${securityPreamble}
    ${offlineTailwindBlock}
    <style>
        html {
            margin: 0;
            padding: 0;
            width: 100%;
            min-height: 100%;
            height: auto;
            overflow-x: clip;
            overflow-y: auto;
            -webkit-overflow-scrolling: touch;
            overscroll-behavior-y: auto;
        }
        body {
            margin: 0;
            padding: 12px;
            box-sizing: border-box;
            width: 100%;
            max-width: 100%;
            min-height: 100%;
            height: auto;
            overflow-x: clip;
            overflow-y: visible;
            font-family: system-ui, -apple-system, sans-serif;
        }
        * { box-sizing: inherit; }
        canvas { max-width: 100% !important; height: auto !important; }
    </style>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"><\/script>
    <script src="https://cdn.plot.ly/plotly-2.32.0.min.js"><\/script>
    <script src="https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns"><\/script>
    <script src="https://cdn.jsdelivr.net/npm/echarts/dist/echarts.min.js"><\/script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"><\/script>
    <script>
        (function(){
          var showErr = function(msg) {
            try {
              var box = document.getElementById('__finbundle_widget_err');
              if (!box) {
                box = document.createElement('div');
                box.id = '__finbundle_widget_err';
                box.style.cssText = 'margin:12px;padding:12px 14px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font:600 12px/1.45 system-ui,sans-serif;white-space:pre-wrap;';
                (document.body || document.documentElement).prepend(box);
              }
              box.textContent = (box.textContent ? box.textContent + '\\n' : '') + '⚠ Plugin-Fehler: ' + msg;
            } catch(e) {}
          };
          window.addEventListener('error', function(ev) {
            showErr((ev && ev.message ? ev.message : 'Script-Fehler') + (ev && ev.lineno ? ' (Zeile ' + ev.lineno + ')' : ''));
          });
          window.addEventListener('unhandledrejection', function(ev) {
            showErr(ev && ev.reason ? String(ev.reason.message || ev.reason) : 'Unbehandelter Promise-Fehler');
          });
        })();
    <\/script>
    ${apiScriptBlock}
    `;

    let finalDoc = cleanHtml;
    if (isDarkNow && /<html[^>]*>/i.test(finalDoc)) {
      finalDoc = finalDoc.replace(/<html([^>]*)>/i, (match, attrs) => {
        if (/class\s*=\s*["'][^"']*["']/i.test(attrs)) {
          return `<html${attrs.replace(/class\s*=\s*["']([^"']*)["']/i, 'class="$1 dark"')}>`;
        }
        return `<html class="dark"${attrs}>`;
      });
    }
    if (/<\/head>/i.test(finalDoc)) return finalDoc.replace(/<\/head>/i, (m) => injectedScripts + '\n' + m);
    return injectedScripts + finalDoc;
  }, [pluginId, pluginCode, dataFingerprint, activeLang, apiFnAvailable, apiRetryTick, reloadTick]);

  return (
    <iframe
      ref={iframeRef}
      data-finbundle-plugin-frame="true"
      key={`${pluginId}_${activeLang}_${apiFnAvailable ? 'ready' : 'wait'}_${reloadTick}`}
      id="active-plugin-iframe"
      srcDoc={srcDocHtml}
      sandbox="allow-scripts"
      scrolling="yes"
      className={isExpanded ? 'absolute inset-0 w-full h-full border-none bg-white dark:bg-slate-950 block' : 'w-full h-full min-h-[420px] sm:min-h-[520px] border-none bg-white dark:bg-slate-950 block'}
      title={pluginTitle || 'Plugin'}
    />
  );
});

const EditorArea = ({ data, lang, viewMode, setViewMode, activeReport, setActiveReport, selectedNode, setSelectedNode, isTreeVisible, setIsTreeVisible, showArchived, setShowArchived, deleteNode, dateRange, setDateRange, modalObj, setModalObj, updateTreeData, activeProfile = null, activePlatform = null, onOpenReportsSheet = null, fCur, t, showToast }) => {
  const effProfile = activeProfile || (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
  const effPlatform = activePlatform || (typeof window !== 'undefined' && window.__finbundleActivePlatform) || (PlatformRegistry?.resolveEffectivePlatform ? PlatformRegistry.resolveEffectivePlatform(data?.settings || {}) : null);
  const allowQuickAgent = effProfile?.features?.aiVoice !== false || effProfile?.features?.aiCopilot !== false;
  const allowSecuritiesSync = effProfile?.features?.securitiesTools !== false;
  const allAssets = useMemo(() => getAllAssets(data?.banks || []) || [], [data?.banks]);
  const activeAssets = useMemo(
    () => (showArchived ? allAssets.filter(a => !a?.isWatchlist) : allAssets.filter(a => !a?.isArchived && !a?.isWatchlist)),
    [allAssets, showArchived]
  );
  const activeChartEngine = data?.settings?.chartEngine || 'echarts';
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';

  // Plattform- & Viewport-Erkennung (Desktop bleibt voll aufgeklappt; Android spart maximal Platz für die Buchungsliste!)
  const isAndroidEnv = Boolean(effPlatform?.isAndroid || effPlatform?.preferTileHub);

  const [isNarrowViewport, setIsNarrowViewport] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  ));
  const [editorViewPref, setEditorViewPref] = useState(() => {
    try { return localStorage.getItem('finbundle_editor_view_pref') || 'auto'; } catch (e) { return 'auto'; }
  });
  const toggleEditorViewPref = () => {
    setEditorViewPref(prev => {
      const currentlyCards = prev === 'cards' || (prev === 'auto' && (isNarrowViewport || isAndroidEnv));
      const next = currentlyCards ? 'table' : 'cards';
      try { localStorage.setItem('finbundle_editor_view_pref', next); } catch (e) {}
      return next;
    });
  };
  const useTouchCardsView = editorViewPref === 'cards' || (editorViewPref === 'auto' && (isNarrowViewport || isAndroidEnv));
  const [isAssetHeaderExpanded, setIsAssetHeaderExpanded] = useState(() => !isAndroidEnv);
  const [visibleRowLimit, setVisibleRowLimit] = useState(60);
  const totalFilteredEntriesRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onWinResize = () => setIsNarrowViewport(window.innerWidth < 768);
    window.addEventListener('resize', onWinResize);
    return () => window.removeEventListener('resize', onWinResize);
  }, []);
  
  const detectLanguage = () => {
    if (lang) return lang;
    if (typeof t === 'function') {
      const p = t('filePrint');
      if (p === 'Print') return 'en';
      if (p === 'Imprimer') return 'fr';
      if (p === 'Stampa') return 'it';
      if (p === 'Drucken') return 'de';
    }
    return data?.settings?.language || 'de';
  };
  const activeLang = detectLanguage();
  
  // Auf Tablets & kleinen Monitoren (< 1100px) startet die Buchungstabelle automatisch im platzsparenden Kompaktmodus
  const [isCompactMode, setIsCompactMode] = useState(() => {
    if (typeof window !== 'undefined') return window.innerWidth < 1100;
    return false;
  });
  const [selectedBookingIds, setSelectedBookingIds] = useState(new Set());
  const [activeTab, setActiveTab] = useState('transactions');
  // RC8: Sparkline-Modus für Aktien/Fonds ('market' = Börse, 'total' = Absolut inkl. Dividenden, 'both' = Vergleich)
  const [sparklineMode, setSparklineMode] = useState('total');
  // RC8: Aktiver Grafik-Tab in der Bank-/Kategorie-Übersicht
  const [bankChartTab, setBankChartTab] = useState('categories');

  const [filterQuery, setFilterQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [draggedRowId, setDraggedRowId] = useState(null);
  const [dragOverRowId, setDragOverRowId] = useState(null);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [tempComment, setTempComment] = useState('');
  const cancelCommentEditRef = useRef(false);

  const [selectedDataPath, setSelectedDataPath] = useState('root');
  const [dataSearch, setDataSearch] = useState('');
  const [transferTargetId, setTransferTargetId] = useState('');

  // States für Plugin-Manager & Import/Export
  const [editingPlugin, setEditingPlugin] = useState(null);
  const [pluginSearch, setPluginSearch] = useState('');
  const [pluginCategoryFilter, setPluginCategoryFilter] = useState('ALL');
  const pluginFileInputRef = useRef(null);
  const [isPluginFullscreen, setIsPluginFullscreen] = useState(false);
  const [pluginReloadTick, setPluginReloadTick] = useState(0);

  useEffect(() => {
    setIsPluginFullscreen(false);
  }, [viewMode, activeReport]);

  useEffect(() => {
    if (!isPluginFullscreen || typeof window === 'undefined') return;
    const onKey = (e) => { if (e.key === 'Escape') setIsPluginFullscreen(false); };
    const onBack = (ev) => { ev.preventDefault(); setIsPluginFullscreen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('finbundle-android-back', onBack);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('finbundle-android-back', onBack);
    };
  }, [isPluginFullscreen]);

  // States für das Fly-In (Rechte Seitenleiste) & Globale Suche
  const [isFlyInOpen, setIsFlyInOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpen = () => setIsFlyInOpen(true);
    window.addEventListener('finbundle-open-flyin', onOpen);
    return () => window.removeEventListener('finbundle-open-flyin', onOpen);
  }, []);

  useEffect(() => {
    if (!isFlyInOpen || typeof window === 'undefined') return;
    const onBack = (ev) => {
      ev.preventDefault();
      setIsFlyInOpen(false);
    };
    window.addEventListener('finbundle-android-back', onBack);
    return () => window.removeEventListener('finbundle-android-back', onBack);
  }, [isFlyInOpen]);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isPrivacyMode, setIsPrivacyMode] = useState(() => typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPrivSync = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
    window.addEventListener('finspa-privacy-change', onPrivSync);
    return () => window.removeEventListener('finspa-privacy-change', onPrivSync);
  }, []);
  const [showQuickAddRow, setShowQuickAddRow] = useState(false);
  const [quickAdd, setQuickAdd] = useState({ date: (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })(), type: '', subCategory: '', amount: '', comment: '' });

  const togglePrivacyMode = () => {
    setIsPrivacyMode(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.__finspaPrivacyMode = next;
        window.dispatchEvent(new CustomEvent('finspa-privacy-change', { detail: { enabled: next } }));
      }
      if (showToast) {
        showToast(next ? safeT(t, 'msgPrivacyEnabled', 'Diskret-Modus aktiv (Beträge maskiert)') : safeT(t, 'msgPrivacyDisabled', 'Diskret-Modus deaktiviert'), 'info');
      }
      return next;
    });
  };

  const safeFCur = (val, cur) => {
    const c = cur || baseCurrency;
    if (isPrivacyMode) return `•••• ${c}`;
    if (typeof fCur === 'function') return fCur(val, c);
    return (typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(val || 0, c, data?.settings || {}) : `${Number(val || 0).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c}`;
  };

  const safeFormatDate = (isoStr) => {
    if (!isoStr || isoStr === '-') return '-';
    if (typeof window !== 'undefined' && window.FinBundleFormat && typeof window.FinBundleFormat.formatDate === 'function') {
      return window.FinBundleFormat.formatDate(isoStr, data?.settings || {});
    }
    const parts = String(isoStr).split('-');
    return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : String(isoStr);
  };
  const [flyInActivePluginId, setFlyInActivePluginId] = useState(null);
  const [flyInSearch, setFlyInSearch] = useState('');
  const flyInSearchInputRef = useRef(null);

  // Verlauf der zuletzt aufgerufenen Assets
  const [recentAssetIds, setRecentAssetIds] = useState(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('finbundle_recent_assets');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    if (ActivityNotificationEngine?.recordHistoryItem) {
      if (selectedNode && selectedNode.id) {
        ActivityNotificationEngine.recordHistoryItem(selectedNode, { viewMode, activeReport });
      } else if (activeReport) {
        const jRegHist = typeof window !== 'undefined' ? window.FinBundleJurisdictions : null;
        const dynLblHist = jRegHist?.getReportLabels ? jRegHist.getReportLabels(data?.settings?.homeCountry || 'CH', activeLang, t) : null;
        const repTitleMap = {
          overview: safeT(t, 'repOverviewTitle', 'Vermögensübersicht'),
          allocation: safeT(t, 'repAllocTitle', 'Asset Allokation'),
          liquidity: safeT(t, 'repLiqTitle', 'Liquiditätsplanung'),
          history: safeT(t, 'repHistTitle', 'Historische Entwicklung'),
          tax: dynLblHist?.taxMenu || safeT(t, 'repTaxTitle', 'Steuer-Report'),
          categoryFlow: safeT(t, 'repCatFlowTitle', 'Kategorie-Flow'),
          waterfall: safeT(t, 'repWaterTitle', 'Wasserfall-Analyse'),
          passive: safeT(t, 'repPassiveTitle', 'Passives Einkommen'),
          topFlow: safeT(t, 'repTopFlowTitle', 'Top Transaktionen'),
          bookingAnalysis: safeT(t, 'repBookAnaTitle', 'Buchungsanalyse'),
          future: safeT(t, 'repFutureTitle', 'Zukunftsprognose'),
          scenarios: safeT(t, 'repScenTitle', 'Szenarien & FIRE'),
          pension3a: dynLblHist?.pensionMenu || safeT(t, 'repPenTitle', 'Vorsorge Performance'),
          securities: safeT(t, 'repSecTitle', 'Wertschriften Performance'),
          dividendCalendar: safeT(t, 'repDivCalTitle', 'Dividendenkalender')
        };
        ActivityNotificationEngine.recordHistoryItem(
          { id: `rep_${activeReport}`, title: repTitleMap[activeReport] || activeReport },
          { viewMode, activeReport }
        );
      }
    }
  }, [selectedNode?.id, activeReport, viewMode]);

  useEffect(() => {
    if (selectedNode && selectedNode.type === 'asset' && selectedNode.id) {
      setRecentAssetIds(prev => {
        const next = [selectedNode.id, ...prev.filter(id => id !== selectedNode.id)].slice(0, 4);
        try { localStorage.setItem('finbundle_recent_assets', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
  }, [selectedNode?.id]);

  useEffect(() => {
    setSelectedBookingIds(new Set());
    setFilterQuery('');
    setFilterType('');
    setFilterDateFrom('');
    setFilterDateTo('');
    setVisibleRowLimit(60);
  }, [selectedNode?.id, activeTab]);

  useEffect(() => {
    setVisibleRowLimit(60);
  }, [filterQuery, filterType, filterDateFrom, filterDateTo]);

  // Memoisierte Single-Pass Asset-Timeline (O(N log N) einmal pro Asset-Änderung statt O(N^2 log N) bei jedem Render!)
  const memoAssetTimeline = useMemo(() => {
    if (!selectedNode || selectedNode.type !== 'asset') return null;
    const isSecNode = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(selectedNode.assetClass);
    let nodeForTimeline = selectedNode;
    if (isSecNode && Array.isArray(selectedNode.bookings)) {
      // Auto-Valuation wird in buildAssetTimeline ignoriert, daher reicht der Rohknoten direkt
      nodeForTimeline = selectedNode;
    }
    return buildAssetTimeline(nodeForTimeline, baseCurrency, allAssets);
  }, [selectedNode?.id, selectedNode?.bookings, selectedNode?.balances, selectedNode?.price, selectedNode?.shares, selectedNode?.exchangeRate, selectedNode?.currency, selectedNode?.assetClass, baseCurrency, allAssets]);

  const handleEntriesScroll = (e) => {
    const el = e.currentTarget;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 280) {
      setVisibleRowLimit(prev => (prev < totalFilteredEntriesRef.current ? prev + 60 : prev));
    }
  };

  useEffect(() => {
    setTransferTargetId('');
  }, [selectedNode?.selectedBooking?.id]);

  useEffect(() => {
    if (isFlyInOpen && !flyInActivePluginId) {
      const plugins = data?.plugins || [];
      const firstPinned = plugins.find(p => p.isPinned) || plugins[0];
      if (firstPinned) setFlyInActivePluginId(firstPinned.id);
    }
  }, [isFlyInOpen, data?.plugins]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isGlobalSearchOpen) setIsGlobalSearchOpen(false);
        if (isFlyInOpen) setIsFlyInOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen(prev => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        togglePrivacyMode();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlyInOpen, isGlobalSearchOpen]);

  useEffect(() => {
    if (isFlyInOpen) {
      setTimeout(() => flyInSearchInputRef.current?.focus(), 80);
    } else {
      setFlyInSearch('');
    }
  }, [isFlyInOpen]);

  useEffect(() => {
    const handlePdfMessage = async (e) => {
      if (e.data && e.data.type === 'FINSPA_PDF_EXPORT') {
        // Quelle gegen aktive App-Iframes verifizieren (verhindert fremde postMessage-Spoofs)
        try {
          const frames = Array.from(document.querySelectorAll('iframe'));
          if (frames.length > 0 && !frames.some(fr => fr.contentWindow === e.source)) {
            console.warn('[FinBundle SecurityGuard] FINSPA_PDF_EXPORT aus unbekannter Quelle ignoriert.');
            return;
          }
        } catch (srcErr) {}

        const rawConfig = e.data.config;
        const safeConfig = (ProjectSecurityGuard && typeof ProjectSecurityGuard.validatePdfExportPayload === 'function')
          ? ProjectSecurityGuard.validatePdfExportPayload(rawConfig)
          : rawConfig;
        if (!safeConfig) return;

        const engine = resolvePdfToolkit();
        if (engine && typeof engine.exportReport === 'function') {
          await engine.exportReport({
            ...safeConfig,
            data // Immer die vertrauenswürdigen Host-Daten verwenden — niemals Daten aus dem Iframe!
          });
          if (showToast) showToast(safeT(t, 'msgExportSuccess', "PDF erfolgreich generiert"), "success");
        } else {
          alert(safeT(t, 'errPdfLibs', "PDF-Bibliotheken nicht initialisiert."));
        }
      }
    };
    window.addEventListener('message', handlePdfMessage);

    // Host-seitige Theme-Synchronisation für Opaque-Origin Plugin-Iframes (per postMessage)
    let themeObs = null;
    try {
      if (typeof MutationObserver !== 'undefined' && document.documentElement) {
        themeObs = new MutationObserver(() => {
          const darkNow = document.documentElement.classList.contains('dark');
          document.querySelectorAll('#active-plugin-iframe, iframe[data-finbundle-plugin-frame="true"]').forEach(plgFrame => {
            if (plgFrame && plgFrame.contentWindow) {
              plgFrame.contentWindow.postMessage({ type: 'FINSPA_SET_THEME', isDark: darkNow }, '*');
            }
          });
        });
        themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      }
    } catch (obsErr) {}

    return () => {
      window.removeEventListener('message', handlePdfMessage);
      if (themeObs) themeObs.disconnect();
    };
  }, [data, showToast, t]);

  const navigate = (targetViewMode, targetActiveReport = null) => {
    if (typeof setViewMode === 'function') setViewMode(targetViewMode);
    if (typeof setActiveReport === 'function') setActiveReport(targetActiveReport);
    if (typeof setSelectedNode === 'function') setSelectedNode(null);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finspa-navigate', {
        detail: { viewMode: targetViewMode, activeReport: targetActiveReport }
      }));
    }
  };

  const applyAutoValuation = (assetNode) => {
      const isSecurities = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(assetNode?.assetClass);
      if (!isSecurities || !assetNode?.bookings) return assetNode;

      let copy = { ...assetNode, bookings: [...assetNode.bookings] };
      const localizedAutoString = safeT(t, 'autoAdjustment', 'Auto-Anpassung');
      
      copy.bookings = copy.bookings.filter(b => {
          if (b.type !== 'Wertanpassung') return true;
          const sub = b.subCategory || '';
          const isLegacyAuto = sub.toLowerCase().includes('auto') || sub.includes('Auto-Anpassung') || (localizedAutoString && sub.includes(localizedAutoString));
          return !(b._isAutoValuation || isLegacyAuto);
      });

      copy.bookings.sort((a, b) => {
          const dateDiff = new Date(a.date) - new Date(b.date);
          if (dateDiff === 0) return (a.customOrder || 0) - (b.customOrder || 0);
          return dateDiff;
      });

      let totalShares = 0; 
      let runningPrincipalRaw = 0; 
      let finalBookings = []; 
      const getLocalTodayEa = () => {
          const _d = new Date();
          return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`;
      };
      let lastBookingDate = getLocalTodayEa();
      
      const safePrice = (val) => parseFloat(String(val || '0').replace(',', '.'));
      let latestPrice = 0;
      let preSplitLatestPrice = 0;
      let lastSplitDate = '';
      let lastPriceDate = '';

      copy.bookings.forEach((b, idx) => {
          finalBookings.push(b); 
          if (b.date > lastBookingDate) lastBookingDate = b.date;

          if (b.type === 'Split') {
              const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
              if (ratio > 0) {
                  totalShares = totalShares * ratio;
                  if (latestPrice > 0) {
                      preSplitLatestPrice = latestPrice;
                      latestPrice = latestPrice / ratio;
                  }
              }
              lastSplitDate = b.date || lastSplitDate;
              return;
          }

          const isCapitalAddition = ['Kauf', 'Einzahlung'].includes(b.type);
          const isCapitalReduction = ['Verkauf', 'Auszahlung'].includes(b.type);

          if (isCapitalAddition) {
              if (b.shares) totalShares += Number(b.shares);
              runningPrincipalRaw += Number(b.amount || 0);
          } else if (isCapitalReduction) {
              if (b.shares) totalShares -= Number(b.shares);
              runningPrincipalRaw -= Number(b.amount || 0);
          } else if (b.type === 'Wertanpassung') {
              runningPrincipalRaw += Number(b.amount || 0);
          }

          if (Math.abs(totalShares) < 1e-8) totalShares = 0;

          // RC16 Hotfix: Börsenkurs (b.price) AUSSCHLIESSLICH aus Kauf/Verkauf/Wertanpassung übernehmen — niemals aus Dividende/Gebühr!
          const isPriceBearingType = ['Kauf', 'Verkauf', 'Wertanpassung'].includes(b.type);
          const bPrice = isPriceBearingType ? safePrice(b.price) : 0;
          if (Number.isFinite(bPrice) && bPrice > 0) {
              latestPrice = bPrice;
              lastPriceDate = b.date || lastPriceDate;
          }

          if (Number.isFinite(totalShares) && totalShares > 0 && Number.isFinite(latestPrice) && latestPrice > 0) {
              const expectedMarketValue = totalShares * latestPrice;
              const diff = expectedMarketValue - runningPrincipalRaw;

              if (Math.abs(diff) > 0.01) {
                  const adjAmount = Number(diff.toFixed(2));
                  finalBookings.push({
                      id: `auto_val_${b.id || idx}`, 
                      date: b.date, 
                      type: 'Wertanpassung',
                      subCategory: `${localizedAutoString} (${safeT(t, 'labelPriceShort', 'Kurs')})`,
                      amount: adjAmount, 
                      bookingExchangeRate: b.bookingExchangeRate || assetNode.exchangeRate || 1, 
                      _isAutoValuation: true 
                  });
                  runningPrincipalRaw += adjAmount; 
              }
          } else if (totalShares === 0 && Math.abs(runningPrincipalRaw) > 0.01) {
              const adjAmount = Number((-runningPrincipalRaw).toFixed(2));
              finalBookings.push({
                  id: `auto_val_close_${b.id || idx}`,
                  date: b.date,
                  type: 'Wertanpassung',
                  subCategory: `${localizedAutoString} (${safeT(t, 'labelRealized', 'Realisiert')})`,
                  amount: adjAmount,
                  bookingExchangeRate: b.bookingExchangeRate || assetNode.exchangeRate || 1,
                  _isAutoValuation: true
              });
              runningPrincipalRaw = 0;
          }
      });

      const nodePrice = safePrice(assetNode.price);
      const hasPostSplitSync = Boolean(
          lastSplitDate && (assetNode.bookings || []).some(rb => rb && rb._isAutoValuation && rb.date && rb.date >= lastSplitDate)
      );
      const isLegacyUnadjustedNodePrice = Boolean(
          lastSplitDate && lastSplitDate >= lastPriceDate && !hasPostSplitSync &&
          preSplitLatestPrice > 0 && Number.isFinite(nodePrice) && Math.abs(nodePrice - preSplitLatestPrice) < 1e-4
      );
      const currentPriceToUse = (Number.isFinite(nodePrice) && nodePrice > 0 && !isLegacyUnadjustedNodePrice)
          ? nodePrice
          : ((Number.isFinite(latestPrice) && latestPrice > 0) ? latestPrice : 0);
      if (currentPriceToUse > 0) copy.price = currentPriceToUse;

      if (totalShares > 0 && currentPriceToUse > 0) {
          const expectedCurrentValue = totalShares * currentPriceToUse;
          const diff = expectedCurrentValue - runningPrincipalRaw;

          if (Math.abs(diff) > 0.01) {
              const todayStr = getLocalTodayEa();
              finalBookings.push({
                  id: `auto_val_latest_${assetNode.id}`, 
                  date: todayStr > lastBookingDate ? todayStr : lastBookingDate, 
                  type: 'Wertanpassung',
                  subCategory: `${localizedAutoString} (${safeT(t, 'propCurrentRate', 'Aktueller Kurs')})`,
                  amount: Number(diff.toFixed(2)), 
                  bookingExchangeRate: assetNode.exchangeRate || 1, 
                  _isAutoValuation: true 
              });
          }
      }

      copy.bookings = finalBookings.sort((a, b) => {
          const dateDiff = new Date(b.date) - new Date(a.date);
          if (dateDiff === 0) return (a.customOrder || 0) - (b.customOrder || 0);
          return dateDiff;
      });
      return copy;
  };

  const lastAutoValGuardRef = useRef({ sig: '', count: 0 });
  useEffect(() => {
    if (!selectedNode || selectedNode.type !== 'asset' || !updateTreeData) return;
    const isSec = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(selectedNode.assetClass);
    if (!isSec) return;

    const nonAutoSig = `${selectedNode.id}|${selectedNode.price}|${(selectedNode.bookings || []).filter(b => !b._isAutoValuation).map(b => `${b.id}:${b.date}:${b.type}:${b.amount}:${b.shares}:${b.price}:${b.splitRatio}:${b.splitFrom}:${b.splitTo}`).join('|')}`;
    if (lastAutoValGuardRef.current.sig === nonAutoSig && lastAutoValGuardRef.current.count >= 2) {
      return;
    }
    if (lastAutoValGuardRef.current.sig === nonAutoSig) {
      lastAutoValGuardRef.current.count += 1;
    } else {
      lastAutoValGuardRef.current = { sig: nonAutoSig, count: 1 };
    }

    const evaluated = applyAutoValuation(selectedNode);
    const currentBookings = selectedNode.bookings || [];
    const evalBookings = evaluated.bookings || [];

    const sumCurrent = currentBookings.reduce((s, b) => s + Number(b.amount || 0), 0);
    const sumEval = evalBookings.reduce((s, b) => s + Number(b.amount || 0), 0);
    const priceChanged = Number(evaluated.price) > 0 && Math.abs(Number(selectedNode.price || 0) - Number(evaluated.price)) > 0.0001;

    if (Math.abs(sumCurrent - sumEval) > 0.01 || currentBookings.length !== evalBookings.length || priceChanged) {
      const nextPrice = Number(evaluated.price) > 0 ? Number(evaluated.price) : selectedNode.price;
      const updateRecursive = (nodes) => (nodes || []).map(n => {
        if (n.id === selectedNode.id) return { ...n, bookings: evalBookings, price: nextPrice };
        if (n.children) return { ...n, children: updateRecursive(n.children) };
        return n;
      });
      // RC15 Fix: Automatische Bewertungs-Normalisierung beim Anklicken eines Assets darf keinen Phantom-Undo-Eintrag erzeugen!
      updateTreeData({ banks: updateRecursive(data.banks) }, { skipHistory: true });
      if (priceChanged && setSelectedNode) {
        setSelectedNode(prev => prev && prev.id === selectedNode.id ? { ...prev, bookings: evalBookings, price: nextPrice } : prev);
      }
    }
  }, [
    selectedNode?.id,
    selectedNode?.price,
    (selectedNode?.bookings || []).filter(b => !b._isAutoValuation).map(b => `${b.id}:${b.date}:${b.type}:${b.amount}:${b.shares}:${b.price}:${b.splitRatio}:${b.splitFrom}:${b.splitTo}`).join('|')
  ]);

  const syncLivePriceForAsset = async (targetAsset) => {
      if (!targetAsset) return;
      const finKeys = data?.settings?.finApiKeys || {};
      const result = await ApiSyncEngine.fetchAssetPrice({
          assetNode: targetAsset,
          finKeys,
          baseCurrency,
          showToast,
          safeT,
          t
      });

      if (result && result.price > 0) {
          const { price, provider, apiDate, currentFxRate } = result;
          const fromCurrency = targetAsset.currency;
          const isForeignCurrencyCheck = fromCurrency && fromCurrency !== baseCurrency;
          
          let updatedNode = { ...targetAsset, price: price, exchangeRate: currentFxRate };
          let bookings = [...(updatedNode.bookings || [])];
          
          const syncSubCat = safeT(t, 'catApiPriceSync', 'API Kurs-Sync');
          const existingSyncIdx = bookings.findIndex(b => b.date === apiDate && b.type === 'Wertanpassung' && (b.subCategory === 'API Kurs-Sync' || b.subCategory === syncSubCat));
          
          const newBooking = {
              id: existingSyncIdx >= 0 ? bookings[existingSyncIdx].id : generateId(),
              date: apiDate,
              type: 'Wertanpassung',
              subCategory: safeT(t, 'catApiPriceSync', 'API Kurs-Sync'),
              price: price,
              amount: 0,
              bookingExchangeRate: currentFxRate,
              comment: `#${provider.replace(/\s+/g, '')} EOD-Kurs (FX: 1 ${fromCurrency} = ${currentFxRate} ${baseCurrency})`
          };

          if (existingSyncIdx >= 0) bookings[existingSyncIdx] = newBooking;
          else bookings.push(newBooking);

          updatedNode.bookings = bookings;
          const finalNode = applyAutoValuation(updatedNode);

          const updateRecursive = (nodes) => nodes.map(n => {
              if (n.id === targetAsset.id) return finalNode;
              if (n.children) return { ...n, children: updateRecursive(n.children) };
              return n;
          });
          
          updateTreeData({ banks: updateRecursive(data.banks) });
          if (selectedNode?.id === targetAsset.id) setSelectedNode(finalNode);
          
          const fxNotice = isForeignCurrencyCheck ? ` | FX: ${currentFxRate}` : '';
          if (showToast) showToast(safeT(t, 'msgPriceUpdated', `EOD Kurs (${apiDate}) via ${provider} synchronisiert: ${price} ${fromCurrency}${fxNotice}`), 'success');
      } else if (result !== null) {
          if (showToast) showToast(safeT(t, 'msgPriceFetchFailed', 'Kursabruf fehlgeschlagen. Ticker/ISIN überprüfen oder API-Limit erreicht.'), 'error');
      }
  };

  const renderSmartTags = (text) => {
    if (!text) return null;
    return text.split(/(#\w+)/g).map((part, index) => {
      if (part.startsWith('#')) {
        return <span key={index} className="inline-block px-1.5 py-0.2 mx-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded text-[10px] font-bold tracking-wider">{part}</span>;
      }
      return part;
    });
  };

  const buildPluginHtml = (rawHtml) => {
    const cleanHtml = (ProjectSecurityGuard && typeof ProjectSecurityGuard.sanitizeAiHtml === 'function')
      ? ProjectSecurityGuard.sanitizeAiHtml(rawHtml || '')
      : String(rawHtml || '');
    const safeWidgetData = (ProjectSecurityGuard && typeof ProjectSecurityGuard.createSafeWidgetData === 'function')
      ? ProjectSecurityGuard.createSafeWidgetData(data)
      : data;
    const isDarkNow = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const securityPreamble = (ProjectSecurityGuard && typeof ProjectSecurityGuard.getIframeSecurityPreamble === 'function')
      ? ProjectSecurityGuard.getIframeSecurityPreamble()
      : '';
    const offlineTailwindBlock = (ProjectSecurityGuard && typeof ProjectSecurityGuard.buildOfflineTailwindStyleBlock === 'function')
      ? ProjectSecurityGuard.buildOfflineTailwindStyleBlock()
      : '';

    const injectedScripts = `
    ${securityPreamble}
    ${offlineTailwindBlock}
    <style>
        html, body {
            margin: 0;
            padding: 12px;
            box-sizing: border-box;
            font-family: system-ui, -apple-system, sans-serif;
        }
        * { box-sizing: inherit; }
        canvas { max-width: 100% !important; }
    </style>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script src="https://cdn.plot.ly/plotly-2.32.0.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns"></script>
    <script src="https://cdn.jsdelivr.net/npm/echarts/dist/echarts.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>
    <script>
        (function(){
          var showErr = function(msg) {
            try {
              var box = document.getElementById('__finbundle_widget_err');
              if (!box) {
                box = document.createElement('div');
                box.id = '__finbundle_widget_err';
                box.style.cssText = 'margin:12px;padding:12px 14px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font:600 12px/1.45 system-ui,sans-serif;white-space:pre-wrap;';
                (document.body || document.documentElement).prepend(box);
              }
              box.textContent = (box.textContent ? box.textContent + '\\n' : '') + '⚠ Plugin-Fehler: ' + msg;
            } catch(e) {}
          };
          window.addEventListener('error', function(ev) {
            showErr((ev && ev.message ? ev.message : 'Script-Fehler') + (ev && ev.lineno ? ' (Zeile ' + ev.lineno + ')' : ''));
          });
          window.addEventListener('unhandledrejection', function(ev) {
            showErr(ev && ev.reason ? String(ev.reason.message || ev.reason) : 'Unbehandelter Promise-Fehler');
          });
        })();
    </script>
    ${(() => { const fn = resolveGetFinSpaApiScript(); return typeof fn === 'function' ? fn(activeLang, safeWidgetData, isDarkNow) : ''; })()}
    `;

    let finalDoc = cleanHtml;
    if (isDarkNow && /<html[^>]*>/i.test(finalDoc)) {
      finalDoc = finalDoc.replace(/<html([^>]*)>/i, (match, attrs) => {
        if (/class\s*=\s*["'][^"']*["']/i.test(attrs)) {
          return `<html${attrs.replace(/class\s*=\s*["']([^"']*)["']/i, 'class="$1 dark"')}>`;
        }
        return `<html class="dark"${attrs}>`;
      });
    }
    if (/<\/head>/i.test(finalDoc)) return finalDoc.replace(/<\/head>/i, (m) => injectedScripts + '\n' + m);
    return injectedScripts + finalDoc;
  };

  const togglePinPlugin = (pluginId) => {
    const plugins = data?.plugins || [];
    const updated = plugins.map(p => p.id === pluginId ? { ...p, isPinned: !p.isPinned } : p);
    if (updateTreeData) updateTreeData({ plugins: updated });
    const target = updated.find(p => p.id === pluginId);
    if (showToast) {
      showToast(target.isPinned ? `${safeT(t, 'msgPluginPinned', 'Plugin an Schnellzugriff angepinnt')}: "${target.title}"` : `${safeT(t, 'msgPluginUnpinned', 'Plugin gelöst')}: "${target.title}"`, "info");
    }
  };

  const getCategoryBadgeClass = (category) => {
    const cat = (category || '').toLowerCase();
    if (cat.includes('perform') || cat.includes('rendite') || cat.includes('chart')) {
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60';
    }
    if (cat.includes('vorsorge') || cat.includes('pension') || cat.includes('fire') || cat.includes('3a')) {
      return 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200 dark:border-purple-800/60';
    }
    if (cat.includes('divid') || cat.includes('cash') || cat.includes('ertrag')) {
      return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60';
    }
    if (cat.includes('steuer') || cat.includes('risk') || cat.includes('recht')) {
      return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60';
    }
    return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60';
  };

  // =========================================================================
  // RECHTER FLY-IN DRAWER (SCHLANKER TRIGGER + VOLLSTÄNDIGE SUCHE)
  // =========================================================================
  const renderFlyInDrawer = () => {
    const isAndroidFlyIn = Boolean(effPlatform?.useMobileShell || effPlatform?.isAndroid || (typeof window !== 'undefined' && window.innerWidth < 768));
    const allPlugins = data?.plugins || [];
    const pinnedPlugins = allPlugins.filter(p => p.isPinned);
    const displayPlugins = pinnedPlugins.length > 0 ? pinnedPlugins : allPlugins.slice(0, 4);

    const isAssetSelected = selectedNode && selectedNode.type === 'asset';

    const recentAssets = recentAssetIds
      .map(id => allAssets.find(a => a.id === id))
      .filter(Boolean);

    const quickReports = [
      { id: 'allocation', title: safeT(t, 'repAllocTitle', 'Asset Allokation'), icon: 'Layers', color: 'text-purple-500 bg-purple-50 dark:bg-purple-900/30' },
      { id: 'dividendCalendar', title: safeT(t, 'repDivCalTitle', 'Dividendenkalender'), icon: 'Calendar', color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/30' },
      { id: 'securities', title: safeT(t, 'repSecTitle', 'Wertschriften'), icon: 'TrendingUp', color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/30' },
      { id: 'categoryFlow', title: safeT(t, 'repCatFlowTitle', 'Kategorienfluss'), icon: 'GitMerge', color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/30' }
    ];

    const query = flyInSearch.trim().toLowerCase();
    const matchedBookingsInFlyIn = [];
    if (query) {
      allAssets.forEach(asset => {
        (asset.bookings || []).forEach(b => {
          if (!b._isAutoValuation && (
            (b.comment || '').toLowerCase().includes(query) ||
            (b.subCategory || '').toLowerCase().includes(query) ||
            (b.type || '').toLowerCase().includes(query) ||
            (b.date || '').includes(query) ||
            String(b.amount || '').includes(query)
          )) {
            matchedBookingsInFlyIn.push({ booking: b, asset });
          }
        });
      });
      matchedBookingsInFlyIn.sort((a, b) => new Date(b.booking.date || 0) - new Date(a.booking.date || 0));
    }

    const searchResults = {
      assets: query ? allAssets.filter(a =>
        (a.name || '').toLowerCase().includes(query) ||
        (a.ticker || '').toLowerCase().includes(query) ||
        (a.isin || '').toLowerCase().includes(query) ||
        (a.assetClass || '').toLowerCase().includes(query)
      ) : [],
      bookings: matchedBookingsInFlyIn,
      plugins: query ? allPlugins.filter(p => (p.title || p.name || '').toLowerCase().includes(query) || (p.category || '').toLowerCase().includes(query)) : [],
      reports: query ? quickReports.filter(r => r.title.toLowerCase().includes(query)) : []
    };

    const hasSearchResults = query && (searchResults.assets.length > 0 || searchResults.bookings.length > 0 || searchResults.plugins.length > 0 || searchResults.reports.length > 0);

    const flyInModalNode = isFlyInOpen ? (
          <div className={`fixed inset-0 z-[205] overflow-hidden ${isAndroidFlyIn ? 'flex items-center justify-center p-2 sm:p-4' : ''}`}>
            <div 
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-200 animate-fade-in"
              onClick={() => setIsFlyInOpen(false)}
            />

            <div className={isAndroidFlyIn
              ? 'relative z-10 w-full max-w-[96vw] sm:max-w-3xl max-h-[88vh] flex'
              : 'fixed inset-y-0 right-0 max-w-full flex pl-8'
            }>
              <div
                data-android-sheet={isAndroidFlyIn ? 'true' : undefined}
                className={isAndroidFlyIn
                  ? 'w-full bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/90 flex flex-col overflow-hidden max-h-[88vh]'
                  : 'w-screen max-w-lg bg-white dark:bg-slate-950 shadow-2xl border-l border-gray-200 dark:border-slate-800 flex flex-col animate-slide-left'
                }
              >
                <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Icon name="Zap" size={17} />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                        {safeT(t, 'flyInHeaderTitle', 'FinBundle Schnellzugriff')}
                      </h3>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">{safeT(t, 'flyInHeaderSubtitle', 'Aktionen, Favoriten & benutzerdefinierte Plugins')}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded bg-gray-200 dark:bg-slate-800 text-gray-500 font-semibold">
                      ESC
                    </span>
                    <button 
                      onClick={() => setIsFlyInOpen(false)}
                      className="p-1.5 rounded-xl text-gray-400 hover:text-slate-800 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Icon name="X" size={16} />
                    </button>
                  </div>
                </div>

                <div className="p-3 px-5 border-b border-gray-100 dark:border-slate-800/80 bg-white dark:bg-slate-950 shrink-0">
                  <div className="relative">
                    <Icon name="Search" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input 
                      ref={flyInSearchInputRef}
                      type="text"
                      value={flyInSearch}
                      onChange={e => setFlyInSearch(e.target.value)}
                      placeholder={safeT(t, 'flyInSearchPlaceholder', 'Asset, Ticker, Buchung, Plugin oder Bericht suchen...')}
                      className="w-full pl-9 pr-8 py-2 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                    {flyInSearch && (
                      <button 
                        onClick={() => setFlyInSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                      >
                        <Icon name="X" size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto finspa-scrollbar p-4 sm:p-5 space-y-5">

                  {query ? (
                    <div className="space-y-4 animate-fade-in">
                      {searchResults.assets.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="PieChart" size={12} /> {safeT(t, 'flyInFoundAssets', 'Gefundene Assets')} ({searchResults.assets.length})
                          </div>
                          <div className="space-y-1">
                            {searchResults.assets.map(asset => {
                              const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
                              const val = getAssetValueAtDate(asset, todayStr, allAssets, baseCurrency);
                              return (
                                <div
                                  key={asset.id}
                                  onClick={() => {
                                    setIsFlyInOpen(false);
                                    setSelectedNode(asset);
                                    setActiveReport(null);
                                    setViewMode('vermoegen');
                                  }}
                                  className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-800 hover:border-blue-400 cursor-pointer transition-all"
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    <Icon name="CheckCircle" size={12} className="text-blue-500 shrink-0" />
                                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{asset.name}</span>
                                    {asset.ticker && <span className="text-[10px] font-mono text-blue-500 font-bold">{asset.ticker}</span>}
                                    <span className="text-[10px] text-gray-400 uppercase">({asset.assetClass})</span>
                                  </div>
                                  <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0 ml-2">
                                    {fCur ? fCur(val, baseCurrency) : val}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {searchResults.bookings.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="List" size={12} /> {safeT(t, 'searchFoundBookings', 'Gefundene Buchungen')} ({searchResults.bookings.length})
                          </div>
                          <div className="space-y-1">
                            {searchResults.bookings.map(({ booking, asset }) => (
                              <div
                                key={`${asset.id}_${booking.id}`}
                                onClick={() => {
                                  setIsFlyInOpen(false);
                                  setSelectedNode({ ...asset, selectedBooking: booking });
                                  setActiveReport(null);
                                  setViewMode('vermoegen');
                                }}
                                className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-800 hover:border-blue-400 cursor-pointer transition-all"
                              >
                                <div className="min-w-0 pr-2">
                                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                    {safeFormatDate(booking.date)} • {booking.subCategory || booking.type} ({asset.name})
                                  </div>
                                  {booking.comment && <div className="text-[10px] text-gray-400 truncate">{booking.comment}</div>}
                                </div>
                                <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                                  {fCur ? fCur(booking.amount, asset.currency || baseCurrency) : booking.amount}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {searchResults.plugins.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="Box" size={12} /> {safeT(t, 'flyInFoundPlugins', 'Gefundene Plugins')} ({searchResults.plugins.length})
                          </div>
                          <div className="space-y-1">
                            {searchResults.plugins.map(p => (
                              <div
                                key={p.id}
                                onClick={() => {
                                  setIsFlyInOpen(false);
                                  navigate('plugin', p.id);
                                }}
                                className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-800 hover:border-blue-400 cursor-pointer transition-all"
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <Icon name="Sparkles" size={12} className="text-amber-500 shrink-0" />
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{p.title || p.name}</span>
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${getCategoryBadgeClass(p.category)}`}>
                                  {p.category || safeT(t, 'catGeneral', 'Allgemein')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {searchResults.reports.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="FileText" size={12} /> {safeT(t, 'flyInFoundReports', 'Gefundene Berichte')} ({searchResults.reports.length})
                          </div>
                          <div className="space-y-1">
                            {searchResults.reports.map(rep => (
                              <div
                                key={rep.id}
                                onClick={() => {
                                  setIsFlyInOpen(false);
                                  navigate('vermoegen', rep.id);
                                }}
                                className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-800 hover:border-blue-400 cursor-pointer transition-all"
                              >
                                <div className="flex items-center gap-2">
                                  <Icon name={rep.icon} size={13} className="text-blue-500" />
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{rep.title}</span>
                                </div>
                                <Icon name="ArrowRight" size={12} className="text-gray-400" />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {!hasSearchResults && (
                        <div className="p-6 text-center text-gray-400 border border-dashed border-gray-200 dark:border-slate-800 rounded-2xl">
                          <Icon name="Search" size={20} className="mx-auto mb-1.5 opacity-40 text-blue-500" />
                          <p className="text-xs font-bold">{safeT(t, 'flyInNoResultsTitle', 'Keine Treffer für')} "{flyInSearch}"</p>
                          <p className="text-[11px] text-gray-400 mt-0.5">{safeT(t, 'flyInNoResultsDesc', 'Überprüfen Sie die Eingabe oder leeren Sie das Suchfeld.')}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div>
                        <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2 flex items-center gap-1.5">
                          <Icon name="Activity" size={12} /> {safeT(t, 'flyInFrequentActions', 'Häufige Aktionen')}
                        </h4>
                        <div className="grid grid-cols-2 gap-2">
                          
                          {isAssetSelected ? (
                            <button
                              onClick={() => {
                                setIsFlyInOpen(false);
                                const ac = selectedNode.assetClass;
                                let defType = 'Einzahlung';
                                if (ac === 'realestate') defType = 'Wertanpassung';
                                else if (ac === 'mortgage') defType = 'Abzahlung';
                                else if (ac === 'credit_card') defType = 'Auszahlung';
                                else if (['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac)) defType = 'Kauf';
                                setModalObj({ type: 'addBooking', assetId: selectedNode.id, defaultType: defType });
                              }}
                              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/80 dark:border-slate-800 hover:border-blue-400 text-left transition-all cursor-pointer group shadow-xs"
                            >
                              <div className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform shrink-0">
                                <Icon name="PlusCircle" size={15} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1">
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{safeT(t, 'flyInNewBooking', 'Neue Buchung')}</span>
                                </div>
                                <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate">{safeT(t, 'flyInForAsset', 'Für:')} {selectedNode.name}</div>
                              </div>
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                if (showToast) {
                                  showToast(safeT(t, 'msgSelectAssetFirst', 'Bitte wähle zuerst links ein konkretes Asset aus, um eine Buchung zu erfassen.'), 'error');
                                }
                              }}
                              className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50/60 dark:bg-slate-900/40 border border-dashed border-gray-300 dark:border-slate-800 text-left transition-all cursor-not-allowed group opacity-60 hover:opacity-80"
                              title={safeT(t, 'flyInSelectAssetPrompt', 'Bitte zuerst ein Asset im Navigationsbaum links auswählen')}
                            >
                              <div className="p-1.5 rounded-lg bg-gray-200 dark:bg-slate-800 text-gray-400 group-hover:scale-105 transition-transform shrink-0">
                                <Icon name="PlusCircle" size={15} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-bold text-gray-500 dark:text-gray-400 truncate block">{safeT(t, 'flyInNewBooking', 'Neue Buchung')}</span>
                                <div className="text-[10px] text-gray-400 truncate">{safeT(t, 'flyInNoActiveAsset', 'Kein Asset aktiv')}</div>
                              </div>
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setIsFlyInOpen(false);
                              if (isAssetSelected && ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(selectedNode.assetClass)) {
                                syncLivePriceForAsset(applyAutoValuation(selectedNode));
                              } else {
                                navigate('liveEditor', null);
                              }
                            }}
                            className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 hover:bg-indigo-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/80 dark:border-slate-800 hover:border-indigo-300 text-left transition-all cursor-pointer group"
                          >
                            <div className="p-1.5 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition-transform shrink-0">
                              <Icon name="Cloud" size={15} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{safeT(t, 'flyInLiveRates', 'Live-Kurse')}</div>
                              <div className="text-[10px] text-gray-400 truncate">{safeT(t, 'flyInFetchMarketData', 'Marktdaten abrufen')}</div>
                            </div>
                          </button>

                          <button
                            onClick={() => {
                              setIsFlyInOpen(false);
                              setModalObj({ type: 'pdfImport' });
                            }}
                            className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 hover:bg-emerald-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/80 dark:border-slate-800 hover:border-emerald-300 text-left transition-all cursor-pointer group"
                          >
                            <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
                              <Icon name="FileText" size={15} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{safeT(t, 'flyInPdfScanner', 'PDF Scanner')}</div>
                              <div className="text-[10px] text-gray-400 truncate">{safeT(t, 'flyInParseBankDoc', 'Bankbeleg parsen')}</div>
                            </div>
                          </button>

                          <button
                            onClick={() => {
                              setIsFlyInOpen(false);
                              setModalObj({ type: 'csvImport' });
                            }}
                            className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 hover:bg-purple-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-gray-200/80 dark:border-slate-800 hover:border-purple-300 text-left transition-all cursor-pointer group"
                          >
                            <div className="p-1.5 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform shrink-0">
                              <Icon name="Upload" size={15} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{safeT(t, 'flyInCsvImport', 'CSV Import')}</div>
                              <div className="text-[10px] text-gray-400 truncate">{safeT(t, 'flyInStartWizard', 'Assistent starten')}</div>
                            </div>
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 flex items-center gap-1.5">
                            <Icon name="Box" size={12} /> {safeT(t, 'flyInPinnedPlugins', 'Angepinnte Plugins')} ({displayPlugins.length})
                          </h4>
                          <button 
                            onClick={() => {
                              setIsFlyInOpen(false);
                              navigate('managePlugins', null);
                            }}
                            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                          >
                            {safeT(t, 'flyInManageAll', 'Alle verwalten →')}
                          </button>
                        </div>

                        {displayPlugins.length === 0 ? (
                          <div className="p-4 text-center border-2 border-dashed border-gray-200 dark:border-slate-800 rounded-2xl bg-gray-50 dark:bg-slate-900/40">
                            <Icon name="Bookmark" size={20} className="mx-auto text-amber-500/40 mb-1" />
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{safeT(t, 'flyInNoPluginsPinned', 'Keine Plugins angeheftet')}</p>
                            <p className="text-[10px] text-gray-400 mt-0.5">{safeT(t, 'flyInNoPluginsPinnedDesc', 'Erstellen Sie Add-Ins mit dem KI Copilot oder importieren Sie fertige Vorlagen.')}</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {displayPlugins.map(p => (
                              <div
                                key={p.id}
                                onClick={() => {
                                  setIsFlyInOpen(false);
                                  navigate('plugin', p.id);
                                }}
                                className="group relative p-3 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                              >
                                <div>
                                  <div className="flex justify-between items-start mb-1.5">
                                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold ${getCategoryBadgeClass(p.category)}`}>
                                      {p.category || safeT(t, 'catGeneral', 'Allgemein')}
                                    </span>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        togglePinPlugin(p.id);
                                      }}
                                      className="text-amber-500 hover:scale-110 p-0.5 transition-transform cursor-pointer"
                                      title={p.isPinned ? safeT(t, 'flyInActionUnpin', "Vom Schnellzugriff lösen") : safeT(t, 'flyInActionPin', "Anpinnen")}
                                    >
                                      <Icon name="Bookmark" size={13} className={p.isPinned ? "fill-amber-500" : ""} />
                                    </button>
                                  </div>
                                  <h5 className="font-bold text-xs text-slate-800 dark:text-slate-200 line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                    {p.title || p.name}
                                  </h5>
                                </div>

                                <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100 dark:border-slate-800/80 text-[10px] text-gray-400 font-medium">
                                  <span>{safeT(t, 'flyInActionOpen', 'Öffnen')}</span>
                                  <Icon name="ArrowRight" size={11} className="text-gray-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {recentAssets.length > 0 && (
                        <div>
                          <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2 flex items-center gap-1.5">
                            <Icon name="Clock" size={12} /> {safeT(t, 'flyInRecentAssets', 'Zuletzt geöffnete Assets')}
                          </h4>
                          <div className="space-y-1">
                            {recentAssets.map(asset => {
                              const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
                              const val = getAssetValueAtDate(asset, todayStr, allAssets, baseCurrency);
                              const isSelected = selectedNode?.id === asset.id;
                              return (
                                <div
                                  key={asset.id}
                                  onClick={() => {
                                    setIsFlyInOpen(false);
                                    setSelectedNode(asset);
                                    setActiveReport(null);
                                    setViewMode('vermoegen');
                                  }}
                                  className={`flex items-center justify-between p-2 px-3 rounded-xl border transition-all cursor-pointer group ${
                                    isSelected 
                                      ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-400 dark:border-blue-600 shadow-xs' 
                                      : 'bg-white dark:bg-slate-900 border-gray-200/80 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 pr-2">
                                    {AssetLogo ? (
                                      <AssetLogo node={asset} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={22} fallbackIcon={asset.assetClass === 'realestate' ? 'Home' : (asset.assetClass === 'credit_card' ? 'CreditCard' : (['stock', 'fund', 'crypto'].includes(asset.assetClass) ? 'TrendingUp' : 'Wallet'))} fallbackColor="text-blue-500" fallbackIconSize={13} />
                                    ) : (
                                      <div className="p-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:text-blue-500 transition-colors shrink-0">
                                        <Icon name={asset.assetClass === 'realestate' ? 'Home' : (asset.assetClass === 'credit_card' ? 'CreditCard' : (['stock', 'fund', 'crypto'].includes(asset.assetClass) ? 'TrendingUp' : 'Wallet'))} size={12} />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                        {asset.name}
                                      </div>
                                      <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">
                                        {asset.assetClass || 'Asset'} • {asset.currency || baseCurrency}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 block">
                                      {fCur ? fCur(val, baseCurrency) : val}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div>
                        <h4 className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2 flex items-center gap-1.5">
                          <Icon name="PieChart" size={12} /> {safeT(t, 'flyInKeyReports', 'Wichtigste Berichte')}
                        </h4>
                        <div className="grid grid-cols-2 gap-2">
                          {quickReports.map(rep => {
                            const isCurrentReport = activeReport === rep.id && viewMode === 'vermoegen';
                            return (
                              <button
                                key={rep.id}
                                onClick={() => {
                                  setIsFlyInOpen(false);
                                  navigate('vermoegen', rep.id);
                                }}
                                className={`flex items-center justify-between p-2 rounded-xl border transition-all cursor-pointer group ${
                                  isCurrentReport
                                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-400 dark:border-blue-600 ring-1 ring-blue-400 dark:ring-blue-600'
                                    : 'border-gray-200/80 dark:border-slate-800 hover:border-gray-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className={`p-1.5 rounded-lg ${rep.color} shrink-0`}>
                                    <Icon name={rep.icon} size={13} />
                                  </div>
                                  <span className={`text-xs font-semibold truncate ${isCurrentReport ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400'}`}>
                                    {rep.title}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                </div>

                <div className="p-3 px-5 border-t border-gray-200 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-900/50 flex justify-between items-center text-xs text-gray-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                    {safeT(t, 'flyInCockpitFooter', 'FinBundle Cockpit')}
                  </span>
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => {
                        setIsFlyInOpen(false);
                        navigate('ai', null);
                      }}
                      className="hover:text-blue-500 flex items-center gap-1 transition-colors cursor-pointer font-medium"
                    >
                      <Icon name="Sparkles" size={12} className="text-amber-400" /> {safeT(t, 'flyInCopilotFooter', 'Copilot')}
                    </button>
                    <button 
                      onClick={() => {
                        setIsFlyInOpen(false);
                        setModalObj({ type: 'settings' });
                      }}
                      className="hover:text-slate-800 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer font-medium"
                    >
                      <Icon name="Settings" size={12} /> {safeT(t, 'fileSettings', 'Einstellungen')}
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>
    ) : null;

    const renderPortaledFlyIn = () => {
      if (!flyInModalNode) return null;
      try {
        const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
        if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
          return rDom.createPortal(flyInModalNode, document.body);
        }
      } catch (e) {}
      return flyInModalNode;
    };

    return (
      <>
        {!effPlatform?.preferTileHub && (
          <div 
            onClick={() => setIsFlyInOpen(true)}
            className="print-hide fixed right-0 top-1/2 -translate-y-1/2 z-40 group cursor-pointer transition-all duration-300"
            title={safeT(t, 'flyInOpenTooltip', 'Schnellzugriff & Command-Center öffnen')}
          >
            <div className="bg-slate-900/85 hover:bg-blue-600 text-white backdrop-blur-md py-2.5 px-1.5 rounded-l-xl shadow-lg flex flex-col items-center gap-1.5 border-y border-l border-slate-700/80 hover:border-blue-400/80 transition-all hover:pr-2.5">
              <div className="relative">
                <Icon name="Zap" size={13} className="text-amber-400 group-hover:scale-110 transition-transform duration-300" />
                {pinnedPlugins.length > 0 && (
                  <span className="absolute -top-1.5 -left-1.5 bg-blue-500 text-white text-[8px] font-black w-3.5 h-3.5 rounded-full flex items-center justify-center ring-1 ring-slate-900">
                    {pinnedPlugins.length}
                  </span>
                )}
              </div>
              <span className="text-[9px] font-black uppercase tracking-widest [writing-mode:vertical-lr] rotate-180 py-1 opacity-85 group-hover:opacity-100">
                {safeT(t, 'flyInTitleTab', 'Schnell-Zugriff')}
              </span>
              <Icon name="ChevronLeft" size={10} className="text-slate-400 group-hover:text-white transition-colors" />
            </div>
          </div>
        )}
        {renderPortaledFlyIn()}
      </>
    );
  };

  // --- HAUPTANSICHTS-ROUTER ---
  const renderMainView = () => {
    // 1. PLUGINS VERWALTEN
    if (viewMode === 'managePlugins') {
      const plugins = data?.plugins || [];
      const allCategories = Array.from(new Set(plugins.map(p => p.category || 'Allgemein')));

      const filteredPlugins = plugins.filter(p => {
        if (pluginCategoryFilter !== 'ALL' && (p.category || 'Allgemein') !== pluginCategoryFilter) return false;
        if (pluginSearch.trim()) {
          const q = pluginSearch.toLowerCase();
          return (p.title || '').toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q);
        }
        return true;
      });

      const handleSavePluginEdit = () => {
        if (!editingPlugin || !editingPlugin.title.trim()) return alert(safeT(t, 'msgPluginNameRequired', "Bitte einen Namen angeben."));
        const updated = plugins.map(p => p.id === editingPlugin.id ? editingPlugin : p);
        if (updateTreeData) updateTreeData({ plugins: updated });
        if (showToast) showToast(safeT(t, 'msgPluginUpdated', "Plugin erfolgreich aktualisiert"), "success");
        setEditingPlugin(null);
      };

      const handleDeletePlugin = (id, title) => {
        if (window.confirm(`${safeT(t, 'msgConfirmDeletePlugin', 'Möchten Sie das Plugin wirklich löschen?')} (${title})`)) {
          const updated = plugins.filter(p => p.id !== id);
          if (updateTreeData) updateTreeData({ plugins: updated });
          if (activeReport === id) navigate('vermoegen', 'overview');
          if (showToast) showToast(safeT(t, 'msgPluginDeleted', "Plugin gelöscht"), "info");
        }
      };

      const handleExportSinglePlugin = async (plugin) => {
        const exportData = {
          type: 'FINBUNDLE_PLUGIN',
          version: '1.2',
          exportedAt: new Date().toISOString(),
          plugin: {
            title: plugin.title || plugin.name,
            category: plugin.category || 'Allgemein',
            code: plugin.code || '',
            isPinned: !!plugin.isPinned,
            createdAt: plugin.createdAt || new Date().toISOString()
          }
        };
        const cleanName = (plugin.title || 'plugin').replace(/[^\w\d-_]/g, '_');
        const fileName = `${cleanName}.finplugin.json`;
        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
          await window.finbundleSaveOrShare(blob, fileName, 'application/json');
        } else {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
      };

      const handleExportAllPlugins = async () => {
        if (plugins.length === 0) return alert(safeT(t, 'msgNoPluginsToExport', "Keine Plugins vorhanden."));
        const bundleData = {
          type: 'FINBUNDLE_PLUGIN_BUNDLE',
          version: '1.2',
          exportedAt: new Date().toISOString(),
          plugins: plugins.map(p => ({
            title: p.title || p.name,
            category: p.category || 'Allgemein',
            code: p.code || '',
            isPinned: !!p.isPinned,
            createdAt: p.createdAt || new Date().toISOString()
          }))
        };
        const fileName = `FinBundle_Plugins_Bundle_${(() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })()}.json`;
        const blob = new Blob([JSON.stringify(bundleData, null, 2)], { type: 'application/json' });
        if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
          await window.finbundleSaveOrShare(blob, fileName, 'application/json');
        } else {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
      };

      const handleImportFile = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const content = JSON.parse(event.target.result);
            let importedList = [];
            if (content.type === 'FINBUNDLE_PLUGIN' && content.plugin) importedList.push(content.plugin);
            else if (content.type === 'FINBUNDLE_PLUGIN_BUNDLE' && Array.isArray(content.plugins)) importedList = content.plugins;
            else if (Array.isArray(content)) importedList = content;
            else if (content.title && content.code) importedList.push(content);
            else throw new Error(safeT(t, 'msgInvalidPluginFormat', "Ungültiges Plugin-Format."));

            const existingTitles = new Set(plugins.map(p => (p.title || p.name).toLowerCase()));
            let quarantinedCount = 0;
            const newPluginsToAdd = importedList.map(raw => {
              let finalTitle = (raw.title || safeT(t, 'newPluginDefaultName', 'Neues Plugin')).trim();
              if (existingTitles.has(finalTitle.toLowerCase())) finalTitle = `${finalTitle} (${safeT(t, 'labelImported', 'Importiert')})`;
              existingTitles.add(finalTitle.toLowerCase());
              const rawCode = String(raw.code || '');
              const scan = ProjectSecurityGuard?.scanAiHtml ? ProjectSecurityGuard.scanAiHtml(rawCode) : { status: 'clean', criticalCount: 0, findings: [] };
              const cleanCode = ProjectSecurityGuard?.sanitizeAiHtml ? ProjectSecurityGuard.sanitizeAiHtml(rawCode) : rawCode;
              if (scan.criticalCount > 0) quarantinedCount++;
              return {
                id: 'plug_' + Math.random().toString(36).substr(2, 9),
                title: finalTitle,
                category: raw.category?.trim() || 'Allgemein',
                code: cleanCode,
                isPinned: !!raw.isPinned,
                _securityStatus: scan.status,
                _securityFindings: scan.findings || [],
                createdAt: raw.createdAt || new Date().toISOString()
              };
            });

            const updated = [...plugins, ...newPluginsToAdd];
            if (updateTreeData) updateTreeData({ plugins: updated });
            if (showToast) {
              if (quarantinedCount > 0) {
                showToast(`${newPluginsToAdd.length} Plugin(s) importiert — ${quarantinedCount} ${safeT(t, 'msgSecurityQuarantinedShort', 'wegen verdächtigem Code unter Quarantäne gestellt!')}`, "warning");
              } else {
                showToast(`${newPluginsToAdd.length} ${safeT(t, 'msgPluginsImportSuccess', 'Plugin(s) erfolgreich importiert')}`, "success");
              }
            }
          } catch (err) {
            alert(`${safeT(t, 'msgPluginImportFailed', 'Import fehlgeschlagen: ')}${err.message}`);
          } finally {
            if (pluginFileInputRef.current) pluginFileInputRef.current.value = '';
          }
        };
        reader.readAsText(file);
      };

      return (
        <div className="p-3 sm:p-5 lg:p-6 h-full bg-white dark:bg-slate-950 overflow-auto finspa-scrollbar">
          <input type="file" ref={pluginFileInputRef} onChange={handleImportFile} accept=".json,.finplugin" className="hidden" />

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-200 dark:border-slate-800 pb-4 mb-5 gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2.5">
                <Icon name="Folder" className="text-blue-500" size={20} />
                {safeT(t, 'pluginsManagerTitle', 'Plugins & Add-Ins verwalten')}
              </h2>
              <p className="text-gray-500 text-xs mt-0.5">
                {safeT(t, 'pluginsManagerSubtitle', 'Exportiere Vorlagen, pinne wichtige Widgets an dein Fly-In-Cockpit oder importiere Add-Ins von anderen Nutzern.')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => pluginFileInputRef.current?.click()} className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer">
                <Icon name="Upload" size={14} /> <span>{safeT(t, 'btnImportPlugin', 'Plugin importieren')}</span>
              </button>
              {plugins.length > 0 && (
                <button onClick={handleExportAllPlugins} className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer">
                  <Icon name="Download" size={14} /> <span>{safeT(t, 'btnExportAllPlugins', 'Alle exportieren')}</span>
                </button>
              )}
              <button onClick={() => navigate('ai', null)} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer">
                <Icon name="PlusCircle" size={14} /> <span>{safeT(t, 'btnNewPluginCopilot', 'Neues Plugin (Copilot)')}</span>
              </button>
              <button onClick={() => navigate('vermoegen', 'overview')} className="px-3 py-1.5 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer">
                {safeT(t, 'btnBack', 'Zurück')}
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <button 
                onClick={() => setPluginCategoryFilter('ALL')}
                className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${pluginCategoryFilter === 'ALL' ? 'bg-blue-600 text-white shadow-xs' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300'}`}
              >
                {safeT(t, 'filterCategoryAll', 'Alle')} ({plugins.length})
              </button>
              {allCategories.map(cat => (
                <button 
                  key={cat}
                  onClick={() => setPluginCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${pluginCategoryFilter === cat ? 'bg-blue-600 text-white shadow-xs' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300'}`}
                >
                  {cat} ({plugins.filter(p => (p.category || 'Allgemein') === cat).length})
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <input 
                type="text"
                placeholder={safeT(t, 'searchPluginsPlaceholder', 'Plugin suchen...')}
                value={pluginSearch}
                onChange={e => setPluginSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500"
              />
              <Icon name="Search" size={13} className="absolute left-2.5 top-2 text-gray-400" />
            </div>
          </div>

          {filteredPlugins.length === 0 ? (
            <div className="bg-gray-50 dark:bg-slate-900 border-2 border-dashed border-gray-200 dark:border-slate-800 rounded-2xl p-10 text-center text-gray-400">
              <Icon name="Box" size={36} className="mx-auto mb-3 opacity-30 text-blue-500" />
              <h3 className="text-base font-bold text-slate-700 dark:text-slate-300 mb-1">{safeT(t, 'pluginsEmptyTitle', 'Keine Plugins gefunden')}</h3>
              <p className="text-xs text-gray-400 mb-4">{safeT(t, 'pluginsEmptyDesc', 'Erstelle individuelle Analysen im AI Copilot oder importiere eine fertige .finplugin.json-Datei.')}</p>
              <div className="flex justify-center gap-2.5">
                <button 
                  onClick={() => pluginFileInputRef.current?.click()}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {safeT(t, 'btnImportFile', 'Datei importieren')}
                </button>
                <button 
                  onClick={() => navigate('ai', null)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {safeT(t, 'btnToAiCopilot', 'Zum AI Copilot')}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50/80 dark:bg-slate-800/60 border-b border-gray-200 dark:border-slate-800 text-[11px] uppercase font-bold text-gray-500">
                  <tr>
                    <th className="p-2.5 w-10 text-center">{safeT(t, 'colPin', 'Pin')}</th>
                    <th className="p-2.5">{safeT(t, 'colReportName', 'Name des Reports')}</th>
                    <th className="p-2.5">{safeT(t, 'colCategory', 'Kategorie')}</th>
                    <th className="p-2.5 text-center">{safeT(t, 'colCreatedAt', 'Erstellt am')}</th>
                    <th className="p-2.5 text-right">{safeT(t, 'colActions', 'Aktionen')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                  {filteredPlugins.map(p => (
                    <tr key={p.id} className="hover:bg-gray-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-2.5 text-center">
                        <button 
                          onClick={() => togglePinPlugin(p.id)} 
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${p.isPinned ? 'text-amber-500 bg-amber-50 dark:bg-amber-900/30 font-bold' : 'text-gray-300 hover:text-gray-500'}`}
                          title={p.isPinned ? safeT(t, 'flyInActionUnpin', "Vom Fly-In lösen") : safeT(t, 'flyInActionPin', "An Fly-In anpinnen")}
                        >
                          <Icon name="Bookmark" size={14} />
                        </button>
                      </td>
                      <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <span className="truncate">{p.title || p.name}</span>
                        {p.isPinned && <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">{safeT(t, 'badgeFlyInPinned', 'Fly-In')}</span>}
                        {p._securityStatus === 'quarantined' ? (
                          <span
                            className="text-[10px] bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0"
                            title={(p._securityFindings || []).map(f => f.label).join(' • ')}
                          >
                            <Icon name="AlertTriangle" size={10} /> {safeT(t, 'badgeSecurityQuarantine', 'Quarantäne')}
                          </span>
                        ) : p._securityStatus === 'unlocked' ? (
                          <span
                            className="text-[10px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0"
                            title={(p._securityFindings || []).map(f => f.label).join(' • ')}
                          >
                            <Icon name="Shield" size={10} /> {safeT(t, 'badgeSecuritySandboxUnlocked', 'Sandbox aktiv')}
                          </span>
                        ) : (
                          <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                            <Icon name="Shield" size={10} /> {safeT(t, 'badgeSecurityVerified', 'Geprüft')}
                          </span>
                        )}
                      </td>
                      <td className="p-2.5">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${getCategoryBadgeClass(p.category)}`}>
                          {p.category || safeT(t, 'catGeneral', 'Allgemein')}
                        </span>
                      </td>
                      <td className="p-2.5 text-center font-mono text-xs text-gray-400">
                        {p.createdAt ? (window.FinBundleFormat?.formatDate ? window.FinBundleFormat.formatDate(p.createdAt, data?.settings || {}) : new Date(p.createdAt).toLocaleDateString('de-CH')) : '-'}
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button onClick={() => navigate('plugin', p.id)} className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer">
                            {safeT(t, 'flyInActionOpen', 'Öffnen')}
                          </button>
                          <button onClick={() => handleExportSinglePlugin(p)} className="p-1.5 text-gray-500 hover:text-emerald-600 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer" title={safeT(t, 'fileExportTitle', "Exportieren")}>
                            <Icon name="Download" size={13} />
                          </button>
                          <button onClick={() => setEditingPlugin({ ...p })} className="p-1.5 text-gray-500 hover:text-blue-600 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer" title={safeT(t, 'btnEdit', "Bearbeiten")}>
                            <Icon name="Edit" size={13} />
                          </button>
                          <button onClick={() => handleDeletePlugin(p.id, p.title || p.name)} className="p-1.5 text-gray-400 hover:text-red-600 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer" title={safeT(t, 'btnDelete', "Löschen")}>
                            <Icon name="Trash" size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {editingPlugin && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
              <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-gray-200 dark:border-slate-700 flex flex-col max-h-[90vh]">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{safeT(t, 'modalEditPluginTitle', 'Plugin bearbeiten')}</h3>
                  <button onClick={() => setEditingPlugin(null)} className="cursor-pointer"><Icon name="X" size={16} /></button>
                </div>
                <div className="p-4 space-y-3 overflow-y-auto finspa-scrollbar flex-1">
                  <input type="text" value={editingPlugin.title} onChange={e => setEditingPlugin({ ...editingPlugin, title: e.target.value })} className="w-full p-2 border rounded-xl text-sm font-semibold mb-1" />
                  <textarea value={editingPlugin.code || ''} onChange={e => setEditingPlugin({ ...editingPlugin, code: e.target.value })} rows={12} className="w-full p-3 font-mono text-xs border rounded-xl bg-slate-950 text-slate-200" />
                </div>
                <div className="p-3 border-t flex justify-end gap-2">
                  <button onClick={() => setEditingPlugin(null)} className="px-3.5 py-1.5 border rounded-xl text-xs font-bold cursor-pointer">{safeT(t, 'btnCancel', 'Abbrechen')}</button>
                  <button onClick={handleSavePluginEdit} className="px-4 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold cursor-pointer">{safeT(t, 'btnSave', 'Speichern')}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // 2. VIEW-MODE: PLUGINS ANZEIGEN & DRUCKEN
    if (viewMode === 'plugin' || (viewMode !== 'ai' && viewMode !== 'tradingAgent' && viewMode !== 'datensicht' && viewMode !== 'liveEditor' && viewMode !== 'managePlugins' && data?.plugins && data.plugins.some(p => p.id === activeReport))) {
      const activePlugin = (data?.plugins || []).find(p => p.id === activeReport) || (data?.plugins || [])[0];
      if (!activePlugin) return null;

      return (
        <div className="p-3 sm:p-5 lg:p-6 h-full bg-white dark:bg-slate-950 overflow-auto finspa-scrollbar flex flex-col">
          <ReportHeader 
              title={activePlugin.title} 
              subtitle={`${activePlugin.category} • ${safeT(t, 'pluginCreatedWithCopilot', 'Erstellt mit FinBundle AI Copilot')}`} 
              iconName="Sparkles"
              iconColor="text-indigo-600"
              iconBg="bg-indigo-100"
              isTreeVisible={isTreeVisible} 
              setIsTreeVisible={setIsTreeVisible}
              t={t}
          >
              <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setPluginReloadTick(c => c + 1)}
                    className="p-1.5 rounded-xl text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 transition-colors cursor-pointer shadow-xs"
                    title={safeT(t, 'aiWidgetReload', 'Widget neu laden')}
                  >
                      <Icon name="RefreshCw" size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPluginFullscreen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer shadow-xs"
                    title={safeT(t, 'aiExpandWidget', 'Vollbild')}
                  >
                      <Icon name="Maximize2" size={13} />
                      <span className="hidden sm:inline">{safeT(t, 'aiExpandWidget', 'Vollbild')}</span>
                  </button>
                  <button 
                    onClick={() => togglePinPlugin(activePlugin.id)} 
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer shadow-xs ${
                      activePlugin.isPinned 
                        ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/30 dark:border-amber-700 dark:text-amber-300' 
                        : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50 dark:bg-slate-800 dark:border-slate-700 dark:text-gray-300'
                    }`}
                  >
                      <Icon name="Bookmark" size={13} /> 
                      <span className="hidden sm:inline">{activePlugin.isPinned ? safeT(t, 'pluginInQuickAccess', 'Im Schnellzugriff') : safeT(t, 'pluginPinAction', 'Anheften')}</span>
                  </button>
              </div>
          </ReportHeader>

          <div className="flex-1 w-full bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xs overflow-hidden min-h-[420px] sm:min-h-[520px] relative">
              {(() => {
                const liveScan = (activePlugin._securityStatus !== 'unlocked' && ProjectSecurityGuard?.scanAiHtml)
                  ? ProjectSecurityGuard.scanAiHtml(activePlugin.code || '')
                  : null;
                const isQuarantined = activePlugin._securityStatus === 'quarantined' || (liveScan && liveScan.criticalCount > 0 && activePlugin._securityStatus !== 'unlocked');
                const findings = (Array.isArray(activePlugin._securityFindings) && activePlugin._securityFindings.length > 0)
                  ? activePlugin._securityFindings
                  : (liveScan?.findings || []);

                if (isQuarantined) {
                  return (
                    <div className="p-6 sm:p-10 max-w-2xl mx-auto my-8 bg-rose-50/70 dark:bg-rose-950/30 border-2 border-rose-300 dark:border-rose-800 rounded-2xl space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 rounded-xl bg-rose-600 text-white shrink-0">
                          <Icon name="Shield" size={20} />
                        </div>
                        <div>
                          <h3 className="font-black text-base sm:text-lg text-rose-900 dark:text-rose-200">
                            {safeT(t, 'secQuarantineTitle', 'KI-Plugin aus Sicherheitsgründen blockiert (Quarantäne)')}
                          </h3>
                          <p className="text-xs text-rose-800/90 dark:text-rose-300/90 mt-1 leading-relaxed">
                            {safeT(t, 'secQuarantineDesc', 'Die lokale Sicherheitsprüfung hat potenziell gefährliche Befehle in diesem KI-generierten Plugin erkannt. Der Code wurde bereinigt und nicht automatisch ausgeführt.')}
                          </p>
                        </div>
                      </div>

                      {findings.length > 0 && (
                        <ul className="space-y-1.5 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 text-xs">
                          {findings.map((f, fi) => (
                            <li key={fi} className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${f.severity === 'critical' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'}`}>
                                {f.severity}
                              </span>
                              <span>{f.label}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex flex-wrap gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = (data?.plugins || []).map(p => p.id === activePlugin.id ? { ...p, _securityStatus: 'unlocked', _securityUnlockedByUser: true } : p);
                            if (updateTreeData) updateTreeData({ plugins: updated });
                          }}
                          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                        >
                          {safeT(t, 'btnUnlockSandbox', 'Bereinigt in strikter Sandbox öffnen (Netzwerk gesperrt)')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(safeT(t, 'confirmDeletePlugin', 'Dieses Plugin dauerhaft löschen?'))) {
                              const updated = (data?.plugins || []).filter(p => p.id !== activePlugin.id);
                              if (updateTreeData) updateTreeData({ plugins: updated });
                              if (setViewMode) setViewMode('managePlugins');
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                        >
                          {safeT(t, 'btnDeletePlugin', 'Plugin dauerhaft löschen')}
                        </button>
                      </div>
                    </div>
                  );
                }

                if (isPluginFullscreen) {
                  const hostPlat = getEditorHostPlatformSnapshot(true);
                  const isPhoneFs = hostPlat.viewportWidth < 640;
                  const isTabletFs = hostPlat.isAndroid && !isPhoneFs;
                  const fsShellCls = isPhoneFs
                    ? 'fixed inset-0 z-[240] flex flex-col bg-white dark:bg-slate-950 overflow-hidden'
                    : (isTabletFs
                        ? 'fixed inset-2 z-[240] flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl'
                        : 'fixed inset-3 lg:inset-5 z-[240] flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl');

                  const triggerPluginPdf = () => {
                    try {
                      const plgFrame = document.getElementById('active-plugin-iframe');
                      if (plgFrame && plgFrame.contentWindow) {
                        plgFrame.contentWindow.postMessage({ type: 'TRIGGER_PLUGIN_PDF' }, '*');
                      }
                    } catch (e) {}
                  };

                  const fsOverlay = (
                    <div className="fixed inset-0 z-[235]">
                      {!isPhoneFs && (
                        <div
                          className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs animate-fade-in"
                          onClick={() => setIsPluginFullscreen(false)}
                        />
                      )}
                      <div data-android-sheet={hostPlat.isAndroid ? 'true' : undefined} className={fsShellCls}>
                        <div className={`bg-gray-50/95 dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 shrink-0 ${isPhoneFs ? 'fb-top-bar-safe' : ''}`}>
                          <div className="px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Icon name="Sparkles" size={15} className="text-indigo-500 shrink-0" />
                              <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white truncate">{activePlugin.title}</span>
                              <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                                <Icon name={isPhoneFs ? 'Smartphone' : (isTabletFs ? 'Tablet' : 'Monitor')} size={10} />
                                <span>{hostPlat.os.toUpperCase()} · {hostPlat.formFactor}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={triggerPluginPdf}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                                title={safeT(t, 'btnExportPdf', 'Als PDF exportieren')}
                              >
                                <Icon name="FilePdf" size={14} />
                                <span className="hidden sm:inline">PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPluginReloadTick(c => c + 1)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                                title={safeT(t, 'aiWidgetReload', 'Widget neu laden')}
                              >
                                <Icon name="RefreshCw" size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsPluginFullscreen(false)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-white hover:bg-rose-600 hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                                title={safeT(t, 'aiCollapseWidget', 'Vollbild schliessen')}
                              >
                                <Icon name="Minimize2" size={14} />
                                <span className="hidden sm:inline">{safeT(t, 'btnClose', 'Schliessen')}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="relative flex-1 min-h-0 w-full bg-white dark:bg-slate-950 fb-bottom-nav-safe">
                          <IsolatedPluginFrame
                            pluginId={activePlugin.id}
                            pluginCode={activePlugin.code}
                            pluginTitle={activePlugin.title}
                            data={data}
                            activeLang={activeLang}
                            isExpanded={true}
                            reloadTick={pluginReloadTick}
                          />
                        </div>
                      </div>
                    </div>
                  );

                  let portalNode = fsOverlay;
                  try {
                    const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
                    if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
                      portalNode = rDom.createPortal(fsOverlay, document.body);
                    }
                  } catch (e) {}

                  return (
                    <>
                      <div className="p-6 flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-2">
                          <Icon name="Maximize2" size={14} />
                          <span>{activePlugin.title} — {safeT(t, 'aiExpandWidget', 'Vollbild')}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsPluginFullscreen(false)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                        >
                          {safeT(t, 'aiCollapseWidget', 'Vollbild schliessen')}
                        </button>
                      </div>
                      {portalNode}
                    </>
                  );
                }

                return (
                  <IsolatedPluginFrame
                    pluginId={activePlugin.id}
                    pluginCode={activePlugin.code}
                    pluginTitle={activePlugin.title}
                    data={data}
                    activeLang={activeLang}
                    isExpanded={false}
                    reloadTick={pluginReloadTick}
                  />
                );
              })()}
          </div>
        </div>
      );
    }

    // 3. DATENSICHT (MIT FUNKTIONIERENDER LIVE-SUCHE)
    if (viewMode === 'datensicht') {
      const handleCopy = (payload) => {
          navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
          if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgCopied', "In Zwischenablage kopiert"), "success");
      };

      const getActiveData = () => {
          if (selectedDataPath === 'banks') return data.banks;
          if (selectedDataPath === 'budget') return data.budget;
          if (selectedDataPath === 'settings') return data.settings;
          if (selectedDataPath === 'scenarios') return data.scenarios;
          if (selectedDataPath === 'recurringBookings') return data.recurringBookings || [];
          return data;
      };

      return (
          <div className="p-0 h-full flex flex-col bg-gray-50 dark:bg-slate-950 overflow-hidden">
              <div className="bg-white dark:bg-slate-900 border-b p-3 flex justify-between items-center shadow-xs">
                  <div className="flex items-center gap-2.5">
                      <div className="bg-slate-800 text-white p-1.5 rounded-lg"><Icon name="Code" size={16} /></div>
                      <div>
                          <h2 className="text-sm sm:text-base font-black text-slate-800 dark:text-white uppercase tracking-tight">{safeT(t, 'viewData', 'Innere Datenhaltung')}</h2>
                          <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">{safeT(t, 'descSystemExplorer', 'System-Explorer & JSON-Inspector')}</p>
                      </div>
                  </div>
                  <div className="flex gap-2">
                      <button onClick={() => handleCopy(data)} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer">
                          <Icon name="Copy" size={13} className="text-white" /> {safeT(t, 'btnCopyProject', 'Gesamtes Projekt kopieren')}
                      </button>
                  </div>
              </div>

              <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                  <div className="w-full md:w-56 border-b md:border-b-0 md:border-r bg-white dark:bg-slate-900/50 p-2 md:p-3 flex md:block gap-1.5 overflow-x-auto md:space-y-1.5 shrink-0">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">{safeT(t, 'labelAreas', 'Bereiche')}</p>
                      {[
                          { id: 'root', label: safeT(t, 'labelFullObject', 'Komplettes Objekt'), icon: 'Box' },
                          { id: 'banks', label: safeT(t, 'labelBanksAssets', 'Banken & Assets'), icon: 'Shield' },
                          { id: 'budget', label: safeT(t, 'labelBudgetPlanning', 'Budget-Planung'), icon: 'List' },
                          { id: 'settings', label: safeT(t, 'labelConfig', 'Konfiguration'), icon: 'Settings' },
                          { id: 'scenarios', label: safeT(t, 'labelScenarios', 'Szenarien'), icon: 'TrendingUp' },
                          { id: 'recurringBookings', label: safeT(t, 'menuRecurringBookings', 'Auto-Buchungen'), icon: 'RefreshCw' }
                      ].map(item => (
                          <button 
                              key={item.id}
                              onClick={() => setSelectedDataPath(item.id)}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${selectedDataPath === item.id ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 shadow-xs ring-1 ring-blue-200' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800'}`}
                          >
                              <Icon name={item.icon} size={13} /> {item.label}
                          </button>
                      ))}
                  </div>

                  <div className="flex-grow flex flex-col overflow-hidden bg-white dark:bg-slate-900 shadow-inner">
                      <div className="p-2 border-b bg-gray-50/50 dark:bg-slate-800/50 flex items-center gap-2">
                           <div className="bg-white dark:bg-slate-800 border rounded-lg px-2 py-1 flex items-center gap-2 w-full max-w-sm shadow-xs">
                              <Icon name="Search" size={12} className="text-gray-400" />
                              <input 
                                  type="text" 
                                  placeholder={safeT(t, 'placeholderSearchKeys', 'Suche in Schlüsseln/Werten...')} 
                                  value={dataSearch}
                                  onChange={e => setDataSearch(e.target.value)}
                                  className="bg-transparent border-none outline-none text-xs w-full text-gray-700 dark:text-gray-200"
                              />
                              {dataSearch && (
                                <button onClick={() => setDataSearch('')} className="text-gray-400 hover:text-gray-600">
                                  <Icon name="X" size={11} />
                                </button>
                              )}
                           </div>
                      </div>
                      <div className="flex-1 overflow-auto p-3 finspa-scrollbar font-mono">
                          <div className="bg-gray-50 dark:bg-slate-950/50 rounded-xl border dark:border-slate-800 p-4 min-h-full">
                              <JsonNode label={selectedDataPath.toUpperCase()} data={getActiveData()} t={t} searchQuery={dataSearch.trim()} />
                          </div>
                      </div>
                  </div>
              </div>
          </div>
      );
    }

    // 4. KI-DASHBOARD, TRADING AGENT & API LIVE-EDITOR (einheitliche Navigations-Props)
    if (viewMode === 'ai' || activeReport === 'ai') {
        const ResolvedAiDashboard = TopLevelAiDashboard || resolveAiDashboard() || (() => <div className="p-6 text-center">{safeT(t, 'errAiDashboardMissing', 'AiDashboard.jsx fehlt')}</div>);
        return (
            <ResolvedAiDashboard
                data={data}
                fCur={safeFCur}
                t={t}
                setModalObj={setModalObj}
                setSelectedNode={setSelectedNode}
                setActiveReport={setActiveReport}
                setViewMode={setViewMode}
                updateTreeData={updateTreeData}
                showToast={showToast}
                isTreeVisible={isTreeVisible}
                setIsTreeVisible={setIsTreeVisible}
            />
        );
    }

    if (viewMode === 'tradingAgent' || activeReport === 'tradingAgent') {
        const ResolvedTradingAgent = TopLevelTradingAgentDashboard || resolveTradingAgentDashboard() || (() => <div className="p-6 text-center">TradingAgentDashboard.jsx fehlt im Ordner components/ai/</div>);
        return (
            <ResolvedTradingAgent
                data={data}
                fCur={safeFCur}
                t={t}
                setModalObj={setModalObj}
                setSelectedNode={setSelectedNode}
                setActiveReport={setActiveReport}
                setViewMode={setViewMode}
                updateTreeData={updateTreeData}
                showToast={showToast}
                isTreeVisible={isTreeVisible}
                setIsTreeVisible={setIsTreeVisible}
                activeProfile={effProfile}
            />
        );
    }

    if (viewMode === 'liveEditor') {
        return (
            <ApiLiveEditorDashboard
                data={data}
                updateTreeData={updateTreeData}
                fCur={safeFCur}
                t={t}
                setModalObj={setModalObj}
                setSelectedNode={setSelectedNode}
                setActiveReport={setActiveReport}
                setViewMode={setViewMode}
                showToast={showToast}
                isTreeVisible={isTreeVisible}
                setIsTreeVisible={setIsTreeVisible}
            />
        );
    }

    // 5. STANDARD REPORTS
    if (activeReport) {
      const jRegHeader = typeof window !== 'undefined' ? window.FinBundleJurisdictions : null;
      const dynHdrLabels = (jRegHeader && typeof jRegHeader.getReportLabels === 'function')
          ? jRegHeader.getReportLabels(data?.settings?.homeCountry || 'CH', activeLang, t)
          : {
              pensionTitle: safeT(t, 'repPenTitle', 'Vorsorge Performance'),
              pensionSub: safeT(t, 'repPenSub', 'Säule 3a & PK'),
              taxSub: safeT(t, 'repTaxSub', 'Steuerrelevante Daten')
            };

      const getReportConfig = (reportId) => {
          const configs = {
              'accountsHub': { title: safeT(t, 'repAccountsHubTitle', 'Konten · Kachel-Übersicht'), subtitle: safeT(t, 'repAccountsHubSub', 'Tippe auf eine Kachel zum Öffnen oder auf + für eine Schnellbuchung'), iconName: 'Wallet', iconColor: 'text-blue-600', iconBg: 'bg-blue-100' },
              'bookkeeperHome': { title: safeT(t, 'repBookkeeperHomeTitle', 'Konten & Budget · Übersicht'), subtitle: safeT(t, 'repBookkeeperHomeSub', 'Schnellzugriff auf Konten, Karten, Budget & letzte Buchungen'), iconName: 'Wallet', iconColor: 'text-emerald-600', iconBg: 'bg-emerald-100' },
              'overview': { title: safeT(t, 'repOverviewTitle', 'Vermögensübersicht'), subtitle: safeT(t, 'repOverviewSub', 'Zusammenfassung der finanziellen Situation'), iconName: 'PieChart', iconColor: 'text-blue-600', iconBg: 'bg-blue-100' },
              'allocation': { title: safeT(t, 'repAllocTitle', 'Asset Allokation'), subtitle: safeT(t, 'repAllocSub', 'Verteilung über Anlageklassen'), iconName: 'Layers', iconColor: 'text-purple-600', iconBg: 'bg-purple-100' },
              'liquidity': { title: safeT(t, 'repLiqTitle', 'Liquiditätsplanung'), subtitle: safeT(t, 'repLiqSub', 'Verfügbares Kapital'), iconName: 'Droplet', iconColor: 'text-cyan-600', iconBg: 'bg-cyan-100' },
              'history': { title: safeT(t, 'repHistTitle', 'Historische Entwicklung'), subtitle: safeT(t, 'repHistSub', 'Wertverlauf über die Zeit'), iconName: 'TrendingUp', iconColor: 'text-emerald-600', iconBg: 'bg-emerald-100' },
              'tax': { title: safeT(t, 'repTaxTitle', 'Steuer-Report'), subtitle: dynHdrLabels.taxSub, iconName: 'FileText', iconColor: 'text-rose-600', iconBg: 'bg-rose-100' },
              'categoryFlow': { title: safeT(t, 'repCatFlowTitle', 'Kategorie-Flow'), subtitle: safeT(t, 'repCatFlowSub', 'Ein- und Ausgänge nach Kategorien'), iconName: 'GitMerge', iconColor: 'text-amber-600', iconBg: 'bg-amber-100' },
              'waterfall': { title: safeT(t, 'repWaterTitle', 'Wasserfall-Analyse'), subtitle: safeT(t, 'repWaterSub', 'Veränderungsfaktoren'), iconName: 'BarChart2', iconColor: 'text-indigo-600', iconBg: 'bg-indigo-100' },
              'passive': { title: safeT(t, 'repPassiveTitle', 'Passives Einkommen'), subtitle: safeT(t, 'repPassiveSub', 'Dividenden & Zinsen'), iconName: 'DollarSign', iconColor: 'text-green-600', iconBg: 'bg-green-100' },
              'topFlow': { title: safeT(t, 'repTopFlowTitle', 'Top Transaktionen'), subtitle: safeT(t, 'repTopFlowSub', 'Grösste Bewegungen'), iconName: 'ArrowUpRight', iconColor: 'text-orange-600', iconBg: 'bg-orange-100' },
              'bookingAnalysis': { title: safeT(t, 'repBookAnaTitle', 'Buchungsanalyse'), subtitle: safeT(t, 'repBookAnaSub', 'Auswertung der Transaktionen'), iconName: 'Activity', iconColor: 'text-fuchsia-600', iconBg: 'bg-fuchsia-100' },
              'future': { title: safeT(t, 'repFutureTitle', 'Zukunftsprognose'), subtitle: safeT(t, 'repFutureSub', 'Projektion der Entwicklung'), iconName: 'FastForward', iconColor: 'text-violet-600', iconBg: 'bg-violet-100' },
              'scenarios': { title: safeT(t, 'repScenTitle', 'Szenarien'), subtitle: safeT(t, 'repScenSub', 'Auswirkungen von Ereignissen'), iconName: 'Shuffle', iconColor: 'text-pink-600', iconBg: 'bg-pink-100' },
              'pension3a': { title: dynHdrLabels.pensionTitle, subtitle: dynHdrLabels.pensionSub, iconName: 'Shield', iconColor: 'text-teal-600', iconBg: 'bg-teal-100' },
              'securities': { title: safeT(t, 'repSecTitle', 'Wertschriften Performance'), subtitle: safeT(t, 'repSecSub', 'Aktien, Fonds & Krypto'), iconName: 'TrendingUp', iconColor: 'text-blue-600', iconBg: 'bg-blue-100' },
              'dividendCalendar': { title: safeT(t, 'repDivCalTitle', 'Dividendenkalender'), subtitle: safeT(t, 'repDivCalSub', 'Zukünftige Erträge'), iconName: 'Calendar', iconColor: 'text-yellow-600', iconBg: 'bg-yellow-100' }
          };
          return configs[reportId] || { title: 'Report', subtitle: '', iconName: 'FileText', iconColor: 'text-gray-600', iconBg: 'bg-gray-100' };
      };

      const headerConfig = getReportConfig(activeReport);

      const viewContent = () => {
        switch(activeReport) {
          case 'accountsHub': return <AndroidAccountTileHub data={data} activeAssets={activeAssets} activeProfile={effProfile} activePlatform={effPlatform} showArchived={showArchived} setShowArchived={setShowArchived} updateTreeData={updateTreeData} deleteNode={deleteNode} setSelectedNode={setSelectedNode} setActiveReport={setActiveReport} setViewMode={setViewMode} setModalObj={setModalObj} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'bookkeeperHome': return <BookkeeperHomeDashboard data={data} activeAssets={activeAssets} setSelectedNode={setSelectedNode} setActiveReport={setActiveReport} setViewMode={setViewMode} setModalObj={setModalObj} fCur={safeFCur} t={t} />;
          case 'overview': return <AssetOverviewReport data={data} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'allocation': return <AllocationReport data={data} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'liquidity': return <LiquidityReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'history': return <HistoryReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'tax': return <TaxReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} updateTreeData={updateTreeData} fCur={safeFCur} t={t} />;        
          case 'categoryFlow': return <CategoryFlowReport data={data} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'waterfall': return <WaterfallReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'passive': return <PassiveIncomeReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'topFlow': return <TopFlowReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'bookingAnalysis': return <BookingAnalysisReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'future': return <FutureReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'scenarios': return <ScenariosReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} setModalObj={setModalObj} updateTreeData={updateTreeData} fCur={safeFCur} t={t} />;
          case 'pension3a': return <PensionPerformanceReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} updateTreeData={updateTreeData} fCur={safeFCur} t={t} />;
          case 'securities': return <SecuritiesPerformanceReport data={data} activeAssets={activeAssets} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          case 'dividendCalendar': return <DividendCalendarReport data={data} activeAssets={activeAssets} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />;
          default: return <div className="text-gray-500">{safeT(t, 'reportLoading', 'Report wird geladen...')}</div>;
        }
      };
      
      if (activeReport === 'accountsHub') {
        return (
          <div className="p-3 sm:p-5 lg:p-6 h-full bg-slate-50/70 dark:bg-slate-950 overflow-auto finspa-scrollbar relative">
            {renderFlyInDrawer()}
            {viewContent()}
          </div>
        );
      }

      return (
        <div className={`p-3 sm:p-5 lg:p-6 h-full ${effPlatform?.preferTileHub ? 'bg-slate-50/70 dark:bg-slate-950' : 'bg-white dark:bg-slate-950'} overflow-auto finspa-scrollbar relative`}>
          {renderFlyInDrawer()}
          <div className={effPlatform?.preferTileHub ? 'max-w-6xl mx-auto w-full' : 'w-full'}>
          <ReportHeader 
              title={headerConfig.title} 
              subtitle={headerConfig.subtitle} 
              iconName={headerConfig.iconName}
              iconColor={headerConfig.iconColor}
              iconBg={headerConfig.iconBg}
              isTreeVisible={isTreeVisible} 
              setIsTreeVisible={setIsTreeVisible}
              onOpenReportPicker={onOpenReportsSheet}
              t={t}
          >
              {activeReport !== 'accountsHub' && activeReport !== 'bookkeeperHome' && (() => {
                  const fmtIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                  const parseIso = (s) => {
                      const p = String(s || '').split('-').map(Number);
                      return (p.length === 3 && !p.some(isNaN)) ? new Date(p[0], p[1] - 1, p[2]) : new Date();
                  };
                  const shiftByYears = (deltaYears) => {
                      const today = new Date();
                      const fromD = parseIso(dateRange?.from || `${today.getFullYear() - 1}-01-01`);
                      const toD = parseIso(dateRange?.to || fmtIso(today));
                      const nextFrom = new Date(fromD.getFullYear() + deltaYears, fromD.getMonth(), Math.min(fromD.getDate(), new Date(fromD.getFullYear() + deltaYears, fromD.getMonth() + 1, 0).getDate()));
                      const nextTo = new Date(toD.getFullYear() + deltaYears, toD.getMonth(), Math.min(toD.getDate(), new Date(toD.getFullYear() + deltaYears, toD.getMonth() + 1, 0).getDate()));
                      setDateRange({ from: fmtIso(nextFrom), to: fmtIso(nextTo) });
                  };
                  const applySpanYears = (years) => {
                      const today = new Date();
                      const toStr = fmtIso(today);
                      if (years === 'max') {
                          let earliest = `${today.getFullYear() - 5}-01-01`;
                          allAssets.forEach(a => {
                              (a.balances || []).forEach(b => { if (b.date && b.date < earliest) earliest = b.date; });
                              (a.bookings || []).forEach(b => { if (!b._isAutoValuation && b.date && b.date < earliest) earliest = b.date; });
                          });
                          setDateRange({ from: earliest, to: toStr });
                          return;
                      }
                      const fromD = new Date(today.getFullYear() - years, today.getMonth(), today.getDate());
                      setDateRange({ from: fmtIso(fromD), to: toStr });
                  };
                  const resetToSettingsStart = () => {
                      const today = new Date();
                      const toStr = fmtIso(today);
                      const mode = data?.settings?.reportStartMode || 'prev_year_start';
                      let fromStr = `${today.getFullYear() - 1}-01-01`;
                      if (mode === 'current_year_start') fromStr = `${today.getFullYear()}-01-01`;
                      else if (mode === 'last_12m') fromStr = fmtIso(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()));
                      else if (mode === 'last_3y') fromStr = fmtIso(new Date(today.getFullYear() - 3, today.getMonth(), today.getDate()));
                      else if (mode === 'last_5y') fromStr = fmtIso(new Date(today.getFullYear() - 5, today.getMonth(), today.getDate()));
                      else if (mode === 'custom_date' && data?.settings?.reportStartDate) fromStr = data.settings.reportStartDate;
                      setDateRange({ from: fromStr, to: toStr });
                  };

                  return (
                    <div className="flex flex-wrap items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-gray-200 dark:border-slate-700 px-2.5 py-1.5 rounded-xl text-xs shadow-xs transition-all hover:shadow-sm">
                        <button
                            type="button"
                            onClick={() => shiftByYears(-1)}
                            className="p-1 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors cursor-pointer"
                            title={safeT(t, 'titleShiftYearPrev', 'Zeitraum 1 Jahr zurück (‹)')}
                        >
                            <Icon name="ChevronLeft" size={14} />
                        </button>

                        <Icon name="Calendar" className="text-blue-500 hidden sm:inline" size={13}/>
                        <span className="text-gray-600 dark:text-gray-300 font-semibold hidden md:inline">{safeT(t, 'dateRangeTitle', 'Zeitraum:')}</span>

                        <div className="flex items-center gap-1">
                            <FormattedDateInput compact={true} wrapperClassName="w-[112px] sm:w-[120px]" settings={data?.settings} value={dateRange?.from || ''} onChange={e=>setDateRange({...dateRange, from: e.target.value})} className="w-full bg-transparent border-b border-transparent hover:border-blue-300 focus:border-blue-500 outline-none text-gray-700 dark:text-gray-200 transition-colors font-mono tabular-nums text-[11px] sm:text-xs py-0.5 pl-1" />
                            <span className="text-gray-400 font-bold">–</span>
                            <FormattedDateInput compact={true} wrapperClassName="w-[112px] sm:w-[120px]" settings={data?.settings} value={dateRange?.to || ''} onChange={e=>setDateRange({...dateRange, to: e.target.value})} className="w-full bg-transparent border-b border-transparent hover:border-blue-300 focus:border-blue-500 outline-none text-gray-700 dark:text-gray-200 transition-colors font-mono tabular-nums text-[11px] sm:text-xs py-0.5 pl-1" />
                        </div>

                        <button
                            type="button"
                            onClick={() => shiftByYears(1)}
                            className="p-1 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors cursor-pointer"
                            title={safeT(t, 'titleShiftYearNext', 'Zeitraum 1 Jahr vorwärts (›)')}
                        >
                            <Icon name="ChevronRight" size={14} />
                        </button>

                        <div className="hidden lg:flex items-center gap-0.5 pl-1.5 ml-1 border-l border-gray-200 dark:border-slate-700">
                            {[
                              { id: 1, label: safeT(t, 'rangeSpan1Y', '1J') },
                              { id: 2, label: safeT(t, 'rangeSpan2Y', '2J') },
                              { id: 3, label: safeT(t, 'rangeSpan3Y', '3J') },
                              { id: 5, label: safeT(t, 'rangeSpan5Y', '5J') },
                              { id: 'max', label: safeT(t, 'rangeSpanMax', 'Max') }
                            ].map(sp => (
                              <button
                                  key={sp.id}
                                  type="button"
                                  onClick={() => applySpanYears(sp.id)}
                                  className="px-1.5 py-0.5 rounded-md text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-800 dark:hover:text-blue-400 transition-colors cursor-pointer"
                              >
                                  {sp.label}
                              </button>
                            ))}
                            <button
                                type="button"
                                onClick={resetToSettingsStart}
                                className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title={safeT(t, 'titleResetReportRange', 'Auf Standard-Startzeitpunkt aus Einstellungen zurücksetzen')}
                            >
                                <Icon name="RotateCcw" size={11} />
                            </button>
                        </div>
                    </div>
                  );
              })()}
          </ReportHeader>

          <div className="report-content-wrapper">
              {viewContent()}
          </div>
          </div>
        </div>
      );
    }
    
    if (viewMode === 'budget' && !selectedNode && !activeReport) {
        return (
          <div className="h-full relative overflow-hidden">
            {renderFlyInDrawer()}
            <BudgetDashboard data={data} fCur={safeFCur} t={t} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} setSelectedNode={setSelectedNode} setModalObj={setModalObj} activePlatform={effPlatform} setViewMode={setViewMode} setActiveReport={setActiveReport} />
          </div>
        );
    }

    if (viewMode === 'vermoegen' && !selectedNode && !activeReport) {
        return (
          <div className="p-3 sm:p-5 lg:p-6 h-full bg-white dark:bg-slate-950 overflow-auto finspa-scrollbar relative">
            {renderFlyInDrawer()}
            {effPlatform?.preferTileHub ? (
              <AndroidAccountTileHub data={data} activeAssets={activeAssets} activeProfile={effProfile} activePlatform={effPlatform} showArchived={showArchived} setShowArchived={setShowArchived} updateTreeData={updateTreeData} deleteNode={deleteNode} setSelectedNode={setSelectedNode} setActiveReport={setActiveReport} setViewMode={setViewMode} setModalObj={setModalObj} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />
            ) : effProfile?.id === 'bookkeeper' ? (
              <BookkeeperHomeDashboard data={data} activeAssets={activeAssets} setSelectedNode={setSelectedNode} setActiveReport={setActiveReport} setViewMode={setViewMode} setModalObj={setModalObj} fCur={safeFCur} t={t} />
            ) : (
              <AllocationReport data={data} dateRange={dateRange} isTreeVisible={isTreeVisible} setIsTreeVisible={setIsTreeVisible} fCur={safeFCur} t={t} />
            )}
          </div>
        );
    }
    
    // 6. ASSET & BANK/KATEGORIEDETAILS
    if (selectedNode) {
      if (selectedNode.budgetType) {
          return (
            <div className="h-full relative overflow-hidden bg-gray-50/60 dark:bg-slate-950">
              {renderFlyInDrawer()}
              <BudgetEditor
                data={data}
                selectedNode={selectedNode}
                setSelectedNode={setSelectedNode}
                updateTreeData={updateTreeData}
                fCur={safeFCur}
                t={t}
                isTreeVisible={isTreeVisible}
                setIsTreeVisible={setIsTreeVisible}
                setModalObj={setModalObj}
                activePlatform={effPlatform}
              />
            </div>
          );
      }
      if (selectedNode.type === 'bank' || selectedNode.type === 'category') {
        const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
        const currentYearStr = String(new Date().getFullYear());
        const acTranslationMap = {
          cash: 'acCash', credit_card: 'acCreditCard', fund: 'acFund', stock: 'acStock', crypto: 'acCrypto',
          realestate: 'acRealEstate', mortgage: 'acMortgage', pension_cash: 'acPensionCash',
          pension_fund: 'acPensionFund', pension_3a_cash: 'acPension3aCash', pension_3a_fund: 'acPension3aFund',
          managed_fund: 'acManagedFund', pension_3a_managed: 'acPension3aManaged'
        };

        const analyzeStructure = (node, currentCategory = safeT(t, 'mainPortfolio', 'Hauptportfolio')) => {
          if (!node) return [];
          if ((node.isArchived && !showArchived) || node.isWatchlist) return [];
          let items = [];
          if (node.type === 'category') currentCategory = node.name;
          if (node.type === 'asset') {
            const origVal = calcSplitAwareRawValueAtDate(node, todayStr);
            const baseVal = calcSplitAwareBaseValueAtDate(node, todayStr, allAssets, baseCurrency);
            const subCatKey = node.assetClass || 'cash';
            const baseSubName = acTranslationMap[subCatKey] ? safeT(t, acTranslationMap[subCatKey], subCatKey.toUpperCase()) : subCatKey.toUpperCase();
            const homeCtry = data?.settings?.homeCountry || 'CH';
            const jReg = typeof window !== 'undefined' ? window.FinBundleJurisdictions : null;
            const subCategoryName = (homeCtry !== 'CH' && jReg?.getAssetClassLabel)
              ? jReg.getAssetClassLabel(homeCtry, subCatKey, activeLang, baseSubName)
              : baseSubName;

            let passiveYtd = 0;
            let passiveAll = 0;
            (node.bookings || []).forEach(b => {
              if (b.type === 'Dividende' || b.type === 'Zinszahlung') {
                const bRate = (node.currency && node.currency !== baseCurrency)
                  ? (b.bookingExchangeRate ? parseRate(b.bookingExchangeRate) : (parseRate(node.exchangeRate) || 1))
                  : 1;
                const valB = Number(b.amount || 0) * bRate;
                passiveAll += valB;
                if (String(b.date || '').startsWith(currentYearStr)) passiveYtd += valB;
              }
            });

            items.push({
              id: node.id,
              name: node.name,
              ticker: node.ticker,
              isin: node.isin,
              logoDataUrl: node.logoDataUrl,
              logoKey: node.logoKey,
              category: currentCategory,
              subCategory: subCategoryName,
              assetClass: subCatKey,
              isLiquid: Boolean(node.isLiquid),
              valueInBase: baseVal,
              originalValue: origVal,
              currency: node.currency || baseCurrency,
              passiveYtd,
              passiveAll
            });
          }
          if (node.children) node.children.forEach(child => { items = items.concat(analyzeStructure(child, currentCategory)); });
          return items;
        };

        const allBankAssets = analyzeStructure(selectedNode, selectedNode.name);
        const totalBankValue = allBankAssets.reduce((sum, item) => sum + item.valueInBase, 0);
        const positiveBankTotal = allBankAssets.reduce((sum, item) => sum + (item.valueInBase > 0 ? item.valueInBase : 0), 0);
        const categoryMap = {};
        const subCategoryMap = {};
        const assetClassMap = {};
        const currencyMap = {};
        let liquidTotal = 0;
        let illiquidTotal = 0;
        let totalPassiveYtd = 0;
        let totalPassiveAll = 0;

        allBankAssets.forEach(item => {
          categoryMap[item.category] = (categoryMap[item.category] || 0) + item.valueInBase;
          const subKey = `${item.category} → ${item.subCategory}`;
          subCategoryMap[subKey] = (subCategoryMap[subKey] || 0) + item.valueInBase;
          assetClassMap[item.subCategory] = (assetClassMap[item.subCategory] || 0) + item.valueInBase;
          const curKey = item.currency || baseCurrency;
          currencyMap[curKey] = (currencyMap[curKey] || 0) + item.valueInBase;
          if (item.valueInBase > 0) {
            if (item.isLiquid) liquidTotal += item.valueInBase;
            else illiquidTotal += item.valueInBase;
          }
          totalPassiveYtd += item.passiveYtd;
          totalPassiveAll += item.passiveAll;
        });

        const liquidityPct = positiveBankTotal > 0 ? (liquidTotal / positiveBankTotal) * 100 : 0;
        const topAssets = [...allBankAssets].filter(a => a.valueInBase > 0).sort((a, b) => b.valueInBase - a.valueInBase).slice(0, 5);
        const topAsset = topAssets[0] || null;
        const topAssetPct = (topAsset && positiveBankTotal > 0) ? (topAsset.valueInBase / positiveBankTotal) * 100 : 0;

        const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b', '#06b6d4'];
        const toChartSlices = (mapObj) => Object.keys(mapObj)
          .map((key, idx) => ({ label: key, value: mapObj[key], color: colors[idx % colors.length] }))
          .filter(d => d.value > 0)
          .sort((a, b) => b.value - a.value);

        const chartDataCategories = toChartSlices(categoryMap);
        const chartDataAssetClasses = toChartSlices(assetClassMap);
        const chartDataCurrencies = toChartSlices(currencyMap);
        const chartDataLiquidity = [
          { label: safeT(t, 'labelLiquidAssets', 'Liquide Mittel'), value: liquidTotal, color: '#10b981' },
          { label: safeT(t, 'labelIlliquidAssets', 'Gebundene Mittel'), value: illiquidTotal, color: '#6366f1' }
        ].filter(d => d.value > 0);

        const activeChartSlices =
          bankChartTab === 'assetClasses' ? chartDataAssetClasses :
          bankChartTab === 'currencies' ? chartDataCurrencies :
          bankChartTab === 'liquidity' ? chartDataLiquidity :
          chartDataCategories;

        const activeChartTitle =
          bankChartTab === 'assetClasses' ? safeT(t, 'allocByAssetClass', 'Aufteilung nach Anlageklassen') :
          bankChartTab === 'currencies' ? safeT(t, 'allocByCurrency', 'Währungs-Allokation') :
          bankChartTab === 'liquidity' ? safeT(t, 'allocByLiquidity', 'Liquiditätsverteilung') :
          safeT(t, 'allocByCat', 'Aufteilung nach Kategorien');

        const isBank = selectedNode.type === 'bank';
        const headerIcon = isBank ? "Building" : "FolderOpen";
        const headerSubtitle = isBank ? safeT(t, 'consWealthOverview', 'Konsolidierte Vermögensübersicht') : safeT(t, 'allocByCatSub', 'Kategorie-Übersicht');

        let datesSet = new Set();
        const extractDates = (node) => {
           if (!node) return;
           if ((node.isArchived && !showArchived) || node.isWatchlist) return;
           if (node.type === 'asset') {
               (node.bookings || []).forEach(b => { if (b && b.date && !b._isAutoValuation) datesSet.add(b.date); });
               (node.balances || []).forEach(b => { if (b && b.date) datesSet.add(b.date); });
           }
           if (node.children) node.children.forEach(extractDates);
        };
        extractDates(selectedNode);
        datesSet.add(todayStr);
        let sortedDates = Array.from(datesSet).filter(Boolean).sort();
        
        if (sortedDates.length === 1) {
            const d = subtractMonthsSafe(new Date(sortedDates[0]), 1);
            sortedDates.unshift(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
        } else if (sortedDates.length === 0) {
            sortedDates = [`${new Date().getFullYear() - 1}-01-01`, todayStr];
        }

        const calcNodeHist = (n, d) => {
            if (!n) return 0;
            if ((n.isArchived && !showArchived) || n.isWatchlist) return 0;
            if (n.type === 'asset') return calcSplitAwareBaseValueAtDate(n, d, allAssets, baseCurrency);
            let sum = 0;
            if (n.children) n.children.forEach(c => sum += calcNodeHist(c, d));
            return sum;
        };

        const historyData = sortedDates.map(d => calcNodeHist(selectedNode, d));
        const firstNonZeroIdx = historyData.findIndex(v => Math.abs(v) > 0.01);
        const startHistVal = firstNonZeroIdx >= 0 ? historyData[firstNonZeroIdx] : 0;
        const endHistVal = historyData.length > 0 ? historyData[historyData.length - 1] : 0;
        const histDiffAbs = endHistVal - startHistVal;
        const histDiffPct = Math.abs(startHistVal) > 0.01 ? (histDiffAbs / Math.abs(startHistVal)) * 100 : null;

        // Führende Nullwerte abschneiden, damit die Y-Achse auf den echten Wertebereich skaliert
        const histStartIdx = firstNonZeroIdx >= 0 ? firstNonZeroIdx : 0;
        const effectiveHistDates = sortedDates.slice(histStartIdx);
        const effectiveHistValues = historyData.slice(histStartIdx);
        const chartStep = Math.max(1, Math.floor(effectiveHistDates.length / 24));
        const sampledHistoryLabels = [];
        const sampledHistoryValues = [];
        effectiveHistDates.forEach((d, idx) => {
          if (idx % chartStep === 0 || idx === effectiveHistDates.length - 1) {
            sampledHistoryLabels.push(d);
            sampledHistoryValues.push(Number((effectiveHistValues[idx] || 0).toFixed(2)));
          }
        });
        const formatCompactAxisVal = (val) => {
          const n = Number(val || 0);
          const abs = Math.abs(n);
          if (abs >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
          if (abs >= 1e3) return `${Math.round(n / 1e3)}k`;
          return `${Math.round(n)}`;
        };
        const formatShortAxisDate = (iso) => {
          if (!iso || typeof iso !== 'string') return iso;
          const df = data?.settings?.dateFormat || 'auto';
          if (df !== 'auto' && typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) {
            return window.FinBundleFormat.formatDate(iso, data?.settings || {});
          }
          const parts = iso.split('-');
          if (parts.length !== 3) return iso;
          return `${parts[2]}.${parts[1]}.${parts[0].slice(-2)}`;
        };

        return (
          <div className="p-3 sm:p-5 lg:p-6 flex flex-col h-full bg-white dark:bg-slate-950 overflow-auto finspa-scrollbar relative">
            {renderFlyInDrawer()}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-gray-200 dark:border-slate-800 pb-3 mb-4 gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2.5">
                  {(!effPlatform?.preferTileHub && !isTreeVisible) && (
                    <Icon name="ChevronRight" size={20} className="cursor-pointer text-gray-400 print-hide" onClick={() => setIsTreeVisible(true)} />
                  )}
                  {AssetLogo && isBank ? (
                    <AssetLogo node={selectedNode} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={28} fallbackIcon={headerIcon} fallbackColor="text-slate-500" fallbackIconSize={20} rounded="rounded-lg" />
                  ) : (
                    <Icon name={headerIcon} size={20} className={isBank ? "text-slate-500" : "text-yellow-500"} />
                  )}
                  {selectedNode.name}
                </h2>
                <p className="text-gray-500 text-xs mt-0.5">{headerSubtitle}</p>
                <div className="print-hide flex flex-wrap items-center gap-1.5 mt-2">
                  {setModalObj && (
                    <button
                      type="button"
                      onClick={() => setModalObj({ type: 'addAsset', parentId: selectedNode.id })}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                    >
                      <Icon name="Plus" size={12} className="text-white" />
                      <span>{safeT(t, 'btnNewAssetShort', 'Neues Asset')}</span>
                    </button>
                  )}
                  {updateTreeData && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextArch = !selectedNode.isArchived;
                        const updRec = (nodes) => (nodes || []).map(n => {
                          if (n.id === selectedNode.id) return { ...n, isArchived: nextArch };
                          if (n.children) return { ...n, children: updRec(n.children) };
                          return n;
                        });
                        updateTreeData({ banks: updRec(data?.banks || []) });
                        setSelectedNode && setSelectedNode(prev => (prev ? { ...prev, isArchived: nextArch } : null));
                        showToast && showToast(nextArch ? safeT(t, 'msgArchived', 'Archiviert') : safeT(t, 'msgUnarchived', 'Aus Archiv wiederhergestellt'), 'success');
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        selectedNode.isArchived
                          ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-300'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                      }`}
                    >
                      <Icon name="Archive" size={12} />
                      <span>{selectedNode.isArchived ? safeT(t, 'btnUnarchive', 'Wiederherstellen') : safeT(t, 'btnArchiveOnly', 'Archivieren')}</span>
                    </button>
                  )}
                </div>
              </div>
              
              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto">
                  {historyData && historyData.length > 1 && (
                      <Sparkline 
                          dataSeries={historyData} 
                          dateSeries={sortedDates} 
                          title={`${safeT(t, 'titleValueDevelopment', 'Wertentwicklung')} (${baseCurrency})`} 
                      />
                  )}
                  
                  <div className="text-center sm:text-right flex flex-col justify-center items-center sm:items-end shrink-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-0.5 block">{safeT(t, 'totalValue', 'Gesamtwert')}</span>
                    <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-900 px-3 py-1.5 rounded-xl block shadow-xs whitespace-nowrap">
                      {fCur ? fCur(totalBankValue, baseCurrency) : totalBankValue}
                    </span>
                  </div>
              </div>
            </div>

            {/* RC8: BANK-KPI-ÜBERSICHT */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-4">
              <div className="bg-gray-50 dark:bg-slate-900/60 border border-gray-200/80 dark:border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                  <Icon name="Layers" size={11} className="text-blue-500" /> {safeT(t, 'kpiPositions', 'Positionen')}
                </div>
                <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                  {allBankAssets.length} <span className="text-xs font-semibold text-gray-400">{safeT(t, 'assets', 'Assets')}</span>
                </div>
                <div className="text-[10px] text-gray-500 mt-0.5">
                  {Object.keys(categoryMap).length} {safeT(t, 'categories', 'Kategorien')} • {Object.keys(currencyMap).length} {safeT(t, 'currencies', 'Währungen')}
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-slate-900/60 border border-gray-200/80 dark:border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                  <Icon name="Droplet" size={11} className="text-emerald-500" /> {safeT(t, 'kpiLiquidityRatio', 'Liquiditätsquote')}
                </div>
                <div className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {liquidityPct.toFixed(1)}%
                </div>
                <div className="text-[10px] text-gray-500 font-mono truncate mt-0.5">
                  {fCur ? fCur(liquidTotal, baseCurrency) : liquidTotal} {safeT(t, 'labelLiquidShort', 'liquide')}
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-slate-900/60 border border-gray-200/80 dark:border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                  <Icon name="DollarSign" size={11} className="text-amber-500" /> {safeT(t, 'kpiPassiveIncome', 'Dividenden & Zinsen')} ({currentYearStr})
                </div>
                <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 font-mono tabular-nums truncate">
                  {fCur ? fCur(totalPassiveYtd, baseCurrency) : totalPassiveYtd}
                </div>
                <div className="text-[10px] text-gray-500 font-mono truncate mt-0.5">
                  {safeT(t, 'labelTotalShort', 'Total')}: {fCur ? fCur(totalPassiveAll, baseCurrency) : totalPassiveAll}
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-slate-900/60 border border-gray-200/80 dark:border-slate-800 rounded-xl p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                  <Icon name="TrendingUp" size={11} className="text-indigo-500" /> {safeT(t, 'kpiTopPosition', 'Top-Position')}
                </div>
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-1 truncate" title={topAsset?.name || '-'}>
                  {topAsset ? topAsset.name : '-'}
                </div>
                <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-mono font-bold mt-0.5">
                  {topAsset ? `${topAssetPct.toFixed(1)}% (${fCur ? fCur(topAsset.valueInBase, baseCurrency) : topAsset.valueInBase})` : '-'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 print:grid-cols-3 xl:grid-cols-3 gap-4 sm:gap-6 items-start">
              <div className="print:col-span-2 xl:col-span-2 space-y-4">
                {Object.keys(categoryMap).map(categoryName => {
                  const categoryItems = allBankAssets.filter(a => a.category === categoryName);
                  const categoryTotal = categoryMap[categoryName];
                  return (
                    <div key={categoryName} className="bg-gray-50 dark:bg-slate-900/40 rounded-xl border border-gray-200 dark:border-slate-800/80 p-3.5 sm:p-4 shadow-xs">
                      <div className="flex justify-between items-center border-b border-gray-200 dark:border-slate-800 pb-2 mb-3">
                        <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <Icon name="FolderOpen" className="text-yellow-500" size={16} /> {categoryName}
                        </h3>
                        <span className="font-mono font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 px-2.5 py-0.5 rounded-md border text-xs shadow-xs">
                          {fCur ? fCur(categoryTotal, baseCurrency) : categoryTotal} ({totalBankValue > 0 ? ((categoryTotal / totalBankValue) * 100).toFixed(1) : 0}%)
                        </span>
                      </div>

                      <div className="space-y-2">
                        {categoryItems.map(asset => (
                          <div 
                            key={asset.id} 
                            onClick={() => {
                              const found = allAssets.find(a => a.id === asset.id);
                              if (found) setSelectedNode(found);
                            }}
                            className="bg-white dark:bg-slate-900 p-2.5 px-3 rounded-lg border border-gray-100 dark:border-slate-800 flex justify-between items-center hover:shadow-xs hover:border-blue-400 cursor-pointer transition-all"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {AssetLogo && (
                                <AssetLogo node={asset} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={24} fallbackIcon={['stock', 'fund', 'crypto'].includes(asset.assetClass) ? 'TrendingUp' : 'Wallet'} fallbackColor="text-blue-500" fallbackIconSize={14} />
                              )}
                              <div className="min-w-0">
                              <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">{asset.name}</div>
                              <div className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1.5">
                                <span className="uppercase font-semibold tracking-wider px-1.5 py-0.2 bg-gray-100 dark:bg-slate-800 rounded text-[9px]">{asset.subCategory}</span>
                                {asset.passiveYtd > 0 && (
                                  <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                                    +{fCur ? fCur(asset.passiveYtd, baseCurrency) : asset.passiveYtd} {safeT(t, 'labelDivShort', 'Ertrag')}
                                  </span>
                                )}
                              </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-black font-mono text-xs sm:text-sm text-slate-900 dark:text-white">{fCur ? fCur(asset.valueInBase, baseCurrency) : asset.valueInBase}</div>
                              {asset.currency && asset.currency !== baseCurrency && <div className="text-[10px] text-gray-400 font-mono">{fCur ? fCur(asset.originalValue, asset.currency) : `${asset.originalValue} ${asset.currency}`}</div>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* RC8: ERWEITERTE GRAFIK-SEKTION (Multi-Tab Allokation, Wertverlauf, Top-Positionen, Subkategorien) */}
              <div className="space-y-4 print:col-span-1 print:break-inside-avoid">
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xs p-4 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="font-bold text-xs sm:text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                      <Icon name="PieChart" size={15} className="text-blue-500" /> {activeChartTitle}
                    </h3>
                  </div>

                  {/* Interaktiver Grafik-Umschalter */}
                  <div className="print-hide grid grid-cols-4 gap-1 bg-gray-100 dark:bg-slate-800 p-1 rounded-lg mb-3 text-[10px] font-bold">
                    {[
                      { id: 'categories', label: safeT(t, 'tabChartCat', 'Kategorien') },
                      { id: 'assetClasses', label: safeT(t, 'tabChartClass', 'Klassen') },
                      { id: 'currencies', label: safeT(t, 'tabChartCur', 'Währung') },
                      { id: 'liquidity', label: safeT(t, 'tabChartLiq', 'Liquidität') }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setBankChartTab(tab.id)}
                        style={bankChartTab === tab.id ? { color: '#ffffff' } : undefined}
                        className={`py-1.5 px-1 rounded-md truncate transition-colors cursor-pointer ${
                          bankChartTab === tab.id
                            ? 'bg-blue-600 !text-white shadow-xs'
                            : 'bg-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {activeChartSlices.length > 0 ? (
                    <>
                      <UniversalChart 
                        engine={activeChartEngine} 
                        type="doughnut" 
                        height="195px" 
                        labels={activeChartSlices.map(d => d.label)} 
                        datasets={[{ 
                            label: safeT(t, 'totalValue', 'Gesamtwert'), 
                            data: activeChartSlices.map(d => d.value),
                            backgroundColor: activeChartSlices.map(d => d.color),
                            valueFormatter: (val) => fCur ? fCur(val, baseCurrency) : Number(val).toFixed(2)
                        }]} 
                        options={{ legend: { show: false } }}
                      />
                      <div className="mt-3 pt-2.5 border-t border-gray-100 dark:border-slate-800 space-y-1.5 text-[11px]">
                        {activeChartSlices.map((slice, idx) => {
                          const sharePct = positiveBankTotal > 0 ? (slice.value / positiveBankTotal) * 100 : 0;
                          return (
                            <div key={`${slice.label}_${idx}`} className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                                <span className="text-gray-600 dark:text-gray-300 truncate font-medium">{slice.label}</span>
                              </div>
                              <div className="font-mono text-right shrink-0">
                                <span className="font-bold text-slate-800 dark:text-slate-100">{sharePct.toFixed(1)}%</span>
                                <span className="text-gray-400 ml-1.5 text-[10px]">({fCur ? fCur(slice.value, baseCurrency) : slice.value})</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : <div className="text-gray-400 py-8 text-center text-xs">{safeT(t, 'noValuedAssets', 'Keine bewerteten Assets vorhanden.')}</div>}
                </div>

                {/* Historischer Wertverlauf der Bank direkt in der Grafik-Sektion */}
                {sampledHistoryValues.length > 1 && (
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xs p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                        <Icon name="TrendingUp" size={14} className="text-emerald-500" /> {safeT(t, 'bankHistoryChartTitle', 'Historischer Verlauf')}
                      </h4>
                      {histDiffPct !== null && (
                        <span className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full ${histDiffAbs >= 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'}`}>
                          {histDiffAbs >= 0 ? '+' : ''}{histDiffPct.toFixed(1)}%
                        </span>
                      )}
                    </div>
                    <UniversalChart
                      engine={activeChartEngine}
                      type="line"
                      height="260px"
                      labels={sampledHistoryLabels}
                      datasets={[{
                        label: `${selectedNode.name} (${baseCurrency})`,
                        data: sampledHistoryValues,
                        backgroundColor: histDiffAbs >= 0 ? '#10b981' : '#ef4444',
                        valueFormatter: (val) => fCur ? fCur(val, baseCurrency) : Number(val).toFixed(2)
                      }]}
                      options={{
                        legend: { show: false },
                        grid: { top: 18, left: 10, right: 16, bottom: 26, containLabel: true },
                        xAxis: {
                          axisLabel: {
                            rotate: 0,
                            interval: 'auto',
                            hideOverlap: true,
                            margin: 10,
                            fontSize: 10,
                            formatter: formatShortAxisDate
                          }
                        },
                        yAxis: {
                          splitNumber: 4,
                          axisLabel: {
                            margin: 10,
                            fontSize: 10,
                            formatter: formatCompactAxisVal
                          }
                        }
                      }}
                    />
                  </div>
                )}

                {/* Top-Positionen Konzentration */}
                {topAssets.length > 0 && (
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xs p-4">
                    <h4 className="text-[11px] font-bold uppercase text-gray-400 tracking-wider mb-3 flex items-center gap-1.5">
                      <Icon name="BarChart2" size={12} className="text-indigo-500" /> {safeT(t, 'bankTopPositions', 'Top-Positionen (Gewichtung)')}
                    </h4>
                    <div className="space-y-2.5 text-xs">
                      {topAssets.map((item) => {
                        const pct = positiveBankTotal > 0 ? Math.min(100, (item.valueInBase / positiveBankTotal) * 100) : 0;
                        return (
                          <div
                            key={`top_${item.id}`}
                            onClick={() => {
                              const found = allAssets.find(a => a.id === item.id);
                              if (found) setSelectedNode(found);
                            }}
                            className="cursor-pointer group"
                          >
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2 group-hover:text-blue-600 dark:group-hover:text-blue-400">{item.name}</span>
                              <span className="font-mono font-bold text-[11px] text-slate-900 dark:text-white shrink-0">
                                {pct.toFixed(1)}%
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-xs p-4">
                  <h4 className="text-[11px] font-bold uppercase text-gray-400 tracking-wider mb-2.5 flex items-center gap-1"><Icon name="List" size={12} /> {safeT(t, 'subcatTotals', 'Subkategorien-Summen')}</h4>
                  <div className="space-y-1.5 divide-y divide-gray-50 dark:divide-slate-800 text-xs">
                    {Object.keys(subCategoryMap).sort((a,b) => subCategoryMap[b] - subCategoryMap[a]).map(subKey => {
                      const subVal = subCategoryMap[subKey];
                      const subPct = positiveBankTotal > 0 ? (subVal / positiveBankTotal) * 100 : 0;
                      return (
                        <div key={subKey} className="flex justify-between items-center pt-1.5 first:pt-0 gap-2">
                          <span className="text-gray-600 dark:text-gray-400 font-medium truncate">{subKey}</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                            {fCur ? fCur(subVal, baseCurrency) : subVal}
                            <span className="text-[10px] text-gray-400 font-normal ml-1">({subPct.toFixed(0)}%)</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      if (selectedNode.type === 'asset') {
        const adjustedNode = applyAutoValuation(selectedNode);
        const isForeignCurrency = adjustedNode.currency && adjustedNode.currency !== baseCurrency;
        const isCreditCard = adjustedNode.assetClass === 'credit_card';
        
        const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
        const timeline = memoAssetTimeline || buildAssetTimeline(adjustedNode, baseCurrency, allAssets);
        const todaySnap = timeline.getAtDate(todayStr);
        const rawSum = todaySnap.raw;
        const currentVal = todaySnap.base;

        let defaultType = 'Einzahlung'; 
        const ac = adjustedNode.assetClass;
        if (ac === 'realestate') defaultType = 'Wertanpassung';
        else if (ac === 'mortgage') defaultType = 'Abzahlung';
        else if (ac === 'credit_card') defaultType = 'Auszahlung';
        else if (['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac)) defaultType = 'Kauf';

        const isSecurities = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac);
        const currentShares = todaySnap.shares;

        const handleFetchLivePrice = () => syncLivePriceForAsset(adjustedNode);

        const handleRowDrop = (draggedId, targetId) => {
            if (draggedId === targetId) return;

            let updatedNode = { ...selectedNode };
            let bookings = [...(updatedNode.bookings || [])];

            const draggedIdx = bookings.findIndex(b => b.id === draggedId);
            const targetIdx = bookings.findIndex(b => b.id === targetId);

            if (draggedIdx === -1 || targetIdx === -1) return;

            if (bookings[draggedIdx].date !== bookings[targetIdx].date) {
                if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgSameDateOnly', "Verschieben nur am gleichen Datum möglich."), "error");
                return;
            }

            const [moved] = bookings.splice(draggedIdx, 1);
            bookings.splice(targetIdx, 0, moved);

            const dateGroup = bookings.filter(b => b.date === moved.date);
            dateGroup.forEach((b, index) => {
                const idx = bookings.findIndex(x => x.id === b.id);
                if (idx > -1) bookings[idx].customOrder = index;
            });

            updatedNode.bookings = bookings;
            const evaluated = applyAutoValuation(updatedNode);
            
            const updateRecursive = (nodes) => nodes.map(n => {
                if (n.id === selectedNode.id) return evaluated;
                if (n.children) return { ...n, children: updateRecursive(n.children) };
                return n;
            });

            updateTreeData({ banks: updateRecursive(data.banks) });
            setSelectedNode(evaluated);
        };

        const saveInlineComment = (item) => {
            if (cancelCommentEditRef.current) {
                cancelCommentEditRef.current = false;
                setEditingCommentId(null);
                return;
            }
            if (editingCommentId !== item.id) return;

            let updatedNode = { ...selectedNode };
            let isBal = item._isBal;

            const updatedBooking = { ...item, comment: tempComment };
            if (isBal) {
                updatedNode.balances = (updatedNode.balances || []).map(b => b.id === item.id ? updatedBooking : b);
            } else {
                updatedNode.bookings = (updatedNode.bookings || []).map(b => b.id === item.id ? updatedBooking : b);
                updatedNode = applyAutoValuation(updatedNode);
            }

            const updateRecursive = (nodes) => nodes.map(n => {
                if (n.id === selectedNode.id) return updatedNode;
                if (n.children) return { ...n, children: updateRecursive(n.children) };
                return n;
            });
            
            updateTreeData({ banks: updateRecursive(data.banks) });
            setSelectedNode(updatedNode);
            setEditingCommentId(null);
        };

        const sortedDates = timeline.sparkDates;
        const dataTotalRaw = timeline.dataTotalRaw;
        const dataTotalBase = timeline.dataTotalBase;
        const dataMarketRaw = timeline.dataMarketRaw;
        const dataMarketBase = timeline.dataMarketBase;

        const activeSparkSeriesBase = (isSecurities && sparklineMode === 'market') ? dataMarketBase : dataTotalBase;
        const activeSparkSeriesRaw = (isSecurities && sparklineMode === 'market') ? dataMarketRaw : dataTotalRaw;
        const secondarySparkBase = (isSecurities && sparklineMode === 'both') ? dataMarketBase : null;
        const secondarySparkRaw = (isSecurities && sparklineMode === 'both') ? dataMarketRaw : null;

        const handleDeleteEntry = (itemToDelete, e) => {
            e.stopPropagation(); 
            if (itemToDelete._isAutoValuation) return; 

            const isBal = itemToDelete._isBal;
            
            let updatedNode = { ...selectedNode };
            if (isBal) {
                updatedNode.balances = (updatedNode.balances || []).filter(b => b.id !== itemToDelete.id);
            } else {
                updatedNode.bookings = (updatedNode.bookings || []).filter(b => b.id !== itemToDelete.id);
                updatedNode = applyAutoValuation(updatedNode);
            }
            
            if (updatedNode.selectedBooking?.id === itemToDelete.id) {
                updatedNode.selectedBooking = null;
            }

            const updateRecursive = (nodes) => nodes.map(n => {
                if (n.id === selectedNode.id) return updatedNode;
                if (n.children) return { ...n, children: updateRecursive(n.children) };
                return n;
            });
            
            updateTreeData({ banks: updateRecursive(data.banks) });
            setSelectedNode(updatedNode);
            
            if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgBookingDeletedSingle', "Eintrag gelöscht"), "success");
        };

        const toggleBookingSelection = (id) => {
            const newSet = new Set(selectedBookingIds);
            if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
            setSelectedBookingIds(newSet);
        };

        const rawItems = [...(adjustedNode.balances || []).map(b=>({...b, _isBal:true})), ...(adjustedNode.bookings || [])];
        let filteredItems = rawItems.filter(item => {
            if (isSecurities) {
                if (activeTab === 'marketData') {
                    if (!item._isBal && item.type !== 'Wertanpassung') return false;
                } else {
                    if (item._isBal || item.type === 'Wertanpassung') return false;
                }
            }

            if (filterType && item.type !== filterType && !item._isBal) return false;
            if (filterDateFrom && item.date < filterDateFrom) return false;
            if (filterDateTo && item.date > filterDateTo) return false;
            
            if (filterQuery) {
                const q = filterQuery.toLowerCase();
                const subCatStr = (item.subCategory || '').toLowerCase();
                const commentStr = (item.comment || '').toLowerCase();
                const amtStr = String(item.amount || '').toLowerCase();
                const typeStr = (item.type || '').toLowerCase();
                
                if (!subCatStr.includes(q) && !commentStr.includes(q) && !amtStr.includes(q) && !typeStr.includes(q)) {
                    return false;
                }
            }
            return true;
        });

        const sortedItems = filteredItems.sort((a,b) => {
            const dateDiff = new Date(b.date) - new Date(a.date);
            if (dateDiff === 0) {
                return (a.customOrder || 0) - (b.customOrder || 0); 
            }
            return dateDiff;
        });

        const isAllSelected = sortedItems.length > 0 && sortedItems.every(i => selectedBookingIds.has(i.id));
        const handleSelectAll = (e) => {
            if (e.target.checked) {
                const newSet = new Set(selectedBookingIds);
                sortedItems.forEach(i => newSet.add(i.id));
                setSelectedBookingIds(newSet);
            } else {
                const newSet = new Set(selectedBookingIds);
                sortedItems.forEach(i => newSet.delete(i.id));
                setSelectedBookingIds(newSet);
            }
        };

        let totalInRaw = 0, totalOutRaw = 0, totalInBase = 0, totalOutBase = 0;
        sortedItems.forEach(item => {
            if (!item._isBal && item.type !== 'Wertanpassung' && item.type !== 'Split') {
                const flow = getBookingFlow(item);
                const bRate = item.bookingExchangeRate ? parseRate(item.bookingExchangeRate) : (parseRate(adjustedNode.exchangeRate) || 1);
                if (flow.isPositive) {
                    totalInRaw += flow.amount;
                    totalInBase += flow.amount * bRate;
                } else {
                    totalOutRaw += flow.amount;
                    totalOutBase += flow.amount * bRate;
                }
            }
        });

        totalFilteredEntriesRef.current = sortedItems.length;
        const renderedItems = sortedItems.length > visibleRowLimit ? sortedItems.slice(0, visibleRowLimit) : sortedItems;
        const remainingHiddenCount = Math.max(0, sortedItems.length - renderedItems.length);
        const totalBookingCount = sortedItems.filter(i => !i._isBal && i.type !== 'Wertanpassung' && i.type !== 'Split').length;

        const netFlowVal = totalInRaw - totalOutRaw;
        const pClass = (isCompactMode || isAndroidEnv) ? 'py-1.5 px-2.5' : 'py-2 px-3';

        // Kompakte Trend-% für den eingeklappten Asset-Header
        let headerTrendPct = null;
        if (activeSparkSeriesBase && activeSparkSeriesBase.length >= 2) {
          let sIdx = 0;
          while (sIdx < activeSparkSeriesBase.length - 1 && activeSparkSeriesBase[sIdx] === 0) sIdx++;
          const v0 = activeSparkSeriesBase[sIdx];
          const v1 = activeSparkSeriesBase[activeSparkSeriesBase.length - 1];
          if (v0 && Math.abs(v0) > 1e-6) headerTrendPct = ((v1 - v0) / Math.abs(v0)) * 100;
        }

        return (
          <div className={`${isAndroidEnv ? 'p-1.5 sm:p-2.5' : 'p-2.5 sm:p-4 lg:p-5'} flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 overflow-hidden relative`}>
            {renderFlyInDrawer()}

            {/* KOMPAKTER & MOBIL-OPTIMIERTER ASSET-HEADER MIT VOLLER TITELBREITE & WERTSCHRIFTEN-KPIs */}
            {(() => {
              const acLabelMap = {
                cash: ['acCash', 'Bankkonto'], credit_card: ['acCreditCard', 'Kreditkarte'],
                stock: ['acStock', 'Aktie'], fund: ['acFund', 'Fonds / ETF'], crypto: ['acCrypto', 'Krypto'],
                realestate: ['acRealEstate', 'Immobilie'], mortgage: ['acMortgage', 'Hypothek'],
                pension_cash: ['acPensionCash', 'Pensionskasse'], pension_fund: ['acPensionFund', 'Vorsorge Fonds'],
                pension_3a_cash: ['acPension3aCash', 'Säule 3a Konto'], pension_3a_fund: ['acPension3aFund', 'Säule 3a Fonds'],
                managed_fund: ['acManagedFund', 'Verwaltet'], pension_3a_managed: ['acPension3aManaged', '3a Verwaltet']
              };
              const acDef = acLabelMap[adjustedNode.assetClass || 'cash'];
              const baseClassLabel = acDef ? safeT(t, acDef[0], acDef[1]) : (adjustedNode.assetClass || 'Cash');
              const hcAsset = data?.settings?.homeCountry || 'CH';
              const jRegAsset = typeof window !== 'undefined' ? window.FinBundleJurisdictions : null;
              const localizedClassLabel = (hcAsset !== 'CH' && jRegAsset?.getAssetClassLabel)
                ? jRegAsset.getAssetClassLabel(hcAsset, adjustedNode.assetClass || 'cash', activeLang, baseClassLabel)
                : baseClassLabel;

              // Einstandspreis, Break-Even inkl. Dividenden, Yield-on-Cost & unrealisierter G/V
              let secKpis = null;
              if (isSecurities && currentShares > 0) {
                let buyCost = 0, buySh = 0, totalDivRaw = 0, divLast12M = 0;
                const cutoff12M = subtractMonthsSafe(new Date(), 12).toISOString().split('T')[0];
                const sortedB = [...(adjustedNode.bookings || [])].filter(b => !b._isAutoValuation).sort((a, b) => new Date(a.date) - new Date(b.date));
                sortedB.forEach(b => {
                  if (b.type === 'Split') {
                    const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
                    if (ratio > 0) buySh = buySh * ratio;
                  } else if (['Kauf', 'Einzahlung'].includes(b.type) && Number(b.shares) > 0) {
                    buySh += Number(b.shares);
                    buyCost += Number(b.amount || (Number(b.shares) * Number(b.price || 0)));
                  } else if (['Verkauf', 'Auszahlung'].includes(b.type) && Number(b.shares) > 0 && buySh > 0) {
                    const avgC = buyCost / buySh;
                    const sold = Math.min(buySh, Number(b.shares));
                    buySh -= sold;
                    buyCost = Math.max(0, buyCost - sold * avgC);
                  } else if (b.type === 'Dividende') {
                    totalDivRaw += Number(b.amount || 0);
                    if (b.date >= cutoff12M) divLast12M += Number(b.amount || 0);
                  }
                });
                const avgEntry = buySh > 0 ? (buyCost / buySh) : 0;
                const breakEven = buySh > 0 ? Math.max(0, (buyCost - totalDivRaw) / buySh) : 0;
                const unrealGain = buyCost > 0 ? (rawSum - buyCost) : 0;
                const unrealPct = buyCost > 0 ? (unrealGain / buyCost) * 100 : null;
                const annualEstDiv = divLast12M > 0 ? divLast12M : (Number(adjustedNode.forwardYield) > 0 ? rawSum * (Number(adjustedNode.forwardYield) / 100) : 0);
                const yocPct = buyCost > 0 && annualEstDiv > 0 ? (annualEstDiv / buyCost) * 100 : null;
                secKpis = { avgEntry, breakEven, unrealGain, unrealPct, yocPct, totalDivRaw };
              }

              return (
            <div className={`flex flex-col ${isAssetHeaderExpanded ? 'gap-2 pb-2.5 mb-2' : 'gap-1 pb-1.5 mb-1.5'} border-b border-gray-200/90 dark:border-slate-800 shrink-0`}>
              {/* Zeile 1: Volle Breite für Titel + Ticker + kompakter Wert (wenn eingeklappt) + Header-Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={`${isAssetHeaderExpanded ? 'text-base sm:text-xl' : 'text-sm sm:text-base'} font-black flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1`}>
                  {(!effPlatform?.preferTileHub && !isTreeVisible) && (
                    <button
                      type="button"
                      onClick={() => setIsTreeVisible(true)}
                      className="p-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 hover:bg-blue-50 print-hide shrink-0 cursor-pointer"
                      title={safeT(t, 'titleShowTree', "Navigationsbaum einblenden")}
                    >
                      <Icon name="ChevronRight" size={18} />
                    </button>
                  )}
                  {AssetLogo ? (
                    <AssetLogo
                      node={adjustedNode}
                      logoCache={data?.logoCache}
                      enabled={data?.settings?.showAssetLogos !== false}
                      size={28}
                      fallbackIcon={isCreditCard ? "CreditCard" : (isSecurities ? "TrendingUp" : (adjustedNode.currency === 'USD' ? 'DollarSign' : (adjustedNode.currency === 'EUR' ? 'EuroSign' : 'Wallet')))}
                      fallbackColor={isCreditCard ? "text-indigo-500" : (isSecurities ? "text-blue-500" : "text-emerald-500")}
                      fallbackIconSize={19}
                      rounded="rounded-lg"
                    />
                  ) : (
                    <Icon
                      name={isCreditCard ? "CreditCard" : (isSecurities ? "TrendingUp" : (adjustedNode.currency === 'USD' ? 'DollarSign' : (adjustedNode.currency === 'EUR' ? 'EuroSign' : 'Wallet')))}
                      size={19}
                      className={isCreditCard ? "text-indigo-500 shrink-0" : (isSecurities ? "text-blue-500 shrink-0" : "text-emerald-500 shrink-0")}
                    />
                  )}
                  <span className="truncate" title={adjustedNode.name}>{adjustedNode.name}</span>
                  {adjustedNode.ticker && (
                    <span className="text-[10px] font-mono px-2 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-md font-bold shrink-0">
                      {adjustedNode.ticker}
                    </span>
                  )}
                  {adjustedNode.isWatchlist && (
                    <span className="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded shrink-0">
                      Watchlist
                    </span>
                  )}
                  {adjustedNode.isArchived && (
                    <span className="bg-yellow-100 text-yellow-800 text-[10px] px-2 py-0.5 rounded shrink-0">
                      {safeT(t, 'isArchived', 'Archiviert')}
                    </span>
                  )}
                </h2>

                {!isAssetHeaderExpanded && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {localizedClassLabel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 text-blue-800 dark:text-blue-300 text-xs font-mono font-bold tabular-nums">
                      {safeFCur(currentVal, baseCurrency)}
                    </span>
                    {headerTrendPct !== null && (
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold tabular-nums ${headerTrendPct >= 0 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'}`}>
                        {headerTrendPct >= 0 ? '+' : ''}{headerTrendPct.toFixed(1)}%
                      </span>
                    )}
                  </div>
                )}

                {isSecurities && isAssetHeaderExpanded && (
                  <div className="print-hide inline-flex items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 text-[10px] font-bold shrink-0">
                    <button
                      type="button"
                      onClick={() => setSparklineMode('market')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${sparklineMode === 'market' ? 'bg-indigo-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-700 dark:hover:text-gray-200'}`}
                      title={safeT(t, 'titleSparklineMarket', 'Reine Börsenkurs-Performance (ohne Dividenden & Zukäufe)')}
                    >
                      {safeT(t, 'sparklineMarketBtn', 'Börse')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSparklineMode('total')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${sparklineMode === 'total' ? 'bg-emerald-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-700 dark:hover:text-gray-200'}`}
                      title={safeT(t, 'titleSparklineTotal', 'Absolute Performance inkl. kumulierter Dividenden')}
                    >
                      {safeT(t, 'sparklineTotalBtn', 'Absolut (+Div.)')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSparklineMode('both')}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${sparklineMode === 'both' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-700 dark:hover:text-gray-200'}`}
                      title={safeT(t, 'titleSparklineBoth', 'Beide Kurven im Vergleich')}
                    >
                      {safeT(t, 'sparklineBothBtn', 'Kombi')}
                    </button>
                  </div>
                )}

                {updateTreeData && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextArch = !adjustedNode.isArchived;
                      const updRec = (nodes) => (nodes || []).map(n => {
                        if (n.id === adjustedNode.id) return { ...n, isArchived: nextArch };
                        if (n.children) return { ...n, children: updRec(n.children) };
                        return n;
                      });
                      updateTreeData({ banks: updRec(data?.banks || []) });
                      setSelectedNode && setSelectedNode(prev => (prev ? { ...prev, isArchived: nextArch } : null));
                      showToast && showToast(nextArch ? safeT(t, 'msgArchived', 'Archiviert') : safeT(t, 'msgUnarchived', 'Aus Archiv wiederhergestellt'), 'success');
                    }}
                    className={`print-hide inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer shrink-0 ${
                      adjustedNode.isArchived
                        ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-amber-400 hover:text-amber-600'
                    }`}
                    title={adjustedNode.isArchived ? safeT(t, 'btnUnarchive', 'Wiederherstellen') : safeT(t, 'btnArchiveOnly', 'Archivieren')}
                  >
                    <Icon name="Archive" size={12} />
                    <span className="hidden sm:inline">{adjustedNode.isArchived ? safeT(t, 'btnUnarchive', 'Wiederherstellen') : safeT(t, 'btnArchiveOnly', 'Archivieren')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsAssetHeaderExpanded(prev => !prev)}
                  className="print-hide inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-[10px] font-bold text-slate-500 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer shrink-0"
                  title={isAssetHeaderExpanded ? safeT(t, 'titleCollapseHeader', 'Kopfzeile & Grafik einklappen (mehr Tabellenzeilen)') : safeT(t, 'titleExpandHeader', 'Grafik & Kennzahlen anzeigen')}
                >
                  <Icon name={isAssetHeaderExpanded ? 'ChevronUp' : 'ChevronDown'} size={12} />
                  <span className="hidden sm:inline">{isAssetHeaderExpanded ? safeT(t, 'btnCompactHeader', 'Kompakt') : safeT(t, 'btnShowChartHeader', 'Chart')}</span>
                </button>
              </div>

              {adjustedNode.isWatchlist && (
                <div className="print-hide flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-xs">
                  <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 min-w-0">
                    <Icon name="Eye" size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="font-semibold">
                      {safeT(t, 'watchlistPaperBanner', 'Watchlist / Paper-Simulation: Simulierte Käufe & Buchungen fliessen nicht ins Gesamtvermögen oder in die Reports ein.')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof setModalObj === 'function') {
                        setModalObj({ type: 'promoteWatchlist', asset: adjustedNode });
                      } else {
                        const promoteRec = (nodes) => (nodes || []).map(n => {
                          if (n.id === adjustedNode.id) return { ...n, isWatchlist: false };
                          if (n.children) return { ...n, children: promoteRec(n.children) };
                          return n;
                        });
                        updateTreeData({ banks: promoteRec(data.banks) });
                        if (setSelectedNode) setSelectedNode(prev => (prev ? { ...prev, isWatchlist: false } : prev));
                        if (showToast) showToast(safeT(t, 'watchlistPromotedToast', 'Asset wurde ins echte Depot übernommen.'), 'success');
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                  >
                    <Icon name="Check" size={12} />
                    <span>{safeT(t, 'btnPromoteWatchlist', 'In echtes Depot übernehmen')}</span>
                  </button>
                </div>
              )}

              {isAssetHeaderExpanded && (
              <>
              {/* Zeile 2: Pills & Wertschriften-Kennzahlen links, Sparklines rechts (auf Android Phone & Tablet zentriert) */}
              <div className={`flex flex-wrap items-center gap-3 ${(effPlatform?.isAndroid || effPlatform?.useMobileShell) ? 'justify-center' : 'justify-center lg:justify-between'}`}>
                <div className="hidden sm:flex flex-col gap-1.5 min-w-0 flex-1">
                  <div className="hidden sm:flex flex-wrap gap-1.5 text-xs items-center">
                    <span className="bg-gray-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full font-semibold text-slate-700 dark:text-slate-200">
                      {localizedClassLabel}
                    </span>

                    {isSecurities && (
                      <span className="bg-gray-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full font-medium tabular-nums">
                        {isPrivacyMode ? '••••' : currentShares.toLocaleString('de-CH', { minimumFractionDigits: 0, maximumFractionDigits: 4 })} {safeT(t, 'labelPcs', 'Stk.')}
                      </span>
                    )}

                    <span className="bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1.5 tabular-nums">
                      <span>
                        {isCreditCard ? safeT(t, 'labelCreditBalance', 'Offener Saldo:') : safeT(t, 'valueToday', 'Wert (Heute):')}{' '}
                        {safeFCur(currentVal, baseCurrency)}
                      </span>
                      {isForeignCurrency && (
                        <span className="text-[11px] font-normal opacity-75">
                          ({safeFCur(rawSum, adjustedNode.currency)})
                        </span>
                      )}
                    </span>

                    {isCreditCard && (
                      <div className="flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 rounded-full text-[11px] font-semibold">
                        <span>{safeT(t, 'propCardLimit', 'Limite')}: {safeFCur(adjustedNode.cardLimit || 5000, adjustedNode.currency || baseCurrency)}</span>
                        <span className="opacity-60">•</span>
                        <span>{safeT(t, 'labelAvailableShort', 'Verfügbar')}: {safeFCur(Math.max(0, (adjustedNode.cardLimit || 5000) - Math.abs(rawSum)), adjustedNode.currency || baseCurrency)}</span>
                      </div>
                    )}
                  </div>

                  {/* Wertschriften-Einstandspreis / Break-Even / YoC / G&V Leiste */}
                  {secKpis && secKpis.avgEntry > 0 && (
                    <div className="hidden sm:flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300" title={safeT(t, 'titleAvgCost', 'Gewichteter durchschnittlicher Einstandspreis')}>
                        Ø {safeT(t, 'labelAvgEntry', 'Einstand')}: <strong>{isPrivacyMode ? '••••' : secKpis.avgEntry.toFixed(2)} {adjustedNode.currency}</strong>
                      </span>
                      {secKpis.totalDivRaw > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300" title={safeT(t, 'titleBreakEven', 'Break-Even-Kurs nach Abzug bisheriger Dividenden')}>
                          Break-Even: <strong>{isPrivacyMode ? '••••' : secKpis.breakEven.toFixed(2)} {adjustedNode.currency}</strong>
                        </span>
                      )}
                      {secKpis.yocPct !== null && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" title={safeT(t, 'titleYoC', 'Yield-on-Cost (Dividendenrendite auf Einstandskapital)')}>
                          YoC: <strong>{secKpis.yocPct.toFixed(2)}%</strong>
                        </span>
                      )}
                      {secKpis.unrealPct !== null && (
                        <span className={`px-2 py-0.5 rounded-md font-bold ${secKpis.unrealGain >= 0 ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400'}`}>
                          {secKpis.unrealGain >= 0 ? '+' : ''}{isPrivacyMode ? '••••' : (typeof window !== 'undefined' && window.FinBundleFormat?.formatNumber ? window.FinBundleFormat.formatNumber(secKpis.unrealGain, data?.settings || {}, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : secKpis.unrealGain.toLocaleString('de-CH', { maximumFractionDigits: 2 }))} {adjustedNode.currency} ({secKpis.unrealPct >= 0 ? '+' : ''}{secKpis.unrealPct.toFixed(1)}%)
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Sparklines (auf Android Phone & Tablet sowie schmalen Screens zentriert) */}
                <div className={`flex flex-col gap-1 max-w-full ${(effPlatform?.isAndroid || effPlatform?.useMobileShell) ? 'w-full items-center' : 'w-full lg:w-auto items-center lg:items-end lg:ml-auto'}`}>
                  <div className={`flex flex-wrap items-center gap-3 sm:gap-4 overflow-visible max-w-full pb-0.5 ${(effPlatform?.isAndroid || effPlatform?.useMobileShell) ? 'justify-center' : 'justify-center lg:justify-end'}`}>
                    <Sparkline
                      dataSeries={activeSparkSeriesBase}
                      secondarySeries={secondarySparkBase}
                      dateSeries={sortedDates}
                      primaryLabel={isSecurities ? (sparklineMode === 'market' ? safeT(t, 'sparklineMarketShort', 'Kurs') : safeT(t, 'sparklineTotalShort', 'Abs.+Div.')) : ''}
                      secondaryLabel={isSecurities && sparklineMode === 'both' ? safeT(t, 'sparklineMarketShort', 'Börsenkurs') : ''}
                      title={isCreditCard
                        ? `${safeT(t, 'titleCardBalance', 'Verbindlichkeit')} (${baseCurrency})`
                        : (isSecurities
                            ? `${sparklineMode === 'market' ? safeT(t, 'sparklineMarketShort', 'Börse') : (sparklineMode === 'both' ? safeT(t, 'sparklineBothShort', 'Abs.+Div. / Börse') : safeT(t, 'sparklineTotalShort', 'Absolut +Div.'))} (${baseCurrency})`
                            : `${safeT(t, 'titleValueDevelopment', 'Wertentwicklung')} (${baseCurrency})`)}
                    />
                    {isForeignCurrency && (
                      <Sparkline
                        dataSeries={activeSparkSeriesRaw}
                        secondarySeries={secondarySparkRaw}
                        dateSeries={sortedDates}
                        primaryLabel={isSecurities ? (sparklineMode === 'market' ? safeT(t, 'sparklineMarketShort', 'Kurs') : safeT(t, 'sparklineTotalShort', 'Abs.+Div.')) : ''}
                        secondaryLabel={isSecurities && sparklineMode === 'both' ? safeT(t, 'sparklineMarketShort', 'Börsenkurs') : ''}
                        title={isCreditCard
                          ? `${safeT(t, 'titleCardBalance', 'Verbindlichkeit')} (${adjustedNode.currency})`
                          : (isSecurities
                              ? `${sparklineMode === 'market' ? safeT(t, 'sparklineMarketShort', 'Börse') : (sparklineMode === 'both' ? safeT(t, 'sparklineBothShort', 'Abs.+Div. / Börse') : safeT(t, 'sparklineTotalShort', 'Absolut +Div.'))} (${adjustedNode.currency})`
                              : `${safeT(t, 'titleValueDevelopment', 'Wertentwicklung')} (${adjustedNode.currency})`)}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* MOBILES 3-SPALTEN KPI-COCKPIT FÜR ALLE ASSET-KLASSEN (Analog PropertyEditorArea) */}
              <div className="grid grid-cols-3 gap-2 sm:hidden pt-1">
                {isSecurities ? (
                  <>
                    <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-gray-400 truncate">{safeT(t, 'labelShares', 'Bestand')}</div>
                      <div className="text-xs font-black font-mono text-slate-800 dark:text-slate-100 truncate mt-0.5 tabular-nums">
                        {isPrivacyMode ? '••••' : currentShares.toLocaleString('de-CH', { minimumFractionDigits: 0, maximumFractionDigits: 4 })} {safeT(t, 'labelPcs', 'Stk.')}
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-gray-400 truncate">{safeT(t, 'labelMarketPrice', 'Akt. Kurs')}</div>
                      <div className="text-xs font-black font-mono text-blue-600 dark:text-blue-400 truncate mt-0.5 tabular-nums">
                        {(() => {
                          const latestP = todaySnap.price;
                          return fCur ? fCur(latestP, adjustedNode.currency || baseCurrency) : `${latestP} ${adjustedNode.currency || baseCurrency}`;
                        })()}
                      </div>
                    </div>
                    <div className="bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400 truncate">{safeT(t, 'valueToday', 'Gesamtwert')}</div>
                      <div className="text-xs font-black font-mono text-slate-900 dark:text-white truncate mt-0.5 tabular-nums">
                        {fCur ? fCur(currentVal, baseCurrency) : currentVal}
                      </div>
                      {isForeignCurrency && (
                        <div className="text-[9px] font-mono text-gray-500 truncate">
                          {fCur ? fCur(rawSum, adjustedNode.currency) : rawSum}
                        </div>
                      )}
                    </div>
                  </>
                ) : isCreditCard ? (
                  <>
                    <div className="bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-rose-500 truncate">{safeT(t, 'labelOpenBalanceShort', 'Offener Saldo')}</div>
                      <div className="text-xs font-black font-mono text-slate-900 dark:text-white truncate mt-0.5 tabular-nums">
                        {fCur ? fCur(currentVal, baseCurrency) : currentVal}
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-gray-400 truncate">{safeT(t, 'propCardLimit', 'Limite')}</div>
                      <div className="text-xs font-black font-mono text-slate-800 dark:text-slate-100 truncate mt-0.5 tabular-nums">
                        {fCur ? fCur(adjustedNode.cardLimit || 5000, adjustedNode.currency || baseCurrency) : (adjustedNode.cardLimit || 5000)}
                      </div>
                    </div>
                    <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 truncate">{safeT(t, 'labelAvailableShort', 'Verfügbar')}</div>
                      <div className="text-xs font-black font-mono text-emerald-700 dark:text-emerald-300 truncate mt-0.5 tabular-nums">
                        {fCur ? fCur(Math.max(0, (adjustedNode.cardLimit || 5000) - Math.abs(rawSum)), adjustedNode.currency || baseCurrency) : Math.max(0, (adjustedNode.cardLimit || 5000) - Math.abs(rawSum)).toFixed(2)}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-gray-400 truncate">{safeT(t, 'assetClassLabel', 'Klasse')}</div>
                      <div className="text-xs font-bold uppercase text-slate-800 dark:text-slate-200 truncate mt-0.5">
                        {adjustedNode.assetClass || 'Cash'}
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-slate-900 border border-gray-200/80 dark:border-slate-800 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-gray-400 truncate">{safeT(t, 'currency', 'Währung')}</div>
                      <div className="text-xs font-bold font-mono text-slate-800 dark:text-slate-200 truncate mt-0.5">
                        {adjustedNode.currency || baseCurrency} {isForeignCurrency ? `(FX: ${adjustedNode.exchangeRate || 1})` : ''}
                      </div>
                    </div>
                    <div className="bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70 rounded-xl p-2">
                      <div className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400 truncate">{safeT(t, 'valueToday', 'Wert (Heute)')}</div>
                      <div className="text-xs font-black font-mono text-slate-900 dark:text-white truncate mt-0.5 tabular-nums">
                        {safeFCur(currentVal, baseCurrency)}
                      </div>
                    </div>
                  </>
                )}
              </div>
              </>
              )}
            </div>
              );
            })()}

            {isSecurities && (
              <div className="print-hide grid grid-cols-2 sm:flex border-b border-gray-200 dark:border-slate-800 mb-2.5 gap-1 sm:gap-2 shrink-0">
                <button onClick={() => setActiveTab('transactions')} className={`flex items-center gap-1.5 px-3 py-1.5 font-bold text-xs border-b-2 transition-all duration-150 cursor-pointer ${activeTab === 'transactions' ? 'border-blue-600 text-blue-600 dark:text-blue-400' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
                  <Icon name="List" size={14}/> {safeT(t, 'tabTransactions', 'Transaktionen')}
                </button>
                <button onClick={() => setActiveTab('marketData')} className={`flex items-center gap-1.5 px-3 py-1.5 font-bold text-xs border-b-2 transition-all duration-150 cursor-pointer ${activeTab === 'marketData' ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
                  <Icon name="TrendingUp" size={14}/> {safeT(t, 'tabMarketData', 'Marktdaten')}
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden">
              <div className="print-hide bg-slate-50/90 dark:bg-slate-900/90 px-2.5 py-1.5 sm:px-3 sm:py-2 border-b border-slate-200/80 dark:border-slate-800 flex gap-1.5 sm:gap-2 flex-nowrap sm:flex-wrap items-center overflow-x-auto shrink-0">
                
                {(!isSecurities || activeTab === 'transactions') ? (
                  <button onClick={()=>setModalObj({type:'addBooking', assetId: adjustedNode.id, defaultType})} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer">
                      <Icon name="Plus" size={14}/> {isCreditCard ? safeT(t, 'addCardExpenseBtn', 'Kartenausgabe erfassen') : (isSecurities ? safeT(t, 'addTransactionBtn', 'Transaktion erfassen') : safeT(t, 'addBookingBtn', 'Buchung erfassen'))}
                  </button>
                ) : (
                  <button onClick={()=>setModalObj({type:'addBooking', assetId: adjustedNode.id, defaultType: 'Wertanpassung'})} className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer">
                      <Icon name="TrendingUp" size={14}/> {safeT(t, 'btnAddMarketValue', 'Kurs / Marktwert erfassen')}
                  </button>
                )}

                {isCreditCard && (
                  <button 
                    onClick={() => setModalObj({ type: 'addBooking', assetId: adjustedNode.id, defaultType: 'Einzahlung' })}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                    title={safeT(t, 'btnSettleCreditCard', 'Kreditkartenabrechnung begleichen (Einzahlung/Ausgleich)')}
                  >
                    <Icon name="CheckCircle" size={13} /> <span>{safeT(t, 'btnSettleCreditCard', 'Abrechnung ausgleichen')}</span>
                  </button>
                )}

                <button onClick={()=>setModalObj({type:'addBalance', assetId: adjustedNode.id})} className="flex items-center gap-1.5 bg-white border hover:bg-gray-50 px-2.5 py-1.5 rounded-lg text-xs font-semibold dark:bg-slate-700 dark:border-slate-600 dark:hover:bg-slate-600 transition-colors cursor-pointer" title={safeT(t, 'addBalanceBtn', 'Stichtags-Saldo setzen')}>
                    <Icon name="Calendar" size={13}/> <span className="hidden md:inline">{safeT(t, 'addBalanceShort', 'Saldo')}</span>
                </button>

                {(() => {
                  const assetAutoCount = (data?.recurringBookings || []).filter(r => r.assetId === adjustedNode.id && r.active !== false).length;
                  return (
                    <button
                      type="button"
                      onClick={() => setModalObj({ type: 'manageRecurring', assetId: adjustedNode.id })}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        assetAutoCount > 0
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                          : 'bg-white border hover:bg-gray-50 dark:bg-slate-700 dark:border-slate-600 dark:hover:bg-slate-600'
                      }`}
                      title={safeT(t, 'titleManageRecurringAsset', 'Automatische Buchungen / Daueraufträge für dieses Asset verwalten')}
                    >
                      <Icon name="RefreshCw" size={13} className={assetAutoCount > 0 ? 'text-emerald-600 dark:text-emerald-400' : ''} />
                      <span className="hidden md:inline">{safeT(t, 'btnRecurringShort', 'Auto')}</span>
                      {assetAutoCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-bold leading-tight">{assetAutoCount}</span>
                      )}
                    </button>
                  );
                })()}

                {(!isSecurities || activeTab === 'transactions') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAdd({ date: (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })(), type: defaultType, subCategory: '', amount: '', comment: '' });
                      setShowQuickAddRow(prev => !prev);
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${showQuickAddRow ? 'bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-300' : 'bg-white dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 hover:border-amber-400'}`}
                    title={safeT(t, 'titleQuickAddRow', 'Schnelle Inline-Buchungszeile ein-/ausblenden')}
                  >
                    <Icon name="Zap" size={13} className="text-amber-500" />
                    <span className="hidden lg:inline">Quick</span>
                  </button>
                )}
                
                {selectedBookingIds.size > 0 && (
                    <button onClick={() => setModalObj({type:'bulkAction', assetId: adjustedNode.id, selectedIds: Array.from(selectedBookingIds)})} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-all animate-fade-in cursor-pointer">
                        <Icon name="CheckSquare" size={13} className="text-white stroke-white" /> {selectedBookingIds.size} {safeT(t, 'btnEditEntries', 'Einträge bearbeiten')}
                    </button>
                )}

                <div className="ml-auto flex items-center gap-1.5">
                  <button 
                      onClick={() => setShowFilters(!showFilters)} 
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${showFilters || filterQuery || filterType || filterDateFrom || filterDateTo ? 'bg-blue-100 dark:bg-blue-900/40 border-blue-300 dark:border-blue-700 text-blue-600' : 'bg-white dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-slate-600'}`}
                      title={safeT(t, 'titleToggleFilter', 'Filter umschalten')}
                  >
                      <Icon name="Filter" size={15}/>
                  </button>
                  <button 
                      type="button"
                      onClick={toggleEditorViewPref}
                      className={`fb-touch-btn px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${useTouchCardsView ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300' : 'bg-white dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-600'}`}
                      title={useTouchCardsView ? safeT(t, 'titleSwitchToTableView', 'Zur Tabellenansicht wechseln') : safeT(t, 'titleSwitchToCardView', 'Zur Touch-Kartenansicht wechseln')}
                  >
                      <Icon name={useTouchCardsView ? "LayoutGrid" : "Table"} size={14}/>
                      <span className="hidden sm:inline">{useTouchCardsView ? safeT(t, 'labelCardsView', 'Karten') : safeT(t, 'labelTableView', 'Tabelle')}</span>
                  </button>
                  <button 
                      type="button"
                      onClick={() => setIsCompactMode(!isCompactMode)} 
                      className={`fb-touch-btn p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${isCompactMode ? 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-blue-600' : 'bg-white dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-gray-500 hover:bg-gray-50 dark:hover:bg-slate-600'}`}
                      title={safeT(t, 'titleToggleCompact', 'Kompaktansicht umschalten')}
                  >
                      <Icon name={isCompactMode ? "EyeOff" : "Eye"} size={15}/>
                  </button>
                  <button 
                      onClick={() => setModalObj({type:'printAssetBookings', assetId: adjustedNode.id, filteredIds: sortedItems.map(i=>i.id)})} 
                      className="flex items-center gap-1.5 bg-white border hover:bg-gray-50 px-2.5 py-1.5 rounded-lg text-xs font-semibold dark:bg-slate-700 dark:border-slate-600 dark:hover:bg-slate-600 shadow-xs transition-colors cursor-pointer"
                      title={safeT(t, 'titlePrintView', 'Aktuelle Ansicht drucken/exportieren')}
                  >
                      <Icon name="Printer" size={14}/> <span className="hidden sm:inline">{safeT(t, 'filePrint', 'Drucken')}</span>
                  </button>

                  {isSecurities && allowSecuritiesSync && (
                      <>
                          <button 
                              onClick={handleFetchLivePrice}
                              className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg text-xs font-semibold dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-300 transition-colors shadow-xs cursor-pointer"
                              title={safeT(t, 'titleCloudSync', 'Aktuellen Kurs via Alpha Vantage oder EODHD abrufen')}
                          >
                              <Icon name="Cloud" size={14}/> <span className="hidden xl:inline">{safeT(t, 'btnCloudSyncShort', 'Live-Kurs')}</span>
                          </button>
                          
                          <button 
                              onClick={() => {
                                  let updatedNode = { ...selectedNode };
                                  let bookings = [...(updatedNode.bookings || [])];
                                  let addedCount = 0;

                                  const txWithPrice = bookings.filter(b => 
                                      ['Kauf', 'Verkauf', 'Dividende'].includes(b.type) && Number(b.price) > 0
                                  );

                                  txWithPrice.forEach(tx => {
                                      const existingReval = bookings.find(b => 
                                          b.type === 'Wertanpassung' && b.date === tx.date && !b._isAutoValuation
                                      );

                                      if (!existingReval) {
                                          bookings.push({
                                              id: generateId(),
                                              date: tx.date,
                                              type: 'Wertanpassung',
                                              subCategory: safeT(t, 'catPriceFromTransaction', 'Kurs aus Transaktion'),
                                              price: Number(tx.price),
                                              amount: 0,
                                              bookingExchangeRate: tx.bookingExchangeRate || updatedNode.exchangeRate || 1
                                          });
                                          addedCount++;
                                      }
                                  });

                                  updatedNode.bookings = bookings;
                                  const finalNode = applyAutoValuation(updatedNode);

                                  const updateRecursive = (nodes) => nodes.map(n => {
                                      if (n.id === selectedNode.id) return finalNode;
                                      if (n.children) return { ...n, children: updateRecursive(n.children) };
                                      return n;
                                  });
                                  
                                  updateTreeData({ banks: updateRecursive(data.banks) });
                                  setSelectedNode(finalNode);
                                  
                                  if (typeof window !== 'undefined' && window.showToast) {
                                      if (addedCount > 0) {
                                          window.showToast(safeT(t, 'msgPricesExtracted', "Kurs(e) aus Transaktionen in Marktdaten übernommen."), "success");
                                      } else {
                                          window.showToast(safeT(t, 'msgMarketValuesUpToDate', "Marktwerte sind bereits auf dem neuesten Stand."), "info");
                                      }
                                  }
                              }} 
                              className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg text-xs font-semibold dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300 transition-colors shadow-xs cursor-pointer"
                              title={safeT(t, 'titleSyncMarketValues', 'Extrahiert Kurse aus Transaktionen und ergänzt die Kurshistorie.')}
                          >
                              <Icon name="RefreshCw" size={14}/> <span className="hidden 2xl:inline">{safeT(t, 'btnSyncShort', 'Sync')}</span>
                          </button>
                      </>
                  )}
                </div>
              </div>

              {showQuickAddRow && (
                <div className="print-hide bg-amber-50/70 dark:bg-amber-950/20 border-b border-amber-200 dark:border-amber-800/50 p-2 px-3 flex flex-wrap items-center gap-2 text-xs shrink-0">
                  <span className="font-black text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
                    <Icon name="Zap" size={11} /> Quick-Add
                  </span>
                  <FormattedDateInput
                    compact={true}
                    wrapperClassName="w-32"
                    settings={data?.settings}
                    value={quickAdd.date}
                    onChange={e => setQuickAdd({ ...quickAdd, date: e.target.value })}
                    className="w-full p-1 px-2 border border-amber-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs font-mono tabular-nums"
                  />
                  <select
                    value={quickAdd.type || defaultType}
                    onChange={e => setQuickAdd({ ...quickAdd, type: e.target.value })}
                    className="p-1 px-2 border border-amber-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold"
                  >
                    {(isSecurities ? ['Kauf', 'Verkauf', 'Dividende', 'Gebühr'] : (isCreditCard ? ['Auszahlung', 'Einzahlung', 'Gebühr'] : ['Einzahlung', 'Auszahlung', 'Zinszahlung', 'Gebühr'])).map(opt => (
                      <option key={opt} value={opt}>{safeT(t, opt, opt)}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="any"
                    placeholder={`${safeT(t, 'amount', 'Betrag')} (${adjustedNode.currency || baseCurrency})`}
                    value={quickAdd.amount}
                    onChange={e => setQuickAdd({ ...quickAdd, amount: e.target.value })}
                    className="w-28 p-1 px-2 border border-amber-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    placeholder={safeT(t, 'placeholderQuickNote', 'Kategorie / Notiz / #Tag...')}
                    value={quickAdd.comment}
                    onChange={e => setQuickAdd({ ...quickAdd, comment: e.target.value })}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && Number(quickAdd.amount) > 0) {
                        const entry = {
                          id: generateId(),
                          date: quickAdd.date || todayStr,
                          type: quickAdd.type || defaultType,
                          subCategory: quickAdd.subCategory || (quickAdd.type === 'Dividende' ? 'Ausschüttung' : ''),
                          amount: Number(quickAdd.amount),
                          comment: quickAdd.comment || '',
                          bookingExchangeRate: isForeignCurrency ? (parseRate(adjustedNode.exchangeRate) || 1) : 1,
                          _timestamp: Date.now()
                        };
                        let updatedNode = { ...selectedNode, bookings: [...(selectedNode.bookings || []), entry] };
                        updatedNode = applyAutoValuation(updatedNode);
                        const upd = (nodes) => nodes.map(n => n.id === selectedNode.id ? updatedNode : (n.children ? { ...n, children: upd(n.children) } : n));
                        updateTreeData({ banks: upd(data.banks) });
                        setSelectedNode(updatedNode);
                        setQuickAdd({ ...quickAdd, amount: '', comment: '' });
                        if (showToast) showToast(safeT(t, 'msgBookingSaved', 'Buchung erfasst'), 'success');
                      }
                    }}
                    className="flex-1 min-w-[140px] p-1 px-2 border border-amber-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs"
                  />
                  <button
                    type="button"
                    disabled={!Number(quickAdd.amount)}
                    onClick={() => {
                      if (!Number(quickAdd.amount)) return;
                      const entry = {
                        id: generateId(),
                        date: quickAdd.date || todayStr,
                        type: quickAdd.type || defaultType,
                        subCategory: quickAdd.subCategory || (quickAdd.type === 'Dividende' ? 'Ausschüttung' : ''),
                        amount: Number(quickAdd.amount),
                        comment: quickAdd.comment || '',
                        bookingExchangeRate: isForeignCurrency ? (parseRate(adjustedNode.exchangeRate) || 1) : 1,
                        _timestamp: Date.now()
                      };
                      let updatedNode = { ...selectedNode, bookings: [...(selectedNode.bookings || []), entry] };
                      updatedNode = applyAutoValuation(updatedNode);
                      const upd = (nodes) => nodes.map(n => n.id === selectedNode.id ? updatedNode : (n.children ? { ...n, children: upd(n.children) } : n));
                      updateTreeData({ banks: upd(data.banks) });
                      setSelectedNode(updatedNode);
                      setQuickAdd({ ...quickAdd, amount: '', comment: '' });
                      if (showToast) showToast(safeT(t, 'msgBookingSaved', 'Buchung erfasst'), 'success');
                    }}
                    className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-bold text-xs cursor-pointer"
                  >
                    + {safeT(t, 'btnSave', 'Speichern')}
                  </button>
                </div>
              )}

              {showFilters && (
                <div className="print-hide bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 p-2.5 flex flex-wrap gap-2.5 items-center text-xs shadow-inner animate-fade-in shrink-0">
                    <div className="flex items-center gap-1.5">
                        <Icon name="Search" size={14} className="text-gray-400" />
                        <input 
                            type="text" placeholder={safeT(t, 'placeholderSearchBookings', "Suche (Betrag, Kategorie, Tags)...")} 
                            value={filterQuery} onChange={e => setFilterQuery(e.target.value)}
                            className="w-48 sm:w-60 p-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-gray-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Icon name="Filter" size={14} className="text-gray-400" />
                        <select 
                            value={filterType} onChange={e => setFilterType(e.target.value)}
                            className="p-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-gray-50 dark:bg-slate-800 outline-none"
                        >
                            <option value="">{safeT(t, 'filterAllTypes', 'Alle Typen')}</option>
                            <option value="Einzahlung">{safeT(t, 'Einzahlung', 'Einzahlung')}</option>
                            <option value="Auszahlung">{safeT(t, 'Auszahlung', 'Auszahlung')}</option>
                            <option value="Kauf">{safeT(t, 'Kauf', 'Kauf')}</option>
                            <option value="Verkauf">{safeT(t, 'Verkauf', 'Verkauf')}</option>
                            <option value="Split">{safeT(t, 'typeSplit', 'Aktiensplit')}</option>
                            <option value="Dividende">{safeT(t, 'Dividende', 'Dividende')}</option>
                            <option value="Zinszahlung">{safeT(t, 'Zinszahlung', 'Zinszahlung')}</option>
                            <option value="Gebühr">{safeT(t, 'Gebühr', 'Gebühr')}</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <FormattedDateInput compact={true} wrapperClassName="w-32" settings={data?.settings} value={filterDateFrom} onChange={e => setFilterDateFrom(e.target.value)} className="w-full p-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-gray-50 dark:bg-slate-800 text-xs font-mono outline-none" />
                        <span>–</span>
                        <FormattedDateInput compact={true} wrapperClassName="w-32" settings={data?.settings} value={filterDateTo} onChange={e => setFilterDateTo(e.target.value)} className="w-full p-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-gray-50 dark:bg-slate-800 text-xs font-mono outline-none" />
                    </div>
                    {(filterQuery || filterType || filterDateFrom || filterDateTo) && (
                        <button onClick={() => { setFilterQuery(''); setFilterType(''); setFilterDateFrom(''); setFilterDateTo(''); }} className="ml-auto text-red-500 hover:text-red-700 font-medium flex items-center gap-1 cursor-pointer">
                            <Icon name="X" size={13} /> {safeT(t, 'btnResetFilter', 'Filter zurücksetzen')}
                        </button>
                    )}
                </div>
              )}

              <div className="overflow-auto finspa-scrollbar flex-1 min-h-0 relative" onScroll={handleEntriesScroll}>
                {useTouchCardsView ? (
                  /* MATERIAL-3 ANDROID & TABLET TOUCH-KARTENANSICHT (Smartphone + Tablet + Touch-Modus) */
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {renderedItems.length === 0 ? (
                      <div className="p-8 text-center text-gray-400 text-xs">
                        {safeT(t, 'noEntries', 'Keine Einträge für diese Ansicht gefunden.')}
                      </div>
                    ) : (
                      (() => {
                        const groupedByMonthMobile = {};
                        renderedItems.forEach(item => {
                          const monthYear = (item.date || '').substring(0, 7);
                          if (!groupedByMonthMobile[monthYear]) groupedByMonthMobile[monthYear] = [];
                          groupedByMonthMobile[monthYear].push(item);
                        });

                        const getEndDayStrMobile = (y, m) => {
                          const d = new Date(y, m, 0);
                          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        };

                        const monthNamesMobile = [
                          safeT(t, 'month01', "Januar"), safeT(t, 'month02', "Februar"), safeT(t, 'month03', "März"), safeT(t, 'month04', "April"),
                          safeT(t, 'month05', "Mai"), safeT(t, 'month06', "Juni"), safeT(t, 'month07', "Juli"), safeT(t, 'month08', "August"),
                          safeT(t, 'month09', "September"), safeT(t, 'month10', "Oktober"), safeT(t, 'month11', "November"), safeT(t, 'month12', "Dezember")
                        ];

                        return Object.keys(groupedByMonthMobile).sort((a, b) => b.localeCompare(a)).map(monthYear => {
                          const items = groupedByMonthMobile[monthYear];
                          const [year, month] = monthYear.split('-');
                          let flowIn = 0;
                          let flowOut = 0;

                          items.forEach(item => {
                            if (!item._isBal && item.type !== 'Wertanpassung' && item.type !== 'Split') {
                              const flow = getBookingFlow(item);
                              if (flow.isPositive) flowIn += flow.amount;
                              else flowOut += flow.amount;
                            }
                          });

                          const endOfMonthStr = getEndDayStrMobile(year, parseInt(month));
                          const endOfPrevMonthStr = getEndDayStrMobile(year, parseInt(month) - 1);
                          const startBal = timeline.getAtDate(endOfPrevMonthStr).raw;
                          const endBal = timeline.getAtDate(endOfMonthStr).raw;

                          return (
                            <div key={`mob-group-${monthYear}`} className="bg-white dark:bg-slate-900">
                              {/* Sticky Material-3 Monats-Header */}
                              <div className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-sm px-3 py-1.5 border-y border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-black text-slate-700 dark:text-slate-200 text-[10.5px] uppercase tracking-wider truncate">
                                    {`${monthNamesMobile[parseInt(month) - 1] || month} ${year}`}
                                  </span>
                                  <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                    {items.length}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums shrink-0">
                                  {(!isSecurities || activeTab === 'transactions') && (
                                    <>
                                      {flowIn > 0 && <span className="text-emerald-600 dark:text-emerald-400 font-semibold">+{safeFCur(flowIn, adjustedNode.currency)}</span>}
                                      {flowOut > 0 && <span className="text-rose-600 dark:text-rose-400 font-semibold">-{safeFCur(flowOut, adjustedNode.currency)}</span>}
                                    </>
                                  )}
                                  <span className="font-bold text-slate-800 dark:text-slate-100 bg-white/80 dark:bg-slate-900/70 px-1.5 py-0.2 rounded border border-slate-200/80 dark:border-slate-700">
                                    {safeFCur(endBal, adjustedNode.currency)}
                                  </span>
                                </div>
                              </div>

                              {/* Kompakte 2-Zeilen Material-3 Banking-Einträge */}
                              <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                {items.map(item => {
                                  const flow = getBookingFlow(item);
                                  const displayAmount = flow.amount;
                                  const isPositiveType = flow.isPositive;

                                  const bookingRate = item.bookingExchangeRate ? parseFloat(String(item.bookingExchangeRate).replace(',', '.')) : 0;
                                  const nodeRate = adjustedNode.exchangeRate ? parseFloat(String(adjustedNode.exchangeRate).replace(',', '.')) : 1;
                                  let usedRate = bookingRate;
                                  if ((!usedRate || usedRate === 1) && isForeignCurrency) usedRate = nodeRate;
                                  if (!usedRate) usedRate = 1;

                                  const rowSnap = timeline.getAtDate(item.date);
                                  const runningShares = rowSnap.shares;
                                  const runningPrice = rowSnap.price;
                                  const runningTotal = rowSnap.raw;
                                  const runningTotalBase = runningTotal * usedRate;

                                  const isSplit = !item._isBal && item.type === 'Split';
                                  const vis = getBookingTypeVisual(item, isPositiveType);
                                  const prefix = (!item._isBal && !isSplit) ? (isPositiveType ? '+' : '-') : '';

                                  let typeLabel = item.type;
                                  if (!item._isBal) {
                                    const typeMap = { 'Einzahlung': 'typeDeposit', 'Auszahlung': 'typeWithdrawal', 'Kauf': 'typeBuy', 'Verkauf': 'typeSell', 'Split': 'typeSplit', 'Abzahlung': 'typeAmortization', 'Wertanpassung': 'typeReval', 'Zinszahlung': 'typeInterest', 'Dividende': 'typeDiv', 'Schulderhöhung': 'typeDebtInc', 'Gebühr': 'typeFee', 'Umbuchung': 'typeTransfer' };
                                    if (typeMap[item.type]) typeLabel = safeT(t, typeMap[item.type], item.type);
                                  }

                                  let categoryDisplay = item._isBal ? safeT(t, 'systemManual', 'System/Manuell') : (item.subCategory || typeLabel);
                                  if (isSplit) {
                                    const sFrom = Number(item.splitFrom) || 1;
                                    const sTo = Number(item.splitTo) || 1;
                                    const sRatio = Number(item.splitRatio) || (sTo / sFrom);
                                    categoryDisplay = `${safeT(t, 'typeSplit', 'Aktiensplit')} ${sFrom} → ${sTo} (×${sRatio.toFixed(4)})`;
                                  } else if (isSecurities && item.type === 'Wertanpassung') {
                                    categoryDisplay = `${safeT(t, 'typeReval', 'Wertanpassung')}: ${item.price ? `${item.price} ${adjustedNode.currency}` : safeT(t, 'catManualAdjustment', 'Manuelle Anpassung')}`;
                                  }

                                  const isSelected = selectedBookingIds.has(item.id);
                                  const isActiveRow = adjustedNode?.selectedBooking?.id === item.id;

                                  return (
                                    <div
                                      key={`mob-item-${item.id}`}
                                      onClick={() => { if (setSelectedNode) setSelectedNode({ ...adjustedNode, selectedBooking: item }); }}
                                      className={`px-3.5 py-3 border-l-[4px] transition-colors cursor-pointer select-none ${
                                        isActiveRow
                                          ? 'border-l-blue-600 bg-blue-50/80 dark:bg-blue-900/30'
                                          : isSelected
                                            ? 'border-l-indigo-500 bg-indigo-50/60 dark:bg-indigo-900/25'
                                            : `${vis.accent} hover:bg-slate-50/80 dark:hover:bg-slate-800/40 active:bg-slate-100 dark:active:bg-slate-800/70`
                                      }`}
                                    >
                                      {/* Zeile 1: Checkbox + Kategorie + Typ-Badge + Betrag */}
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => {}}
                                            onClick={(e) => { e.stopPropagation(); toggleBookingSelection(item.id); }}
                                            className="w-4 h-4 text-indigo-600 rounded cursor-pointer shrink-0"
                                          />
                                          <span className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1 break-words">
                                            {categoryDisplay}
                                          </span>
                                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 text-[9.5px] font-bold rounded-full shrink-0 ${vis.badge}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${vis.dot}`} />
                                            {item._isBal ? safeT(t, 'balanceLabel', 'SALDO') : typeLabel}
                                          </span>
                                        </div>

                                        <div className={`text-right font-mono font-bold tabular-nums shrink-0 ${vis.amount}`}>
                                          {isSecurities && activeTab === 'marketData' ? (
                                            <span className="text-xs">{safeFCur(runningTotal, adjustedNode.currency)}</span>
                                          ) : isSplit ? (
                                            <span className="text-xs font-black">{item.splitFrom || 1} : {item.splitTo || 1}</span>
                                          ) : (
                                            <span className="text-xs">{prefix}{safeFCur(displayAmount, adjustedNode.currency)}</span>
                                          )}
                                        </div>
                                      </div>

                                      {/* Zeile 2: Datum + Notiz / Wertschriften-Kurzinfo + Löschen */}
                                      <div className="mt-1 pl-5 flex items-center justify-between gap-2 text-[10.5px]">
                                        <div className="flex items-center gap-1.5 min-w-0 flex-1 text-slate-500 dark:text-slate-400">
                                          <span className="font-mono tabular-nums shrink-0 text-slate-600 dark:text-slate-300">{safeFormatDate(item.date)}</span>
                                          {!item._isBal && ['Kauf', 'Verkauf'].includes(item.type) && item.shares && (
                                            <span className="px-1.5 py-0.2 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-mono text-[9.5px] shrink-0">
                                              {isPrivacyMode ? '•••• × ••••' : `${item.shares}× ${item.price}`}
                                            </span>
                                          )}
                                          {isSecurities && activeTab === 'marketData' && (
                                            <span className="font-mono text-[9.5px] text-slate-500 shrink-0">
                                              {isPrivacyMode ? `•••• ${safeT(t, 'labelPcs', 'Stk.')} • ••••` : `${runningShares.toLocaleString('de-CH', { maximumFractionDigits: 4 })} ${safeT(t, 'labelPcs', 'Stk.')} • ${runningPrice}`}
                                            </span>
                                          )}
                                          {!item._isBal && (
                                            editingCommentId === item.id ? (
                                              <input
                                                type="text"
                                                autoFocus
                                                value={tempComment}
                                                onChange={e => setTempComment(e.target.value)}
                                                onBlur={() => saveInlineComment(item)}
                                                onKeyDown={e => {
                                                  if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                                                  if (e.key === 'Escape') { cancelCommentEditRef.current = true; setEditingCommentId(null); }
                                                }}
                                                onClick={e => e.stopPropagation()}
                                                className="flex-1 min-w-0 text-[11px] p-1 border border-blue-400 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none"
                                                placeholder={safeT(t, 'placeholderNoteTag', 'Notiz/Tag eingeben...')}
                                              />
                                            ) : (
                                              <span
                                                onClick={(e) => { e.stopPropagation(); cancelCommentEditRef.current = false; setTempComment(item.comment || ''); setEditingCommentId(item.id); }}
                                                className="truncate cursor-text"
                                              >
                                                {item.comment ? <>· {renderSmartTags(item.comment)}</> : <span className="opacity-40 italic">· {safeT(t, 'labelAddNote', 'Notiz...')}</span>}
                                              </span>
                                            )
                                          )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          {isForeignCurrency && !isSplit && (
                                            <span className="text-[9.5px] font-mono text-slate-400 tabular-nums">
                                              ≈ {safeFCur((isSecurities && activeTab === 'marketData') ? runningTotalBase : (displayAmount * usedRate), baseCurrency)}
                                            </span>
                                          )}
                                          {!item._isAutoValuation ? (
                                            <div className="flex items-center gap-1">
                                              {!item._isBal && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    const { id, _timestamp, ...rest } = item;
                                                    setModalObj({
                                                      type: 'addBooking',
                                                      assetId: adjustedNode.id,
                                                      prefill: { ...rest, date: (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })() }
                                                    });
                                                  }}
                                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 active:scale-95 transition-all cursor-pointer"
                                                  title={safeT(t, 'btnDuplicateBooking', 'Buchung duplizieren')}
                                                >
                                                  <Icon name="Copy" size={13} />
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                onClick={(e) => handleDeleteEntry(item, e)}
                                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 active:scale-95 transition-all cursor-pointer"
                                                title={safeT(t, 'btnDelete', 'Löschen')}
                                              >
                                                <Icon name="Trash" size={13} />
                                              </button>
                                            </div>
                                          ) : (
                                            <span className="inline-flex p-1 text-slate-300 dark:text-slate-700" title={safeT(t, 'titleSystemEntry', "System-Eintrag")}>
                                              <Icon name="Lock" size={11} />
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        });
                      })()
                    )}
                  </div>
                ) : (
                  /* MODERNE FINTECH-TABELLE FÜR DESKTOP & ANDROID TABLET/QUERFORMAT (>= 768px) */
                  <table className="w-full text-left text-xs sm:text-sm border-collapse">
                    <thead className="bg-slate-50/95 dark:bg-slate-800/95 backdrop-blur-md sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="w-8 py-2 px-2.5 print-hide">
                            <input 
                                type="checkbox" 
                                checked={isAllSelected} 
                                onChange={handleSelectAll} 
                                className="w-3.5 h-3.5 text-indigo-600 rounded cursor-pointer" 
                                title={safeT(t, 'titleSelectAllVisible', 'Alle sichtbaren auswählen')} 
                            />
                        </th>
                        <th className="py-2 px-2.5 text-[10.5px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                            {safeT(t, 'date', 'Datum')}
                        </th>
                        <th className="py-2 px-2.5 text-[10.5px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                            {safeT(t, 'entryType', 'Eintrag')}
                        </th>
                        <th className="py-2 px-2.5 text-[10.5px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                            {isSecurities && activeTab === 'marketData' 
                                ? safeT(t, 'colMarketPriceDetails', 'Börsenkurs / Details') 
                                : safeT(t, 'entryDetail', 'Detail')}
                        </th>
                        <th className="py-2 px-2.5 text-right text-[10.5px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                            {isSecurities && activeTab === 'marketData' 
                                ? safeT(t, 'colAssetValueAtDate', 'Asset-Wert am Stichtag') 
                                : safeT(t, 'amount', 'Betrag')}
                        </th>
                        <th className="py-2 px-2 print-hide w-14"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 bg-white dark:bg-slate-900">
                      {renderedItems.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="p-8 text-center text-gray-400 text-xs">
                            {safeT(t, 'noEntries', 'Keine Einträge für diese Ansicht gefunden.')}
                          </td>
                        </tr>
                      ) : (() => {
                        const groupedByMonth = {};
                        renderedItems.forEach(item => {
                          const monthYear = (item.date || '').substring(0, 7);
                          if (!groupedByMonth[monthYear]) groupedByMonth[monthYear] = [];
                          groupedByMonth[monthYear].push(item);
                        });

                        const getEndDayStr = (y, m) => {
                          const d = new Date(y, m, 0); 
                          return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                        };

                        const monthNames = [
                            safeT(t, 'month01', "Januar"), safeT(t, 'month02', "Februar"), safeT(t, 'month03', "März"), safeT(t, 'month04', "April"), 
                            safeT(t, 'month05', "Mai"), safeT(t, 'month06', "Juni"), safeT(t, 'month07', "Juli"), safeT(t, 'month08', "August"), 
                            safeT(t, 'month09', "September"), safeT(t, 'month10', "Oktober"), safeT(t, 'month11', "November"), safeT(t, 'month12', "Dezember")
                        ];

                        return Object.keys(groupedByMonth).sort((a,b) => b.localeCompare(a)).map(monthYear => {
                          const items = groupedByMonth[monthYear];
                          const [year, month] = monthYear.split('-');
                          
                          let flowIn = 0; let flowOut = 0;
                          items.forEach(item => {
                            if (!item._isBal && item.type !== 'Wertanpassung' && item.type !== 'Split') {
                              const flow = getBookingFlow(item);
                              if (flow.isPositive) flowIn += flow.amount;
                              else flowOut += flow.amount;
                            }
                          });

                          const endOfMonthStr = getEndDayStr(year, parseInt(month));
                          const endOfPrevMonthStr = getEndDayStr(year, parseInt(month) - 1);
                          
                          const startSnap = timeline.getAtDate(endOfPrevMonthStr);
                          const endSnap = timeline.getAtDate(endOfMonthStr);
                          const startBal = startSnap.raw;
                          const endBal = endSnap.raw;
                          const startBalBase = startSnap.base;
                          const endBalBase = endSnap.base;

                          return (
                            <React.Fragment key={`group-${monthYear}`}>
                              <tr className="bg-slate-100/75 dark:bg-slate-800/75 border-y border-slate-200/80 dark:border-slate-700/80">
                                  <td colSpan="6" className="px-3 py-1.5">
                                      <div className="flex flex-wrap justify-between items-center gap-2">
                                          <div className="flex items-center gap-2">
                                            <span className="font-black text-slate-700 dark:text-slate-200 text-[10.5px] uppercase tracking-wider">{`${monthNames[parseInt(month)-1] || month} ${year}`}</span>
                                            <span className="text-[9.5px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                              {items.length}
                                            </span>
                                          </div>
                                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] font-mono tabular-nums">
                                              <span className="text-slate-500 dark:text-slate-400">
                                                  <span className="hidden sm:inline font-sans text-[10px]">{safeT(t, 'labelStart', 'Start:')} </span>{safeFCur(startBal, adjustedNode.currency)}
                                                  {isForeignCurrency && <span className="text-[10px] opacity-60 ml-1">(≈ {safeFCur(startBalBase, baseCurrency)})</span>}
                                              </span>
                                              {(!isSecurities || activeTab === 'transactions') && (
                                                <>
                                                  <span className={`px-1.5 py-0.2 rounded ${flowIn > 0 ? 'bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-slate-400'}`}>
                                                      <span className="hidden sm:inline font-sans text-[10px]">{safeT(t, 'labelIn', 'In:')} </span>+{safeFCur(flowIn, adjustedNode.currency)}
                                                  </span>
                                                  <span className={`px-1.5 py-0.2 rounded ${flowOut > 0 ? 'bg-rose-50/90 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold' : 'text-slate-400'}`}>
                                                      <span className="hidden sm:inline font-sans text-[10px]">{safeT(t, 'labelOut', 'Out:')} </span>-{safeFCur(flowOut, adjustedNode.currency)}
                                                  </span>
                                                </>
                                              )}
                                              <span className="font-bold text-slate-800 dark:text-slate-100 bg-white/80 dark:bg-slate-900/70 px-2 py-0.2 rounded border border-slate-200/80 dark:border-slate-700">
                                                  <span className="hidden sm:inline font-sans text-[10px] font-semibold text-slate-500 dark:text-slate-400">{safeT(t, 'labelEnd', 'Ende:')} </span>{safeFCur(endBal, adjustedNode.currency)}
                                                  {isForeignCurrency && <span className="text-[10px] opacity-60 ml-1">(≈ {safeFCur(endBalBase, baseCurrency)})</span>}
                                              </span>
                                          </div>
                                      </div>
                                  </td>
                              </tr>
                              
                              {items.map(item => {
                                const flow = getBookingFlow(item);
                                const displayAmount = flow.amount;
                                const isPositiveType = flow.isPositive;

                                const bookingRate = item.bookingExchangeRate ? parseFloat(String(item.bookingExchangeRate).replace(',', '.')) : 0;
                                const nodeRate = adjustedNode.exchangeRate ? parseFloat(String(adjustedNode.exchangeRate).replace(',', '.')) : 1;
                                let usedRate = bookingRate;
                                if ((!usedRate || usedRate === 1) && isForeignCurrency) usedRate = nodeRate;
                                if (!usedRate) usedRate = 1;

                                const rowSnap = timeline.getAtDate(item.date);
                                const runningShares = rowSnap.shares;
                                const runningPrice = rowSnap.price;
                                const runningTotal = rowSnap.raw;
                                const runningTotalBase = runningTotal * usedRate; 
                                
                                let hoverText = `${safeT(t, 'balanceAt', 'Bestand am')} ${safeFormatDate(item.date)}: ${fCur ? fCur(runningTotal, adjustedNode.currency) : runningTotal}`;
                                if (isSecurities) {
                                    hoverText = `${safeT(t, 'labelDateAt', 'Stichtag')}: ${safeFormatDate(item.date)}\n${safeT(t, 'labelSharesAtDate', 'Stücke am Tag')}: ${runningShares} ${safeT(t, 'labelPcs', 'Stk.')}\n${safeT(t, 'labelMarketPrice', 'Börsenkurs')}: ${runningPrice} ${adjustedNode.currency}\n${safeT(t, 'labelValue', 'Wert')} (${adjustedNode.currency}): ${fCur ? fCur(runningTotal, adjustedNode.currency) : runningTotal}`;
                                }
                                if (isForeignCurrency) {
                                    hoverText += `\n${safeT(t, 'labelExchangeRate', 'Wechselkurs')}: ${usedRate}`;
                                    hoverText += `\n${safeT(t, 'inBaseCurrency', 'In Basiswährung')} (${baseCurrency}): ${fCur ? fCur(runningTotalBase, baseCurrency) : runningTotalBase}`;
                                }

                                const isSplit = !item._isBal && item.type === 'Split';
                                const vis = getBookingTypeVisual(item, isPositiveType);
                                const prefix = (!item._isBal && !isSplit) ? (isPositiveType ? '+' : '-') : '';
                                
                                let typeLabel = item.type;
                                if (!item._isBal) {
                                  const typeMap = { 'Einzahlung': 'typeDeposit', 'Auszahlung': 'typeWithdrawal', 'Kauf': 'typeBuy', 'Verkauf': 'typeSell', 'Split': 'typeSplit', 'Abzahlung': 'typeAmortization', 'Wertanpassung': 'typeReval', 'Zinszahlung': 'typeInterest', 'Dividende': 'typeDiv', 'Schulderhöhung': 'typeDebtInc', 'Gebühr': 'typeFee', 'Umbuchung': 'typeTransfer' };
                                  if (typeMap[item.type]) typeLabel = safeT(t, typeMap[item.type], item.type);
                                }

                                let categoryDisplay = item._isBal ? safeT(t, 'systemManual', 'System/Manuell') : (item.subCategory || '-');
                                if (isSplit) {
                                    const sFrom = Number(item.splitFrom) || 1;
                                    const sTo = Number(item.splitTo) || 1;
                                    const sRatio = Number(item.splitRatio) || (sTo / sFrom);
                                    categoryDisplay = `${safeT(t, 'typeSplit', 'Aktiensplit')} (${sFrom} → ${sTo}, ×${sRatio.toFixed(4)})`;
                                } else if (isSecurities && item.type === 'Wertanpassung') {
                                    categoryDisplay = `${safeT(t, 'typeReval', 'Wertanpassung')}: ${item.price ? `${item.price}${adjustedNode.currency}` : safeT(t, 'catManualAdjustment', 'Manuelle Anpassung')}`;
                                }
                                
                                let bonusInfo = '';
                                if (!item._isBal && ['Kauf', 'Verkauf'].includes(item.type) && item.shares) bonusInfo += ` (${item.shares} ${safeT(t, 'pcsAt', 'Stk. à')} ${item.price})`;
                                if (item.bookingExchangeRate && item.bookingExchangeRate !== 1) bonusInfo += ` [${safeT(t, 'labelFxRateShort', 'FX-Kurs')}: ${item.bookingExchangeRate}]`;
                                if (isSecurities && item.type === 'Wertanpassung' && item.bookingExchangeRate && item.bookingExchangeRate !== 1) {
                                    bonusInfo += ` [${safeT(t, 'labelExchangeRate', 'Wechselkurs')}: ${item.bookingExchangeRate}]`;
                                }
                                
                                const isSelected = selectedBookingIds.has(item.id);
                                const isActiveRow = adjustedNode?.selectedBooking?.id === item.id;

                                return (
                                <tr 
                                  key={item.id} 
                                  title={hoverText}
                                  draggable={!isAndroidEnv && !item._isBal && !item._isAutoValuation && !filterQuery && !filterType && !filterDateFrom && !filterDateTo}
                                  onDragStart={(e) => {
                                      e.stopPropagation();
                                      setDraggedRowId(item.id);
                                      e.dataTransfer.effectAllowed = 'move';
                                  }}
                                  onDragOver={(e) => {
                                      e.preventDefault(); 
                                      e.stopPropagation();
                                      if (draggedRowId && draggedRowId !== item.id && !item._isBal) {
                                          setDragOverRowId(item.id);
                                      }
                                  }}
                                  onDragLeave={() => setDragOverRowId(null)}
                                  onDrop={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      if (draggedRowId && draggedRowId !== item.id) {
                                          handleRowDrop(draggedRowId, item.id);
                                      }
                                      setDragOverRowId(null);
                                      setDraggedRowId(null);
                                  }}
                                  onDragEnd={() => {
                                      setDragOverRowId(null);
                                      setDraggedRowId(null);
                                  }}
                                  className={`cursor-pointer transition-colors duration-100 group border-l-[3px]
                                              ${isActiveRow
                                                ? 'border-l-blue-600 bg-blue-50/60 dark:bg-blue-900/25'
                                                : isSelected
                                                  ? 'border-l-indigo-500 bg-indigo-50/45 dark:bg-indigo-900/20'
                                                  : 'border-l-transparent hover:bg-slate-50/90 dark:hover:bg-slate-800/45'}
                                              ${dragOverRowId === item.id ? 'border-t-2 border-t-blue-500 bg-blue-50 dark:bg-blue-900/30' : ''} 
                                              ${draggedRowId === item.id ? 'opacity-40' : ''}`} 
                                  onClick={() => { if (setSelectedNode) setSelectedNode({ ...adjustedNode, selectedBooking: item }); }}
                                >
                                  <td className={`${pClass} print-hide relative`} onClick={(e) => { e.stopPropagation(); toggleBookingSelection(item.id); }}>
                                      <input type="checkbox" checked={isSelected} readOnly className="w-3.5 h-3.5 text-indigo-600 rounded cursor-pointer" />
                                      {!isAndroidEnv && !item._isBal && !item._isAutoValuation && !filterQuery && !filterType && !filterDateFrom && !filterDateTo && (
                                          <Icon name="Menu" size={12} className="absolute left-8 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing" />
                                      )}
                                  </td>
                                  <td className={`${pClass} whitespace-nowrap tabular-nums`}>
                                      <span className="font-mono font-medium text-[11.5px] text-slate-600 dark:text-slate-300">{safeFormatDate(item.date)}</span>
                                  </td>
                                  <td className={`${pClass} whitespace-nowrap`}>
                                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold rounded-full ${vis.badge}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${vis.dot}`} />
                                        {item._isBal ? safeT(t, 'balanceLabel', 'SALDO') : typeLabel}
                                      </span>
                                  </td>
                                  
                                  <td className={`${pClass} w-full`}>
                                      <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 min-w-0">
                                          <span className="text-slate-800 dark:text-slate-200 font-semibold text-xs shrink-0">
                                              {categoryDisplay} {bonusInfo && <span className="text-slate-400 font-mono font-normal text-[11px]">{bonusInfo}</span>}
                                          </span>
                                          {!item._isBal && (
                                              editingCommentId === item.id ? (
                                                  <input
                                                      type="text"
                                                      autoFocus
                                                      value={tempComment}
                                                      onChange={e => setTempComment(e.target.value)}
                                                      onBlur={() => saveInlineComment(item)}
                                                      onKeyDown={e => { 
                                                          if (e.key === 'Enter') {
                                                              e.preventDefault();
                                                              e.currentTarget.blur();
                                                          }
                                                          if (e.key === 'Escape') {
                                                              cancelCommentEditRef.current = true;
                                                              setEditingCommentId(null);
                                                          }
                                                      }}
                                                      onClick={e => e.stopPropagation()}
                                                      className="w-full sm:w-64 text-xs p-1 border border-blue-400 rounded bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-1 focus:ring-blue-500"
                                                      placeholder={safeT(t, 'placeholderNoteTag', 'Notiz/Tag eingeben...')}
                                                  />
                                              ) : (
                                                  <span 
                                                      className="text-[11px] text-slate-500 dark:text-slate-400 cursor-text hover:text-blue-600 dark:hover:text-blue-400 transition-colors py-0.2 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded px-1 truncate max-w-md"
                                                      onClick={(e) => { e.stopPropagation(); cancelCommentEditRef.current = false; setTempComment(item.comment || ''); setEditingCommentId(item.id); }}
                                                      title={item.comment || safeT(t, 'titleClickToEdit', 'Klicken zum Bearbeiten')}
                                                  >
                                                      {item.comment ? renderSmartTags(item.comment) : <span className="opacity-0 group-hover:opacity-60 italic inline-flex items-center gap-1 transition-opacity"><Icon name="Edit3" size={9}/> {safeT(t, 'labelAddNote', 'Notiz...')}</span>}
                                                  </span>
                                              )
                                          )}
                                      </div>
                                  </td>
                                  
                                  <td className={`${pClass} text-right font-mono font-bold whitespace-nowrap tabular-nums text-xs sm:text-[13px] ${vis.amount}`}>
                                    <div className="flex flex-col items-end">
                                      {isSecurities && activeTab === 'marketData' ? (
                                        <>
                                          <span className="tracking-tight">{safeFCur(runningTotal, adjustedNode.currency)}</span>
                                          {isForeignCurrency && !isCompactMode && (
                                              <span className="text-[10px] opacity-60 font-medium text-slate-500 tabular-nums">
                                                  ≈ {safeFCur(runningTotalBase, baseCurrency)}
                                              </span>
                                          )}
                                        </>
                                      ) : isSplit ? (
                                        <span className="tracking-tight">{item.splitFrom || 1} : {item.splitTo || 1}</span>
                                      ) : (
                                        <>
                                          <span className="tracking-tight">{prefix}{safeFCur(displayAmount, adjustedNode.currency)}</span>
                                          {isForeignCurrency && !isCompactMode && (
                                              <span className="text-[10px] opacity-60 font-medium text-slate-500 tabular-nums">
                                                  ≈ {safeFCur(displayAmount * usedRate, baseCurrency)}
                                              </span>
                                          )}
                                        </>
                                      )}
                                    </div>
                                  </td>
                                  
                                  <td className={`${pClass} text-center print-hide opacity-70 sm:opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap`}>
                                      {!item._isAutoValuation ? (
                                        <div className="inline-flex items-center gap-0.5">
                                          {!item._isBal && (
                                            <span
                                              className="inline-flex p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-500 dark:hover:text-blue-400 dark:hover:bg-blue-900/30 transition-colors cursor-pointer"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                const { id, _timestamp, ...rest } = item;
                                                setModalObj({
                                                  type: 'addBooking',
                                                  assetId: adjustedNode.id,
                                                  defaultType: item.type,
                                                  prefill: { ...rest, date: todayStr }
                                                });
                                              }}
                                              title={safeT(t, 'btnDuplicateBooking', 'Buchung duplizieren (heutiges Datum)')}
                                            >
                                              <Icon name="Copy" size={13}/>
                                            </span>
                                          )}
                                          <span 
                                             className="inline-flex p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-900/30 transition-colors cursor-pointer" 
                                             onClick={(e) => handleDeleteEntry(item, e)} 
                                             title={safeT(t, 'btnDelete', 'Löschen')}
                                          >
                                             <Icon name="Trash" size={13}/>
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="inline-flex p-1 rounded-md text-slate-300 dark:text-slate-700 cursor-not-allowed" title={safeT(t, 'titleSystemEntry', 'System-Eintrag (wird bei Bereinigung automatisch entfernt)')}>
                                           <Icon name="Lock" size={13}/>
                                        </span>
                                      )}
                                  </td>
                                </tr>
                              )})}
                            </React.Fragment>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                )}

                {/* Progressiver Nachlade-Balken bei großen Konten (> 60 Einträge) */}
                {remainingHiddenCount > 0 && (
                  <div className="print-hide px-3 py-2.5 bg-slate-50/90 dark:bg-slate-900/80 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      {renderedItems.length} / {sortedItems.length} {safeT(t, 'lblEntriesShown', 'Einträge angezeigt')}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVisibleRowLimit(prev => prev + 60)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer transition-colors"
                      >
                        +{Math.min(60, remainingHiddenCount)} {safeT(t, 'btnLoadMoreEntries', 'weitere laden')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleRowLimit(sortedItems.length)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400 font-semibold text-[11px] cursor-pointer transition-colors"
                      >
                        {safeT(t, 'btnShowAllEntries', 'Alle anzeigen')} ({sortedItems.length})
                      </button>
                    </div>
                  </div>
                )}

                {/* Kompakter einzeiliger Summen-Footer (rechnet immer über ALLE gefilterten Einträge) */}
                {sortedItems.length > 0 && (!isSecurities || activeTab === 'transactions') && (
                    <div className="sticky bottom-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-700 py-1.5 px-3 flex flex-wrap justify-between items-center gap-2 shadow-[0_-2px_6px_rgba(15,23,42,0.04)] z-20 print-hide">
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                            <span className="hidden sm:inline">{safeT(t, 'labelSumDisplayedEntries', 'Summe der angezeigten Einträge')}</span>
                            <span className="sm:hidden">{safeT(t, 'labelTotalShort', 'Total')}</span>
                            <span className="px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[10px]">
                              {totalBookingCount}
                            </span>
                        </div>
                        <div className="flex items-center gap-3 sm:gap-4 text-[11px] font-mono tabular-nums">
                            <span className={totalInRaw > 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400'}>
                                <span className="hidden md:inline font-sans text-[10px] font-semibold text-slate-400 mr-1">{safeT(t, 'labelInflows', 'Eingänge')}:</span>
                                +{safeFCur(totalInRaw, adjustedNode.currency)}
                            </span>
                            <span className={totalOutRaw > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-slate-400'}>
                                <span className="hidden md:inline font-sans text-[10px] font-semibold text-slate-400 mr-1">{safeT(t, 'labelOutflows', 'Ausgänge')}:</span>
                                -{safeFCur(totalOutRaw, adjustedNode.currency)}
                            </span>
                            <span className={`font-black border-l border-slate-200 dark:border-slate-700 pl-3 ${netFlowVal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                <span className="hidden md:inline font-sans text-[10px] font-semibold text-slate-400 mr-1">{safeT(t, 'labelNet', 'Netto')}:</span>
                                {netFlowVal >= 0 ? '+' : ''}{safeFCur(netFlowVal, adjustedNode.currency)}
                            </span>
                        </div>
                    </div>
                )}
              </div>
            </div>

          </div>
        );
      }

      return (
        <div className="p-6 h-full flex flex-col items-center justify-center bg-white dark:bg-slate-950 text-center relative">
          {renderFlyInDrawer()}
          <h2 className="text-xl font-bold mb-1.5">{safeT(t, 'viewTitle', 'Ansicht:')} {selectedNode?.name}</h2>
          <p className="text-xs text-gray-500 max-w-md">{safeT(t, 'selectAssetPrompt', 'Wähle auf der linken Seite ein Asset aus, um die detaillierten Buchungen zu sehen.')}</p>
        </div>
      );
    }

    return (
      <div className="h-full flex items-center justify-center bg-gray-50 dark:bg-slate-950 finspa-scrollbar overflow-auto relative">
        {renderFlyInDrawer()}
        <div className="text-center text-gray-400 p-4">
          <Icon name="PieChart" size={48} className="mx-auto mb-4 opacity-20 text-blue-500" />
          <h2 className="text-lg font-bold mb-1 text-gray-600 dark:text-gray-300">{safeT(t, 'welcomeTitle', 'Willkommen in FinBundle Pro')}</h2>
          <p className="text-xs">{safeT(t, 'welcomePrompt', 'Bitte wählen Sie links ein Element aus dem Baum oder öffnen Sie einen Report.')}</p>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full w-full flex flex-col overflow-hidden relative">
      {allowQuickAgent && !['ai', 'tradingAgent', 'liveEditor', 'datensicht'].includes(viewMode) && (
        <QuickAgentBar 
          data={data} 
          allAssets={allAssets}
          updateTreeData={updateTreeData} 
          showToast={showToast} 
          t={t} 
          selectedNode={selectedNode} 
          setSelectedNode={setSelectedNode}
          setActiveReport={setActiveReport}
          setViewMode={setViewMode}
          fCur={safeFCur}
          onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
          isPrivacyMode={isPrivacyMode}
          onTogglePrivacy={togglePrivacyMode}
          onQuickSyncActive={allowSecuritiesSync ? () => {
            if (selectedNode && selectedNode.type === 'asset' && ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(selectedNode.assetClass)) {
              syncLivePriceForAsset(applyAutoValuation(selectedNode));
            } else {
              navigate('liveEditor', null);
            }
          } : null}
        />
      )}
      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => setIsGlobalSearchOpen(false)}
        data={data}
        allAssets={allAssets}
        setSelectedNode={setSelectedNode}
        setActiveReport={setActiveReport}
        setViewMode={setViewMode}
        fCur={safeFCur}
        t={t}
      />
      <div className="flex-1 overflow-hidden relative">
        {renderMainView()}
      </div>
    </div>
  );
};

module.exports = EditorArea;