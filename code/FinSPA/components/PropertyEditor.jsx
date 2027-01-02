const React = require('react');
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

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const DataEngine = safeRequire('../data/DataEngine.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules && window.__FinSPAModules['data/DataEngine.jsx']?.exports) || {};
const LogoService = safeRequire('../api/LogoService.js') || safeRequire('../../api/LogoService.js') || (typeof window !== 'undefined' && window.LogoService) || null;
const AssetLogo = safeRequire('./AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;
const RecurringBookingEngine = safeRequire('./RecurringBookingEngine.js') || (typeof window !== 'undefined' && window.RecurringBookingEngine) || {};
const BankTradingProfileCard = safeRequire('./BankTradingProfileCard.jsx') || (() => null);
const JurisdictionRegistry = (typeof window !== 'undefined' && window.FinBundleJurisdictions)
  || safeRequire('../jurisdictions/JurisdictionRegistry.js')
  || null;
const { 
  getAllAssets = () => [], 
  generateId = () => Math.random().toString(36).substr(2, 9),
  defaultBookingCategories = {},
  initialData = { settings: { assetClasses: [] } },
  getAssetRawValueAtDate = () => 0,
  getAssetValueAtDate = () => 0
} = DataEngine;

const PropertyEditor = ({ data, activeReport, selectedNode, setSelectedNode, updateTreeData, syncExchangeRates, setModalObj = null, isMobile = false, onClose = null, activeProfile = null, t }) => {
  const effProfile = activeProfile || (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
  const allowSecTools = effProfile?.features?.securitiesTools !== false;
  const allowWatchlistOpt = effProfile?.features?.watchlist !== false;
  const allowLogosCard = effProfile?.features?.assetLogos !== false;
  const [transferTargetId, setTransferTargetId] = React.useState('');
  const [moveTargetAssetId, setMoveTargetAssetId] = React.useState('');
  const [isFetchingBookingFx, setIsFetchingBookingFx] = React.useState(false);
  const [lastEditedCur, setLastEditedCur] = React.useState('asset'); // 'asset' | 'base'
  const [logoQuery, setLogoQuery] = React.useState('');
  const [isFetchingLogo, setIsFetchingLogo] = React.useState(false);
  const [isCustomSubCat, setIsCustomSubCat] = React.useState(false);
  const logoUploadRef = React.useRef(null);
  const [isPrivacyMode, setIsPrivacyMode] = React.useState(() =>
    typeof window !== 'undefined' && Boolean(window.__finspaPrivacyMode)
  );

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPriv = (e) => setIsPrivacyMode(Boolean(e?.detail?.enabled ?? window.__finspaPrivacyMode));
    window.addEventListener('finspa-privacy-change', onPriv);
    return () => window.removeEventListener('finspa-privacy-change', onPriv);
  }, []);

  React.useEffect(() => {
      setLogoQuery(selectedNode?.logoDomain || selectedNode?.isin || selectedNode?.ticker || '');
      setIsCustomSubCat(false);
  }, [selectedNode?.id, selectedNode?.selectedBooking?.id]);

  const renderLogoManagerCard = (targetNode, onPatchNode) => {
      if (!AssetLogo || !LogoService || !allowLogosCard) return null;
      const logoCache = data?.logoCache || {};
      const resolved = LogoService.resolveLogoFromCache(targetNode, logoCache);
      const isBankNode = targetNode.type === 'bank';

      const handleSearchLogo = async () => {
          setIsFetchingLogo(true);
          try {
              const res = await LogoService.fetchLogoDataUrl({
                  node: targetNode,
                  finKeys: data?.settings?.finApiKeys || {},
                  customQuery: logoQuery
              });
              if (res && res.dataUrl) {
                  const cacheKey = res.key || LogoService.getPrimaryLogoKey(targetNode);
                  const nextCache = { ...logoCache, [cacheKey]: res.dataUrl };
                  const cleanI = LogoService.cleanIsin(targetNode.isin);
                  const cleanT = LogoService.cleanTickerFull(targetNode.ticker);
                  if (cleanI) nextCache[cleanI] = res.dataUrl;
                  if (cleanT) nextCache[cleanT] = res.dataUrl;
                  updateTreeData({ logoCache: nextCache });
                  onPatchNode({ logoKey: cacheKey, logoDataUrl: undefined, logoDomain: logoQuery.includes('.') ? logoQuery.trim() : (targetNode.logoDomain || undefined) });
                  if (typeof window !== 'undefined' && window.showToast) {
                      window.showToast(`${safeT('msgLogoLoaded', 'Logo geladen')} (${res.provider})`, 'success');
                  }
              } else {
                  if (typeof window !== 'undefined' && window.showToast) {
                      window.showToast(safeT('msgLogoNotFoundTip', 'Kein Logo gefunden. Tipp: ISIN, Ticker oder Website-Domain (z.B. ubs.com) eingeben oder PNG/SVG hochladen.'), 'warning');
                  }
              }
          } catch (err) {
              if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgLogoSearchFailed', 'Logo-Suche fehlgeschlagen: ') + err.message, 'error');
          } finally {
              setIsFetchingLogo(false);
          }
      };

      const handleUploadLogo = async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const dataUrl = await LogoService.fileToLogoDataUrl(file, 64);
          if (e.target) e.target.value = '';
          if (!dataUrl) {
              if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgLogoProcessErr', 'Bild konnte nicht verarbeitet werden.'), 'error');
              return;
          }
          const cacheKey = LogoService.getPrimaryLogoKey(targetNode);
          if (cacheKey && !isBankNode) {
              const nextCache = { ...logoCache, [cacheKey]: dataUrl };
              updateTreeData({ logoCache: nextCache });
              onPatchNode({ logoKey: cacheKey, logoDataUrl: dataUrl });
          } else {
              onPatchNode({ logoDataUrl: dataUrl });
          }
          if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgLogoSavedLocal', 'Logo lokal gespeichert (64×64 PNG).'), 'success');
      };

      const handleRemoveLogo = () => {
          const nextCache = { ...logoCache };
          if (resolved?.key && nextCache[resolved.key]) delete nextCache[resolved.key];
          const cleanI = LogoService.cleanIsin(targetNode.isin);
          const cleanT = LogoService.cleanTickerFull(targetNode.ticker);
          if (cleanI) delete nextCache[cleanI];
          if (cleanT) delete nextCache[cleanT];
          updateTreeData({ logoCache: nextCache });
          onPatchNode({ logoDataUrl: undefined, logoKey: undefined });
          if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgLogoRemoved', 'Logo entfernt.'), 'info');
      };

      return (
          <div className="bg-slate-100/80 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 p-2.5 rounded-xl space-y-2 shadow-xs">
              <input ref={logoUploadRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={handleUploadLogo} />
              <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                      <AssetLogo
                          node={targetNode}
                          logoCache={logoCache}
                          size={34}
                          fallbackIcon={isBankNode ? 'Shield' : 'TrendingUp'}
                          fallbackColor={isBankNode ? 'text-slate-500' : 'text-blue-500'}
                          showMonogram={!resolved}
                          rounded="rounded-lg"
                      />
                      <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                              {isBankNode ? safeT('propBankLogoTitle', 'Instituts-Logo') : safeT('propCompanyLogoTitle', 'Firmenlogo')}
                          </div>
                          <div className="text-[9px] text-gray-500 dark:text-gray-400 truncate">
                              {resolved ? safeT('logoStatusCached', 'Offline gecacht (64×64 PNG)') : safeT('logoStatusNone', 'Kein Logo hinterlegt')}
                          </div>
                      </div>
                  </div>
                  {resolved && (
                      <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="p-1 rounded-md text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                          title={safeT('btnRemoveLogo', 'Logo entfernen')}
                      >
                          <Icon name="Trash" size={12} />
                      </button>
                  )}
              </div>

              <div className="flex items-center gap-1.5">
                  <input
                      type="text"
                      value={logoQuery}
                      onChange={e => setLogoQuery(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSearchLogo()}
                      placeholder={isBankNode ? safeT('placeholderLogoDomain', 'Domain (z.B. ubs.com)') : safeT('placeholderLogoQuery', 'ISIN, Ticker oder Domain')}
                      className="flex-1 min-w-0 p-1 px-2 text-[11px] font-mono border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none"
                  />
                  <button
                      type="button"
                      disabled={isFetchingLogo}
                      onClick={handleSearchLogo}
                      className="px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      title={safeT('titleSearchLogoOnline', 'Logo online suchen (Elbstream / EODHD / Logo.dev / Domain)')}
                  >
                      <Icon name={isFetchingLogo ? 'Loader' : 'Search'} size={10} className={isFetchingLogo ? 'animate-spin' : ''} />
                      <span>{isFetchingLogo ? '...' : safeT('btnSearchShort', 'Suchen')}</span>
                  </button>
                  <button
                      type="button"
                      onClick={() => logoUploadRef.current?.click()}
                      className="p-1.5 rounded-md bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 hover:border-blue-400 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      title={safeT('titleUploadCustomLogo', 'Eigenes Logo (PNG/SVG/WebP) hochladen')}
                  >
                      <Icon name="Upload" size={11} />
                  </button>
              </div>
          </div>
      );
  };
  
  React.useEffect(() => {
      setTransferTargetId('');
      setMoveTargetAssetId('');
      setLastEditedCur('asset');
  }, [selectedNode?.selectedBooking?.id]);

  const safeT = (key, fallback) => {
      if (!t) return fallback;
      const res = t(key);
      return (res && res !== key) ? res : fallback;
  };

  const AutoSaveIndicator = () => (
      <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded-full shrink-0">
          <Icon name="Check" size={9} /> {safeT('labelAutoSave', 'Auto-Save')}
      </span>
  );

  const containerClass = isMobile
      ? "print-hide w-full flex-1 min-h-0 bg-gray-50/60 dark:bg-slate-950/60 flex flex-col overflow-hidden"
      : "print-hide w-80 border-l border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900/50 p-3 pr-7 flex flex-col gap-2.5 overflow-y-auto custom-tree-scrollbar shrink-0 shadow-inner h-full";

  if (activeReport || !selectedNode) {
      return (
          <div className={containerClass}>
              {safeT('propEditorInactive', 'Eigenschaften inaktiv.')}
          </div>
      );
  }

  const renderContent = () => {
      const getActualShares = (node) => {
          if (!node) return 0;
          let sh = 0;
          if (node.bookings && node.bookings.length > 0) {
              const sorted = [...node.bookings]
                  .filter(b => !b._isAutoValuation)
                  .sort((a, b) => {
                      const dDiff = new Date(a.date) - new Date(b.date);
                      return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
                  });
              sorted.forEach(b => {
                  if (b.type === 'Split') {
                      const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
                      if (ratio > 0) sh = sh * ratio;
                      return;
                  }
                  if (['Kauf', 'Einzahlung'].includes(b.type) && b.shares) sh += Number(b.shares);
                  if (['Verkauf', 'Auszahlung'].includes(b.type) && b.shares) sh -= Number(b.shares);
              });
          }
          return sh > 0 ? Number(sh.toFixed(6)) : (node.shares || 0);
      };

      const getActualPrice = (node) => {
          if (!node) return 0;
          let p = 0;
          if (node.bookings && node.bookings.length > 0) {
              const sorted = [...node.bookings]
                  .filter(b => !b._isAutoValuation)
                  .sort((a, b) => {
                      const dDiff = new Date(a.date) - new Date(b.date);
                      return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
                  });
              sorted.forEach(b => {
                  if (b.type === 'Split') {
                      const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
                      if (ratio > 0 && p > 0) p = p / ratio;
                      return;
                  }
                  if (['Kauf', 'Verkauf', 'Wertanpassung'].includes(b.type) && Number(b.price) > 0) {
                      p = Number(b.price);
                  }
              });
          }
          return p > 0 ? Number(p.toFixed(4)) : (node.price || 0);
      };

      const actualShares = getActualShares(selectedNode);
      const actualPrice = getActualPrice(selectedNode);

      // 1. BUDGET ANSICHT (FinBundle Pro RC10 — synchron mit BudgetEditor)
      if (selectedNode.budgetType) {
          const isBudgetIncome = selectedNode.budgetType === 'incomeSources';
          const isBudgetSub = selectedNode.budgetType === 'subscriptions';
          const bCur = data?.settings?.baseCurrency || 'CHF';
          const calcBudgetMonthly = (amt, freq) => {
              const f = String(freq || 'monthly').toLowerCase();
              const a = Number(amt) || 0;
              if (f === 'yearly' || f === 'jährlich') return a / 12;
              if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return a / 6;
              if (f === 'quarterly' || f === 'vierteljährlich') return a / 3;
              if (f === 'weekly' || f === 'wöchentlich') return (a * 52) / 12;
              if (f === 'bi-weekly' || f === 'zweiwöchentlich') return (a * 26) / 12;
              return a;
          };
          const normM = calcBudgetMonthly(selectedNode.amount, selectedNode.frequency);
          const fmtB = (v) => isPrivacyMode ? `•••• ${bCur}` : ((typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(v || 0, bCur, data?.settings || {}) : `${Number(v || 0).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${bCur}`);

          const handleBudgetPropChange = (key, val) => {
              let foundGroup = null; let foundIdx = -1;
              ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => {
                  const idx = (data.budget?.[grp] || []).findIndex(i => i.id === selectedNode.id);
                  if (idx > -1) { foundGroup = grp; foundIdx = idx; }
              });
              if (foundGroup) {
                  const newArr = [...data.budget[foundGroup]];
                  newArr[foundIdx] = { ...newArr[foundIdx], [key]: val };
                  updateTreeData({ budget: { ...data.budget, [foundGroup]: newArr } });
                  setSelectedNode(prev => ({ ...prev, [key]: val }));
              }
          };

          return (
            <div className="space-y-3">
                 {/* Kompakte Live-Zusammenfassung */}
                 <div className={`p-3 rounded-xl border ${isBudgetIncome ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60' : 'bg-blue-50/60 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/60'}`}>
                     <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                         <span>{isBudgetIncome ? safeT('labelIncomeShort', 'Einnahme') : (isBudgetSub ? safeT('labelSubShort', 'Abo') : safeT('labelExpenseShort', 'Ausgabe'))}</span>
                         <span>{safeT('colMonthlyNorm', 'Pro Monat')}</span>
                     </div>
                     <div className={`font-mono font-black text-base tabular-nums ${isBudgetIncome ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                         {isBudgetIncome ? '+' : ''}{fmtB(normM)}
                     </div>
                     <div className="text-[10px] font-mono text-gray-500 dark:text-gray-400 mt-0.5">
                         {safeT('colAnnualNorm', 'Pro Jahr (12M)')}: {fmtB(normM * 12)}
                     </div>
                 </div>

                 <div>
                     <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('budgetName', 'Bezeichnung')}</label>
                     <input className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500" value={selectedNode.name || ''} onChange={e => handleBudgetPropChange('name', e.target.value)} />
                 </div>
                 <div>
                     <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('budgetAmount', 'Betrag')} ({bCur})</label>
                     <input type="number" inputMode="decimal" step="any" className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-mono font-bold tabular-nums outline-none focus:ring-2 focus:ring-blue-500" value={selectedNode.amount ?? ''} onChange={e => handleBudgetPropChange('amount', e.target.value === '' ? '' : Number(e.target.value))} />
                 </div>
                 <div>
                     <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('budgetFreq', 'Frequenz')}</label>
                     <select className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs outline-none focus:ring-2 focus:ring-blue-500" value={selectedNode.frequency || 'monthly'} onChange={e => handleBudgetPropChange('frequency', e.target.value)}>
                        <option value="monthly">{safeT('freqMonthly', 'Monatlich')}</option>
                        <option value="quarterly">{safeT('freqQuarterly', 'Vierteljährlich')}</option>
                        <option value="semi-annually">{safeT('freqSemiAnnually', 'Halbjährlich')}</option>
                        <option value="yearly">{safeT('freqYearly', 'Jährlich')}</option>
                        <option value="weekly">{safeT('freqWeekly', 'Wöchentlich')}</option>
                        <option value="bi-weekly">{safeT('freqBiWeekly', 'Alle 2 Wochen')}</option>
                    </select>
                 </div>
                 {!isBudgetIncome && (
                   <>
                     <div>
                         <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('budgetRuleCat', '50/30/20 Kategorie')}</label>
                         <select className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs outline-none focus:ring-2 focus:ring-blue-500" value={selectedNode.ruleCategory || 'needs'} onChange={e => handleBudgetPropChange('ruleCategory', e.target.value)}>
                            <option value="needs">{safeT('ruleNeedsFix', 'Needs (Fixkosten)')}</option>
                            <option value="wants">{safeT('ruleWantsLife', 'Wants (Lifestyle)')}</option>
                            <option value="savings">{safeT('ruleSavingsSave', 'Savings (Sparen)')}</option>
                        </select>
                     </div>
                     <div>
                         <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('budgetNotice', 'Kündigungsfrist (Optional)')}</label>
                         <input type="text" className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs outline-none focus:ring-2 focus:ring-blue-500" value={selectedNode.noticePeriod || ''} onChange={e => handleBudgetPropChange('noticePeriod', e.target.value)} placeholder={safeT('placeholderNoticeExample', 'z.B. 3 Monate auf Ende Quartal')} />
                     </div>
                   </>
                 )}
                 <div>
                     <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('labelNotesOptional', 'Notiz / Vertragshinweis')}</label>
                     <input type="text" className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs outline-none focus:ring-2 focus:ring-blue-500" value={selectedNode.note || ''} onChange={e => handleBudgetPropChange('note', e.target.value)} placeholder={safeT('placeholderBudgetNote', 'z.B. Vertragsnummer oder Sparziel...')} />
                 </div>
            </div>
          );
      }

      // 2. BUCHUNGS-ANSICHT (VOLLSTÄNDIGE NACHKORREKTUR FÜR ALLE ASSETKLASSEN & CH-GEBÜHREN)
      if (selectedNode.selectedBooking) {
        const booking = selectedNode.selectedBooking;
        const isBal = booking._isBal;
        const isAutoVal = Boolean(booking._isAutoValuation);

        const baseCurrency = data?.settings?.baseCurrency || 'CHF';
        const isForeignCurrency = Boolean(selectedNode.currency && selectedNode.currency !== baseCurrency);

        const activeBookingCategories = data?.settings?.bookingCategories || defaultBookingCategories || {};
        const rawSubCats = activeBookingCategories[booking.type] || [];
        const availableSubCategories = (booking.subCategory && !rawSubCats.includes(booking.subCategory))
            ? [booking.subCategory, ...rawSubCats]
            : rawSubCats;

        const ac = selectedNode?.assetClass;
        const isSecurities = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac);
        const isCreditCard = ac === 'credit_card';

        const handleBookingPropChange = (keyOrObj, val) => {
          const changes = typeof keyOrObj === 'object' ? keyOrObj : { [keyOrObj]: val };
          if (booking.type === 'Wertanpassung' || changes.type === 'Wertanpassung') changes.shares = undefined;
          const updatedBooking = { ...booking, ...changes };

          let newBookings = selectedNode.bookings || [];
          let newBalances = selectedNode.balances || [];

          if (isBal) {
              newBalances = newBalances.map(b => b.id === booking.id ? updatedBooking : b);
          } else {
              newBookings = newBookings.map(b => b.id === booking.id ? updatedBooking : b);
          }

          setSelectedNode(prev => ({
              ...prev, selectedBooking: updatedBooking, bookings: newBookings, balances: newBalances
          }));

          const updateRecursive = (nodes) => nodes.map(n => {
            if (n.id === selectedNode.id) return { ...n, bookings: newBookings, balances: newBalances };
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
          });
          updateTreeData({ banks: updateRecursive(data.banks) });
        };

        // Synchronisiert ausgefüllte Schweizer Gebührenfelder (Courtage, Stempelsteuer, Sonstige, Quellensteuer) als eigene Gebühr-Buchungen auf diesem Asset
        const handleSyncLinkedSwissFees = () => {
          if (isBal || typeof RecurringBookingEngine.buildSwissFeeBookings !== 'function') return;
          const courtageVal = Math.abs(Number(booking.courtage || 0));
          const stampVal = Math.abs(Number(booking.stampDuty || 0));
          const otherVal = Math.abs(Number(booking.otherFees || 0));
          const whtVal = Math.abs(Number(booking.withholdingTax || 0));
          const addTaxVal = Math.abs(Number(booking.additionalTaxRetention || 0));

          const cleanedBookings = (selectedNode.bookings || []).filter(b => b.linkedBookingId !== booking.id);
          const feeEntries = RecurringBookingEngine.buildSwissFeeBookings({
            parentBookingId: booking.id,
            date: booking.date || (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })(),
            courtage: ['Kauf', 'Verkauf'].includes(booking.type) ? courtageVal : 0,
            stampDuty: ['Kauf', 'Verkauf'].includes(booking.type) ? stampVal : 0,
            otherFees: otherVal,
            withholdingTax: booking.type === 'Dividende' ? whtVal : 0,
            additionalTaxRetention: booking.type === 'Dividende' ? addTaxVal : 0,
            bookingExchangeRate: booking.bookingExchangeRate || selectedNode.exchangeRate || 1,
            baseComment: booking.comment || `${booking.type} ${selectedNode.name || ''}`.trim(),
            baseCustomOrder: Number(booking.customOrder || 0),
            jurisdiction: JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null,
            txType: booking.type
          });

          const totalFeesLegacy = Number((courtageVal + otherVal).toFixed(2));
          const totalTaxesLegacy = Number((stampVal + whtVal + addTaxVal).toFixed(2));
          const updatedMain = {
            ...booking,
            fees: totalFeesLegacy > 0 ? totalFeesLegacy : undefined,
            taxes: totalTaxesLegacy > 0 ? totalTaxesLegacy : undefined
          };

          const finalBookings = [
            ...cleanedBookings.map(b => b.id === booking.id ? updatedMain : b),
            ...feeEntries
          ];

          setSelectedNode(prev => ({ ...prev, selectedBooking: updatedMain, bookings: finalBookings }));
          const updateRecursive = (nodes) => nodes.map(n => {
            if (n.id === selectedNode.id) return { ...n, bookings: finalBookings };
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
          });
          updateTreeData({ banks: updateRecursive(data.banks) });
          if (typeof window !== 'undefined' && window.showToast) {
            window.showToast(
              feeEntries.length > 0
                ? `${feeEntries.length} ${safeT('msgFeeBookingsSynced', 'Gebühren-/Steuerbuchung(en) auf dem Asset aktualisiert.')}`
                : safeT('msgFeeBookingsRemoved', 'Verknüpfte Gebührenbuchungen entfernt (alle Felder = 0).'),
              'success'
            );
          }
        };

        // Historischen Wechselkurs am Buchungsdatum live abrufen (streng offline-sicher)
        const handleFetchBookingFx = async () => {
          if (!isForeignCurrency) return;
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgOfflineNoFx', 'Offline – kein Live-Wechselkurs abrufbar.'), 'warning');
            return;
          }
          const fromCur = selectedNode.currency;
          const todayStrLocal = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
          const endpoint = (booking.date && booking.date <= todayStrLocal) ? booking.date : 'latest';
          setIsFetchingBookingFx(true);
          try {
            let rate = null;
            for (const baseUrl of ['https://api.frankfurter.dev/v1/', 'https://api.frankfurter.app/']) {
              try {
                const res = await fetch(`${baseUrl}${endpoint}?base=${encodeURIComponent(fromCur)}&symbols=${encodeURIComponent(baseCurrency)}`, { cache: 'no-store' });
                if (res.ok) {
                  const j = await res.json();
                  if (j?.rates?.[baseCurrency]) { rate = j.rates[baseCurrency]; break; }
                }
              } catch (e) {}
            }
            if (rate) {
              handleBookingPropChange('bookingExchangeRate', Number(rate));
              if (typeof window !== 'undefined' && window.showToast) window.showToast(`FX-Kurs (${endpoint}): 1 ${fromCur} = ${rate} ${baseCurrency}`, 'success');
            } else if (typeof window !== 'undefined' && window.showToast) {
              window.showToast(safeT('msgNoRateForDate', 'Kein Kurs für dieses Datum gefunden.'), 'warning');
            }
          } finally {
            setIsFetchingBookingFx(false);
          }
        };

        // Buchung in ein anderes Konto / Asset verschieben (Nachkorrektur bei Fehlbuchung)
        const handleMoveBookingToAsset = () => {
          if (!moveTargetAssetId || moveTargetAssetId === selectedNode.id) return;
          const linkedFees = isBal ? [] : (selectedNode.bookings || []).filter(b => b.linkedBookingId === booking.id);
          const movedItems = [booking, ...linkedFees];

          const updateRecursive = (nodes) => nodes.map(n => {
            let copy = { ...n };
            if (n.id === selectedNode.id) {
              if (isBal) copy.balances = (copy.balances || []).filter(b => b.id !== booking.id);
              else copy.bookings = (copy.bookings || []).filter(b => b.id !== booking.id && b.linkedBookingId !== booking.id);
            }
            if (n.id === moveTargetAssetId) {
              if (isBal) copy.balances = [...(copy.balances || []), booking];
              else copy.bookings = [...(copy.bookings || []), ...movedItems];
            }
            if (copy.children) copy.children = updateRecursive(copy.children);
            return copy;
          });

          const nextBanks = updateRecursive(data.banks);
          updateTreeData({ banks: nextBanks });
          setSelectedNode(prev => ({
            ...prev,
            selectedBooking: null,
            balances: isBal ? (prev.balances || []).filter(b => b.id !== booking.id) : prev.balances,
            bookings: isBal ? prev.bookings : (prev.bookings || []).filter(b => b.id !== booking.id && b.linkedBookingId !== booking.id)
          }));
          setMoveTargetAssetId('');
          if (typeof window !== 'undefined' && window.showToast) {
            window.showToast(`${safeT('msgBookingMoved', 'Eintrag verschoben')}${linkedFees.length > 0 ? ` (+ ${linkedFees.length} ${safeT('labelLinkedFeesShort', 'verknüpfte Gebühren')})` : ''}.`, 'success');
          }
        };

        // Buchung direkt aus dem PropertyEditor löschen
        const handleDeleteCurrentBooking = () => {
          if (isAutoVal) return;
          const linkedCount = isBal ? 0 : (selectedNode.bookings || []).filter(b => b.linkedBookingId === booking.id).length;
          const msg = linkedCount > 0
            ? `${safeT('confirmDeleteBookingWithFees', 'Diesen Eintrag inklusive verknüpfter Gebührenbuchungen löschen?')} (${linkedCount})`
            : safeT('confirmDeleteBookingSingle', 'Diesen Eintrag wirklich löschen?');
          if (!window.confirm(msg)) return;

          const nextBalances = isBal ? (selectedNode.balances || []).filter(b => b.id !== booking.id) : (selectedNode.balances || []);
          const nextBookings = isBal ? (selectedNode.bookings || []) : (selectedNode.bookings || []).filter(b => b.id !== booking.id && b.linkedBookingId !== booking.id);

          const updateRecursive = (nodes) => nodes.map(n => {
            if (n.id === selectedNode.id) return { ...n, balances: nextBalances, bookings: nextBookings };
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
          });

          updateTreeData({ banks: updateRecursive(data.banks) });
          setSelectedNode(prev => ({ ...prev, selectedBooking: null, balances: nextBalances, bookings: nextBookings }));
          if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgDeleted', 'Eintrag gelöscht.'), 'success');
        };

        const linkedFeeCount = isBal ? 0 : (selectedNode.bookings || []).filter(b => b.linkedBookingId === booking.id).length;

        return (
          <>
              <button
                type="button"
                onClick={() => setSelectedNode({ ...selectedNode, selectedBooking: null })}
                className="w-full py-1.5 px-2.5 bg-gray-200/70 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Icon name="ChevronLeft" size={13} />
                <span className="truncate">{safeT('btnBackToAssetProps', 'Zurück zu Asset-Eigenschaften')}</span>
              </button>

              {isAutoVal && (
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[10px] text-amber-800 dark:text-amber-300 font-medium">
                  {safeT('infoAutoValuationEntry', 'System-Bewertungseintrag (wird automatisch aus Stückzahl × Kurs neu berechnet).')}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                <div>
                  <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('date', 'Datum')}</label>
                  <FormattedDateInput disabled={isAutoVal} settings={data?.settings} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-mono tabular-nums" value={booking.date || ''} onChange={e => handleBookingPropChange('date', e.target.value)} />
                </div>

                {!isBal && (
                  <div>
                    <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('type', 'Buchungstyp')}</label>
                    <select disabled={isAutoVal} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs focus:ring-2 focus:ring-blue-500 outline-none transition-shadow text-xs font-semibold" value={booking.type || ''} onChange={e => handleBookingPropChange('type', e.target.value)}>
                      <option value="Einzahlung">{isCreditCard ? safeT('typeCardSettlement', 'Abrechnungsausgleich (Gutschrift)') : safeT('typeDeposit', 'Einzahlung')}</option>
                      <option value="Auszahlung">{isCreditCard ? safeT('typeCardExpense', 'Kartenausgabe (Belastung)') : safeT('typeWithdrawal', 'Auszahlung')}</option>
                      <option value="Umbuchung">{safeT('typeTransfer', 'Umbuchung')}</option>
                      <option value="Gebühr">{safeT('typeFee', 'Gebühr / Spesen / Steuer')}</option>
                      <option value="Zinszahlung">{safeT('typeInterest', 'Zinszahlung')}</option>
                      <option value="Kauf">{safeT('typeBuy', 'Kauf')}</option>
                      <option value="Verkauf">{safeT('typeSell', 'Verkauf')}</option>
                      <option value="Dividende">{safeT('typeDividend', 'Dividende')}</option>
                      <option value="Wertanpassung">{safeT('typeRevaluation', 'Wertanpassung')}</option>
                      <option value="Split">{safeT('typeSplit', 'Aktiensplit')}</option>
                      <option value="Abzahlung">{safeT('typeAmortization', 'Abzahlung')}</option>
                      <option value="Schulderhöhung">{safeT('typeDebtInc', 'Schulderhöhung')}</option>
                    </select>
                  </div>
                )}
              </div>

              {booking.type === 'Split' ? (
                <div className="p-2.5 bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 rounded-xl space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                    <Icon name="GitMerge" size={12} /> {safeT('labelSplitRatio', 'Split-Verhältnis (Alt : Neu)')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('labelSplitFrom', 'Alt (Vorher)')}</label>
                      <input
                        type="number" inputMode="decimal"
                        step="any"
                        min="0.0001"
                        className="w-full p-1.5 px-2 border border-violet-300 dark:border-violet-700 rounded-lg bg-white dark:bg-slate-900 font-mono text-xs tabular-nums"
                        value={booking.splitFrom ?? 1}
                        onChange={e => {
                          const fromV = Number(e.target.value) || 1;
                          const toV = Number(booking.splitTo) || 1;
                          handleBookingPropChange({ splitFrom: fromV, splitTo: toV, splitRatio: Number((toV / fromV).toFixed(6)), amount: 0 });
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('labelSplitTo', 'Neu (Nachher)')}</label>
                      <input
                        type="number" inputMode="decimal"
                        step="any"
                        min="0.0001"
                        className="w-full p-1.5 px-2 border border-violet-300 dark:border-violet-700 rounded-lg bg-white dark:bg-slate-900 font-mono text-xs tabular-nums"
                        value={booking.splitTo ?? 2}
                        onChange={e => {
                          const toV = Number(e.target.value) || 1;
                          const fromV = Number(booking.splitFrom) || 1;
                          handleBookingPropChange({ splitFrom: fromV, splitTo: toV, splitRatio: Number((toV / fromV).toFixed(6)), amount: 0 });
                        }}
                      />
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-violet-700 dark:text-violet-300">
                    {safeT('labelSplitFactor', 'Faktor')}: ×{((Number(booking.splitTo) || 1) / (Number(booking.splitFrom) || 1)).toFixed(4)}
                  </div>
                </div>
              ) : (() => {
                const effRate = parseFloat(String(booking.bookingExchangeRate || selectedNode.exchangeRate || 1).replace(',', '.')) || 1;
                const amtInBase = Number(booking.amount || 0) * effRate;
                return (
                  <div className="space-y-2">
                    {!(isSecurities && booking.type === 'Wertanpassung') && (
                      <div className={`grid gap-2 ${isForeignCurrency ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        <div>
                          <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">
                            {['Kauf', 'Verkauf'].includes(booking.type) ? safeT('labelTradeValueShort', 'Kurswert') : safeT('amount', 'Betrag')} ({selectedNode.currency || baseCurrency})
                          </label>
                          <input
                            type="number" inputMode="decimal"
                            step="any"
                            disabled={isAutoVal}
                            className={`w-full p-1.5 px-2 border rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs font-mono text-xs tabular-nums ${isForeignCurrency && lastEditedCur === 'asset' ? 'border-blue-400 ring-1 ring-blue-400/40' : 'border-gray-300 dark:border-slate-600'}`}
                            value={booking.amount ?? ''}
                            onChange={e => {
                              setLastEditedCur('asset');
                              handleBookingPropChange('amount', e.target.value === '' ? 0 : Number(e.target.value));
                            }}
                          />
                        </div>
                        {isForeignCurrency && (
                          <div>
                            <label className="block text-blue-600 dark:text-blue-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">
                              ⇄ {safeT('amount', 'Betrag')} ({baseCurrency})
                            </label>
                            <input
                              type="number" inputMode="decimal"
                              step="any"
                              disabled={isAutoVal}
                              className={`w-full p-1.5 px-2 border rounded-lg bg-blue-50/40 dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs font-mono text-xs tabular-nums ${lastEditedCur === 'base' ? 'border-blue-500 ring-1 ring-blue-500/40' : 'border-blue-200 dark:border-slate-600'}`}
                              value={booking.amount !== undefined && booking.amount !== '' ? Number(amtInBase.toFixed(2)) : ''}
                              onChange={e => {
                                setLastEditedCur('base');
                                const baseVal = e.target.value === '' ? 0 : Number(e.target.value);
                                const convertedAssetAmt = effRate > 0 ? Number((baseVal / effRate).toFixed(2)) : baseVal;
                                handleBookingPropChange('amount', convertedAssetAmt);
                              }}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {isForeignCurrency && (
                      <div>
                        <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">
                          {safeT('labelExchangeRateDate', 'FX-Kurs')} (1 {selectedNode.currency} = … {baseCurrency})
                        </label>
                        <div className="relative">
                          <input
                            type="number" inputMode="decimal"
                            step="0.0001"
                            disabled={isAutoVal}
                            className="w-full p-1.5 pl-2 pr-7 border border-yellow-300/70 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs font-mono text-xs tabular-nums"
                            value={booking.bookingExchangeRate ?? ''}
                            onChange={e => {
                              const newRate = Number(e.target.value);
                              if (lastEditedCur === 'base' && newRate > 0 && !(isSecurities && booking.type === 'Wertanpassung')) {
                                const preservedBase = Number(booking.amount || 0) * effRate;
                                handleBookingPropChange({
                                  bookingExchangeRate: newRate,
                                  amount: Number((preservedBase / newRate).toFixed(2))
                                });
                              } else {
                                handleBookingPropChange('bookingExchangeRate', newRate);
                              }
                            }}
                          />
                          {!isAutoVal && (
                            <button
                              type="button"
                              onClick={handleFetchBookingFx}
                              disabled={isFetchingBookingFx}
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-blue-500 hover:text-blue-700 p-0.5 cursor-pointer"
                              title={safeT('titleFetchHistoricalFx', 'Historischen Wechselkurs per Buchungsdatum abrufen')}
                            >
                              <Icon name="RefreshCw" size={12} className={isFetchingBookingFx ? 'animate-spin text-gray-400' : ''} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* WERTSCHRIFTEN-DETAILS: STÜCKE, KURS & SCHWEIZER GEBÜHREN-NACHKORREKTUR */}
              {!isBal && !isAutoVal && (isSecurities || ['Kauf', 'Verkauf', 'Dividende'].includes(booking.type)) && booking.type !== 'Split' && (() => {
                const effRate = parseFloat(String(booking.bookingExchangeRate || selectedNode.exchangeRate || 1).replace(',', '.')) || 1;
                const priceInBase = booking.price ? Number((Number(booking.price) * effRate).toFixed(4)) : '';
                const showSwissCosts = ['Kauf', 'Verkauf', 'Dividende'].includes(booking.type);
                const curLbl = selectedNode.currency || baseCurrency;

                return (
                  <div className="space-y-2.5">
                    {(['Kauf', 'Verkauf', 'Wertanpassung'].includes(booking.type)) && (
                      <div className={`space-y-2 ${booking.type === 'Wertanpassung' ? 'bg-emerald-50/50 dark:bg-emerald-900/20 p-2.5 border border-emerald-200 dark:border-emerald-700/50 rounded-lg' : 'bg-yellow-50/50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-gray-200 dark:border-slate-700'}`}>
                        {['Kauf', 'Verkauf'].includes(booking.type) && (
                          <div className="flex items-end gap-1.5">
                            <div className="flex-1">
                              <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('labelShares', 'Stücke')}</label>
                              <input
                                type="number" inputMode="decimal"
                                step="any"
                                className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-mono tabular-nums"
                                value={booking.shares ?? ''}
                                onChange={e => {
                                  const sh = e.target.value === '' ? undefined : Number(e.target.value);
                                  const pr = Number(booking.price || 0);
                                  handleBookingPropChange({
                                    shares: sh,
                                    amount: sh && pr ? Number((sh * pr).toFixed(2)) : booking.amount
                                  });
                                }}
                              />
                            </div>
                            {Number(booking.shares) > 0 && Number(booking.price) > 0 && (
                              <button
                                type="button"
                                onClick={() => handleBookingPropChange('amount', Number((Number(booking.shares) * Number(booking.price)).toFixed(2)))}
                                className="px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-slate-700 text-amber-900 dark:text-amber-300 text-[10px] font-bold cursor-pointer shrink-0"
                                title={safeT('titleRecalcSharesPrice', 'Kurswert neu aus Stücke × Kurs berechnen')}
                              >
                                {safeT('btnRecalcSharesPrice', '= Stk×Kurs')}
                              </button>
                            )}
                          </div>
                        )}

                        <div className={`grid gap-2 ${isForeignCurrency ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          <div>
                            <label className={`block text-[10px] font-bold mb-1 uppercase leading-tight truncate ${booking.type === 'Wertanpassung' ? 'text-emerald-700 dark:text-emerald-400' : 'text-gray-500 dark:text-gray-400'}`}>
                              {booking.type === 'Wertanpassung' ? `${safeT('labelNewMarketPrice', 'Kurs')} (${curLbl})` : `${safeT('labelMarketPrice', 'Kurs')} (${curLbl})`}
                            </label>
                            <input
                              type="number" inputMode="decimal"
                              step="any"
                              className={`w-full p-1.5 px-2 border rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-mono tabular-nums ${booking.type === 'Wertanpassung' ? 'border-emerald-300 dark:border-emerald-600' : 'border-gray-300 dark:border-slate-600'}`}
                              value={booking.price ?? ''}
                              onChange={e => {
                                setLastEditedCur('asset');
                                const pr = e.target.value;
                                const sh = Number(booking.shares || 0);
                                handleBookingPropChange({
                                  price: pr === '' ? undefined : Number(pr),
                                  amount: ['Kauf', 'Verkauf'].includes(booking.type) && sh && pr ? Number((sh * Number(pr)).toFixed(2)) : (booking.type === 'Wertanpassung' ? 0 : booking.amount)
                                });
                              }}
                            />
                          </div>

                          {isForeignCurrency && (
                            <div>
                              <label className="block text-[10px] font-bold mb-1 uppercase leading-tight truncate text-blue-600 dark:text-blue-400">
                                ⇄ {safeT('labelMarketPrice', 'Kurs')} ({baseCurrency})
                              </label>
                              <input
                                type="number" inputMode="decimal"
                                step="any"
                                className="w-full p-1.5 px-2 border border-blue-200 dark:border-slate-600 rounded-lg bg-blue-50/40 dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-mono tabular-nums"
                                value={priceInBase}
                                onChange={e => {
                                  setLastEditedCur('base');
                                  const prBase = e.target.value;
                                  if (prBase === '') { handleBookingPropChange({ price: undefined }); return; }
                                  const prAsset = effRate > 0 ? Number((Number(prBase) / effRate).toFixed(4)) : Number(prBase);
                                  const sh = Number(booking.shares || 0);
                                  handleBookingPropChange({
                                    price: prAsset,
                                    amount: ['Kauf', 'Verkauf'].includes(booking.type) && sh ? Number((sh * prAsset).toFixed(2)) : (booking.type === 'Wertanpassung' ? 0 : booking.amount)
                                  });
                                }}
                              />
                            </div>
                          )}
                        </div>

                        {booking.type === 'Wertanpassung' && (
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium leading-tight">
                            {safeT('infoCalcByInventory', 'Berechnung erfolgt über Bestand')} ({actualShares} {safeT('labelPcs', 'Stk.')}) • {safeT('labelUntilNow', 'Bisher:')} {actualPrice}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Landesspezifische Kostenfelder zur Nachkorrektur + Sync als Gebühr-Buchungen (RC10) */}
                    {showSwissCosts && (() => {
                      const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
                      const pack = JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null;
                      const countryCode = pack?.code || data?.settings?.homeCountry || 'CH';
                      const countryFlag = pack?.flag || '';
                      const baseCostTitle = countryCode === 'CH'
                        ? safeT('labelChCostsShort', 'CH-Kosten')
                        : `${countryFlag ? countryFlag + ' ' : ''}${countryCode} · ${safeT('labelFees', 'Gebühren')}`;
                      const dynFields = JurisdictionRegistry?.getTradeCostFields
                        ? JurisdictionRegistry.getTradeCostFields(pack, booking.type, uiLang)
                        : (['Kauf', 'Verkauf'].includes(booking.type)
                            ? [
                                { key: 'courtage', labelText: safeT('feeLabelCourtage', 'Courtage') },
                                { key: 'stampDuty', labelText: safeT('feeLabelStampDutyShort', 'Stempelst.') },
                                { key: 'otherFees', labelText: safeT('feeLabelOtherShort', 'Sonst. Geb.') }
                              ]
                            : [
                                { key: 'withholdingTax', labelText: safeT('feeLabelWhtShort', 'Quellen-/VSt.') },
                                { key: 'otherFees', labelText: safeT('feeLabelOtherShort', 'Sonst. Geb.') }
                              ]);
                      const colCls = dynFields.length >= 3 ? 'grid-cols-3' : (dynFields.length === 2 ? 'grid-cols-2' : 'grid-cols-1');
                      return (
                      <div className="p-2.5 bg-amber-50/60 dark:bg-slate-800/50 border border-amber-200 dark:border-amber-800/50 rounded-xl space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                            {baseCostTitle} ({curLbl})
                          </span>
                          {linkedFeeCount > 0 && (
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                              {linkedFeeCount} {safeT('labelBookedShort', 'verbucht')}
                            </span>
                          )}
                        </div>

                        <div className={`grid ${colCls} gap-1.5`}>
                              {dynFields.map(f => {
                                const legacyFallback = f.key === 'courtage' ? booking.fees : ((f.key === 'stampDuty' || f.key === 'withholdingTax') ? booking.taxes : undefined);
                                return (
                                  <div key={f.key}>
                                    <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5 truncate" title={f.labelText}>{f.labelText}</label>
                                    <input
                                      type="number" inputMode="decimal"
                                      step="any"
                                      min="0"
                                      placeholder="0.00"
                                      className="w-full p-1 px-1.5 border border-amber-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 font-mono text-[11px] tabular-nums"
                                      value={booking[f.key] ?? legacyFallback ?? ''}
                                      onChange={e => handleBookingPropChange(f.key, e.target.value === '' ? undefined : Number(e.target.value))}
                                    />
                                  </div>
                                );
                              })}
                        </div>

                        <button
                          type="button"
                          onClick={handleSyncLinkedSwissFees}
                          className="w-full py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          title={safeT('titleSyncFeeBookings', 'Erzeugt oder aktualisiert separate Gebühr-Buchungen auf diesem Asset anhand der obigen Felder')}
                        >
                          <Icon name="RefreshCw" size={11} />
                          {safeT('btnSyncFeeBookings', 'Als Gebühr-Buchung(en) auf Asset abgleichen')}
                        </button>
                      </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* KATEGORIE: ECHTES DROPDOWN (SOFORT WÄHLBAR OHNE LÖSCHEN) + OPTIONALE FREITEXT-EINGABE */}
              {!isBal && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold uppercase leading-tight truncate">{safeT('category', 'Kategorie')}</label>
                    {!isAutoVal && (
                      <button
                        type="button"
                        onClick={() => setIsCustomSubCat(prev => !prev)}
                        className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {isCustomSubCat ? safeT('btnBackToList', 'Aus Liste wählen') : safeT('btnCustomCategory', '+ Freitext')}
                      </button>
                    )}
                  </div>
                  {isCustomSubCat ? (
                    <input
                      type="text"
                      disabled={isAutoVal}
                      placeholder={safeT('placeholderCustomCat', 'Eigene Kategorie eingeben...')}
                      className="w-full p-1.5 px-2.5 border border-blue-400 dark:border-blue-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs outline-none focus:ring-2 focus:ring-blue-500"
                      value={booking.subCategory || ''}
                      onChange={e => handleBookingPropChange('subCategory', e.target.value)}
                    />
                  ) : (
                    <select
                      disabled={isAutoVal}
                      className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                      value={booking.subCategory || ''}
                      onChange={e => {
                        if (e.target.value === '__CUSTOM__') {
                          setIsCustomSubCat(true);
                          return;
                        }
                        handleBookingPropChange('subCategory', e.target.value);
                      }}
                    >
                      <option value="">{safeT('optOptional', '-- Keine --')}</option>
                      {availableSubCategories.map(c => (
                        <option key={c} value={c}>{safeT(c, c)}</option>
                      ))}
                      <option value="__CUSTOM__">{safeT('optCustomCategory', '+ Eigene Kategorie eingeben...')}</option>
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('labelSetNewComment', 'Kommentar / Tags')}</label>
                <input
                  type="text"
                  disabled={isAutoVal}
                  placeholder={safeT('placeholderTaxExample', `#Steuererklärung${new Date().getFullYear()}`)}
                  className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs"
                  value={booking.comment || ''}
                  onChange={e => handleBookingPropChange('comment', e.target.value)}
                />
              </div>

              {/* GEGENBUCHUNG AUSFÜHREN (DIVIDENDE, UMBUCHUNG, KAUF, VERKAUF, KREDITKARTEN-AUSGLEICH) */}
              {!isBal && !isAutoVal && (['Dividende', 'Umbuchung', 'Kauf', 'Verkauf'].includes(booking.type) || (isCreditCard && booking.type === 'Einzahlung')) && (
                  <div className="p-2.5 bg-blue-50/60 dark:bg-slate-800/40 border border-blue-200 dark:border-slate-700 rounded-lg shadow-xs">
                      <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">
                        {isCreditCard && booking.type === 'Einzahlung'
                          ? safeT('labelDebitCounterpart', 'Belastungskonto (Gegenbuchung)')
                          : safeT('labelTransferTargetAccount', 'Ziel-/Verrechnungskonto (Gegenbuchung)')}
                      </label>
                      <select className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs" value={transferTargetId} onChange={e => setTransferTargetId(e.target.value)}>
                          <option value="">{safeT('optTargetAccount', '-- Optional: Konto wählen --')}</option>
                          {(data.banks || []).filter(b => b && !b.isArchived).map(bank => {
                              const eligibleAssets = getAllAssets([bank]).filter(a => a.id !== selectedNode?.id && !a.isArchived && !a.isWatchlist && ['cash', 'credit_card', 'pension_cash', 'pension_3a_cash', 'stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(a.assetClass));
                              if (eligibleAssets.length === 0) return null;
                              return (
                                  <optgroup key={bank.id} label={bank.name}>
                                      {eligibleAssets.map(a => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                                  </optgroup>
                              );
                          })}
                      </select>

                      {transferTargetId && (
                           <button
                             type="button"
                             onClick={() => {
                                 const bookingRate = booking.bookingExchangeRate ? parseFloat(String(booking.bookingExchangeRate).replace(',', '.')) : 0;
                                 const nodeRate = selectedNode.exchangeRate ? parseFloat(String(selectedNode.exchangeRate).replace(',', '.')) : 1;
                                 const sourceRate = isForeignCurrency ? (bookingRate || nodeRate || 1) : 1;
                                 const extraCosts = Number(booking.courtage || 0) + Number(booking.stampDuty || 0) + Number(booking.otherFees || 0);
                                 let baseFlowAmt = Math.abs(Number(booking.amount) || 0);
                                 if (booking.type === 'Kauf') baseFlowAmt += extraCosts;
                                 else if (booking.type === 'Verkauf') baseFlowAmt = Math.max(0, baseFlowAmt - extraCosts);
                                 else if (booking.type === 'Dividende') baseFlowAmt = Math.max(0, baseFlowAmt - Number(booking.withholdingTax || 0) - Number(booking.additionalTaxRetention || 0) - Number(booking.otherFees || 0));
                                 const amountInBaseCurrency = baseFlowAmt * sourceRate;
                                 const isCcSettle = isCreditCard && booking.type === 'Einzahlung';

                                 const updateRecursive = (nodes) => nodes.map(n => {
                                     let copy = { ...n };
                                     if (n.id === transferTargetId) {
                                         copy.bookings = Array.isArray(n.bookings) ? [...n.bookings] : [];
                                         const isTargetSecurity = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(copy.assetClass);
                                         const isTargetForeign = copy.currency && copy.currency !== baseCurrency;
                                         let targetRate = copy.exchangeRate ? parseFloat(String(copy.exchangeRate).replace(',', '.')) : 1;
                                         if (!isTargetForeign) targetRate = 1;
                                         const finalTargetAmount = targetRate !== 0 ? (amountInBaseCurrency / targetRate) : amountInBaseCurrency;

                                         let tType = isTargetSecurity ? 'Kauf' : 'Einzahlung';
                                         let tSub = booking.type === 'Dividende' ? safeT('divIn', 'Dividenden Eingang') : safeT('transferIn', 'Umbuchung Eingang');
                                         if (isCcSettle || booking.type === 'Kauf') {
                                             tType = 'Auszahlung';
                                             tSub = isCcSettle ? `Kartenabrechnung ${selectedNode.name}` : `Wertschriftenkauf ${selectedNode.name}`;
                                         } else if (booking.type === 'Verkauf') {
                                             tType = 'Einzahlung';
                                             tSub = `Wertschriftenverkauf ${selectedNode.name}`;
                                         }

                                         copy.bookings.push({
                                             id: generateId(), date: booking.date, type: tType, subCategory: tSub,
                                             comment: booking.comment || '', amount: Number(finalTargetAmount.toFixed(2)),
                                             bookingExchangeRate: isTargetForeign ? targetRate : 1, linkedBookingId: booking.id,
                                             _timestamp: Date.now()
                                         });
                                     }
                                     if (n.children) copy.children = updateRecursive(n.children);
                                     return copy;
                                 });

                                 updateTreeData({ banks: updateRecursive(data.banks) });
                                 setTransferTargetId('');
                                 if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgTransferGenerated', 'Gegenbuchung erfolgreich generiert'), 'success');
                             }}
                             className="w-full mt-2 flex items-center justify-center gap-1.5 bg-slate-900 dark:bg-blue-600 text-white p-1.5 rounded-lg font-bold hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors shadow-xs text-xs cursor-pointer"
                           >
                               <Icon name="Send" size={12}/> {safeT('btnExecuteTransfer', 'Gegenbuchung ausführen')}
                           </button>
                      )}
                  </div>
              )}

              {/* ERWEITERTE NACHKORREKTUREN: REIHENFOLGE, IN ANDERES KONTO VERSCHIEBEN & LÖSCHEN */}
              {!isAutoVal && (
                <div className="pt-2 border-t border-gray-200 dark:border-slate-700 space-y-2">
                  {!isBal && (
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[10px] font-bold uppercase text-gray-500 truncate" title={safeT('titleDailySortOrder', 'Reihenfolge bei mehreren Buchungen am gleichen Tag')}>
                        {safeT('labelDailySortOrder', 'Tagessortierung (Order)')}
                      </label>
                      <input
                        type="number" inputMode="decimal"
                        step="1"
                        className="w-20 p-1 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 font-mono text-xs text-center tabular-nums"
                        value={booking.customOrder ?? 0}
                        onChange={e => handleBookingPropChange('customOrder', Number(e.target.value) || 0)}
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase text-gray-500 truncate">
                      {safeT('labelMoveBookingToAsset', 'In anderes Konto / Asset verschieben')}
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        className="flex-1 min-w-0 p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-[11px]"
                        value={moveTargetAssetId}
                        onChange={e => setMoveTargetAssetId(e.target.value)}
                      >
                        <option value="">{safeT('optSelectTargetAsset', '-- Ziel-Asset wählen --')}</option>
                        {(data.banks || []).filter(b => b && !b.isArchived).map(bank => {
                          const list = getAllAssets([bank]).filter(a => a.id !== selectedNode.id && !a.isArchived && !a.isWatchlist);
                          if (list.length === 0) return null;
                          return (
                            <optgroup key={bank.id} label={bank.name}>
                              {list.map(a => <option key={a.id} value={a.id}>{a.name} ({a.currency || baseCurrency})</option>)}
                            </optgroup>
                          );
                        })}
                      </select>
                      <button
                        type="button"
                        disabled={!moveTargetAssetId}
                        onClick={handleMoveBookingToAsset}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        {safeT('btnMoveBooking', 'Verschieben')}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleDeleteCurrentBooking}
                    className="w-full py-1.5 px-2.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Icon name="Trash" size={13} />
                    {isBal ? safeT('btnDeleteBalance', 'Stichtags-Saldo löschen') : safeT('btnDeleteBooking', 'Buchung löschen')}
                  </button>
                </div>
              )}
          </>
        );
      }

      // 2b. BANK / INSTITUT ANSICHT (inkl. Trading Agent Gebührenprofil)
      if (selectedNode.type === 'bank') {
        const baseCurrency = data?.settings?.baseCurrency || 'CHF';
        const isAgentEnabled = Boolean(data?.settings?.tradingAgentEnabled);
        const handleBankPropChange = (keyOrObj, val) => {
          const changes = typeof keyOrObj === 'object' ? keyOrObj : { [keyOrObj]: val };
          const updateRecursive = (nodes) => (nodes || []).map(n => {
            if (n.id === selectedNode.id) return { ...n, ...changes };
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
          });
          updateTreeData({ banks: updateRecursive(data.banks) });
          setSelectedNode(prev => ({ ...prev, ...changes }));
        };

        return (
          <>
            <div>
              <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">
                {safeT('propBankName', 'Institut / Bankname')}
              </label>
              <input
                className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-semibold"
                value={selectedNode.name || ''}
                onChange={e => handleBankPropChange('name', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs">
                <input type="checkbox" checked={selectedNode.isArchived || false} onChange={e => handleBankPropChange('isArchived', e.target.checked)} className="w-3.5 h-3.5 text-blue-600 rounded" />
                <span className="text-[11px] font-medium text-gray-900 dark:text-gray-200 truncate">{safeT('isArchived', 'Archiviert')}</span>
              </label>
              <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs">
                <input type="checkbox" checked={selectedNode.isPinned || false} onChange={e => handleBankPropChange('isPinned', e.target.checked)} className="w-3.5 h-3.5 text-amber-500 rounded" />
                <span className="text-[11px] font-medium text-gray-900 dark:text-gray-200 truncate">{safeT('propPinShort', 'Anpinnen')}</span>
              </label>
            </div>

            {renderLogoManagerCard(selectedNode, handleBankPropChange)}

            {allowSecTools && (
              <BankTradingProfileCard
                selectedNode={selectedNode}
                data={data}
                baseCurrency={baseCurrency}
                handleBankPropChange={handleBankPropChange}
                safeT={safeT}
              />
            )}
          </>
        );
      }

      // 2c. KATEGORIE ANSICHT
      if (selectedNode.type === 'category') {
        const handleCatPropChange = (key, val) => {
          const updateRecursive = (nodes) => (nodes || []).map(n => {
            if (n.id === selectedNode.id) return { ...n, [key]: val };
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
          });
          updateTreeData({ banks: updateRecursive(data.banks) });
          setSelectedNode(prev => ({ ...prev, [key]: val }));
        };
        return (
          <>
            <div>
              <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('propName', 'Kategoriename')}</label>
              <input className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-semibold" value={selectedNode.name || ''} onChange={e => handleCatPropChange('name', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs">
                <input type="checkbox" checked={selectedNode.isArchived || false} onChange={e => handleCatPropChange('isArchived', e.target.checked)} className="w-3.5 h-3.5 text-blue-600 rounded" />
                <span className="text-[11px] font-medium text-gray-900 dark:text-gray-200 truncate">{safeT('isArchived', 'Archiviert')}</span>
              </label>
              <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs">
                <input type="checkbox" checked={selectedNode.isPinned || false} onChange={e => handleCatPropChange('isPinned', e.target.checked)} className="w-3.5 h-3.5 text-amber-500 rounded" />
                <span className="text-[11px] font-medium text-gray-900 dark:text-gray-200 truncate">{safeT('propPinShort', 'Anpinnen')}</span>
              </label>
            </div>
          </>
        );
      }

      // 3. ASSET ANSICHT
      const assetBaseCurrency = data?.settings?.baseCurrency || 'CHF';
      const activeNodeCurrency = selectedNode.currency || assetBaseCurrency;
      const isNodeForeignCurrency = String(activeNodeCurrency).trim().toUpperCase() !== String(assetBaseCurrency).trim().toUpperCase();
      const assetHomeCountry = String(data?.settings?.homeCountry || 'CH').toUpperCase();

      const handlePropChange = (keyOrObj, val) => {
          const changes = typeof keyOrObj === 'object' ? keyOrObj : { [keyOrObj]: val };
          const updateRecursive = (nodes) => nodes.map(n => {
              if (n.id === selectedNode.id) return { ...n, ...changes };
              if (n.children) return { ...n, children: updateRecursive(n.children) };
              return n;
          });
          updateTreeData({ banks: updateRecursive(data.banks) });
          setSelectedNode(prev => ({ ...prev, ...changes }));
      };

      const estimateOfflineCrossRate = (fromCur, toCur) => {
          const usdPivot = { USD: 1, EUR: 0.92, CHF: 0.88, GBP: 0.79, JPY: 150, CAD: 1.38, AUD: 1.52, SEK: 10.6, NOK: 10.8, DKK: 6.86, BTC: 1 / 65000, ETH: 1 / 3400 };
          const f = String(fromCur || '').toUpperCase();
          const tC = String(toCur || '').toUpperCase();
          if (!f || !tC || f === tC) return 1;
          if (usdPivot[f] && usdPivot[tC]) return Number((usdPivot[tC] / usdPivot[f]).toFixed(4));
          return null;
      };

      const handleQuickFX = async (e, overrideFromCur = null) => {
          if (e) e.preventDefault();
          
          const baseCurrency = assetBaseCurrency;
          const fromCurrency = overrideFromCur || selectedNode.currency || baseCurrency;
          
          if (!fromCurrency || String(fromCurrency).toUpperCase() === String(baseCurrency).toUpperCase()) {
              handlePropChange('exchangeRate', 1);
              if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgSameCurrencies', `Basiswährung und Asset-Währung sind identisch (${baseCurrency}).`), "info");
              return;
          }

          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
              if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgOfflineNoFx', 'Offline – kein Live-Wechselkurs abrufbar.'), 'warning');
              return;
          }
          try {
              if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgFetchingRate', `Kurs ${fromCurrency} zu ${baseCurrency} wird abgerufen...`), "info");

              let liveRate = null;
              try {
                  const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${fromCurrency}&symbols=${baseCurrency}`, { cache: 'no-store' });
                  if (res.ok) {
                      const json = await res.json();
                      liveRate = json.rates?.[baseCurrency];
                  }
              } catch(e) { console.warn("Frankfurter V2 fetch failed", e); }

              if (!liveRate) {
                  try {
                      const res2 = await fetch(`https://api.frankfurter.app/latest?base=${fromCurrency}&symbols=${baseCurrency}`, { cache: 'no-store' });
                      if (res2.ok) {
                          const json2 = await res2.json();
                          liveRate = json2.rates?.[baseCurrency];
                      }
                  } catch(e) { console.warn("Frankfurter V1 fetch failed", e); }
              }

              if (!liveRate) {
                  liveRate = estimateOfflineCrossRate(fromCurrency, baseCurrency);
                  if (liveRate && typeof window !== 'undefined' && window.showToast) {
                      window.showToast(safeT('msgApiBlockedOfflineRate', "API blockiert. Verwende Offline-Richtwert."), "warning");
                  }
              }

              if (liveRate) {
                  handlePropChange('exchangeRate', liveRate);
                  if (syncExchangeRates) syncExchangeRates(fromCurrency, liveRate);
                  if (typeof window !== 'undefined' && window.showToast) {
                      window.showToast(`${safeT('msgRateUpdated', "Kurs aktualisiert")}: 1 ${fromCurrency} = ${liveRate} ${baseCurrency}`, "success");
                  }
              } else {
                  throw new Error(safeT('msgNoRateFound', 'Kein Kurs gefunden'));
              }
          } catch (error) {
              console.error("FX Fetch Error:", error);
              if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgFetchRateError', `Fehler beim Abruf. Währung ${fromCurrency} evtl. nicht unterstützt.`), "error");
          }
      };

      const isCreditCard = selectedNode.assetClass === 'credit_card';
      const allCashAssets = getAllAssets(data?.banks || []).filter(a => a.id !== selectedNode.id && !a.isArchived && !a.isWatchlist && a.assetClass === 'cash');
      
      const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
      const cardBalanceRaw = isCreditCard ? Math.abs(getAssetRawValueAtDate(selectedNode, todayStr)) : 0;
      const cardLimit = Number(selectedNode.cardLimit || 5000);
      const availableCardAmount = Math.max(0, cardLimit - cardBalanceRaw);
      const cardUsagePct = cardLimit > 0 ? Math.min(100, (cardBalanceRaw / cardLimit) * 100) : 0;

      return (
          <>
            <div>
                <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('propName', 'Name')}</label>
                <input className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs focus:ring-2 focus:ring-blue-500 outline-none transition-shadow text-xs" value={selectedNode.name || ''} onChange={e => handlePropChange('name', e.target.value)} />
            </div>

            <div>
              <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('assetClass', 'Anlageklasse')}</label>
              <select 
                  className="w-full p-1.5 px-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs focus:ring-2 focus:ring-blue-500 outline-none transition-shadow text-xs" 
                  value={selectedNode.assetClass || 'cash'} 
                  onChange={e => { 
                      const val = e.target.value; 
                      const updates = { assetClass: val };
                      if (['pension_cash', 'pension_3a_cash', 'pension_fund', 'pension_3a_fund', 'realestate', 'mortgage', 'pension_3a_managed', 'managed_fund'].includes(val)) { 
                        updates.isLiquid = false; 
                      } 
                      handlePropChange(updates);
                  }}
              >
                {(() => {
                    const titleMap = {
                        'cash': 'acCash', 'credit_card': 'acCreditCard', 'fund': 'acFund', 'stock': 'acStock', 'crypto': 'acCrypto',
                        'realestate': 'acRealEstate', 'mortgage': 'acMortgage', 
                        'pension_cash': 'acPensionCash', 'pension_3a_cash': 'acPension3aCash', 'pension_3a_fund': 'acPension3aFund',
                        'managed_fund': 'acManagedFund', 'pension_3a_managed': 'acPension3aManaged'
                    };
                    
                    const standardClasses = initialData?.settings?.assetClasses || [];
                    const userClasses = data?.settings?.assetClasses || [];
                    const finalClasses = [...userClasses];
                    
                    standardClasses.forEach(sc => {
                        if (!finalClasses.find(fc => fc.id === sc.id)) {
                            finalClasses.push(sc);
                        }
                    });

                    const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
                    const activePack = JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null;
                    const isCHCountry = (activePack?.code || data?.settings?.homeCountry || 'CH') === 'CH';

                    return finalClasses.map(ac => {
                        const tKey = titleMap[ac.id];
                        const fallbackName = ac.name || ac.fallback || ac.id;
                        const baseDisplay = tKey && safeT(tKey, fallbackName) !== tKey 
                                            ? safeT(tKey, fallbackName) 
                                            : fallbackName;
                        const displayName = (!isCHCountry && JurisdictionRegistry?.getAssetClassLabel && activePack)
                                            ? JurisdictionRegistry.getAssetClassLabel(activePack, ac.id, uiLang, baseDisplay)
                                            : baseDisplay;
                        return <option key={ac.id} value={ac.id}>{displayName}</option>;
                    });
                })()}
              </select>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
              <div className="flex flex-col justify-end h-full">
                <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('currency', 'Währung')}</label>
                <select
                  className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs font-mono font-bold"
                  value={activeNodeCurrency}
                  onChange={e => {
                    const nextCur = e.target.value;
                    if (String(nextCur).toUpperCase() === String(assetBaseCurrency).toUpperCase()) {
                      handlePropChange({ currency: nextCur, exchangeRate: 1 });
                    } else {
                      const estRate = estimateOfflineCrossRate(nextCur, assetBaseCurrency) || 1;
                      handlePropChange({ currency: nextCur, exchangeRate: estRate });
                    }
                  }}
                >
                  {Array.from(new Set([assetBaseCurrency, 'EUR', 'CHF', 'USD', 'GBP', 'JPY', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK'])).map(c => (
                    <option key={c} value={c}>{c}{c === assetBaseCurrency ? ` (${safeT('labelBaseShort', 'Basis')})` : ''}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col justify-end h-full relative group">
                {isNodeForeignCurrency ? (
                  <>
                    <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate" title={safeT('propTrackRateTitle', 'Genereller Tracking-Kurs')}>
                      {safeT('propCurrentRate', 'Kurs')} ({activeNodeCurrency} → {assetBaseCurrency})
                    </label>
                    <div className="relative">
                        <input type="number" inputMode="decimal" step="any" className="w-full p-1.5 pl-2 pr-7 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs text-xs tabular-nums focus:ring-2 focus:ring-blue-500 outline-none" value={selectedNode.exchangeRate ?? ''} onChange={e => handlePropChange('exchangeRate', e.target.value)} onBlur={e => { if (syncExchangeRates) syncExchangeRates(activeNodeCurrency, e.target.value); }} />
                        <button type="button" onMouseDown={(e) => { e.preventDefault(); }} onClick={handleQuickFX} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-500 transition-colors cursor-pointer p-0.5" title={safeT('titleUpdateRate', "Kurs aktualisieren")}><Icon name="RefreshCw" size={12} /></button>
                    </div>
                  </>
                ) : (
                  <>
                    <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">
                      {safeT('labelBaseCurrency', 'Basiswährung')}
                    </label>
                    <div className="w-full p-1.5 px-2.5 border border-emerald-200 dark:border-emerald-800/60 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-mono font-bold flex items-center justify-between">
                      <span>1 : 1 ({assetBaseCurrency})</span>
                      <Icon name="CheckCircle" size={12} className="shrink-0" />
                    </div>
                  </>
                )}
              </div>
            </div>
            
            {/* KOMPAKTE CHECKBOXEN FÜR LIQUIDITÄT, ARCHIVIERUNG & SCHNELLZUGRIFF */}
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs hover:border-blue-500 transition-colors">
                <input type="checkbox" checked={selectedNode.isLiquid || false} onChange={e => handlePropChange('isLiquid', e.target.checked)} className="w-3.5 h-3.5 text-blue-600 rounded focus:ring-blue-500 shrink-0" /> 
                <span className="text-[11px] font-medium leading-tight text-gray-900 dark:text-gray-200 truncate">{safeT('isLiquid', 'Liquides Mittel')}</span>
              </label>

              <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg cursor-pointer shadow-xs hover:border-blue-500 transition-colors">
                <input type="checkbox" checked={selectedNode.isArchived || false} onChange={e => handlePropChange('isArchived', e.target.checked)} className="w-3.5 h-3.5 text-blue-600 rounded focus:ring-blue-500 shrink-0" /> 
                <span className="text-[11px] font-medium leading-tight text-gray-900 dark:text-gray-200 flex items-center gap-1 truncate">
                    <Icon name="Archive" size={11} className="shrink-0"/> <span className="truncate">{safeT('isArchived', 'Archiviert')}</span>
                </span>
              </label>

              <label className={`flex items-center gap-1.5 p-1.5 px-2 border rounded-lg cursor-pointer shadow-xs transition-colors ${selectedNode.isPinned ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700' : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-amber-400'}`}>
                <input type="checkbox" checked={selectedNode.isPinned || false} onChange={e => handlePropChange('isPinned', e.target.checked)} className="w-3.5 h-3.5 text-amber-500 rounded focus:ring-amber-500 shrink-0" /> 
                <span className="text-[11px] font-semibold leading-tight text-gray-900 dark:text-gray-200 flex items-center gap-1 truncate">
                    <Icon name="Bookmark" size={11} className="text-amber-500 shrink-0"/>
                    <span className="truncate">{safeT('propPinShort', 'Anpinnen')}</span>
                </span>
              </label>

              {(allowWatchlistOpt || selectedNode.isWatchlist) && (
                <label className={`flex items-center gap-1.5 p-1.5 px-2 border rounded-lg cursor-pointer shadow-xs transition-colors ${selectedNode.isWatchlist ? 'bg-indigo-50/80 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700' : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-indigo-400'}`} title={safeT('propWatchlistTitle', 'Nur beobachten (zählt nicht zum Gesamtvermögen)')}>
                  <input type="checkbox" checked={selectedNode.isWatchlist || false} onChange={e => { const nextVal = e.target.checked; if (!nextVal && selectedNode.isWatchlist && typeof setModalObj === 'function') { setModalObj({ type: 'promoteWatchlist', asset: selectedNode }); return; } handlePropChange('isWatchlist', nextVal); }} className="w-3.5 h-3.5 text-indigo-600 rounded focus:ring-indigo-500 shrink-0" /> 
                  <span className="text-[11px] font-semibold leading-tight text-gray-900 dark:text-gray-200 flex items-center gap-1 truncate">
                      <Icon name="Activity" size={11} className="text-indigo-500 shrink-0"/>
                      <span className="truncate">{safeT('propWatchlist', 'Watchlist')}</span>
                  </span>
                </label>
              )}
            </div>

            {/* DEDIZIERTER KREDITKARTEN BLOCK */}
            {isCreditCard && (
              <div className="bg-indigo-50/70 dark:bg-slate-800/60 border border-indigo-200 dark:border-slate-700 p-2.5 rounded-xl space-y-2 relative overflow-hidden shadow-xs">
                 <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
                 <h4 className="font-bold text-[10px] text-indigo-900 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                     <Icon name="CreditCard" size={12} className="text-indigo-600 dark:text-indigo-400" /> 
                     {safeT('propCreditCardConfig', 'Kreditkarten-Konfiguration')}
                 </h4>
                 
                 <div>
                    <label className="text-[10px] text-indigo-900 dark:text-indigo-300 font-bold mb-0.5 block uppercase leading-tight">
                        {safeT('propCardLimit', 'Kreditlimite')} ({activeNodeCurrency})
                    </label>
                    <input 
                      type="number" inputMode="decimal" 
                      step="100" 
                      placeholder={safeT('placeholderEgLimit', 'z.B. 5000')} 
                      className="w-full p-1.5 px-2 border border-indigo-200 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 shadow-xs text-xs font-mono tabular-nums" 
                      value={selectedNode.cardLimit ?? ''} 
                      onChange={e => handlePropChange('cardLimit', Number(e.target.value))} 
                    />
                 </div>

                 <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-indigo-900 dark:text-indigo-300 font-bold mb-0.5 block uppercase leading-tight truncate">
                          {safeT('propCardBrand', 'Kartenmarke')}
                      </label>
                      <select 
                        value={selectedNode.cardBrand || 'VISA'} 
                        onChange={e => handlePropChange('cardBrand', e.target.value)}
                        className="w-full p-1.5 border border-indigo-200 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs shadow-xs"
                      >
                        <option value="VISA">VISA</option>
                        <option value="Mastercard">Mastercard</option>
                        <option value="American Express">American Express</option>
                        <option value="Sonstige">{safeT('acOtherLong', 'Sonstige')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] text-indigo-900 dark:text-indigo-300 font-bold mb-0.5 block uppercase leading-tight truncate">
                          {safeT('propCardLast4', 'Letzte 4 Ziffern')}
                      </label>
                      <input 
                        type="text" 
                        maxLength={4}
                        placeholder={safeT('placeholderEgLast4', 'z.B. 4242')} 
                        className="w-full p-1.5 border border-indigo-200 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 shadow-xs text-xs font-mono text-center" 
                        value={selectedNode.cardLast4 || ''} 
                        onChange={e => handlePropChange('cardLast4', e.target.value.replace(/\D/g, ''))} 
                      />
                    </div>
                 </div>

                 <div>
                    <label className="text-[10px] text-indigo-900 dark:text-indigo-300 font-bold mb-0.5 block uppercase leading-tight truncate">
                        {safeT('propLinkedBank', 'Verknüpftes Girokonto (Ausgleich)')}
                    </label>
                    <select 
                      value={selectedNode.linkedBankAccountId || ''} 
                      onChange={e => handlePropChange('linkedBankAccountId', e.target.value)}
                      className="w-full p-1.5 border border-indigo-200 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs shadow-xs"
                    >
                      <option value="">{safeT('optSelectBankAccount', '-- Bankkonto für Abrechnung wählen --')}</option>
                      {allCashAssets.map(asset => (
                        <option key={asset.id} value={asset.id}>{asset.name} ({asset.currency || assetBaseCurrency})</option>
                      ))}
                    </select>
                    <p className="text-[9px] text-gray-500 dark:text-gray-400 mt-0.5 leading-tight">
                      {safeT('descLinkedBankNotice', 'Ermöglicht dem AI Agent den automatischen Ausgleich der Monatsrechnung.')}
                    </p>
                 </div>

                 <div className="pt-1.5 border-t border-indigo-200/60 dark:border-slate-700/80">
                    <div className="flex justify-between text-[10px] font-bold text-slate-800 dark:text-slate-200 mb-1">
                       <span>{safeT('labelCardUsage', 'Aktuelle Auslastung:')}</span>
                       <span className="font-mono">{isPrivacyMode ? `•••• / •••• ${activeNodeCurrency}` : `${cardBalanceRaw.toFixed(2)} / ${cardLimit.toFixed(2)} ${activeNodeCurrency}`}</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden mb-1">
                       <div 
                         className={`h-full rounded-full transition-all duration-300 ${cardUsagePct > 85 ? 'bg-rose-500' : 'bg-indigo-600 dark:bg-indigo-400'}`}
                         style={{ width: `${cardUsagePct}%` }}
                       />
                    </div>
                    <div className="flex justify-between text-[9px] text-gray-500 dark:text-gray-400">
                       <span>{cardUsagePct.toFixed(1)}% {safeT('labelCardUsedPct', 'beansprucht')}</span>
                       <span>{safeT('labelRestShort', 'Rest')}: {isPrivacyMode ? `•••• ${activeNodeCurrency}` : `${availableCardAmount.toFixed(2)} ${activeNodeCurrency}`}</span>
                    </div>
                 </div>
              </div>
            )}

            {['fund', 'stock', 'crypto', 'pension_fund', 'pension_3a_fund', 'managed_fund', 'pension_3a_managed'].includes(selectedNode.assetClass) && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                        <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('ticker', 'Ticker (API)')}</label>
                        <input className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs focus:ring-2 focus:ring-blue-500 outline-none transition-shadow text-xs uppercase" placeholder={({ DE: 'z.B. SAP.XETRA', AT: 'z.B. EBS.VI', FR: 'z.B. MC.PA', IT: 'z.B. ENEL.MI', ES: 'z.B. SAN.MC', UK: 'z.B. SHEL.LSE', US: 'z.B. AAPL.US', CH: 'z.B. NESN.SW' }[assetHomeCountry]) || 'z.B. AAPL.US'} value={selectedNode.ticker || ''} onChange={e => handlePropChange('ticker', e.target.value.toUpperCase())} />
                    </div>
                    <div>
                        <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase leading-tight truncate">{safeT('isin', 'ISIN (Optional)')}</label>
                        <input className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-xs focus:ring-2 focus:ring-blue-500 outline-none transition-shadow text-xs uppercase" placeholder={({ DE: 'z.B. DE0007164600', AT: 'z.B. AT0000652011', FR: 'z.B. FR0000121014', IT: 'z.B. IT0003128367', ES: 'z.B. ES0113900J37', UK: 'z.B. GB00BP6MXD84', US: 'z.B. US0378331005', CH: 'z.B. CH0038863350' }[assetHomeCountry]) || 'z.B. IE00BK5BQT80'} value={selectedNode.isin || ''} onChange={e => handlePropChange('isin', e.target.value.toUpperCase())} />
                    </div>
                  </div>
                  {renderLogoManagerCard(selectedNode, handlePropChange)}
                </>
            )}

            {(selectedNode.assetClass === 'fund' || selectedNode.assetClass === 'stock' || selectedNode.assetClass === 'crypto' || selectedNode.assetClass === 'pension_fund' || selectedNode.assetClass === 'pension_3a_fund') && (
              <div className="bg-yellow-50 dark:bg-slate-800/50 border border-yellow-200 dark:border-slate-600 p-2.5 rounded-xl space-y-2 relative overflow-hidden">
                 <div className="absolute top-0 left-0 w-1 h-full bg-yellow-400"></div>
                 <h4 className="font-bold text-[10px] text-yellow-800 dark:text-yellow-500 uppercase tracking-wider flex items-center gap-1.5">
                     <Icon name="TrendingUp" size={12}/> {safeT('propSecurityStatus', 'Wertpapier Status')}
                 </h4>
                 
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                   <div className="flex flex-col justify-end h-full min-w-0">
                     <label className="text-[10px] text-yellow-800 dark:text-yellow-600/80 font-bold mb-0.5 block uppercase leading-tight truncate" title={safeT('propCurrentShares', 'Aktuelle Stückzahl')}>
                         {safeT('propCurrentShares', 'Stückzahl')}
                     </label>
                     <div className="w-full p-1.5 px-2 border border-yellow-200/60 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono shadow-inner select-all tabular-nums truncate">
                         {isPrivacyMode ? '••••' : actualShares.toLocaleString('de-CH', { minimumFractionDigits: 0, maximumFractionDigits: 4 })}
                     </div>
                   </div>
                   <div className="flex flex-col justify-end h-full min-w-0">
                     <label className="text-[10px] text-yellow-800 dark:text-yellow-600/80 font-bold mb-0.5 block uppercase leading-tight truncate" title={safeT('propCurrentPrice', 'Aktueller Preis')}>
                         {safeT('propCurrentPrice', 'Aktueller Preis')}
                     </label>
                     <div className="w-full p-1.5 px-2 border border-yellow-200/60 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono shadow-inner select-all tabular-nums truncate flex items-center justify-between gap-1">
                         <span className="truncate">{isPrivacyMode ? '••••' : actualPrice.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</span>
                         <span className="text-[9px] font-bold text-gray-400 shrink-0">{activeNodeCurrency}</span>
                     </div>
                   </div>
                 </div>
              </div>
            )}
            
            {(selectedNode.assetClass === 'fund' || selectedNode.assetClass === 'stock' || selectedNode.assetClass === 'managed_fund') && (() => {
              const parsedMonths = new Set(
                String(selectedNode.payoutMonths || '')
                  .split(/[^0-9]+/)
                  .map(x => parseInt(x, 10))
                  .filter(m => m >= 1 && m <= 12)
              );
              const toggleMonth = (m) => {
                const next = new Set(parsedMonths);
                if (next.has(m)) next.delete(m); else next.add(m);
                const sorted = Array.from(next).sort((a, b) => a - b);
                handlePropChange('payoutMonths', sorted.join(','));
              };
              const calcFromHistory12M = () => {
                const cutoff = new Date();
                cutoff.setFullYear(cutoff.getFullYear() - 1);
                const cutoffStr = cutoff.toISOString().split('T')[0];
                const divs = (selectedNode.bookings || []).filter(b => b.type === 'Dividende' && b.date >= cutoffStr);
                if (divs.length === 0) {
                  if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgNoDivHistory12M', 'Keine Dividendenbuchungen in den letzten 12 Monaten gefunden.'), 'warning');
                  return;
                }
                const divSum = divs.reduce((s, b) => s + Number(b.amount || 0), 0);
                const curValRaw = actualShares > 0 && actualPrice > 0 ? actualShares * actualPrice : Math.abs(getAssetRawValueAtDate(selectedNode, todayStr));
                const monthsSet = new Set(divs.map(b => parseInt(String(b.date || '').split('-')[1], 10)).filter(m => m >= 1 && m <= 12));
                const updates = {};
                if (curValRaw > 0 && divSum > 0) updates.forwardYield = Number(((divSum / curValRaw) * 100).toFixed(2));
                if (monthsSet.size > 0) updates.payoutMonths = Array.from(monthsSet).sort((a, b) => a - b).join(',');
                handlePropChange(updates);
                if (typeof window !== 'undefined' && window.showToast) {
                  window.showToast(`${safeT('msgDivAutoCalculated', 'Aus 12M-Historie berechnet')}: ${updates.forwardYield ?? '-'}% (${monthsSet.size}M)`, 'success');
                }
              };
              const monthLabels = ['J','F','M','A','M','J','J','A','S','O','N','D'];
              const taxPresets = [
                { label: 'CH 35%', val: 35 },
                { label: 'US 15%', val: 15 },
                { label: 'US 30%', val: 30 },
                { label: 'DE 26.4%', val: 26.375 },
                { label: 'IE 0%', val: 0 }
              ];
              return (
              <div className="bg-blue-50 dark:bg-slate-800/50 border border-blue-200 dark:border-slate-600 p-2.5 rounded-xl space-y-2 relative overflow-hidden">
                 <div className="absolute top-0 left-0 w-1 h-full bg-blue-400"></div>
                 <div className="flex items-center justify-between gap-1">
                   <h4 className="font-bold text-[10px] text-blue-800 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                       <Icon name="Calendar" size={12}/> {safeT('propForwardYield', 'Dividenden Prognose')}
                   </h4>
                   <button
                     type="button"
                     onClick={calcFromHistory12M}
                     className="px-1.5 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                     title={safeT('titleCalcDivFrom12M', 'Rendite & Zahlmonate automatisch aus den Dividenden der letzten 12 Monate berechnen')}
                   >
                     <Icon name="Sparkles" size={9} /> 12M Auto
                   </button>
                 </div>
                 
                 <div className="grid grid-cols-2 gap-2 items-end">
                   <div className="flex flex-col justify-end h-full min-w-0">
                     <label className="text-[10px] text-blue-800 dark:text-blue-400 font-bold mb-0.5 block uppercase leading-tight truncate">
                         {safeT('propExpectedYield', 'Erw. Rendite')}
                     </label>
                     <div className="relative">
                       <input type="number" inputMode="decimal" step="any" placeholder={safeT('placeholderEgYield', '3.5')} className="w-full p-1.5 pl-2 pr-6 border border-blue-300/60 dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 shadow-xs text-xs tabular-nums" value={selectedNode.forwardYield ?? ''} onChange={e => handlePropChange('forwardYield', e.target.value)} />
                       <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400 pointer-events-none">%</span>
                     </div>
                   </div>
                   
                   <div className="flex flex-col justify-end h-full min-w-0" title={safeT('titleTaxDeduction', 'Temporärer Steuerabzug am Zahltag (z.B. 35% Verrechnungssteuer, 30% US-Abzug)')}>
                      <label className="text-[10px] text-blue-800 dark:text-blue-400 font-bold mb-0.5 block uppercase leading-tight truncate">
                          {safeT('propTotalTaxes', 'Steuer-Total')}
                      </label>
                      <div className="relative">
                        <input type="number" inputMode="decimal" step="any" placeholder={safeT('placeholderEgTaxes', '35')} className="w-full p-1.5 pl-2 pr-6 border border-blue-300/60 dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 shadow-xs text-xs tabular-nums" value={selectedNode.totalTaxes ?? ''} onChange={e => handlePropChange('totalTaxes', e.target.value)} />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400 pointer-events-none">%</span>
                      </div>
                   </div>

                   {/* Steuer-Presets */}
                   <div className="col-span-2 flex flex-wrap gap-1">
                     {taxPresets.map(tp => (
                       <button
                         key={tp.label}
                         type="button"
                         onClick={() => handlePropChange('totalTaxes', tp.val)}
                         className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${Number(selectedNode.totalTaxes) === tp.val ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-slate-700 hover:border-blue-400'}`}
                       >
                         {tp.label}
                       </button>
                     ))}
                   </div>

                   {/* 12 Anklickbare Monats-Pills + Schnellwahl */}
                   <div className="flex flex-col justify-end h-full col-span-2 space-y-1">
                     <div className="flex items-center justify-between gap-1">
                       <label className="text-[10px] text-blue-800 dark:text-blue-400 font-bold uppercase leading-tight truncate">
                           {safeT('propPayoutMonths', 'Zahlmonate')}
                       </label>
                       <div className="flex gap-1">
                         {[
                           { l: 'Mtl', v: '1,2,3,4,5,6,7,8,9,10,11,12' },
                           { l: 'Qtl', v: '3,6,9,12' },
                           { l: 'Hj', v: '6,12' },
                           { l: 'Jrl', v: '5' }
                         ].map(pr => (
                           <button
                             key={pr.l}
                             type="button"
                             onClick={() => handlePropChange('payoutMonths', pr.v)}
                             className="px-1.5 py-0.2 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-slate-700 text-[9px] font-bold text-blue-600 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
                           >
                             {pr.l}
                           </button>
                         ))}
                       </div>
                     </div>
                     <div className="grid grid-cols-6 gap-1">
                       {monthLabels.map((lbl, idx) => {
                         const mNum = idx + 1;
                         const active = parsedMonths.has(mNum);
                         return (
                           <button
                             key={mNum}
                             type="button"
                             onClick={() => toggleMonth(mNum)}
                             className={`py-1 rounded text-[10px] font-bold font-mono transition-colors cursor-pointer border ${
                               active
                                 ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                 : 'bg-white dark:bg-slate-900 text-gray-500 dark:text-gray-400 border-blue-200/70 dark:border-slate-700 hover:border-blue-400'
                             }`}
                             title={`${safeT('month' + String(mNum).padStart(2, '0'), 'Monat ' + mNum)}`}
                           >
                             {mNum}·{lbl}
                           </button>
                         );
                       })}
                     </div>
                   </div>
                 </div>
                 <div className="text-[9px] text-blue-600/70 dark:text-blue-400/70 leading-tight">
                    {safeT('descTaxesNotice', 'Quell- + Verrechnungssteuer zur Netto-Prognose.')}
                 </div>
              </div>
              );
            })()}

            {/* KLASSENSPEZIFISCHE ZUSATZFELDER (TER, IBAN, ZINS & FÄLLIGKEIT) */}
            {['fund', 'managed_fund', 'pension_fund', 'pension_3a_fund', 'pension_3a_managed'].includes(selectedNode.assetClass) && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">TER (p.a.)</label>
                  <div className="relative">
                    <input type="number" inputMode="decimal" step="0.01" placeholder="0.22" className="w-full p-1.5 pl-2 pr-6 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs tabular-nums" value={selectedNode.ter ?? ''} onChange={e => handlePropChange('ter', e.target.value)} />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">%</span>
                  </div>
                </div>
                <div>
                  <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">{safeT('propTargetWeight', 'Zielgewicht')}</label>
                  <div className="relative">
                    <input type="number" inputMode="decimal" step="0.5" min="0" max="100" placeholder="5.0" className="w-full p-1.5 pl-2 pr-6 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs tabular-nums" value={selectedNode.targetWeight ?? ''} onChange={e => handlePropChange('targetWeight', e.target.value)} />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">%</span>
                  </div>
                </div>
              </div>
            )}

            {['stock', 'crypto'].includes(selectedNode.assetClass) && (
              <div>
                <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">{safeT('propTargetWeight', 'Zielgewicht am Portfolio')}</label>
                <div className="relative">
                  <input type="number" inputMode="decimal" step="0.5" min="0" max="100" placeholder="5.0" className="w-full p-1.5 pl-2 pr-6 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs tabular-nums" value={selectedNode.targetWeight ?? ''} onChange={e => handlePropChange('targetWeight', e.target.value)} />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">%</span>
                </div>
              </div>
            )}

            {/* REBALANCING-HINWEIS WENN ZIELGEWICHT GESETZT */}
            {Number(selectedNode.targetWeight) > 0 && (() => {
              const allActive = getAllAssets(data?.banks || []).filter(a => !a.isArchived && !a.isWatchlist);
              const baseCur = data?.settings?.baseCurrency || 'CHF';
              const totalW = allActive.reduce((s, a) => {
                const v = getAssetValueAtDate(a, todayStr, allActive, baseCur);
                return s + (v > 0 ? v : 0);
              }, 0);
              const thisW = getAssetValueAtDate(selectedNode, todayStr, allActive, baseCur);
              const curPct = totalW > 0 ? (thisW / totalW) * 100 : 0;
              const targetVal = totalW * (Number(selectedNode.targetWeight) / 100);
              const diffVal = targetVal - thisW;
              const fx = parseFloat(String(selectedNode.exchangeRate || 1).replace(',', '.')) || 1;
              const priceInBase = actualPrice * (selectedNode.currency && selectedNode.currency !== baseCur ? fx : 1);
              const diffShares = priceInBase > 0 ? (diffVal / priceInBase) : null;
              return (
                <div className={`p-2 rounded-xl border text-[10px] space-y-0.5 ${Math.abs(curPct - Number(selectedNode.targetWeight)) <= 1 ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800/80 border-gray-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}>
                  <div className="flex justify-between font-bold">
                    <span>{safeT('propRebalancing', 'Rebalancing')}: {curPct.toFixed(1)}% / {Number(selectedNode.targetWeight).toFixed(1)}%</span>
                    <span className={`font-mono ${diffVal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {isPrivacyMode ? `•••• ${baseCur}` : `${diffVal >= 0 ? '+' : ''}${(typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(diffVal, baseCur, data?.settings || {}, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : `${diffVal.toLocaleString('de-CH', { maximumFractionDigits: 0 })} ${baseCur}`}`}
                    </span>
                  </div>
                  {diffShares !== null && Math.abs(diffShares) >= 0.05 && (
                    <div className="text-[9px] font-mono opacity-80">
                      ≈ {isPrivacyMode ? '••••' : `${diffShares >= 0 ? '+' : ''}${diffShares.toFixed(1)}`} {safeT('labelPcs', 'Stk.')} {diffShares >= 0 ? safeT('rebalBuy', 'zukaufen') : safeT('rebalReduce', 'reduzieren')}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* KURS-ALARME FÜR WERTSCHRIFTEN */}
            {['fund', 'stock', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(selectedNode.assetClass) && (
              <div className="bg-amber-50/60 dark:bg-slate-800/50 border border-amber-200 dark:border-slate-700 p-2.5 rounded-xl space-y-1.5 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1 h-full bg-amber-400"></div>
                <h4 className="font-bold text-[10px] text-amber-800 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Icon name="Bell" size={11} /> {safeT('propPriceAlerts', 'Kurs-Alarme')} ({activeNodeCurrency})
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propAlertLow', 'Alarm unter')}</label>
                    <input type="number" inputMode="decimal" step="any" placeholder="min." className="w-full p-1 px-2 border border-amber-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" value={selectedNode.alertLow ?? ''} onChange={e => handlePropChange('alertLow', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propAlertHigh', 'Alarm über')}</label>
                    <input type="number" inputMode="decimal" step="any" placeholder="max." className="w-full p-1 px-2 border border-amber-200 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" value={selectedNode.alertHigh ?? ''} onChange={e => handlePropChange('alertHigh', e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            {/* IBAN MIT KOPIER-BUTTON FÜR BANKKONTEN */}
            {['cash', 'pension_cash', 'pension_3a_cash'].includes(selectedNode.assetClass || 'cash') && (
              <div>
                <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">IBAN / {safeT('propAccountNo', 'Konto-Nr.')}</label>
                <div className="relative">
                  <input type="text" placeholder="CH93 0076 2011 6238 5295 7" className="w-full p-1.5 pl-2 pr-7 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs font-mono uppercase" value={selectedNode.iban || ''} onChange={e => handlePropChange('iban', e.target.value.toUpperCase())} />
                  {selectedNode.iban && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(selectedNode.iban);
                        if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT('msgCopied', 'IBAN kopiert'), 'success');
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-500 p-0.5 cursor-pointer"
                      title={safeT('btnCopy', 'Kopieren')}
                    >
                      <Icon name="Copy" size={12} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ZINSSATZ & FÄLLIGKEIT FÜR HYPOTHEKEN / FESTGELD / KONTEN */}
            {['mortgage', 'cash', 'pension_cash', 'pension_3a_cash'].includes(selectedNode.assetClass || 'cash') && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">{safeT('propInterestRate', 'Zinssatz')}</label>
                  <div className="relative">
                    <input type="number" inputMode="decimal" step="0.01" placeholder="1.45" className="w-full p-1.5 pl-2 pr-6 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs tabular-nums" value={selectedNode.interestRate ?? ''} onChange={e => handlePropChange('interestRate', e.target.value)} />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">%</span>
                  </div>
                </div>
                <div>
                  <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">{safeT('propMaturityDate', 'Fälligkeit')}</label>
                  <FormattedDateInput compact={true} settings={data?.settings} className="w-full p-1.5 px-1.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-[11px] font-mono tabular-nums" value={selectedNode.maturityDate || ''} onChange={e => handlePropChange('maturityDate', e.target.value)} />
                </div>
              </div>
            )}

            {/* PK- / VORSORGE-AUSWEISDATEN (PENSION PROFILE — DIREKT IN INNERER DATENHALTUNG) */}
            {['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'].includes(selectedNode.assetClass || '') && (() => {
              const pp = selectedNode.pensionProfile || {};
              const hasAnyPkData = Object.keys(pp).some(k => !['updatedAt', 'currency'].includes(k) && pp[k] !== null && pp[k] !== undefined && pp[k] !== '');
              const updatePkField = (field, rawVal) => {
                const numericFields = [
                  'totalCapital', 'mandatoryBvgCapital', 'extraMandatoryCapital', 'additionalAccountsCapital',
                  'maxBuyInPotential', 'wefWithdrawalAmount', 'projectedCapitalAtRetirement',
                  'projectedAnnualPension', 'projectedMonthlyPension', 'conversionRatePct',
                  'interestRatePct', 'retirementAge', 'annualEmployeeContribution',
                  'annualEmployerContribution', 'insuredSalary'
                ];
                let parsedVal = rawVal;
                if (numericFields.includes(field)) {
                  parsedVal = rawVal === '' ? null : Number(String(rawVal).replace(',', '.'));
                  if (parsedVal !== null && !isFinite(parsedVal)) parsedVal = null;
                }
                const nextProfile = {
                  ...pp,
                  currency: pp.currency || selectedNode.currency || data?.settings?.baseCurrency || 'CHF',
                  [field]: parsedVal,
                  updatedAt: new Date().toISOString()
                };
                if (field === 'projectedAnnualPension' && parsedVal !== null) {
                  nextProfile.projectedMonthlyPension = Number((parsedVal / 12).toFixed(2));
                } else if (field === 'projectedMonthlyPension' && parsedVal !== null) {
                  nextProfile.projectedAnnualPension = Number((parsedVal * 12).toFixed(2));
                }
                handlePropChange('pensionProfile', nextProfile);
              };

              return (
                <details open={hasAnyPkData} className="bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/60 rounded-xl p-2.5 space-y-2 relative overflow-hidden">
                  <summary className="cursor-pointer list-none flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-teal-800 dark:text-teal-300 select-none">
                    <span className="flex items-center gap-1.5">
                      <Icon name="ShieldCheck" size={12} className="text-teal-600 dark:text-teal-400" />
                      {safeT('propPensionProfileTitle', 'PK- / Vorsorge-Ausweisdaten')}
                    </span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
                      {pp.asOfDate || safeT('propPensionProfileEmpty', 'Optional')}
                    </span>
                  </summary>

                  <div className="pt-1.5 space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-0.5 truncate">{safeT('pkAsOfDate', 'Ausweis-Stichtag')}</label>
                        <FormattedDateInput
                          compact={true}
                          settings={data?.settings}
                          className="w-full p-1 px-1.5 border border-teal-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-[11px] font-mono tabular-nums"
                          value={pp.asOfDate || ''}
                          onChange={e => updatePkField('asOfDate', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-0.5 truncate">{safeT('pdfPlanTypeLabel', 'Plan-Typ')}</label>
                        <select
                          className="w-full p-1 px-1.5 border border-teal-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-[11px]"
                          value={pp.planType || 'obligatory_extra'}
                          onChange={e => updatePkField('planType', e.target.value)}
                        >
                          <option value="obligatory_extra">{safeT('pkPlanObligExtra', 'Oblig. + Überoblig.')}</option>
                          <option value="bvg_only">{safeT('pkPlanBvgOnly', 'Nur BVG-Oblig.')}</option>
                          <option value="1e_plan">{safeT('pkPlan1e', '1e-Kaderplan')}</option>
                          <option value="vested_benefits">{safeT('pkPlanVested', 'Freizügigkeit')}</option>
                          <option value="pillar_3a">{safeT('pkPlan3a', 'Säule 3a')}</option>
                          <option value="pillar_3b">{safeT('pkPlan3b', 'Säule 3b')}</option>
                          <option value="mixed">{safeT('pkPlanMixed', 'Gemischt')}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { f: 'totalCapital', l: safeT('pkTotalCapital', 'Altersguthaben') },
                        { f: 'mandatoryBvgCapital', l: safeT('pkMandatoryBvg', 'BVG-Obligatorium') },
                        { f: 'extraMandatoryCapital', l: safeT('pkExtraMandatory', 'Überobligatorium') },
                        { f: 'additionalAccountsCapital', l: safeT('pkAdditionalPots', 'Zusatz / 1e-Plan') },
                        { f: 'maxBuyInPotential', l: safeT('pkMaxBuyIn', 'Max. Einkauf') },
                        { f: 'wefWithdrawalAmount', l: safeT('pkWefWithdrawal', 'WEF-Vorbezug') },
                        { f: 'projectedCapitalAtRetirement', l: safeT('pkProjCapital', 'Proj. Kapital') },
                        { f: 'projectedAnnualPension', l: safeT('pkProjAnnualPension', 'Proj. Jahresrente') },
                        { f: 'projectedMonthlyPension', l: safeT('pkProjMonthlyPension', 'Proj. Monatsrente') },
                        { f: 'conversionRatePct', l: safeT('pkConversionRate', 'Umwandlungssatz %') },
                        { f: 'annualEmployeeContribution', l: safeT('pkContribEmployee', 'Beitrag AN / J.') },
                        { f: 'annualEmployerContribution', l: safeT('pkContribEmployer', 'Beitrag AG / J.') },
                        { f: 'insuredSalary', l: safeT('pkInsuredSalary', 'Vers. Lohn') },
                        { f: 'retirementAge', l: safeT('pkRetirementAge', 'Rentenalter') }
                      ].map(item => (
                        <div key={item.f}>
                          <label className="block text-[9px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-0.5 truncate" title={item.l}>{item.l}</label>
                          <input
                            type="number" inputMode="decimal"
                            step="any"
                            placeholder="–"
                            className="w-full p-1 px-1.5 border border-teal-200/80 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-[11px] font-mono tabular-nums"
                            value={pp[item.f] ?? ''}
                            onChange={e => updatePkField(item.f, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-0.5 truncate">{safeT('pdfInstituteStructureLabel', 'Instituts-Struktur / Notiz')}</label>
                      <textarea
                        rows={2}
                        className="w-full p-1.5 border border-teal-200/80 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-[11px]"
                        placeholder={safeT('pkNotesPlaceholder', 'z.B. Oblig. als Teilmenge, Projektionszins 2%')}
                        value={pp.extractionNotes || ''}
                        onChange={e => updatePkField('extractionNotes', e.target.value)}
                      />
                    </div>
                  </div>
                </details>
              );
            })()}

            {/* FREIE ASSET-TAGS (#Monatszahler, #REIT, #Kern) */}
            <div>
              <label className="block text-gray-500 dark:text-gray-400 text-[10px] font-bold mb-1 uppercase truncate">{safeT('propAssetTags', 'Asset-Tags (für Filter & Copilot)')}</label>
              <input
                type="text"
                placeholder="#Monatszahler #REIT #Kern"
                className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-xs"
                value={selectedNode.tags || ''}
                onChange={e => handlePropChange('tags', e.target.value)}
              />
            </div>
          </>
      );
  };

  return (
    <>
      <style>{`
        .custom-tree-scrollbar::-webkit-scrollbar { width: 5px; height: 5px; }
        .custom-tree-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-tree-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.3); border-radius: 10px; }
        .dark .custom-tree-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(71, 85, 105, 0.4); }
        .custom-tree-scrollbar::-webkit-scrollbar-thumb:hover { background-color: rgba(107, 114, 128, 0.6); }
      `}</style>
      
      <div className={containerClass}>
        {!isMobile ? (
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-slate-700 pb-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0 pr-2">
                  <Icon name={selectedNode.selectedBooking ? "Edit" : "Settings"} size={13} className="text-gray-500 shrink-0" />
                  <h3 className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px] truncate">
                      {selectedNode.budgetType ? safeT('budgetDetails', 'Budget Details') : 
                       selectedNode.selectedBooking ? (selectedNode.selectedBooking._isBal ? safeT('editBalance', 'Saldo bearbeiten') : safeT('editBooking', 'Buchung bearbeiten')) : 
                       selectedNode.type === 'bank' ? safeT('propBankTitle', 'Institut & Gebühren') : 
                       selectedNode.type === 'category' ? safeT('category', 'Kategorie') : 
                       safeT('propEditorTitle', 'Eigenschaften')}
                  </h3>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                 <AutoSaveIndicator />
                 {selectedNode.selectedBooking && (
                     <button
                       type="button"
                       onClick={() => setSelectedNode({ ...selectedNode, selectedBooking: null })}
                       className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200/80 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                       title={safeT('titleCloseEditor', "Buchung schließen")}
                     >
                       <Icon name="X" size={14} />
                     </button>
                 )}
                 {typeof onClose === 'function' && (
                     <button
                       type="button"
                       onClick={onClose}
                       className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-200/80 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                       title={safeT('titleHidePropsPanel', "Eigenschaften ausblenden")}
                     >
                       <Icon name={selectedNode.selectedBooking ? "ChevronRight" : "X"} size={14} />
                     </button>
                 )}
              </div>
          </div>
        ) : null}
        
        <div
          className={isMobile ? "flex-1 min-h-0 overflow-y-auto overscroll-contain finspa-scrollbar p-4 space-y-3 pb-8" : "space-y-3 pb-6"}
          style={isMobile ? { WebkitOverflowScrolling: 'touch' } : undefined}
        >
          {renderContent()}
        </div>

        {isMobile && typeof onClose === 'function' && (
          <div className="px-4 py-3 bg-gray-50/95 dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <Icon name="Check" size={14} />
              <span>{safeT('labelAutoSave', 'Auto-Save')}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              {safeT('btnDoneClose', 'Fertig / Schliessen')}
            </button>
          </div>
        )}
      </div>
    </>
  );
};

module.exports = PropertyEditor;