/**
 * @file PlatformShell.jsx
 * @description Ausgelagerte Mobile-/Android-/Touch-Shell-Komponenten für FinBundle PRO (RC16 Welle 3).
 * Enthält MobileTopBar, MobileMenuDrawer (inkl. 1-Tap Darstellungsmodus-Wechsler),
 * MobileReportsSheet und die Material-3 MobileBottomNav mit festem Konten-Kachel-Tab.
 */

const React = require('react');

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
const FinBundleLogo = getModule('FinBundleLogo.jsx', () => require('../FinBundleLogo.jsx')) || (() => null);

// 1. KOMPAKTE ANDROID / TABLET TOP APP BAR
const MobileTopBar = ({
  visible = false,
  data,
  lang,
  viewMode,
  setViewMode,
  activeReport,
  selectedNode,
  isTreeVisible,
  setIsTreeVisible,
  activeProfile,
  activePlatform,
  ProfileRegistry,
  MenuBar,
  defaultHomeReport,
  handleSelectNode,
  handleSelectReport,
  setMobileMenuSection,
  setIsMobileMenuOpen,
  setIsMobilePropsOpen,
  hasProfileFeature,
  isPrivacyMode,
  togglePrivacyMode,
  showRunningBar,
  toggleRunningBar,
  theme,
  setTheme,
  undoRedoState,
  handleUndo,
  handleRedo,
  handleUndoTo,
  handleRedoTo,
  handleSelectiveUndo,
  handleSelectiveRedo,
  setModalObj,
  totalWealth,
  budgetNet,
  baseCur,
  fCur,
  t,
  safeT
}) => {
  if (!visible) return null;
  const showPropsBtn = !activeReport && selectedNode && !selectedNode.budgetType && viewMode !== 'liveEditor' && viewMode !== 'tradingAgent' && viewMode !== 'ai';
  const MobileBankSparklines = MenuBar && MenuBar.BankSparklines ? MenuBar.BankSparklines : null;
  const MobileMarketIndices = MenuBar && MenuBar.MarketIndicesButton ? MenuBar.MarketIndicesButton : null;
  const MobileUndoHistory = MenuBar && MenuBar.UndoHistoryPopover ? MenuBar.UndoHistoryPopover : null;

  return (
    <div className="print-hide fb-top-bar-safe bg-slate-900 text-white border-b border-slate-800 shrink-0 z-50 select-none">
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 h-11 w-full">
      <div className="order-1 flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuSection('main');
            setIsMobileMenuOpen(true);
          }}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800/90 active:bg-blue-600 text-slate-100 transition-colors cursor-pointer"
          title={safeT('menuTitle', 'Menü')}
        >
          <Icon name="Menu" size={17} />
        </button>

        {activePlatform?.preferTileHub ? null : (
          <button
            type="button"
            onClick={() => setIsTreeVisible(!isTreeVisible)}
            className={`h-7 px-2.5 flex items-center gap-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              isTreeVisible
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-800/90 border-slate-700 text-slate-200'
            }`}
          >
            <Icon name="FolderOpen" size={13} className={isTreeVisible ? "text-white" : "text-yellow-400"} />
            <span className="truncate max-w-[100px] sm:max-w-[150px]">
              {selectedNode ? selectedNode.name : (viewMode === 'budget' ? safeT('menuBudget', 'Budget') : safeT('tree', 'Strukturbaum'))}
            </span>
          </button>
        )}
      </div>

      <div
        className="order-2 flex items-center gap-1.5 cursor-pointer shrink-0"
        onClick={() => {
          setViewMode(activeProfile?.defaultView || 'vermoegen');
          handleSelectNode(null);
          handleSelectReport(defaultHomeReport);
          setIsTreeVisible(false);
        }}
      >
        <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center p-0.5 shadow-sm shrink-0">
          <FinBundleLogo className="w-full h-full" inverted={true} />
        </div>
        <span className="text-xs font-black tracking-wider uppercase text-white flex items-center gap-1">
          <span>FinBundle</span>
          <span className="text-[9px] px-1 py-0.5 rounded bg-blue-600/30 text-sky-300 font-black">
            {(ProfileRegistry?.getProfileMeta ? ProfileRegistry.getProfileMeta(activeProfile?.id, lang).shortName : 'PRO')}
          </span>
        </span>
      </div>

      {/* Vermögensverlauf & FX-Sparkline: auf Tablets (>= md) sauber zentriert, auf schmalen Phones ausgeblendet */}
      <div className="hidden md:flex order-3 flex-1 items-center justify-center min-w-0">
        {MobileBankSparklines ? (
          <MobileBankSparklines data={data} isPrivacyMode={isPrivacyMode} hideFx={!hasProfileFeature('fxSparkline')} t={t} variant="mobile" />
        ) : (
          <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700/80 px-2 py-0.5 rounded-lg">
            <span className="text-[9px] uppercase font-bold text-slate-400">
              {viewMode === 'budget' ? safeT('labelCashflow', 'Cashflow') : safeT('labelTotalShort', 'Total')}
            </span>
            <span className="text-[11px] font-mono font-bold text-emerald-400">
              {viewMode === 'budget'
                ? `${budgetNet >= 0 ? '+' : ''}${fCur(budgetNet, baseCur)}`
                : fCur(totalWealth, baseCur)}
            </span>
          </div>
        )}
      </div>

      <div className="order-3 md:order-4 flex items-center gap-1 shrink-0">
        {(undoRedoState.canUndo || undoRedoState.canRedo) && (
          <div className="flex items-center gap-0.5 mr-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!undoRedoState.canUndo}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/90 text-slate-200 active:bg-slate-700 disabled:opacity-30 cursor-pointer"
              title={undoRedoState.canUndo ? `${safeT('btnUndo', 'Rückgängig')}: ${undoRedoState.lastUndoLabel || ''}` : safeT('btnUndo', 'Rückgängig')}
            >
              <Icon name="RotateCcw" size={12} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!undoRedoState.canRedo}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/90 text-slate-200 active:bg-slate-700 disabled:opacity-30 cursor-pointer"
              title={undoRedoState.canRedo ? `${safeT('btnRedo', 'Wiederherstellen')}: ${undoRedoState.lastRedoLabel || ''}` : safeT('btnRedo', 'Wiederherstellen')}
            >
              <Icon name="RotateCw" size={12} />
            </button>
            {MobileUndoHistory && (
              <MobileUndoHistory
                undoEntries={undoRedoState.undoEntries || []}
                redoEntries={undoRedoState.redoEntries || []}
                onUndoTo={handleUndoTo}
                onRedoTo={handleRedoTo}
                onSelectiveUndo={handleSelectiveUndo}
                onSelectiveRedo={handleSelectiveRedo}
                variant="mobile"
                t={t}
              />
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new Event('finbundle-open-flyin'));
            }
          }}
          className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/90 hover:bg-blue-600/30 hover:border-blue-500/50 text-amber-400 active:bg-slate-700 transition-colors cursor-pointer"
          title={safeT('flyInOpenTooltip', 'Schnellzugriff & Command-Center öffnen')}
        >
          <Icon name="Zap" size={13} />
        </button>

        {MobileMarketIndices && hasProfileFeature('marketPulse') && (
          <MobileMarketIndices data={data} setModalObj={setModalObj} t={t} variant="mobile" />
        )}

        {hasProfileFeature('runningBar') && (
          <button
            type="button"
            onClick={toggleRunningBar}
            className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              showRunningBar
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/90 border-slate-700/80 text-slate-400 active:bg-slate-700'
            }`}
            title={showRunningBar ? safeT('titleHideRunningBar', 'Börsen-Laufband ausblenden') : safeT('titleShowRunningBar', 'Börsen-Laufband einblenden')}
          >
            <Icon name="Activity" size={13} />
          </button>
        )}

        <button
          type="button"
          onClick={togglePrivacyMode}
          className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            isPrivacyMode
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
              : 'bg-slate-800/90 border-slate-700/80 text-slate-300 active:bg-slate-700'
          }`}
          title={isPrivacyMode ? safeT('titlePrivacyOff', 'Diskret-Modus deaktivieren') : safeT('titlePrivacyOn', 'Diskret-Modus aktivieren')}
        >
          <Icon name={isPrivacyMode ? "Lock" : "Eye"} size={13} />
        </button>

        {showPropsBtn && (
          <button
            type="button"
            onClick={() => setIsMobilePropsOpen(true)}
            className="h-7 px-2 flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow-xs cursor-pointer"
            title={selectedNode.selectedBooking ? safeT('btnEdit', 'Buchung bearbeiten') : safeT('fileSettings', 'Eigenschaften')}
          >
            <Icon name="Edit" size={12} />
            <span className="hidden sm:inline">{selectedNode.selectedBooking ? safeT('btnEdit', 'Buchung') : safeT('fileSettings', 'Details')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-800/90 border border-slate-700/80 text-slate-300 active:bg-slate-700 cursor-pointer"
          title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        >
          <Icon name={theme === 'light' ? "Moon" : "Sun"} size={14} />
        </button>
      </div>
      </div>
    </div>
  );
};

// 2. KOMPAKTER ANDROID / TABLET VOLLMENÜ DRAWER (INKL. 1-TAP DARSTELLUNGSMODUS)
const MobileMenuDrawer = ({
  visible = false,
  isOpen = false,
  onClose,
  data,
  lang,
  handleSetLang,
  viewMode,
  setViewMode,
  activeReport,
  activePlatform,
  defaultHomeReport,
  handleSelectNode,
  handleSelectReport,
  mobileMenuSection,
  setMobileMenuSection,
  hasProfileFeature,
  showRunningBar,
  toggleRunningBar,
  isPrivacyMode,
  togglePrivacyMode,
  setModalObj,
  setOnboardingManualReopen,
  setIsOnboardingOpen,
  onChangePlatformUiMode,
  handleNewProject,
  handleOpenProject,
  handleSaveProject,
  handleImportParqetCSV,
  handleExportCSV,
  handleExportPDF,
  handleExportExcel,
  handlePrint,
  reportCategories,
  totalWealth,
  baseCur,
  lastModTime,
  fCur,
  showToast,
  safeT
}) => {
  if (!visible || !isOpen) return null;
  const plugins = data?.plugins || [];
  const currentUiMode = activePlatform?.uiMode || data?.settings?.platformUiMode || 'auto';

  return (
    <div className="fixed inset-0 z-[150] flex">
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
      />
      <div className="relative w-[82vw] max-w-xs bg-white dark:bg-slate-900 h-full shadow-2xl border-r border-gray-200 dark:border-slate-800 flex flex-col z-10 overflow-hidden">

        <div className="fb-top-bar-safe bg-slate-900 text-white border-b border-slate-800 shrink-0"><div className="p-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center p-1 shadow-sm shrink-0">
              <FinBundleLogo className="w-full h-full" inverted={true} />
            </div>
            <div>
              <div className="font-black text-sm tracking-wide leading-none">FinBundle <span className="text-sky-400">PRO</span></div>
              <div className="text-[10px] text-emerald-400 font-mono mt-0.5">{fCur(totalWealth, baseCur)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
          >
            <Icon name="X" size={15} />
          </button>
        </div></div>

        <div className="flex border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 p-1 gap-1 shrink-0">
          {[
            { id: 'main', label: safeT('menuViews', 'Ansichten'), icon: 'Layers' },
            { id: 'file', label: safeT('menuFile', 'Datei'), icon: 'FolderOpen' },
            { id: 'reports', label: safeT('menuReports', 'Reports'), icon: 'PieChart' },
            ...(hasProfileFeature('plugins') ? [{ id: 'plugins', label: safeT('menuPlugins', 'Plugins'), icon: 'Box' }] : [])
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileMenuSection(tab.id)}
              className={`flex-1 py-1.5 px-1 rounded-md text-[10px] font-bold flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
                mobileMenuSection === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon name={tab.icon} size={13} className={mobileMenuSection === tab.id ? 'text-white' : ''} />
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 finspa-scrollbar">
          {mobileMenuSection === 'main' && (
            <div className="space-y-1.5">
              <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                {safeT('menuHeaderCoreAreas', 'Kern-Bereiche')}
              </div>
              {[
                { id: 'vermoegen', rep: defaultHomeReport, label: activePlatform?.preferTileHub ? safeT('repAccountsHubTitle', 'Konten · Kachel-Übersicht') : safeT('viewWealth', 'Vermögensverwaltung'), icon: activePlatform?.preferTileHub ? 'LayoutGrid' : 'Shield' },
                ...(hasProfileFeature('budget') ? [{ id: 'budget', rep: null, label: safeT('viewBudget', 'Budgetverwaltung'), icon: 'DollarSign' }] : [])
              ].map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setViewMode(item.id);
                    handleSelectReport(item.rep);
                    handleSelectNode(null);
                    onClose();
                  }}
                  className={`fb-touch-btn w-full flex items-center justify-between p-2.5 rounded-xl font-bold text-xs transition-colors cursor-pointer ${
                    viewMode === item.id
                      ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                      : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon name={item.icon} size={15} />
                    <span>{item.label}</span>
                  </div>
                  {viewMode === item.id && <Icon name="CheckCircle" size={14} className="text-blue-500" />}
                </button>
              ))}

              {(hasProfileFeature('liveEditor') || hasProfileFeature('tradingAgent') || hasProfileFeature('aiCopilot') || hasProfileFeature('dataView')) && (
                <>
                  <div className="text-[9px] font-black uppercase tracking-wider text-indigo-500 dark:text-indigo-400 px-1.5 pt-2">
                    {safeT('menuHeaderStudioEditors', 'KI- & Markt-Editoren')}
                  </div>
                  {[
                    ...(hasProfileFeature('liveEditor') ? [{ id: 'liveEditor', rep: null, label: safeT('viewLiveEditor', 'API LiveEditor'), icon: 'Cloud' }] : []),
                    ...(hasProfileFeature('tradingAgent') ? [{ id: 'tradingAgent', rep: null, label: safeT('menuTradingAgent', 'Trading Agent (KI)'), icon: 'TrendingUp' }] : []),
                    ...(hasProfileFeature('aiCopilot') ? [{ id: 'ai', rep: null, label: safeT('menuAiAssistant', 'KI-Assistent (Copilot)'), icon: 'Cpu' }] : []),
                    ...(hasProfileFeature('dataView') ? [{ id: 'datensicht', rep: null, label: safeT('viewData', 'Datensicht (JSON)'), icon: 'Code' }] : [])
                  ].map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setViewMode(item.id);
                        handleSelectReport(item.rep);
                        handleSelectNode(null);
                        onClose();
                      }}
                      className={`fb-touch-btn w-full flex items-center justify-between p-2.5 rounded-xl font-bold text-xs transition-colors cursor-pointer ${
                        viewMode === item.id
                          ? 'bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                          : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon name={item.icon} size={15} />
                        <span>{item.label}</span>
                      </div>
                      {viewMode === item.id && <Icon name="CheckCircle" size={14} className="text-indigo-500" />}
                    </button>
                  ))}
                </>
              )}

              <hr className="border-gray-200 dark:border-slate-800 my-2" />

              <div className={`grid ${hasProfileFeature('runningBar') ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5`}>
                {hasProfileFeature('runningBar') && (
                  <button
                    type="button"
                    onClick={toggleRunningBar}
                    className={`flex items-center justify-center gap-1.5 p-2 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                      showRunningBar
                        ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-gray-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon name="Activity" size={13} />
                    <span className="truncate">{safeT('menuRunningBar', 'Börsen-Laufband')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  className={`flex items-center justify-center gap-1.5 p-2 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                    isPrivacyMode
                      ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : 'bg-gray-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                  }`}
                >
                  <Icon name={isPrivacyMode ? "Lock" : "Eye"} size={13} />
                  <span className="truncate">{safeT('menuPrivacyShort', 'Diskret-Modus')}</span>
                </button>
              </div>

              {/* 1-Tap Darstellungsmodus-Wechsler (Auto / Kacheln / Desktop) */}
              {typeof onChangePlatformUiMode === 'function' && (
                <>
                  <hr className="border-gray-200 dark:border-slate-800 my-2" />
                  <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                    {safeT('platformUiModeShortLabel', 'Darstellungsmodus')}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'auto', label: safeT('platformModeAutoShort', 'Auto') },
                      { id: 'tiles', label: safeT('platformModeTilesShort', 'Kacheln') },
                      { id: 'desktop', label: safeT('platformModeDesktopShort', 'Desktop') }
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onChangePlatformUiMode(m.id);
                          onClose();
                        }}
                        className={`py-1.5 px-1 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                          currentUiMode === m.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <hr className="border-gray-200 dark:border-slate-800 my-2" />

              <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                {safeT('labelLanguageSelect', 'Sprache / Language')}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {['de', 'en', 'fr', 'it'].map(l => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => handleSetLang(l)}
                    className={`py-1.5 rounded-lg font-bold text-[11px] uppercase border cursor-pointer ${
                      lang === l
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <hr className="border-gray-200 dark:border-slate-800 my-2" />

              <button
                type="button"
                onClick={() => { onClose(); setModalObj({ type: 'manageRecurring' }); }}
                className="w-full flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Icon name="RefreshCw" size={15} className="text-emerald-500" />
                  <span>{safeT('menuRecurringBookings', 'Automatische Buchungen')}</span>
                </div>
                {(data?.recurringBookings || []).filter(r => r.active !== false).length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono">
                    {(data?.recurringBookings || []).filter(r => r.active !== false).length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => { onClose(); setModalObj({ type: 'settings' }); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Settings" size={15} className="text-slate-500" />
                <span>{safeT('fileSettings', 'Einstellungen')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); setModalObj({ type: 'help' }); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Info" size={15} className="text-blue-500" />
                <span>{safeT('helpManual', 'Benutzerhandbuch')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); setOnboardingManualReopen(true); setIsOnboardingOpen(true); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="SlidersHorizontal" size={15} className="text-blue-500" />
                <span>{safeT('menuOnboardingWizard', 'Einrichtungsassistent')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); setModalObj({ type: 'securityHealth' }); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="ShieldCheck" size={15} className="text-emerald-500" />
                <span>{safeT('menuSecurityHealth', 'Sicherheits- & Daten-Check')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); setModalObj({ type: 'about' }); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Star" size={15} className="text-amber-500" />
                <span>{safeT('helpAbout', 'Über FinBundle')}</span>
              </button>
            </div>
          )}

          {mobileMenuSection === 'file' && (
            <div className="space-y-1.5">
              <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                {safeT('labelProjectManagement', 'Projektverwaltung')}
              </div>
              <button
                type="button"
                onClick={() => { onClose(); handleNewProject(); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="FilePlus" size={15} className="text-blue-500" />
                <span>{safeT('fileNew', 'Neu (Leeres Projekt)')}</span>
              </button>

              <label className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer relative">
                <Icon name="FolderOpen" size={15} className="text-amber-500" />
                <span>{safeT('fileOpen', 'Projekt öffnen (.json / .zip)')}</span>
                <input type="file" accept={activePlatform?.isAndroid ? "*/*" : ".json,.zip,application/json,application/zip,application/x-zip-compressed"} className="sr-only" onChange={(e) => { handleOpenProject(e); onClose(); }} />
              </label>

              <button
                type="button"
                onClick={() => { onClose(); handleSaveProject(false); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-blue-600 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                <Icon name="Save" size={15} />
                <span>{safeT('fileSave', 'Speichern')}</span>
              </button>

              <button
                type="button"
                onClick={() => { onClose(); handleSaveProject(true); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Copy" size={15} className="text-indigo-500" />
                <span>{safeT('fileSaveAs', 'Speichern unter...')}</span>
              </button>

              <hr className="border-gray-200 dark:border-slate-800 my-2" />

              <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                {safeT('fileImport', 'Importieren')}
              </div>
              <button
                type="button"
                onClick={() => { onClose(); setModalObj({ type: 'csvImport' }); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="List" size={15} className="text-emerald-500" />
                <span>{safeT('fileImportStandard', 'Buchungen (CSV Wizard)')}</span>
              </button>

              {hasProfileFeature('parqetImport') && (
                <label className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer">
                  <Icon name="TrendingUp" size={15} className="text-purple-500" />
                  <span>{safeT('fileImportParqet', 'Parqet CSV importieren')}</span>
                  <input type="file" accept=".csv" className="hidden" onChange={(e) => { onClose(); handleImportParqetCSV(e); }} />
                </label>
              )}

              {hasProfileFeature('aiPdfScanner') && (
                <button
                  type="button"
                  onClick={() => { onClose(); setModalObj({ type: 'pdfImport' }); }}
                  className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
                >
                  <Icon name="FileText" size={15} className="text-rose-500" />
                  <span>{safeT('fileImportPdfKI', 'PDF Rechnung scannen (KI)')}</span>
                </button>
              )}

              <hr className="border-gray-200 dark:border-slate-800 my-2" />

              <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                {safeT('fileExportTitle', 'Exportieren & Drucken')}
              </div>
              <button
                type="button"
                onClick={() => { onClose(); handleExportCSV(); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="List" size={15} className="text-blue-500" />
                <span>{safeT('fileExportCsv', 'Buchungen als CSV')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); handleExportPDF(); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="FileText" size={15} className="text-rose-500" />
                <span>{safeT('filePrintPdf', 'Aktueller Report als PDF')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  showToast(safeT('msgExportFullPdfStarted', "Generiere Gesamtreport im Hintergrund..."), "info");
                  window.dispatchEvent(new Event('triggerFullPdfBatch'));
                }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Layers" size={15} className="text-indigo-500" />
                <span>{safeT('fileExportFullPdf', 'Gesamtreport als PDF')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); handleExportExcel(); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="FileExcel" size={15} className="text-emerald-600" />
                <span>{safeT('fileExportExcel', 'Als Excel (.xlsx) exportieren')}</span>
              </button>
              <button
                type="button"
                onClick={() => { onClose(); handlePrint(); }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Printer" size={15} className="text-slate-500" />
                <span>{safeT('filePrint', 'Drucken')}</span>
              </button>
            </div>
          )}

          {mobileMenuSection === 'reports' && (
            <div className="space-y-3">
              {reportCategories.map((group, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="text-[9px] font-black uppercase tracking-wider text-gray-400 px-1.5">
                    {group.title}
                  </div>
                  {group.items.map(rep => (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setViewMode('vermoegen');
                        handleSelectNode(null);
                        handleSelectReport(rep.id);
                      }}
                      className={`w-full flex items-center justify-between p-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        activeReport === rep.id && viewMode === 'vermoegen'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon name={rep.icon} size={14} />
                        <span>{rep.label}</span>
                      </div>
                      <Icon name="ChevronRight" size={13} className="opacity-60" />
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {mobileMenuSection === 'plugins' && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setViewMode('ai');
                  handleSelectNode(null);
                  handleSelectReport(null);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-blue-600 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                <Icon name="PlusCircle" size={15} />
                <span>{safeT('menuNewPluginCopilot', 'Neues Plugin (AI Copilot)...')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('managePlugins');
                  handleSelectNode(null);
                  handleSelectReport(null);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                <Icon name="Settings" size={15} />
                <span>{safeT('menuManagePlugins', 'Plugins verwalten...')}</span>
              </button>

              <hr className="border-gray-200 dark:border-slate-800 my-2" />

              {plugins.length === 0 ? (
                <div className="p-4 text-center text-xs text-gray-400 italic">
                  {safeT('menuNoPluginsPresent', 'Keine Plugins vorhanden')}
                </div>
              ) : (
                plugins.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setViewMode('plugin');
                      handleSelectReport(p.id);
                      handleSelectNode(null);
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                      viewMode === 'plugin' && activeReport === p.id
                        ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 border border-blue-200'
                        : 'bg-gray-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Icon name="Sparkles" size={14} className="text-amber-500 shrink-0" />
                      <span className="truncate">{p.title || p.name}</span>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-200 dark:bg-slate-700 text-gray-600 dark:text-gray-300 shrink-0 ml-2">
                      {p.category || safeT('catGeneral', 'Allgemein')}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="p-2.5 bg-gray-50 dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 flex justify-between items-center text-[10px] text-gray-400">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
            {safeT('labelAutoSave', 'Auto-Save')}: {lastModTime}
          </span>
          <span>v1.0.0 RC17</span>
        </div>
      </div>
    </div>
  );
};

// 3. MATERIAL-3 ANDROID BOTTOM SHEET FÜR REPORTS & ANALYSEN (im einheitlichen Design-Stil des Hauptmenüs)
const REPORT_CARD_META = {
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

const MobileReportsSheet = ({
  visible = false,
  isOpen = false,
  onClose,
  reportCategories = [],
  activeReport,
  viewMode,
  setViewMode,
  handleSelectNode,
  handleSelectReport,
  safeT
}) => {
  const [selectedGroupIdx, setSelectedGroupIdx] = React.useState('ALL');
  const [reportQuery, setReportQuery] = React.useState('');

  if (!visible || !isOpen) return null;

  // 'accountsHub' ist der eigene Konten-Tab in der Bottom-Nav und gehört nicht doppelt in die Reports-Auswahl
  const cleanGroups = (reportCategories || [])
    .map((group, idx) => ({
      idx,
      title: group.title,
      items: (group.items || []).filter(r => r && r.id !== 'accountsHub')
    }))
    .filter(g => g.items.length > 0);

  const totalReportsCount = cleanGroups.reduce((s, g) => s + g.items.length, 0);
  const q = reportQuery.trim().toLowerCase();

  const visibleGroups = cleanGroups
    .filter(g => selectedGroupIdx === 'ALL' || selectedGroupIdx === g.idx)
    .map(g => ({
      ...g,
      items: q
        ? g.items.filter(rep => {
            const meta = REPORT_CARD_META[rep.id];
            const sub = meta ? safeT(meta.subKey, meta.subFb) : '';
            return `${rep.label} ${sub}`.toLowerCase().includes(q);
          })
        : g.items
    }))
    .filter(g => g.items.length > 0);

  const shortTabLabels = [
    safeT('repTabStockShort', 'Bestand'),
    safeT('repTabFlowShort', 'Bewegung'),
    safeT('repTabFutureShort', 'Zukunft')
  ];

  return (
    <div className="fixed inset-0 z-[205] flex items-center justify-center p-2 sm:p-4">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        data-android-sheet="true"
        className="relative bg-white dark:bg-slate-900 rounded-2xl max-h-[88vh] flex flex-col z-10 shadow-2xl border border-slate-200 dark:border-slate-700/90 overflow-hidden w-full max-w-[96vw] lg:max-w-5xl mx-auto"
      >
        <div className="px-4 py-3 bg-gray-50/95 dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Icon name="PieChart" size={17} />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">
                {safeT('menuReports', 'Reports & Analysen')}
              </h3>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                {totalReportsCount} {safeT('menuReports', 'Reports')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0 transition-colors"
            title={safeT('btnClose', 'Schliessen')}
          >
            <Icon name="X" size={15} />
          </button>
        </div>

        {/* Segmentierte Kategorie-Tabs + Schnellsuche */}
        <div className="px-3.5 py-2.5 bg-gray-50 dark:bg-slate-800/50 border-b border-gray-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <div className="flex items-center bg-white dark:bg-slate-900 p-1 rounded-xl border border-gray-200 dark:border-slate-700 gap-1 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedGroupIdx('ALL')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                selectedGroupIdx === 'ALL'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {safeT('filterCategoryAll', 'Alle')} ({totalReportsCount})
            </button>
            {cleanGroups.map((g, gi) => (
              <button
                key={g.idx}
                type="button"
                onClick={() => setSelectedGroupIdx(g.idx)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  selectedGroupIdx === g.idx
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {shortTabLabels[gi] || g.title} ({g.items.length})
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Icon name="Search" size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={reportQuery}
              onChange={e => setReportQuery(e.target.value)}
              placeholder={safeT('repSearchPlaceholder', 'Report suchen...')}
              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
            />
            {reportQuery && (
              <button
                type="button"
                onClick={() => setReportQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <Icon name="X" size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Material-3 Report-Kacheln */}
        <div className="p-3.5 overflow-y-auto space-y-4 finspa-scrollbar pb-6 fb-bottom-nav-safe">
          {visibleGroups.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {safeT('noEntries', 'Keine Einträge gefunden.')}
            </div>
          ) : visibleGroups.map((group) => (
            <div key={group.idx} className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1 flex items-center justify-between">
                <span>{group.title}</span>
                <span className="font-mono text-[10px]">{group.items.length}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {group.items.map(rep => {
                  const isActiveRep = activeReport === rep.id && viewMode === 'vermoegen';
                  const meta = REPORT_CARD_META[rep.id] || { subKey: '', subFb: '', tint: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' };
                  const subText = meta.subKey ? safeT(meta.subKey, meta.subFb) : '';

                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setViewMode('vermoegen');
                        handleSelectNode(null);
                        handleSelectReport(rep.id);
                      }}
                      className={`fb-android-tile flex items-center justify-between gap-2.5 p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                        isActiveRep
                          ? 'bg-blue-50 dark:bg-blue-900/35 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-200 shadow-xs'
                          : 'bg-gray-50/80 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border-gray-200/80 dark:border-slate-700/80 hover:border-blue-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isActiveRep
                            ? 'bg-blue-600 text-white shadow-xs'
                            : meta.tint
                        }`}>
                          <Icon name={rep.icon} size={16} className={isActiveRep ? 'text-white' : ''} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-[13px] font-bold leading-snug truncate">
                            {rep.label}
                          </div>
                          {subText && (
                            <div className={`text-[10.5px] truncate mt-0.5 ${isActiveRep ? 'text-blue-600/85 dark:text-blue-300/85' : 'text-slate-500 dark:text-slate-400'}`}>
                              {subText}
                            </div>
                          )}
                        </div>
                      </div>
                      {isActiveRep ? (
                        <Icon name="CheckCircle" size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
                      ) : (
                        <Icon name="ChevronRight" size={14} className="text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 4. MATERIAL-3 ANDROID BOTTOM NAVIGATION BAR (KACHEL-HUB ALS FESTER PRIMÄR-TAB)
const MobileBottomNav = ({
  visible = false,
  viewMode,
  setViewMode,
  activeReport,
  selectedNode,
  isTreeVisible,
  setIsTreeVisible,
  isMobileReportsOpen,
  setIsMobileReportsOpen,
  activePlatform,
  defaultHomeReport,
  handleSelectNode,
  handleSelectReport,
  hasProfileFeature,
  safeT
}) => {
  if (!visible) return null;
  const isHubReport = activeReport === 'accountsHub' || activeReport === 'bookkeeperHome';
  const isTileHub = Boolean(activePlatform?.preferTileHub);
  const isTreeTab = isTreeVisible;
  const isAccountsTab = viewMode === 'vermoegen' && !isTreeVisible && !isMobileReportsOpen && (isHubReport || Boolean(selectedNode) || !activeReport);
  const isBudgetTab = viewMode === 'budget' && !isTreeVisible;
  const isReportsTab = isMobileReportsOpen || (viewMode === 'vermoegen' && Boolean(activeReport) && !isHubReport && !selectedNode);
  const isMarketsTab = (viewMode === 'liveEditor' || viewMode === 'tradingAgent') && !isTreeVisible;
  const isAiTab = viewMode === 'ai' && !isTreeVisible;

  const pillCls = (active) => active
    ? 'px-3.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 transition-colors'
    : 'px-3.5 py-0.5 rounded-full text-slate-500 dark:text-slate-400 transition-colors';

  return (
    <div className="print-hide fb-bottom-nav-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 flex justify-around items-center min-h-14 px-1.5 shrink-0 z-50 select-none shadow-[0_-2px_10px_rgba(15,23,42,0.05)]">
      <button
        type="button"
        onClick={() => {
          setViewMode('vermoegen');
          handleSelectNode(null);
          handleSelectReport(isTileHub ? 'accountsHub' : defaultHomeReport);
          setIsTreeVisible(false);
          setIsMobileReportsOpen(false);
        }}
        className="flex flex-col items-center justify-center flex-1 h-14 gap-1 cursor-pointer"
      >
        <span className={pillCls(isAccountsTab)}><Icon name={isTileHub ? 'LayoutGrid' : 'Wallet'} size={16} /></span>
        <span className={`text-[10px] tracking-tight leading-none ${isAccountsTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('tileHubTabAccounts', 'Konten')}</span>
      </button>

      {!isTileHub ? (
        <button
          type="button"
          onClick={() => setIsTreeVisible(!isTreeVisible)}
          className="flex flex-col items-center justify-center flex-1 h-14 gap-1 cursor-pointer"
        >
          <span className={pillCls(isTreeTab)}><Icon name="FolderOpen" size={16} /></span>
          <span className={`text-[10px] tracking-tight leading-none ${isTreeTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('tree', 'Strukturbaum')}</span>
        </button>
      ) : (hasProfileFeature('tradingAgent') || hasProfileFeature('liveEditor')) && (
        <button
          type="button"
          onClick={() => {
            setViewMode(hasProfileFeature('tradingAgent') ? 'tradingAgent' : 'liveEditor');
            handleSelectReport(null);
            handleSelectNode(null);
            setIsTreeVisible(false);
            setIsMobileReportsOpen(false);
          }}
          className="flex flex-col items-center justify-center flex-1 h-14 gap-1 cursor-pointer"
        >
          <span className={pillCls(isMarketsTab)}><Icon name="TrendingUp" size={16} /></span>
          <span className={`text-[10px] tracking-tight leading-none ${isMarketsTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('navTabMarkets', 'Märkte')}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setViewMode('budget');
          handleSelectReport(null);
          handleSelectNode(null);
          setIsTreeVisible(false);
        }}
        className="flex flex-col items-center justify-center flex-1 h-12 gap-0.5 cursor-pointer"
      >
        <span className={pillCls(isBudgetTab)}><Icon name="DollarSign" size={15} /></span>
        <span className={`text-[9.5px] tracking-tight leading-none ${isBudgetTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('menuBudget', 'Budget')}</span>
      </button>

      <button
        type="button"
        onClick={() => setIsMobileReportsOpen(true)}
        className="flex flex-col items-center justify-center flex-1 h-12 gap-0.5 cursor-pointer"
      >
        <span className={pillCls(isReportsTab)}><Icon name="PieChart" size={15} /></span>
        <span className={`text-[9.5px] tracking-tight leading-none ${isReportsTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('menuReports', 'Reports')}</span>
      </button>

      {hasProfileFeature('aiCopilot') && (
        <button
          type="button"
          onClick={() => {
            setViewMode('ai');
            handleSelectReport(null);
            handleSelectNode(null);
            setIsTreeVisible(false);
          }}
          className="flex flex-col items-center justify-center flex-1 h-12 gap-0.5 cursor-pointer"
        >
          <span className={pillCls(isAiTab)}><Icon name="Sparkles" size={15} /></span>
          <span className={`text-[9.5px] tracking-tight leading-none ${isAiTab ? 'text-blue-700 dark:text-blue-300 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>{safeT('flyInCopilotFooter', 'Copilot')}</span>
        </button>
      )}
    </div>
  );
};

const PlatformShell = {
  MobileTopBar,
  MobileMenuDrawer,
  MobileReportsSheet,
  MobileBottomNav
};

if (typeof window !== 'undefined') {
  window.FinBundlePlatformShell = PlatformShell;
}

module.exports = PlatformShell;
