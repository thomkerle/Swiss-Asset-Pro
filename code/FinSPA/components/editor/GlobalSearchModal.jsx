/**
 * @file GlobalSearchModal.jsx
 * @description Ausgelagerte globale Schnellsuche (Strg+K) für Assets, Buchungen, Reports & Navigation (RC10).
 */

const React = require('react');
const { useState, useEffect, useRef, useMemo } = React;

const loadEditorDep = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const safeT = (t, key, fallback) => {
  if (!t) return fallback;
  const res = t(key);
  return (res && res !== key) ? res : fallback;
};
const Icon = loadEditorDep('components/Icons.jsx', '../Icons.jsx') || (({ name }) => <span>[{name}]</span>);
const AssetLogo = loadEditorDep('components/AssetLogo.jsx', '../AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;
const DataEngine = loadEditorDep('data/DataEngine.jsx', '../../data/DataEngine.jsx') || {};
const {
  getAssetValueAtDate = () => 0,
  getAssetRawValueAtDate = () => 0,
  getBookingFlow = (bk) => {
    let amt = Number(bk?.amount || 0);
    let isPositive = ['Einzahlung', 'Kauf', 'Wertanpassung', 'Dividende', 'Abzahlung'].includes(bk?.type);
    if (bk?.type === 'Wertanpassung' && amt < 0) { isPositive = false; amt = Math.abs(amt); }
    return { isPositive, amount: amt };
  }
} = DataEngine;

const parseRate = (val) => parseFloat(String(val || '1').replace(',', '.'));

const GlobalSearchModal = ({ isOpen, onClose, data, allAssets, setSelectedNode, setActiveReport, setViewMode, fCur, t }) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [visibleLimit, setVisibleLimit] = useState(100);
  const inputRef = useRef(null);
  const baseCur = data?.settings?.baseCurrency || 'CHF';
  const nowLocal = new Date();
  const todayStr = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
      setCategoryFilter('ALL');
      setVisibleLimit(100);
    }
  }, [isOpen]);

  useEffect(() => {
    setVisibleLimit(100);
  }, [query, categoryFilter]);

  const indexedData = useMemo(() => {
    if (!isOpen) return { assets: [], bookings: [], nodes: [], budgets: [] };
    const assetsWithPath = [];
    const bookingsList = [];
    const nodesList = [];

    const formatChDate = (iso) => {
      if (!iso || typeof iso !== 'string') return '';
      if (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) {
        return window.FinBundleFormat.formatDate(iso, data?.settings || {});
      }
      const parts = iso.split('-');
      return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : iso;
    };

    const traverse = (nodes, pathArr = []) => {
      (nodes || []).forEach(n => {
        if (!n || n.isArchived || n.isWatchlist) return;
        const currentPath = [...pathArr, n.name];
        if (n.type === 'bank' || n.type === 'category') {
          nodesList.push({
            ...n,
            pathStr: pathArr.join(' → ') || (n.type === 'bank' ? safeT(t, 'bank', 'Institut / Bank') : safeT(t, 'category', 'Kategorie'))
          });
        }
        if (n.type === 'asset') {
          const valBase = getAssetValueAtDate(n, todayStr, allAssets, baseCur);
          const valRaw = getAssetRawValueAtDate(n, todayStr);
          const pathStr = pathArr.join(' → ');
          assetsWithPath.push({
            ...n,
            pathStr,
            valBase,
            valRaw
          });

          // Reguläre Buchungen indexieren
          (n.bookings || []).forEach(b => {
            if (!b._isAutoValuation) {
              bookingsList.push({
                booking: b,
                asset: n,
                pathStr,
                dateFormatted: formatChDate(b.date)
              });
            }
          });

          // Stichtags-Saldi ebenfalls durchsuchbar machen
          (n.balances || []).forEach(bal => {
            bookingsList.push({
              booking: { ...bal, _isBal: true, type: bal.type || 'SALDO', subCategory: bal.subCategory || safeT(t, 'csvBalanceDate', 'Stichtags-Saldo') },
              asset: n,
              pathStr,
              dateFormatted: formatChDate(bal.date)
            });
          });
        }
        if (n.children) traverse(n.children, currentPath);
      });
    };

    traverse(data?.banks || []);

    // Chronologisch absteigend sortieren (neueste zuerst, danach alle älteren)
    bookingsList.sort((a, b) => {
      const dDiff = new Date(b.booking.date || 0) - new Date(a.booking.date || 0);
      if (dDiff !== 0) return dDiff;
      return (a.booking.customOrder || 0) - (b.booking.customOrder || 0);
    });

    const budgets = [];
    if (data?.budget) {
      [
        { key: 'incomeSources', label: safeT(t, 'incomeSources', 'Einnahmen') },
        { key: 'expenses', label: safeT(t, 'expensePositions', 'Ausgaben') },
        { key: 'subscriptions', label: safeT(t, 'subscriptions', 'Abonnements') }
      ].forEach(grp => {
        (data.budget[grp.key] || []).forEach(item => {
          budgets.push({ ...item, budgetType: grp.key, groupLabel: grp.label });
        });
      });
    }

    return { assets: assetsWithPath, bookings: bookingsList, nodes: nodesList, budgets };
  }, [isOpen, data?.banks, data?.budget, allAssets, todayStr, baseCur]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onBack = (ev) => { ev.preventDefault(); onClose && onClose(); };
    window.addEventListener('finbundle-android-back', onBack);
    return () => window.removeEventListener('finbundle-android-back', onBack);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();

  // Vollständige Filterung OHNE künstliches 20er-Slice
  const matchedAssets = indexedData.assets.filter(a => {
    if (!q) return false;
    return (
      (a.name || '').toLowerCase().includes(q) ||
      (a.ticker || '').toLowerCase().includes(q) ||
      (a.isin || '').toLowerCase().includes(q) ||
      (a.assetClass || '').toLowerCase().includes(q) ||
      (a.currency || '').toLowerCase().includes(q) ||
      (a.pathStr || '').toLowerCase().includes(q)
    );
  });

  const matchedBookings = indexedData.bookings.filter(({ booking, asset, pathStr, dateFormatted }) => {
    if (!q) return false;
    const amtStr = String(booking.amount ?? '').toLowerCase();
    const amtFixed = Number(booking.amount || 0).toFixed(2);
    return (
      (booking.comment || '').toLowerCase().includes(q) ||
      (booking.subCategory || '').toLowerCase().includes(q) ||
      (booking.type || '').toLowerCase().includes(q) ||
      amtStr.includes(q) ||
      amtFixed.includes(q) ||
      (booking.date || '').toLowerCase().includes(q) ||
      (dateFormatted || '').toLowerCase().includes(q) ||
      (asset.name || '').toLowerCase().includes(q) ||
      (pathStr || '').toLowerCase().includes(q)
    );
  });

  const matchedNodes = indexedData.nodes.filter(n => {
    if (!q) return false;
    return (n.name || '').toLowerCase().includes(q) || (n.pathStr || '').toLowerCase().includes(q);
  });

  const matchedBudgets = indexedData.budgets.filter(b => {
    if (!q) return false;
    return (
      (b.name || '').toLowerCase().includes(q) ||
      (b.groupLabel || '').toLowerCase().includes(q) ||
      String(b.amount || '').toLowerCase().includes(q)
    );
  });

  const totalHits = matchedAssets.length + matchedBookings.length + matchedNodes.length + matchedBudgets.length;

  // Summenberechnung für gefundene Buchungen
  let bookingsSumInBase = 0;
  let bookingsSumOutBase = 0;
  matchedBookings.forEach(({ booking, asset }) => {
    if (!booking._isBal && booking.type !== 'Wertanpassung' && booking.type !== 'Split') {
      const flow = getBookingFlow(booking);
      const bRate = booking.bookingExchangeRate ? parseRate(booking.bookingExchangeRate) : (parseRate(asset.exchangeRate) || 1);
      const isForeign = asset.currency && asset.currency !== baseCur;
      const rate = isForeign ? bRate : 1;
      if (flow.isPositive) bookingsSumInBase += flow.amount * rate;
      else bookingsSumOutBase += flow.amount * rate;
    }
  });
  const bookingsNetBase = bookingsSumInBase - bookingsSumOutBase;

  const displayedBookings = matchedBookings.slice(0, visibleLimit);
  const remainingBookingsCount = Math.max(0, matchedBookings.length - displayedBookings.length);

  const searchOverlay = (
    <div className="fixed inset-0 z-[210] fb-modal-top-safe flex items-start justify-center sm:pt-12 px-2 sm:px-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs animate-fade-in" onClick={onClose} />
      <div className="relative w-full max-w-[96vw] lg:max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/90 overflow-hidden z-10 flex flex-col max-h-[88vh] sm:max-h-[84vh]">
        <div className="p-3 sm:p-3.5 border-b border-gray-200 dark:border-slate-800 flex items-center gap-2.5 bg-gray-50/95 dark:bg-slate-900 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Icon name="Search" size={16} />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && matchedAssets.length > 0 && categoryFilter !== 'BOOKINGS') {
                setSelectedNode(matchedAssets[0]);
                setActiveReport(null);
                setViewMode('vermoegen');
                onClose();
              }
            }}
            placeholder={safeT(t, 'globalSearchPlaceholder', 'Asset, Ticker, Bank, Buchung oder #Tag suchen...')}
            className="w-full bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0">
              <Icon name="X" size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
            title={safeT(t, 'btnClose', 'Schliessen')}
          >
            <Icon name="X" size={15} />
          </button>
        </div>

        {/* Filter-Tabs */}
        <div className="px-3 py-2 border-b border-gray-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] bg-gray-50 dark:bg-slate-800/50 shrink-0">
          {[
            { id: 'ALL', label: `${safeT(t, 'filterCategoryAll', 'Alle')} (${totalHits})` },
            { id: 'ASSETS', label: `${safeT(t, 'assets', 'Assets')} (${matchedAssets.length})` },
            { id: 'BOOKINGS', label: `${safeT(t, 'bookings', 'Buchungen')} (${matchedBookings.length})` },
            { id: 'NODES', label: `${safeT(t, 'repOverview', 'Banken & Kategorien')} (${matchedNodes.length})` },
            { id: 'BUDGET', label: `${safeT(t, 'budget', 'Budget')} (${matchedBudgets.length})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer ${
                categoryFilter === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Ergebnisliste */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 finspa-scrollbar">
          
          {/* ASSETS */}
          {(categoryFilter === 'ALL' || categoryFilter === 'ASSETS') && matchedAssets.length > 0 && (
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                <Icon name="Wallet" size={12} /> {q ? `${safeT(t, 'flyInFoundAssets', 'Gefundene Assets')} (${matchedAssets.length})` : `${safeT(t, 'labelAllAssetsCount', 'Alle Assets')} (${matchedAssets.length})`}
              </div>
              <div className="space-y-1">
                {matchedAssets.map(asset => (
                  <div
                    key={asset.id}
                    onClick={() => {
                      setSelectedNode(asset);
                      setActiveReport(null);
                      setViewMode('vermoegen');
                      onClose();
                    }}
                    className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-700/70 hover:border-blue-400 cursor-pointer transition-all group"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        {AssetLogo ? (
                          <AssetLogo node={asset} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={18} fallbackIcon={asset.assetClass === 'realestate' ? 'Home' : (asset.assetClass === 'credit_card' ? 'CreditCard' : (['stock', 'fund', 'crypto'].includes(asset.assetClass) ? 'TrendingUp' : 'Wallet'))} fallbackColor="text-blue-500" fallbackIconSize={13} />
                        ) : (
                          <Icon name={asset.assetClass === 'realestate' ? 'Home' : (asset.assetClass === 'credit_card' ? 'CreditCard' : (['stock', 'fund', 'crypto'].includes(asset.assetClass) ? 'TrendingUp' : 'Wallet'))} size={13} className="text-blue-500 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">{asset.name}</span>
                        {asset.ticker && <span className="text-[10px] font-mono px-1.5 py-0.2 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded font-bold">{asset.ticker}</span>}
                        {asset.isin && <span className="text-[10px] font-mono text-gray-400 hidden sm:inline">{asset.isin}</span>}
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">
                        {asset.pathStr} • <span className="uppercase">{asset.assetClass || 'cash'}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {fCur ? fCur(asset.valBase, baseCur) : asset.valBase}
                      </div>
                      {asset.currency && asset.currency !== baseCur && (
                        <div className="text-[10px] font-mono text-gray-400">
                          {fCur ? fCur(asset.valRaw, asset.currency) : `${asset.valRaw} ${asset.currency}`}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BUCHUNGEN (VOLLSTÄNDIGE SUCHE ÜBER ALLE EINTRÄGE) */}
          {(categoryFilter === 'ALL' || categoryFilter === 'BOOKINGS') && matchedBookings.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                  <Icon name="List" size={12} /> {safeT(t, 'searchFoundBookings', 'Gefundene Buchungen')} ({matchedBookings.length})
                </div>
                <div className="flex items-center gap-3 text-[10px] font-mono">
                  <span className="text-emerald-600 font-bold">{safeT(t, 'labelIn', 'In:')} +{fCur ? fCur(bookingsSumInBase, baseCur) : bookingsSumInBase.toFixed(2)}</span>
                  <span className="text-rose-600 font-bold">{safeT(t, 'labelOut', 'Out:')} -{fCur ? fCur(bookingsSumOutBase, baseCur) : bookingsSumOutBase.toFixed(2)}</span>
                  <span className={`font-black ${bookingsNetBase >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {safeT(t, 'labelNet', 'Netto')}: {bookingsNetBase >= 0 ? '+' : ''}{fCur ? fCur(bookingsNetBase, baseCur) : bookingsNetBase.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                {displayedBookings.map(({ booking, asset, pathStr }) => {
                  const flow = getBookingFlow(booking);
                  const isBal = booking._isBal;
                  return (
                    <div
                      key={`${asset.id}_${booking.id}`}
                      onClick={() => {
                        setSelectedNode({ ...asset, selectedBooking: booking });
                        setActiveReport(null);
                        setViewMode('vermoegen');
                        onClose();
                      }}
                      className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-700/70 hover:border-blue-400 cursor-pointer transition-all"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                          <span className="font-mono text-[11px] text-gray-500 shrink-0">{(typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(booking.date, data?.settings || {}) : (dateFormatted || booking.date)}</span>
                          <span className={`px-1.5 py-0.2 text-[10px] rounded shrink-0 ${isBal ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300' : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'}`}>
                            {booking.type}
                          </span>
                          <span className="truncate">{booking.subCategory || '-'}</span>
                        </div>
                        {booking.comment && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{booking.comment}</div>
                        )}
                        <div className="text-[10px] text-gray-400 truncate">
                          {safeT(t, 'labelAsset', 'Asset')}: <strong>{asset.name}</strong> ({pathStr})
                        </div>
                      </div>
                      <div className={`font-mono text-xs font-bold shrink-0 ${booking.type === 'Split' ? 'text-violet-600' : (isBal ? 'text-blue-600' : (flow.isPositive ? 'text-emerald-600' : 'text-rose-600'))}`}>
                        {booking.type === 'Split' ? `${booking.splitFrom || 1}:${booking.splitTo || 1}` : `${!isBal ? (flow.isPositive ? '+' : '-') : ''}${fCur ? fCur(isBal ? booking.amount : flow.amount, asset.currency || baseCur) : booking.amount}`}
                      </div>
                    </div>
                  );
                })}
              </div>

              {remainingBookingsCount > 0 && (
                <div className="mt-2.5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(prev => prev + 100)}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-blue-600 dark:text-blue-400 text-xs font-bold transition-colors cursor-pointer"
                  >
                    +100 {safeT(t, 'btnShowMoreEntries', 'weitere anzeigen')} ({remainingBookingsCount} {safeT(t, 'labelRemaining', 'verbleibend')})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(matchedBookings.length)}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {safeT(t, 'btnShowAll', 'Alle')} {matchedBookings.length} {safeT(t, 'bookings', 'Buchungen')} {safeT(t, 'btnShowAllSuffix', 'anzeigen')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BANKEN & KATEGORIEN */}
          {(categoryFilter === 'ALL' || categoryFilter === 'NODES') && matchedNodes.length > 0 && (
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                <Icon name="Shield" size={12} /> {safeT(t, 'repOverview', 'Banken & Kategorien')} ({matchedNodes.length})
              </div>
              <div className="space-y-1">
                {matchedNodes.map(node => (
                  <div
                    key={node.id}
                    onClick={() => {
                      setSelectedNode(node);
                      setActiveReport(null);
                      setViewMode('vermoegen');
                      onClose();
                    }}
                    className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-700/70 hover:border-blue-400 cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon name={node.type === 'bank' ? 'Shield' : 'FolderOpen'} size={13} className={node.type === 'bank' ? 'text-slate-500' : 'text-yellow-500'} />
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{node.name}</div>
                        <div className="text-[10px] text-gray-400">{node.pathStr}</div>
                      </div>
                    </div>
                    <Icon name="ArrowRight" size={12} className="text-gray-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BUDGET-POSITIONEN */}
          {(categoryFilter === 'ALL' || categoryFilter === 'BUDGET') && matchedBudgets.length > 0 && (
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1.5 flex items-center gap-1.5">
                <Icon name="PiggyBank" size={12} /> {safeT(t, 'searchBudgetItems', 'Budget-Positionen')} ({matchedBudgets.length})
              </div>
              <div className="space-y-1">
                {matchedBudgets.map(b => (
                  <div
                    key={b.id}
                    onClick={() => {
                      setSelectedNode({ ...b, budgetType: b.budgetType });
                      setActiveReport(null);
                      setViewMode('budget');
                      onClose();
                    }}
                    className="flex items-center justify-between p-2 px-3 rounded-xl bg-gray-50 hover:bg-blue-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-gray-200/70 dark:border-slate-700/70 hover:border-blue-400 cursor-pointer transition-all"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{b.name}</div>
                      <div className="text-[10px] text-gray-400">{b.groupLabel}</div>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                      {fCur ? fCur(b.amount || 0, baseCur) : b.amount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!q && (
            <div className="p-8 text-center text-gray-400">
              <Icon name="Search" size={26} className="mx-auto mb-2 opacity-40 text-blue-500" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-300">{safeT(t, 'searchPromptTitle', 'Bitte Suchbegriff eingeben')}</div>
              <div className="text-xs mt-1">{safeT(t, 'searchPromptDesc', 'Es werden erst Ergebnisse angezeigt, sobald du nach einem Begriff (Asset, Ticker, ISIN, Buchung, Betrag oder #Tag) suchst.')}</div>
            </div>
          )}

          {q && totalHits === 0 && (
            <div className="p-8 text-center text-gray-400">
              <Icon name="Search" size={24} className="mx-auto mb-2 opacity-40 text-blue-500" />
              <div className="text-sm font-bold">{safeT(t, 'flyInNoResultsTitle', 'Keine Treffer für')} „{query}“</div>
              <div className="text-xs mt-1">{safeT(t, 'searchNoResultsHint', 'Suche nach Asset-Namen, Ticker, ISIN, Buchungstext, Datum, Betrag oder #Tag.')}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  try {
    const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
    if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
      return rDom.createPortal(searchOverlay, document.body);
    }
  } catch (e) {}
  return searchOverlay;
};

// --- KOMPAKTE QUICK AGENT BAR MIT GLOBALER SUCHE & ALERT-CENTER ---

module.exports = GlobalSearchModal;
