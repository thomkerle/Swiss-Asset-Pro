/**
 * @file AndroidAccountTileHub.jsx
 * @description Natives Android- & Tablet-App-Home mit Kachel-Drilldown für FinBundle PRO (RC16 Welle 5).
 * - Eigener App-Home Hero (Nettovermögen, Profil-Badge, segmentierter Vermögensbalken, Baum-Toggle).
 * - Profil-sensitives Schnellaktions-Dock (Buchung, Beleg scannen, Budget, Reports, Copilot, Live-Kurse, Daueraufträge, + Bank).
 * - Automatischer Bank-Ordner-Drilldown bei grossen Portfolios (> 12 Assets) mit Favoriten-Leiste,
 *   einheitlicher Kartenhöhe, Portfoliogewicht-Balken pro Bank, sauber hinterlegten Logos und Kategorie-Tabs.
 * - Vollständige 2-zeilige Kontonamen, einheitliche App-Typografie mit Tabellenziffern und nativer '+' FAB.
 */

const React = require('react');
const { useState, useMemo, useEffect } = React;

const getModule = (name, fallback) => {
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k === name || k.endsWith('/' + name) || k.endsWith(name));
    if (foundKey && typeof window.require === 'function') {
      try { return window.require(foundKey); } catch (e) {}
    }
  }
  try { return typeof fallback === 'function' ? fallback() : fallback; } catch (e) { return {}; }
};

const Icon = getModule('Icons.jsx', () => require('../Icons.jsx')) || (({ name }) => <span>[{name}]</span>);
const AssetLogo = getModule('AssetLogo.jsx', () => require('../AssetLogo.jsx')) || null;
const DataEngine = getModule('DataEngine.jsx', () => require('../../data/DataEngine.jsx')) || {};
const {
  getAllAssets = () => [],
  getAssetValueAtDate = () => 0,
  getAssetRawValueAtDate = () => 0,
  getAssetSharesAtDate = () => 0,
  getAssetPriceAtDate = () => 0
} = DataEngine;

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const toMonthlyAmount = (item) => {
  const amt = Math.abs(Number(item?.amount || 0));
  if (!isFinite(amt) || amt <= 0) return 0;
  const f = String(item?.frequency || 'monthly').toLowerCase();
  if (f === 'yearly' || f === 'jährlich' || f === 'annual') return amt / 12;
  if (f === 'half-yearly' || f === 'semi-annually' || f === 'halbjährlich') return amt / 6;
  if (f === 'quarterly' || f === 'vierteljährlich') return amt / 3;
  if (f === 'biweekly' || f === 'zweiwöchentlich') return (amt * 26) / 12;
  if (f === 'weekly' || f === 'wöchentlich') return (amt * 52) / 12;
  return amt;
};

const formatDateLocal = (isoStr) => {
  if (!isoStr) return '—';
  if (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) {
    return window.FinBundleFormat.formatDate(isoStr);
  }
  return isoStr;
};

const AndroidAccountTileHub = ({
  data,
  activeAssets = [],
  activeProfile = null,
  activePlatform = null,
  showArchived = false,
  setShowArchived,
  updateTreeData,
  deleteNode,
  setSelectedNode,
  setActiveReport,
  setViewMode,
  setModalObj,
  isTreeVisible = false,
  setIsTreeVisible,
  fCur,
  t
}) => {
  const safeT = (k, fb) => {
    if (!t) return fb;
    const res = t(k);
    return res && res !== k ? res : fb;
  };

  const baseCur = data?.settings?.baseCurrency || 'CHF';
  const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  const todayStr = getLocalTodayStr();
  const fmt = (val, cur = baseCur) => (typeof fCur === 'function' ? fCur(val, cur) : `${Number(val || 0).toFixed(2)} ${cur}`);

  const effProfile = activeProfile || (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
  const profFeatures = effProfile?.features || {};
  const allowAi = profFeatures.aiCopilot !== false && data?.settings?.aiEnabled !== false;
  const allowTradingAgent = profFeatures.tradingAgent !== false && data?.settings?.aiEnabled !== false;
  const allowPdf = profFeatures.aiPdfScanner !== false;
  const allowLiveEditor = profFeatures.liveEditor !== false;
  const allowBudget = profFeatures.budget !== false;
  const allowSecurities = profFeatures.securitiesTools !== false;
  const showLogos = data?.settings?.showAssetLogos !== false && profFeatures.assetLogos !== false;

  const profileReg = typeof window !== 'undefined' ? window.FinBundleProfiles : null;
  const profileBadgeLabel = profileReg?.getProfileMeta
    ? profileReg.getProfileMeta(effProfile?.id || 'pro_investor', uiLang)?.shortName
    : 'PRO';

  const visibleAssetCount = (activeAssets || []).filter(a => a && !a.isArchived && !a.isWatchlist).length;
  const [browseMode, setBrowseMode] = useState(() => {
    try {
      const saved = localStorage.getItem('finbundle_tilehub_browse_mode');
      if (saved === 'folders' || saved === 'all') return saved;
    } catch (e) {}
    return visibleAssetCount > 12 ? 'folders' : 'all';
  });
  const [selectedBankName, setSelectedBankName] = useState(null);
  const [selectedBankCategory, setSelectedBankCategory] = useState('ALL');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedBanks, setCollapsedBanks] = useState({});
  const [showRecentList, setShowRecentList] = useState(false);

  const changeBrowseMode = (nextMode) => {
    setBrowseMode(nextMode);
    if (nextMode === 'all') {
      setSelectedBankName(null);
      setSelectedBankCategory('ALL');
    }
    try { localStorage.setItem('finbundle_tilehub_browse_mode', nextMode); } catch (e) {}
  };

  const bankNodeMap = useMemo(() => {
    const map = {};
    (data?.banks || []).forEach(b => {
      if (b?.name) map[b.name] = b;
    });
    return map;
  }, [data?.banks]);

  const [lastArchiveUndo, setLastArchiveUndo] = useState(null);
  const [isPrivacyMode, setIsPrivacyMode] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPriv = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
    window.addEventListener('finspa-privacy-change', onPriv);
    return () => window.removeEventListener('finspa-privacy-change', onPriv);
  }, []);

  useEffect(() => {
    if (!lastArchiveUndo) return;
    const timer = setTimeout(() => setLastArchiveUndo(null), 9000);
    return () => clearTimeout(timer);
  }, [lastArchiveUndo]);

  // Sammelt ALLE Assets (inkl. archivierter Assets & Assets in archivierten Banken) für konsistente Kachel-Archivlogik
  const allHubAssets = useMemo(() => {
    const out = [];
    const walk = (nodes, bName = '', bId = '', bArch = false, cName = '', cId = '', cArch = false) => {
      (nodes || []).forEach(n => {
        if (!n) return;
        let nbName = bName, nbId = bId, nbArch = bArch;
        let ncName = cName, ncId = cId, ncArch = cArch;
        if (n.type === 'bank') {
          nbName = n.name || nbName;
          nbId = n.id || nbId;
          nbArch = Boolean(n.isArchived);
        } else if (n.type === 'category') {
          ncName = n.name || ncName;
          ncId = n.id || ncId;
          ncArch = Boolean(ncArch || n.isArchived);
        } else if (n.type === 'asset' && !n.isWatchlist) {
          out.push({
            ...n,
            bankId: n.bankId || nbId || '',
            bankName: n.bankName || nbName || safeT('unknown', 'Unbekannt'),
            categoryId: n.categoryId || ncId || nbId || '',
            categoryName: n.categoryName || ncName || nbName || safeT('catGeneral', 'Allgemein'),
            isPinned: Boolean(n.isPinned),
            _bankArchived: Boolean(nbArch),
            _catArchived: Boolean(ncArch),
            _effectiveArchived: Boolean(n.isArchived || nbArch || ncArch)
          });
        }
        if (n.children) walk(n.children, nbName, nbId, nbArch, ncName, ncId, ncArch);
      });
    };
    walk(data?.banks || []);
    return out;
  }, [data?.banks]);

  const archivedStats = useMemo(() => {
    const archivedAssetsCount = allHubAssets.filter(a => a && a.isArchived).length;
    const archivedBanksCount = (data?.banks || []).filter(b => b && b.isArchived).length;
    return { total: archivedAssetsCount + archivedBanksCount, assets: archivedAssetsCount, banks: archivedBanksCount };
  }, [allHubAssets, data?.banks]);

  const toggleArchiveNodeById = (e, nodeId, nextArchived, nodeName = '', isUndo = false) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (!updateTreeData || !nodeId) return;
    let resolvedName = nodeName;
    const updateRec = (nodes) => (nodes || []).map(n => {
      if (n.id === nodeId) {
        if (!resolvedName) resolvedName = n.name || '';
        return { ...n, isArchived: nextArchived };
      }
      if (n.children) return { ...n, children: updateRec(n.children) };
      return n;
    });
    updateTreeData({ banks: updateRec(data?.banks || []) });
    if (isUndo) {
      setLastArchiveUndo(null);
    } else {
      setLastArchiveUndo({ id: nodeId, name: resolvedName, prevArchived: !nextArchived, nextArchived });
    }
    if (typeof window !== 'undefined' && window.showToast) {
      window.showToast(
        nextArchived
          ? `${resolvedName ? `${resolvedName}: ` : ''}${safeT('msgArchived', 'Archiviert')}`
          : `${resolvedName ? `${resolvedName}: ` : ''}${safeT('msgUnarchived', 'Aus Archiv wiederhergestellt')}`,
        'info'
      );
    }
  };

  const hubData = useMemo(() => {
    const visibleAssets = showArchived
      ? allHubAssets
      : allHubAssets.filter(a => a && !a._effectiveArchived);
    const enriched = visibleAssets.map(asset => {
      const valBase = Number(getAssetValueAtDate(asset, todayStr, visibleAssets, baseCur) || 0);
      const valRaw = Number(getAssetRawValueAtDate(asset, todayStr) || 0);
      const cur = asset.currency || baseCur;
      const ac = String(asset.assetClass || 'cash').toLowerCase();
      // Exakt identische Makro-Klassifikation wie AllocationReport & PensionPerformanceReport:
      // Vorsorge (2. Säule / PK & Säule 3a inkl. 3a-Fonds & Vorsorgefonds) hat IMMER Vorrang vor Wertschriften!
      const isPension = ac.includes('pension');
      const isPillar2 = ac === 'pension_cash';
      const isPillar3a = isPension && !isPillar2;
      const isSec = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac);
      const shares = isSec ? Number(getAssetSharesAtDate(asset, todayStr) || 0) : 0;
      const price = isSec ? Number(getAssetPriceAtDate(asset, todayStr) || 0) : 0;
      const isCard = ac === 'credit_card';
      const isDebt = ac === 'mortgage' || (isCard && valBase < 0);
      const isCash = ac === 'cash';
      const isRealEstate = ac === 'realestate';
      const isMortgage = ac === 'mortgage';
      const isManaged = ac === 'managed_fund';

      let groupKey = 'liquid';
      if (isPension) groupKey = 'pension';
      else if (isCash || isCard) groupKey = 'liquid';
      else if (['stock', 'fund', 'crypto', 'managed_fund'].includes(ac)) groupKey = 'invest';
      else if (isRealEstate || isMortgage) groupKey = 'home';

      return {
        asset,
        valBase,
        valRaw,
        cur,
        ac,
        isSec,
        shares,
        price,
        isCard,
        isDebt,
        isPension,
        isPillar2,
        isPillar3a,
        isCash,
        isRealEstate,
        isManaged,
        groupKey,
        bankName: asset.bankName || safeT('unknown', 'Unbekannt'),
        categoryName: asset.categoryName || safeT('catGeneral', 'Allgemein')
      };
    });

    enriched.sort((a, b) => {
      const pinDiff = (b.asset.isPinned ? 1 : 0) - (a.asset.isPinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      const orderDiff = Number(a.asset.pinOrder || 999) - Number(b.asset.pinOrder || 999);
      if (a.asset.isPinned && b.asset.isPinned && orderDiff !== 0) return orderDiff;
      return Math.abs(b.valBase) - Math.abs(a.valBase);
    });

    const activeOnlyEnriched = enriched.filter(e => !e.asset._effectiveArchived);
    const pinnedItems = activeOnlyEnriched.filter(e => e.asset.isPinned);

    // KPI-Summen zählen ausschliesslich aktive (nicht archivierte) Konten/Assets — Archiv-Einblendung verfälscht nie das Nettovermögen!
    const totalNet = activeOnlyEnriched.reduce((s, e) => s + e.valBase, 0);
    const totalPositiveAssets = activeOnlyEnriched.reduce((s, e) => s + Math.max(0, e.valBase), 0);
    const totalLiquid = activeOnlyEnriched.filter(e => e.groupKey === 'liquid').reduce((s, e) => s + e.valBase, 0);
    const totalInvest = activeOnlyEnriched.filter(e => e.groupKey === 'invest').reduce((s, e) => s + e.valBase, 0);
    const totalPension = activeOnlyEnriched.filter(e => e.groupKey === 'pension').reduce((s, e) => s + e.valBase, 0);
    const totalPillar2 = activeOnlyEnriched.filter(e => e.isPillar2).reduce((s, e) => s + e.valBase, 0);
    const totalPillar3a = activeOnlyEnriched.filter(e => e.isPillar3a).reduce((s, e) => s + e.valBase, 0);
    const totalHome = activeOnlyEnriched.filter(e => e.groupKey === 'home').reduce((s, e) => s + e.valBase, 0);
    const totalCardsDebt = activeOnlyEnriched.filter(e => e.isCard && e.valBase < 0).reduce((s, e) => s + Math.abs(e.valBase), 0);

    const budget = data?.budget || {};
    const monthlyIncome = (budget.incomeSources || []).reduce((s, i) => s + toMonthlyAmount(i), 0);
    const monthlyExpenses =
      (budget.expenses || []).reduce((s, e) => s + toMonthlyAmount(e), 0) +
      (budget.subscriptions || []).reduce((s, sub) => s + toMonthlyAmount(sub), 0);
    const monthlySurplus = monthlyIncome - monthlyExpenses;

    const counts = {
      ALL: enriched.length,
      liquid: enriched.filter(e => e.groupKey === 'liquid').length,
      invest: enriched.filter(e => e.groupKey === 'invest').length,
      pension: enriched.filter(e => e.groupKey === 'pension').length,
      home: enriched.filter(e => e.groupKey === 'home').length
    };

    const recent = [];
    enriched.forEach(item => {
      (item.asset.bookings || []).forEach(bk => {
        if (!bk || bk._isAutoValuation || !bk.date) return;
        recent.push({ bk, asset: item.asset, cur: item.cur, bankName: item.bankName });
      });
    });
    recent.sort((a, b) => String(b.bk.date).localeCompare(String(a.bk.date)) || Number(b.bk._timestamp || 0) - Number(a.bk._timestamp || 0));

    // Segmentierte Zusammensetzung für den Hero-Balken
    const compDenom = Math.max(1, Math.max(0, totalLiquid) + Math.max(0, totalInvest) + Math.max(0, totalPension) + Math.max(0, totalHome));
    const composition = [
      { id: 'liquid', label: safeT('tileFilterLiquid', 'Konten & Karten'), val: Math.max(0, totalLiquid), pct: (Math.max(0, totalLiquid) / compDenom) * 100, color: 'bg-emerald-500' },
      { id: 'invest', label: safeT('tileFilterInvest', 'Wertschriften'), val: Math.max(0, totalInvest), pct: (Math.max(0, totalInvest) / compDenom) * 100, color: 'bg-blue-500' },
      { id: 'pension', label: safeT('tileFilterPension', 'Vorsorge'), val: Math.max(0, totalPension), pct: (Math.max(0, totalPension) / compDenom) * 100, color: 'bg-teal-500' },
      { id: 'home', label: safeT('tileFilterHome', 'Wohnen'), val: Math.max(0, totalHome), pct: (Math.max(0, totalHome) / compDenom) * 100, color: 'bg-amber-500' }
    ].filter(s => s.pct > 0.5);

    return {
      enriched,
      pinnedItems,
      totalNet,
      totalPositiveAssets,
      totalLiquid,
      totalInvest,
      totalPension,
      totalPillar2,
      totalPillar3a,
      totalHome,
      totalCardsDebt,
      monthlySurplus,
      counts,
      composition,
      recent: recent.slice(0, 8)
    };
  }, [allHubAssets, data?.budget, todayStr, baseCur, showArchived]);

  useEffect(() => {
    const bankExistsInData = (data?.banks || []).some(b => b && b.name === selectedBankName && (showArchived || !b.isArchived));
    if (selectedBankName && !bankExistsInData && !hubData.enriched.some(e => e.bankName === selectedBankName)) {
      setSelectedBankName(null);
      setSelectedBankCategory('ALL');
    }
  }, [hubData.enriched, data?.banks, selectedBankName, showArchived]);

  // Synchronisiert den aktuellen Bank-/Kategorie-Standort live mit der LocationTrailBar oben
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('finbundle-tilehub-location', {
      detail: { bankName: selectedBankName || null, categoryName: selectedBankCategory !== 'ALL' ? selectedBankCategory : null }
    }));
    return () => {
      window.dispatchEvent(new CustomEvent('finbundle-tilehub-location', { detail: { bankName: null, categoryName: null } }));
    };
  }, [selectedBankName, selectedBankCategory]);

  // Reagiert auf Klicks in der LocationTrailBar (z.B. 'Konten' oder Bank-Name)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onNavEvent = (ev) => {
      const detail = ev?.detail || {};
      if (detail.resetToRoot) {
        setSelectedBankName(null);
        setSelectedBankCategory('ALL');
      } else if (detail.bankName) {
        setBrowseMode('folders');
        setSelectedBankName(detail.bankName);
        setSelectedBankCategory(detail.categoryName || 'ALL');
      }
    };
    window.addEventListener('finbundle-tilehub-navigate', onNavEvent);
    return () => window.removeEventListener('finbundle-tilehub-navigate', onNavEvent);
  }, []);

  // Reagiert auf Android '<' Zurück-Button: Kategorie -> Bank -> Root-Übersicht
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onTileHubBack = (ev) => {
      if (selectedBankCategory && selectedBankCategory !== 'ALL') {
        ev.preventDefault();
        setSelectedBankCategory('ALL');
      } else if (selectedBankName) {
        ev.preventDefault();
        setSelectedBankName(null);
        setSelectedBankCategory('ALL');
      }
    };
    window.addEventListener('finbundle-tilehub-back', onTileHubBack);
    return () => window.removeEventListener('finbundle-tilehub-back', onTileHubBack);
  }, [selectedBankName, selectedBankCategory]);

  const hasSearch = searchQuery.trim().length > 0;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hubData.enriched.filter(item => {
      if (activeFilter !== 'ALL' && item.groupKey !== activeFilter) return false;
      if (q) {
        const hay = `${item.asset.name || ''} ${item.bankName} ${item.categoryName} ${item.asset.ticker || ''} ${item.asset.isin || ''} ${item.cur}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hubData.enriched, activeFilter, searchQuery]);

  const bankSummaries = useMemo(() => {
    const map = new Map();
    const q = searchQuery.trim().toLowerCase();

    // WICHTIG (RC17 Fix a/b): Alle sichtbaren Banken aus data.banks aufnehmen — auch brandneue, noch leere Banken (0 Assets)!
    if (activeFilter === 'ALL') {
      (data?.banks || []).forEach(b => {
        if (!b || !b.name) return;
        if (b.isArchived && !showArchived) return;
        if (q && !b.name.toLowerCase().includes(q)) return;
        const catsMap = new Map();
        (b.children || []).forEach(ch => {
          if (ch && ch.type === 'category' && (showArchived || !ch.isArchived)) {
            catsMap.set(ch.name, 0);
          }
        });
        map.set(b.name, {
          bankName: b.name,
          bankNode: b,
          items: [],
          totalBase: 0,
          categories: catsMap,
          categoryNodes: (b.children || []).filter(ch => ch && ch.type === 'category' && (showArchived || !ch.isArchived))
        });
      });
    }

    filteredItems.forEach(item => {
      const bKey = item.bankName;
      const bNode = bankNodeMap[bKey] || null;
      if (bNode && bNode.isArchived && !showArchived) return;
      if (!map.has(bKey)) {
        map.set(bKey, {
          bankName: bKey,
          bankNode: bNode,
          items: [],
          totalBase: 0,
          categories: new Map(),
          categoryNodes: (bNode?.children || []).filter(ch => ch && ch.type === 'category' && (showArchived || !ch.isArchived))
        });
      }
      const grp = map.get(bKey);
      grp.items.push(item);
      grp.totalBase += item.valBase;
      const catName = item.categoryName;
      grp.categories.set(catName, (grp.categories.get(catName) || 0) + 1);
    });

    return Array.from(map.values()).sort((a, b) => {
      if (Boolean(a.bankNode?.isArchived) !== Boolean(b.bankNode?.isArchived)) {
        return a.bankNode?.isArchived ? 1 : -1;
      }
      return Math.abs(b.totalBase) - Math.abs(a.totalBase);
    });
  }, [filteredItems, bankNodeMap, data?.banks, activeFilter, showArchived, searchQuery]);

  const activeBankSummary = useMemo(
    () => (selectedBankName ? bankSummaries.find(b => b.bankName === selectedBankName) || null : null),
    [selectedBankName, bankSummaries]
  );

  const activeBankVisibleItems = useMemo(() => {
    if (!activeBankSummary) return [];
    if (selectedBankCategory === 'ALL') return activeBankSummary.items;
    return activeBankSummary.items.filter(it => it.categoryName === selectedBankCategory);
  }, [activeBankSummary, selectedBankCategory]);

  const firstBookingAssetId = (
    (activeBankVisibleItems[0]?.asset?.id) ||
    (hubData.pinnedItems[0]?.asset?.id) ||
    (hubData.enriched.find(e => e.isCash)?.asset?.id) ||
    hubData.enriched[0]?.asset?.id ||
    null
  );

  const openAssetDetail = (asset) => {
    if (setActiveReport) setActiveReport(null);
    if (setSelectedNode) setSelectedNode({ ...asset, selectedBooking: null });
    if (setIsTreeVisible) setIsTreeVisible(false);
  };

  const openQuickBookingForAsset = (e, asset) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (setModalObj) setModalObj({ type: 'addBooking', assetId: asset.id });
  };

  const getAssetIconMeta = (item) => {
    if (item.isCard) return { icon: 'CreditCard', cls: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300' };
    if (item.isSec) return { icon: 'TrendingUp', cls: 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300' };
    if (item.isPension) return { icon: 'Shield', cls: 'bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-300' };
    if (item.ac === 'mortgage') return { icon: 'Home', cls: 'bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300' };
    if (item.isRealEstate) return { icon: 'Home', cls: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300' };
    return { icon: 'Wallet', cls: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300' };
  };

  const toggleBankCollapse = (bankName) => {
    setCollapsedBanks(prev => ({ ...prev, [bankName]: !prev[bankName] }));
  };

  const allCollapsed = bankSummaries.length > 0 && bankSummaries.every(b => Boolean(collapsedBanks[b.bankName]));
  const toggleCollapseAll = () => {
    const next = {};
    if (!allCollapsed) {
      bankSummaries.forEach(b => { next[b.bankName] = true; });
    }
    setCollapsedBanks(next);
  };

  const tileGridCls = 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3';

  const renderAccountTile = (item, showBankSub = false) => {
    const { asset, valBase, valRaw, cur, isCard, isSec, shares, price } = item;
    const meta = getAssetIconMeta(item);
    const cardLimit = Number(asset.cardLimit || 0);
    const cardUsed = isCard && valRaw < 0 ? Math.abs(valRaw) : 0;
    const cardPct = cardLimit > 0 ? Math.min(100, (cardUsed / cardLimit) * 100) : 0;

    return (
      <div
        key={asset.id}
        onClick={() => openAssetDetail(asset)}
        className={`fb-android-tile group relative p-4 rounded-2xl border hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer flex flex-col justify-between gap-3 select-none h-full ${
          asset._effectiveArchived
            ? 'bg-slate-50/90 dark:bg-slate-900/60 border-dashed border-slate-300 dark:border-slate-700 opacity-80'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {AssetLogo && showLogos ? (
              <div className="shrink-0 rounded-xl bg-white dark:bg-white/95 p-0.5 shadow-xs border border-slate-100 dark:border-slate-700/60">
                <AssetLogo
                  node={asset}
                  logoCache={data?.logoCache}
                  enabled={true}
                  size={36}
                  fallbackIcon={meta.icon}
                  fallbackColor={meta.cls}
                  fallbackIconSize={18}
                  rounded="rounded-lg"
                />
              </div>
            ) : (
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.cls}`}>
                <Icon name={meta.icon} size={18} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div
                className="font-bold text-[13.5px] sm:text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 break-words"
                title={asset.name}
              >
                {asset.name}
                {asset.isPinned && (
                  <Icon name="Bookmark" size={11} className="text-amber-500 inline ml-1.5 align-middle" />
                )}
                {(asset.isArchived || asset._bankArchived) && (
                  <span className="ml-1.5 px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[9px] font-bold uppercase align-middle">
                    {asset.isArchived ? safeT('isArchived', 'Archiviert') : safeT('labelBankArchivedShort', 'Institut archiviert')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                {asset.ticker && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 font-mono font-bold text-[10px] leading-none">
                    {asset.ticker}
                  </span>
                )}
                <span className="truncate max-w-full">
                  {showBankSub ? `${item.bankName} · ${item.categoryName}` : item.categoryName}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {asset.isArchived ? (
              updateTreeData && (
                <button
                  type="button"
                  onClick={(e) => toggleArchiveNodeById(e, asset.id, false, asset.name)}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 text-slate-600 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  title={safeT('btnUnarchive', 'Wiederherstellen')}
                >
                  <Icon name="RotateCcw" size={12} />
                  <span>{safeT('btnUnarchive', 'Wiederherstellen')}</span>
                </button>
              )
            ) : (
              <>
                {updateTreeData && !asset._bankArchived && (
                  <button
                    type="button"
                    onClick={(e) => toggleArchiveNodeById(e, asset.id, true, asset.name)}
                    className="w-7 h-7 rounded-lg text-slate-300 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center opacity-45 group-hover:opacity-100 transition-all cursor-pointer"
                    title={safeT('btnArchiveOnly', 'Archivieren')}
                  >
                    <Icon name="Archive" size={12} />
                  </button>
                )}
                {!asset._effectiveArchived && (
                  <button
                    type="button"
                    onClick={(e) => openQuickBookingForAsset(e, asset)}
                    className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 active:scale-95 text-emerald-700 dark:text-emerald-300 hover:text-white border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center transition-all cursor-pointer"
                    title={`${safeT('bkHomeNewBooking', 'Neue Buchung')}: ${asset.name}`}
                  >
                    <Icon name="Plus" size={17} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="space-y-1.5 pt-1 mt-auto">
          <div className="flex items-baseline justify-between gap-2">
            <span className={`text-base sm:text-lg font-extrabold font-mono tabular-nums tracking-tight ${valRaw < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
              {fmt(valRaw, cur)}
            </span>
            {cur !== baseCur && (
              <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                ≈ {fmt(valBase, baseCur)}
              </span>
            )}
          </div>

          {isSec && shares > 0 && (
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-1.5 border-t border-slate-100 dark:border-slate-800">
              <span>{isPrivacyMode ? '••••' : shares.toLocaleString('de-CH', { maximumFractionDigits: 4 })} {safeT('labelPcs', 'Stk.')}</span>
              {price > 0 && <span>@ {isPrivacyMode ? `•••• ${cur}` : `${price.toFixed(2)} ${cur}`}</span>}
            </div>
          )}

          {isCard && cardLimit > 0 && (
            <div className="pt-1 space-y-1">
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${cardPct > 80 ? 'bg-rose-500' : (cardPct > 50 ? 'bg-amber-500' : 'bg-indigo-500')}`}
                  style={{ width: `${cardPct.toFixed(1)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>{cardPct.toFixed(0)} % {safeT('tileHubCardUsed', 'genutzt')}</span>
                <span>{safeT('labelCardLimit', 'Limit')}: {fmt(cardLimit, cur)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-8 max-w-6xl mx-auto">

      {/* 1. RUHIGE, GRADIENTFREIE VERMÖGENSKARTE (SWISS EDITORIAL DESIGN) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {safeT('labelNetWorth', 'Nettovermögen')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {profileBadgeLabel}
              </span>
            </div>
            <div className="text-2xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1">
              {fmt(hubData.totalNet)}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
              {hubData.enriched.length} {safeT('tileHubAccountsCount', 'Konten & Assets')} · {bankSummaries.length} {safeT('tileHubBanksShort', 'Banken')}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'settings', initialTab: 'profile' })}
              className="fb-touch-btn px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
              title={safeT('tabProfileDesign', 'Profil & Design')}
            >
              <Icon name="SlidersHorizontal" size={14} className="text-slate-500 dark:text-slate-400" />
              <span className="hidden sm:inline">{safeT('tabProfileDesign', 'Profil & Design')}</span>
            </button>
          </div>
        </div>

        {/* Segmentierter Vermögens-Zusammensetzungs-Balken (flach & präzise) */}
        {hubData.composition.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex gap-0.5">
              {hubData.composition.map(seg => (
                <div
                  key={seg.id}
                  className={`h-full first:rounded-l-full last:rounded-r-full ${seg.color} transition-all duration-300`}
                  style={{ width: `${Math.max(2, seg.pct).toFixed(1)}%` }}
                  title={`${seg.label}: ${seg.pct.toFixed(1)}%`}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {hubData.composition.map(seg => (
                <span key={seg.id} className="inline-flex items-center gap-1.5 font-medium">
                  <span className={`w-2 h-2 rounded-full ${seg.color}`} />
                  <span>{seg.label}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">{seg.pct.toFixed(0)}%</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Sekundär-KPIs (100% Summengleichheit mit Nettovermögen & AllocationReport, klickbar als Filter) */}
        <div className={`grid grid-cols-1 ${hubData.counts.home > 0 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'} gap-2.5 pt-1`}>
          <div
            onClick={() => { setActiveFilter(activeFilter === 'liquid' ? 'ALL' : 'liquid'); setSelectedBankCategory('ALL'); }}
            className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
              activeFilter === 'liquid'
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700'
                : 'bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-700/70'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate">{safeT('bkHomeLiquidCash', 'Liquides Guthaben')}</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400 shrink-0">{hubData.counts.liquid}</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-1 truncate">
              {fmt(hubData.totalLiquid)}
            </div>
            {hubData.totalCardsDebt > 0 ? (
              <div className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-0.5 truncate">
                {safeT('tileHubCardOpen', 'Karten offen')}: −{fmt(hubData.totalCardsDebt)}
              </div>
            ) : (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {hubData.counts.liquid} {safeT('tileHubCashItems', 'Konten / Karten')}
              </div>
            )}
          </div>

          {allowSecurities && hubData.counts.invest > 0 ? (
            <div
              onClick={() => { setActiveFilter(activeFilter === 'invest' ? 'ALL' : 'invest'); setSelectedBankCategory('ALL'); }}
              className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                activeFilter === 'invest'
                  ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-400 dark:border-blue-700'
                  : 'bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-700/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                  <span className="truncate">{safeT('tileHubInvestments', 'Wertschriften & Fonds')}</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">{hubData.counts.invest}</span>
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-1 truncate">
                {fmt(hubData.totalInvest)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {hubData.counts.invest} {safeT('tileHubPositions', 'Positionen')}
              </div>
            </div>
          ) : (
            <div
              onClick={() => {
                if (!allowBudget) return;
                setViewMode && setViewMode('budget');
                setActiveReport && setActiveReport(null);
                setSelectedNode && setSelectedNode(null);
              }}
              className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span>{safeT('bkHomeMonthlyBudget', 'Budget / Monat')}</span>
              </div>
              <div className={`text-base sm:text-lg font-extrabold font-mono tabular-nums mt-1 truncate ${hubData.monthlySurplus >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {hubData.monthlySurplus >= 0 ? '+' : ''}{fmt(hubData.monthlySurplus)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {safeT('tileHubTapBudget', 'Tippen für Budget')}
              </div>
            </div>
          )}

          {hubData.counts.pension > 0 ? (
            <div
              onClick={() => { setActiveFilter(activeFilter === 'pension' ? 'ALL' : 'pension'); setSelectedBankCategory('ALL'); }}
              className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                activeFilter === 'pension'
                  ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-400 dark:border-teal-700'
                  : 'bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-700/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                  <span className="truncate">{safeT('tileHubPension', 'Vorsorge (2. / 3a)')}</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">{hubData.counts.pension}</span>
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-1 truncate">
                {fmt(hubData.totalPension)}
              </div>
              {hubData.totalPillar2 > 0 && hubData.totalPillar3a > 0 ? (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                  <span className="whitespace-nowrap">{safeT('tileHubPillar2Short', 'PK')}: {fmt(hubData.totalPillar2)}</span>
                  <span className="whitespace-nowrap">{safeT('tileHubPillar3aShort', '3a')}: {fmt(hubData.totalPillar3a)}</span>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {hubData.counts.pension} {safeT('tileHubPensionAccounts', 'Vorsorgekonten')}
                </div>
              )}
            </div>
          ) : (
            <div
              onClick={() => setModalObj && setModalObj({ type: 'addBank' })}
              className="p-3.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 flex flex-col justify-center cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold text-xs">
                <Icon name="PlusCircle" size={15} className="text-blue-500" />
                <span>{safeT('btnAddBank', 'Neue Bank / Konto')}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {safeT('tileHubAddAccountSub', 'Bank, Karte oder Depot hinzufügen')}
              </div>
            </div>
          )}

          {hubData.counts.home > 0 && (
            <div
              onClick={() => { setActiveFilter(activeFilter === 'home' ? 'ALL' : 'home'); setSelectedBankCategory('ALL'); }}
              className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                activeFilter === 'home'
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-400 dark:border-amber-700'
                  : 'bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-700/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="truncate">{safeT('tileFilterHome', 'Wohnen')}</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">{hubData.counts.home}</span>
              </div>
              <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-1 truncate">
                {fmt(hubData.totalHome)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {hubData.counts.home} {safeT('tileHubPositions', 'Positionen')}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. EINZEILIGE KONTEN-AKTIONSLEISTE (Desktop: nur Konten-Aktionen ohne MenuBar-Duplikate; Android-Shell: + schnelle Markt-Editoren) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto sm:overflow-visible sm:flex-wrap pb-1 sm:pb-0 finspa-scrollbar-thin">
          {firstBookingAssetId && (
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'addBooking', assetId: firstBookingAssetId, allowAccountSelect: true })}
              className="fb-touch-btn px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              title={safeT('hintSelectBookingAccount', 'Wähle im Dialog das gewünschte Konto oder Depot aus.')}
            >
              <Icon name="Plus" size={14} className="text-white" />
              <span>{safeT('bkHomeNewBooking', 'Neue Buchung')}</span>
            </button>
          )}

          {allowPdf && (
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'pdfImport' })}
              className="fb-touch-btn px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Icon name="FileText" size={14} className="text-indigo-500" />
              <span>{safeT('tileHubScanReceipt', 'Beleg scannen')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setModalObj && setModalObj({ type: 'manageRecurring' })}
            className="fb-touch-btn px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Icon name="Calendar" size={14} className="text-slate-500 dark:text-slate-400" />
            <span>{safeT('menuRecurringBookings', 'Daueraufträge')}</span>
          </button>

          <button
            type="button"
            onClick={() => setModalObj && setModalObj({ type: 'addBank' })}
            className="fb-touch-btn px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Icon name="Building" size={14} className="text-emerald-500" />
            <span>+ {safeT('btnNewBankShort', 'Neue Bank')}</span>
          </button>

          {(data?.banks || []).length > 0 && (
            <button
              type="button"
              onClick={() => {
                const targetBank = activeBankSummary?.bankNode || (data?.banks || []).find(b => !b.isArchived) || (data?.banks || [])[0];
                const matchingCat = activeBankSummary && selectedBankCategory !== 'ALL'
                  ? (activeBankSummary.categoryNodes || []).find(c => c.name === selectedBankCategory)
                  : null;
                setModalObj && setModalObj({ type: 'addAsset', parentId: matchingCat?.id || targetBank?.id });
              }}
              className="fb-touch-btn px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Icon name="PlusCircle" size={14} className="text-blue-500" />
              <span>+ {safeT('btnNewAssetShort', 'Neues Asset')}</span>
            </button>
          )}

          {typeof setShowArchived === 'function' && (archivedStats.total > 0 || showArchived) && (
            <button
              type="button"
              onClick={() => setShowArchived(v => !v)}
              className={`fb-touch-btn px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                showArchived
                  ? 'bg-slate-200/80 dark:bg-slate-800 border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-400 text-slate-500 dark:text-slate-400'
              }`}
              title={safeT('toggleShowArchived', 'Archivierte Banken & Assets ein-/ausblenden')}
            >
              <Icon name="Archive" size={13} className="text-slate-500 dark:text-slate-400" />
              <span>{safeT('labelArchiveShort', 'Archiv')}</span>
              {archivedStats.total > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                  showArchived ? 'bg-slate-700 text-white dark:bg-slate-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}>
                  {archivedStats.total}
                </span>
              )}
            </button>
          )}

          {/* Zusätzliche Vollbild-Modul-Pills nur in der Mobile-/Android-Shell (auf Desktop stehen sie bereits direkt oben in der Menüleiste) */}
          {activePlatform?.useMobileShell && allowTradingAgent && (
            <button
              type="button"
              onClick={() => {
                setViewMode && setViewMode('tradingAgent');
                setActiveReport && setActiveReport(null);
                setSelectedNode && setSelectedNode(null);
              }}
              className="fb-touch-btn px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Icon name="TrendingUp" size={14} className="text-amber-500" />
              <span>{safeT('wsNavTradingAgent', 'Trading Agent')}</span>
            </button>
          )}

          {activePlatform?.useMobileShell && allowLiveEditor && (
            <button
              type="button"
              onClick={() => {
                setViewMode && setViewMode('liveEditor');
                setActiveReport && setActiveReport(null);
                setSelectedNode && setSelectedNode(null);
              }}
              className="fb-touch-btn px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Icon name="Cloud" size={14} className="text-sky-500" />
              <span>{safeT('wsNavLiveEditor', 'API LiveEditor')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. FILTER-PILLS, ANSICHTS-UMSCHALTER (BANKEN-ORDNER vs. ALLE KACHELN) & GLOBALE SUCHE */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 overflow-x-auto finspa-scrollbar pb-0.5 lg:pb-0">
          {[
            { id: 'ALL', label: `${safeT('filterCategoryAll', 'Alle')} (${hubData.counts.ALL})` },
            ...(hubData.counts.liquid > 0 ? [{ id: 'liquid', label: `${safeT('tileFilterLiquid', 'Konten & Karten')} (${hubData.counts.liquid})` }] : []),
            ...(hubData.counts.invest > 0 ? [{ id: 'invest', label: `${safeT('tileFilterInvest', 'Wertschriften')} (${hubData.counts.invest})` }] : []),
            ...(hubData.counts.pension > 0 ? [{ id: 'pension', label: `${safeT('tileFilterPension', 'Vorsorge')} (${hubData.counts.pension})` }] : []),
            ...(hubData.counts.home > 0 ? [{ id: 'home', label: `${safeT('tileFilterHome', 'Wohnen')} (${hubData.counts.home})` }] : [])
          ].map(pill => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setActiveFilter(pill.id);
                  setSelectedBankCategory('ALL');
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => changeBrowseMode('folders')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                browseMode === 'folders'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
              title={safeT('tileHubModeFoldersTip', 'Kompakte Bank-Ordner-Ansicht für grosse Baumstrukturen')}
            >
              <Icon name="FolderOpen" size={13} />
              <span>{safeT('tileHubModeFolders', 'Banken')}</span>
            </button>
            <button
              type="button"
              onClick={() => changeBrowseMode('all')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                browseMode === 'all'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
              title={safeT('tileHubModeAllTip', 'Alle Kacheln direkt mit einklappbaren Bank-Sektionen')}
            >
              <Icon name="LayoutGrid" size={13} />
              <span>{safeT('tileHubModeAll', 'Alle Kacheln')}</span>
            </button>
          </div>

          <div className="relative flex-1 sm:w-56 min-w-[160px]">
            <Icon name="Search" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={safeT('tileSearchPlaceholder', 'Konto, Bank oder Ticker...')}
              className="w-full pl-8 pr-7 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <Icon name="X" size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {lastArchiveUndo && (
        <div className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 flex items-center justify-between gap-3 text-xs animate-fade-in">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 min-w-0">
            <Icon name="Archive" size={13} className="text-slate-500 shrink-0" />
            <span className="truncate">
              <strong>{lastArchiveUndo.name}</strong>{' '}
              {lastArchiveUndo.nextArchived
                ? safeT('msgArchived', 'wurde archiviert.')
                : safeT('msgUnarchived', 'wurde wiederhergestellt.')}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => toggleArchiveNodeById(e, lastArchiveUndo.id, lastArchiveUndo.prevArchived, lastArchiveUndo.name, true)}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Icon name="RotateCcw" size={11} />
              <span>{safeT('btnUndo', 'Rückgängig')}</span>
            </button>
            <button
              type="button"
              onClick={() => setLastArchiveUndo(null)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              title={safeT('btnClose', 'Schliessen')}
            >
              <Icon name="X" size={12} />
            </button>
          </div>
        </div>
      )}

      {/* 4. HAUPTBEREICH: GLOBALE SUCHE | BANK-DRILLDOWN (EBENE 1 & 2) | ALLE-KACHELN-ACCORDION */}
      {bankSummaries.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
          <Icon name="Wallet" size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {hubData.enriched.length === 0
              ? safeT('tileHubEmptyTitle', 'Noch keine Konten oder Assets angelegt')
              : safeT('tileHubNoFilterMatch', 'Keine Konten für diesen Filter gefunden')}
          </div>
          {hubData.enriched.length === 0 ? (
            <button
              type="button"
              onClick={() => setModalObj && setModalObj({ type: 'addBank' })}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              + {safeT('btnAddBank', 'Erste Bank / Konto anlegen')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setActiveFilter('ALL'); setSearchQuery(''); setSelectedBankName(null); setSelectedBankCategory('ALL'); }}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
            >
              {safeT('btnResetFilter', 'Filter zurücksetzen')}
            </button>
          )}
        </div>
      ) : hasSearch ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            <span>{safeT('tileHubSearchResults', 'Suchtreffer')} ({filteredItems.length})</span>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-blue-600 dark:text-blue-400 normal-case font-bold cursor-pointer"
            >
              {safeT('btnResetFilter', 'Filter zurücksetzen')}
            </button>
          </div>
          <div className={`grid ${tileGridCls} gap-3`}>
            {filteredItems.map(item => renderAccountTile(item, true))}
          </div>
        </div>
      ) : browseMode === 'folders' ? (
        activeBankSummary ? (
          /* EBENE 2: GEÖFFNETE BANK MIT BREADCRUMB, KATEGORIE-TABS & BANK-SUMME */
          <div className="space-y-3.5">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800/70 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => { setSelectedBankName(null); setSelectedBankCategory('ALL'); }}
                    className="fb-touch-btn px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-600 text-blue-700 dark:text-blue-300 hover:text-white border border-blue-200 dark:border-blue-800 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <Icon name="ChevronLeft" size={15} />
                    <span>{safeT('tileHubAllBanks', 'Alle Banken')}</span>
                  </button>
                  <div className="flex items-center gap-2.5 min-w-0">
                    {AssetLogo && showLogos && activeBankSummary.bankNode ? (
                      <div className="shrink-0 rounded-xl bg-white dark:bg-white/95 p-0.5 border border-slate-100 dark:border-slate-700/60 shadow-xs">
                        <AssetLogo
                          node={activeBankSummary.bankNode}
                          logoCache={data?.logoCache}
                          enabled={true}
                          size={32}
                          fallbackIcon="Building"
                          fallbackColor="text-blue-600"
                          fallbackIconSize={16}
                          rounded="rounded-lg"
                        />
                      </div>
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                        <Icon name="Building" size={16} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">
                        {activeBankSummary.bankName}
                      </h3>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {activeBankSummary.items.length} {safeT('tileHubAccountsCount', 'Konten & Assets')}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {safeT('labelTotalShort', 'Total')}
                  </div>
                  <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                    {fmt(activeBankSummary.totalBase)}
                  </div>
                </div>
              </div>

              {/* Bank-Verwaltungsleiste: + Neues Asset, + Kategorie, Details & Archivieren */}
              {activeBankSummary.bankNode && (
                <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const matchingCat = selectedBankCategory !== 'ALL'
                        ? (activeBankSummary.categoryNodes || []).find(c => c.name === selectedBankCategory)
                        : null;
                      setModalObj && setModalObj({
                        type: 'addAsset',
                        parentId: matchingCat?.id || activeBankSummary.bankNode.id
                      });
                    }}
                    className="fb-touch-btn px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Icon name="Plus" size={14} className="text-white" />
                    <span>{safeT('btnNewAssetShort', 'Neues Asset')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (setActiveReport) setActiveReport(null);
                      if (setSelectedNode) setSelectedNode(activeBankSummary.bankNode);
                    }}
                    className="fb-touch-btn px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Icon name="Settings" size={13} />
                    <span>{safeT('labelDetails', 'Details')}</span>
                  </button>

                  {updateTreeData && (
                    <button
                      type="button"
                      onClick={(e) => toggleArchiveNodeById(e, activeBankSummary.bankNode.id, !activeBankSummary.bankNode.isArchived, activeBankSummary.bankName)}
                      className={`fb-touch-btn px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ml-auto transition-colors ${
                        activeBankSummary.bankNode.isArchived
                          ? 'bg-white dark:bg-slate-800 border-emerald-400 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white'
                          : 'bg-transparent border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon name={activeBankSummary.bankNode.isArchived ? 'RotateCcw' : 'Archive'} size={13} />
                      <span>{activeBankSummary.bankNode.isArchived ? safeT('btnUnarchive', 'Wiederherstellen') : safeT('btnArchiveOnly', 'Archivieren')}</span>
                    </button>
                  )}
                </div>
              )}

              {activeBankSummary.categories.size > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 border-t border-slate-100 dark:border-slate-800 finspa-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedBankCategory('ALL')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedBankCategory === 'ALL'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {safeT('filterCategoryAll', 'Alle')} ({activeBankSummary.items.length})
                  </button>
                  {Array.from(activeBankSummary.categories.entries()).map(([catName, cnt]) => {
                    const active = selectedBankCategory === catName;
                    return (
                      <button
                        key={catName}
                        type="button"
                        onClick={() => setSelectedBankCategory(catName)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {catName} ({cnt})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {activeBankVisibleItems.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
                <Icon name="Wallet" size={30} className="mx-auto text-slate-300 dark:text-slate-600" />
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {safeT('tileHubEmptyBankTitle', 'Diese Bank enthält noch keine Konten oder Wertschriften')}
                </div>
                {activeBankSummary.bankNode && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalObj && setModalObj({ type: 'addAsset', parentId: activeBankSummary.bankNode.id })}
                      className="fb-touch-btn px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Icon name="Plus" size={14} className="text-white" />
                      <span>{safeT('btnAddFirstAsset', 'Erstes Konto / Asset hinzufügen')}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className={`grid ${tileGridCls} gap-3`}>
                {activeBankVisibleItems.map(item => renderAccountTile(item, false))}
              </div>
            )}
          </div>
        ) : (
          /* EBENE 1: ANGEPINNTE FAVORITEN + EINHEITLICHE BANK-ORDNER-KACHELN MIT ANTEILSBALKEN */
          <div className="space-y-5">
            {hubData.pinnedItems.length > 0 && activeFilter === 'ALL' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    <Icon name="Bookmark" size={13} />
                    <span>{safeT('tileHubFavorites', 'Favoriten (Schnellzugriff)')}</span>
                    <span className="text-[11px] font-bold text-slate-400">({hubData.pinnedItems.length})</span>
                  </div>
                </div>
                <div className={`grid ${tileGridCls} gap-3`}>
                  {hubData.pinnedItems.slice(0, 6).map(item => renderAccountTile(item, true))}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Icon name="Building" size={13} className="text-blue-500" />
                  <span>{safeT('tileHubBanksTitle', 'Banken & Depots')}</span>
                  <span className="text-[11px] font-bold text-slate-400">({bankSummaries.length})</span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                  {safeT('tileHubTapBankHint', 'Bank antippen zum Öffnen')}
                </span>
              </div>

              <div className={`grid ${tileGridCls} gap-3`}>
                {bankSummaries.map(bankGrp => {
                  const catList = Array.from(bankGrp.categories.entries()).slice(0, 3);
                  const moreCats = bankGrp.categories.size - catList.length;
                  const sharePct = hubData.totalPositiveAssets > 0
                    ? Math.min(100, (Math.max(0, bankGrp.totalBase) / hubData.totalPositiveAssets) * 100)
                    : 0;
                  return (
                    <div
                      key={bankGrp.bankName}
                      onClick={() => { setSelectedBankName(bankGrp.bankName); setSelectedBankCategory('ALL'); }}
                      className={`fb-android-tile group p-4 rounded-2xl border hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer flex flex-col justify-between gap-3 select-none h-full ${
                        bankGrp.bankNode?.isArchived
                          ? 'bg-slate-50/90 dark:bg-slate-900/60 border-dashed border-slate-300 dark:border-slate-700 opacity-80'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          {AssetLogo && showLogos && bankGrp.bankNode ? (
                            <div className="shrink-0 rounded-xl bg-white dark:bg-white/95 p-1 shadow-xs border border-slate-100 dark:border-slate-700/60">
                              <AssetLogo
                                node={bankGrp.bankNode}
                                logoCache={data?.logoCache}
                                enabled={true}
                                size={36}
                                fallbackIcon="Building"
                                fallbackColor="text-blue-600"
                                fallbackIconSize={19}
                                rounded="rounded-lg"
                              />
                            </div>
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                              <Icon name="Building" size={20} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-snug line-clamp-2 break-words">
                              {bankGrp.bankName}
                              {bankGrp.bankNode?.isArchived && (
                                <span className="ml-1.5 px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[9px] font-bold uppercase align-middle">
                                  {safeT('isArchived', 'Archiviert')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                              {bankGrp.items.length} {safeT('tileHubAccountsCount', 'Konten & Assets')}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {bankGrp.bankNode && updateTreeData && (
                            bankGrp.bankNode.isArchived ? (
                              <button
                                type="button"
                                onClick={(e) => toggleArchiveNodeById(e, bankGrp.bankNode.id, false, bankGrp.bankName)}
                                className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 text-slate-600 dark:text-slate-300 text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                title={safeT('btnUnarchive', 'Wiederherstellen')}
                              >
                                <Icon name="RotateCcw" size={11} />
                                <span>{safeT('btnUnarchive', 'Wiederherstellen')}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => toggleArchiveNodeById(e, bankGrp.bankNode.id, true, bankGrp.bankName)}
                                className="w-7 h-7 rounded-lg text-slate-300 dark:text-slate-600 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center opacity-45 group-hover:opacity-100 transition-all cursor-pointer"
                                title={safeT('btnArchiveOnly', 'Archivieren')}
                              >
                                <Icon name="Archive" size={12} />
                              </button>
                            )
                          )}
                          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0">
                            <Icon name="ChevronRight" size={15} />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5 mt-auto pt-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                            {fmt(bankGrp.totalBase)}
                          </div>
                          {sharePct >= 0.5 && (
                            <span className="text-[11px] font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400 shrink-0">
                              {sharePct.toFixed(1)}%
                            </span>
                          )}
                        </div>

                        {/* Portfoliogewicht-Balken */}
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
                            style={{ width: `${Math.max(2, sharePct).toFixed(1)}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                          {catList.map(([cName, cCnt]) => (
                            <span
                              key={cName}
                              className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10.5px] font-semibold"
                            >
                              {cName} ({cCnt})
                            </span>
                          ))}
                          {moreCats > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 text-[10.5px] font-bold">
                              +{moreCats}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )
      ) : (
        /* ALLE-KACHELN-MODUS MIT EINKLAPPBAREN BANK-SEKTIONEN (ACCORDION) */
        <div className="space-y-4">
          {bankSummaries.length > 1 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={toggleCollapseAll}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-blue-400 flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name={allCollapsed ? 'ChevronDown' : 'ChevronUp'} size={13} />
                <span>{allCollapsed ? safeT('tileHubExpandAll', 'Alle aufklappen') : safeT('tileHubCollapseAll', 'Alle einklappen')}</span>
              </button>
            </div>
          )}

          {bankSummaries.map(bankGrp => {
            const isCollapsed = Boolean(collapsedBanks[bankGrp.bankName]);
            return (
              <div key={bankGrp.bankName} className="space-y-2.5">
                <div className="w-full px-3.5 py-2 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleBankCollapse(bankGrp.bankName)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <Icon name={isCollapsed ? 'ChevronRight' : 'ChevronDown'} size={15} className="text-blue-500 shrink-0" />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                      {bankGrp.bankName}
                    </h3>
                    {bankGrp.bankNode?.isArchived && (
                      <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[9px] font-bold uppercase shrink-0">
                        {safeT('isArchived', 'Archiviert')}
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-500 shrink-0">
                      {bankGrp.items.length}
                    </span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono font-extrabold tabular-nums text-slate-700 dark:text-slate-200">
                      {fmt(bankGrp.totalBase)}
                    </span>
                    {bankGrp.bankNode && setModalObj && (
                      <button
                        type="button"
                        onClick={() => setModalObj({ type: 'addAsset', parentId: bankGrp.bankNode.id })}
                        className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                        title={safeT('btnNewAssetShort', 'Neues Asset')}
                      >
                        <Icon name="Plus" size={11} className="text-white" />
                        <span className="hidden sm:inline">{safeT('btnNewAssetShort', 'Asset')}</span>
                      </button>
                    )}
                    {bankGrp.bankNode && updateTreeData && (
                      bankGrp.bankNode.isArchived ? (
                        <button
                          type="button"
                          onClick={(e) => toggleArchiveNodeById(e, bankGrp.bankNode.id, false, bankGrp.bankName)}
                          className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 text-slate-600 dark:text-slate-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                          title={safeT('btnUnarchive', 'Wiederherstellen')}
                        >
                          <Icon name="RotateCcw" size={11} />
                          <span>{safeT('btnUnarchive', 'Wiederherstellen')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => toggleArchiveNodeById(e, bankGrp.bankNode.id, true, bankGrp.bankName)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title={safeT('btnArchiveOnly', 'Archivieren')}
                        >
                          <Icon name="Archive" size={12} />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {!isCollapsed && (
                  <div className={`grid ${tileGridCls} gap-3`}>
                    {bankGrp.items.map(item => renderAccountTile(item, false))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 5. LETZTE BUCHUNGEN (EINKLAPPBAR, KONTOÜBERGREIFEND) */}
      {hubData.recent.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowRecentList(v => !v)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Icon name="Clock" size={15} className="text-blue-500" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {safeT('bkHomeRecentBookings', 'Letzte Buchungen')} ({hubData.recent.length})
              </span>
            </div>
            <Icon name={showRecentList ? 'ChevronUp' : 'ChevronDown'} size={15} className="text-slate-400" />
          </button>

          {showRecentList && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {hubData.recent.map(({ bk, asset, cur }, idx) => {
                const isPos = ['Einzahlung', 'Dividende', 'Zinszahlung', 'Verkauf'].includes(bk.type);
                return (
                  <div
                    key={bk.id || idx}
                    onClick={() => openAssetDetail(asset)}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {bk.comment || bk.subCategory || bk.type}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
                        <span className="font-mono tabular-nums">{formatDateLocal(bk.date)}</span>
                        <span>•</span>
                        <span className="truncate">{asset.name}</span>
                      </div>
                    </div>
                    <span className={`text-xs font-mono font-extrabold tabular-nums shrink-0 ${isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}>
                      {isPos ? '+' : '−'}{fmt(Math.abs(Number(bk.amount || 0)), cur)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

    </div>
  );
};

module.exports = AndroidAccountTileHub;
