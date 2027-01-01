/**
 * @file BookkeeperHomeDashboard.jsx
 * @description Aufgeräumtes Start-Dashboard für das Profil "Basis · Kontoführung & Budget" (RC16 Welle 4).
 * Zeigt Konten, Kreditkarten, monatlichen Budget-Saldo, Schnellaktionen (Touch-optimiert für Android)
 * und die letzten 10 Buchungen kontoübergreifend auf einen Blick.
 */

const React = require('react');
const { useMemo } = React;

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

const Icon = getModule('Icons.jsx', () => require('./Icons.jsx')) || (({ name }) => <span>[{name}]</span>);
const DataEngine = getModule('DataEngine.jsx', () => require('../data/DataEngine.jsx')) || {};
const { getAssetValueAtDate = () => 0, getAssetRawValueAtDate = () => 0 } = DataEngine;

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

const BookkeeperHomeDashboard = ({
  data,
  activeAssets = [],
  setSelectedNode,
  setActiveReport,
  setViewMode,
  setModalObj,
  fCur,
  t
}) => {
  const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const todayStr = getLocalTodayStr();

  const summary = useMemo(() => {
    const accounts = (activeAssets || []).map(asset => {
      const valBase = Number(getAssetValueAtDate(asset, todayStr, activeAssets, baseCurrency) || 0);
      const valRaw = Number(getAssetRawValueAtDate(asset, todayStr) || 0);
      const isCard = asset.assetClass === 'credit_card';
      const isDebt = isCard || asset.assetClass === 'mortgage' || valBase < 0;
      const cardLimit = isCard ? Number(asset.cardLimit || 0) : 0;
      const usedPct = (isCard && cardLimit > 0) ? Math.min(100, Math.round((Math.abs(valRaw) / cardLimit) * 100)) : 0;
      return {
        asset,
        valBase,
        valRaw,
        isCard,
        isDebt,
        cardLimit,
        usedPct
      };
    });

    const cashTotal = accounts
      .filter(a => a.asset.assetClass === 'cash' && a.valBase > 0)
      .reduce((s, a) => s + a.valBase, 0);

    const debtTotal = accounts
      .filter(a => a.isDebt)
      .reduce((s, a) => s + Math.abs(a.valBase < 0 ? a.valBase : (a.asset.assetClass === 'mortgage' ? a.valBase : 0)), 0);

    const netTotal = accounts.reduce((s, a) => s + a.valBase, 0);

    // Monatlicher Budget-Saldo
    const b = data?.budget || {};
    const incMonthly = (b.incomeSources || []).reduce((s, x) => s + toMonthlyAmount(x), 0);
    const expMonthly = (b.expenses || []).reduce((s, x) => s + toMonthlyAmount(x), 0)
      + (b.subscriptions || []).reduce((s, x) => s + toMonthlyAmount(x), 0);
    const budgetNet = incMonthly - expMonthly;
    const hasBudget = incMonthly > 0 || expMonthly > 0;

    // Letzte 10 Buchungen kontoübergreifend
    const allRecent = [];
    (activeAssets || []).forEach(asset => {
      (asset.bookings || []).forEach(bk => {
        if (!bk || bk._isAutoValuation) return;
        allRecent.push({
          booking: bk,
          asset,
          date: bk.date || '',
          ts: bk._timestamp || 0
        });
      });
    });
    allRecent.sort((a, b) => {
      const dCmp = String(b.date).localeCompare(String(a.date));
      return dCmp !== 0 ? dCmp : (b.ts - a.ts);
    });

    const activeRecurringCount = (data?.recurringBookings || []).filter(r => r && r.active !== false).length;

    return {
      accounts,
      cashTotal,
      debtTotal,
      netTotal,
      incMonthly,
      expMonthly,
      budgetNet,
      hasBudget,
      recentBookings: allRecent.slice(0, 10),
      activeRecurringCount
    };
  }, [activeAssets, data?.budget, data?.recurringBookings, todayStr, baseCurrency]);

  const firstAccountId = summary.accounts[0]?.asset?.id || null;

  const getAssetIcon = (ac) => {
    if (ac === 'credit_card') return 'CreditCard';
    if (ac === 'realestate') return 'Home';
    if (ac === 'mortgage') return 'Landmark';
    return 'Wallet';
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-6">
      {/* 4 Ruhige Kern-KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs border-b-4 border-b-emerald-500">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Icon name="Wallet" size={13} className="text-emerald-500" />
            <span className="truncate">{safeT('bkKpiCash', 'Flüssige Mittel')}</span>
          </div>
          <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1.5 truncate">
            {fCur(summary.cashTotal, baseCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {summary.accounts.filter(a => a.asset.assetClass === 'cash').length} {safeT('bkAccountsUnit', 'Konten')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs border-b-4 border-b-rose-500">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Icon name="CreditCard" size={13} className="text-rose-500" />
            <span className="truncate">{safeT('bkKpiLiabilities', 'Karten & Schulden')}</span>
          </div>
          <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1.5 truncate">
            {fCur(summary.debtTotal, baseCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {summary.accounts.filter(a => a.isCard).length} {safeT('bkCardsUnit', 'Kreditkarte(n)')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs border-b-4 border-b-blue-500">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Icon name="Shield" size={13} className="text-blue-500" />
            <span className="truncate">{safeT('bkKpiNetWorth', 'Netto-Kontostand')}</span>
          </div>
          <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1.5 truncate">
            {fCur(summary.netTotal, baseCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {summary.accounts.length} {safeT('bkActiveEntriesUnit', 'aktive Konten')}
          </div>
        </div>

        <button
          type="button"
          onClick={() => { setViewMode && setViewMode('budget'); setActiveReport && setActiveReport(null); setSelectedNode && setSelectedNode(null); }}
          className="text-left bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-4 shadow-xs border-b-4 border-b-teal-500 transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Icon name="DollarSign" size={13} className="text-teal-500" />
            <span className="truncate">{safeT('bkKpiBudgetMonthly', 'Budget / Monat')}</span>
          </div>
          <div className={`text-lg sm:text-2xl font-black font-mono tabular-nums mt-1.5 truncate ${
            summary.hasBudget
              ? (summary.budgetNet >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')
              : 'text-slate-400'
          }`}>
            {summary.hasBudget ? `${summary.budgetNet >= 0 ? '+' : ''}${fCur(summary.budgetNet, baseCurrency)}` : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {summary.hasBudget
              ? `${safeT('bkBudgetOutShort', 'Ausgaben')}: ${fCur(summary.expMonthly, baseCurrency)}`
              : safeT('bkBudgetClickHint', 'Budget einrichten →')}
          </div>
        </button>
      </div>

      {/* Schnellaktionen (Android & Desktop Touch-freundlich) */}
      <div className="flex flex-wrap items-center gap-2">
        {firstAccountId ? (
          <button
            type="button"
            onClick={() => setModalObj && setModalObj({ type: 'addBooking', assetId: firstAccountId })}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <Icon name="Plus" size={14} />
            <span>{safeT('bkActionNewBooking', 'Neue Buchung')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setModalObj && setModalObj({ type: 'addBank' })}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <Icon name="Plus" size={14} />
            <span>{safeT('bkActionAddFirstBank', 'Erste Bank anlegen')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setModalObj && setModalObj({ type: 'csvImport' })}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:border-emerald-400 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Icon name="Download" size={14} className="text-blue-500" />
          <span>{safeT('fileImportStandard', 'CSV-Import')}</span>
        </button>

        <button
          type="button"
          onClick={() => setModalObj && setModalObj({ type: 'manageRecurring' })}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:border-emerald-400 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Icon name="RefreshCw" size={14} className="text-emerald-500" />
          <span>{safeT('menuRecurringBookings', 'Daueraufträge')}</span>
          {summary.activeRecurringCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono">
              {summary.activeRecurringCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => { setViewMode && setViewMode('budget'); setActiveReport && setActiveReport(null); setSelectedNode && setSelectedNode(null); }}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:border-emerald-400 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Icon name="DollarSign" size={14} className="text-teal-500" />
          <span>{safeT('viewBudget', 'Budgetverwaltung')}</span>
        </button>

        <button
          type="button"
          onClick={() => setModalObj && setModalObj({ type: 'settings', initialTab: 'profile' })}
          className="ml-auto px-3 py-2 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-blue-400 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Icon name="SlidersHorizontal" size={13} className="text-emerald-500" />
          <span>{safeT('tabProfileDesign', 'Profil & Design')}</span>
        </button>
      </div>

      {/* Hauptbereich: Konten-Karten + Letzte Buchungen */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Konten & Karten */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Icon name="Wallet" size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>{safeT('bkSectionAccounts', 'Meine Konten & Karten')}</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">{summary.accounts.length}</span>
          </div>

          {summary.accounts.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {safeT('bkNoAccountsYet', 'Noch keine Konten vorhanden. Lege links im Strukturbaum deine erste Bank an oder starte den Einrichtungsassistenten.')}
              </p>
              <button
                type="button"
                onClick={() => setModalObj && setModalObj({ type: 'onboarding' })}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Icon name="Sparkles" size={13} />
                <span>{safeT('menuOnboardingWizard', 'Einrichtungsassistent')}</span>
              </button>
            </div>
          ) : (
            <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {summary.accounts.map(({ asset, valBase, valRaw, isCard, cardLimit, usedPct }) => (
                <div
                  key={asset.id}
                  onClick={() => { setActiveReport && setActiveReport(null); setSelectedNode && setSelectedNode({ ...asset, selectedBooking: null }); }}
                  className="p-3.5 rounded-xl bg-gray-50/80 dark:bg-slate-950/60 border border-gray-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 transition-colors cursor-pointer flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isCard
                          ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                          : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                      }`}>
                        <Icon name={getAssetIcon(asset.assetClass)} size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">{asset.name}</div>
                        <div className="text-[10.5px] text-slate-400 truncate">
                          {asset.bankName || asset.currency || baseCurrency}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setModalObj && setModalObj({ type: 'addBooking', assetId: asset.id });
                      }}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:border-emerald-500 text-emerald-600 dark:text-emerald-400 shrink-0 cursor-pointer"
                      title={safeT('bkActionNewBooking', 'Neue Buchung')}
                    >
                      <Icon name="Plus" size={13} />
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 pt-1">
                    <span className={`font-mono font-black text-base tabular-nums ${
                      valBase < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'
                    }`}>
                      {fCur(valBase, baseCurrency)}
                    </span>
                    {asset.currency && asset.currency !== baseCurrency && (
                      <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                        {fCur(valRaw, asset.currency)}
                      </span>
                    )}
                  </div>

                  {isCard && cardLimit > 0 && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full bg-gray-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${usedPct >= 80 ? 'bg-rose-500' : 'bg-indigo-500'}`}
                          style={{ width: `${Math.max(4, usedPct)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-slate-400">
                        <span>{usedPct}%</span>
                        <span>Limit {fCur(cardLimit, asset.currency || baseCurrency)}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Letzte Buchungen */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex items-center justify-between">
            <h3 className="font-black text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Icon name="List" size={15} className="text-blue-500" />
              <span>{safeT('bkSectionRecentBookings', 'Letzte Buchungen')}</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">{summary.recentBookings.length}</span>
          </div>

          {summary.recentBookings.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 italic">
              {safeT('bkNoRecentBookings', 'Noch keine Buchungen erfasst. Klicke auf «Neue Buchung», um deinen ersten Eintrag anzulegen.')}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-slate-800">
              {summary.recentBookings.map(({ booking, asset }, idx) => {
                const isPos = ['Einzahlung', 'Dividende', 'Zinszahlung', 'Abzahlung'].includes(booking.type);
                return (
                  <div
                    key={booking.id || idx}
                    onClick={() => { setActiveReport && setActiveReport(null); setSelectedNode && setSelectedNode({ ...asset, selectedBooking: booking }); }}
                    className="px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {booking.subCategory || booking.type}
                        {booking.comment ? <span className="font-normal text-slate-400"> · {booking.comment}</span> : null}
                      </div>
                      <div className="text-[10.5px] text-slate-400 font-mono truncate mt-0.5">
                        {formatDateLocal(booking.date)} · {asset.name}
                      </div>
                    </div>
                    <div className={`font-mono text-xs font-black tabular-nums whitespace-nowrap shrink-0 ${
                      isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}>
                      {isPos ? '+' : '−'}{fCur(Math.abs(Number(booking.amount || 0)), asset.currency || baseCurrency)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

module.exports = BookkeeperHomeDashboard;
