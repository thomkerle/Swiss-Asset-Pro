/**
 * @file WorkspaceHeader.jsx
 * @description Kompakter RC16-Header & Navigationsrahmen für API LiveEditor, Trading Agent und KI-Copilot.
 * - Desktop & breites Tablet: Vollständige Kopfzeile + Modul-Wechsler + Sub-Tabs & Controls inline.
 * - Android Phone & schmales Tablet (useMobileShell):
 *   * Keine doppelten '← Konten'-Buttons (steht bereits in MobileTopBar & BottomNav).
 *   * Kompakte 1-zeilige Titel- & Modul-Leiste (Icon + Titel + schlanker Modul-Wechsler).
 *   * Sub-Tabs + ein-/ausklappbarer 'Optionen ▾'-Toggle für Modell/Parameter auf < sm (spart >110px Höhe!).
 */

const React = require('react');
const { useState } = React;

const loadWhDep = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const rawWhIcon = loadWhDep('components/Icons.jsx', './Icons.jsx');
const Icon = (typeof rawWhIcon === 'function' ? rawWhIcon : rawWhIcon?.default) || (({ name, size = 16 }) => <span style={{ fontSize: size }}>[{name}]</span>);

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const WorkspaceHeader = ({
  data,
  activeView = 'liveEditor', // 'liveEditor' | 'tradingAgent' | 'ai'
  iconName = 'Cloud',
  logoNode = null,
  accentTitle = '',
  badge = '',
  subtitle = '',
  isTreeVisible,
  setIsTreeVisible,
  setViewMode,
  setActiveReport,
  setSelectedNode,
  setModalObj,
  tabs = [], // [{ id, label, icon, active, onClick }]
  controls = null,
  t
}) => {
  const [showMobileControls, setShowMobileControls] = useState(false);

  const effProfile = (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
  const effPlatform = (typeof window !== 'undefined' && window.__finbundleActivePlatform) || null;
  const profReg = (typeof window !== 'undefined' && window.FinBundleProfiles) || null;

  const hasFeat = (key, fallbackBool) => {
    if (effProfile && profReg?.isFeatureEnabled) return profReg.isFeatureEnabled(effProfile, key);
    if (effProfile?.features && Object.prototype.hasOwnProperty.call(effProfile.features, key)) {
      return Boolean(effProfile.features[key]);
    }
    return fallbackBool;
  };

  const showLiveEditor = hasFeat('liveEditor', true);
  const showTradingAgent = hasFeat('tradingAgent', Boolean(data?.settings?.tradingAgentEnabled));
  const showCopilot = hasFeat('aiCopilot', data?.settings?.aiEnabled !== false);
  const isTileHubMode = Boolean(effPlatform?.preferTileHub);
  const isMobileShell = Boolean(effPlatform?.useMobileShell);

  const navItems = [
    { id: 'liveEditor', label: safeT(t, 'wsNavLiveEditor', 'API LiveEditor'), shortLabel: 'LiveEditor', icon: 'Cloud', visible: showLiveEditor },
    { id: 'tradingAgent', label: safeT(t, 'wsNavTradingAgent', 'Trading Agent'), shortLabel: 'Trading', icon: 'TrendingUp', visible: showTradingAgent },
    { id: 'ai', label: safeT(t, 'wsNavCopilot', 'KI-Copilot'), shortLabel: 'Copilot', icon: 'Cpu', visible: showCopilot }
  ].filter(item => item.visible);

  // Auf Mobile-Shell (wo Copilot bereits einen eigenen BottomNav-Tab hat) im Märkte-Bereich nur LiveEditor <-> Trading kompakt umschalten
  const mobileSwitchItems = isMobileShell
    ? (activeView === 'ai' ? [] : navItems.filter(i => i.id !== 'ai'))
    : navItems;

  const handleSwitchView = (targetView) => {
    if (targetView === activeView || typeof setViewMode !== 'function') return;
    if (typeof setActiveReport === 'function') setActiveReport(null);
    if (typeof setSelectedNode === 'function') setSelectedNode(null);
    setViewMode(targetView);
  };

  const containerAlignCls = isTileHubMode ? 'max-w-6xl mx-auto w-full' : 'w-full';

  return (
    <header className="print-hide shrink-0 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 shadow-xs z-20">
      {/* Zeile 1: Symmetrische Titel- & Modul-Leiste (im Kachelmodus übernimmt LocationTrailBar die Konten-/Modul-Navigation!) */}
      <div className={`${containerAlignCls} px-3 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          {(!isTileHubMode && typeof setIsTreeVisible === 'function') && (
            <button
              type="button"
              onClick={() => setIsTreeVisible(!isTreeVisible)}
              className="w-8 h-8 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title={isTreeVisible ? safeT(t, 'titleHideTree', 'Strukturbaum ausblenden') : safeT(t, 'titleShowTree', 'Strukturbaum einblenden')}
              aria-label={isTreeVisible ? safeT(t, 'titleHideTree', 'Strukturbaum ausblenden') : safeT(t, 'titleShowTree', 'Strukturbaum einblenden')}
            >
              <Icon name={isTreeVisible ? 'ChevronLeft' : 'ChevronRight'} size={15} />
            </button>
          )}

          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs p-1.5 shrink-0">
            {logoNode ? logoNode : <Icon name={iconName} size={17} className="text-white" />}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                <span className="hidden sm:inline">FinBundle </span>
                <span className="text-blue-600 dark:text-blue-400">{accentTitle}</span>
              </h1>
              {badge && (
                <span className="hidden md:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shrink-0">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate max-w-2xl hidden lg:block">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {typeof setViewMode === 'function' && mobileSwitchItems.length > 1 && (
            <nav
              aria-label="Workspace Navigation"
              className={`${isTileHubMode && !isMobileShell ? 'flex lg:hidden' : 'flex'} items-center bg-gray-100 dark:bg-slate-800 p-0.5 rounded-xl border border-gray-200 dark:border-slate-700 text-[11px] font-bold gap-0.5`}
            >
              {mobileSwitchItems.map(item => {
                const isAct = item.id === activeView;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSwitchView(item.id)}
                    className={`px-2 sm:px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isAct
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    <Icon name={item.icon} size={13} className={isAct ? 'text-white' : ''} />
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {typeof setModalObj === 'function' && (
            <button
              type="button"
              onClick={() => setModalObj({ type: 'settings' })}
              className="w-8 h-8 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title={safeT(t, 'fileSettings', 'Einstellungen')}
            >
              <Icon name="Settings" size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Zeile 2: Sub-Tabs (einzeilig scrollbar) + auf Mobile einklappbare Steuerungsleiste */}
      {(tabs.length > 0 || controls) && (
        <div className="bg-gray-50/80 dark:bg-slate-900/60 border-t border-gray-100 dark:border-slate-800/80">
          <div className={`${containerAlignCls} px-3 sm:px-5 py-1.5 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
              {tabs.length > 0 && (
                <div className="flex items-center bg-gray-100 dark:bg-slate-800 p-0.5 rounded-xl border border-gray-200 dark:border-slate-700 text-[11px] sm:text-xs font-bold gap-0.5 shrink-0">
                  {tabs.map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={tab.onClick}
                      className={`px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        tab.active
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      {tab.icon && <Icon name={tab.icon} size={13} className={tab.active ? 'text-white' : ''} />}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Auf schmalen Phones (< md): kompakter Optionen-Toggle statt mehrzeiliger Steuerungs-Wand */}
            {controls && (
              <>
                <div className="hidden md:flex flex-wrap items-center gap-2 shrink-0">
                  {controls}
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileControls(v => !v)}
                  className={`md:hidden px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                    showMobileControls
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon name="Sliders" size={12} className={showMobileControls ? 'text-white' : ''} />
                  <span>{safeT(t, 'btnOptionsShort', 'Optionen')}</span>
                  <Icon name={showMobileControls ? 'ChevronUp' : 'ChevronDown'} size={11} className={showMobileControls ? 'text-white' : ''} />
                </button>
              </>
            )}
          </div>

          {controls && showMobileControls && (
            <div className="md:hidden pt-2 border-t border-gray-200/70 dark:border-slate-800 flex flex-wrap items-center gap-2">
              {controls}
            </div>
          )}
          </div>
        </div>
      )}
    </header>
  );
};

module.exports = WorkspaceHeader;
