/**
 * @file WorkspaceHeader.jsx
 * @description Einheitlicher, gradientfreier RC14-Header & Navigationsrahmen
 * für API LiveEditor, Trading Agent und KI-Copilot.
 * Bietet identische Baum-Umschaltung, Titel-/Badge-Struktur, direkten Modul-Wechsler,
 * schnellen Einstellungszugriff und eine einheitliche Sub-Tab-/Steuerungszeile.
 */

const React = require('react');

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
  const showTradingAgent = Boolean(data?.settings?.tradingAgentEnabled);
  const showCopilot = data?.settings?.aiEnabled !== false;

  const navItems = [
    { id: 'liveEditor', label: safeT(t, 'wsNavLiveEditor', 'API LiveEditor'), icon: 'Cloud', visible: true },
    { id: 'tradingAgent', label: safeT(t, 'wsNavTradingAgent', 'Trading Agent'), icon: 'TrendingUp', visible: showTradingAgent },
    { id: 'ai', label: safeT(t, 'wsNavCopilot', 'KI-Copilot'), icon: 'Cpu', visible: showCopilot }
  ].filter(item => item.visible);

  const handleSwitchView = (targetView) => {
    if (targetView === activeView || typeof setViewMode !== 'function') return;
    if (typeof setActiveReport === 'function') setActiveReport(null);
    if (typeof setSelectedNode === 'function') setSelectedNode(null);
    setViewMode(targetView);
  };

  return (
    <header className="print-hide shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-gray-200 dark:border-slate-800 shadow-xs z-20">
      {/* Zeile 1: TreeView-Toggle, App-Icon, Titel/Badge, einheitlicher Modul-Wechsler & Einstellungen */}
      <div className="px-4 sm:px-6 py-3 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {typeof setIsTreeVisible === 'function' && (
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

          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm p-1.5 shrink-0">
            {logoNode ? logoNode : <Icon name={iconName} size={19} />}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-none truncate">
                FinBundle <span className="text-blue-600 dark:text-blue-400">{accentTitle}</span>
              </h1>
              {badge && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shrink-0">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate max-w-2xl">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {typeof setViewMode === 'function' && navItems.length > 1 && (
            <nav
              aria-label="Workspace Navigation"
              className="flex items-center bg-gray-100 dark:bg-slate-800 p-1 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold gap-0.5"
            >
              {navItems.map(item => {
                const isAct = item.id === activeView;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSwitchView(item.id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isAct
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    <Icon name={item.icon} size={13} />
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
              className="p-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
              title={safeT(t, 'fileSettings', 'Einstellungen')}
            >
              <Icon name="Settings" size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Zeile 2: Einheitliche Sub-Tab- & Steuerungsleiste */}
      {(tabs.length > 0 || controls) && (
        <div className="px-4 sm:px-6 py-2 bg-gray-50/80 dark:bg-slate-900/60 border-t border-gray-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {tabs.length > 0 && (
              <div className="flex flex-wrap items-center bg-gray-100 dark:bg-slate-800 p-1 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold gap-0.5">
                {tabs.map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={tab.onClick}
                    className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      tab.active
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-gray-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    {tab.icon && <Icon name={tab.icon} size={13} />}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {controls && (
            <div className="flex flex-wrap items-center gap-2">
              {controls}
            </div>
          )}
        </div>
      )}
    </header>
  );
};

module.exports = WorkspaceHeader;
