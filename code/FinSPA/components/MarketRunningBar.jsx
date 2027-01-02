/**
 * @file MarketRunningBar.jsx
 * @description Live Börsen-Laufband (Running-Bar) für FinBundle PRO RC10.
 * Vergleicht aktuelle EODHD Live-Kurse (Batch-Abruf) mit dem letzten in FinBundle
 * verbuchten Kurs je Depot-Wertpapier, pausiert bei Hover, springt per Klick zum Asset
 * und füttert gleichzeitig den lokalen Intraday-Snapshot-Cache.
 */

const React = require('react');
const { useState, useEffect, useMemo, useCallback } = React;

const loadDep = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const Icon = loadDep('components/Icons.jsx', './Icons.jsx') || (({ name }) => <span>[{name}]</span>);
const DataEngine = loadDep('data/DataEngine.jsx', '../data/DataEngine.jsx') || {};
const ApiSyncEngine = loadDep('api/ApiSyncEngine.jsx', '../api/ApiSyncEngine.jsx') || null;
const { getAllAssets = () => [], getAssetPriceAtDate = () => 0, getAssetSharesAtDate = () => 0 } = DataEngine;

const SECURITIES_CLASSES = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'];

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const MarketRunningBar = ({ data, isVisible, onClose, onSelectAsset, isPrivacyMode = false, t }) => {
  const [quotesMap, setQuotesMap] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isPaused, setIsPaused] = useState(false);

  const eodhdKey = data?.settings?.finApiKeys?.eodhd || '';
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const todayStr = (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();

  const trackedAssets = useMemo(() => {
    const all = typeof getAllAssets === 'function' ? getAllAssets(data?.banks || []) : [];
    const realSecs = all.filter(a =>
      a && !a.isArchived && !a.isWatchlist &&
      a.ticker && String(a.ticker).trim() &&
      SECURITIES_CLASSES.includes(a.assetClass)
    );
    const list = realSecs.length > 0
      ? realSecs
      : all.filter(a => a && !a.isArchived && a.ticker && String(a.ticker).trim() && SECURITIES_CLASSES.includes(a.assetClass));

    return list.map(asset => {
      const shares = Number(getAssetSharesAtDate(asset, todayStr)) || 0;
      let bookedPrice = Number(getAssetPriceAtDate(asset, todayStr)) || 0;
      if (bookedPrice <= 0 && Array.isArray(asset.bookings) && asset.bookings.length > 0) {
        const sorted = [...asset.bookings].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
        const withP = sorted.find(b => Number(b.price) > 0);
        if (withP) bookedPrice = Number(withP.price);
      }
      if (bookedPrice <= 0) bookedPrice = Number(asset.price || 0);
      return {
        asset,
        id: asset.id,
        name: asset.name,
        ticker: String(asset.ticker).trim().toUpperCase(),
        currency: asset.currency || baseCurrency,
        shares,
        bookedPrice
      };
    }).filter(x => x.bookedPrice > 0);
  }, [data?.banks, baseCurrency, todayStr]);

  const tickerSig = trackedAssets.map(a => a.ticker).sort().join(',');

  const fetchQuotes = useCallback(async (forceRefresh = false) => {
    if (!eodhdKey || trackedAssets.length === 0 || !ApiSyncEngine?.fetchRealTimeBatch) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    setIsLoading(true);
    try {
      const map = await ApiSyncEngine.fetchRealTimeBatch({
        tickers: trackedAssets.map(a => a.ticker),
        finKeys: data?.settings?.finApiKeys || {},
        ttlMinutes: forceRefresh ? 0 : 10
      });
      if (map && Object.keys(map).length > 0) {
        setQuotesMap(map);
        setLastUpdated(new Date());
      }
    } catch (e) {
      console.warn('[MarketRunningBar] Batch-Sync Fehler:', e);
    } finally {
      setIsLoading(false);
    }
  }, [eodhdKey, tickerSig, data?.settings?.finApiKeys]);

  useEffect(() => {
    if (!isVisible || !eodhdKey || trackedAssets.length === 0) return;
    fetchQuotes(false);
    const timer = setInterval(() => fetchQuotes(false), 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [isVisible, eodhdKey, tickerSig, fetchQuotes]);

  if (!isVisible || trackedAssets.length === 0) return null;

  const tickerItems = trackedAssets.map(item => {
    const q = quotesMap[item.ticker];
    const livePrice = q?.price || 0;
    const hasLive = livePrice > 0;
    const diffPct = hasLive && item.bookedPrice > 0
      ? ((livePrice - item.bookedPrice) / item.bookedPrice) * 100
      : null;
    const isUp = diffPct !== null ? diffPct >= 0 : true;
    const isSignificant = diffPct !== null && Math.abs(diffPct) >= 5;
    return { ...item, livePrice, hasLive, diffPct, isUp, isSignificant };
  });

  // Mindestens 2× duplizieren für lückenloses Endlos-Laufband; stabiler Key nur über Ticker-IDs (verhindert Sprünge bei Preis-Updates!)
  const animDurationSec = Math.max(24, tickerItems.length * 4.8);
  const trackSignature = tickerItems.map(it => it.ticker).join('|');

  const renderChip = (item, keyPrefix, idx) => {
    const pctStr = item.diffPct !== null ? `${item.diffPct >= 0 ? '+' : ''}${item.diffPct.toFixed(2)}%` : '—';
    const priceStr = isPrivacyMode
      ? `•••• ${item.currency}`
      : (item.hasLive ? `${item.livePrice.toFixed(2)} ${item.currency}` : `${item.bookedPrice.toFixed(2)} ${item.currency}`);
    const tooltip = isPrivacyMode
      ? `${item.name} (${item.ticker}) • Δ ${pctStr}`
      : `${item.name} (${item.ticker})\n${safeT(t, 'notifBookedPrice', 'Buchungskurs')}: ${item.bookedPrice.toFixed(2)} ${item.currency}\n${safeT(t, 'notifLivePrice', 'Live (EODHD)')}: ${item.hasLive ? item.livePrice.toFixed(2) : '—'} ${item.currency}\nΔ vs. FinBundle: ${pctStr}`;

    return (
      <button
        key={`${keyPrefix}_${item.id}_${idx}`}
        type="button"
        onClick={() => onSelectAsset && onSelectAsset(item.asset)}
        title={tooltip}
        className="inline-flex flex-nowrap items-center gap-2 px-3 py-1 rounded-md hover:bg-slate-800/90 transition-colors cursor-pointer shrink-0 whitespace-nowrap border border-transparent hover:border-slate-700"
      >
        <span className="font-mono text-[10px] font-black text-sky-400 tracking-wide whitespace-nowrap shrink-0">
          {item.ticker}
        </span>
        <span className="text-[11px] font-semibold text-slate-300 max-w-[125px] truncate whitespace-nowrap shrink-0">
          {item.name}
        </span>
        <span className="font-mono text-[11px] font-bold text-white tabular-nums whitespace-nowrap shrink-0">
          {priceStr}
        </span>
        <span className={`font-mono text-[10px] font-black px-1.5 py-0.5 rounded leading-none tabular-nums whitespace-nowrap shrink-0 ${
          item.diffPct === null
            ? 'bg-slate-800 text-slate-400'
            : (item.isSignificant
                ? (item.isUp ? 'bg-emerald-500/30 text-emerald-300 ring-1 ring-emerald-500/50' : 'bg-rose-500/30 text-rose-300 ring-1 ring-rose-500/50')
                : (item.isUp ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'))
        }`}>
          {item.diffPct !== null ? (item.isUp ? '▲ ' : '▼ ') : ''}{pctStr}
        </span>
        <span className="text-slate-700 ml-1 shrink-0 select-none">•</span>
      </button>
    );
  };

  return (
    <div
      className="print-hide w-full h-8 bg-slate-900 border-b border-slate-800/90 text-slate-200 flex items-center select-none overflow-hidden shrink-0 z-40"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <style>{`
        @keyframes finbundleRunningBarScroll {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        .finbundle-running-track {
          display: inline-flex;
          flex-wrap: nowrap;
          align-items: center;
          width: max-content;
          min-width: max-content;
          animation-name: finbundleRunningBarScroll;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
          will-change: transform;
        }
        .finbundle-running-track.paused {
          animation-play-state: paused;
        }
      `}</style>

      {/* Linker Live-Badge */}
      <div className="h-full px-3 bg-slate-950 border-r border-slate-800 flex items-center gap-1.5 shrink-0 z-10">
        <span className={`w-1.5 h-1.5 rounded-full ${eodhdKey ? (isLoading ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse') : 'bg-slate-500'}`} />
        <span className="text-[9px] font-black uppercase tracking-widest text-slate-300 whitespace-nowrap">
          {safeT(t, 'runningBarLabel', 'LIVE vs. KURS')}
        </span>
      </div>

      {/* Laufband */}
      <div className="flex-1 min-w-0 overflow-hidden relative h-full flex items-center">
        {!eodhdKey ? (
          <div className="px-4 text-[11px] text-slate-400 truncate">
            {safeT(t, 'runningBarNoKey', 'EODHD API-Key in Einstellungen → Allgemein hinterlegen, um Live-Kurse im Laufband zu vergleichen.')}
          </div>
        ) : (
          <div
            key={trackSignature}
            className={`finbundle-running-track ${isPaused ? 'paused' : ''}`}
            style={{ animationDuration: `${animDurationSec}s` }}
          >
            <div className="inline-flex flex-nowrap items-center shrink-0 min-w-max pr-4">
              {tickerItems.map((it, i) => renderChip(it, 'a', i))}
            </div>
            <div className="inline-flex flex-nowrap items-center shrink-0 min-w-max pr-4" aria-hidden="true">
              {tickerItems.map((it, i) => renderChip(it, 'b', i))}
            </div>
          </div>
        )}
      </div>

      {/* Rechte Steuerung (Refresh & Ausblenden) */}
      <div className="h-full px-2 bg-slate-950 border-l border-slate-800 flex items-center gap-1 shrink-0 z-10">
        {eodhdKey && (
          <button
            type="button"
            onClick={() => fetchQuotes(true)}
            disabled={isLoading}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            title={lastUpdated
              ? `${safeT(t, 'btnRefresh', 'Aktualisieren')} (${lastUpdated.toLocaleTimeString((typeof window !== 'undefined' && window.FinBundleFormat?.getEffectiveLocale) ? window.FinBundleFormat.getEffectiveLocale(data?.settings || null) : 'de-CH', { hour: '2-digit', minute: '2-digit' })})`
              : safeT(t, 'btnRefresh', 'Aktualisieren')}
          >
            <Icon name="RefreshCw" size={11} className={isLoading ? 'animate-spin text-sky-400' : ''} />
          </button>
        )}
        {typeof onClose === 'function' && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            title={safeT(t, 'titleHideRunningBar', 'Börsen-Laufband ausblenden')}
          >
            <Icon name="X" size={12} />
          </button>
        )}
      </div>
    </div>
  );
};

module.exports = MarketRunningBar;
