/**
 * @file LocationTrailBar.jsx
 * @description Kompakte Standort- & Struktur-Übersicht für Konten, Budget & Reports (RC16 Welle 14).
 * - Oben: schlanker anklickbarer Breadcrumb-Pfad + (Desktop) dezenter Editor-Wechsler + angepinnter 'Struktur'-Button.
 * - Klick auf 'Reports' (oben im Wechsler oder im Breadcrumb) öffnet auf Desktop direkt die vollständige
 *   Reports-Auswahl im Struktur-Drawer (Bestandes-, Bewegungs- & Zukunftsreports), ohne übers Hauptmenü zu gehen.
 * - Im Struktur-Drawer stehen sauber 3 Haupt-Tabs (Konten | Budget | Reports) + Schnellsuche + Studio-Schnellsprung.
 * - Auf Android/Mobile bleibt das bewährte Material-3 Bottom Sheet erhalten.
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
const { getAssetValueAtDate = () => 0 } = DataEngine;

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const toMonthlyBudgetAmt = (item) => {
  const a = Math.abs(Number(item?.amount || item?.value || 0));
  const f = String(item?.frequency || 'monthly').toLowerCase();
  if (f === 'yearly' || f === 'jährlich' || f === 'annual') return a / 12;
  if (f === 'half-yearly' || f === 'semi-annually' || f === 'halbjährlich') return a / 6;
  if (f === 'quarterly' || f === 'vierteljährlich') return a / 3;
  if (f === 'weekly' || f === 'wöchentlich') return (a * 52) / 12;
  if (f === 'bi-weekly' || f === 'biweekly' || f === 'zweiwöchentlich') return (a * 26) / 12;
  return a;
};

const getAssetClassIconMeta = (assetClass) => {
  const ac = String(assetClass || 'cash').toLowerCase();
  if (ac === 'credit_card') return { icon: 'CreditCard', cls: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300' };
  if (ac.includes('pension')) return { icon: 'Shield', cls: 'bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300' };
  if (['stock', 'fund', 'crypto', 'managed_fund'].includes(ac)) return { icon: 'TrendingUp', cls: 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300' };
  if (ac === 'mortgage') return { icon: 'Home', cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300' };
  if (ac === 'realestate') return { icon: 'Home', cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' };
  return { icon: 'Wallet', cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300' };
};

const REPORT_TREE_META = {
  bookkeeperHome: { subKey: 'repBookkeeperHomeSub', subFb: 'Konten, Karten & Budget', tint: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300' },
  overview: { subKey: 'repOverviewSub', subFb: 'Zusammenfassung der finanziellen Situation', tint: 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300' },
  allocation: { subKey: 'repAllocSub', subFb: 'Verteilung über Anlageklassen', tint: 'bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300' },
  liquidity: { subKey: 'repLiqSub', subFb: 'Verfügbares Kapital', tint: 'bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-300' },
  history: { subKey: 'repHistSub', subFb: 'Wertverlauf über die Zeit', tint: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300' },
  tax: { subKey: 'repTaxSub', subFb: 'Steuerrelevante Daten', tint: 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300' },
  pension3a: { subKey: 'repPenSub', subFb: 'Säule 3a & PK', tint: 'bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300' },
  securities: { subKey: 'repSecSub', subFb: 'Aktien, Fonds & Krypto', tint: 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300' },
  categoryFlow: { subKey: 'repCatFlowSub', subFb: 'Ein- und Ausgänge nach Kategorien', tint: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' },
  waterfall: { subKey: 'repWaterSub', subFb: 'Veränderungsfaktoren', tint: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300' },
  passive: { subKey: 'repPassiveSub', subFb: 'Dividenden & Zinsen', tint: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300' },
  topFlow: { subKey: 'repTopFlowSub', subFb: 'Grösste Bewegungen', tint: 'bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-300' },
  bookingAnalysis: { subKey: 'repBookAnaSub', subFb: 'Auswertung der Transaktionen', tint: 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300' },
  dividendCalendar: { subKey: 'repDivCalSub', subFb: 'Zukünftige Erträge', tint: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' },
  future: { subKey: 'repFutureSub', subFb: 'Projektion der Entwicklung', tint: 'bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300' },
  scenarios: { subKey: 'repScenSub', subFb: 'Auswirkungen von Ereignissen', tint: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300' }
};

const collectBankCategories = (bank, includeArchived = false) => {
  const cats = [];
  const walk = (nodes, fallbackCat = '') => {
    (nodes || []).forEach(n => {
      if (!n) return;
      if (n.type === 'category') {
        if (n.isArchived && !includeArchived) return;
        const directAssets = [];
        const collectAssets = (arr) => {
          (arr || []).forEach(ch => {
            if (!ch) return;
            if (ch.type === 'asset' && (includeArchived || !ch.isArchived) && !ch.isWatchlist) directAssets.push(ch);
            else if (ch.children) collectAssets(ch.children);
          });
        };
        collectAssets(n.children);
        cats.push({ id: n.id, name: n.name, isArchived: Boolean(n.isArchived), isRealCategory: true, assets: directAssets });
      } else if (n.type === 'asset' && (includeArchived || !n.isArchived) && !n.isWatchlist) {
        let rootCat = cats.find(c => c.id === '__root__');
        if (!rootCat) {
          rootCat = { id: '__root__', name: fallbackCat || 'Konten', isArchived: false, isRealCategory: false, assets: [] };
          cats.push(rootCat);
        }
        rootCat.assets.push(n);
      } else if (n.children) {
        walk(n.children, fallbackCat);
      }
    });
  };
  walk(bank?.children || []);
  return cats;
};

const findAssetPathInBanks = (banks, targetId) => {
  if (!targetId) return null;
  for (const bank of (banks || [])) {
    if (bank.id === targetId) return { bank, category: null, asset: null };
    const stack = [{ nodes: bank.children || [], category: null }];
    while (stack.length > 0) {
      const { nodes, category } = stack.pop();
      for (const n of nodes) {
        if (!n) continue;
        if (n.id === targetId) {
          return {
            bank,
            category: n.type === 'category' ? n : category,
            asset: n.type === 'asset' ? n : null
          };
        }
        if (n.children && n.children.length > 0) {
          stack.push({ nodes: n.children, category: n.type === 'category' ? n : category });
        }
      }
    }
  }
  return null;
};

const LocationTrailBar = ({
  visible = false,
  useMobileShell = false,
  onOpenReportsSheet = null,
  reportCategories = [],
  data,
  viewMode,
  setViewMode,
  activeReport,
  selectedNode,
  handleSelectNode,
  handleSelectReport,
  hasProfileFeature,
  showArchived = false,
  setShowArchived,
  setModalObj,
  updateTreeData,
  deleteNode,
  fCur,
  t
}) => {
  const safeT = (k, fb) => (t && t(k) && t(k) !== k ? t(k) : fb);
  const isReportsActiveNow = viewMode === 'vermoegen' && Boolean(activeReport) && activeReport !== 'accountsHub' && !selectedNode;

  const [isTreePopoverOpen, setIsTreePopoverOpen] = useState(false);
  const [treeTab, setTreeTab] = useState(() => (
    isReportsActiveNow ? 'reports' : (viewMode === 'budget' ? 'budget' : 'wealth')
  ));
  const [expandedBanks, setExpandedBanks] = useState({});
  const [collapsedReportGroups, setCollapsedReportGroups] = useState({});
  const [treeSearch, setTreeSearch] = useState('');
  const [hubDrillLocation, setHubDrillLocation] = useState({ bankName: null, categoryName: null });

  const baseCur = data?.settings?.baseCurrency || 'CHF';
  const showLogos = data?.settings?.showAssetLogos !== false;
  const todayStr = getLocalTodayStr();
  const fmt = (val) => (typeof fCur === 'function' ? fCur(val, baseCur) : `${Number(val || 0).toFixed(0)} ${baseCur}`);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onHubLoc = (ev) => {
      setHubDrillLocation({
        bankName: ev?.detail?.bankName || null,
        categoryName: ev?.detail?.categoryName || null
      });
    };
    window.addEventListener('finbundle-tilehub-location', onHubLoc);
    return () => window.removeEventListener('finbundle-tilehub-location', onHubLoc);
  }, []);

  const assetLocation = useMemo(
    () => (selectedNode && !selectedNode.budgetType ? findAssetPathInBanks(data?.banks || [], selectedNode.id) : null),
    [data?.banks, selectedNode?.id, selectedNode?.budgetType]
  );

  const toggleArchiveNode = (e, nodeId, nextArchived) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (!updateTreeData || !nodeId) return;
    const upd = (nodes) => (nodes || []).map(n => {
      if (n.id === nodeId) return { ...n, isArchived: nextArchived };
      if (n.children) return { ...n, children: upd(n.children) };
      return n;
    });
    updateTreeData({ banks: upd(data?.banks || []) });
    if (typeof window !== 'undefined' && window.showToast) {
      window.showToast(nextArchived ? safeT('msgArchived', 'Archiviert') : safeT('msgUnarchived', 'Aus Archiv wiederhergestellt'), 'success');
    }
  };

  // Vorberechnete Banken + Gesamtsummen
  const treeBankData = useMemo(() => {
    const banksList = (data?.banks || [])
      .filter(bank => bank && (showArchived || !bank.isArchived))
      .map(bank => {
        const cats = collectBankCategories(bank, showArchived);
        let bankTotal = 0;
        let assetCount = 0;
        const valuedCats = cats.map(cat => {
          let catTotal = 0;
          const valuedAssets = cat.assets.map(a => {
            const valBase = Number(getAssetValueAtDate(a, todayStr, [], baseCur) || 0);
            if (!a.isArchived) {
              catTotal += valBase;
              bankTotal += valBase;
            }
            assetCount += 1;
            return { ...a, _valBase: valBase };
          }).sort((a, b) => Math.abs(b._valBase) - Math.abs(a._valBase));
          return { ...cat, totalBase: catTotal, assets: valuedAssets };
        });
        return { bank, cats: valuedCats, totalBase: bankTotal, assetCount };
      });

    banksList.sort((a, b) => Math.abs(b.totalBase) - Math.abs(a.totalBase));
    const grandTotal = banksList.reduce((s, b) => s + b.totalBase, 0);
    const totalAssets = banksList.reduce((s, b) => s + b.assetCount, 0);
    return { banksList, grandTotal, totalAssets };
  }, [data?.banks, todayStr, baseCur, showArchived]);

  // Bereinigte Report-Gruppen (ohne doppeltes 'accountsHub', mit sicherem Fallback)
  const cleanReportGroups = useMemo(() => {
    const src = (Array.isArray(reportCategories) && reportCategories.length > 0)
      ? reportCategories
      : [
          {
            title: safeT('menuHeaderStockReports', 'Bestandesreports'),
            items: [
              { id: 'overview', label: safeT('repOverview', 'Banken & Kategorien'), icon: 'List' },
              { id: 'allocation', label: safeT('repAlloc', 'Allokation nach Banken'), icon: 'PieChart' },
              { id: 'liquidity', label: safeT('repLiq', 'Liquiditätsrisiko'), icon: 'Droplet' },
              { id: 'history', label: safeT('repHist', 'Historischer Verlauf'), icon: 'TrendingUp' },
              { id: 'tax', label: safeT('repTax', 'Steuerreport (31.12)'), icon: 'FileText' },
              { id: 'pension3a', label: safeT('repPension3a', 'Säule 3a & PK Performance'), icon: 'Lock' },
              { id: 'securities', label: safeT('repSecurities', 'Aktien & Fonds Performance'), icon: 'TrendingUp' }
            ]
          },
          {
            title: safeT('menuHeaderFlowReports', 'Bewegungsreports'),
            items: [
              { id: 'categoryFlow', label: safeT('repCatFlow', 'Kategorienfluss'), icon: 'BarChart' },
              { id: 'waterfall', label: safeT('repWaterfall', 'Wasserfallfluss'), icon: 'BarChart2' },
              { id: 'passive', label: safeT('repPassive', 'Passives Einkommen'), icon: 'DollarSign' },
              { id: 'topFlow', label: safeT('repTopFlow', 'Top Flow Assets'), icon: 'ArrowUpRight' },
              { id: 'bookingAnalysis', label: safeT('repBookAna', 'Buchungsanalyse'), icon: 'Activity' }
            ]
          },
          {
            title: safeT('menuHeaderFutureReports', 'Zukunftsreports'),
            items: [
              { id: 'dividendCalendar', label: safeT('repDividendCalendar', 'Dividenden-Kalender'), icon: 'Calendar' },
              { id: 'future', label: safeT('repSimReg', 'Simulation & Regression'), icon: 'FastForward' },
              { id: 'scenarios', label: safeT('repScenFire', 'Szenarien & FIRE'), icon: 'Target' }
            ]
          }
        ];

    return src
      .map((grp, idx) => ({
        idx,
        title: grp.title,
        items: (grp.items || []).filter(r => r && r.id !== 'accountsHub')
      }))
      .filter(g => g.items.length > 0);
  }, [reportCategories, t]);

  const totalReportsCount = useMemo(
    () => cleanReportGroups.reduce((s, g) => s + g.items.length, 0),
    [cleanReportGroups]
  );

  const totalBudgetCount =
    (data?.budget?.incomeSources?.length || 0) +
    (data?.budget?.expenses?.length || 0) +
    (data?.budget?.subscriptions?.length || 0);

  useEffect(() => {
    if (viewMode === 'budget' || selectedNode?.budgetType) {
      setTreeTab('budget');
    } else if (isReportsActiveNow) {
      setTreeTab('reports');
    } else {
      setTreeTab('wealth');
    }
    if (assetLocation?.bank?.id) {
      setExpandedBanks(prev => ({ ...prev, [assetLocation.bank.id]: true }));
    }
  }, [viewMode, isReportsActiveNow, selectedNode?.id, selectedNode?.budgetType, assetLocation?.bank?.id]);

  useEffect(() => {
    if (!isTreePopoverOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setIsTreePopoverOpen(false); };
    const onBack = (e) => { e.preventDefault(); setIsTreePopoverOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('finbundle-android-back', onBack);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('finbundle-android-back', onBack);
    };
  }, [isTreePopoverOpen]);

  if (!visible) return null;

  const openReportsPicker = () => {
    if (useMobileShell && typeof onOpenReportsSheet === 'function') {
      setIsTreePopoverOpen(false);
      onOpenReportsSheet();
      return;
    }
    setTreeTab('reports');
    setIsTreePopoverOpen(true);
  };

  const goHomeHub = () => {
    setViewMode('vermoegen');
    handleSelectNode(null);
    handleSelectReport('accountsHub');
    setIsTreePopoverOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('finbundle-tilehub-navigate', { detail: { resetToRoot: true } }));
    }
  };

  const goBankInHub = (bankName, categoryName = null) => {
    setViewMode('vermoegen');
    handleSelectNode(null);
    handleSelectReport('accountsHub');
    setIsTreePopoverOpen(false);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('finbundle-tilehub-navigate', { detail: { bankName, categoryName } }));
      }, 20);
    }
  };

  const goBudgetHome = () => {
    setViewMode('budget');
    handleSelectNode(null);
    handleSelectReport(null);
    setIsTreePopoverOpen(false);
  };

  const goWorkspace = (targetView) => {
    setViewMode(targetView);
    handleSelectNode(null);
    handleSelectReport(null);
    setIsTreePopoverOpen(false);
  };

  const reportLabelMap = {
    accountsHub: safeT('tileHubTabAccounts', 'Konten'),
    bookkeeperHome: safeT('repBookkeeperHomeTitle', 'Konten & Budget'),
    overview: safeT('repOverview', 'Banken & Kategorien'),
    allocation: safeT('repAlloc', 'Allokation'),
    liquidity: safeT('repLiq', 'Liquidität'),
    history: safeT('repHist', 'Verlauf'),
    tax: safeT('repTax', 'Steuerreport'),
    pension3a: safeT('repPension3a', 'Vorsorge'),
    securities: safeT('repSecurities', 'Wertschriften'),
    categoryFlow: safeT('repCatFlow', 'Kategorienfluss'),
    waterfall: safeT('repWaterfall', 'Wasserfall'),
    passive: safeT('repPassive', 'Passives Einkommen'),
    topFlow: safeT('repTopFlow', 'Top Flow'),
    bookingAnalysis: safeT('repBookAna', 'Buchungsanalyse'),
    dividendCalendar: safeT('repDividendCalendar', 'Dividenden'),
    future: safeT('repSimReg', 'Simulation'),
    scenarios: safeT('repScenFire', 'Szenarien & FIRE')
  };

  // Dynamische Labels aus reportCategories (z.B. länderspezifischer Steuer-/Vorsorge-Titel) priorisieren
  const dynamicReportLabelById = {};
  cleanReportGroups.forEach(g => {
    g.items.forEach(r => { dynamicReportLabelById[r.id] = r.label; });
  });

  const budgetGroupLabels = {
    incomeSources: safeT('incomeSources', 'Einnahmen'),
    expenses: safeT('expensePositions', 'Ausgaben'),
    subscriptions: safeT('subscriptions', 'Abos')
  };

  const crumbs = [{ id: 'root', label: safeT('tileHubTabAccounts', 'Konten'), icon: 'LayoutGrid', onClick: goHomeHub }];

  if (viewMode === 'liveEditor') {
    crumbs.push({ id: 'ws', label: safeT('menuAiMarkets', 'KI & Märkte'), icon: 'Sparkles', onClick: () => setIsTreePopoverOpen(true) });
    crumbs.push({ id: 'cur', label: safeT('wsNavLiveEditor', 'API LiveEditor'), icon: 'Cloud', active: true });
  } else if (viewMode === 'tradingAgent') {
    crumbs.push({ id: 'ws', label: safeT('menuAiMarkets', 'KI & Märkte'), icon: 'Sparkles', onClick: () => setIsTreePopoverOpen(true) });
    crumbs.push({ id: 'cur', label: safeT('wsNavTradingAgent', 'Trading Agent'), icon: 'TrendingUp', active: true });
  } else if (viewMode === 'ai') {
    crumbs.push({ id: 'ws', label: safeT('menuAiMarkets', 'KI & Märkte'), icon: 'Sparkles', onClick: () => setIsTreePopoverOpen(true) });
    crumbs.push({ id: 'cur', label: safeT('wsNavCopilot', 'KI-Copilot'), icon: 'Cpu', active: true });
  } else if (viewMode === 'datensicht') {
    crumbs.push({ id: 'ws', label: safeT('menuAiMarkets', 'KI & Märkte'), icon: 'Sparkles', onClick: () => setIsTreePopoverOpen(true) });
    crumbs.push({ id: 'cur', label: safeT('viewData', 'Datensicht'), icon: 'Code', active: true });
  } else if (viewMode === 'managePlugins' || viewMode === 'plugin') {
    crumbs.push({ id: 'pl', label: safeT('menuPlugins', 'Plugins'), icon: 'Box', onClick: () => goWorkspace('managePlugins') });
    if (viewMode === 'plugin' && activeReport) {
      const pObj = (data?.plugins || []).find(p => p.id === activeReport);
      crumbs.push({ id: 'cur', label: pObj?.title || pObj?.name || 'Plugin', icon: 'FileText', active: true });
    }
  } else if (viewMode === 'budget' || selectedNode?.budgetType) {
    crumbs.push({ id: 'budget', label: safeT('menuBudget', 'Budget'), icon: 'DollarSign', onClick: goBudgetHome, active: !selectedNode?.budgetType });
    if (selectedNode?.budgetType) {
      crumbs.push({
        id: 'bgrp',
        label: budgetGroupLabels[selectedNode.budgetType] || selectedNode.budgetType,
        onClick: goBudgetHome
      });
      crumbs.push({
        id: 'bitem',
        label: selectedNode.name || safeT('unknown', 'Position'),
        active: true
      });
    }
  } else if (selectedNode && assetLocation) {
    if (assetLocation.bank) {
      crumbs.push({
        id: 'bank',
        label: assetLocation.bank.name,
        icon: 'Building',
        onClick: () => goBankInHub(assetLocation.bank.name, null),
        active: !assetLocation.category && !assetLocation.asset
      });
    }
    if (assetLocation.category) {
      crumbs.push({
        id: 'cat',
        label: assetLocation.category.name,
        onClick: () => {
          if (assetLocation.bank) goBankInHub(assetLocation.bank.name, assetLocation.category.name);
          else setIsTreePopoverOpen(true);
        },
        active: !assetLocation.asset
      });
    }
    if (assetLocation.asset) {
      crumbs.push({
        id: 'asset',
        label: assetLocation.asset.name,
        onClick: selectedNode.selectedBooking
          ? () => handleSelectNode({ ...selectedNode, selectedBooking: null })
          : () => setIsTreePopoverOpen(true),
        active: !selectedNode.selectedBooking
      });
    }
    if (selectedNode.selectedBooking) {
      crumbs.push({
        id: 'bk',
        label: selectedNode.selectedBooking._isBal ? safeT('balanceLabel', 'Saldo') : (selectedNode.selectedBooking.subCategory || selectedNode.selectedBooking.type || safeT('booking', 'Buchung')),
        active: true
      });
    }
  } else if (activeReport && activeReport !== 'accountsHub') {
    crumbs.push({
      id: 'reps',
      label: safeT('menuReports', 'Reports'),
      icon: 'PieChart',
      onClick: openReportsPicker
    });
    crumbs.push({
      id: 'cur',
      label: dynamicReportLabelById[activeReport] || reportLabelMap[activeReport] || activeReport,
      onClick: openReportsPicker,
      active: true
    });
  } else if (hubDrillLocation.bankName) {
    crumbs.push({
      id: 'hub_bank',
      label: hubDrillLocation.bankName,
      icon: 'Building',
      onClick: () => goBankInHub(hubDrillLocation.bankName, null),
      active: !hubDrillLocation.categoryName
    });
    if (hubDrillLocation.categoryName) {
      crumbs.push({
        id: 'hub_cat',
        label: hubDrillLocation.categoryName,
        active: true
      });
    }
  } else {
    crumbs[0].active = true;
  }

  const qNorm = treeSearch.trim().toLowerCase();

  const isReportsActive = isReportsActiveNow;
  const isAccountsActive = viewMode === 'vermoegen' && !isReportsActive;

  const workspaceTabs = [
    {
      id: 'accounts',
      label: safeT('tileHubTabAccounts', 'Konten'),
      icon: 'LayoutGrid',
      active: isAccountsActive,
      onClick: goHomeHub,
      visible: true
    },
    {
      id: 'budget',
      label: safeT('menuBudget', 'Budget'),
      icon: 'DollarSign',
      active: viewMode === 'budget' || Boolean(selectedNode?.budgetType),
      onClick: goBudgetHome,
      visible: hasProfileFeature('budget')
    },
    {
      id: 'reports',
      label: safeT('menuReports', 'Reports'),
      icon: 'PieChart',
      active: isReportsActive,
      onClick: () => {
        if (!isReportsActive) {
          setViewMode('vermoegen');
          handleSelectNode(null);
          handleSelectReport(cleanReportGroups[0]?.items?.find(r => r.id === 'allocation')?.id || cleanReportGroups[0]?.items?.[0]?.id || 'allocation');
        }
        // Öffnet direkt den Struktur-Drawer auf dem Reports-Tab, sodass alle Reports sofort wählbar sind!
        if (isTreePopoverOpen && treeTab === 'reports') {
          setIsTreePopoverOpen(false);
        } else {
          setTreeTab('reports');
          setIsTreePopoverOpen(true);
        }
      },
      visible: totalReportsCount > 0
    },
    {
      id: 'liveEditor',
      label: safeT('wsNavLiveEditor', 'API LiveEditor'),
      icon: 'Cloud',
      active: viewMode === 'liveEditor',
      onClick: () => goWorkspace('liveEditor'),
      visible: hasProfileFeature('liveEditor')
    },
    {
      id: 'tradingAgent',
      label: safeT('wsNavTradingAgent', 'Trading Agent'),
      icon: 'TrendingUp',
      active: viewMode === 'tradingAgent',
      onClick: () => goWorkspace('tradingAgent'),
      visible: hasProfileFeature('tradingAgent')
    },
    {
      id: 'ai',
      label: safeT('wsNavCopilot', 'KI-Copilot'),
      icon: 'Cpu',
      active: viewMode === 'ai',
      onClick: () => goWorkspace('ai'),
      visible: hasProfileFeature('aiCopilot')
    }
  ].filter(item => item.visible);

  // Im Struktur-Drawer selbst sind Konten, Budget & Reports bereits die 3 grossen Haupt-Tabs oben;
  // die schnelle Studio-Leiste darunter zeigt daher kompakt nur noch die 3 KI-/Markt-Editoren!
  const studioQuickTabs = workspaceTabs.filter(tItem => ['liveEditor', 'tradingAgent', 'ai'].includes(tItem.id));

  const anyBankExpanded = treeBankData.banksList.some(b => Boolean(expandedBanks[b.bank.id]));
  const toggleAllBanks = () => {
    if (anyBankExpanded) {
      setExpandedBanks({});
    } else {
      const next = {};
      treeBankData.banksList.forEach(b => { next[b.bank.id] = true; });
      setExpandedBanks(next);
    }
  };

  const drawerOverlayNode = isTreePopoverOpen ? (
    <div className={`fixed inset-0 z-[200] flex ${useMobileShell ? 'items-center justify-center p-2 sm:p-4' : 'justify-end'}`}>
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={() => setIsTreePopoverOpen(false)}
      />
      <div
        data-android-sheet={useMobileShell ? 'true' : undefined}
        className={`relative z-10 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden ${
          useMobileShell
            ? 'w-full max-w-[96vw] lg:max-w-4xl max-h-[88vh] rounded-2xl border border-slate-200 dark:border-slate-700/90'
            : 'w-full max-w-md h-full border-l border-slate-200 dark:border-slate-700'
        }`}
      >
        <div className="bg-gray-50/95 dark:bg-slate-900 px-4 py-3 border-b border-gray-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Icon name="GitMerge" size={17} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                  {safeT('trailModalTitle', 'Standort- & Struktur-Übersicht')}
                </h3>
                <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                  {crumbs.map((c, idx) => (
                    <React.Fragment key={`hdr_c_${c.id}_${idx}`}>
                      {idx > 0 && <span className="text-slate-400">›</span>}
                      <span className={c.active ? 'font-bold text-blue-600 dark:text-blue-400' : ''}>{c.label}</span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsTreePopoverOpen(false)}
              className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              title={safeT('btnClose', 'Schliessen')}
            >
              <Icon name="X" size={15} />
            </button>
          </div>
        </div>

        {/* Segmentierte 3-Tab-Leiste: Konten | Budget | Reports */}
        <div className="px-3 py-2 bg-gray-50 dark:bg-slate-800/50 border-b border-gray-200 dark:border-slate-800 space-y-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="flex flex-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-gray-200 dark:border-slate-700 gap-1">
              <button
                type="button"
                onClick={() => setTreeTab('wealth')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                  treeTab === 'wealth'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon name="LayoutGrid" size={12} className={`shrink-0 ${treeTab === 'wealth' ? 'text-white' : ''}`} />
                <span className="truncate">{safeT('tileHubTabAccounts', 'Konten')}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full shrink-0 ${treeTab === 'wealth' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                  {treeBankData.totalAssets}
                </span>
              </button>

              {hasProfileFeature('budget') && (
                <button
                  type="button"
                  onClick={() => setTreeTab('budget')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                    treeTab === 'budget'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon name="DollarSign" size={12} className={`shrink-0 ${treeTab === 'budget' ? 'text-white' : ''}`} />
                  <span className="truncate">{safeT('menuBudget', 'Budget')}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full shrink-0 ${treeTab === 'budget' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                    {totalBudgetCount}
                  </span>
                </button>
              )}

              {totalReportsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTreeTab('reports')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11.5px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer min-w-0 ${
                    treeTab === 'reports'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon name="PieChart" size={12} className={`shrink-0 ${treeTab === 'reports' ? 'text-white' : ''}`} />
                  <span className="truncate">{safeT('menuReports', 'Reports')}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full shrink-0 ${treeTab === 'reports' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                    {totalReportsCount}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Aktionsleiste im Konten-Tab: + Neue Bank, + Neues Asset, Archiv-Toggle */}
          {treeTab === 'wealth' && (setModalObj || setShowArchived) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {setModalObj && (
                <button
                  type="button"
                  onClick={() => { setIsTreePopoverOpen(false); setModalObj({ type: 'addBank' }); }}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <Icon name="Building" size={12} className="text-white" />
                  <span>+ {safeT('btnNewBankShort', 'Neue Bank')}</span>
                </button>
              )}
              {setModalObj && (data?.banks || []).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const b = assetLocation?.bank || (data?.banks || []).find(x => !x.isArchived) || (data?.banks || [])[0];
                    setIsTreePopoverOpen(false);
                    setModalObj({ type: 'addAsset', parentId: b?.id });
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <Icon name="Plus" size={12} className="text-white" />
                  <span>+ {safeT('btnNewAssetShort', 'Neues Asset')}</span>
                </button>
              )}
              {typeof setShowArchived === 'function' && (
                <button
                  type="button"
                  onClick={() => setShowArchived(v => !v)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ml-auto transition-colors ${
                    showArchived
                      ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-300'
                      : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                  }`}
                >
                  <Icon name="Archive" size={12} />
                  <span>{safeT('labelArchiveShort', 'Archiv')}</span>
                </button>
              )}
            </div>
          )}

          {/* Schnellsuche */}
          <div className="relative">
            <Icon name="Search" size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={treeSearch}
              onChange={e => setTreeSearch(e.target.value)}
              placeholder={
                treeTab === 'reports'
                  ? safeT('repSearchPlaceholder', 'Report suchen...')
                  : safeT('placeholderQuickFilter', 'Schnellsuche...')
              }
              className="fb-touch-field w-full pl-8 pr-8 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
            />
            {treeSearch && (
              <button type="button" onClick={() => setTreeSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <Icon name="X" size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Kompakte 1-zeilige Studio-Editoren-Leiste auf Desktop (ohne doppelte Konten/Budget/Reports Buttons!) */}
        {!useMobileShell && studioQuickTabs.length > 0 && (
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-white dark:bg-slate-900">
            {studioQuickTabs.map(tab => (
              <button
                key={`pop_${tab.id}`}
                type="button"
                onClick={tab.onClick}
                className={`flex-1 px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border transition-colors whitespace-nowrap ${
                  tab.active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                }`}
              >
                <Icon name={tab.icon} size={12} className={tab.active ? 'text-blue-600 dark:text-blue-400' : ''} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Hierarchischer Strukturbaum: Konten | Budget | Reports */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 finspa-scrollbar">
          {treeTab === 'wealth' ? (
            treeBankData.banksList.map(({ bank, cats, totalBase }) => {
              const filteredCats = qNorm
                ? cats.map(c => ({
                    ...c,
                    assets: c.assets.filter(a => `${a.name} ${a.ticker || ''} ${bank.name} ${c.name}`.toLowerCase().includes(qNorm))
                  })).filter(c => c.assets.length > 0)
                : cats;
              if (qNorm && filteredCats.length === 0) return null;
              const isBankHere = assetLocation?.bank?.id === bank.id || hubDrillLocation.bankName === bank.name;
              const isExp = Boolean(qNorm) || Boolean(expandedBanks[bank.id]) || isBankHere;
              const shownCount = filteredCats.reduce((s, c) => s + c.assets.length, 0);

              return (
                <div
                  key={bank.id}
                  className={`rounded-2xl border overflow-hidden transition-colors ${
                    isBankHere
                      ? 'border-blue-300 dark:border-blue-700 bg-blue-50/25 dark:bg-blue-950/20'
                      : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedBanks(prev => ({ ...prev, [bank.id]: !isExp }))}
                    className={`w-full px-3 py-3 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                      isBankHere ? 'bg-blue-50/70 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 active:bg-slate-100 dark:active:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <Icon name={isExp ? 'ChevronDown' : 'ChevronRight'} size={14} className="text-slate-400 shrink-0" />
                      {AssetLogo && showLogos ? (
                        <div className="shrink-0 rounded-lg bg-white dark:bg-white/95 p-0.5 border border-slate-200/70 dark:border-slate-700 shadow-xs">
                          <AssetLogo
                            node={bank}
                            logoCache={data?.logoCache}
                            enabled={true}
                            size={26}
                            fallbackIcon="Building"
                            fallbackColor="text-blue-600"
                            fallbackIconSize={14}
                            rounded="rounded-md"
                          />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                          <Icon name="Building" size={15} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs sm:text-[13px] font-extrabold truncate flex items-center gap-1.5 ${isBankHere ? 'text-blue-700 dark:text-blue-300' : 'text-slate-900 dark:text-white'}`}>
                          <span className="truncate">{bank.name}</span>
                          {isBankHere && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />}
                        </div>
                        <div className="text-[10.5px] text-slate-400 font-semibold">
                          {shownCount} {safeT('tileHubAccountsCount', 'Konten & Assets')}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {fmt(totalBase)}
                      </div>
                    </div>
                  </button>

                  {isExp && (
                    <div className="px-2.5 pb-2.5 pt-2 space-y-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => goBankInHub(bank.name, null)}
                          className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-[11px] font-bold text-blue-600 dark:text-blue-400 flex items-center justify-between cursor-pointer transition-colors"
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <Icon name="LayoutGrid" size={12} />
                            <span className="truncate">{safeT('trailOpenBankInHub', 'Bank als Kacheln öffnen')}</span>
                          </span>
                          <Icon name="ChevronRight" size={12} />
                        </button>
                        {setModalObj && (
                          <>
                            <button
                              type="button"
                              onClick={() => { setIsTreePopoverOpen(false); setModalObj({ type: 'addAsset', parentId: bank.id }); }}
                              className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                              title={safeT('btnNewAssetShort', 'Neues Asset')}
                            >
                              <Icon name="Plus" size={11} className="text-white" />
                              <span>{safeT('btnNewAssetShort', 'Asset')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { setIsTreePopoverOpen(false); setModalObj({ type: 'addCategory', parentId: bank.id }); }}
                              className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-amber-400 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                              title={safeT('btnNewCategoryShort', 'Neue Kategorie')}
                            >
                              <Icon name="FolderPlus" size={11} className="text-amber-500" />
                              <span>{safeT('category', 'Kategorie')}</span>
                            </button>
                          </>
                        )}
                        {updateTreeData && (
                          <button
                            type="button"
                            onClick={(e) => toggleArchiveNode(e, bank.id, !bank.isArchived)}
                            className={`p-1.5 rounded-xl border cursor-pointer shrink-0 ${
                              bank.isArchived
                                ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-700 dark:text-amber-300'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-amber-600'
                            }`}
                            title={bank.isArchived ? safeT('btnUnarchive', 'Wiederherstellen') : safeT('btnArchiveOnly', 'Archivieren')}
                          >
                            <Icon name="Archive" size={12} />
                          </button>
                        )}
                      </div>

                      {filteredCats.map(cat => (
                        <div key={cat.id} className="space-y-1">
                          <div className="px-2 py-0.5 flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                            <span className="flex items-center gap-1.5 truncate">
                              <Icon name="FolderOpen" size={11} className="text-amber-500 shrink-0" />
                              <span className="truncate">{cat.name}</span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {fmt(cat.totalBase)}
                              </span>
                              {cat.isRealCategory && setModalObj && (
                                <button
                                  type="button"
                                  onClick={() => { setIsTreePopoverOpen(false); setModalObj({ type: 'addAsset', parentId: cat.id }); }}
                                  className="px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-600 text-blue-600 dark:text-blue-300 hover:text-white transition-colors cursor-pointer"
                                  title={`${safeT('btnNewAssetShort', 'Neues Asset')} → ${cat.name}`}
                                >
                                  <Icon name="Plus" size={10} />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            {cat.assets.map(asset => {
                              const isCurrentAsset = selectedNode?.id === asset.id && !selectedNode?.budgetType;
                              const acMeta = getAssetClassIconMeta(asset.assetClass);
                              return (
                                <button
                                  key={asset.id}
                                  type="button"
                                  onClick={() => {
                                    setViewMode('vermoegen');
                                    handleSelectReport(null);
                                    handleSelectNode({ ...asset, selectedBooking: null });
                                    setIsTreePopoverOpen(false);
                                  }}
                                  className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2.5 transition-colors cursor-pointer border ${
                                    isCurrentAsset
                                      ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700 font-bold shadow-xs'
                                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200/70 dark:border-slate-800 hover:border-blue-300 active:bg-slate-100 dark:active:bg-slate-800 font-semibold'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${acMeta.cls}`}>
                                      <Icon name={acMeta.icon} size={13} />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate leading-snug flex items-center gap-1.5">
                                        <span className="truncate">{asset.name}</span>
                                        {asset.isArchived && (
                                          <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[9px] font-bold uppercase shrink-0">
                                            {safeT('isArchived', 'Archiviert')}
                                          </span>
                                        )}
                                      </div>
                                      {asset.ticker && (
                                        <div className="text-[10px] font-mono text-slate-400 truncate">{asset.ticker}</div>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className={`text-[11.5px] font-mono font-bold tabular-nums ${isCurrentAsset ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-300'}`}>
                                      {fmt(asset._valBase)}
                                    </span>
                                    {isCurrentAsset && <Icon name="CheckCircle" size={14} className="text-blue-500 shrink-0" />}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          ) : treeTab === 'reports' ? (
            /* REPORTS-STRUKTURBAUM (BESTANDES-, BEWEGUNGS- & ZUKUNFTSREPORTS DIREKT WÄHLBAR) */
            (() => {
              const visibleGroups = cleanReportGroups
                .map(grp => ({
                  ...grp,
                  items: qNorm
                    ? grp.items.filter(rep => {
                        const meta = REPORT_TREE_META[rep.id];
                        const sub = meta ? safeT(meta.subKey, meta.subFb) : '';
                        return `${rep.label} ${sub} ${grp.title}`.toLowerCase().includes(qNorm);
                      })
                    : grp.items
                }))
                .filter(g => g.items.length > 0);

              if (visibleGroups.length === 0) {
                return (
                  <div className="py-10 text-center text-xs text-slate-400">
                    {safeT('noEntries', 'Keine Einträge')}
                  </div>
                );
              }

              return visibleGroups.map(grp => {
                const isGrpOpen = Boolean(qNorm) || !collapsedReportGroups[grp.idx];
                const hasActiveInGrp = grp.items.some(r => r.id === activeReport && viewMode === 'vermoegen' && !selectedNode);
                return (
                  <div
                    key={`repgrp_${grp.idx}`}
                    className={`rounded-2xl border overflow-hidden transition-colors ${
                      hasActiveInGrp
                        ? 'border-blue-300/80 dark:border-blue-800 bg-white dark:bg-slate-900'
                        : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCollapsedReportGroups(prev => ({ ...prev, [grp.idx]: isGrpOpen }))}
                      className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-extrabold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon name={isGrpOpen ? 'ChevronDown' : 'ChevronRight'} size={13} className="text-slate-400 shrink-0" />
                        <span className="truncate uppercase tracking-wider text-[10.5px]">{grp.title}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-white dark:bg-slate-900 text-slate-500 border border-slate-200/70 dark:border-slate-700 shrink-0">
                        {grp.items.length}
                      </span>
                    </button>

                    {isGrpOpen && (
                      <div className="p-2 space-y-1">
                        {grp.items.map(rep => {
                          const isCurRep = activeReport === rep.id && viewMode === 'vermoegen' && !selectedNode;
                          const meta = REPORT_TREE_META[rep.id] || {
                            subKey: '',
                            subFb: '',
                            tint: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          };
                          const subTxt = meta.subKey ? safeT(meta.subKey, meta.subFb) : '';

                          return (
                            <button
                              key={rep.id}
                              type="button"
                              onClick={() => {
                                setViewMode('vermoegen');
                                handleSelectNode(null);
                                handleSelectReport(rep.id);
                                setIsTreePopoverOpen(false);
                              }}
                              className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer border ${
                                isCurRep
                                  ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200 border-blue-300 dark:border-blue-700 shadow-xs'
                                  : 'bg-slate-50/50 dark:bg-slate-800/35 hover:bg-slate-100/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  isCurRep ? 'bg-blue-600 text-white shadow-xs' : meta.tint
                                }`}>
                                  <Icon name={rep.icon || 'PieChart'} size={14} className={isCurRep ? 'text-white' : ''} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className={`text-xs leading-snug truncate ${isCurRep ? 'font-extrabold' : 'font-bold'}`}>
                                    {rep.label}
                                  </div>
                                  {subTxt && (
                                    <div className={`text-[10.5px] truncate mt-0.5 ${isCurRep ? 'text-blue-600/85 dark:text-blue-300/85' : 'text-slate-400'}`}>
                                      {subTxt}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {isCurRep ? (
                                <Icon name="CheckCircle" size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                              ) : (
                                <Icon name="ChevronRight" size={13} className="text-slate-400 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              });
            })()
          ) : (
            /* BUDGET-STRUKTURBAUM */
            <>
              <button
                type="button"
                onClick={goBudgetHome}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                  viewMode === 'budget' && !selectedNode
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400 text-blue-600 dark:text-blue-400'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon name="PiggyBank" size={14} />
                  <span>{safeT('menuBudget', 'Budget Dashboard')}</span>
                </span>
                {viewMode === 'budget' && !selectedNode ? (
                  <Icon name="CheckCircle" size={14} className="text-blue-500" />
                ) : (
                  <Icon name="ChevronRight" size={13} />
                )}
              </button>

              {[
                { key: 'incomeSources', label: safeT('incomeSources', 'Einnahmen'), icon: 'TrendingUp', iconBg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-300', items: data?.budget?.incomeSources || [] },
                { key: 'expenses', label: safeT('expensePositions', 'Ausgaben'), icon: 'CreditCard', iconBg: 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300', items: data?.budget?.expenses || [] },
                { key: 'subscriptions', label: safeT('subscriptions', 'Abos'), icon: 'RefreshCw', iconBg: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300', items: data?.budget?.subscriptions || [] }
              ].map(grp => {
                const items = qNorm
                  ? grp.items.filter(it => String(it.name || '').toLowerCase().includes(qNorm))
                  : grp.items;
                if (qNorm && items.length === 0) return null;
                const grpMonthlySum = items.reduce((s, it) => s + toMonthlyBudgetAmt(it), 0);
                return (
                  <div key={grp.key} className="rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                    <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-extrabold text-slate-700 dark:text-slate-200">
                      <span className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${grp.iconBg}`}>
                          <Icon name={grp.icon} size={12} />
                        </span>
                        <span>{grp.label}</span>
                        <span className="text-[10px] font-mono text-slate-400">({items.length})</span>
                      </span>
                      <span className="text-xs font-mono font-extrabold tabular-nums text-slate-800 dark:text-slate-100">
                        {fmt(grpMonthlySum)} <span className="text-[10px] font-normal text-slate-400">{safeT('labelPerMonthShort', '/Mt.')}</span>
                      </span>
                    </div>
                    <div className="p-2 space-y-1">
                      {items.length === 0 ? (
                        <div className="px-2.5 py-2 text-[11px] text-slate-400 italic">{safeT('noEntries', 'Keine Einträge')}</div>
                      ) : items.map(it => {
                        const isCur = selectedNode?.budgetType === grp.key && selectedNode?.id === it.id;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              setViewMode('budget');
                              handleSelectReport(null);
                              handleSelectNode({ ...it, budgetType: grp.key });
                              setIsTreePopoverOpen(false);
                            }}
                            className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors border ${
                              isCur
                                ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700 font-bold shadow-xs'
                                : 'bg-slate-50/60 dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 border-transparent hover:border-slate-200 dark:hover:border-slate-700 font-semibold'
                            }`}
                          >
                            <span className="truncate">{it.name}</span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              <span className={`text-[11.5px] font-mono font-bold tabular-nums ${isCur ? 'text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300'}`}>
                                {fmt(toMonthlyBudgetAmt(it))}
                              </span>
                              {isCur && <Icon name="CheckCircle" size={14} className="text-blue-500 shrink-0" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Saubere Status-Fusszeile */}
        <div className="px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] shrink-0 fb-bottom-nav-safe">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-slate-400 font-semibold">{safeT('labelNetWorth', 'Nettovermögen')}:</span>
            <span className="font-mono font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
              {fmt(treeBankData.grandTotal)}
            </span>
          </div>
          {treeTab === 'wealth' && treeBankData.banksList.length > 1 && (
            <button
              type="button"
              onClick={toggleAllBanks}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-blue-400 cursor-pointer shrink-0"
            >
              {anyBankExpanded ? safeT('tileHubCollapseAll', 'Alle einklappen') : safeT('tileHubExpandAll', 'Alle aufklappen')}
            </button>
          )}
          {treeTab === 'reports' && (
            <span className="text-[10.5px] font-mono font-semibold text-slate-400 shrink-0">
              {totalReportsCount} {safeT('menuReports', 'Reports')}
            </span>
          )}
        </div>
      </div>
    </div>
  ) : null;

  const renderDrawerPortaled = () => {
    if (!drawerOverlayNode) return null;
    try {
      const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
      if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
        return rDom.createPortal(drawerOverlayNode, document.body);
      }
    } catch (e) {}
    return drawerOverlayNode;
  };

  return (
    <>
      <div className="print-hide shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 px-2.5 sm:px-4 py-1 flex items-center justify-between gap-2 relative z-20">
        {/* 1. LINKS: Anklickbarer Breadcrumb-Pfad ("Wo befinde ich mich?") */}
        <nav aria-label="Location Trail" className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0 flex-1 py-0.5">
          {crumbs.map((c, idx) => (
            <React.Fragment key={`${c.id}_${idx}`}>
              {idx > 0 && <Icon name="ChevronRight" size={11} className="text-slate-400 shrink-0" />}
              <button
                type="button"
                onClick={c.onClick || (() => setIsTreePopoverOpen(true))}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  c.active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {c.icon && <Icon name={c.icon} size={12} className={c.active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'} />}
                <span className="max-w-[150px] sm:max-w-[240px] truncate">{c.label}</span>
              </button>
            </React.Fragment>
          ))}
        </nav>

        {/* 2. MITTE (nur auf Desktop/Tablet ohne Bottom-Nav!): Dezentes Gruppierungsfeld für direkten Editor-Wechsel */}
        {!useMobileShell && (
          <div className="hidden lg:flex items-center overflow-x-auto no-scrollbar shrink-0">
            <div
              role="tablist"
              aria-label={safeT('menuWorkspaces', 'Arbeitsbereiche')}
              className="inline-flex items-center bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-0.5 gap-0.5 shrink-0"
            >
              {workspaceTabs.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tab.active}
                  onClick={tab.onClick}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    tab.active
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs font-bold border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60 border border-transparent'
                  }`}
                  title={tab.label}
                >
                  <Icon name={tab.icon} size={12} className={tab.active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. RECHTS (IMMER SICHTBAR & ANGEPINNT!): Standort- & Struktur-Übersicht öffnen */}
        <button
          type="button"
          onClick={() => setIsTreePopoverOpen(prev => !prev)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border transition-all cursor-pointer shrink-0 ${
            isTreePopoverOpen
              ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-400'
          }`}
          title={safeT('trailOpenTreeOverview', 'Standort & Struktur-Übersicht anzeigen')}
        >
          <Icon name="GitMerge" size={12} className={isTreePopoverOpen ? 'text-white' : 'text-blue-500'} />
          <span>{safeT('trailOverviewBtn', 'Struktur')}</span>
        </button>
      </div>

      {/* Portal-gerendertes Android Bottom Sheet / Desktop Struktur-Drawer */}
      {renderDrawerPortaled()}
    </>
  );
};

module.exports = LocationTrailBar;
