/**
 * @file NotificationCenterDrawer.jsx
 * @description Rein informative Mitteilungszentrale für FinBundle Pro.
 * Behebt doppelte Ticker-Keys, visualisiert Kurs-Kacheln mit 5%-Handlungssignal und bietet direkte History-Navigation.
 */

const React = require('react');
const { useState, useEffect } = React;
const Icon = require('./Icons.jsx');

const resolveModuleClass = (pathPart, globalName) => {
  if (typeof window !== 'undefined' && typeof window[globalName] === 'function') {
    return window[globalName];
  }
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k.includes(pathPart));
    if (foundKey) {
      const exp = window.__FinSPAModules[foundKey].exports;
      if (typeof exp === 'function') return exp;
      if (exp && typeof exp.default === 'function') return exp.default;
      if (exp && typeof exp[globalName] === 'function') return exp[globalName];
    }
  }
  if (typeof window !== 'undefined' && typeof window.require === 'function') {
    try {
      const r = window.require(pathPart);
      if (typeof r === 'function') return r;
      if (r && typeof r.default === 'function') return r.default;
      if (r && typeof r[globalName] === 'function') return r[globalName];
    } catch (e) {}
  }
  try {
    const r = require(`../api/${pathPart}`);
    if (typeof r === 'function') return r;
    if (r && typeof r.default === 'function') return r.default;
    if (r && typeof r[globalName] === 'function') return r[globalName];
  } catch (e) {}
  return null;
};

const NotificationCenterDrawer = ({ data, updateTreeData, setSelectedNode, setActiveReport, setViewMode, isOpen, onClose, fCur, t }) => {
  const [activeTab, setActiveTab] = useState('movers');
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL', 'ACTION', 'UP', 'DOWN'
  const [radarSearch, setRadarSearch] = useState('');
  const [centerData, setCenterData] = useState({ movers: [], fxAlerts: [], recentBookings: [], history: [], actionCount: 0, totalUnread: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [isPrivacyMode, setIsPrivacyMode] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPriv = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
    window.addEventListener('finspa-privacy-change', onPriv);
    return () => window.removeEventListener('finspa-privacy-change', onPriv);
  }, []);
  const safeT = (key, fallback) => (typeof t === 'function' && t(key) && t(key) !== key ? t(key) : fallback);

  // Fallbacks auf Window-Ebene, falls Props in Zwischen-Hierarchien fehlen
  const doSetSelectedNode = setSelectedNode || (typeof window !== 'undefined' && window.__finspaSetSelectedNode);
  const doSetActiveReport = setActiveReport || (typeof window !== 'undefined' && window.__finspaSetActiveReport);
  const doSetViewMode = setViewMode || (typeof window !== 'undefined' && window.__finspaSetViewMode);

  const loadNotifications = async () => {
    setIsLoading(true);
    try {
      const EngineClass = resolveModuleClass('ActivityNotificationEngine.js', 'ActivityNotificationEngine');
      if (typeof EngineClass === 'function') {
        const engine = new EngineClass(data, updateTreeData);
        const compiled = await engine.compileCenterData();
        setCenterData({
          movers: Array.isArray(compiled?.movers) ? compiled.movers : [],
          fxAlerts: Array.isArray(compiled?.fxAlerts) ? compiled.fxAlerts : [],
          recentBookings: Array.isArray(compiled?.recentBookings) ? compiled.recentBookings : [],
          history: Array.isArray(compiled?.history) ? compiled.history : [],
          actionCount: Number(compiled?.actionCount) || 0,
          totalUnread: Number(compiled?.totalUnread) || 0
        });
      }
    } catch (e) {
      console.warn('[NotificationCenter] Fehler beim Laden:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadNotifications();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onBack = (ev) => { ev.preventDefault(); onClose && onClose(); };
    window.addEventListener('finbundle-android-back', onBack);
    return () => window.removeEventListener('finbundle-android-back', onBack);
  }, [isOpen, onClose]);

  const baseCur = data?.settings?.baseCurrency || 'CHF';

  // Auswertung benutzerdefinierter Kurs-Alarme (alertLow / alertHigh) & Fälligkeiten (60 Tage)
  // WICHTIG: Hook MUSS vor dem Early-Return `if (!isOpen) return null;` stehen!
  const customAlerts = React.useMemo(() => {
    if (!isOpen) return [];
    const alerts = [];
    const moverById = {};
    (centerData?.movers || []).forEach(m => { if (m && m.assetId) moverById[m.assetId] = m; });
    const now = new Date();
    const walk = (nodes) => {
      (nodes || []).forEach(n => {
        if (!n || n.isArchived) return;
        if (n.type === 'asset' && !n.isWatchlist) {
          const live = Number(moverById[n.id]?.livePrice || n.price || 0);
          const low = Number(n.alertLow);
          const high = Number(n.alertHigh);
          if (low > 0 && live > 0 && live <= low) {
            alerts.push({
              id: `al_low_${n.id}`, assetId: n.id, kind: 'low', name: n.name, ticker: n.ticker || '',
              msg: `${safeT('alertReachedLow', 'Unter Alarm-Schwelle')}: ${live.toFixed(2)} ≤ ${low.toFixed(2)} ${n.currency || baseCur}`
            });
          }
          if (high > 0 && live > 0 && live >= high) {
            alerts.push({
              id: `al_high_${n.id}`, assetId: n.id, kind: 'high', name: n.name, ticker: n.ticker || '',
              msg: `${safeT('alertReachedHigh', 'Über Alarm-Schwelle')}: ${live.toFixed(2)} ≥ ${high.toFixed(2)} ${n.currency || baseCur}`
            });
          }
          if (n.maturityDate) {
            const matTime = new Date(n.maturityDate).getTime();
            if (!isNaN(matTime)) {
              const diffDays = Math.ceil((matTime - now.getTime()) / (1000 * 60 * 60 * 24));
              if (diffDays >= -7 && diffDays <= 60) {
                alerts.push({
                  id: `al_mat_${n.id}`, assetId: n.id, kind: 'maturity', name: n.name, ticker: '',
                  msg: diffDays >= 0
                    ? `${safeT('alertMaturityIn', 'Fälligkeit in')} ${diffDays} ${safeT('treeSyncDaysSuffix', 'Tagen')} (${n.maturityDate})`
                    : `${safeT('alertMaturityOverdue', 'Fälligkeit überschritten')} (${n.maturityDate})`
                });
              }
            }
          }
        }
        if (n.children) walk(n.children);
      });
    };
    walk(data?.banks || []);
    return alerts;
  }, [isOpen, data?.banks, centerData?.movers, baseCur]);

  if (!isOpen) return null;

  // --- NAHTLOSE HISTORY-NAVIGATION: Exaktes Wiederherstellen des Zustands ---
  const handleNavigateToHistoryItem = (item) => {
    if (!item) return;

    // 1. Alle Nodes rekursiv durchsuchen (Assets, Kategorien, Banken)
    const getAllNodes = (nodes) => {
      let res = [];
      (nodes || []).forEach(n => {
        res.push(n);
        if (n.children) res = res.concat(getAllNodes(n.children));
      });
      return res;
    };

    const allNodes = getAllNodes(data?.banks || []);
    const targetNode = allNodes.find(n => n.id === item.id);

    // Wenn es ein Asset oder Bankknoten ist: ZUERST ansteuern und Reports deaktivieren!
    if (targetNode) {
      if (doSetViewMode) doSetViewMode(item.viewMode || 'vermoegen');
      if (doSetActiveReport) doSetActiveReport(null);
      if (doSetSelectedNode) doSetSelectedNode(targetNode);
      onClose();
      return;
    }

    // 2. Budget-Position aufrufen
    if (item.budgetType && data?.budget) {
      const groupItems = data.budget[item.budgetType] || [];
      const foundBudget = groupItems.find(b => b.id === item.id);
      if (foundBudget) {
        if (doSetViewMode) doSetViewMode('budget');
        if (doSetActiveReport) doSetActiveReport(null);
        if (doSetSelectedNode) doSetSelectedNode({ ...foundBudget, budgetType: item.budgetType });
        onClose();
        return;
      }
    }

    // 3. Reiner Report-Aufruf
    const reportId = (item.id && String(item.id).startsWith('rep_')) 
      ? String(item.id).replace('rep_', '') 
      : (item.type === 'report' ? (item.activeReport || item.id) : null);

    if (reportId) {
      if (doSetViewMode) doSetViewMode('vermoegen');
      if (doSetActiveReport) doSetActiveReport(reportId);
      if (doSetSelectedNode) doSetSelectedNode(null);
      onClose();
      return;
    }

    // 4. Fallback für reine Ansichten (z.B. budget, ai, liveEditor, datensicht)
    if (item.viewMode && doSetViewMode) {
      doSetViewMode(item.viewMode);
      if (doSetActiveReport) doSetActiveReport(null);
      if (doSetSelectedNode) doSetSelectedNode(null);
      onClose();
    }
  };

  const handleSelectAssetById = (assetId) => {
    const getAll = (nodes) => {
      let res = [];
      (nodes || []).forEach(n => {
        if (n.type === 'asset') res.push(n);
        if (n.children) res = res.concat(getAll(n.children));
      });
      return res;
    };
    const all = getAll(data?.banks || []);
    const target = all.find(a => a.id === assetId);
    if (target) {
      if (doSetSelectedNode) doSetSelectedNode(target);
      if (doSetActiveReport) doSetActiveReport(null);
      if (doSetViewMode) doSetViewMode('vermoegen');
      onClose();
    }
  };

  const resolveReportDisplayName = (item) => {
    const repId = item?.activeReport || (String(item?.id || '').startsWith('rep_') ? String(item.id).slice(4) : null);
    if (!repId) return item?.name || '';
    const hc = data?.settings?.homeCountry || 'CH';
    const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
    const jReg = typeof window !== 'undefined' ? window.FinBundleJurisdictions : null;
    const dynLbls = jReg?.getReportLabels ? jReg.getReportLabels(hc, uiLang, t) : null;
    const map = {
      overview: safeT('repOverviewTitle', 'Vermögensübersicht'),
      allocation: safeT('repAllocTitle', 'Asset Allokation'),
      liquidity: safeT('repLiqTitle', 'Liquiditätsplanung'),
      history: safeT('repHistTitle', 'Historische Entwicklung'),
      tax: dynLbls?.taxMenu || safeT('repTaxTitle', 'Steuer-Report'),
      categoryFlow: safeT('repCatFlowTitle', 'Kategorie-Flow'),
      waterfall: safeT('repWaterTitle', 'Wasserfall-Analyse'),
      passive: safeT('repPassiveTitle', 'Passives Einkommen'),
      topFlow: safeT('repTopFlowTitle', 'Top Transaktionen'),
      bookingAnalysis: safeT('repBookAnaTitle', 'Buchungsanalyse'),
      future: safeT('repFutureTitle', 'Zukunftsprognose'),
      scenarios: safeT('repScenTitle', 'Szenarien & FIRE'),
      pension3a: dynLbls?.pensionMenu || safeT('repPenTitle', 'Vorsorge Performance'),
      securities: safeT('repSecTitle', 'Wertschriften Performance'),
      dividendCalendar: safeT('repDivCalTitle', 'Dividendenkalender')
    };
    return map[repId] || item?.name || repId;
  };

  const classifyAuditBooking = (b) => {
    const rawType = String(b?.type || '').toLowerCase().trim();
    const rawCat = String(b?.category || '').toLowerCase().trim();
    const rawCom = String(b?.comment || '').toLowerCase().trim();
    if (rawType === 'split') return { sign: '', tone: 'neutral' };
    if (['einzahlung', 'dividende', 'ausschüttung', 'zinszahlung', 'kauf', 'abzahlung'].includes(rawType)) {
      return { sign: '+', tone: 'positive' };
    }
    if (rawType === 'wertanpassung') {
      return Number(b?.amount || 0) >= 0 ? { sign: '+', tone: 'positive' } : { sign: '-', tone: 'negative' };
    }
    if (rawType === 'umbuchung' || rawType === 'transfer') {
      const isIn = rawCat.includes('eingang') || rawCat.includes('dividende') || rawCat.includes('ausschüttung') || rawCom.includes('gutschrift') || rawCom.includes('übertrag von');
      return isIn ? { sign: '+', tone: 'positive' } : { sign: '-', tone: 'negative' };
    }
    // Auch falls Buchungstyp leer/legacy aber Kategorie eindeutig Ausschüttung/Dividende/Zins/Eingang
    if (!['gebühr', 'gebuehr', 'auszahlung', 'verkauf', 'schulderhöhung'].includes(rawType) && (rawCat.includes('ausschüttung') || rawCat.includes('dividende') || rawCat.includes('zins') || rawCat.includes('eingang'))) {
      return { sign: '+', tone: 'positive' };
    }
    return { sign: '-', tone: 'negative' };
  };

  const displayedTiles = (centerData?.movers || []).filter(m => {
    if (filterMode === 'ACTION' && !m.requiresAction) return false;
    if (filterMode === 'UP' && !m.isUp) return false;
    if (filterMode === 'DOWN' && m.isUp) return false;
    const q = radarSearch.trim().toLowerCase();
    if (q) {
      const hay = `${m.name || ''} ${m.ticker || ''} ${m.bankName || ''} ${m.currency || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });



  const isMobileSheet = Boolean(
    typeof window !== 'undefined' &&
    (window.__finbundleActivePlatform?.useMobileShell || window.innerWidth < 768)
  );

  const drawerContent = (
    <div className={`fixed inset-0 z-[205] flex ${isMobileSheet ? 'items-center justify-center p-2 sm:p-4' : 'justify-end'} overflow-hidden`}>
      <div 
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-200 animate-fade-in"
        onClick={onClose}
      />

      <div
        data-android-sheet={isMobileSheet ? 'true' : undefined}
        className={`relative z-10 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden ${
          isMobileSheet
            ? 'w-full max-w-[96vw] sm:max-w-3xl max-h-[88vh] rounded-2xl border border-slate-200 dark:border-slate-700/90'
            : 'w-screen max-w-lg h-full border-l border-gray-200 dark:border-slate-800 animate-slide-left'
        }`}
      >
          <div className="bg-gray-50/95 dark:bg-slate-900 px-4 py-3 border-b border-gray-200 dark:border-slate-800 shrink-0">
            <div className="flex justify-between items-center gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Icon name="Activity" size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-tight flex items-center gap-2 flex-wrap">
                    <span className="truncate">{safeT('notifCenterTitle', 'Mitteilungszentrale')}</span>
                    {centerData.actionCount > 0 && (
                      <span className="text-[10px] bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800 font-bold px-2 py-0.5 rounded-full font-mono shrink-0">
                        {centerData.actionCount} {safeT('notifSignalsSuffix', 'Signal(e)')}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {safeT('notifCenterSubtitle', 'Marktradar (10-Min-Takt) & Navigations-History')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button 
                  type="button"
                  onClick={loadNotifications} 
                  disabled={isLoading}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  title={safeT('btnRefresh', 'Aktualisieren')}
                >
                  <Icon name="RefreshCw" size={14} className={isLoading ? "animate-spin text-blue-600 dark:text-sky-400" : ""} />
                </button>
                <button 
                  type="button"
                  onClick={onClose}
                  className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  title={safeT('btnClose', 'Schliessen')}
                >
                  <Icon name="X" size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-gray-100 dark:border-slate-800 px-4 gap-2 pt-2 bg-white dark:bg-slate-900 shrink-0 text-xs">
            <button
              onClick={() => setActiveTab('movers')}
              className={`pb-2.5 font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'movers' 
                  ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400' 
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <span>{safeT('notifTabMovers', 'Börsen-Radar')}</span>
              {centerData.movers.length > 0 && (
                <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                  centerData.actionCount > 0 
                    ? 'bg-amber-500 text-white animate-pulse' 
                    : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                }`}>
                  {centerData.movers.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('bookings')}
              className={`pb-2.5 font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'bookings' 
                  ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400' 
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <span>{safeT('notifTabBookings', 'Buchungs-Audit')}</span>
              {centerData.recentBookings.length > 0 && (
                <span className="text-[9px] bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.2 rounded-full font-mono font-bold">
                  {centerData.recentBookings.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`pb-2.5 font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'history' 
                  ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400' 
                  : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
              }`}
            >
              <span>{safeT('notifTabHistory', 'Verlauf')}</span>
              <span className="text-[9px] text-gray-400 font-mono">({centerData.history.length})</span>
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto finspa-scrollbar p-5 space-y-4">
            
            {/* TAB 1: BÖRSEN-RADAR */}
            {activeTab === 'movers' && (
              <div className="space-y-4">
                
                {/* Eigene Kurs-Alarme & Fälligkeiten */}
                {customAlerts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <Icon name="Bell" size={11} /> {safeT('notifCustomAlertsTitle', 'Eigene Kurs-Alarme & Fälligkeiten')} ({customAlerts.length})
                    </div>
                    {customAlerts.map(al => (
                      <div
                        key={al.id}
                        onClick={() => handleSelectAssetById(al.assetId)}
                        className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 text-xs ${
                          al.kind === 'low'
                            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                            : (al.kind === 'high'
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200')
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{al.name} {al.ticker && <span className="font-mono text-[10px] opacity-75">({al.ticker})</span>}</div>
                          <div className="text-[11px] font-mono">{al.msg}</div>
                        </div>
                        <Icon name="ArrowRight" size={12} className="shrink-0 opacity-60" />
                      </div>
                    ))}
                  </div>
                )}

                {/* Filter-Leiste */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 bg-gray-100 dark:bg-slate-800 p-0.5 rounded-xl text-[10px] font-bold">
                    <button
                      onClick={() => setFilterMode('ALL')}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        filterMode === 'ALL' 
                          ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs' 
                          : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                      }`}
                    >
                      {safeT('filterCategoryAll', 'Alle')} ({centerData.movers.length})
                    </button>
                    <button
                      onClick={() => setFilterMode('ACTION')}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                        filterMode === 'ACTION' 
                          ? 'bg-amber-500 text-white shadow-xs font-black' 
                          : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>⚠️ ≥ 5% ({centerData.actionCount})</span>
                    </button>
                    <button
                      onClick={() => setFilterMode('UP')}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        filterMode === 'UP' 
                          ? 'bg-emerald-600 text-white shadow-xs' 
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      ▲ {safeT('notifFilterWinners', 'Gewinner')}
                    </button>
                    <button
                      onClick={() => setFilterMode('DOWN')}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                        filterMode === 'DOWN' 
                          ? 'bg-rose-600 text-white shadow-xs' 
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      ▼ {safeT('notifFilterLosers', 'Verlierer')}
                    </button>
                  </div>

                  <span className="text-[10px] font-mono text-gray-400">
                    {safeT('notifInterval10Min', 'Takt: 10 Min.')}
                  </span>
                </div>

                {/* Börsen-Radar Suchfilter */}
                <div className="relative flex items-center">
                  <Icon name="Search" size={13} className="absolute left-3 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    value={radarSearch}
                    onChange={e => setRadarSearch(e.target.value)}
                    placeholder={safeT('notifRadarSearchPlaceholder', 'Asset, Ticker oder Bank filtern...')}
                    className="w-full pl-8 pr-16 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500/50 transition-shadow"
                  />
                  {radarSearch && (
                    <div className="absolute right-2 flex items-center gap-1.5">
                      <span className="text-[10px] font-mono font-bold text-gray-400">{displayedTiles.length}</span>
                      <button
                        type="button"
                        onClick={() => setRadarSearch('')}
                        className="p-0.5 rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                        title={safeT('btnReset', 'Zurücksetzen')}
                      >
                        <Icon name="X" size={13} />
                      </button>
                    </div>
                  )}
                </div>

                {displayedTiles.length === 0 ? (
                  <div className="p-8 text-center bg-gray-50 dark:bg-slate-800/80 rounded-2xl border border-dashed border-gray-200 dark:border-slate-800 text-gray-400 text-xs">
                    {centerData.movers.length === 0 
                      ? safeT('notifNoMoversFound', 'Keine Wertschriften mit Ticker gefunden oder EODHD-API liefert keine Daten.')
                      : safeT('notifNoFilterMatch', 'Keine Positionen für diesen Filter vorhanden.')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {displayedTiles.map((tile, idx) => {
                      const isUp = tile.isUp;
                      const hasAction = tile.requiresAction;

                      return (
                        <div
                          key={`${tile.assetId || tile.ticker}_${idx}`}
                          onClick={() => handleSelectAssetById(tile.assetId)}
                          className={`relative p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group shadow-xs ${
                            hasAction 
                              ? 'border-2 border-amber-500 bg-amber-50/40 dark:bg-amber-950/20 shadow-[0_0_15px_rgba(245,158,11,0.25)] animate-pulse' 
                              : (isUp
                                  ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/15 hover:border-emerald-400'
                                  : 'border-rose-200/80 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/15 hover:border-rose-400')
                          }`}
                        >
                          <div>
                            <div className="flex justify-between items-start gap-1 mb-1.5">
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="font-mono text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-gray-200 dark:border-slate-700 shrink-0">
                                  {tile.ticker}
                                </span>
                                {tile.bankName && (
                                  <span className="text-[10px] text-gray-400 truncate">
                                    {tile.bankName}
                                  </span>
                                )}
                              </div>

                              {hasAction && (
                                <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500 text-white shrink-0">
                                  {safeT('notifSignalBadge', 'Signal ≥ 5%')}
                                </span>
                              )}
                            </div>

                            <h5 className="font-bold text-xs text-slate-800 dark:text-slate-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" title={tile.name}>
                              {tile.name}
                            </h5>
                          </div>

                          <div className="my-3 py-2 px-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-gray-100 dark:border-slate-800 flex items-center justify-between">
                            <div>
                              <span className="text-[9px] text-gray-400 block uppercase font-mono">{safeT('notifBookedPrice', 'Buchungskurs')}</span>
                              <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-400">
                                {isPrivacyMode ? `•••• ${tile.currency}` : `${Number(tile.lastBookedPrice || 0).toFixed(2)} ${tile.currency}`}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <div className={`p-1 rounded-lg ${isUp ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400' : 'bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400'}`}>
                                <Icon name={isUp ? "TrendingUp" : "TrendingDown"} size={14} />
                              </div>
                              <div className="text-right">
                                <span className="text-[9px] text-gray-400 block uppercase font-mono">{safeT('notifLivePrice', 'Live (EODHD)')}</span>
                                <span className="text-xs font-mono font-black text-slate-900 dark:text-white">
                                  {isPrivacyMode ? `•••• ${tile.currency}` : `${Number(tile.livePrice || 0).toFixed(2)} ${tile.currency}`}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-between items-end text-xs font-mono pt-1">
                            <div>
                              <span className="text-[9px] text-gray-400 block font-sans">{safeT('notifEffectBase', 'Effekt')} ({baseCur})</span>
                              <strong className={`font-black text-xs ${isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                {isPrivacyMode ? `•••• ${baseCur}` : `${isUp ? '+' : ''}${fCur ? fCur(Number(tile.totalGainLossBase || 0), baseCur) : `${Number(tile.totalGainLossBase || 0).toFixed(2)} ${baseCur}`}`}
                              </strong>
                            </div>

                            <div className={`px-2 py-0.5 rounded-lg text-xs font-black ${
                              isUp 
                                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300' 
                                : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                            }`}>
                              {isUp ? '+' : ''}{tile.diffPct}%
                            </div>
                          </div>

                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Devisen-Schwankungen */}
                {centerData.fxAlerts.length > 0 && (
                  <div className="pt-2">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-gray-400 mb-2 flex items-center gap-1.5">
                      <Icon name="Globe" size={12} className="text-indigo-500" /> 
                      {safeT('notifFxVsBase', 'Devisen vs. Basiswährung')} ({baseCur})
                    </h4>
                    <div className="space-y-1.5">
                      {centerData.fxAlerts.map((fx, idx) => (
                        <div key={`${fx.pair}_${idx}`} className="p-2.5 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-gray-200/60 dark:border-slate-800 flex justify-between items-center text-xs">
                          <span className="font-bold font-mono text-slate-800 dark:text-slate-200">{fx.pair}</span>
                          <div className="text-right font-mono">
                            <span className="text-gray-400 text-[11px] mr-2">{safeT('rateLabel', 'Kurs:')} {Number(fx.currentRate || 0).toFixed(4)}</span>
                            <span className={`font-bold ${fx.direction === 'UP' ? 'text-emerald-500' : 'text-rose-500'}`}>
                              {fx.direction === 'UP' ? '+' : ''}{fx.diffPct}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: BUCHUNGS-AUDIT */}
            {activeTab === 'bookings' && (
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[11px] text-gray-400 mb-1">
                  <span className="font-black uppercase tracking-wider">{safeT('notifRecentBookingsTitle', 'Kürzlich verbucht (letzte 2 Stunden / Heute)')}</span>
                  <span className="font-mono">{centerData.recentBookings.length} {safeT('labelEntries', 'Einträge')}</span>
                </div>

                {centerData.recentBookings.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 bg-gray-50 dark:bg-slate-800/40 rounded-xl text-xs">
                    {safeT('notifNoRecentBookings', 'In den letzten Stunden wurden keine neuen Buchungen erfasst.')}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {centerData.recentBookings.map((b, idx) => {
                      const auditInfo = classifyAuditBooking(b);
                      const badgeCls = auditInfo.tone === 'positive'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : (auditInfo.tone === 'neutral'
                            ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                            : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300');
                      const amtCls = auditInfo.tone === 'positive'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : (auditInfo.tone === 'neutral'
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-900 dark:text-slate-100');
                      const absAmt = Math.abs(Number(b.amount || 0));
                      return (
                      <div 
                        key={`${b.id || 'b'}_${b.assetId || ''}_${idx}`}
                        onClick={() => handleSelectAssetById(b.assetId)}
                        className="p-3 bg-white dark:bg-slate-800/90 rounded-xl border border-gray-200/80 dark:border-slate-700/80 hover:border-blue-400 cursor-pointer transition-all flex items-center justify-between text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="font-bold text-slate-800 dark:text-slate-200 truncate flex items-center gap-1.5">
                            <span className="truncate">{b.assetName}</span>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${badgeCls}`}>
                              {safeT(b.category, b.category)}
                            </span>
                          </div>
                          {b.comment && (
                            <div className="text-[11px] text-gray-400 truncate mt-0.5">{b.comment}</div>
                          )}
                        </div>

                        <div className="text-right shrink-0 font-mono font-bold">
                          <span className={amtCls}>
                            {auditInfo.tone === 'neutral' ? 'Split' : `${auditInfo.sign}${fCur ? fCur(absAmt, b.currency) : `${absAmt.toFixed(2)} ${b.currency}`}`}
                          </span>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: VERLAUF */}
            {activeTab === 'history' && (
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[11px] text-gray-400 mb-1">
                  <span className="font-black uppercase tracking-wider">{safeT('notifRecentVisitedTitle', 'Zuletzt besucht (letzte 10 Elemente)')}</span>
                  <span className="text-[10px]">{safeT('notifClickToJump', 'Klick springt direkt dorthin')}</span>
                </div>

                {centerData.history.length === 0 ? (
                  <div className="p-6 text-center text-gray-400 bg-gray-50 dark:bg-slate-800/40 rounded-xl text-xs">
                    {safeT('notifNoHistory', 'Noch kein Verlauf aufgezeichnet.')}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {centerData.history.map((item, idx) => (
                      <div 
                        key={`${item.id || 'h'}_${item.timestamp || ''}_${idx}`}
                        onClick={() => handleNavigateToHistoryItem(item)}
                        className="p-3 bg-white dark:bg-slate-800/80 rounded-xl border border-gray-200/70 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-800 cursor-pointer transition-all flex justify-between items-center text-xs group"
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <div className="p-1 rounded-md bg-gray-100 dark:bg-slate-800 text-blue-500 group-hover:scale-110 transition-transform">
                            <Icon name={item.activeReport ? "FileText" : (item.assetClass === 'credit_card' ? 'CreditCard' : 'CheckCircle')} size={13} />
                          </div>
                          <div>
                            <span className="font-bold text-slate-800 dark:text-slate-200 block truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              {resolveReportDisplayName(item)}
                            </span>
                            <span className="text-[10px] text-gray-400 capitalize">
                              {item.activeReport ? `${safeT('notifTypeReport', 'Bericht')} • ${safeT(item.viewMode, item.viewMode)}` : (item.budgetType ? `${safeT('budget', 'Budget')} • ${safeT(item.budgetType, item.budgetType)}` : (item.assetClass || item.type))}
                            </span>
                          </div>
                        </div>

                        <Icon name="ArrowRight" size={12} className="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all shrink-0 ml-2" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 text-[11px] text-gray-500 dark:text-gray-400 flex justify-between items-center shrink-0 fb-bottom-nav-safe">
            <span>{safeT('notifFooterHub', 'FinBundle Intelligence Hub')}</span>
            <span className="font-mono">{safeT('notifFooterAutoSync', 'Auto-Sync alle 10 Min.')}</span>
          </div>

      </div>
    </div>
  );

  try {
    const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
    if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
      return rDom.createPortal(drawerContent, document.body);
    }
  } catch (e) {}
  return drawerContent;
};

module.exports = NotificationCenterDrawer;