const React = require('react');
const { useState, useEffect, useMemo, useRef, useCallback } = React;
const Icon = require('./Icons.jsx');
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

const safeResolveModule = (paths, globalKey, fallback) => {
  for (const p of paths) {
    try {
      const mod = require(p);
      if (mod && !(typeof mod === 'object' && Object.keys(mod).length === 0)) return mod.default || mod;
    } catch (e) {}
  }
  if (typeof window !== 'undefined') {
    if (globalKey && window[globalKey]) return window[globalKey];
    if (window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const targetName = paths[0].split('/').pop();
      const foundKey = keys.find(k => k === targetName || k.endsWith('/' + targetName) || k.includes(targetName.replace('.jsx', '')));
      if (foundKey) {
        if (typeof window.require === 'function') {
          try {
            const m = window.require(foundKey);
            if (m) return m.default || m;
          } catch (e) {}
        }
        const exp = window.__FinSPAModules[foundKey]?.exports;
        if (exp) return exp.default || exp;
      }
    }
  }
  return fallback;
};

const DataEngine = safeResolveModule(['./../data/DataEngine.jsx', '../data/DataEngine.jsx'], 'DataEngine', {});
const ApiSyncEngine = safeResolveModule(['./../api/ApiSyncEngine.jsx', '../api/ApiSyncEngine.jsx', '../../api/ApiSyncEngine.jsx'], 'ApiSyncEngine', { fetchAssetPrice: async () => null });
const LogoService = safeResolveModule(['./../api/LogoService.js', '../api/LogoService.js', '../../api/LogoService.js'], 'LogoService', null);
const AssetLogo = safeResolveModule(['./AssetLogo.jsx', './components/AssetLogo.jsx'], 'AssetLogo', null);

const SECURITIES_CLASSES = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund', 'managed_fund', 'pension_3a_managed'];
const SHARE_SECURITIES_CLASSES = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'];
const CASH_ACCOUNT_CLASSES = ['cash', 'credit_card', 'pension_cash', 'pension_3a_cash'];

const resolveCountryAssetClassLabel = (ac, fallbackLabel, settings) => {
  const hc = settings?.homeCountry || (typeof window !== 'undefined' && window.__finbundleHomeCountry) || 'CH';
  if (hc === 'CH') return fallbackLabel;
  const reg = typeof window !== 'undefined' ? window.FinBundleJurisdictions : null;
  if (reg?.getAssetClassLabel) {
    const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || settings?.language || 'de';
    return reg.getAssetClassLabel(hc, ac, uiLang, fallbackLabel);
  }
  return fallbackLabel;
};

const ASSET_CLASS_LABELS = {
  cash: ['acCash', 'Konten / Bargeld'],
  credit_card: ['acCreditCard', 'Kreditkarten'],
  stock: ['acStock', 'Aktien'],
  fund: ['acFund', 'Fonds / ETF'],
  crypto: ['acCrypto', 'Krypto'],
  realestate: ['acRealEstate', 'Immobilien'],
  mortgage: ['acMortgage', 'Hypotheken'],
  pension_cash: ['acPensionCash', 'Pensionskasse (2. Säule)'],
  pension_fund: ['acPensionFund', 'Vorsorge Fonds'],
  pension_3a_cash: ['acPension3aCash', 'Säule 3a Konto'],
  pension_3a_fund: ['acPension3aFund', 'Säule 3a Fonds'],
  managed_fund: ['acManagedFund', 'Verwaltetes Vermögen'],
  pension_3a_managed: ['acPension3aManaged', 'Säule 3a Verwaltet']
};

const escapeRegExp = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Hilfskomponente für das visuelle Markieren von Suchtreffern (Regex-sicher)
const HighlightText = ({ text, highlight }) => {
  const safeText = String(text || '');
  if (!highlight || !highlight.trim()) return <span>{safeText}</span>;
  const escaped = escapeRegExp(highlight.trim());
  const parts = safeText.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === highlight.trim().toLowerCase() ? (
          <mark key={i} className="bg-yellow-200 dark:bg-yellow-900/60 text-slate-900 dark:text-yellow-100 rounded-[2px] px-[1px]">{part}</mark>
        ) : part
      )}
    </span>
  );
};

const readStorage = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch (e) {
    return fallback;
  }
};

const writeStorage = (key, val) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, String(val));
  } catch (e) {}
};

const TreeView = ({
  data,
  viewMode,
  selectedNode,
  setSelectedNode,
  setActiveReport,
  isTreeVisible,
  setIsTreeVisible,
  showArchived,
  setShowArchived,
  expandedNodes,
  setExpandedNodes,
  toggleExpand,
  deleteNode,
  setModalObj,
  updateTreeData,
  activeProfile = null,
  t
}) => {
  const safeT = useCallback((key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback), [t]);

  // --- DRAG & DROP STATES (Baum & Schnellzugriff) ---
  const [draggedNodeId, setDraggedNodeId] = useState(null);
  const [dragOverNodeId, setDragOverNodeId] = useState(null);
  const [draggedPinId, setDraggedPinId] = useState(null);
  const [dragOverPinId, setDragOverPinId] = useState(null);
  const [isDragOverPinZone, setIsDragOverPinZone] = useState(false);

  // --- SUCHE, ANSICHT, SORTIERUNG, QUICK-FILTER & WÄHRUNG ---
  const [searchQuery, setSearchQuery] = useState('');
  const [groupBy, setGroupBy] = useState(() => readStorage('finbundle_tree_groupBy', 'tree')); // 'tree' | 'assetClass' | 'currency'
  const [sortBy, setSortBy] = useState(() => readStorage('finbundle_tree_sortBy', 'manual')); // 'manual' | 'value_desc' | 'alpha'
  const [currencyDisplay, setCurrencyDisplay] = useState(() => readStorage('finbundle_tree_currencyDisplay', 'orig')); // 'orig' | 'base'
  const [quickFilter, setQuickFilter] = useState('all'); // 'all' | 'securities' | 'cash' | 'foreign' | 'liquid'
  const [isPinnedOpen, setIsPinnedOpen] = useState(true);
  const [isWatchlistOpen, setIsWatchlistOpen] = useState(true);
  const [showTreeControls, setShowTreeControls] = useState(() => readStorage('finbundle_tree_showControls', 'false') === 'true');
  const [treeKeyDate, setTreeKeyDate] = useState(''); // '' = Heute, sonst 'YYYY-MM-DD'
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [multiSelectedIds, setMultiSelectedIds] = useState(() => new Set());
  const [isPrivacyMode, setIsPrivacyMode] = useState(() => typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode));
  const [virtualExpanded, setVirtualExpanded] = useState({});
  const [focusedGroupId, setFocusedGroupId] = useState(null);

  // --- KONTEXTMENÜ, INLINE-UMBENENNEN & LIVE-SYNC ---
  const [contextMenu, setContextMenu] = useState(null);
  const [editingNodeId, setEditingNodeId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingBudgetGroup, setEditingBudgetGroup] = useState(null);
  const cancelRenameRef = useRef(false);
  const [syncingAssetId, setSyncingAssetId] = useState(null);

  // --- RESIZABLE SPLITTER (DESKTOP) ---
  const [treeWidth, setTreeWidth] = useState(() => {
    const saved = parseInt(readStorage('finbundle_tree_width', '288'), 10);
    return (!isNaN(saved) && saved >= 220 && saved <= 520) ? saved : 288;
  });
  const [isResizing, setIsResizing] = useState(false);
  const treeScrollRef = useRef(null);
  const itemRefs = useRef({});

  // Erkennung für Android / Touch-Geräte
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /android/i.test(ua) || window.innerWidth < 768 || ('ontouchstart' in window);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const ua = navigator.userAgent || '';
      setIsTouchDevice(/android/i.test(ua) || window.innerWidth < 768 || ('ontouchstart' in window));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => { writeStorage('finbundle_tree_groupBy', groupBy); }, [groupBy]);
  useEffect(() => { writeStorage('finbundle_tree_sortBy', sortBy); }, [sortBy]);
  useEffect(() => { writeStorage('finbundle_tree_currencyDisplay', currencyDisplay); }, [currencyDisplay]);
  useEffect(() => { writeStorage('finbundle_tree_width', treeWidth); }, [treeWidth]);
  useEffect(() => { writeStorage('finbundle_tree_showControls', showTreeControls ? 'true' : 'false'); }, [showTreeControls]);
  useEffect(() => {
    const onPriv = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
    window.addEventListener('finspa-privacy-change', onPriv);
    return () => window.removeEventListener('finspa-privacy-change', onPriv);
  }, []);

  // Resizable Splitter Event-Handling
  useEffect(() => {
    if (!isResizing) return;
    const handleMouseMove = (e) => {
      const nextWidth = Math.min(520, Math.max(220, e.clientX));
      setTreeWidth(nextWidth);
    };
    const handleMouseUp = () => {
      setIsResizing(false);
      if (typeof window !== 'undefined') {
        setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
      }
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const todayReal = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
  const today = treeKeyDate || todayReal;
  const formatTreeVal = useCallback((val, cur) => {
    if (isPrivacyMode) return `•••• ${cur}`;
    return DataEngine.formatCurrency ? DataEngine.formatCurrency(val, 'de', cur) : val;
  }, [isPrivacyMode]);
  const allAssets = useMemo(() => (typeof DataEngine.getAllAssets === 'function' ? DataEngine.getAllAssets(data?.banks || []) : []), [data?.banks]);
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const effProfile = activeProfile || (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
  const allowWatchlist = effProfile?.features?.watchlist !== false;
  const showLogos = data?.settings?.showAssetLogos !== false && effProfile?.features?.assetLogos !== false;
  const logoCache = data?.logoCache || {};

  const handleQuickFetchLogo = async (targetNode) => {
    if (!targetNode || !LogoService || !updateTreeData) return;
    setContextMenu(null);
    const toastFn = (msg, type) => { if (typeof window !== 'undefined' && window.showToast) window.showToast(msg, type); };
    toastFn(`${safeT('msgLogoSearching', 'Suche Logo für')} ${targetNode.name}...`, 'info');
    try {
      const res = await LogoService.fetchLogoDataUrl({ node: targetNode, finKeys: data?.settings?.finApiKeys || {} });
      if (res && res.dataUrl) {
        const key = res.key || LogoService.getPrimaryLogoKey(targetNode);
        const nextCache = { ...(data?.logoCache || {}), [key]: res.dataUrl };
        const cleanI = LogoService.cleanIsin(targetNode.isin);
        const cleanT = LogoService.cleanTickerFull(targetNode.ticker);
        if (cleanI) nextCache[cleanI] = res.dataUrl;
        if (cleanT) nextCache[cleanT] = res.dataUrl;
        updateTreeData({ logoCache: nextCache });
        toastFn(`${safeT('msgLogoLoaded', 'Logo geladen')}: ${targetNode.name} (${res.provider})`, 'success');
      } else {
        toastFn(`${safeT('msgLogoNotFoundHint', 'Kein Logo gefunden (im PropertyEditor per Domain/Upload ergänzbar)')}: ${targetNode.name}`, 'warning');
      }
    } catch (e) {
      toastFn(`${safeT('msgLogoError', 'Logo-Fehler: ')}${e.message}`, 'error');
    }
  };

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  // Hilfsfunktion: Liquiditätsprüfung (konsistent mit DataEngine)
  const checkAssetLiquid = useCallback((asset) => {
    if (!asset) return false;
    const ac = (asset.assetClass || '').toLowerCase();
    if (['stock', 'fund', 'managed_fund', 'crypto', 'realestate', 'mortgage', 'pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'].includes(ac)) {
      return false;
    }
    const nm = (asset.name || '').toLowerCase();
    if (!nm.includes('3b') && (nm.includes('3a') || nm.includes('pensionskasse') || nm.includes('vorsorge') || nm.includes('bvg'))) {
      return false;
    }
    return asset.hasOwnProperty('isLiquid') ? Boolean(asset.isLiquid) : true;
  }, []);

  // --- 1. PERFORMANCE: Werte, Typen, Eltern-Beziehungen & Status-Indikatoren zentral vorberechnen ---
  const { nodeValues, nodeRawValues, nodeTypes, containerIds, assetStatusMap, totalPortfolioPositive } = useMemo(() => {
    const values = {};
    const rawValues = {};
    const types = {};
    const containers = [];
    const statusMap = {};
    const nowMs = Date.now();

    const calculate = (node) => {
      types[node.id] = node.type;
      if (node.isArchived && !showArchived) {
        values[node.id] = 0;
        rawValues[node.id] = 0;
        return 0;
      }

      if (node.type === 'bank' || node.type === 'category') {
        containers.push(node.id);
      }

      let val = 0;
      if (node.type === 'asset') {
        const calcVal = typeof DataEngine.getAssetValueAtDate === 'function'
          ? DataEngine.getAssetValueAtDate(node, today, allAssets, baseCurrency)
          : 0;
        const rVal = typeof DataEngine.getAssetRawValueAtDate === 'function'
          ? DataEngine.getAssetRawValueAtDate(node, today)
          : calcVal;
        rawValues[node.id] = rVal;
        val = node.isWatchlist ? 0 : calcVal;

        // Status-Indikatoren berechnen
        const ac = node.assetClass || 'cash';
        if (ac === 'credit_card') {
          const limit = Number(node.cardLimit || 5000);
          const used = rVal < 0 ? Math.abs(rVal) : 0;
          const usagePct = limit > 0 ? (used / limit) * 100 : 0;
          if (usagePct >= 80) {
            statusMap[node.id] = {
              kind: 'credit_warning',
              severity: usagePct >= 95 ? 'high' : 'medium',
              badge: `${Math.round(usagePct)}%`,
              tooltip: isPrivacyMode
                ? `${safeT('treeCreditWarn', 'Kreditkarten-Auslastung')}: ${usagePct.toFixed(1)}%`
                : `${safeT('treeCreditWarn', 'Kreditkarten-Auslastung')}: ${usagePct.toFixed(1)}% (${used.toFixed(0)} / ${limit.toFixed(0)} ${node.currency || baseCurrency})`
            };
          }
        } else if (SECURITIES_CLASSES.includes(ac) && node.ticker && node.ticker.trim()) {
          const syncBookings = (node.bookings || [])
            .filter(b => b.type === 'Wertanpassung' && (b.subCategory === 'API Kurs-Sync' || (b.comment || '').includes('EOD-Kurs') || (b.comment || '').includes('Kurs (FX:')))
            .sort((a, b) => new Date(b.date) - new Date(a.date));
          if (syncBookings.length === 0) {
            statusMap[node.id] = {
              kind: 'stale_sync',
              severity: 'info',
              tooltip: safeT('treeSyncNever', 'API-Kurs noch nie synchronisiert – Rechtsklick zum Aktualisieren')
            };
          } else {
            const lastDateMs = new Date(syncBookings[0].date).getTime();
            const daysOld = Math.floor((nowMs - lastDateMs) / (1000 * 60 * 60 * 24));
            if (daysOld > 7) {
              statusMap[node.id] = {
                kind: 'stale_sync',
                severity: daysOld > 30 ? 'medium' : 'info',
                tooltip: `${safeT('treeSyncStalePrefix', 'Letzter API Kurs-Sync vor')} ${daysOld} ${safeT('treeSyncDaysSuffix', 'Tagen')} (${(typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(syncBookings[0].date, data?.settings || {}) : syncBookings[0].date})`
              };
            }
          }
        }
      } else if (node.children) {
        val = node.children.reduce((sum, child) => sum + calculate(child), 0);
      }

      values[node.id] = val;
      return val;
    };

    let totalPos = 0;
    (data?.banks || []).forEach(bank => {
      const bankVal = calculate(bank);
      if (bankVal > 0) totalPos += bankVal;
    });

    return {
      nodeValues: values,
      nodeRawValues: rawValues,
      nodeTypes: types,
      containerIds: containers,
      assetStatusMap: statusMap,
      totalPortfolioPositive: totalPos
    };
  }, [data?.banks, showArchived, today, allAssets, baseCurrency, safeT]);

  // --- 2. UX: Auto-Expand beim Drag & Drop ---
  useEffect(() => {
    let timer;
    if (dragOverNodeId && draggedNodeId && !expandedNodes[dragOverNodeId]) {
      const targetType = nodeTypes[dragOverNodeId];
      if (targetType === 'bank' || targetType === 'category') {
        timer = setTimeout(() => {
          toggleExpand(dragOverNodeId, { stopPropagation: () => {} });
        }, 600);
      }
    }
    return () => clearTimeout(timer);
  }, [dragOverNodeId, draggedNodeId, expandedNodes, toggleExpand, nodeTypes]);

  // --- 3. DRAG & DROP IM HAUPTBAUM ---
  const handleDrop = (sourceId, targetId) => {
    if (!updateTreeData || !sourceId || sourceId === targetId) return;

    let banksCopy = JSON.parse(JSON.stringify(data.banks || []));
    let sourceNode = null;

    const removeNode = (nodes) => {
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i].id === sourceId) {
          sourceNode = nodes.splice(i, 1)[0];
          return true;
        }
        if (nodes[i].children && removeNode(nodes[i].children)) return true;
      }
      return false;
    };

    removeNode(banksCopy);
    if (!sourceNode) return;

    if (sourceNode.type === 'bank') {
      const targetIdx = banksCopy.findIndex(b => b.id === targetId);
      if (targetIdx !== -1) banksCopy.splice(targetIdx, 0, sourceNode);
      else banksCopy.push(sourceNode);
    } else {
      const insertNode = (nodes) => {
        for (let i = 0; i < nodes.length; i++) {
          if (nodes[i].id === targetId) {
            if (nodes[i].type === 'bank' || nodes[i].type === 'category') {
              if (!nodes[i].children) nodes[i].children = [];
              nodes[i].children.push(sourceNode);
            } else {
              nodes.splice(i + 1, 0, sourceNode);
            }
            return true;
          }
          if (nodes[i].children && insertNode(nodes[i].children)) return true;
        }
        return false;
      };

      if (!insertNode(banksCopy)) {
        if (banksCopy.length > 0) {
          if (!banksCopy[0].children) banksCopy[0].children = [];
          banksCopy[0].children.push(sourceNode);
        }
      }
    }
    updateTreeData({ banks: banksCopy });
  };

  // --- 4. SCHNELLZUGRIFF: ANPINNEN, PER DRAG & DROP ANPINNEN & UMSORTIEREN ---
  const pinnedNodes = useMemo(() => {
    const result = [];
    const traverse = (nodes, bankName = '') => {
      (nodes || []).forEach(n => {
        if (n.isArchived && !showArchived) return;
        const currentBank = n.type === 'bank' ? n.name : bankName;
        if (n.isPinned) {
          const q = searchQuery.trim().toLowerCase();
          const matchesQuery = !q ||
            (n.name || '').toLowerCase().includes(q) ||
            (n.ticker || '').toLowerCase().includes(q) ||
            (n.isin || '').toLowerCase().includes(q);
          if (matchesQuery) {
            result.push({ ...n, _bankName: currentBank });
          }
        }
        if (n.children) traverse(n.children, currentBank);
      });
    };
    traverse(data?.banks || []);
    return result.sort((a, b) => {
      const ordA = typeof a.pinOrder === 'number' ? a.pinOrder : 999999;
      const ordB = typeof b.pinOrder === 'number' ? b.pinOrder : 999999;
      if (ordA !== ordB) return ordA - ordB;
      return (a.name || '').localeCompare(b.name || '', 'de');
    });
  }, [data?.banks, showArchived, searchQuery]);

  const watchlistNodes = useMemo(() => {
    const res = [];
    const walk = (nodes, bankName = '') => {
      (nodes || []).forEach(n => {
        if (n.isArchived && !showArchived) return;
        const bName = n.type === 'bank' ? n.name : bankName;
        if (n.type === 'asset' && n.isWatchlist) {
          const q = searchQuery.trim().toLowerCase();
          const hit = !q || (n.name || '').toLowerCase().includes(q) || (n.ticker || '').toLowerCase().includes(q) || (n.tags || '').toLowerCase().includes(q);
          if (hit) res.push({ ...n, _bankName: bName });
        }
        if (n.children) walk(n.children, bName);
      });
    };
    walk(data?.banks || []);
    return res;
  }, [data?.banks, showArchived, searchQuery]);

  const togglePinNode = (nodeId, e, forcePin = null) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!updateTreeData) return;
    let toggledNode = null;
    const maxOrder = pinnedNodes.reduce((m, n) => Math.max(m, typeof n.pinOrder === 'number' ? n.pinOrder : 0), 0);

    const updateRecursive = (nodes) => (nodes || []).map(n => {
      if (n.id === nodeId) {
        const nextPinned = forcePin !== null ? forcePin : !n.isPinned;
        toggledNode = {
          ...n,
          isPinned: nextPinned,
          pinOrder: nextPinned ? (typeof n.pinOrder === 'number' ? n.pinOrder : maxOrder + 1) : undefined
        };
        return toggledNode;
      }
      if (n.children) return { ...n, children: updateRecursive(n.children) };
      return n;
    });

    updateTreeData({ banks: updateRecursive(data?.banks || []) });
    if (selectedNode && selectedNode.id === nodeId && toggledNode) {
      setSelectedNode(prev => ({ ...prev, isPinned: toggledNode.isPinned, pinOrder: toggledNode.pinOrder }));
    }
    if (typeof window !== 'undefined' && window.showToast && toggledNode) {
      window.showToast(
        toggledNode.isPinned
          ? `${safeT('msgAssetPinned', 'An Schnellzugriff angepinnt')}: ${toggledNode.name}`
          : `${safeT('msgAssetUnpinned', 'Aus Schnellzugriff entfernt')}: ${toggledNode.name}`,
        'info'
      );
    }
  };

  const handleReorderPins = (sourceId, targetPinId = null) => {
    if (!updateTreeData || !sourceId) return;

    const currentIds = pinnedNodes.map(p => p.id);
    const filtered = currentIds.filter(id => id !== sourceId);
    if (targetPinId && targetPinId !== sourceId) {
      const targetIdx = filtered.indexOf(targetPinId);
      if (targetIdx >= 0) filtered.splice(targetIdx, 0, sourceId);
      else filtered.push(sourceId);
    } else {
      filtered.push(sourceId);
    }

    const orderMap = {};
    filtered.forEach((id, idx) => { orderMap[id] = idx; });

    let pinnedName = '';
    let wasAlreadyPinned = currentIds.includes(sourceId);
    const updateRecursive = (nodes) => (nodes || []).map(n => {
      let copy = n;
      if (orderMap[n.id] !== undefined) {
        if (n.id === sourceId) pinnedName = n.name;
        copy = { ...n, isPinned: true, pinOrder: orderMap[n.id] };
      }
      if (copy.children) return { ...copy, children: updateRecursive(copy.children) };
      return copy;
    });

    updateTreeData({ banks: updateRecursive(data?.banks || []) });
    if (selectedNode && orderMap[selectedNode.id] !== undefined) {
      setSelectedNode(prev => ({ ...prev, isPinned: true, pinOrder: orderMap[selectedNode.id] }));
    }
    if (!wasAlreadyPinned && pinnedName && typeof window !== 'undefined' && window.showToast) {
      window.showToast(`${safeT('msgAssetPinned', 'An Schnellzugriff angepinnt')}: ${pinnedName}`, 'info');
    }
  };

  // --- 5. INLINE-UMBENENNEN (BANK, KATEGORIE, ASSET & BUDGET) ---
  const startRename = (node, budgetGroupKey = null) => {
    if (!node || !node.id) return;
    cancelRenameRef.current = false;
    setEditingNodeId(node.id);
    setEditingName(node.name || '');
    setEditingBudgetGroup(budgetGroupKey);
    setContextMenu(null);
  };

  const commitRename = () => {
    if (cancelRenameRef.current) {
      cancelRenameRef.current = false;
      setEditingNodeId(null);
      setEditingBudgetGroup(null);
      return;
    }
    const trimmed = editingName.trim();
    const targetId = editingNodeId;
    const bGroup = editingBudgetGroup;
    setEditingNodeId(null);
    setEditingBudgetGroup(null);

    if (!targetId || !trimmed || !updateTreeData) return;

    if (bGroup) {
      const newBudget = { ...(data.budget || {}) };
      newBudget[bGroup] = (newBudget[bGroup] || []).map(item =>
        item.id === targetId ? { ...item, name: trimmed } : item
      );
      updateTreeData({ budget: newBudget });
      if (selectedNode && selectedNode.id === targetId) {
        setSelectedNode(prev => ({ ...prev, name: trimmed }));
      }
    } else {
      const updateRecursive = (nodes) => (nodes || []).map(n => {
        if (n.id === targetId) return { ...n, name: trimmed };
        if (n.children) return { ...n, children: updateRecursive(n.children) };
        return n;
      });
      updateTreeData({ banks: updateRecursive(data?.banks || []) });
      if (selectedNode && selectedNode.id === targetId) {
        setSelectedNode(prev => ({ ...prev, name: trimmed }));
      }
    }
    if (typeof window !== 'undefined' && window.showToast) {
      window.showToast(`${safeT('msgRenamed', 'Umbenannt')}: ${trimmed}`, 'success');
    }
  };

  // --- 6. DIREKTE SCHNELLAKTIONEN: BUCHUNG & LIVE-KURS IM KONTEXTMENÜ ---
  const getDefaultBookingType = (asset) => {
    const ac = asset?.assetClass || 'cash';
    if (ac === 'realestate') return 'Wertanpassung';
    if (ac === 'mortgage') return 'Abzahlung';
    if (ac === 'credit_card') return 'Auszahlung';
    if (SHARE_SECURITIES_CLASSES.includes(ac)) return 'Kauf';
    return 'Einzahlung';
  };

  const handleQuickBooking = (assetNode) => {
    if (!assetNode || !setModalObj) return;
    setSelectedNode({ ...assetNode, selectedBooking: null });
    setActiveReport(null);
    setModalObj({
      type: 'addBooking',
      assetId: assetNode.id,
      defaultType: getDefaultBookingType(assetNode)
    });
    setContextMenu(null);
  };

  const handleQuickSyncPrice = async (assetNode) => {
    if (!assetNode || !updateTreeData) return;
    setContextMenu(null);
    setSyncingAssetId(assetNode.id);

    const toastFn = (msg, type) => {
      if (typeof window !== 'undefined' && window.showToast) window.showToast(msg, type);
    };

    try {
      const finKeys = data?.settings?.finApiKeys || {};
      const result = await ApiSyncEngine.fetchAssetPrice({
        assetNode,
        finKeys,
        baseCurrency,
        showToast: toastFn,
        safeT: (_, k, fb) => safeT(k, fb),
        t
      });

      if (result && result.price > 0) {
        const { price, provider, apiDate, currentFxRate, ticker } = result;
        const fromCur = assetNode.currency || baseCurrency;
        const genId = DataEngine.generateId || (() => Math.random().toString(36).substr(2, 9));

        const updateRecursive = (nodes) => (nodes || []).map(n => {
          if (n.id === assetNode.id) {
            const bookings = [...(n.bookings || [])];
            const existingIdx = bookings.findIndex(b => b.date === apiDate && b.type === 'Wertanpassung' && b.subCategory === 'API Kurs-Sync');
            const syncEntry = {
              id: existingIdx >= 0 ? bookings[existingIdx].id : genId(),
              date: apiDate,
              type: 'Wertanpassung',
              subCategory: 'API Kurs-Sync',
              price,
              amount: 0,
              bookingExchangeRate: currentFxRate,
              comment: `#${String(provider || 'API').replace(/\s+/g, '')} EOD-Kurs (FX: 1 ${fromCur} = ${currentFxRate} ${baseCurrency})`,
              _timestamp: Date.now()
            };
            if (existingIdx >= 0) bookings[existingIdx] = syncEntry;
            else bookings.push(syncEntry);

            const updated = {
              ...n,
              price,
              exchangeRate: currentFxRate,
              ticker: ticker || n.ticker,
              bookings
            };
            if (selectedNode && selectedNode.id === assetNode.id) {
              setSelectedNode({ ...updated, selectedBooking: null });
            }
            return updated;
          }
          if (n.children) return { ...n, children: updateRecursive(n.children) };
          return n;
        });

        updateTreeData({ banks: updateRecursive(data?.banks || []) });
        toastFn(`${assetNode.name}: ${price} ${fromCur} (${apiDate})`, 'success');
      } else if (result !== null) {
        toastFn(safeT('msgPriceFetchFailed', 'Kursabruf fehlgeschlagen. Ticker/ISIN oder API-Key prüfen.'), 'error');
      }
    } catch (err) {
      toastFn(`${safeT('msgError', 'Fehler: ')}${err.message}`, 'error');
    } finally {
      setSyncingAssetId(null);
    }
  };

  // --- 7. KONTEXTMENÜ POSITIONIERUNG ---
  const handleContextMenu = (e, node, budgetGroupKey = null) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 225;
    const menuHeight = 250;
    const rawX = e.clientX || (e.touches && e.touches[0]?.clientX) || 40;
    const rawY = e.clientY || (e.touches && e.touches[0]?.clientY) || 100;
    const safeX = typeof window !== 'undefined' ? Math.min(rawX, window.innerWidth - menuWidth - 12) : rawX;
    const safeY = typeof window !== 'undefined' ? Math.min(rawY, window.innerHeight - menuHeight - 12) : rawY;
    setContextMenu({ x: Math.max(8, safeX), y: Math.max(8, safeY), node, budgetGroupKey });
  };

  // --- 8. FILTERUNG, SORTIERUNG & ALTERNATIVE GRUPPIERUNG ---
  const matchesAssetFilter = useCallback((asset) => {
    if (!asset || asset.type !== 'asset') return true;
    if (asset.isArchived && !showArchived) return false;

    const ac = (asset.assetClass || 'cash').toLowerCase();
    if (quickFilter === 'securities' && !SECURITIES_CLASSES.includes(ac)) return false;
    if (quickFilter === 'cash' && !CASH_ACCOUNT_CLASSES.includes(ac)) return false;
    if (quickFilter === 'foreign' && (!asset.currency || asset.currency === baseCurrency)) return false;
    if (quickFilter === 'liquid' && !checkAssetLiquid(asset)) return false;

    return true;
  }, [showArchived, quickFilter, baseCurrency, checkAssetLiquid]);

  const sortNodeList = useCallback((nodes) => {
    if (!Array.isArray(nodes) || sortBy === 'manual') return nodes;
    return [...nodes].sort((a, b) => {
      if (sortBy === 'value_desc') {
        const diff = (nodeValues[b.id] || 0) - (nodeValues[a.id] || 0);
        if (Math.abs(diff) > 0.005) return diff;
      }
      return (a.name || '').localeCompare(b.name || '', 'de');
    });
  }, [sortBy, nodeValues]);

  const filterAndSortTreeNodes = useCallback((nodes, query) => {
    const q = (query || '').trim().toLowerCase();
    const hasQuick = quickFilter !== 'all';

    const mapped = (nodes || []).map(node => {
      if (node.isArchived && !showArchived) return null;

      if (node.type === 'asset') {
        if (!matchesAssetFilter(node)) return null;
        if (!q) return { ...node };
        const hit = (node.name || '').toLowerCase().includes(q) ||
          (node.ticker || '').toLowerCase().includes(q) ||
          (node.isin || '').toLowerCase().includes(q) ||
          (node.currency || '').toLowerCase().includes(q) ||
          (node.tags || '').toLowerCase().includes(q);
        return hit ? { ...node } : null;
      }

      const matchesSelf = !hasQuick && q && (node.name || '').toLowerCase().includes(q);
      const filteredChildren = node.children ? filterAndSortTreeNodes(node.children, matchesSelf ? '' : query) : [];

      if (hasQuick) {
        return filteredChildren.length > 0 ? { ...node, children: filteredChildren } : null;
      }
      if (q) {
        if (filteredChildren.length > 0 || matchesSelf) {
          return { ...node, children: filteredChildren };
        }
        return null;
      }
      return { ...node, children: filteredChildren };
    }).filter(Boolean);

    return sortNodeList(mapped);
  }, [showArchived, quickFilter, matchesAssetFilter, sortNodeList]);

  const filteredBanks = useMemo(() => {
    return filterAndSortTreeNodes(data?.banks || [], searchQuery);
  }, [data?.banks, searchQuery, filterAndSortTreeNodes]);

  // Sichtbare Assets (für alternative Gruppierungen & Live-Treffersumme im Footer)
  const visibleAssetsFlat = useMemo(() => {
    const res = [];
    const collect = (nodes, bankName = '') => {
      (nodes || []).forEach(n => {
        const bName = n.type === 'bank' ? n.name : bankName;
        if (n.type === 'asset') res.push({ ...n, _bankName: bName });
        if (n.children) collect(n.children, bName);
      });
    };
    collect(filteredBanks, '');
    return res;
  }, [filteredBanks]);

  const filteredTotalBase = useMemo(() => {
    return visibleAssetsFlat.reduce((sum, a) => sum + (nodeValues[a.id] || 0), 0);
  }, [visibleAssetsFlat, nodeValues]);

  // Alternative Gruppierung nach Anlageklasse oder Währung (ohne Datenänderung)
  const groupedVirtualSections = useMemo(() => {
    if (groupBy === 'tree') return [];
    const groupsMap = {};

    visibleAssetsFlat.forEach(asset => {
      let groupKey = '';
      let groupLabel = '';
      let groupIcon = 'Layers';
      let groupColor = 'text-blue-500';

      if (groupBy === 'assetClass') {
        const ac = asset.assetClass || 'cash';
        groupKey = `vgrp_ac_${ac}`;
        const labelDef = ASSET_CLASS_LABELS[ac];
        const baseLabel = labelDef ? safeT(labelDef[0], labelDef[1]) : ac.toUpperCase();
        groupLabel = resolveCountryAssetClassLabel(ac, baseLabel, data?.settings);
        if (ac === 'credit_card') { groupIcon = 'CreditCard'; groupColor = 'text-indigo-500'; }
        else if (ac === 'realestate') { groupIcon = 'Home'; groupColor = 'text-blue-500'; }
        else if (ac === 'mortgage') { groupIcon = 'Building'; groupColor = 'text-red-500'; }
        else if (ac.includes('pension')) { groupIcon = 'Lock'; groupColor = 'text-slate-500'; }
        else if (ac === 'crypto') { groupIcon = 'Coins'; groupColor = 'text-orange-500'; }
        else if (ac === 'stock' || ac === 'fund' || ac === 'managed_fund') { groupIcon = 'TrendingUp'; groupColor = 'text-emerald-500'; }
        else { groupIcon = 'Wallet'; groupColor = 'text-emerald-600'; }
      } else {
        const cur = asset.currency || baseCurrency;
        groupKey = `vgrp_cur_${cur}`;
        groupLabel = `${cur}${cur === baseCurrency ? ` (${safeT('labelBaseShort', 'Basis')})` : ''}`;
        groupIcon = cur === 'USD' ? 'DollarSign' : (cur === 'EUR' ? 'EuroSign' : 'Globe');
        groupColor = cur === baseCurrency ? 'text-emerald-600' : 'text-indigo-500';
      }

      if (!groupsMap[groupKey]) {
        groupsMap[groupKey] = {
          id: groupKey,
          name: groupLabel,
          iconName: groupIcon,
          iconColor: groupColor,
          totalBase: 0,
          children: []
        };
      }
      groupsMap[groupKey].children.push(asset);
      groupsMap[groupKey].totalBase += (nodeValues[asset.id] || 0);
    });

    const list = Object.values(groupsMap).map(g => ({
      ...g,
      children: sortNodeList(g.children)
    }));

    if (sortBy === 'alpha') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    } else {
      list.sort((a, b) => b.totalBase - a.totalBase);
    }
    return list;
  }, [groupBy, visibleAssetsFlat, nodeValues, sortNodeList, sortBy, baseCurrency, safeT]);

  // --- 9. ALLE AUF-/ZUKLAPPEN (Strukturbaum & Virtuelle Gruppen) ---
  const isAnyContainerCollapsed = useMemo(() => {
    if (groupBy !== 'tree') {
      return groupedVirtualSections.some(g => virtualExpanded[g.id] === false);
    }
    return containerIds.some(id => !expandedNodes[id]);
  }, [groupBy, groupedVirtualSections, virtualExpanded, containerIds, expandedNodes]);

  const handleToggleExpandAll = () => {
    const shouldExpand = isAnyContainerCollapsed;
    if (groupBy !== 'tree') {
      const next = {};
      groupedVirtualSections.forEach(g => { next[g.id] = shouldExpand; });
      setVirtualExpanded(next);
      return;
    }

    if (typeof setExpandedNodes === 'function') {
      const next = { root: true };
      containerIds.forEach(id => { next[id] = shouldExpand; });
      setExpandedNodes(next);
    } else if (typeof toggleExpand === 'function') {
      containerIds.forEach(id => {
        if (Boolean(expandedNodes[id]) !== shouldExpand) {
          toggleExpand(id, { stopPropagation: () => {} });
        }
      });
    }
  };

  // --- 10. FLACHE LISTE FÜR TASTATURNAVIGATION (↑/↓/←/→/F2) ---
  const visibleFlatNavItems = useMemo(() => {
    const items = [];
    if (viewMode === 'budget') {
      const filterB = (arr) => !searchQuery ? arr : arr.filter(i => (i.name || '').toLowerCase().includes(searchQuery.toLowerCase()));
      ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => {
        filterB(data?.budget?.[grp] || []).forEach(item => {
          items.push({ id: item.id, kind: 'budget', node: item, budgetGroupKey: grp, parentId: null, hasChildren: false });
        });
      });
      return items;
    }

    if (groupBy !== 'tree') {
      groupedVirtualSections.forEach(g => {
        const isExp = searchQuery ? true : (virtualExpanded[g.id] !== false);
        items.push({ id: g.id, kind: 'vgroup', node: g, parentId: null, hasChildren: g.children.length > 0, isExpanded: isExp });
        if (isExp) {
          g.children.forEach(a => {
            items.push({ id: a.id, kind: 'node', node: a, parentId: g.id, hasChildren: false, isExpanded: false });
          });
        }
      });
      return items;
    }

    const walk = (nodes, pId = null) => {
      (nodes || []).forEach(n => {
        const hasCh = Boolean(n.children && n.children.length > 0);
        const isExp = (searchQuery || quickFilter !== 'all') ? true : Boolean(expandedNodes[n.id]);
        items.push({ id: n.id, kind: 'node', node: n, parentId: pId, hasChildren: hasCh, isExpanded: isExp });
        if (hasCh && isExp) walk(n.children, n.id);
      });
    };
    walk(filteredBanks, null);
    return items;
  }, [viewMode, groupBy, groupedVirtualSections, virtualExpanded, filteredBanks, expandedNodes, searchQuery, quickFilter, data?.budget]);

  const selectNavItem = (item) => {
    if (!item) return;
    if (item.kind === 'vgroup') {
      setFocusedGroupId(item.id);
    } else if (item.kind === 'budget') {
      setFocusedGroupId(null);
      setSelectedNode({ ...item.node, budgetType: item.budgetGroupKey });
      setActiveReport(null);
    } else {
      setFocusedGroupId(null);
      setSelectedNode({ ...item.node, selectedBooking: null });
      setActiveReport(null);
    }
    const el = itemRefs.current[item.id];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  };

  const handleTreeKeyDown = (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (!visibleFlatNavItems.length) return;

    const activeId = focusedGroupId || selectedNode?.id;
    const curIdx = visibleFlatNavItems.findIndex(it => it.id === activeId);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = curIdx < 0 ? 0 : Math.min(visibleFlatNavItems.length - 1, curIdx + 1);
      selectNavItem(visibleFlatNavItems[nextIdx]);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = curIdx < 0 ? 0 : Math.max(0, curIdx - 1);
      selectNavItem(visibleFlatNavItems[prevIdx]);
    } else if (e.key === 'ArrowRight' && curIdx >= 0) {
      e.preventDefault();
      const cur = visibleFlatNavItems[curIdx];
      if (cur.hasChildren) {
        if (!cur.isExpanded) {
          if (cur.kind === 'vgroup') setVirtualExpanded(prev => ({ ...prev, [cur.id]: true }));
          else toggleExpand(cur.id, { stopPropagation: () => {} });
        } else if (curIdx + 1 < visibleFlatNavItems.length && visibleFlatNavItems[curIdx + 1].parentId === cur.id) {
          selectNavItem(visibleFlatNavItems[curIdx + 1]);
        }
      }
    } else if (e.key === 'ArrowLeft' && curIdx >= 0) {
      e.preventDefault();
      const cur = visibleFlatNavItems[curIdx];
      if (cur.hasChildren && cur.isExpanded) {
        if (cur.kind === 'vgroup') setVirtualExpanded(prev => ({ ...prev, [cur.id]: false }));
        else toggleExpand(cur.id, { stopPropagation: () => {} });
      } else if (cur.parentId) {
        const parentItem = visibleFlatNavItems.find(it => it.id === cur.parentId);
        if (parentItem) selectNavItem(parentItem);
      }
    } else if (e.key === 'F2' && curIdx >= 0) {
      e.preventDefault();
      const cur = visibleFlatNavItems[curIdx];
      if (cur.kind === 'node') startRename(cur.node, null);
      else if (cur.kind === 'budget') startRename(cur.node, cur.budgetGroupKey);
    }
  };

  // --- 11. VISUELLE HELPER ---
  const getNodeVisualMeta = (node, isExpanded = false) => {
    const isForeignCurrency = node.type === 'asset' && node.currency && node.currency !== baseCurrency;
    const isCreditCard = node.type === 'asset' && node.assetClass === 'credit_card';
    let iconName = 'Wallet', iconColor = 'text-emerald-500';
    if (node.type === 'bank') {
      iconName = 'Shield';
      iconColor = 'text-slate-500 dark:text-slate-400';
    } else if (node.type === 'category') {
      iconName = isExpanded ? 'FolderOpen' : 'Folder';
      iconColor = 'text-yellow-500';
    } else if (node.type === 'asset') {
      if (isCreditCard) { iconName = 'CreditCard'; iconColor = 'text-indigo-500 dark:text-indigo-400'; }
      else if (node.assetClass === 'realestate') { iconName = 'Home'; iconColor = 'text-blue-500'; }
      else if (node.assetClass === 'mortgage') { iconName = 'Building'; iconColor = 'text-red-500'; }
      else if (node.assetClass?.includes('pension')) { iconName = 'Lock'; iconColor = 'text-slate-500'; }
      else if (node.assetClass === 'crypto') { iconName = 'Coins'; iconColor = 'text-orange-500'; }
      else if (node.assetClass === 'fund' || node.assetClass === 'stock' || node.assetClass === 'managed_fund') { iconName = 'TrendingUp'; iconColor = 'text-emerald-500'; }
      else if (node.assetClass === 'cash' || !node.assetClass) {
        if (node.currency === 'USD') { iconName = 'DollarSign'; iconColor = 'text-emerald-500'; }
        else if (node.currency === 'EUR') { iconName = 'EuroSign'; iconColor = 'text-blue-500'; }
        else { iconName = 'Wallet'; iconColor = 'text-emerald-600 dark:text-emerald-400'; }
      }
      if (isForeignCurrency) iconColor = 'text-indigo-500 dark:text-indigo-400';
    }
    return { iconName, iconColor, isForeignCurrency, isCreditCard };
  };

  const getDisplayAmountAndCurrency = (node) => {
    const baseVal = nodeValues[node.id] || 0;
    const isForeign = node.type === 'asset' && node.currency && node.currency !== baseCurrency;
    if (node.type === 'asset' && isForeign && currencyDisplay === 'orig') {
      return {
        val: nodeRawValues[node.id] !== undefined ? nodeRawValues[node.id] : baseVal,
        cur: node.currency
      };
    }
    return {
      val: baseVal,
      cur: (node.type === 'asset' && !isForeign && node.currency) ? node.currency : baseCurrency
    };
  };

  const renderStatusDot = (node) => {
    if (syncingAssetId === node.id) {
      return <Icon name="Loader" size={11} className="animate-spin text-indigo-500 shrink-0" title={safeT('btnSyncRunning', 'Sync läuft...')} />;
    }
    const status = assetStatusMap[node.id];
    if (!status) return null;
    if (status.kind === 'credit_warning') {
      return (
        <span
          title={status.tooltip}
          className={`px-1 py-0.2 text-[8px] font-black font-mono rounded shrink-0 ${
            status.severity === 'high'
              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 ring-1 ring-rose-400/50'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 ring-1 ring-amber-400/50'
          }`}
        >
          {status.badge}
        </span>
      );
    }
    if (status.kind === 'stale_sync') {
      return (
        <span
          title={status.tooltip}
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${status.severity === 'medium' ? 'bg-amber-500' : 'bg-amber-400/80'}`}
        />
      );
    }
    return null;
  };

  const filterBudgetList = (items) => {
    if (!searchQuery) return items;
    return items.filter(item => (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()));
  };

  // --- 12. RENDER EINZELNER BAUMKNOTEN ---
  const renderNode = (node, depth = 0, parentDenom = null, isGroupedChild = false) => {
    if (node.isArchived && !showArchived) return null;
    const isSelected = !focusedGroupId && selectedNode?.id === node.id;
    const isMultiSelected = multiSelectedIds.has(node.id);
    const isExpanded = (searchQuery || quickFilter !== 'all') ? true : Boolean(expandedNodes[node.id]);
    const hasChildren = !isGroupedChild && node.children && node.children.length > 0;
    const isEditing = editingNodeId === node.id;

    const { iconName, iconColor, isForeignCurrency, isCreditCard } = getNodeVisualMeta(node, isExpanded);
    const isDragOver = dragOverNodeId === node.id;
    const isBeingDragged = draggedNodeId === node.id;

    const nodeValue = nodeValues[node.id] || 0;
    const { val: displayValue, cur: displayCurrency } = getDisplayAmountAndCurrency(node);

    // 2px Gewichtungs-Balken für Banken & Kategorien
    const showWeightBar = (node.type === 'bank' || node.type === 'category') && nodeValue > 0;
    const denom = node.type === 'bank'
      ? totalPortfolioPositive
      : (parentDenom && parentDenom > 0 ? parentDenom : totalPortfolioPositive);
    const weightPct = showWeightBar && denom > 0 ? Math.min(100, (nodeValue / denom) * 100) : 0;

    return (
      <div key={`${isGroupedChild ? 'grp_' : ''}${node.id}`} className="select-none text-sm w-full">
        <div
          ref={el => { itemRefs.current[node.id] = el; }}
          draggable={!isTouchDevice && !isEditing && !isGroupedChild && viewMode !== 'budget'}
          onDragStart={(e) => {
            e.stopPropagation();
            setDraggedNodeId(node.id);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', node.id);
          }}
          onDragOver={(e) => {
            if (isGroupedChild) return;
            e.preventDefault();
            e.stopPropagation();

            const draggedType = nodeTypes[draggedNodeId];
            let isValidDrop = false;
            if (draggedType === 'asset' && (node.type === 'bank' || node.type === 'category' || node.type === 'asset')) isValidDrop = true;
            else if (draggedType === 'category' && (node.type === 'bank' || node.type === 'category')) isValidDrop = true;
            else if (draggedType === 'bank' && node.type === 'bank') isValidDrop = true;

            if (!isValidDrop) {
              e.dataTransfer.dropEffect = 'none';
              if (dragOverNodeId === node.id) setDragOverNodeId(null);
              return;
            }
            if (draggedNodeId && draggedNodeId !== node.id) setDragOverNodeId(node.id);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (dragOverNodeId === node.id) setDragOverNodeId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragOverNodeId(null);
            if (!isGroupedChild && draggedNodeId && draggedNodeId !== node.id) {
              if (nodeTypes[draggedNodeId] === 'asset' && node.type === 'asset' && setModalObj) {
                const srcAsset = allAssets.find(a => a.id === draggedNodeId);
                if (srcAsset) {
                  setSelectedNode({ ...srcAsset, selectedBooking: null });
                  setActiveReport(null);
                  setModalObj({
                    type: 'addBooking',
                    assetId: srcAsset.id,
                    defaultType: 'Umbuchung',
                    targetAssetId: node.id
                  });
                }
              } else {
                handleDrop(draggedNodeId, node.id);
              }
            }
            setDraggedNodeId(null);
          }}
          onDragEnd={() => {
            setDraggedNodeId(null);
            setDragOverNodeId(null);
            setIsDragOverPinZone(false);
          }}
          onContextMenu={(e) => handleContextMenu(e, node)}
          onDoubleClick={(e) => {
            if (isTouchDevice) return;
            e.stopPropagation();
            startRename(node, null);
          }}
          className={`relative flex items-center justify-between ${isTouchDevice ? 'py-2.5 px-2.5 min-h-[42px]' : 'py-2 md:py-1.5 px-1.5'} cursor-pointer rounded-xl md:rounded transition-all duration-150 group 
            ${isMultiSelected ? 'bg-indigo-100/90 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 ring-1 ring-indigo-400 font-semibold' : (isSelected ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-semibold' : 'hover:bg-gray-200/80 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300')} 
            ${node.isArchived ? 'opacity-50' : ''}
            ${isDragOver ? (nodeTypes[draggedNodeId] === 'asset' && node.type === 'asset' ? 'ring-2 ring-emerald-500 bg-emerald-50 dark:bg-emerald-900/40 border border-emerald-400 border-dashed z-10' : 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/40 border border-blue-400 border-dashed scale-[1.01] z-10 shadow-sm') : ''}
            ${isBeingDragged ? 'opacity-30 scale-95' : ''}
          `}
          onClick={(e) => {
            if (isEditing) return;
            if ((e.ctrlKey || e.metaKey) && node.type === 'asset') {
              e.stopPropagation();
              setMultiSelectedIds(prev => {
                const next = new Set(prev);
                if (next.has(node.id)) next.delete(node.id);
                else next.add(node.id);
                return next;
              });
              return;
            }
            if (multiSelectedIds.size > 0) setMultiSelectedIds(new Set());
            setFocusedGroupId(null);
            setSelectedNode({ ...node, selectedBooking: null });
            setActiveReport(null);
          }}
        >
          <div className="flex items-center gap-1 truncate min-w-0 flex-1 pr-1.5">
            {hasChildren ? (
              <div onClick={(e) => { e.stopPropagation(); toggleExpand(node.id, e); }} className={`${isTouchDevice ? 'w-7 h-7' : 'w-5 h-5 md:w-3.5 md:h-3.5'} flex items-center justify-center rounded-lg hover:bg-gray-300 dark:hover:bg-slate-700 shrink-0`}>
                <Icon name={isExpanded ? 'ChevronDown' : 'ChevronRight'} size={11} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 shrink-0" />
              </div>
            ) : <span className="w-1.5 shrink-0"></span>}

            {AssetLogo && (node.type === 'bank' || node.type === 'asset') ? (
              <AssetLogo node={node} logoCache={logoCache} enabled={showLogos} size={16} fallbackIcon={iconName} fallbackColor={iconColor} fallbackIconSize={14} rounded="rounded-[4px]" />
            ) : (
              <Icon name={iconName} className={`${iconColor} shrink-0`} size={14} />
            )}

            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={editingName}
                onChange={e => setEditingName(e.target.value)}
                onClick={e => e.stopPropagation()}
                onDoubleClick={e => e.stopPropagation()}
                onBlur={commitRename}
                onKeyDown={e => {
                  e.stopPropagation();
                  if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                  if (e.key === 'Escape') { cancelRenameRef.current = true; setEditingNodeId(null); }
                }}
                className="flex-1 min-w-0 px-1.5 py-0.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-blue-500 rounded outline-none text-slate-900 dark:text-white"
              />
            ) : (
              <span className="truncate pr-0.5" title={`${node.name}${isGroupedChild && node._bankName ? ` (${node._bankName})` : ''}`}>
                <HighlightText text={node.name} highlight={searchQuery} />
              </span>
            )}

            {!isEditing && node.isPinned && (
              <Icon name="Bookmark" size={10} className={`text-amber-500 shrink-0 ${isTouchDevice ? 'opacity-85' : 'opacity-0 group-hover:opacity-100'} transition-opacity`} title={safeT('labelPinnedQuickAccess', 'Angepinnt')} />
            )}

            {!isEditing && node.type === 'bank' && data?.settings?.tradingAgentEnabled && node.tradingProfile && (
              <span
                className={`px-1 py-0.2 text-[8px] font-black uppercase tracking-wider rounded shrink-0 pointer-events-none border ${
                  node.tradingProfile.instituteType === 'broker'
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                    : (node.tradingProfile.instituteType === 'pension_readonly' || !node.tradingProfile.tradingAllowed
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                        : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60')
                }`}
                title={node.tradingProfile.tradingAllowed
                  ? `Courtage: Min. ${node.tradingProfile.minFee ?? 0} ${node.tradingProfile.feeCurrency || baseCurrency} (${node.tradingProfile.feePercent ?? 0}%)`
                  : 'Trading Agent: Read-Only'}
              >
                {node.tradingProfile.instituteType === 'broker' ? 'Broker' : ((node.tradingProfile.instituteType === 'pension_readonly' || !node.tradingProfile.tradingAllowed) ? 'RO' : 'Bank')}
              </span>
            )}

            {!isEditing && isCreditCard && (
              <span className="px-1 py-0.2 text-[8px] font-black uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 rounded shrink-0 pointer-events-none border border-indigo-200 dark:border-indigo-800/60">
                {safeT('badgeCardShort', 'Karte')}
              </span>
            )}

            {!isEditing && isForeignCurrency && currencyDisplay === 'base' && (
              <span className="px-1 py-0.2 text-[8.5px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded shrink-0 pointer-events-none">
                {node.currency}
              </span>
            )}
          </div>

          {!isEditing && (
            <div className="flex items-center gap-1 shrink-0">
              {renderStatusDot(node)}

              <span className={`text-[11px] font-mono text-gray-500 dark:text-gray-400 tabular-nums transition-all ${isTouchDevice ? '' : 'group-hover:hidden'}`}>
                {formatTreeVal(displayValue, displayCurrency)}
              </span>

              {isTouchDevice ? (
                <button
                  type="button"
                  onClick={(e) => handleContextMenu(e, node)}
                  className="p-1.5 rounded-md text-gray-400 hover:text-slate-700 dark:hover:text-slate-200 active:bg-gray-200 dark:active:bg-slate-700"
                  title={safeT('colActions', 'Aktionen')}
                >
                  <Icon name="MoreVertical" size={14} />
                </button>
              ) : (
                <div className="hidden group-hover:flex gap-1 items-center transition-all">
                  <Icon
                    name="Bookmark"
                    size={13}
                    className={`p-0.5 transition-colors ${node.isPinned ? 'text-amber-500 hover:text-amber-600' : 'text-gray-400 hover:text-amber-500'}`}
                    onClick={(e) => togglePinNode(node.id, e)}
                    title={node.isPinned ? safeT('actionUnpinAsset', 'Aus Schnellzugriff entfernen') : safeT('actionPinAsset', 'An Schnellzugriff anpinnen')}
                  />
                  {node.type === 'asset' && (
                    <Icon
                      name="PlusCircle"
                      size={13}
                      className="text-gray-400 hover:text-blue-500 p-0.5"
                      onClick={(e) => { e.stopPropagation(); handleQuickBooking(node); }}
                      title={safeT('flyInNewBooking', 'Neue Buchung')}
                    />
                  )}
                  {node.type === 'bank' && (
                    <Icon name="FolderPlus" size={13} className="hover:text-blue-500 p-0.5" onClick={(e) => { e.stopPropagation(); setModalObj({ type: 'addCategory', parentId: node.id }); }} title={safeT('addCategory', 'Kategorie hinzufügen')} />
                  )}
                  {node.type === 'category' && (
                    <>
                      <Icon name="FolderPlus" size={13} className="hover:text-blue-500 p-0.5" onClick={(e) => { e.stopPropagation(); setModalObj({ type: 'addCategory', parentId: node.id }); }} title={safeT('addCategory', 'Kategorie hinzufügen')} />
                      <Icon name="Plus" size={13} className="hover:text-green-500 p-0.5" onClick={(e) => { e.stopPropagation(); setModalObj({ type: 'addAsset', parentId: node.id }); }} title={safeT('addAsset', 'Anlage hinzufügen')} />
                    </>
                  )}
                  <Icon name="Trash" size={13} className="hover:text-red-500 p-0.5" onClick={(e) => { e.stopPropagation(); deleteNode(node); }} title={safeT('btnDelete', 'Löschen')} />
                  {!isGroupedChild && <Icon name="Menu" size={11} className="cursor-grab text-gray-300 dark:text-gray-600 ml-0.5" />}
                </div>
              )}
            </div>
          )}

          {/* Dezenter 2px Gewichtungs-Balken für Banken & Kategorien */}
          {showWeightBar && weightPct > 0.5 && (
            <div
              className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-gray-200/50 dark:bg-slate-800/70 overflow-hidden pointer-events-none"
              title={`${weightPct.toFixed(1)}%`}
            >
              <div
                className={`h-full rounded-full ${node.type === 'bank' ? 'bg-blue-500/50 dark:bg-blue-400/50' : 'bg-amber-400/60 dark:bg-amber-400/45'}`}
                style={{ width: `${weightPct}%` }}
              />
            </div>
          )}
        </div>

        {isExpanded && hasChildren && (
          <div className="border-l border-gray-200 dark:border-slate-700/60 ml-[9px] pl-2 mt-0.5 space-y-0.5 transition-all">
            {node.children.map(child => renderNode(child, depth + 1, nodeValue > 0 ? nodeValue : denom, false))}
          </div>
        )}
      </div>
    );
  };

  // --- 13. RENDER BUDGET-LISTEN (TOUCH- & TABLET-OPTIMIERT MIT GRUPPENSUMME & AUF-/ZUKLAPPEN) ---
  const renderBudgetList = (items, typeIcon, groupName, budgetGroupKey) => {
    const filteredItems = filterBudgetList(items);
    if (filteredItems.length === 0 && searchQuery) return null;

    const grpExpKey = `budget_grp_${budgetGroupKey}`;
    const isGrpOpen = expandedNodes[grpExpKey] !== false;
    const toMonthlyTree = (it) => {
      const a = Math.abs(Number(it?.amount || it?.value || 0));
      const f = String(it?.frequency || 'monthly').toLowerCase();
      if (f === 'yearly' || f === 'jährlich') return a / 12;
      if (f === 'half-yearly' || f === 'semi-annually' || f === 'halbjährlich') return a / 6;
      if (f === 'quarterly' || f === 'vierteljährlich') return a / 3;
      if (f === 'weekly' || f === 'wöchentlich') return (a * 52) / 12;
      if (f === 'bi-weekly' || f === 'biweekly' || f === 'zweiwöchentlich') return (a * 26) / 12;
      return a;
    };
    const grpMonthlySum = filteredItems.reduce((s, it) => s + toMonthlyTree(it), 0);

    return (
      <div className="mb-3.5">
        <div
          onClick={() => setExpandedNodes && setExpandedNodes(prev => ({ ...(prev || {}), [grpExpKey]: !isGrpOpen }))}
          className={`px-2.5 ${isTouchDevice ? 'py-2.5 min-h-[42px]' : 'py-1.5'} rounded-xl bg-gray-100/80 dark:bg-slate-800/60 font-bold text-slate-600 dark:text-slate-300 text-[11px] uppercase tracking-wider flex justify-between items-center gap-2 w-full cursor-pointer select-none mb-1`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Icon name={isGrpOpen ? 'ChevronDown' : 'ChevronRight'} size={12} className="text-slate-400 shrink-0" />
            <span className="truncate">{groupName}</span>
            <span className="px-1.5 py-0.2 rounded-full bg-white dark:bg-slate-900 text-[10px] font-mono text-slate-500 shrink-0">
              {filteredItems.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-[11px] font-mono font-extrabold tabular-nums ${budgetGroupKey === 'incomeSources' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}>
              {formatTreeVal(grpMonthlySum, baseCurrency)}
            </span>
            <button
              type="button"
              className="flex items-center justify-center shrink-0 w-8 h-8 cursor-pointer bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
              onClick={(e) => { e.stopPropagation(); setModalObj({ type: 'addBudget', budgetGroup: budgetGroupKey }); }}
              title={safeT('titleAdd', 'Hinzufügen')}
            >
              <Icon name="Plus" size={14} className="text-emerald-600 dark:text-emerald-400" />
            </button>
          </div>
        </div>

        {isGrpOpen && filteredItems.map(item => {
          const isSelected = selectedNode?.id === item.id;
          const isEditing = editingNodeId === item.id;
          const itemValue = Number(item.amount || item.value || 0);

          return (
            <div
              key={item.id}
              ref={el => { itemRefs.current[item.id] = el; }}
              onContextMenu={(e) => handleContextMenu(e, item, budgetGroupKey)}
              onDoubleClick={(e) => {
                if (isTouchDevice) return;
                e.stopPropagation();
                startRename(item, budgetGroupKey);
              }}
              className={`group flex items-center justify-between ${isTouchDevice ? 'py-2.5 px-3 min-h-[44px]' : 'py-2 md:py-1.5 px-3.5'} cursor-pointer rounded-xl md:rounded-lg transition-colors ${isSelected ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-semibold' : 'hover:bg-gray-200 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300'}`}
              onClick={() => {
                if (isEditing) return;
                setSelectedNode({ ...item, budgetType: budgetGroupKey });
                setActiveReport(null);
              }}
            >
              <div className="flex items-center gap-2 truncate min-w-0 pr-2 flex-1">
                <span className="shrink-0 text-[13px]">{typeIcon}</span>
                {isEditing ? (
                  <input
                    type="text"
                    autoFocus
                    value={editingName}
                    onChange={e => setEditingName(e.target.value)}
                    onClick={e => e.stopPropagation()}
                    onBlur={commitRename}
                    onKeyDown={e => {
                      e.stopPropagation();
                      if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
                      if (e.key === 'Escape') { cancelRenameRef.current = true; setEditingNodeId(null); }
                    }}
                    className="flex-1 min-w-0 px-1.5 py-0.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-blue-500 rounded outline-none text-slate-900 dark:text-white"
                  />
                ) : (
                  <span className="truncate" title={item.name}>
                    <HighlightText text={item.name} highlight={searchQuery} />
                  </span>
                )}
              </div>

              {!isEditing && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[11px] font-mono text-gray-500 dark:text-gray-400 transition-all ${isTouchDevice ? '' : 'group-hover:hidden'}`}>
                    {formatTreeVal(itemValue, baseCurrency)}
                  </span>
                  <Icon
                    name="Trash"
                    size={14}
                    className={`${isTouchDevice ? 'block opacity-60' : 'hidden group-hover:block opacity-50'} shrink-0 hover:opacity-100 hover:text-red-500 p-0.5`}
                    onClick={(e) => { e.stopPropagation(); deleteNode({ ...item, budgetType: budgetGroupKey }); }}
                    title={safeT('btnDelete', 'Löschen')}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // Budget-Footer-Berechnung
  const budgetFooterNet = useMemo(() => {
    if (viewMode !== 'budget') return { net: 0, count: 0 };
    const toMonthly = (item) => {
      const amt = Number(item.amount || 0);
      const freq = String(item.frequency || 'monthly').toLowerCase();
      if (freq === 'yearly' || freq === 'jährlich') return amt / 12;
      if (freq === 'semi-annually' || freq === 'halbjährlich') return amt / 6;
      if (freq === 'quarterly' || freq === 'vierteljährlich') return amt / 3;
      return amt;
    };
    const inc = filterBudgetList(data?.budget?.incomeSources || []);
    const exp = filterBudgetList(data?.budget?.expenses || []);
    const sub = filterBudgetList(data?.budget?.subscriptions || []);
    const incSum = inc.reduce((s, i) => s + toMonthly(i), 0);
    const outSum = [...exp, ...sub].reduce((s, i) => s + toMonthly(i), 0);
    return { net: incSum - outSum, count: inc.length + exp.length + sub.length };
  }, [viewMode, data?.budget, searchQuery]);

  const isWealthMode = viewMode !== 'budget';
  const hasActiveFilter = Boolean(searchQuery.trim() || quickFilter !== 'all');
  const sortLabels = {
    manual: safeT('treeSortManual', 'Manuell'),
    value_desc: safeT('treeSortValue', 'Wert ↓'),
    alpha: safeT('treeSortAlpha', 'A–Z')
  };
  const nextSort = () => setSortBy(prev => prev === 'manual' ? 'value_desc' : (prev === 'value_desc' ? 'alpha' : 'manual'));

  return (
    <>
      <style>{`
        .custom-tree-scrollbar::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-tree-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-tree-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.3); border-radius: 10px; }
        .dark .custom-tree-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(71, 85, 105, 0.4); }
        .custom-tree-scrollbar::-webkit-scrollbar-thumb:hover { background-color: rgba(107, 114, 128, 0.6); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div
        className={`print-hide relative ${isTreeVisible ? (isTouchDevice ? 'w-[84vw] max-w-xs border-r' : 'border-r') : 'w-0 overflow-hidden'} border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900/40 flex flex-col h-full shrink-0 ${isResizing ? '' : 'transition-[width] duration-200'}`}
        style={isTreeVisible && !isTouchDevice ? { width: `${treeWidth}px` } : undefined}
      >
        {/* HEADER */}
        <div className="p-2.5 px-3 font-bold border-b border-gray-200 dark:border-slate-800 bg-gray-100 dark:bg-slate-900 flex justify-between items-center text-sm shrink-0 gap-1">
          <div className="flex items-center gap-1.5 truncate min-w-0 text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            {viewMode === 'budget' ? safeT('menuBudget', 'Budget') : (viewMode === 'ai' ? safeT('aiCopilotTitle', 'KI Copilot') : (viewMode === 'tradingAgent' ? safeT('menuTradingAgent', 'Trading Agent') : (viewMode === 'liveEditor' ? safeT('viewLiveEditor', 'API LiveEditor') : safeT('menuWealth', 'Vermögen'))))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isWealthMode && (
              <>
                {/* Währungs-Toggle (Orig / Basiswährung) */}
                <button
                  type="button"
                  onClick={() => setCurrencyDisplay(prev => prev === 'orig' ? 'base' : 'orig')}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                    currencyDisplay === 'base'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-gray-300 dark:border-slate-700 hover:border-blue-400'
                  }`}
                  title={currencyDisplay === 'base'
                    ? `${safeT('treeCurModeBase', 'Alle Werte einheitlich in')} ${baseCurrency} (${safeT('treeCurClickOrig', 'Klick für Originalwährung')})`
                    : `${safeT('treeCurModeOrig', 'Originalwährung je Asset')} (${safeT('treeCurClickBase', 'Klick für alles in')} ${baseCurrency})`}
                >
                  {currencyDisplay === 'base' ? baseCurrency : 'Orig'}
                </button>

                {/* Alle auf-/zuklappen */}
                <button
                  type="button"
                  onClick={handleToggleExpandAll}
                  className="p-1 rounded hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                  title={isAnyContainerCollapsed ? safeT('treeExpandAll', 'Alle Knoten aufklappen') : safeT('treeCollapseAll', 'Alle Knoten zuklappen')}
                >
                  <Icon name={isAnyContainerCollapsed ? 'ChevronDown' : 'ChevronUp'} size={14} />
                </button>

                {/* Stichtags-Zeitmaschine */}
                <button
                  type="button"
                  onClick={() => setShowDatePicker(prev => !prev)}
                  className={`p-1 rounded transition-colors cursor-pointer ${
                    treeKeyDate
                      ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                      : 'hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                  title={treeKeyDate ? `${safeT('treeKeyDateActive', 'Stichtags-Ansicht aktiv')}: ${treeKeyDate}` : safeT('treeKeyDateTooltip', 'Stichtags-Zeitmaschine (Salden per Datum anzeigen)')}
                >
                  <Icon name="Calendar" size={13} />
                </button>

                {/* Archiv-Toggle */}
                <button
                  type="button"
                  className={`cursor-pointer p-1 rounded transition-all duration-150 ${
                    showArchived
                      ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400'
                      : 'hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-400'
                  }`}
                  onClick={() => setShowArchived(!showArchived)}
                  title={showArchived ? safeT('titleHideArchived', 'Archivierte Assets ausblenden') : safeT('titleShowArchived', 'Archivierte Assets anzeigen')}
                >
                  <Icon name={showArchived ? 'Archive' : 'Inbox'} size={14} />
                </button>

                <span className="w-px h-3.5 bg-gray-300 dark:bg-slate-700 mx-0.5" />

                {/* Neue Bank */}
                <button
                  type="button"
                  className="cursor-pointer hover:bg-gray-200 dark:hover:bg-slate-700 p-1 rounded transition-colors"
                  onClick={() => setModalObj({ type: 'addBank' })}
                  title={safeT('titleAddBank', 'Neue Bank hinzufügen')}
                >
                  <Icon name="Plus" size={14} className="text-blue-600 dark:text-blue-400" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setIsTreeVisible(false)}
              className="p-1 rounded hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 shrink-0 cursor-pointer"
              title={safeT('titleHideTree', 'Strukturbaum ausblenden')}
            >
              <Icon name="ChevronLeft" size={14} />
            </button>
          </div>
        </div>

        {/* STICHTAGS-ZEITMASCHINE BAR */}
        {isWealthMode && (showDatePicker || treeKeyDate) && (
          <div className="px-2 py-1.5 border-b border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 text-[10px] space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-1">
              <span className="font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1">
                <Icon name="Clock" size={10} /> {safeT('treeTimeMachine', 'Stichtag')}
              </span>
              <div className="flex items-center gap-1">
                {[
                  { l: safeT('labelToday', 'Heute'), v: '' },
                  { l: '31.12.26', v: '2026-12-31' },
                  { l: '31.12.25', v: '2025-12-31' }
                ].map(p => (
                  <button
                    key={p.l}
                    type="button"
                    onClick={() => setTreeKeyDate(p.v)}
                    className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${treeKeyDate === p.v ? 'bg-amber-600 text-white' : 'bg-white dark:bg-slate-800 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'}`}
                  >
                    {p.l}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <FormattedDateInput
                compact={true}
                wrapperClassName="flex-1"
                settings={data?.settings}
                value={treeKeyDate || todayReal}
                onChange={e => setTreeKeyDate(e.target.value === todayReal ? '' : e.target.value)}
                className="w-full p-1 text-[11px] font-mono bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded outline-none"
              />
              {treeKeyDate && (
                <button type="button" onClick={() => { setTreeKeyDate(''); setShowDatePicker(false); }} className="px-2 py-1 rounded bg-amber-600 text-white font-bold cursor-pointer">
                  ×
                </button>
              )}
            </div>
          </div>
        )}

        {/* SUCHE, GRUPPIERUNG, SORTIERUNG & QUICK-FILTER-CHIPS */}
        <div className="p-2 border-b border-gray-200 dark:border-slate-800 bg-gray-100/50 dark:bg-slate-900/30 shrink-0 space-y-1.5">
          <div className="flex items-center gap-1">
            <div className="relative flex items-center flex-1">
              <span className="absolute left-2.5 text-gray-400 dark:text-gray-500"><Icon name="Search" size={12} /></span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={safeT('placeholderTreeFilter', 'Baum filtern (Name, Ticker, #Tag)...')}
                className="w-full pl-8 pr-6 py-1.5 md:py-1 text-xs bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-md outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-gray-700 dark:text-gray-200"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 cursor-pointer">
                  <Icon name="X" size={11} />
                </button>
              )}
            </div>
            {isWealthMode && (
              <button
                type="button"
                onClick={() => setShowTreeControls(prev => !prev)}
                className={`p-1.5 md:p-1 rounded-md border transition-colors cursor-pointer shrink-0 ${
                  showTreeControls || groupBy !== 'tree' || sortBy !== 'manual' || quickFilter !== 'all'
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-400'
                    : 'bg-white dark:bg-slate-800 border-gray-300 dark:border-slate-700 text-gray-500 hover:text-slate-800 dark:hover:text-white'
                }`}
                title={safeT('treeToggleFilters', 'Gruppierung, Sortierung & Schnellfilter ein-/ausblenden')}
              >
                <Icon name="Filter" size={12} />
              </button>
            )}
          </div>

          {isWealthMode && (showTreeControls || groupBy !== 'tree' || sortBy !== 'manual' || quickFilter !== 'all') && (
            <>
              {/* Gruppierungs-Umschalter + Sortier-Toggle */}
              <div className="flex items-center justify-between gap-1.5 text-[10px]">
                <div className="flex items-center bg-gray-200/70 dark:bg-slate-800 rounded-md p-0.5 flex-1">
                  {[
                    { id: 'tree', label: safeT('treeGroupBank', 'Bank'), icon: 'Shield' },
                    { id: 'assetClass', label: safeT('treeGroupClass', 'Klasse'), icon: 'Layers' },
                    { id: 'currency', label: safeT('treeGroupCur', 'Währ.'), icon: 'Globe' }
                  ].map(g => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => { setGroupBy(g.id); setFocusedGroupId(null); }}
                      className={`flex-1 flex items-center justify-center gap-1 py-0.5 px-1 rounded font-bold transition-colors cursor-pointer truncate ${
                        groupBy === g.id
                          ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'text-gray-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'
                      }`}
                      title={`${safeT('treeGroupByPrefix', 'Gruppieren nach')}: ${g.label}`}
                    >
                      <Icon name={g.icon} size={10} className="shrink-0" />
                      <span className="truncate">{g.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={nextSort}
                  className={`px-2 py-1 rounded-md font-bold border transition-colors cursor-pointer shrink-0 flex items-center gap-1 ${
                    sortBy !== 'manual'
                      ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                      : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white'
                  }`}
                  title={safeT('treeSortTooltip', 'Sortierung wechseln: Manuell → Wert absteigend → Alphabetisch')}
                >
                  <Icon name="Filter" size={10} />
                  <span>{sortLabels[sortBy]}</span>
                </button>
              </div>

              {/* Quick-Filter-Chips */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  { id: 'all', label: safeT('filterCategoryAll', 'Alle') },
                  { id: 'securities', label: safeT('treeFilterSec', 'Wertschr.') },
                  { id: 'cash', label: safeT('treeFilterCash', 'Konten') },
                  { id: 'foreign', label: 'FX' },
                  { id: 'liquid', label: safeT('treeFilterLiquid', 'Liquide') }
                ].map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setQuickFilter(chip.id)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-all cursor-pointer border ${
                      quickFilter === chip.id
                        ? 'bg-slate-800 dark:bg-blue-600 text-white border-slate-800 dark:border-blue-600 shadow-xs'
                        : 'bg-white dark:bg-slate-800/80 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-slate-700 hover:border-blue-400'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* HAUPT-SCROLLBEREICH MIT TASTATURNAVIGATION */}
        <div
          ref={treeScrollRef}
          tabIndex={0}
          onKeyDown={handleTreeKeyDown}
          className="flex-1 overflow-y-auto px-2 py-2 custom-tree-scrollbar space-y-0.5 outline-none"
        >
          {/* SCHNELLZUGRIFF-BEREICH (MIT DRAG & DROP ANPINNEN & UMSORTIEREN) */}
          {isWealthMode && (pinnedNodes.length > 0 || draggedNodeId) && (
            <div
              onDragOver={(e) => {
                if (draggedNodeId || draggedPinId) {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragOverPinZone(true);
                }
              }}
              onDragLeave={() => setIsDragOverPinZone(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragOverPinZone(false);
                const src = draggedPinId || draggedNodeId;
                if (src) handleReorderPins(src, null);
                setDraggedNodeId(null);
                setDraggedPinId(null);
                setDragOverPinId(null);
              }}
              className={`mb-2.5 pb-2 border-b border-gray-200 dark:border-slate-800 rounded-lg transition-all ${
                isDragOverPinZone ? 'bg-amber-50/90 dark:bg-amber-950/40 ring-2 ring-amber-400 ring-dashed p-1.5' : ''
              }`}
            >
              <div
                onClick={() => setIsPinnedOpen(prev => !prev)}
                className="flex items-center justify-between px-2 py-1 text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-50/70 dark:hover:bg-amber-950/30 rounded-md transition-colors select-none"
              >
                <span className="flex items-center gap-1.5">
                  <Icon name="Bookmark" size={11} className="text-amber-500" />
                  {safeT('treeQuickAccess', 'Schnellzugriff')}
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 font-mono text-[9px]">
                    {pinnedNodes.length}
                  </span>
                </span>
                <Icon name={isPinnedOpen ? 'ChevronDown' : 'ChevronRight'} size={11} className="text-amber-500/80" />
              </div>

              {pinnedNodes.length === 0 && draggedNodeId && (
                <div className="mt-1 px-2 py-2 text-[10px] text-center font-semibold text-amber-700 dark:text-amber-300 border border-dashed border-amber-400 rounded-lg bg-amber-50/50 dark:bg-amber-950/20">
                  {safeT('treeDropToPin', 'Hierher ziehen zum Anpinnen')}
                </div>
              )}

              {isPinnedOpen && pinnedNodes.length > 0 && (
                <div className="mt-1 space-y-0.5">
                  {pinnedNodes.map(pNode => {
                    const isSelected = !focusedGroupId && selectedNode?.id === pNode.id;
                    const { iconName, iconColor, isForeignCurrency } = getNodeVisualMeta(pNode, false);
                    const { val: dispVal, cur: dispCur } = getDisplayAmountAndCurrency(pNode);
                    const isPinTarget = dragOverPinId === pNode.id;

                    return (
                      <div
                        key={`pin_${pNode.id}`}
                        draggable={!isTouchDevice}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedPinId(pNode.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', pNode.id);
                        }}
                        onDragOver={(e) => {
                          if (draggedPinId || draggedNodeId) {
                            e.preventDefault();
                            e.stopPropagation();
                            setDragOverPinId(pNode.id);
                          }
                        }}
                        onDragLeave={() => { if (dragOverPinId === pNode.id) setDragOverPinId(null); }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const src = draggedPinId || draggedNodeId;
                          if (src && src !== pNode.id) handleReorderPins(src, pNode.id);
                          setDraggedPinId(null);
                          setDraggedNodeId(null);
                          setDragOverPinId(null);
                          setIsDragOverPinZone(false);
                        }}
                        onDragEnd={() => {
                          setDraggedPinId(null);
                          setDragOverPinId(null);
                          setIsDragOverPinZone(false);
                        }}
                        onClick={() => {
                          setFocusedGroupId(null);
                          setSelectedNode({ ...pNode, selectedBooking: null });
                          setActiveReport(null);
                        }}
                        onContextMenu={(e) => handleContextMenu(e, pNode)}
                        className={`flex items-center justify-between py-1.5 px-2 rounded-lg cursor-pointer text-xs group transition-all ${
                          isSelected
                            ? 'bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 font-bold ring-1 ring-amber-300 dark:ring-amber-700'
                            : 'hover:bg-amber-50/70 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300'
                        } ${isPinTarget ? 'border-t-2 border-t-amber-500 bg-amber-50 dark:bg-amber-950/40' : ''}`}
                        title={`${pNode.name}${pNode._bankName ? ` (${pNode._bankName})` : ''} – ${safeT('treeDragPinHint', 'Ziehen zum Umsortieren')}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-1.5">
                          {AssetLogo ? (
                            <AssetLogo node={pNode} logoCache={logoCache} enabled={showLogos} size={15} fallbackIcon={iconName} fallbackColor={iconColor} fallbackIconSize={13} rounded="rounded-[4px]" />
                          ) : (
                            <Icon name={iconName} size={13} className={`${iconColor} shrink-0`} />
                          )}
                          <span className="truncate font-medium">
                            <HighlightText text={pNode.name} highlight={searchQuery} />
                          </span>
                          {isForeignCurrency && (
                            <span className="px-1 py-0.2 text-[8px] font-bold bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded shrink-0">
                              {pNode.currency}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {renderStatusDot(pNode)}
                          <span className={`text-[10px] font-mono text-gray-500 dark:text-gray-400 tabular-nums ${isTouchDevice ? '' : 'group-hover:hidden'}`}>
                            {formatTreeVal(dispVal, dispCur)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => togglePinNode(pNode.id, e)}
                            className={`${isTouchDevice ? 'flex' : 'hidden group-hover:flex'} p-0.5 rounded text-amber-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer`}
                            title={safeT('actionUnpinAsset', 'Aus Schnellzugriff entfernen')}
                          >
                            <Icon name="X" size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VIRTUELLE WATCHLIST (0-EINFLUSS AUFS GESAMTVERMÖGEN) */}
          {isWealthMode && allowWatchlist && watchlistNodes.length > 0 && (
            <div className="mb-2.5 pb-2 border-b border-gray-200 dark:border-slate-800">
              <div
                onClick={() => setIsWatchlistOpen(prev => !prev)}
                className="flex items-center justify-between px-2 py-1 text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400 cursor-pointer hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30 rounded-md transition-colors select-none"
              >
                <span className="flex items-center gap-1.5">
                  <Icon name="Activity" size={11} className="text-indigo-500" />
                  {safeT('propWatchlist', 'Watchlist')}
                  <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-mono text-[9px]">
                    {watchlistNodes.length}
                  </span>
                </span>
                <Icon name={isWatchlistOpen ? 'ChevronDown' : 'ChevronRight'} size={11} className="text-indigo-500/80" />
              </div>
              {isWatchlistOpen && (
                <div className="mt-1 space-y-0.5">
                  {watchlistNodes.map(wNode => {
                    const isSel = selectedNode?.id === wNode.id;
                    return (
                      <div
                        key={`wl_${wNode.id}`}
                        onClick={() => { setSelectedNode({ ...wNode, selectedBooking: null }); setActiveReport(null); }}
                        onContextMenu={(e) => handleContextMenu(e, wNode)}
                        className={`flex items-center justify-between py-1 px-2 rounded-lg cursor-pointer text-xs transition-colors ${isSel ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 font-bold' : 'hover:bg-indigo-50/70 dark:hover:bg-slate-800 text-gray-700 dark:text-gray-300'}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 pr-1.5">
                          {AssetLogo ? (
                            <AssetLogo node={wNode} logoCache={logoCache} enabled={showLogos} size={15} fallbackIcon="TrendingUp" fallbackColor="text-indigo-500" fallbackIconSize={12} rounded="rounded-[4px]" />
                          ) : (
                            <Icon name="TrendingUp" size={12} className="text-indigo-500 shrink-0" />
                          )}
                          <span className="truncate">{wNode.name}</span>
                        </div>
                        <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 shrink-0">
                          {isPrivacyMode
                            ? `•••• ${wNode.currency || baseCurrency}`
                            : (Number(wNode.price) > 0 ? `${Number(wNode.price).toFixed(2)} ${wNode.currency || baseCurrency}` : (wNode.ticker || '—'))}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* STRUKTURBAUM (STANDARD) ODER ALTERNATIVE GRUPPIERUNG (ANLAGEKLASSE / WÄHRUNG) */}
          {isWealthMode && groupBy === 'tree' && (
            filteredBanks.length > 0
              ? filteredBanks.map(b => renderNode(b, 0, totalPortfolioPositive, false))
              : (
                <div className="py-8 px-3 text-center text-xs text-gray-400 italic">
                  {safeT('treeNoMatches', 'Keine passenden Einträge gefunden.')}
                </div>
              )
          )}

          {isWealthMode && groupBy !== 'tree' && (
            groupedVirtualSections.length > 0 ? (
              <div className="space-y-1">
                {groupedVirtualSections.map(group => {
                  const isExp = searchQuery ? true : (virtualExpanded[group.id] !== false);
                  const isGrpFocused = focusedGroupId === group.id;
                  const grpPosDenom = filteredTotalBase > 0 ? filteredTotalBase : totalPortfolioPositive;
                  const grpWeightPct = group.totalBase > 0 && grpPosDenom > 0 ? Math.min(100, (group.totalBase / grpPosDenom) * 100) : 0;

                  return (
                    <div key={group.id} className="select-none text-sm w-full">
                      <div
                        ref={el => { itemRefs.current[group.id] = el; }}
                        onClick={() => {
                          setFocusedGroupId(group.id);
                          setVirtualExpanded(prev => ({ ...prev, [group.id]: !isExp }));
                        }}
                        className={`relative flex items-center justify-between py-1.5 px-2 cursor-pointer rounded-lg transition-colors ${
                          isGrpFocused
                            ? 'bg-blue-100/80 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-bold'
                            : 'hover:bg-gray-200/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate min-w-0 pr-2">
                          <Icon name={isExp ? 'ChevronDown' : 'ChevronRight'} size={12} className="text-gray-400 shrink-0" />
                          <Icon name={group.iconName} size={13} className={`${group.iconColor} shrink-0`} />
                          <span className="truncate text-xs">{group.name}</span>
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-gray-200/80 dark:bg-slate-800 text-gray-500 shrink-0">
                            {group.children.length}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                          {formatTreeVal(group.totalBase, baseCurrency)}
                        </span>
                        {grpWeightPct > 0.5 && (
                          <div className="absolute bottom-0 left-2 right-2 h-[2px] rounded-full bg-gray-200/50 dark:bg-slate-800/70 overflow-hidden pointer-events-none">
                            <div className="h-full rounded-full bg-blue-500/50 dark:bg-blue-400/50" style={{ width: `${grpWeightPct}%` }} />
                          </div>
                        )}
                      </div>
                      {isExp && (
                        <div className="border-l border-gray-200 dark:border-slate-700/60 ml-[11px] pl-2.5 mt-0.5 space-y-0.5">
                          {group.children.map(asset => renderNode(asset, 1, group.totalBase, true))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-8 px-3 text-center text-xs text-gray-400 italic">
                {safeT('treeNoMatches', 'Keine passenden Einträge gefunden.')}
              </div>
            )
          )}

          {/* BUDGET-MODUS */}
          {viewMode === 'budget' && (
            <div className="w-full">
              {renderBudgetList(data?.budget?.incomeSources || [], '📈', safeT('incomeSources', 'Einnahmen'), 'incomeSources')}
              {renderBudgetList(data?.budget?.expenses || [], '📉', safeT('expensePositions', 'Ausgaben'), 'expenses')}
              {renderBudgetList(data?.budget?.subscriptions || [], '🔄', safeT('subscriptions', 'Abonnements'), 'subscriptions')}
            </div>
          )}
        </div>

        {/* LIVE-TREFFERSUMME & MULTI-SELECT AD-HOC-SUMME IM BAUM-FOOTER */}
        <div className="px-3 py-2 border-t border-gray-200 dark:border-slate-800 bg-gray-100/90 dark:bg-slate-900/90 flex items-center justify-between gap-2 text-[11px] shrink-0 select-none">
          {isWealthMode ? (
            multiSelectedIds.size > 0 ? (() => {
              const selSum = Array.from(multiSelectedIds).reduce((s, id) => s + (nodeValues[id] || 0), 0);
              return (
                <>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-black text-indigo-600 dark:text-indigo-400 truncate">
                      {safeT('treeSelectedSum', 'Auswahl')} ({multiSelectedIds.size})
                    </span>
                    <button
                      type="button"
                      onClick={() => setMultiSelectedIds(new Set())}
                      className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer shrink-0"
                      title={safeT('btnClearSelection', 'Auswahl aufheben')}
                    >
                      ×
                    </button>
                  </div>
                  <span className="font-mono font-black text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                    {formatTreeVal(selSum, baseCurrency)}
                  </span>
                </>
              );
            })() : (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-gray-500 dark:text-gray-400 truncate" title={safeT('treeMultiSelectHint', 'Tipp: Strg+Klick auf mehrere Assets für Ad-hoc-Zwischensumme')}>
                    {hasActiveFilter ? safeT('treeFooterMatches', 'Treffer') : (treeKeyDate ? `${treeKeyDate}` : safeT('treeFooterSum', 'Summe'))} ({visibleAssetsFlat.length})
                  </span>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={() => { setSearchQuery(''); setQuickFilter('all'); }}
                      className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
                      title={safeT('btnResetFilter', 'Filter zurücksetzen')}
                    >
                      ×
                    </button>
                  )}
                </div>
                <span className="font-mono font-black text-slate-900 dark:text-white tabular-nums shrink-0">
                  {formatTreeVal(filteredTotalBase, baseCurrency)}
                </span>
              </>
            )
          ) : (
            <>
              <span className="font-bold text-gray-500 dark:text-gray-400 truncate">
                {safeT('labelCashflow', 'Cashflow')} ({budgetFooterNet.count})
              </span>
              <span className={`font-mono font-black tabular-nums shrink-0 ${budgetFooterNet.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {isPrivacyMode ? formatTreeVal(budgetFooterNet.net, baseCurrency) : `${budgetFooterNet.net >= 0 ? '+' : ''}${formatTreeVal(budgetFooterNet.net, baseCurrency)}`}
              </span>
            </>
          )}
        </div>

        {/* RESIZABLE SPLITTER HANDLE (DESKTOP) */}
        {isTreeVisible && !isTouchDevice && (
          <div
            onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}
            onDoubleClick={() => {
              setTreeWidth(288);
              if (typeof window !== 'undefined') setTimeout(() => window.dispatchEvent(new Event('resize')), 30);
            }}
            className={`absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-30 transition-colors ${
              isResizing ? 'bg-blue-500/70' : 'hover:bg-blue-400/50 bg-transparent'
            }`}
            title={safeT('treeResizeTooltip', 'Ziehen zum Anpassen der Breite (Doppelklick = Standard)')}
          />
        )}
      </div>

      {/* KONTEXTMENÜ MIT DIREKTEN SCHNELLAKTIONEN */}
      {contextMenu && (
        <div
          className="fixed bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 shadow-2xl rounded-xl py-1.5 z-[10000] min-w-[220px] text-xs font-medium text-slate-700 dark:text-slate-200"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400 border-b border-gray-100 dark:border-slate-700 truncate max-w-[220px]">
            {contextMenu.node.name}
          </div>

          {!contextMenu.budgetGroupKey && (
            <button
              className="w-full text-left px-3 py-2 hover:bg-amber-50 dark:hover:bg-slate-700 flex items-center gap-2.5 text-amber-700 dark:text-amber-400 font-semibold cursor-pointer"
              onClick={(e) => { togglePinNode(contextMenu.node.id, e); setContextMenu(null); }}
            >
              <Icon name="Bookmark" size={14} className="text-amber-500" />
              {contextMenu.node.isPinned
                ? safeT('actionUnpinAsset', 'Aus Schnellzugriff lösen')
                : safeT('actionPinAsset', 'An Schnellzugriff anpinnen')}
            </button>
          )}

          {/* Inline-Umbenennen */}
          <button
            className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer"
            onClick={() => startRename(contextMenu.node, contextMenu.budgetGroupKey)}
          >
            <Icon name="Edit3" size={14} className="text-slate-500" />
            <span>{safeT('actionRename', 'Umbenennen')}</span>
            <span className="ml-auto text-[10px] font-mono text-gray-400">F2</span>
          </button>

          {/* Direkte Asset-Aktionen: Neue Buchung & Live-Kurs */}
          {contextMenu.node.type === 'asset' && (
            <>
              <button
                className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-700 flex items-center gap-2.5 text-blue-600 dark:text-blue-400 font-semibold cursor-pointer"
                onClick={() => handleQuickBooking(contextMenu.node)}
              >
                <Icon name="PlusCircle" size={14} />
                <span>{safeT('flyInNewBooking', 'Neue Buchung erfassen')}</span>
              </button>

              {CASH_ACCOUNT_CLASSES.includes(contextMenu.node.assetClass || 'cash') && (
                <button
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 dark:hover:bg-slate-700 flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 font-semibold cursor-pointer"
                  onClick={() => {
                    setSelectedNode({ ...contextMenu.node, selectedBooking: null });
                    setActiveReport(null);
                    setModalObj({ type: 'addBooking', assetId: contextMenu.node.id, defaultType: 'Umbuchung' });
                    setContextMenu(null);
                  }}
                >
                  <Icon name="Send" size={14} />
                  <span>{safeT('actionQuickTransfer', 'Umbuchung starten')}</span>
                </button>
              )}

              {SECURITIES_CLASSES.includes(contextMenu.node.assetClass) && (contextMenu.node.ticker || contextMenu.node.isin) && (
                <button
                  className="w-full text-left px-3 py-2 hover:bg-indigo-50 dark:hover:bg-slate-700 flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400 font-semibold cursor-pointer"
                  onClick={() => handleQuickSyncPrice(contextMenu.node)}
                >
                  <Icon name="Cloud" size={14} />
                  <span>{safeT('btnCloudSync', 'Live-Kurs aktualisieren')}</span>
                </button>
              )}

              {LogoService && SECURITIES_CLASSES.includes(contextMenu.node.assetClass) && (
                <button
                  className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-700 flex items-center gap-2.5 text-blue-600 dark:text-blue-400 font-semibold cursor-pointer"
                  onClick={() => handleQuickFetchLogo(contextMenu.node)}
                >
                  <Icon name="Sparkles" size={14} />
                  <span>{safeT('actionFetchLogo', 'Firmenlogo suchen')}</span>
                </button>
              )}
            </>
          )}

          {contextMenu.node.type === 'bank' && (
            <>
              <button className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer" onClick={() => { setModalObj({ type: 'addCategory', parentId: contextMenu.node.id }); setContextMenu(null); }}>
                <Icon name="FolderPlus" size={14} className="text-blue-500" /> {safeT('addCategory', 'Kategorie hinzufügen')}
              </button>
              {LogoService && (
                <button className="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-700 flex items-center gap-2.5 text-blue-600 dark:text-blue-400 font-semibold cursor-pointer" onClick={() => handleQuickFetchLogo(contextMenu.node)}>
                  <Icon name="Sparkles" size={14} /> {safeT('actionFetchBankLogo', 'Instituts-Logo suchen')}
                </button>
              )}
            </>
          )}
          {contextMenu.node.type === 'category' && (
            <>
              <button className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer" onClick={() => { setModalObj({ type: 'addCategory', parentId: contextMenu.node.id }); setContextMenu(null); }}>
                <Icon name="FolderPlus" size={14} className="text-blue-500" /> {safeT('addCategory', 'Kategorie hinzufügen')}
              </button>
              <button className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer" onClick={() => { setModalObj({ type: 'addAsset', parentId: contextMenu.node.id }); setContextMenu(null); }}>
                <Icon name="Plus" size={14} className="text-green-500" /> {safeT('addAsset', 'Anlage hinzufügen')}
              </button>
              <button className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2.5 cursor-pointer" onClick={() => { setModalObj({ type: 'addAsset', parentId: contextMenu.node.id, defaultAssetClass: 'credit_card' }); setContextMenu(null); }}>
                <Icon name="CreditCard" size={14} className="text-indigo-500" /> {safeT('addCreditCard', 'Kreditkarte hinzufügen')}
              </button>
            </>
          )}
          <div className="border-t border-gray-100 dark:border-slate-700 my-1"></div>
          <button
            className="w-full text-left px-3 py-2 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 text-red-600 dark:text-red-400 font-bold cursor-pointer"
            onClick={() => {
              deleteNode(contextMenu.budgetGroupKey ? { ...contextMenu.node, budgetType: contextMenu.budgetGroupKey } : contextMenu.node);
              setContextMenu(null);
            }}
          >
            <Icon name="Trash" size={14} /> {safeT('btnDelete', 'Löschen')}
          </button>
        </div>
      )}
    </>
  );
};

module.exports = TreeView;
