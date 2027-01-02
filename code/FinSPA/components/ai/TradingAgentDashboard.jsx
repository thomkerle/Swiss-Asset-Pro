/**
 * @file TradingAgentDashboard.jsx
 * @description FinBundle Pro Trading Agent (Cloud-KI + EODHD + Instituts-Gebührenlogik + Watchlist):
 * - Berücksichtigt bestehende Depotpositionen, Watchlist-Positionen (isWatchlist / 0 Stk.),
 *   externe Watchlist-Kandidaten sowie optional offene Marktvorschläge.
 * - Rechnet reale Instituts-Gebühren (Hausbank CHF 40+ vs. Online-Broker CHF 1–10, CH-Stempelsteuer,
 *   FX-Spread, Mindest-Ordervolumen) lokal und deterministisch nach.
 * - Läuft über Cloud-KI-Modelle (Gemini 3.8 / 4 / Helium, OpenAI GPT-6, Anthropic Claude 5.5) mit Privacy Shield.
 * - Expliziter, dauerhafter KI-Warnhinweis (keine Anlageberatung, nicht zwingend optimal) + Human-in-the-Loop.
 */

const React = require('react');
const { useState, useEffect, useMemo, useCallback } = React;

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
      const fileName = cleanTarget.split('/').pop();
      const keys = Object.keys(window.__FinSPAModules);
      const exactKey = keys.find(k => k === cleanTarget || k.endsWith('/' + cleanTarget));
      const matchKey = exactKey || keys.find(k => k.endsWith('/' + fileName) || k === fileName);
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

const rawIcon = safeRequire('../Icons.jsx') || safeRequire('./Icons.jsx');
const AssetLogo = safeRequire('../AssetLogo.jsx') || safeRequire('./AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;
const Icon = (typeof rawIcon === 'function' ? rawIcon : null) || (({ name, className, size }) => <span className={className} style={{ fontSize: size }}>[{name}]</span>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || safeRequire('../data/DataEngine.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['data/DataEngine.jsx']?.exports) || {};
const {
  getAllAssets = () => [],
  getAssetValueAtDate = () => 0,
  getAssetRawValueAtDate = () => 0,
  getAssetSharesAtDate = () => 0,
  getAssetPriceAtDate = () => 0,
  generateId = () => 'id_' + Math.random().toString(36).slice(2, 10)
} = DataEngine;

const loadModule = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  return safeRequire(relPath);
};

const JurisdictionRegistry = (typeof window !== 'undefined' && window.FinBundleJurisdictions)
  || loadModule('jurisdictions/JurisdictionRegistry.js', '../../jurisdictions/JurisdictionRegistry.js');
const TradingAgentI18nMod = loadModule('components/ai/tradingAgentI18n.js', './tradingAgentI18n.js') || {};
const AGENT_I18N = TradingAgentI18nMod.AGENT_I18N || { de: {}, en: {}, fr: {}, it: {} };
const detectPromptLanguage = TradingAgentI18nMod.detectPromptLanguage || ((_, fb) => fb || 'de');

const TradingAgentCostsMod = loadModule('components/ai/tradingAgentCosts.js', './tradingAgentCosts.js') || {};
const {
  TRADABLE_CLASSES = ['stock', 'fund', 'crypto', 'managed_fund'],
  READONLY_CLASSES = ['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'realestate', 'mortgage'],
  isDomesticSecurityForPack = () => false,
  resolveBankTradingProfile = () => ({}),
  calculateOrderCosts = () => ({ brokerage: 0, stampDuty: 0, fxCost: 0, totalCost: 0, feeDragPct: 0, roundTripBreakEvenPct: 0, belowMinOrder: false }),
  computeTechnicalsFromEod = () => null,
  extractJsonObject = () => null
} = TradingAgentCostsMod;

const WatchlistTargetModal = loadModule('components/ai/WatchlistTargetModal.jsx', './WatchlistTargetModal.jsx') || (() => null);
const collectCategoriesInBank = WatchlistTargetModal.collectCategoriesInBank || (() => []);
const findCategoryByIdRecursive = WatchlistTargetModal.findCategoryByIdRecursive || (() => null);

const FinBundleLogo = loadModule('components/FinBundleLogo.jsx', '../FinBundleLogo.jsx');
const TradingAgentLogo = ({ className = 'w-full h-full' }) => (
  FinBundleLogo
    ? <FinBundleLogo className={className} inverted={true} />
    : (
      <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`}>
        <circle cx="50" cy="50" r="44" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="5" fill="none" className="logo-pulse-circle" />
        <path d="M 28 62 L 42 72 L 68 42" stroke="#34d399" strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
        <path d="M 54 42 L 68 42 L 68 56" stroke="#34d399" strokeWidth="6.5" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
        <rect x="36" y="32" width="7.5" height="7.5" rx="2" fill="#34d399" className="logo-float-rect1" />
        <rect x="52" y="22" width="7.5" height="7.5" rx="2" fill="#6ee7b7" className="logo-float-rect2" />
      </svg>
    )
);

const WorkspaceHeader = safeRequire('../WorkspaceHeader.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['components/WorkspaceHeader.jsx']?.exports) || null;
const ProjectSecurityGuard = safeRequire('../../utils/ProjectSecurityGuard.js') || safeRequire('../utils/ProjectSecurityGuard.js') || (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null;
const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const TradingAgentDashboard = ({ data, fCur, t, setModalObj, setSelectedNode, setActiveReport, setViewMode, updateTreeData, showToast, isTreeVisible, setIsTreeVisible }) => {
  const lang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  const L = AGENT_I18N[lang] || AGENT_I18N.de;
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const activeJurisdiction = JurisdictionRegistry?.getActiveJurisdiction
    ? JurisdictionRegistry.getActiveJurisdiction(data?.settings)
    : null;
  const countryCode = activeJurisdiction?.code || data?.settings?.homeCountry || 'CH';
  const activeGuardInfo = JurisdictionRegistry?.getTradingGuardRules
    ? JurisdictionRegistry.getTradingGuardRules(activeJurisdiction, lang)
    : { id: 'estv_6m', minHoldingDays: 180, washSaleDays: 0, labelText: L.estvGuardLabel, promptText: '' };
  const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();

  const currentProjectSessionId = (typeof window !== 'undefined' && window.__finbundleProjectSessionId) || 'default';
  const savedHistoryList = Array.isArray(data?.tradingAgentHistory) ? data.tradingAgentHistory : [];
  const rawSessionCache = (typeof window !== 'undefined' && window.__finbundleTradingAgentCache) ? window.__finbundleTradingAgentCache : null;
  const sessionCache = (rawSessionCache && rawSessionCache.projectSessionId === currentProjectSessionId) ? rawSessionCache : null;
  const latestSavedRun = savedHistoryList[0] || null;

  const [activeSubTab, setActiveSubTab] = useState(() => sessionCache?.activeSubTab || 'analyzer');
  const storedInvestorProfile = data?.settings?.investorProfile || {};
  const mapHorizonYearsToKey = (yrs) => {
    const n = Number(yrs || 15);
    if (n <= 4) return 'short';
    if (n <= 10) return 'medium';
    return 'long';
  };
  const [mandate, setMandate] = useState(() => sessionCache?.mandate || data?.settings?.tradingAgentDefaults?.mandate || (storedInvestorProfile.strategyFocus === 'dividend' ? 'dividends' : 'optimize'));
  const [riskProfile, setRiskProfile] = useState(() => sessionCache?.riskProfile || storedInvestorProfile.riskProfile || data?.settings?.tradingAgentDefaults?.riskProfile || 'balanced');
  const [horizon, setHorizon] = useState(() => sessionCache?.horizon || mapHorizonYearsToKey(storedInvestorProfile.horizonYears));
  const [extraBudget, setExtraBudget] = useState(() => sessionCache?.extraBudget ?? '');
  const [maxFeeDragPct, setMaxFeeDragPct] = useState(() => Number(sessionCache?.maxFeeDragPct ?? data?.settings?.tradingAgentDefaults?.maxFeeDragPct ?? 1.25));
  const [estvGuard, setEstvGuard] = useState(() => sessionCache?.estvGuard !== undefined ? sessionCache.estvGuard : (data?.settings?.tradingAgentDefaults?.estvGuard !== false));
  const [includeWatchlist, setIncludeWatchlist] = useState(() => sessionCache?.includeWatchlist !== undefined ? sessionCache.includeWatchlist : true);
  const [allowOpenMarket, setAllowOpenMarket] = useState(() => sessionCache?.allowOpenMarket !== undefined ? sessionCache.allowOpenMarket : true);
  const [customDirective, setCustomDirective] = useState(() => sessionCache?.customDirective ?? '');
  const [geminiThinkingLevel, setGeminiThinkingLevel] = useState(() => sessionCache?.geminiThinkingLevel || 'MEDIUM');
  const isDisclaimerStored = Boolean(
    data?.settings?.tradingAgentDisclaimerAcceptedAt ||
    (typeof window !== 'undefined' && (() => { try { return localStorage.getItem('finbundle_ta_disclaimer_accepted') === '1'; } catch (e) { return false; } })())
  );
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(isDisclaimerStored);
  const [disclaimerExpanded, setDisclaimerExpanded] = useState(!isDisclaimerStored);

  useEffect(() => {
    const persisted = Boolean(
      data?.settings?.tradingAgentDisclaimerAcceptedAt ||
      (typeof window !== 'undefined' && (() => { try { return localStorage.getItem('finbundle_ta_disclaimer_accepted') === '1'; } catch (e) { return false; } })())
    );
    if (persisted) {
      setDisclaimerAccepted(true);
      setDisclaimerExpanded(false);
    }
  }, [data?.settings?.tradingAgentDisclaimerAcceptedAt]);

  const [newExtTicker, setNewExtTicker] = useState('');
  const [newExtName, setNewExtName] = useState('');
  const [newExtCurrency, setNewExtCurrency] = useState('USD');
  const [excludedWatchIds, setExcludedWatchIds] = useState(() => new Set());

  const [marketDataMap, setMarketDataMap] = useState(() => sessionCache?.marketDataMap || {});
  const [marketDataUpdatedAt, setMarketDataUpdatedAt] = useState(() => sessionCache?.marketDataUpdatedAt || null);
  const [isSyncingMarket, setIsSyncingMarket] = useState(false);
  const [syncProgressText, setSyncProgressText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeHistoryId, setActiveHistoryId] = useState(() => sessionCache?.activeHistoryId || latestSavedRun?.id || null);
  const [analysisResult, setAnalysisResult] = useState(() => sessionCache?.analysisResult || latestSavedRun?.analysisResult || null);
  const [analysisMeta, setAnalysisMeta] = useState(() => sessionCache?.analysisMeta || latestSavedRun?.analysisMeta || null);
  const [analysisError, setAnalysisError] = useState(null);
  const [simulatedCardIdx, setSimulatedCardIdx] = useState(null);
  const [watchlistPicker, setWatchlistPicker] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.__finbundleTradingAgentCache = {
      projectSessionId: currentProjectSessionId,
      activeSubTab, mandate, riskProfile, horizon, extraBudget, maxFeeDragPct,
      estvGuard, includeWatchlist, allowOpenMarket, customDirective, geminiThinkingLevel,
      marketDataMap, marketDataUpdatedAt, activeHistoryId, analysisResult, analysisMeta
    };
  }, [
    activeSubTab, mandate, riskProfile, horizon, extraBudget, maxFeeDragPct,
    estvGuard, includeWatchlist, allowOpenMarket, customDirective, geminiThinkingLevel,
    marketDataMap, marketDataUpdatedAt, activeHistoryId, analysisResult, analysisMeta
  ]);

  // Verfügbare Cloud-KI-Modelle (nur Cloud wie gewünscht)
  const cloudModels = useMemo(() => {
    const keys = data?.settings?.aiApiKeys || {};
    const list = [];
    if (keys.gemini) {
      [
        { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash (Cloud)', provider: 'gemini' },
        { id: 'gemini-helium', name: 'Gemini Helium (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-carbon', name: 'Gemini 4 Carbon (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-argon', name: 'Gemini 4 Argon (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen (Cloud)', provider: 'gemini' },
        { id: 'gemini-4-neon', name: 'Gemini 4 Neon (Cloud)', provider: 'gemini' },
        { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite (Cloud)', provider: 'gemini' }
      ].forEach(m => list.push(m));
    }
    if (keys.openai) {
      [
        { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol (Cloud)', provider: 'openai' },
        { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra (Cloud)', provider: 'openai' },
        { id: 'gpt-6-luna', name: 'GPT-6 Luna (Cloud)', provider: 'openai' },
        { id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra (Cloud)', provider: 'openai' }
      ].forEach(m => list.push(m));
    }
    if (keys.anthropic) {
      [
        { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6 (Cloud)', provider: 'anthropic' },
        { id: 'claude-opus-5-6', name: 'Claude Opus 5.6 (Cloud)', provider: 'anthropic' },
        { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5 (Cloud)', provider: 'anthropic' },
        { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5 (Cloud)', provider: 'anthropic' },
        { id: 'claude-opus-5-5', name: 'Claude Opus 5.5 (Cloud)', provider: 'anthropic' },
        { id: 'claude-fable-5-2', name: 'Claude Fable 5.2 (Cloud)', provider: 'anthropic' }
      ].forEach(m => list.push(m));
    }
    return list;
  }, [data?.settings?.aiApiKeys]);

  const [selectedModel, setSelectedModel] = useState(() => cloudModels[0]?.id || '');
  useEffect(() => {
    if (cloudModels.length > 0 && !cloudModels.some(m => m.id === selectedModel)) {
      setSelectedModel(cloudModels[0].id);
    }
  }, [cloudModels, selectedModel]);

  const activeModelObj = cloudModels.find(m => m.id === selectedModel) || null;
  const eodhdKey = data?.settings?.finApiKeys?.eodhd || '';

  // --- PORTFOLIO, INSTITUTE, WATCHLIST & EXTERNE KANDIDATEN ANALYSIEREN ---
  const portfolioSnapshot = useMemo(() => {
    const banks = (data?.banks || []).filter(b => !b.isArchived);
    const allAssetsFlat = getAllAssets(banks).filter(a => !a.isArchived);

    const institutes = [];
    const depotPositions = [];
    const treeWatchlistItems = [];
    let totalActiveNetWorth = 0;

    banks.forEach((bank, bIdx) => {
      const bankAssets = getAllAssets([bank]).filter(a => !a.isArchived);
      const profile = resolveBankTradingProfile(bank, baseCurrency, activeJurisdiction);
      const instCode = `INST_${bIdx + 1}`;
      const cashByCurrency = {};
      let cashTotalBase = 0;

      bankAssets.forEach(asset => {
        const valBase = asset.isWatchlist ? 0 : (getAssetValueAtDate(asset, todayStr, allAssetsFlat, baseCurrency) || 0);
        const valRaw = asset.isWatchlist ? 0 : (getAssetRawValueAtDate(asset, todayStr) || 0);
        if (!asset.isWatchlist && valBase > 0) totalActiveNetWorth += valBase;

        if (asset.assetClass === 'cash' && !asset.isWatchlist) {
          const cur = asset.currency || baseCurrency;
          cashByCurrency[cur] = (cashByCurrency[cur] || 0) + valRaw;
          cashTotalBase += valBase;
        }

        const isTradable = TRADABLE_CLASSES.includes(asset.assetClass);
        if (!isTradable) return;

        // Stückzahl & Einstand / letzte Kaufbuchung für Haltedauer berechnen
        let shares = 0;
        let buyCostRaw = 0;
        let lastBuyDate = null;
        const sortedB = [...(asset.bookings || [])]
          .filter(b => !b._isAutoValuation)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)));

        sortedB.forEach(b => {
          if (b.type === 'Split') {
            const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
            if (ratio > 0) shares *= ratio;
          } else if (['Kauf', 'Einzahlung'].includes(b.type)) {
            if (Number(b.shares) > 0) shares += Number(b.shares);
            buyCostRaw += Number(b.amount || 0);
            lastBuyDate = b.date;
          } else if (['Verkauf', 'Auszahlung'].includes(b.type)) {
            if (Number(b.shares) > 0 && shares > 0) {
              const ratioSold = Math.min(1, Number(b.shares) / shares);
              shares = Math.max(0, shares - Number(b.shares));
              buyCostRaw = Math.max(0, buyCostRaw * (1 - ratioSold));
            }
          }
        });

        const priceLocal = getAssetPriceAtDate(asset, todayStr) || Number(asset.price || 0);
        const holdingDays = lastBuyDate ? Math.floor((Date.now() - new Date(lastBuyDate).getTime()) / (1000 * 60 * 60 * 24)) : null;

        const entry = {
          id: asset.id,
          name: asset.name,
          ticker: (asset.ticker || '').trim().toUpperCase(),
          isin: (asset.isin || '').trim().toUpperCase(),
          assetClass: asset.assetClass,
          currency: asset.currency || baseCurrency,
          exchangeRate: Number(asset.exchangeRate || 1),
          bankId: bank.id,
          bankName: bank.name,
          instCode,
          shares: Number(shares.toFixed(6)),
          priceLocal: Number(priceLocal),
          valRaw: Number(valRaw.toFixed(2)),
          valBase: Number(valBase.toFixed(2)),
          avgBuyPrice: shares > 0 && buyCostRaw > 0 ? Number((buyCostRaw / shares).toFixed(2)) : null,
          unrealizedPct: buyCostRaw > 0 && valRaw > 0 ? Number((((valRaw - buyCostRaw) / buyCostRaw) * 100).toFixed(2)) : null,
          targetWeight: Number(asset.targetWeight || 0),
          ter: Number(asset.ter || 0),
          forwardYield: Number(asset.forwardYield || 0),
          payoutMonths: asset.payoutMonths || '',
          alertLow: asset.alertLow ? Number(asset.alertLow) : null,
          alertHigh: asset.alertHigh ? Number(asset.alertHigh) : null,
          tags: asset.tags || '',
          holdingDays,
          isWatchlist: Boolean(asset.isWatchlist),
          sourceKind: asset.isWatchlist ? 'watchlist' : (shares <= 0 && Math.abs(valBase) < 1 ? 'zero_shares' : 'depot')
        };

        if (entry.sourceKind === 'depot') {
          depotPositions.push(entry);
        } else {
          treeWatchlistItems.push(entry);
        }
      });

      institutes.push({
        bankId: bank.id,
        bankName: bank.name,
        instCode,
        profile,
        cashByCurrency,
        cashTotalBase: Number(cashTotalBase.toFixed(2))
      });
    });

    // Gewichtung % nachreichen
    depotPositions.forEach(p => {
      p.currentWeightPct = totalActiveNetWorth > 0 ? Number(((p.valBase / totalActiveNetWorth) * 100).toFixed(2)) : 0;
    });

    const externalWatchlistRaw = Array.isArray(data?.settings?.tradingAgentWatchlist)
      ? data.settings.tradingAgentWatchlist
      : [];

    // Strikte Deduplizierung: Titel, die bereits im Strukturbaum (Watchlist oder Depot) existieren, nicht doppelt anzeigen
    const existingTreeTickers = new Set(
      [...treeWatchlistItems, ...depotPositions]
        .map(it => String(it.ticker || '').trim().toUpperCase())
        .filter(Boolean)
    );
    const seenExtTickers = new Set();
    const externalWatchlist = externalWatchlistRaw.filter(ext => {
      const tk = String(ext?.ticker || '').trim().toUpperCase();
      if (!tk) return true;
      if (existingTreeTickers.has(tk) || seenExtTickers.has(tk)) return false;
      seenExtTickers.add(tk);
      return true;
    });

    const allWatchlistCandidates = [
      ...treeWatchlistItems,
      ...externalWatchlist.map(ext => ({
        id: ext.id,
        name: ext.name || ext.ticker,
        ticker: String(ext.ticker || '').trim().toUpperCase(),
        isin: ext.isin || '',
        assetClass: ext.assetClass || 'stock',
        currency: ext.currency || 'USD',
        exchangeRate: 1,
        bankId: null,
        bankName: null,
        instCode: null,
        shares: 0,
        priceLocal: 0,
        valRaw: 0,
        valBase: 0,
        targetWeight: 0,
        ter: 0,
        forwardYield: 0,
        payoutMonths: '',
        tags: ext.notes || '#Extern',
        holdingDays: null,
        isWatchlist: true,
        sourceKind: 'external'
      }))
    ];

    const tradableInstitutes = institutes.filter(i => i.profile.tradingAllowed);
    const cheapestBroker = [...tradableInstitutes].sort((a, b) => a.profile.minFee - b.profile.minFee)[0] || null;

    return {
      institutes,
      tradableInstitutes,
      cheapestBroker,
      depotPositions,
      treeWatchlistItems,
      externalWatchlist,
      allWatchlistCandidates,
      totalActiveNetWorth: Number(totalActiveNetWorth.toFixed(2))
    };
  }, [data?.banks, data?.settings?.tradingAgentWatchlist, baseCurrency, todayStr, activeJurisdiction]);

  // --- EODHD MARKTDATEN FÜR DEPOT + WATCHLIST + EXTERNE KANDIDATEN ABRUFEN ---
  const fetchEodhdMarketData = useCallback(async (extraTickers = []) => {
    if (!eodhdKey) {
      if (showToast) showToast(L.noEodhdWarn, 'warning');
      return {};
    }
    const tickersSet = new Set();
    portfolioSnapshot.depotPositions.forEach(p => { if (p.ticker) tickersSet.add(p.ticker); });
    if (includeWatchlist) {
      portfolioSnapshot.allWatchlistCandidates
        .filter(w => !excludedWatchIds.has(w.id) && w.ticker)
        .forEach(w => tickersSet.add(w.ticker));
    }
    extraTickers.forEach(tk => { if (tk) tickersSet.add(String(tk).trim().toUpperCase()); });

    const tickerList = Array.from(tickersSet);
    if (tickerList.length === 0) {
      if (showToast) showToast('Keine Ticker (z.B. O.US, NESN.SW, MSFT.US) zum Abrufen gefunden.', 'info');
      return {};
    }

    setIsSyncingMarket(true);
    const fromDate = new Date();
    fromDate.setFullYear(fromDate.getFullYear() - 1);
    const fromStr = fromDate.toISOString().split('T')[0];

    const nextMap = { ...marketDataMap };
    let okCount = 0;

    for (let i = 0; i < tickerList.length; i++) {
      const tk = tickerList[i];
      setSyncProgressText(`${i + 1}/${tickerList.length}: ${tk}`);
      try {
        const eodUrl = `https://eodhd.com/api/eod/${encodeURIComponent(tk)}?from=${fromStr}&api_token=${encodeURIComponent(eodhdKey)}&fmt=json`;
        const res = await fetch(eodUrl);
        if (res.ok) {
          const rows = await res.json();
          const tech = computeTechnicalsFromEod(rows);
          if (tech) {
            nextMap[tk] = { ...nextMap[tk], ...tech, ticker: tk, fetchedAt: new Date().toISOString() };
            okCount++;
          }
        }
        // Optional Fundamentals (falls EODHD-Plan unterstützt)
        try {
          const fundUrl = `https://eodhd.com/api/fundamentals/${encodeURIComponent(tk)}?api_token=${encodeURIComponent(eodhdKey)}&fmt=json&filter=General,Highlights`;
          const fRes = await fetch(fundUrl);
          if (fRes.ok) {
            const fJson = await fRes.json();
            const hl = fJson?.Highlights || {};
            const gen = fJson?.General || {};
            if (nextMap[tk]) {
              nextMap[tk] = {
                ...nextMap[tk],
                sector: gen.Sector || nextMap[tk].sector || '',
                peRatio: hl.PERatio ? Number(Number(hl.PERatio).toFixed(1)) : null,
                dividendYieldPct: hl.DividendYield ? Number((Number(hl.DividendYield) * 100).toFixed(2)) : null,
                marketCapB: hl.MarketCapitalization ? Number((Number(hl.MarketCapitalization) / 1e9).toFixed(1)) : null
              };
            }
          }
        } catch (fe) {}
      } catch (err) {
        console.warn(`[TradingAgent] EODHD Fehler für ${tk}:`, err);
      }
    }

    setMarketDataMap(nextMap);
    setMarketDataUpdatedAt(new Date());
    setIsSyncingMarket(false);
    setSyncProgressText('');
    if (showToast) showToast(`EODHD: ${okCount}/${tickerList.length} Titel (Depot & Watchlist) aktualisiert.`, okCount > 0 ? 'success' : 'warning');
    return nextMap;
  }, [eodhdKey, portfolioSnapshot, includeWatchlist, excludedWatchIds, marketDataMap, showToast, L.noEodhdWarn]);

  // --- EXTERNE WATCHLIST VERWALTEN (DUPLIKATFREI) ---
  const handleAddExternalCandidate = () => {
    const tk = newExtTicker.trim().toUpperCase();
    if (!tk) return;
    const current = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    const existsInTree = [...portfolioSnapshot.depotPositions, ...portfolioSnapshot.treeWatchlistItems]
      .some(x => String(x.ticker || '').trim().toUpperCase() === tk);
    if (existsInTree || current.some(x => String(x.ticker || '').trim().toUpperCase() === tk)) {
      if (showToast) showToast(`${tk} ${L.wlAlreadyTracked}`, 'info');
      return;
    }
    const nextItem = {
      id: 'ext_wl_' + generateId(),
      ticker: tk,
      name: newExtName.trim() || tk,
      currency: newExtCurrency || 'USD',
      assetClass: tk.includes('-USD.CC') ? 'crypto' : 'stock',
      addedAt: new Date().toISOString()
    };
    updateTreeData({
      settings: {
        ...(data.settings || {}),
        tradingAgentWatchlist: [...current, nextItem]
      }
    });
    setNewExtTicker('');
    setNewExtName('');
    if (showToast) showToast(`${tk} — ${L.addExternalBtn}`, 'success');
  };

  const handleRemoveExternalCandidate = (extId) => {
    const current = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    updateTreeData({
      settings: {
        ...(data.settings || {}),
        tradingAgentWatchlist: current.filter(x => x.id !== extId)
      }
    });
  };

  // Öffnet den Ziel-Auswahldialog, damit der Benutzer frei Bank & Kategorie für den Watchlist-Titel wählt
  const openWatchlistTargetPicker = (rec, openBookingAfter = false) => {
    const cleanTicker = String(rec.ticker || '').trim().toUpperCase();
    const cleanName = String(rec.assetName || rec.name || cleanTicker).trim();
    const currentExt = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    const cleanedExt = currentExt.filter(x => {
      const xTk = String(x?.ticker || '').trim().toUpperCase();
      if (rec.extId && x.id === rec.extId) return false;
      if (cleanTicker && xTk === cleanTicker) return false;
      return true;
    });

    const allTreeAssets = getAllAssets(data?.banks || []).filter(a => !a.isArchived);
    const existingAsset = cleanTicker
      ? allTreeAssets.find(a => String(a.ticker || '').trim().toUpperCase() === cleanTicker)
      : allTreeAssets.find(a => String(a.name || '').trim().toLowerCase() === cleanName.toLowerCase());

    if (existingAsset) {
      if (cleanedExt.length !== currentExt.length) {
        updateTreeData({
          settings: {
            ...(data.settings || {}),
            tradingAgentWatchlist: cleanedExt
          }
        });
      }
      if (openBookingAfter) {
        openBookingModalForAsset(existingAsset, rec);
      } else if (showToast) {
        showToast(`${existingAsset.name} (${cleanTicker || existingAsset.ticker || ''}) ${L.wlAlreadyTracked}`, 'info');
      }
      return;
    }

    const activeBanks = (data?.banks || []).filter(b => b && !b.isArchived);
    if (activeBanks.length === 0) {
      if (showToast) showToast(L.toastNoBank, 'warning');
      return;
    }

    const preferredBank =
      activeBanks.find(b => b.id === rec._resolvedBankId) ||
      activeBanks.find(b => rec.bankName && b.name === rec.bankName) ||
      activeBanks[0];

    const cats = collectCategoriesInBank(preferredBank);
    const preferredCat = cats.find(c => /watch|aktie|stock|depot|wertschr/i.test(c.name || '')) || cats[0];

    setWatchlistPicker({
      rec,
      openBookingAfter,
      bankId: preferredBank.id,
      categoryId: preferredCat ? preferredCat.id : '__NEW__',
      newCategoryName: 'Watchlist'
    });
  };

  // Legt den Watchlist-Titel in der vom Benutzer gewählten Bank & Kategorie an
  const handleConfirmWatchlistPicker = () => {
    if (!watchlistPicker) return;
    const { rec, openBookingAfter, bankId, categoryId, newCategoryName } = watchlistPicker;
    const cleanTicker = String(rec.ticker || '').trim().toUpperCase();
    const cleanName = String(rec.assetName || rec.name || cleanTicker).trim();
    const currentExt = Array.isArray(data?.settings?.tradingAgentWatchlist) ? data.settings.tradingAgentWatchlist : [];
    const cleanedExt = currentExt.filter(x => {
      const xTk = String(x?.ticker || '').trim().toUpperCase();
      if (rec.extId && x.id === rec.extId) return false;
      if (cleanTicker && xTk === cleanTicker) return false;
      return true;
    });

    const banksCopy = JSON.parse(JSON.stringify(data?.banks || []));
    const bankObj = banksCopy.find(b => b.id === bankId);
    if (!bankObj) {
      setWatchlistPicker(null);
      return;
    }
    if (!bankObj.children) bankObj.children = [];

    let targetCat = null;
    if (categoryId && categoryId !== '__NEW__') {
      targetCat = findCategoryByIdRecursive(bankObj.children, categoryId);
    }
    if (!targetCat) {
      const catTitle = String(newCategoryName || '').trim() || 'Watchlist';
      targetCat = { id: generateId(), name: catTitle, type: 'category', isArchived: false, children: [] };
      bankObj.children.push(targetCat);
    }
    if (!targetCat.children) targetCat.children = [];

    const newAsset = {
      id: generateId(),
      name: cleanName || cleanTicker,
      type: 'asset',
      assetClass: rec.assetClass || (cleanTicker.includes('-USD.CC') ? 'crypto' : 'stock'),
      currency: rec.currency || baseCurrency,
      exchangeRate: (rec.currency || baseCurrency) === baseCurrency ? 1 : (rec.currency === 'USD' ? 0.885 : (rec.currency === 'EUR' ? 0.935 : (rec.currency === 'GBP' ? 1.125 : 1))),
      ticker: cleanTicker,
      price: Number(rec.referencePrice || 0),
      isLiquid: false,
      isArchived: false,
      isWatchlist: true,
      tags: '#Watchlist #TradingAgent',
      balances: [],
      bookings: []
    };

    targetCat.children.push(newAsset);

    updateTreeData({
      banks: banksCopy,
      settings: {
        ...(data.settings || {}),
        tradingAgentWatchlist: cleanedExt
      }
    });

    setWatchlistPicker(null);
    if (showToast) showToast(`${newAsset.name} (${newAsset.ticker}) ${L.wlMovedToTree} (${bankObj.name} › ${targetCat.name})`, 'success');
    if (openBookingAfter) {
      openBookingModalForAsset(newAsset, rec);
    }
  };

  // --- CLOUD-KI-ANALYSE STARTEN (PRIVACY-SHIELDED + GEHÄRTETE CLOUD-APIs) ---
  const handleRunAnalysis = async () => {
    if (!disclaimerAccepted) {
      if (showToast) showToast(L.toastConfirmDisclaimer, 'warning');
      return;
    }
    if (!activeModelObj) {
      if (showToast) showToast(L.noCloudKeyTitle, 'error');
      return;
    }

    // Disclaimer-Zeitstempel speichern
    if (!data?.settings?.tradingAgentDisclaimerAcceptedAt && updateTreeData) {
      updateTreeData({
        settings: {
          ...(data.settings || {}),
          tradingAgentDisclaimerAcceptedAt: new Date().toISOString()
        }
      });
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setSimulatedCardIdx(null);

    try {
      // 1. Falls EODHD-Key vorhanden und noch keine Marktdaten im Cache, automatisch laden
      let activeMarketMap = marketDataMap;
      if (eodhdKey && Object.keys(marketDataMap).length === 0) {
        activeMarketMap = await fetchEodhdMarketData();
      }

      // 2. Anonymisierte Payload zusammenstellen (Privacy Shield: keine echten Banknamen, keine IBANs)
      const instCodeToBank = {};
      const anonymizedInstitutes = portfolioSnapshot.institutes.map(inst => {
        instCodeToBank[inst.instCode] = inst;
        return {
          instCode: inst.instCode,
          instituteType: inst.profile.instituteType,
          tradingAllowed: inst.profile.tradingAllowed,
          fees: {
            feeCurrency: inst.profile.feeCurrency,
            minFee: inst.profile.minFee,
            feePercent: inst.profile.feePercent,
            maxFee: inst.profile.maxFee,
            stampDutyCH: inst.profile.stampDutyCH,
            fxSpreadPercent: inst.profile.fxSpreadPercent,
            minOrderVolume: inst.profile.minOrderVolume
          },
          availableCashByCurrency: inst.cashByCurrency,
          availableCashTotalBase: inst.cashTotalBase
        };
      });

      const enrichItem = (item) => {
        const md = item.ticker ? activeMarketMap[item.ticker] : null;
        return {
          assetId: item.id,
          name: item.name,
          ticker: item.ticker || null,
          isin: item.isin || null,
          assetClass: item.assetClass,
          currency: item.currency,
          instCode: item.instCode,
          sourceKind: item.sourceKind,
          shares: item.shares,
          currentPrice: md?.lastPrice || item.priceLocal || null,
          valueInBase: item.valBase,
          currentWeightPct: item.currentWeightPct || 0,
          targetWeightPct: item.targetWeight || null,
          unrealizedPct: item.unrealizedPct,
          holdingDays: item.holdingDays,
          ter: item.ter || null,
          forwardYieldPct: md?.dividendYieldPct || item.forwardYield || null,
          payoutMonths: item.payoutMonths || null,
          alertLow: item.alertLow,
          alertHigh: item.alertHigh,
          marketIndicators: md ? {
            lastDate: md.lastDate,
            perf1M: md.perf1M,
            perf3M: md.perf3M,
            perf12M: md.perf12M,
            sma50: md.sma50,
            sma200: md.sma200,
            distSma200Pct: md.distSma200Pct,
            drawdownFrom52wHighPct: md.drawdownFromHighPct,
            rsi14: md.rsi14,
            volatilityPct: md.volatilityPct,
            peRatio: md.peRatio || null,
            sector: md.sector || null
          } : null
        };
      };

      const depotPayload = portfolioSnapshot.depotPositions.map(enrichItem);
      const watchlistPayload = includeWatchlist
        ? portfolioSnapshot.allWatchlistCandidates
            .filter(w => !excludedWatchIds.has(w.id))
            .map(enrichItem)
        : [];

      const targetRespLang = detectPromptLanguage(customDirective, lang);
      const langFullNameMap = { de: 'Deutsch (German)', en: 'English', fr: 'Français (French)', it: 'Italiano (Italian)' };
      const targetLangFull = langFullNameMap[targetRespLang] || 'Deutsch (German)';

      const mandateDescriptionsByLang = {
        de: {
          optimize: 'Portfolio-Optimierung & Rebalancing: Zielgewichte angleichen, Klumpenrisiken abbauen, TER senken, Cash-Drag minimieren.',
          max_return: 'Maximaler langfristiger Gewinn / Wachstum: Renditestarke Chancen im Depot, auf der Watchlist und ggf. im Markt identifizieren (explizit Risiken & Volatilität benennen!).',
          dividends: 'Dividenden- & Cashflow-Ausbau: Schwache Auszahlungsmonate schliessen, nachhaltige Dividendenrenditen inkl. Quellensteuer-Effizienz stärken.',
          watchlist_entry: 'Watchlist- & Neueinstiegs-Fokus: Primär die Titel aus der Watchlist / 0-Stück-Positionen / externen Kandidaten auf attraktive Einstiegschancen (Technik, Bewertung, Gebühren) prüfen.',
          defensive: 'Kapitalschutz & Risikoabbau: Volatilität senken, Liquiditätspuffer und bevorstehende Cash-Szenarien absichern.'
        },
        en: {
          optimize: 'Portfolio Optimization & Rebalancing: Align target weights, reduce concentration risks, lower TER, minimize cash drag.',
          max_return: 'Maximum Long-Term Return / Growth: Identify high-return opportunities across holdings, watchlist, and optionally open market (explicitly name risks & volatility!).',
          dividends: 'Dividend & Cashflow Growth: Fill weak payout months and strengthen sustainable dividend yields including withholding-tax efficiency.',
          watchlist_entry: 'Watchlist & New Entry Focus: Primarily evaluate watchlist, 0-share, and external candidates for attractive entry points (technicals, valuation, fees).',
          defensive: 'Capital Preservation & De-Risking: Reduce volatility and protect liquidity buffers and upcoming cash scenarios.'
        },
        fr: {
          optimize: 'Optimisation & rééquilibrage du portefeuille : aligner les poids cibles, réduire les concentrations, abaisser le TER et minimiser le cash-drag.',
          max_return: 'Rendement maximal à long terme / Croissance : identifier des opportunités porteuses dans le dépôt, la Watchlist et éventuellement le marché (mentionner explicitement risques & volatilité).',
          dividends: 'Développement dividendes & cashflow : combler les mois faibles et renforcer des rendements durables y compris l\'efficience fiscale.',
          watchlist_entry: 'Focus Watchlist & nouvelles entrées : évaluer prioritairement les titres de la Watchlist / 0 part / candidats externes pour des points d\'entrée attractifs.',
          defensive: 'Protection du capital & réduction du risque : abaisser la volatilité et sécuriser les réserves de liquidités.'
        },
        it: {
          optimize: 'Ottimizzazione & ribilanciamento portafoglio: allineare i pesi obiettivo, ridurre concentrazioni, abbassare il TER e minimizzare il cash drag.',
          max_return: 'Rendimento massimo / Crescita: identificare opportunità ad alto potenziale in portafoglio, Watchlist ed eventualmente sul mercato (esplicitando rischi e volatilità).',
          dividends: 'Crescita dividendi & cashflow: rafforzare i mesi deboli e rendimenti sostenibili inclusa l\'efficienza fiscale.',
          watchlist_entry: 'Focus Watchlist & nuovi ingressi: valutare prioritariamente i titoli in Watchlist / 0 quote / candidati esterni per punti d\'ingresso interessanti.',
          defensive: 'Protezione del capitale & riduzione del rischio: ridurre la volatilità e proteggere liquidità e scenari futuri.'
        }
      };

      const activeMandateMap = mandateDescriptionsByLang[targetRespLang] || mandateDescriptionsByLang.en;

      const buildLocalizedPrompt = () => {
        if (targetRespLang === 'en') {
          return {
            system: [
              'You are the FinBundle Trading Agent — a strictly fact-based, fee-aware portfolio, watchlist, and trading analyst for private investors (Switzerland / Europe).',
              'CRITICAL RULES:',
              '1. Strictly consider institution fee profiles (instCode)! For expensive house banks (e.g. minFee >= 40), DO NOT propose small trades with high fee drag (> ' + maxFeeDragPct + '%) — prefer low-fee "broker" institutions or recommend accumulating cash / waiting.',
              '2. Institutions with tradingAllowed=false (e.g. Pillar 3a, pension funds, real estate) are strictly READ-ONLY — never propose trades there.',
              '3. Explicitly consider BOTH existing "depotPositions" AND all securities in "watchlistCandidates" (watchlist, 0-share positions, external candidates — titles not yet held in the portfolio).',
              allowOpenMarket
                ? '4. Open market ideas are ALLOWED: You may additionally suggest 1–2 highly liquid, well-known securities (with valid EODHD tickers like VWRL.AS, NESN.SW, AAPL.US, MSFT.US) if they close a genuine portfolio gap (mark with sourceKind: "open_market").'
                : '4. Only propose securities listed in "depotPositions" or "watchlistCandidates".',
              estvGuard
                ? ('5. Local Tax Guard (' + countryCode + ') ACTIVE: ' + (JurisdictionRegistry?.getTradingGuardRules ? JurisdictionRegistry.getTradingGuardRules(activeJurisdiction, 'en').promptText : 'Warn on short-term tax implications.'))
                : '5. Local tax guard optionally disabled.',
              '6. NEVER invent prices for securities whose currentPrice is provided in JSON — use those exact figures. If no live quote exists for an open-market suggestion, set referencePrice to null.',
              '7. LANGUAGE RULE (STRICT): Write EVERY single human-readable text field in the JSON ("executiveSummary", "aiCautionNote", "strengths", "risks", "feeEfficiencyNotes", "rationale", "watchlistNote") EXCLUSIVELY in English. Never mix German into English output. Return ONLY a valid JSON object without any markdown prose outside the JSON.',
              '',
              'REQUIRED JSON SCHEMA:',
              '{',
              '  "executiveSummary": "Concise overall assessment (2-4 sentences) in English including fee & watchlist evaluation",',
              '  "aiCautionNote": "Short note on uncertainties / limits of this AI analysis in English",',
              '  "portfolioDiagnosis": {',
              '    "strengths": ["..."],',
              '    "risks": ["..."],',
              '    "feeEfficiencyNotes": ["..."]',
              '  },',
              '  "recommendations": [',
              '    {',
              '      "priority": 1,',
              '      "action": "BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD",',
              '      "sourceKind": "depot | watchlist | zero_shares | external | open_market",',
              '      "assetId": "Original assetId or null for open_market",',
              '      "ticker": "EODHD Ticker e.g. MSFT.US",',
              '      "assetName": "Security Name",',
              '      "assetClass": "stock | fund | crypto | managed_fund",',
              '      "currency": "CHF | USD | EUR | GBP",',
              '      "targetInstCode": "INST_1 or INST_2 (always an institution with tradingAllowed=true!)",',
              '      "orderVolumeBase": 5000,',
              '      "referencePrice": 442.5,',
              '      "confidence": "HIGH | MEDIUM | LOW",',
              '      "rationale": "Concrete, data-driven rationale in English referencing mandate, indicators, and institution choice",',
              '      "risks": "Specific risks and counterarguments in English",',
              '      "watchlistNote": "Why this watchlist/entry security is attractive now or should wait (in English, or empty)"',
              '    }',
              '  ]',
              '}'
            ].join('\n'),
            userPrefix: 'Analyze the following anonymized portfolio and watchlist snapshot and generate 3 to 6 prioritized, fee-aware action recommendations as strict JSON (all text strictly in English):',
            retryNote: 'Write all JSON text values independently, concisely, and strictly in English.'
          };
        }
        if (targetRespLang === 'fr') {
          return {
            system: [
              'Tu es le FinBundle Trading Agent — un analyste de portefeuille, de Watchlist et de trading strictement factuel et conscient des frais pour investisseurs privés (Suisse / Europe).',
              'RÈGLES IMPORTANTES :',
              '1. Prends impérativement en compte les profils de frais des établissements (instCode). Pour une banque coûteuse (minFee >= 40), ne propose PAS de petits ordres avec un impact frais > ' + maxFeeDragPct + '% — privilégie un courtier ("broker") ou recommande d\'attendre.',
              '2. Les établissements avec tradingAllowed=false (Pilier 3a, LPP, immobilier) sont en LECTURE SEULE.',
              '3. Analyse à la fois "depotPositions" ET tous les titres dans "watchlistCandidates".',
              allowOpenMarket
                ? '4. Suggestions de marché ouvert AUTORISÉES (1-2 titres liquides avec ticker EODHD valide, sourceKind: "open_market").'
                : '4. Propose uniquement des titres présents dans "depotPositions" ou "watchlistCandidates".',
              estvGuard
                ? ('5. Garde fiscale locale (' + countryCode + ') ACTIVE : ' + (JurisdictionRegistry?.getTradingGuardRules ? JurisdictionRegistry.getTradingGuardRules(activeJurisdiction, 'fr').promptText : 'Avertir des effets fiscaux court terme.'))
                : '5. Garde fiscale désactivée.',
              '6. N\'invente AUCUN cours si currentPrice est fourni. Sinon mets referencePrice à null.',
              '7. RÈGLE DE LANGUE (STRICTE) : Rédige TOUS les champs textuels du JSON EXCLUSIVEMENT en français (aucun mélange avec l\'allemand ou l\'anglais). Retourne UNIQUEMENT un objet JSON valide sans prose Markdown externe.',
              '',
              'SCHÉMA JSON ATTENDU : {"executiveSummary":"...","aiCautionNote":"...","portfolioDiagnosis":{"strengths":["..."],"risks":["..."],"feeEfficiencyNotes":["..."]},"recommendations":[{"priority":1,"action":"BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD","sourceKind":"depot | watchlist | zero_shares | external | open_market","assetId":null,"ticker":"MSFT.US","assetName":"...","assetClass":"stock | fund | crypto | managed_fund","currency":"CHF | USD | EUR | GBP","targetInstCode":"INST_1","orderVolumeBase":5000,"referencePrice":442.5,"confidence":"HIGH | MEDIUM | LOW","rationale":"...","risks":"...","watchlistNote":"..."}]}'
            ].join('\n'),
            userPrefix: 'Analyse le snapshot anonymisé suivant et génère 3 à 6 recommandations priorisées en JSON strict (tous les textes exclusivement en français) :',
            retryNote: 'Rédige tous les textes du JSON de manière concise et strictement en français.'
          };
        }
        if (targetRespLang === 'it') {
          return {
            system: [
              'Sei il FinBundle Trading Agent — un analista di portafoglio, Watchlist e trading rigorosamente basato sui dati e attento alle commissioni per investitori privati (Svizzera / Europa).',
              'REGOLE IMPORTANTI:',
              '1. Considera obbligatoriamente i profili commissioni degli istituti (instCode). Con banche costose (minFee >= 40), NON proporre piccoli ordini con impatto costi > ' + maxFeeDragPct + '% — preferisci un "broker" economico o attendi.',
              '2. Gli istituti con tradingAllowed=false (Pilastro 3a, CP, immobili) sono in SOLA LETTURA.',
              '3. Considera sia "depotPositions" sia tutti i titoli in "watchlistCandidates".',
              allowOpenMarket
                ? '4. Proposte di mercato aperto CONSENTITE (1-2 titoli liquidi con ticker EODHD valido, sourceKind: "open_market").'
                : '4. Proponi esclusivamente titoli presenti in "depotPositions" o "watchlistCandidates".',
              estvGuard
                ? ('5. Guardia fiscale locale (' + countryCode + ') ATTIVA: ' + (JurisdictionRegistry?.getTradingGuardRules ? JurisdictionRegistry.getTradingGuardRules(activeJurisdiction, 'it').promptText : 'Avvisa sugli effetti fiscali a breve termine.'))
                : '5. Guardia fiscale disattivata.',
              '6. NON inventare prezzi se currentPrice è presente nel JSON; altrimenti imposta referencePrice a null.',
              '7. REGOLA LINGUISTICA (RIGOROSA): Scrivi TUTTI i campi testuali del JSON ESCLUSIVAMENTE in italiano (senza mescolare tedesco o inglese). Restituisci SOLO un oggetto JSON valido senza testo Markdown esterno.',
              '',
              'SCHEMA JSON ATTESO: {"executiveSummary":"...","aiCautionNote":"...","portfolioDiagnosis":{"strengths":["..."],"risks":["..."],"feeEfficiencyNotes":["..."]},"recommendations":[{"priority":1,"action":"BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD","sourceKind":"depot | watchlist | zero_shares | external | open_market","assetId":null,"ticker":"MSFT.US","assetName":"...","assetClass":"stock | fund | crypto | managed_fund","currency":"CHF | USD | EUR | GBP","targetInstCode":"INST_1","orderVolumeBase":5000,"referencePrice":442.5,"confidence":"HIGH | MEDIUM | LOW","rationale":"...","risks":"...","watchlistNote":"..."}]}'
            ].join('\n'),
            userPrefix: 'Analizza il seguente snapshot anonimizzato di portafoglio e Watchlist e genera da 3 a 6 raccomandazioni prioritarie in JSON rigoroso (tutti i testi esclusivamente in italiano):',
            retryNote: 'Scrivi tutti i testi del JSON in modo conciso e rigorosamente in italiano.'
          };
        }
        return {
          system: [
            'Du bist der FinBundle Trading Agent — ein streng faktenbasierter, kostenbewusster Portfolio-, Watchlist- und Handelsanalyst für Privatanleger (Schweiz / Europa).',
            'WICHTIGE REGELN:',
            '1. Berücksichtige zwingend die Gebührenprofile der Institute (instCode)! Bei einer teuren Hausbank (z.B. minFee >= 40) schlage KEINE kleinen Trades mit hohem Gebühren-Drag (> ' + maxFeeDragPct + '%) vor — nutze bevorzugt Institute vom Typ "broker" mit kleiner Courtage oder empfiehl Cashflow-Aufstockung/Warten.',
            '2. Institute mit tradingAllowed=false (z.B. Säule 3a, Pensionskasse, Immobilien) sind strikt READ-ONLY — niemals dort Trades vorschlagen.',
            '3. Berücksichtige ausdrücklich SOWOHL die bestehenden Depotpositionen ALS AUCH alle Positionen in "watchlistCandidates" (Watchlist, 0-Stück-Positionen, externe Kandidaten — also Titel, die sich noch NICHT im Depot befinden)!',
            allowOpenMarket
              ? '4. Offene Marktvorschläge sind ERLAUBT: Du darfst zusätzlich 1-2 sehr liquide, bekannte Titel (mit korrektem EODHD-Ticker wie VWRL.AS, NESN.SW, AAPL.US, MSFT.US) vorschlagen, falls sie eine echte Lücke im Portfolio schliessen (markiere sie mit sourceKind: "open_market").'
              : '4. Schlage ausschliesslich Titel vor, die in "depotPositions" oder "watchlistCandidates" enthalten sind.',
            estvGuard
              ? ('5. Lokaler Steuer-Wächter (' + countryCode + ') AKTIV: ' + (JurisdictionRegistry?.getTradingGuardRules ? JurisdictionRegistry.getTradingGuardRules(activeJurisdiction, 'de').promptText : 'Berücksichtige lokale Steuerregeln beim Verkauf.'))
              : '5. Lokaler Steuer-Wächter optional deaktiviert.',
            '6. Erfinde KEINE Kurse für Titel, deren currentPrice im JSON angegeben ist — nutze exakt diese Werte. Wenn für einen offenen Marktvorschlag kein Live-Kurs vorliegt, setze referencePrice auf null.',
            '7. SPRACHREGEL (STRIKT): Schreibe SÄMTLICHE lesbaren Textfelder im JSON ("executiveSummary", "aiCautionNote", "strengths", "risks", "feeEfficiencyNotes", "rationale", "watchlistNote") AUSSCHLIESSLICH auf Deutsch (kein Englisch-Mix!). Nur die technischen Enum-Schlüssel (action, sourceKind, confidence, assetClass) bleiben im Schema-Format. Gib AUSSCHLIESSLICH ein valides JSON-Objekt ohne Markdown-Prosa ausserhalb des JSON zurück.',
            '',
            'ERWARTETES JSON-SCHEMA:',
            '{',
            '  "executiveSummary": "Kompakte Gesamteinschätzung auf Deutsch (2-4 Sätze) inkl. Gebühren- & Watchlist-Beurteilung",',
            '  "aiCautionNote": "Kurzer Hinweis auf Unsicherheiten / Grenzen dieser KI-Analyse auf Deutsch",',
            '  "portfolioDiagnosis": {',
            '    "strengths": ["..."],',
            '    "risks": ["..."],',
            '    "feeEfficiencyNotes": ["..."]',
            '  },',
            '  "recommendations": [',
            '    {',
            '      "priority": 1,',
            '      "action": "BUY | SELL | ADD | TRIM | WATCH_ENTRY | HOLD",',
            '      "sourceKind": "depot | watchlist | zero_shares | external | open_market",',
            '      "assetId": "Original assetId oder null bei open_market",',
            '      "ticker": "EODHD Ticker z.B. MSFT.US",',
            '      "assetName": "Name des Wertpapiers",',
            '      "assetClass": "stock | fund | crypto | managed_fund",',
            '      "currency": "CHF | USD | EUR | GBP",',
            '      "targetInstCode": "INST_1 oder INST_2 (immer ein Institut mit tradingAllowed=true!)",',
            '      "orderVolumeBase": 5000,',
            '      "referencePrice": 442.5,',
            '      "confidence": "HIGH | MEDIUM | LOW",',
            '      "rationale": "Konkrete, zahlenbasierte Begründung auf Deutsch inkl. Bezug zu Mandat, Indikatoren und Institutswahl",',
            '      "risks": "Spezifische Risiken und Gegenargumente auf Deutsch",',
            '      "watchlistNote": "Warum dieser Watchlist-/Neueinstiegs-Titel jetzt interessant oder noch abzuwarten ist (auf Deutsch, oder leer)"',
            '    }',
            '  ]',
            '}'
          ].join('\n'),
          userPrefix: 'Analysiere den folgenden anonymisierten Portfolio- und Watchlist-Snapshot und erstelle 3 bis 6 priorisierte, kostenbewusste Handlungsempfehlungen als striktes JSON (alle Texte ausschliesslich auf Deutsch):',
          retryNote: 'Formuliere alle Texte im JSON vollständig eigenständig, kompakt und strikt auf Deutsch.'
        };
      };

      const localizedPromptPack = buildLocalizedPrompt();
      const systemPrompt = localizedPromptPack.system;

      const userPayload = {
        date: todayStr,
        responseLanguage: targetLangFull,
        homeCountry: countryCode,
        baseCurrency,
        mandate: { id: mandate, description: activeMandateMap[mandate] || mandate },
        riskProfile,
        horizon,
        investorProfile: {
          strategyFocus: storedInvestorProfile.strategyFocus || 'balanced',
          horizonYears: Number(storedInvestorProfile.horizonYears) || 15,
          targetCashPct: Number(storedInvestorProfile.targetCashPct ?? 10),
          experienceLevel: storedInvestorProfile.experienceLevel || 'intermediate'
        },
        additionalCashBudgetBase: Number(extraBudget || 0),
        maxAllowedFeeDragPct: Number(maxFeeDragPct || 1.25),
        estvHoldingGuardActive: estvGuard,
        customUserDirective: (() => {
          const rawDir = customDirective.trim();
          if (!rawDir) return null;
          if (ProjectSecurityGuard && typeof ProjectSecurityGuard.sanitizeUserPrompt === 'function') {
            const check = ProjectSecurityGuard.sanitizeUserPrompt(rawDir, 1200);
            if (check.blocked && showToast) {
              showToast(`${safeT(t, 'msgSecPromptSanitized', 'Sicherheitsfilter: Verdächtige Anweisung bereinigt')} (${check.warning})`, 'warning');
            }
            return check.safeText || null;
          }
          return rawDir;
        })(),
        totalPortfolioValueBase: portfolioSnapshot.totalActiveNetWorth,
        upcomingScenarios: (data?.scenarios || []).map(s => ({ date: s.date, impact: Number(s.impact || 0) })),
        institutes: anonymizedInstitutes,
        depotPositions: depotPayload,
        watchlistCandidates: watchlistPayload
      };

      const userPromptStr = `${localizedPromptPack.userPrefix}\n\n${JSON.stringify(userPayload, null, 2)}`;
      const apiKeys = data?.settings?.aiApiKeys || {};

      let rawResponseText = '';
      let usedModelLabel = selectedModel;

      if (activeModelObj.provider === 'openai') {
        const oaiTiers = /^gpt-4(?!\.5)/i.test(String(selectedModel || '')) ? [16384, 8192] : [128000, 65536, 32768, 16384];
        let resp = null;
        for (let ti = 0; ti < oaiTiers.length; ti++) {
          const openaiBody = {
            model: selectedModel,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPromptStr }
            ],
            max_completion_tokens: oaiTiers[ti]
          };
          resp = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKeys.openai}` },
            body: JSON.stringify(openaiBody)
          });
          if (resp.status !== 400 || ti === oaiTiers.length - 1) break;
        }
        if (!resp.ok) {
          const e = await resp.json().catch(() => ({}));
          throw new Error(`OpenAI API: ${e.error?.message || resp.statusText}`);
        }
        const j = await resp.json();
        const c = j.choices?.[0]?.message?.content;
        rawResponseText = Array.isArray(c) ? c.map(p => p.text || '').join('\n') : (c || '');
        usedModelLabel = j.model || selectedModel;

      } else if (activeModelObj.provider === 'anthropic') {
        const claudeTiers = /claude-3/i.test(String(selectedModel || '')) ? [16384, 8192] : [64000, 32000, 16384, 8192];
        let resp = null;
        for (let ti = 0; ti < claudeTiers.length; ti++) {
          resp = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': apiKeys.anthropic,
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
              model: selectedModel,
              system: systemPrompt,
              messages: [{ role: 'user', content: userPromptStr }],
              max_tokens: claudeTiers[ti]
            })
          });
          if (resp.status !== 400 || ti === claudeTiers.length - 1) break;
        }
        if (!resp.ok) {
          const e = await resp.json().catch(() => ({}));
          throw new Error(`Anthropic API: ${e.error?.message || resp.statusText}`);
        }
        const j = await resp.json();
        rawResponseText = Array.isArray(j.content)
          ? j.content.filter(b => b && b.type === 'text').map(b => b.text).join('\n')
          : '';

      } else if (activeModelObj.provider === 'gemini') {
        const callGeminiOnce = async (modelId, textPrompt, level, extraCfg = {}) => {
          const postOnce = async (genCfg, contToken = null) => {
            const body = {
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: textPrompt }] }],
              generationConfig: genCfg
            };
            if (contToken) body.continuationToken = contToken;
            return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKeys.gemini}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
          };

          const gemTiers = /carbon/i.test(String(modelId || '')) ? [32768, 16384] : [65536, 32768, 16384];
          let activeCfg = { maxOutputTokens: gemTiers[0], thinkingConfig: { thinkingLevel: level }, ...extraCfg };
          let resp = await postOnce(activeCfg);
          if (resp.status === 400 && Object.keys(extraCfg).length > 0) {
            activeCfg = { maxOutputTokens: gemTiers[0], thinkingConfig: { thinkingLevel: level } };
            resp = await postOnce(activeCfg);
          }
          for (let ti = 1; ti < gemTiers.length && resp.status === 400; ti++) {
            activeCfg = { maxOutputTokens: gemTiers[ti], thinkingConfig: { thinkingLevel: level } };
            resp = await postOnce(activeCfg);
          }
          if (resp.status === 400) {
            activeCfg = { maxOutputTokens: gemTiers[gemTiers.length - 1] };
            resp = await postOnce(activeCfg);
          }
          if (!resp.ok) {
            const e = await resp.json().catch(() => ({}));
            throw new Error(`Google Gemini API (${modelId}): ${e.error?.message || resp.statusText}`);
          }

          let j = await resp.json();
          let cand = j.candidates?.[0];
          let reason = cand?.finishReason || j.promptFeedback?.blockReason || '';
          const partsOut = [];
          const collect = (cObj) => {
            (cObj?.content?.parts || [])
              .filter(p => !p.thought && typeof p.text === 'string' && p.text.trim())
              .forEach(p => partsOut.push(p.text));
          };
          collect(cand);

          let contToken = cand?.continuationToken || cand?.continuation_token || j.continuationToken || null;
          let hops = 0;
          while (reason === 'CONTINUATION' && contToken && hops < 5) {
            hops++;
            const nr = await postOnce(activeCfg, contToken);
            if (!nr.ok) break;
            j = await nr.json();
            cand = j.candidates?.[0];
            reason = cand?.finishReason || j.promptFeedback?.blockReason || '';
            collect(cand);
            contToken = cand?.continuationToken || cand?.continuation_token || j.continuationToken || null;
          }
          return { text: partsOut.join('\n'), finishReason: reason, level: activeCfg.thinkingConfig?.thinkingLevel || level };
        };

        let attempt = await callGeminiOnce(selectedModel, userPromptStr, geminiThinkingLevel);
        usedModelLabel = `${selectedModel} (${attempt.level})`;

        if (!attempt.text.trim() && ['RECITATION', 'MAX_TOKENS', 'OTHER', 'STOP', ''].includes(attempt.finishReason)) {
          const retryLevel = attempt.finishReason === 'MAX_TOKENS' ? 'LOW' : (geminiThinkingLevel === 'HIGH' ? 'MEDIUM' : 'LOW');
          const retryPrompt = `${userPromptStr}\n\n[Directive ${Date.now().toString(36)}]: ${localizedPromptPack.retryNote}`;
          const retryAtt = await callGeminiOnce(selectedModel, retryPrompt, retryLevel, { seed: Math.floor(Math.random() * 2147483640) + 1, topP: 0.95 });
          if (retryAtt.text.trim()) {
            attempt = retryAtt;
            usedModelLabel = `${selectedModel} (${retryAtt.level}, Retry)`;
          } else if (selectedModel !== 'gemini-3.8-flash') {
            const fbAtt = await callGeminiOnce('gemini-3.8-flash', retryPrompt, 'MEDIUM');
            if (fbAtt.text.trim()) {
              attempt = fbAtt;
              usedModelLabel = `gemini-3.8-flash (Fallback ← ${selectedModel}: ${retryAtt.finishReason || attempt.finishReason})`;
            }
          }
        }
        if (!attempt.text.trim()) {
          throw new Error(`Google Gemini API (${selectedModel}): Leere Antwort (${attempt.finishReason || 'UNKNOWN'})`);
        }
        rawResponseText = attempt.text;
      }

      const rawParsed = extractJsonObject(rawResponseText);
      if (!rawParsed || !Array.isArray(rawParsed.recommendations)) {
        throw new Error(L.errInvalidJson);
      }

      // 2b. Lokaler Security-Shield: Prüfe & bereinige KI-Trading-Empfehlungen gegen Schadcode / XSS / Prompt-Injection
      const secAudit = (ProjectSecurityGuard && typeof ProjectSecurityGuard.scanAndSanitizeTradingResponse === 'function')
        ? ProjectSecurityGuard.scanAndSanitizeTradingResponse(rawParsed)
        : { sanitized: rawParsed, blockedCount: 0, warningCount: 0, findings: [], status: 'clean' };
      const parsed = secAudit.sanitized || rawParsed;
      if (secAudit.blockedCount > 0 && showToast) {
        showToast(
          `${safeT(t, 'msgSecTradingBlocked', 'Security-Shield: Verdächtiger Code in KI-Empfehlungen blockiert & bereinigt')} (${secAudit.blockedCount})`,
          'warning'
        );
      }

      // 3. Lokale deterministische Kosten-, Instituts- & ESTV-Gegenprüfung + De-Anonymisierung
      const allKnownItems = [...portfolioSnapshot.depotPositions, ...portfolioSnapshot.allWatchlistCandidates];
      const verifiedRecs = parsed.recommendations.map((rec, idx) => {
        const matchedInst = instCodeToBank[rec.targetInstCode]
          || portfolioSnapshot.cheapestBroker
          || portfolioSnapshot.tradableInstitutes[0]
          || portfolioSnapshot.institutes[0];

        const matchedAsset = allKnownItems.find(a =>
          (rec.assetId && a.id === rec.assetId) ||
          (rec.ticker && a.ticker && a.ticker === String(rec.ticker).toUpperCase())
        ) || null;

        const cleanTicker = String(rec.ticker || matchedAsset?.ticker || '').trim().toUpperCase();
        const cur = rec.currency || matchedAsset?.currency || baseCurrency;
        const isSellActionEarly = ['SELL', 'TRIM'].includes(String(rec.action || '').toUpperCase());
        const isDomestic = isDomesticSecurityForPack(activeJurisdiction, cleanTicker, cur, matchedAsset?.isin);
        const instHasCurCash = matchedInst && Number(matchedInst.cashByCurrency?.[cur] || 0) >= 100;
        const needsFx = cur !== baseCurrency && !instHasCurCash;
        const orderVolBase = Math.max(0, Number(rec.orderVolumeBase || 0));

        const costs = matchedInst
          ? calculateOrderCosts(matchedInst.profile, orderVolBase, isDomestic, needsFx, activeJurisdiction, !isSellActionEarly)
          : { brokerage: 0, stampDuty: 0, fxCost: 0, totalCost: 0, feeDragPct: 0, roundTripBreakEvenPct: 0, belowMinOrder: false };

        // Prüfen, ob ein vorhandener Broker signifikant günstiger wäre
        let cheaperAlternative = null;
        if (matchedInst && portfolioSnapshot.cheapestBroker && portfolioSnapshot.cheapestBroker.bankId !== matchedInst.bankId && orderVolBase > 0) {
          const brokerHasCurCash = Number(portfolioSnapshot.cheapestBroker.cashByCurrency?.[cur] || 0) >= 100;
          const brokerCosts = calculateOrderCosts(portfolioSnapshot.cheapestBroker.profile, orderVolBase, isDomestic, cur !== baseCurrency && !brokerHasCurCash, activeJurisdiction, !isSellActionEarly);
          if (costs.totalCost - brokerCosts.totalCost >= 10) {
            cheaperAlternative = {
              bankName: portfolioSnapshot.cheapestBroker.bankName,
              totalCost: brokerCosts.totalCost,
              feeDragPct: brokerCosts.feeDragPct,
              saving: Number((costs.totalCost - brokerCosts.totalCost).toFixed(2))
            };
          }
        }

        const respL = AGENT_I18N[targetRespLang] || L;
        const guardrails = [];
        if (costs.feeDragPct > Number(maxFeeDragPct || 1.25)) {
          guardrails.push({ severity: 'high', text: respL.guardHighDrag.replace('{drag}', costs.feeDragPct).replace('{limit}', maxFeeDragPct) });
        }
        if (costs.belowMinOrder && matchedInst) {
          guardrails.push({ severity: 'medium', text: respL.guardBelowMin.replace('{min}', matchedInst.profile.minOrderVolume).replace('{cur}', baseCurrency) });
        }
        const isSellAction = ['SELL', 'TRIM'].includes(String(rec.action || '').toUpperCase());
        const minHoldDays = Number(activeGuardInfo?.minHoldingDays || 0);
        if (estvGuard && isSellAction && minHoldDays > 0 && matchedAsset?.holdingDays !== null && matchedAsset?.holdingDays !== undefined && matchedAsset.holdingDays < minHoldDays) {
          const guardTxt = countryCode === 'CH'
            ? respL.guardEstv.replace('{days}', matchedAsset.holdingDays)
            : `${activeGuardInfo.labelText}: ${matchedAsset.holdingDays}d (< ${minHoldDays}d)`;
          guardrails.push({ severity: 'high', text: guardTxt });
        }
        if (needsFx) {
          guardrails.push({ severity: 'info', text: respL.guardFx.replace('{base}', baseCurrency).replace('{cur}', cur) });
        }

        const liveMd = cleanTicker ? activeMarketMap[cleanTicker] : null;
        const refPrice = Number(liveMd?.lastPrice || rec.referencePrice || matchedAsset?.priceLocal || 0);
        const fxRate = cur === baseCurrency ? 1 : (matchedAsset?.exchangeRate || (cur === 'USD' ? 0.885 : (cur === 'EUR' ? 0.935 : (cur === 'GBP' ? 1.125 : 1))));
        const estShares = refPrice > 0 && orderVolBase > 0 ? Number(((orderVolBase / fxRate) / refPrice).toFixed(4)) : null;

        // De-Anonymisiere eventuelle INST_x Referenzen im Text
        const deAnon = (str) => {
          let out = String(str || '');
          Object.entries(instCodeToBank).forEach(([code, inst]) => {
            out = out.split(code).join(inst.bankName);
          });
          return out;
        };

        return {
          ...rec,
          _idx: idx,
          ticker: cleanTicker,
          currency: cur,
          sourceKind: matchedAsset ? matchedAsset.sourceKind : (rec.sourceKind || 'open_market'),
          _matchedAsset: matchedAsset,
          _resolvedBankId: matchedInst?.bankId || null,
          _resolvedBankName: matchedInst?.bankName || L.unassignedInst,
          _resolvedInstType: matchedInst?.profile?.instituteType || 'bank',
          _resolvedCashBase: matchedInst?.cashTotalBase || 0,
          referencePrice: refPrice,
          _fxRate: fxRate,
          _estShares: estShares,
          _costs: costs,
          _cheaperAlternative: cheaperAlternative,
          _guardrails: guardrails,
          rationale: deAnon(rec.rationale),
          risks: deAnon(rec.risks),
          watchlistNote: deAnon(rec.watchlistNote)
        };
      });

      const deAnonGlobal = (str) => {
        let out = String(str || '');
        Object.entries(instCodeToBank).forEach(([code, inst]) => {
          out = out.split(code).join(inst.bankName);
        });
        return out;
      };

      const finalResultObj = {
        executiveSummary: deAnonGlobal(parsed.executiveSummary || ''),
        aiCautionNote: deAnonGlobal(parsed.aiCautionNote || ''),
        portfolioDiagnosis: {
          strengths: (parsed.portfolioDiagnosis?.strengths || []).map(deAnonGlobal),
          risks: (parsed.portfolioDiagnosis?.risks || []).map(deAnonGlobal),
          feeEfficiencyNotes: (parsed.portfolioDiagnosis?.feeEfficiencyNotes || []).map(deAnonGlobal)
        },
        recommendations: verifiedRecs,
        _securityAudit: {
          status: secAudit.status,
          blockedCount: secAudit.blockedCount,
          warningCount: secAudit.warningCount || 0,
          findings: secAudit.findings || []
        }
      };
      const finalMetaObj = {
        model: usedModelLabel,
        date: todayStr,
        timestamp: new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }),
        mandate,
        riskProfile,
        depotCount: depotPayload.length,
        watchlistCount: watchlistPayload.length
      };
      const histId = 'tah_' + generateId();
      const historyEntry = {
        id: histId,
        createdAt: new Date().toISOString(),
        date: todayStr,
        timestamp: finalMetaObj.timestamp,
        model: usedModelLabel,
        mandate,
        riskProfile,
        depotCount: depotPayload.length,
        watchlistCount: watchlistPayload.length,
        analysisResult: finalResultObj,
        analysisMeta: finalMetaObj
      };
      setActiveHistoryId(histId);
      setAnalysisResult(finalResultObj);
      setAnalysisMeta(finalMetaObj);
      if (typeof updateTreeData === 'function') {
        const prevHist = Array.isArray(data?.tradingAgentHistory) ? data.tradingAgentHistory : [];
        updateTreeData({ tradingAgentHistory: [historyEntry, ...prevHist].slice(0, 20) });
      }

    } catch (err) {
      console.error('[TradingAgent] Fehler:', err);
      setAnalysisError(err.message || L.errUnknownAi);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSelectHistoryEntry = (entry) => {
    if (!entry) return;
    setActiveHistoryId(entry.id);
    const histRes = entry.analysisResult || null;
    if (histRes && ProjectSecurityGuard && typeof ProjectSecurityGuard.scanAndSanitizeTradingResponse === 'function') {
      const recheck = ProjectSecurityGuard.scanAndSanitizeTradingResponse(histRes);
      setAnalysisResult({ ...(recheck.sanitized || histRes), _securityAudit: { status: recheck.status, blockedCount: recheck.blockedCount, findings: recheck.findings } });
    } else {
      setAnalysisResult(histRes);
    }
    setAnalysisMeta(entry.analysisMeta || null);
    setSimulatedCardIdx(null);
  };

  const handleDeleteHistoryEntry = (entryId, e) => {
    if (e) e.stopPropagation();
    const prevHist = Array.isArray(data?.tradingAgentHistory) ? data.tradingAgentHistory : [];
    const nextHist = prevHist.filter(h => h.id !== entryId);
    if (typeof updateTreeData === 'function') updateTreeData({ tradingAgentHistory: nextHist });
    if (activeHistoryId === entryId) {
      const nextActive = nextHist[0] || null;
      setActiveHistoryId(nextActive?.id || null);
      setAnalysisResult(nextActive?.analysisResult || null);
      setAnalysisMeta(nextActive?.analysisMeta || null);
    }
  };

  const handleClearAllHistory = () => {
    if (!window.confirm(L.historyConfirmClear)) return;
    if (typeof updateTreeData === 'function') updateTreeData({ tradingAgentHistory: [] });
    setActiveHistoryId(null);
    setAnalysisResult(null);
    setAnalysisMeta(null);
    if (typeof window !== 'undefined' && window.__finbundleTradingAgentCache) {
      window.__finbundleTradingAgentCache.analysisResult = null;
      window.__finbundleTradingAgentCache.analysisMeta = null;
      window.__finbundleTradingAgentCache.activeHistoryId = null;
    }
    if (showToast) showToast(L.historyClearedToast, 'info');
  };

  // --- PAPER-TRADING LOG ---
  const paperLog = Array.isArray(data?.tradingAgentLog) ? data.tradingAgentLog : [];

  const handleSaveToPaperLog = (rec) => {
    const entry = {
      id: 'paper_' + generateId(),
      createdAt: new Date().toISOString(),
      date: todayStr,
      action: rec.action,
      sourceKind: rec.sourceKind,
      ticker: rec.ticker,
      assetName: rec.assetName,
      currency: rec.currency,
      bankName: rec._resolvedBankName,
      orderVolumeBase: Number(rec.orderVolumeBase || 0),
      entryPrice: Number(rec.referencePrice || 0),
      estShares: rec._estShares,
      estimatedFeesBase: rec._costs?.totalCost || 0,
      feeDragPct: rec._costs?.feeDragPct || 0,
      mandate,
      modelUsed: analysisMeta?.model || selectedModel,
      rationale: rec.rationale
    };
    updateTreeData({ tradingAgentLog: [entry, ...paperLog] });
    if (showToast) showToast(L.toastPaperSaved.replace('{name}', rec.assetName), 'success');
  };

  const handleDeletePaperLog = (id) => {
    updateTreeData({ tradingAgentLog: paperLog.filter(p => p.id !== id) });
  };

  const handleUpdatePaperLogShares = (id, rawShares) => {
    const parsed = rawShares === '' ? '' : Number(String(rawShares).replace(',', '.'));
    const updated = paperLog.map(entry => {
      if (entry.id !== id) return entry;
      const validShares = parsed !== '' && isFinite(parsed) && parsed >= 0 ? parsed : '';
      return { ...entry, estShares: validShares };
    });
    updateTreeData({ tradingAgentLog: updated });
  };

  const openBookingModalForAsset = (asset, recOrEntry) => {
    const isSell = ['SELL', 'TRIM'].includes(String(recOrEntry.action || '').toUpperCase());
    const txType = isSell ? 'Verkauf' : 'Kauf';
    const tk = String(recOrEntry.ticker || asset.ticker || '').trim().toUpperCase();
    const fx = Number(recOrEntry._fxRate || asset.exchangeRate || 1) || 1;
    const livePx = tk ? Number(marketDataMap[tk]?.lastPrice || 0) : 0;
    const priceAsset = Number(recOrEntry.referencePrice || livePx || recOrEntry.entryPrice || asset.priceLocal || asset.price || 0);
    const sharesNum = Number(recOrEntry._estShares || recOrEntry.estShares || 0) || (priceAsset > 0 && Number(recOrEntry.orderVolumeBase || 0) > 0 ? Number(((Number(recOrEntry.orderVolumeBase) / fx) / priceAsset).toFixed(4)) : 0);
    const courtageAsset = fx > 0 ? Number((((recOrEntry._costs?.brokerage ?? recOrEntry.estimatedFeesBase) || 0) / fx).toFixed(2)) : 0;
    const stampAsset = fx > 0 ? Number(((recOrEntry._costs?.stampDuty || 0) / fx).toFixed(2)) : 0;
    const tradeValAsset = sharesNum > 0 && priceAsset > 0 ? sharesNum * priceAsset : (Number(recOrEntry.orderVolumeBase || 0) / fx);
    const actionTxt = (L.actionLabels && L.actionLabels[String(recOrEntry.action || '').toUpperCase()]) || recOrEntry.action || '';

    if (setModalObj) {
      setModalObj({
        type: 'addBooking',
        assetId: asset.id,
        defaultType: txType,
        prefill: {
          type: txType,
          date: todayStr,
          shares: sharesNum > 0 ? Number(sharesNum.toFixed(4)) : '',
          price: priceAsset > 0 ? priceAsset : '',
          courtage: courtageAsset > 0 ? courtageAsset : '',
          stampDuty: stampAsset > 0 ? stampAsset : '',
          amount: tradeValAsset > 0 ? Number(tradeValAsset.toFixed(2)) : '',
          bookingExchangeRate: fx,
          comment: `FinBundle Trading Agent (${actionTxt}) #TradingAgent`
        }
      });
    }
  };

  const handlePrepareBooking = (rec) => {
    const asset = rec._matchedAsset;
    if (!asset || asset.sourceKind === 'external') {
      // Benutzer wählt Ziel-Bank & Kategorie im Dialog (kein automatisches cheapestBroker!)
      openWatchlistTargetPicker(rec, false);
      return;
    }
    openBookingModalForAsset(asset, rec);
  };

  const handlePrepareBookingFromPaperLog = (entry) => {
    const tk = String(entry.ticker || '').trim().toUpperCase();
    const allTreeAssets = getAllAssets(data?.banks || []).filter(a => !a.isArchived);
    const asset = tk
      ? allTreeAssets.find(a => String(a.ticker || '').trim().toUpperCase() === tk)
      : allTreeAssets.find(a => String(a.name || '').trim().toLowerCase() === String(entry.assetName || '').trim().toLowerCase());

    if (!asset) {
      openWatchlistTargetPicker({
        assetName: entry.assetName,
        ticker: tk,
        currency: entry.currency || baseCurrency,
        bankName: entry.bankName,
        action: entry.action,
        orderVolumeBase: entry.orderVolumeBase,
        estShares: entry.estShares,
        estimatedFeesBase: entry.estimatedFeesBase,
        entryPrice: entry.entryPrice,
        referencePrice: Number(entry.entryPrice || marketDataMap[tk]?.lastPrice || 0)
      }, true);
      return;
    }
    openBookingModalForAsset(asset, entry);
  };

  const getLocalizedActionLabel = (action) => {
    const key = String(action || '').toUpperCase();
    return (L.actionLabels && L.actionLabels[key]) || key;
  };

  const actionStyle = (action) => {
    const a = String(action || '').toUpperCase();
    if (['BUY', 'ADD', 'WATCH_ENTRY'].includes(a)) return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';
    if (['SELL', 'TRIM'].includes(a)) return 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800';
    return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  };

  const sourceBadge = (kind) => {
    if (kind === 'watchlist') return { label: L.badgeWatchlist, cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' };
    if (kind === 'zero_shares') return { label: L.badgeZeroShares, cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' };
    if (kind === 'external') return { label: L.badgeExternal, cls: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300' };
    if (kind === 'open_market') return { label: L.badgeOpenMarket, cls: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300' };
    return { label: L.badgeDepot, cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' };
  };

  const fmtCur = (val, cur = baseCurrency) => {
    if (typeof fCur === 'function') return fCur(val, cur);
    return `${Number(val || 0).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur}`;
  };

  return (
    <div className="h-full bg-gray-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col overflow-hidden">
      {/* EINHEITLICHER WORKSPACE-HEADER (identisch zu API LiveEditor & KI-Copilot) */}
      {WorkspaceHeader && (
        <WorkspaceHeader
          data={data}
          activeView="tradingAgent"
          logoNode={<TradingAgentLogo className="w-full h-full" />}
          accentTitle="Trading Agent"
          badge={L.badgeCloudHitl}
          subtitle={L.subtitle}
          isTreeVisible={isTreeVisible}
          setIsTreeVisible={setIsTreeVisible}
          setViewMode={setViewMode}
          setActiveReport={setActiveReport}
          setSelectedNode={setSelectedNode}
          setModalObj={setModalObj}
          t={t}
          tabs={[
            { id: 'analyzer', label: L.tabAnalyzer, icon: 'Sparkles', active: activeSubTab === 'analyzer', onClick: () => setActiveSubTab('analyzer') },
            { id: 'watchlist', label: `${L.tabWatchlist} (${portfolioSnapshot.allWatchlistCandidates.length})`, icon: 'Activity', active: activeSubTab === 'watchlist', onClick: () => setActiveSubTab('watchlist') },
            { id: 'paperlog', label: `${L.tabPaperLog} (${paperLog.length})`, icon: 'Bookmark', active: activeSubTab === 'paperlog', onClick: () => setActiveSubTab('paperlog') }
          ]}
          controls={
            <>
              {cloudModels.length > 0 && (
                <select
                  value={selectedModel}
                  onChange={e => setSelectedModel(e.target.value)}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[205px]"
                >
                  {cloudModels.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              )}

              {activeModelObj?.provider === 'gemini' && (
                <div className="flex items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 text-[11px] font-bold gap-0.5">
                  {[
                    { id: 'LOW', label: L.thinkLow },
                    { id: 'MEDIUM', label: L.thinkMedium },
                    { id: 'HIGH', label: L.thinkHigh }
                  ].map(lvl => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setGeminiThinkingLevel(lvl.id)}
                      className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${geminiThinkingLevel === lvl.id ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white'}`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          }
        />
      )}
      {/* BODY */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden finspa-scrollbar p-3 sm:p-5 space-y-4 max-w-6xl w-full mx-auto pb-24 sm:pb-8">

        {/* EXPLIZITER KI-WARNHINWEIS (nach Bestätigung kompakt einklappbar für maximale Bildschirmfläche auf Phones!) */}
        {disclaimerAccepted && !disclaimerExpanded ? (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-amber-900 dark:text-amber-200 font-bold">
              <Icon name="CheckCircle" size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{safeT(t, 'disclaimerAcceptedCompact', 'KI-Risikohinweis bestätigt (keine Anlageberatung)')}</span>
            </div>
            <button
              type="button"
              onClick={() => setDisclaimerExpanded(true)}
              className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-800 text-[11px] font-bold text-amber-800 dark:text-amber-300 shrink-0 cursor-pointer flex items-center gap-1"
            >
              <span>{safeT(t, 'btnShowDetails', 'Details')}</span>
              <Icon name="ChevronDown" size={11} />
            </button>
          </div>
        ) : (
          <div className="p-3 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-300 dark:border-amber-700/70 shadow-xs flex items-start gap-2.5 sm:gap-3">
            <div className="p-1.5 sm:p-2 rounded-xl bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 shrink-0 mt-0.5">
              <Icon name="AlertTriangle" size={16} />
            </div>
            <div className="space-y-1.5 text-xs flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="font-extrabold text-amber-900 dark:text-amber-300 uppercase tracking-wide leading-tight">
                  {L.disclaimerTitle}
                </div>
                {disclaimerAccepted && (
                  <button
                    type="button"
                    onClick={() => setDisclaimerExpanded(false)}
                    className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200 dark:border-amber-800 text-[10px] font-bold text-amber-800 dark:text-amber-300 shrink-0 cursor-pointer"
                  >
                    {safeT(t, 'btnHideDetails', 'Einklappen')}
                  </button>
                )}
              </div>
              <p className="text-amber-900/90 dark:text-amber-200/90 leading-snug text-[11.5px]">
                {L.disclaimerText}
              </p>
              <label className="inline-flex items-start gap-2 pt-1 cursor-pointer font-bold text-amber-950 dark:text-amber-100">
                <input
                  type="checkbox"
                  checked={disclaimerAccepted}
                  onChange={e => {
                    const checked = e.target.checked;
                    setDisclaimerAccepted(checked);
                    if (checked) setDisclaimerExpanded(false);
                    try {
                      if (checked) localStorage.setItem('finbundle_ta_disclaimer_accepted', '1');
                      else localStorage.removeItem('finbundle_ta_disclaimer_accepted');
                    } catch (lsErr) {}
                    if (updateTreeData) {
                      updateTreeData({
                        settings: {
                          ...(data?.settings || {}),
                          tradingAgentDisclaimerAcceptedAt: checked ? new Date().toISOString() : null
                        }
                      }, { skipHistory: true });
                    }
                  }}
                  className="w-4 h-4 mt-0.5 accent-amber-600 rounded cursor-pointer shrink-0"
                />
                <span className="leading-snug">{L.disclaimerCheckbox}</span>
              </label>
            </div>
          </div>
        )}

        {/* FEHLENDE API-KEYS HINWEISE */}
        {cloudModels.length === 0 && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-rose-800 dark:text-rose-200">
              <div className="font-black text-sm mb-0.5">{L.noCloudKeyTitle}</div>
              <div>{L.noCloudKeyDesc}</div>
            </div>
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'settings' })}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              {L.openSettings}
            </button>
          </div>
        )}

        {!eodhdKey && (
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-800 dark:text-blue-200">
            <span>{L.noEodhdWarn}</span>
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'settings' })}
              className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold text-[11px] cursor-pointer"
            >
              {L.openSettings}
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 1: ANALYZER & EMPFEHLUNGEN                                */}
        {/* ================================================================= */}
        {activeSubTab === 'analyzer' && (
          <div className="space-y-5">
            {/* INSTITUTS- & GEBÜHREN-ÜBERSICHT */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Icon name="Building" size={14} className="text-blue-500" />
                  {L.instOverviewTitle} <span className="ml-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-mono text-[10px]">{activeJurisdiction?.flag || ''} {countryCode}</span>
                </h2>
                <span className="text-[11px] text-gray-400">{L.instEditHint}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {portfolioSnapshot.institutes.map(inst => {
                  const p = inst.profile;
                  const typeBadge = p.instituteType === 'broker'
                    ? { txt: L.badgeBroker, cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' }
                    : (p.instituteType === 'pension_readonly' || !p.tradingAllowed
                        ? { txt: L.badgeReadOnly, cls: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400' }
                        : { txt: L.badgeBank, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300' });
                  const bankNode = (data?.banks || []).find(b => b.id === inst.bankId);
                  return (
                    <div
                      key={inst.bankId}
                      onClick={() => {
                        if (bankNode && setSelectedNode && setViewMode) {
                          setViewMode('vermoegen');
                          if (setActiveReport) setActiveReport(null);
                          setSelectedNode({ ...bankNode, selectedBooking: null });
                        }
                      }}
                      className="p-3 rounded-xl border border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-950/60 hover:border-blue-400 cursor-pointer transition-all"
                      title={L.titleEditInstProfile}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {AssetLogo && bankNode ? (
                            <AssetLogo node={bankNode} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={22} fallbackIcon="Building" fallbackColor="text-blue-600 dark:text-blue-400" rounded="rounded-md" />
                          ) : (
                            <Icon name="Building" size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
                          )}
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{inst.bankName}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {p.isDefault && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-800 text-gray-500 font-semibold">
                              Auto
                            </span>
                          )}
                          <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${typeBadge.cls}`}>
                            {typeBadge.txt}
                          </span>
                        </div>
                      </div>
                      {p.tradingAllowed ? (
                        <div className="text-[11px] font-mono text-gray-600 dark:text-gray-300 space-y-0.5">
                          <div className="flex justify-between">
                            <span className="font-sans text-gray-400">{L.lblBrokerage}:</span>
                            <span>Min. {p.minFee} {p.feeCurrency} • {p.feePercent}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-gray-400">{L.lblStampFx}:</span>
                            <span>{p.stampDutyCH ? L.lblStampYes : '0%'} • FX {p.fxSpreadPercent}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-gray-400">{L.lblFreeCash}:</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmtCur(inst.cashTotalBase)}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-gray-400 italic">
                          Vom Trading Agent gesperrt (Vorsorge / Read-Only)
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MANDAT & STEUERUNG */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.mandateLabel}</label>
                  <select
                    value={mandate}
                    onChange={e => setMandate(e.target.value)}
                    className="w-full p-2 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  >
                    <option value="optimize">{L.mandateOptimize}</option>
                    <option value="watchlist_entry">{L.mandateWatchlist}</option>
                    <option value="dividends">{L.mandateDividends}</option>
                    <option value="max_return">{L.mandateMaxReturn}</option>
                    <option value="defensive">{L.mandateDefensive}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.riskLabel}</label>
                  <select
                    value={riskProfile}
                    onChange={e => setRiskProfile(e.target.value)}
                    className="w-full p-2 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  >
                    <option value="conservative">{L.riskConservative}</option>
                    <option value="balanced">{L.riskBalanced}</option>
                    <option value="growth">{L.riskGrowth}</option>
                    <option value="aggressive">{L.riskAggressive}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.budgetLabel} ({baseCurrency})</label>
                  <input
                    type="number" inputMode="decimal"
                    min="0"
                    step="500"
                    placeholder={L.placeholderBudget}
                    value={extraBudget}
                    onChange={e => setExtraBudget(e.target.value)}
                    className="w-full p-2 text-xs font-mono rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.maxFeeDragLabel}</label>
                  <input
                    type="number" inputMode="decimal"
                    min="0.1"
                    max="5"
                    step="0.25"
                    value={maxFeeDragPct}
                    onChange={e => setMaxFeeDragPct(e.target.value)}
                    className="w-full p-2 text-xs font-mono rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={includeWatchlist} onChange={e => setIncludeWatchlist(e.target.checked)} className="accent-indigo-600 rounded" />
                  <span>{L.includeWatchlistLabel} ({portfolioSnapshot.allWatchlistCandidates.filter(w => !excludedWatchIds.has(w.id)).length})</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={allowOpenMarket} onChange={e => setAllowOpenMarket(e.target.checked)} className="accent-cyan-600 rounded" />
                  <span>{L.allowOpenMarketLabel}</span>
                </label>

                {storedInvestorProfile && (
                  <button
                    type="button"
                    onClick={() => setModalObj && setModalObj({ type: 'settings', initialTab: 'profile' })}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 font-bold text-[11px] hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer transition-colors"
                    title={safeT(t, 'settingsInvestorProfileTitle', 'Persönliches Anlageprofil bearbeiten')}
                  >
                    <Icon name="Target" size={12} />
                    <span>
                      {safeT(t, 'labelInvestorProfileShort', 'Anlageprofil')}: {storedInvestorProfile.strategyFocus || 'balanced'} • {Number(storedInvestorProfile.horizonYears) || 15}J • Cash {Number(storedInvestorProfile.targetCashPct ?? 10)}%
                    </span>
                  </button>
                )}

                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                  <input type="checkbox" checked={estvGuard} onChange={e => setEstvGuard(e.target.checked)} className="accent-amber-600 rounded" />
                  <span>{activeGuardInfo?.labelText || L.estvGuardLabel} ({countryCode})</span>
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">{L.customPromptLabel}</label>
                <textarea
                  rows={2}
                  value={customDirective}
                  onChange={e => setCustomDirective(e.target.value)}
                  placeholder={L.customPromptPlaceholder}
                  className="w-full p-2.5 text-xs rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSyncingMarket || !eodhdKey}
                    onClick={() => fetchEodhdMarketData()}
                    className="px-3.5 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Icon name={isSyncingMarket ? 'Loader' : 'Cloud'} size={14} className={isSyncingMarket ? 'animate-spin' : ''} />
                    <span>{isSyncingMarket ? `${L.btnSyncingEodhd} ${syncProgressText}` : L.btnSyncEodhd}</span>
                  </button>
                  {marketDataUpdatedAt && (
                    <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                      ✓ {Object.keys(marketDataMap).length} Ticker ({marketDataUpdatedAt.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })})
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isAnalyzing || isSyncingMarket || !disclaimerAccepted || cloudModels.length === 0}
                  onClick={handleRunAnalysis}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Icon name={isAnalyzing ? 'Loader' : 'Sparkles'} size={15} className={isAnalyzing ? 'animate-spin' : ''} />
                  <span>{isAnalyzing ? L.btnRunningAgent : L.btnRunAgent}</span>
                </button>
              </div>
            </div>

            {analysisError && (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-mono">
                {analysisError}
              </div>
            )}

            {savedHistoryList.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-3.5 shadow-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Icon name="History" size={13} className="text-blue-600 dark:text-blue-400" />
                    <span>{L.historyTitle} ({savedHistoryList.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearAllHistory}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-gray-500 hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-700 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Icon name="Trash" size={11} />
                    <span>{L.historyClearAll}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedHistoryList.map(h => {
                    const isSelected = activeHistoryId === h.id;
                    return (
                      <div
                        key={h.id}
                        onClick={() => handleSelectHistoryEntry(h)}
                        className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 font-bold'
                            : 'bg-gray-50 dark:bg-slate-800/70 border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                        }`}
                      >
                        <Icon name="Clock" size={11} className="opacity-70 shrink-0" />
                        <span className="font-mono">{h.date || ''} {h.timestamp || ''}</span>
                        <span className="opacity-50">•</span>
                        <span className="truncate max-w-[130px]">{h.model}</span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistoryEntry(h.id, e)}
                          className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50 text-gray-400 hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                          title={L.historyDeleteOne}
                        >
                          <Icon name="X" size={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ERGEBNISSE & ACTION-CARDS */}
            {analysisResult && (
              <div className="space-y-4">
                {/* Executive Summary & Diagnose */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Icon name="Cpu" size={16} className="text-blue-500" />
                      {L.summaryTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      {analysisResult._securityAudit?.blockedCount > 0 ? (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-flex items-center gap-1">
                          <Icon name="AlertTriangle" size={11} />
                          <span>{safeT(t, 'badgeSecBlockedCount', 'Security-Shield: {n} blockiert').replace('{n}', analysisResult._securityAudit.blockedCount)}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 inline-flex items-center gap-1">
                          <Icon name="Shield" size={11} />
                          <span>{safeT(t, 'badgeSecTradingClean', 'Security-Check ✓')}</span>
                        </span>
                      )}
                      {analysisMeta && (
                        <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400">
                          {analysisMeta.model} • {analysisMeta.timestamp} • {analysisMeta.depotCount} Depot + {analysisMeta.watchlistCount} Watchlist
                        </span>
                      )}
                    </div>
                  </div>
                  {analysisResult._securityAudit?.blockedCount > 0 && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 space-y-1">
                      <div className="font-black flex items-center gap-1.5">
                        <Icon name="Shield" size={13} />
                        <span>{safeT(t, 'secTradingAlertTitle', 'Schädliche Muster in KI-Empfehlungen wurden automatisch entfernt:')}</span>
                      </div>
                      <div className="text-[10px] opacity-90">
                        {(analysisResult._securityAudit.findings || []).map(f => f.label).join(' • ')}
                      </div>
                    </div>
                  )}
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {analysisResult.executiveSummary}
                  </p>
                  {analysisResult.aiCautionNote && (
                    <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-300">
                      <strong>{L.cautionPrefix}</strong> {analysisResult.aiCautionNote}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50">
                      <div className="font-black text-[10px] uppercase text-emerald-700 dark:text-emerald-400 mb-1.5">{L.diagStrengths}</div>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                        {(analysisResult.portfolioDiagnosis?.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/50">
                      <div className="font-black text-[10px] uppercase text-rose-700 dark:text-rose-400 mb-1.5">{L.diagRisks}</div>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                        {(analysisResult.portfolioDiagnosis?.risks || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50">
                      <div className="font-black text-[10px] uppercase text-blue-700 dark:text-blue-400 mb-1.5">{L.diagFees}</div>
                      <ul className="space-y-1 list-disc list-inside text-slate-700 dark:text-slate-300">
                        {(analysisResult.portfolioDiagnosis?.feeEfficiencyNotes || []).map((s, i) => <li key={i}>{s}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Einzelne Trade-Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {(analysisResult.recommendations || []).map((rec, idx) => {
                    const srcBadge = sourceBadge(rec.sourceKind);
                    const isSimOpen = simulatedCardIdx === idx;
                    const isSell = ['SELL', 'TRIM'].includes(String(rec.action || '').toUpperCase());
                    const curWeight = rec._matchedAsset?.currentWeightPct || 0;
                    const deltaWeight = portfolioSnapshot.totalActiveNetWorth > 0
                      ? ((Number(rec.orderVolumeBase || 0) * (isSell ? -1 : 1)) / portfolioSnapshot.totalActiveNetWorth) * 100
                      : 0;
                    const simWeight = Math.max(0, curWeight + deltaWeight);

                    return (
                      <div key={idx} className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
                        {/* Card Header */}
                        <div className="p-4 border-b border-gray-100 dark:border-slate-800 flex flex-wrap justify-between items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${actionStyle(rec.action)}`}>
                                #{rec.priority || (idx + 1)} {getLocalizedActionLabel(rec.action)}
                              </span>
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${srcBadge.cls}`}>
                                {srcBadge.label}
                              </span>
                              {rec.ticker && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-gray-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                  {rec.ticker}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {AssetLogo && (
                                <AssetLogo
                                  node={rec._matchedAsset || { name: rec.assetName, ticker: rec.ticker, assetClass: rec.assetClass }}
                                  logoCache={data?.logoCache}
                                  enabled={data?.settings?.showAssetLogos !== false}
                                  size={26}
                                  showMonogram={true}
                                  rounded="rounded-lg"
                                />
                              )}
                              <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">{rec.assetName}</h4>
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1.5">
                              {(() => {
                                const recBankNode = (data?.banks || []).find(b => b.id === rec._resolvedBankId || (rec._resolvedBankName && b.name === rec._resolvedBankName));
                                if (AssetLogo && recBankNode) {
                                  return <AssetLogo node={recBankNode} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={15} fallbackIcon="Building" fallbackColor="text-blue-600 dark:text-blue-400" rounded="rounded-sm" />;
                                }
                                return <Icon name="Building" size={11} className="text-blue-600 dark:text-blue-400 shrink-0" />;
                              })()}
                              <span>{rec._resolvedBankName}</span>
                              <span className="opacity-50">•</span>
                              <span className="uppercase font-bold text-[10px]">{rec._resolvedInstType === 'broker' ? L.badgeBroker : L.badgeBank}</span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-sm font-black font-mono text-slate-900 dark:text-white">
                              {fmtCur(rec.orderVolumeBase || 0)}
                            </div>
                            {rec.referencePrice > 0 && (
                              <div className="text-[10px] font-mono text-gray-400">
                                {rec._estShares ? `≈ ${rec._estShares} ${L.lblPcsAt} ` : ''}{rec.referencePrice} {rec.currency}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-4 space-y-3 flex-1 text-xs">
                          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{rec.rationale}</p>

                          {rec.watchlistNote && (
                            <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50 text-blue-800 dark:text-blue-200 text-[11px]">
                              <strong>{L.lblWatchlistNote}</strong> {rec.watchlistNote}
                            </div>
                          )}

                          {rec.risks && (
                            <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50/60 dark:bg-rose-950/20 p-2.5 rounded-xl border border-rose-200/70 dark:border-rose-900/40">
                              <strong>{L.lblRisks}</strong> {rec.risks}
                            </div>
                          )}

                          {/* Deterministische Kosten-Box */}
                          {Number(rec.orderVolumeBase) > 0 && (
                            <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-950 border border-gray-200 dark:border-slate-800 space-y-1.5">
                              <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 flex justify-between">
                                <span>{L.costBreakdownTitle}</span>
                                <span className={`font-mono ${rec._costs.feeDragPct > Number(maxFeeDragPct) ? 'text-rose-600' : 'text-emerald-600'}`}>
                                  Drag: {rec._costs.feeDragPct}% (Break-Even: +{rec._costs.roundTripBreakEvenPct}%)
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-1.5 text-[10px] font-mono text-center">
                                <div className="bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                                  <div className="text-gray-400 font-sans">{L.lblBrokerage}</div>
                                  <div className="font-bold">{rec._costs.brokerage}</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                                  <div className="text-gray-400 font-sans">{L.lblStampDuty}</div>
                                  <div className="font-bold">{rec._costs.stampDuty}</div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 p-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                                  <div className="text-gray-400 font-sans">FX</div>
                                  <div className="font-bold">{rec._costs.fxCost}</div>
                                </div>
                                <div className="bg-blue-50 dark:bg-blue-950/40 p-1.5 rounded-lg border border-blue-200 dark:border-blue-800">
                                  <div className="text-blue-600 dark:text-blue-400 font-sans">{L.lblTotal}</div>
                                  <div className="font-black text-blue-700 dark:text-blue-300">{rec._costs.totalCost} {baseCurrency}</div>
                                </div>
                              </div>

                              {rec._cheaperAlternative && (
                                <div className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1.5 rounded-lg font-semibold">
                                  {L.cheaperBrokerHint
                                    .replace('{broker}', rec._cheaperAlternative.bankName)
                                    .replace('{cheapCost}', fmtCur(rec._cheaperAlternative.totalCost))
                                    .replace('{origCost}', fmtCur(rec._costs.totalCost))
                                    .replace('{saving}', fmtCur(rec._cheaperAlternative.saving))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Guardrail-Badges */}
                          {rec._guardrails.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {rec._guardrails.map((g, gi) => (
                                <span
                                  key={gi}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    g.severity === 'high'
                                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                      : (g.severity === 'medium'
                                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300')
                                  }`}
                                >
                                  ⚠ {g.text}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Inline Vorher/Nachher Simulation */}
                          {isSimOpen && (
                            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-1.5 text-[11px] font-mono">
                              <div className="font-sans font-black text-[10px] uppercase text-blue-700 dark:text-blue-300">
                                {L.simTitle}
                              </div>
                              <div className="flex justify-between">
                                <span className="font-sans text-gray-500">{L.simWeight}</span>
                                <span>{curWeight.toFixed(2)}% → <strong className="text-blue-700 dark:text-blue-300">{simWeight.toFixed(2)}%</strong></span>
                              </div>
                              {rec._matchedAsset?.targetWeight > 0 && (
                                <div className="flex justify-between">
                                  <span className="font-sans text-gray-500">{L.simTargetWeight}</span>
                                  <span>{rec._matchedAsset.targetWeight.toFixed(1)}%</span>
                                </div>
                              )}
                              <div className="flex justify-between">
                                <span className="font-sans text-gray-500">{L.simCashAt} {rec._resolvedBankName}:</span>
                                <span>{fmtCur(rec._resolvedCashBase)} → <strong>{fmtCur(rec._resolvedCashBase + (isSell ? Number(rec.orderVolumeBase || 0) : -Number(rec.orderVolumeBase || 0)) - (rec._costs?.totalCost || 0))}</strong></span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Card Actions & KI-Warnhinweis */}
                        <div className="px-4 py-2.5 bg-gray-50 dark:bg-slate-800/50 border-t border-gray-100 dark:border-slate-800 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSimulatedCardIdx(isSimOpen ? null : idx)}
                              className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                                isSimOpen
                                  ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                                  : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600'
                              }`}
                            >
                              {L.btnSimulate}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveToPaperLog(rec)}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              {L.btnSavePaper}
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrepareBooking(rec)}
                              className="ml-auto px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
                            >
                              {rec._matchedAsset && rec._matchedAsset.sourceKind !== 'external' ? L.btnPrepareBooking : L.btnAddToWatchlist}
                            </button>
                          </div>
                          <div className="text-[10px] text-amber-700 dark:text-amber-400/90 flex items-center gap-1">
                            <Icon name="AlertTriangle" size={10} className="shrink-0" />
                            <span>{L.cardAiWarning}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 2: WATCHLIST & NICHT-DEPOT-UNIVERSUM                      */}
        {/* ================================================================= */}
        {activeSubTab === 'watchlist' && (
          <div className="space-y-4">
            {/* Externen Watchlist-Kandidaten hinzufügen */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Icon name="PlusCircle" size={14} /> {L.addExternalTitle}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={newExtTicker}
                  onChange={e => setNewExtTicker(e.target.value.toUpperCase())}
                  placeholder={L.wlPlaceholderTicker}
                  className="p-2 text-xs font-mono uppercase rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 outline-none"
                />
                <input
                  type="text"
                  value={newExtName}
                  onChange={e => setNewExtName(e.target.value)}
                  placeholder={L.wlPlaceholderName}
                  className="p-2 text-xs rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 outline-none"
                  onKeyDown={e => e.key === 'Enter' && handleAddExternalCandidate()}
                />
                <select
                  value={newExtCurrency}
                  onChange={e => setNewExtCurrency(e.target.value)}
                  className="p-2 text-xs font-mono font-bold rounded-xl border border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 outline-none"
                >
                  <option value="CHF">CHF</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddExternalCandidate}
                  disabled={!newExtTicker.trim()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  + {L.addExternalBtn}
                </button>
              </div>
            </div>

            {/* Übersicht aller Watchlist- & 0-Stück-Positionen */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <div className="px-4 py-3 bg-gray-50 dark:bg-slate-800/70 border-b border-gray-200 dark:border-slate-800 flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {L.wlHeader} ({portfolioSnapshot.allWatchlistCandidates.length})
                </span>
                <button
                  type="button"
                  disabled={isSyncingMarket || !eodhdKey}
                  onClick={() => fetchEodhdMarketData()}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-40"
                >
                  {isSyncingMarket ? L.btnSyncingEodhd : L.btnSyncEodhd}
                </button>
              </div>

              {portfolioSnapshot.allWatchlistCandidates.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  {L.wlEmpty}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 dark:bg-slate-800/50 text-[10px] uppercase text-gray-400 border-b border-gray-200 dark:border-slate-800">
                      <tr>
                        <th className="p-2.5 w-10 text-center">{L.wlColActive}</th>
                        <th className="p-2.5">{L.wlColTitle}</th>
                        <th className="p-2.5">Ticker</th>
                        <th className="p-2.5 text-right">{L.wlColPrice}</th>
                        <th className="p-2.5 text-right">12M / RSI</th>
                        <th className="p-2.5 text-right">Dist. SMA200</th>
                        <th className="p-2.5 text-right">{L.wlColAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                      {portfolioSnapshot.allWatchlistCandidates.map(w => {
                        const included = !excludedWatchIds.has(w.id);
                        const md = w.ticker ? marketDataMap[w.ticker] : null;
                        const sb = sourceBadge(w.sourceKind);
                        return (
                          <tr key={w.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                            <td className="p-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={included}
                                onChange={() => {
                                  const next = new Set(excludedWatchIds);
                                  if (next.has(w.id)) next.delete(w.id);
                                  else next.add(w.id);
                                  setExcludedWatchIds(next);
                                }}
                                className="accent-indigo-600 cursor-pointer"
                              />
                            </td>
                            <td className="p-2.5">
                              <div className="flex items-center gap-2">
                                {AssetLogo && (
                                  <AssetLogo node={w} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={22} showMonogram={true} />
                                )}
                                <div className="min-w-0">
                              <div className="font-bold text-slate-800 dark:text-slate-100">{w.name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${sb.cls}`}>{sb.label}</span>
                                {w.bankName && <span className="text-[10px] text-gray-400">{w.bankName}</span>}
                              </div>
                                </div>
                              </div>
                            </td>
                            <td className="p-2.5 font-mono font-bold text-blue-600 dark:text-blue-400">{w.ticker || '—'}</td>
                            <td className="p-2.5 text-right font-mono">
                              {(md?.lastPrice || w.priceLocal) ? `${(md?.lastPrice || w.priceLocal).toFixed(2)} ${w.currency}` : '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono">
                              {md ? (
                                <span>
                                  <span className={md.perf12M >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                                    {md.perf12M !== null ? `${md.perf12M >= 0 ? '+' : ''}${md.perf12M}%` : '—'}
                                  </span>
                                  {md.rsi14 !== null && <span className="text-gray-400 ml-1.5">RSI {md.rsi14}</span>}
                                </span>
                              ) : '—'}
                            </td>
                            <td className="p-2.5 text-right font-mono">
                              {md?.distSma200Pct !== null && md?.distSma200Pct !== undefined ? (
                                <span className={md.distSma200Pct >= 0 ? 'text-emerald-600' : 'text-amber-600'}>
                                  {md.distSma200Pct >= 0 ? '+' : ''}{md.distSma200Pct}%
                                </span>
                              ) : '—'}
                            </td>
                            <td className="p-2.5 text-right">
                              {w.sourceKind === 'external' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openWatchlistTargetPicker({ extId: w.id, assetName: w.name, ticker: w.ticker, currency: w.currency, assetClass: w.assetClass, referencePrice: md?.lastPrice || 0 }, false)}
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-[10px] font-bold transition-colors cursor-pointer"
                                  >
                                    {L.wlBtnToTree}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveExternalCandidate(w.id)}
                                    className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Icon name="Trash" size={13} />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-gray-400 font-mono">{L.wlInTreeBadge}</span>
                              )}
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
        )}

        {/* ================================================================= */}
        {/* SUB-TAB 3: PAPER-TRADING LOG                                      */}
        {/* ================================================================= */}
        {activeSubTab === 'paperlog' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <div className="px-4 py-3 bg-gray-50 dark:bg-slate-800/70 border-b border-gray-200 dark:border-slate-800 flex justify-between items-center">
              <span className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {L.tabPaperLog} ({paperLog.length})
              </span>
              {eodhdKey && paperLog.length > 0 && (
                <button
                  type="button"
                  disabled={isSyncingMarket}
                  onClick={() => fetchEodhdMarketData(paperLog.map(p => p.ticker).filter(Boolean))}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {L.paperLiveCompare}
                </button>
              )}
            </div>

            {paperLog.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">{L.emptyPaperLog}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-slate-800/50 text-[10px] uppercase text-gray-400 border-b border-gray-200 dark:border-slate-800">
                    <tr>
                      <th className="p-2.5">{L.paperColDate}</th>
                      <th className="p-2.5">{L.paperColAction}</th>
                      <th className="p-2.5">{L.paperColInstitute}</th>
                      <th className="p-2.5 text-right">{L.paperColShares}</th>
                      <th className="p-2.5 text-right">{L.paperColVolFees}</th>
                      <th className="p-2.5 text-right">{L.paperColPrice}</th>
                      <th className="p-2.5 text-right">{L.paperColPerf}</th>
                      <th className="p-2.5 text-right">{L.wlColAction}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                    {paperLog.map(entry => {
                      const livePx = entry.ticker ? marketDataMap[entry.ticker]?.lastPrice : null;
                      const perfPct = livePx && entry.entryPrice > 0
                        ? (((livePx - entry.entryPrice) / entry.entryPrice) * 100 * (['SELL', 'TRIM'].includes(String(entry.action).toUpperCase()) ? -1 : 1))
                        : null;
                      return (
                        <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 font-mono text-gray-500 whitespace-nowrap">{(typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(entry.date, data?.settings || {}) : entry.date}</td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5">
                              {AssetLogo && (
                                <AssetLogo node={{ name: entry.assetName, ticker: entry.ticker }} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={18} showMonogram={true} />
                              )}
                              <span className={`px-1.5 py-0.2 rounded text-[9px] font-black border ${actionStyle(entry.action)}`}>{getLocalizedActionLabel(entry.action)}</span>
                              <span className="font-bold text-slate-800 dark:text-slate-100">{entry.assetName}</span>
                              {entry.ticker && <span className="font-mono text-[10px] text-blue-500">{entry.ticker}</span>}
                            </div>
                            <div className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{entry.rationale}</div>
                          </td>
                          <td className="p-2.5 text-gray-600 dark:text-gray-300">
                            <div className="flex items-center gap-1.5">
                              {(() => {
                                const logBankNode = (data?.banks || []).find(b => b.name === entry.bankName);
                                if (AssetLogo && logBankNode) {
                                  return <AssetLogo node={logBankNode} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={15} fallbackIcon="Building" fallbackColor="text-blue-600 dark:text-blue-400" rounded="rounded-sm" />;
                                }
                                return <Icon name="Building" size={11} className="text-blue-600 dark:text-blue-400 shrink-0" />;
                              })()}
                              <span>{entry.bankName}</span>
                            </div>
                          </td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number" inputMode="decimal"
                              step="any"
                              min="0"
                              value={entry.estShares ?? ''}
                              onChange={e => handleUpdatePaperLogShares(entry.id, e.target.value)}
                              placeholder={L.paperSharesPlaceholder}
                              className="w-20 px-2 py-1 text-right font-mono text-xs font-bold rounded-lg border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            <div>{fmtCur(entry.orderVolumeBase)}</div>
                            <div className="text-[10px] text-gray-400">{L.paperFeeShort}: {entry.estimatedFeesBase} ({entry.feeDragPct}%)</div>
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            {entry.entryPrice ? `${entry.entryPrice} ${entry.currency}` : '—'}
                            {livePx ? ` → ${livePx}` : ''}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold">
                            {perfPct !== null ? (
                              <span className={perfPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                                {perfPct >= 0 ? '+' : ''}{perfPct.toFixed(2)}%
                              </span>
                            ) : '—'}
                          </td>
                          <td className="p-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handlePrepareBookingFromPaperLog(entry)}
                                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold shadow-xs flex items-center gap-1 transition-colors cursor-pointer"
                                title={L.btnPrepareBooking}
                              >
                                <Icon name="PlusCircle" size={11} />
                                <span>{L.btnPrepareBooking}</span>
                              </button>
                              <button type="button" onClick={() => handleDeletePaperLog(entry.id)} className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer">
                                <Icon name="Trash" size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* WATCHLIST-ZIEL AUSWAHLDIALOG (Ausgelagertes RC10-Modul) */}
      <WatchlistTargetModal
        watchlistPicker={watchlistPicker}
        setWatchlistPicker={setWatchlistPicker}
        banks={data?.banks}
        onConfirm={handleConfirmWatchlistPicker}
        L={L}
      />
    </div>
  );
};

if (typeof window !== 'undefined') {
  window.TradingAgentDashboard = TradingAgentDashboard;
}
module.exports = TradingAgentDashboard;
