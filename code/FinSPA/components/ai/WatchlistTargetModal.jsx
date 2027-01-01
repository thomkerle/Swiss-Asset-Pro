/**
 * @file WatchlistTargetModal.jsx
 * @description Ausgelagerter Ziel-Auswahldialog (Bank & Kategorie im Strukturbaum)
 * beim Übernehmen von Trading-Agent- oder Watchlist-Titeln (RC10).
 */

const React = require('react');

const loadMod = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const Icon = loadMod('components/Icons.jsx', '../Icons.jsx') || (() => null);

// Sammelt alle Kategorien (auch verschachtelte) innerhalb einer Bank für die freie Watchlist-Zielwahl
const collectCategoriesInBank = (bankNode) => {
  const list = [];
  const walk = (nodes, prefix = '') => {
    (nodes || []).forEach(n => {
      if (!n || n.isArchived) return;
      if (n.type === 'category') {
        const label = prefix ? `${prefix} › ${n.name}` : n.name;
        list.push({ id: n.id, name: n.name, label });
        if (n.children) walk(n.children, label);
      }
    });
  };
  walk(bankNode?.children || [], '');
  return list;
};

const findCategoryByIdRecursive = (nodes, catId) => {
  for (const n of (nodes || [])) {
    if (n.type === 'category' && n.id === catId) return n;
    if (n.children) {
      const found = findCategoryByIdRecursive(n.children, catId);
      if (found) return found;
    }
  }
  return null;
};

const WatchlistTargetModal = ({ watchlistPicker, setWatchlistPicker, banks, onConfirm, L }) => {
  if (!watchlistPicker) return null;

  const activeBanks = (banks || []).filter(b => b && !b.isArchived);
  const selBank = activeBanks.find(b => b.id === watchlistPicker.bankId) || activeBanks[0] || null;
  const bankCats = selBank ? collectCategoriesInBank(selBank) : [];
  const isCreatingNewCat = watchlistPicker.categoryId === '__NEW__' || bankCats.length === 0;

  const isAndroidSheet = Boolean(
    typeof window !== 'undefined' &&
    (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
  );

  const pickerNode = (
    <div
      className={`fixed inset-0 bg-slate-950/65 backdrop-blur-xs flex z-[215] ${isAndroidSheet ? 'items-end justify-center p-0' : 'items-center justify-center p-4 animate-fade-in'}`}
      onClick={() => setWatchlistPicker(null)}
    >
      <div
        data-android-sheet={isAndroidSheet ? 'true' : undefined}
        className={`bg-white dark:bg-slate-900 shadow-2xl w-full overflow-hidden flex flex-col ${
          isAndroidSheet
            ? 'max-w-lg rounded-t-3xl border-t border-slate-700/60 max-h-[88vh]'
            : 'max-w-md rounded-2xl border border-gray-200 dark:border-slate-700'
        }`}
        onClick={e => e.stopPropagation()}
      >
        <div className={isAndroidSheet
          ? 'bg-slate-900 text-white px-4 pt-2.5 pb-3 border-b border-slate-800 shrink-0'
          : 'flex justify-between items-center px-4 py-3.5 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 shrink-0'
        }>
          {isAndroidSheet && (
            <div className="flex justify-center mb-2">
              <span className="w-10 h-1 rounded-full bg-slate-600/80" />
            </div>
          )}
          <div className="flex justify-between items-center gap-2.5 w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={isAndroidSheet
                ? 'w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0'
                : 'p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 shrink-0'
              }>
                <Icon name="FolderPlus" size={16} className={isAndroidSheet ? 'text-white' : ''} />
              </div>
              <div className="min-w-0">
                <h3 className={`font-extrabold text-sm truncate ${isAndroidSheet ? 'text-white' : 'text-slate-900 dark:text-white'}`}>{L.pickerTitle}</h3>
                <p className={`text-[10.5px] truncate mt-0.5 ${isAndroidSheet ? 'text-sky-300/90' : 'text-gray-500 dark:text-gray-400'}`}>
                  {watchlistPicker.rec.assetName || watchlistPicker.rec.name || watchlistPicker.rec.ticker}
                  {watchlistPicker.rec.ticker ? ` (${watchlistPicker.rec.ticker})` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWatchlistPicker(null)}
              className={isAndroidSheet
                ? 'w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors'
                : 'p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0'
              }
            >
              <Icon name="X" size={isAndroidSheet ? 15 : 16} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{L.pickerDesc}</p>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
              {L.pickerBankLabel}
            </label>
            <select
              value={selBank?.id || ''}
              onChange={e => {
                const nextBankId = e.target.value;
                const nextBank = activeBanks.find(b => b.id === nextBankId);
                const nextCats = nextBank ? collectCategoriesInBank(nextBank) : [];
                const prefCat = nextCats.find(c => /watch|aktie|stock|depot|wertschr/i.test(c.name || '')) || nextCats[0];
                setWatchlistPicker(prev => ({
                  ...prev,
                  bankId: nextBankId,
                  categoryId: prefCat ? prefCat.id : '__NEW__'
                }));
              }}
              className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-blue-500"
            >
              {activeBanks.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
              {L.pickerCatLabel}
            </label>
            <select
              value={isCreatingNewCat ? '__NEW__' : watchlistPicker.categoryId}
              onChange={e => setWatchlistPicker(prev => ({ ...prev, categoryId: e.target.value }))}
              className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-blue-500"
            >
              {bankCats.map(c => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
              <option value="__NEW__">{L.pickerNewCatOption}</option>
            </select>
          </div>

          {isCreatingNewCat && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                {L.pickerNewCatLabel}
              </label>
              <input
                type="text"
                value={watchlistPicker.newCategoryName || ''}
                onChange={e => setWatchlistPicker(prev => ({ ...prev, newCategoryName: e.target.value }))}
                placeholder={L.pickerNewCatPlaceholder}
                className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
        </div>

        <div className="fb-sheet-footer px-4 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setWatchlistPicker(null)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {L.pickerCancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${isAndroidSheet ? 'flex-1' : ''}`}
          >
            <Icon name="Check" size={14} className="text-white" />
            <span>{watchlistPicker.openBookingAfter ? L.pickerConfirmBook : L.pickerConfirmWatchlist}</span>
          </button>
        </div>
      </div>
    </div>
  );

  try {
    const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
    if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
      return rDom.createPortal(pickerNode, document.body);
    }
  } catch (e) {}
  return pickerNode;
};

WatchlistTargetModal.collectCategoriesInBank = collectCategoriesInBank;
WatchlistTargetModal.findCategoryByIdRecursive = findCategoryByIdRecursive;

module.exports = WatchlistTargetModal;
