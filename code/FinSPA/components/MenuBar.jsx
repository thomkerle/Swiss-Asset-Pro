const React = require('react');
const Icon = require('./Icons.jsx');

const getModule = (name) => {
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k === name || k.endsWith('/' + name) || k.endsWith(name));
    if (foundKey && typeof window.require === 'function') return window.require(foundKey);
  }
  try { return require('./data/' + name); } catch(e) { return {}; }
};

const DataEngine = getModule('DataEngine.jsx');
const { getAllAssets, getAssetValueAtDate, generateMonthEnds } = DataEngine;

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const MenuBarLogo = ({ className = "w-full h-full" }) => (
  <svg viewBox="0 0 100 100" className={`overflow-visible ${className}`}>
    <circle cx="50" cy="50" r="43" stroke="#ffffff" strokeOpacity="0.92" strokeWidth="5.5" fill="none" className="logo-pulse-circle" />
    <path d="M 28 62 L 42 72 L 68 42" stroke="#34d399" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
    <path d="M 54 42 L 68 42 L 68 56" stroke="#34d399" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" className="logo-glow-path" />
    <rect x="36" y="32" width="8" height="8" rx="2" fill="#34d399" className="logo-float-rect1" />
    <rect x="52" y="22" width="8" height="8" rx="2" fill="#6ee7b7" className="logo-float-rect2" />
  </svg>
);

const FX_CURRENCIES = ['CHF', 'EUR', 'USD', 'GBP', 'JPY', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'SGD', 'HKD'];

const MiniSparkline = ({ id, label, labelNode = null, history, dates, formatValue, offlineBadge = false, compact = false, large = false, t }) => {
  const [hoverIdx, setHoverIdx] = React.useState(null);

  if (!history || history.length === 0 || history.every(v => v === 0)) return null;

  const first = history[0];
  const last = history[history.length - 1];
  const overallUp = last >= first;
  const pctChange = first !== 0 ? ((last - first) / first) * 100 : 0;
  const activeColor = offlineBadge ? '#94a3b8' : (overallUp ? '#4ade80' : '#fb7185');

  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = (max - min) || 0.0001; 

  const width = large ? 62 : (compact ? 42 : 48);
  const height = large ? 24 : (compact ? 20 : 22);

  const ptsObj = history.map((val, i) => {
      const x = history.length > 1 ? (i / (history.length - 1)) * width : width;
      const y = (height - 3) - ((val - min) / range) * (height - 6); 
      return { x, y, val, date: dates ? dates[i] : '' };
  });

  const linePath = `M ${ptsObj.map(p => `${p.x},${p.y}`).join(' L ')}`;
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;

  const updateHoverAtClientX = (clientX, targetEl) => {
      const rect = targetEl.getBoundingClientRect();
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const pct = rect.width > 0 ? (x / rect.width) : 1;
      const MathIdx = Math.round(pct * (history.length - 1));
      const idx = Math.min(Math.max(MathIdx, 0), history.length - 1);
      setHoverIdx(idx);
  };

  const handleMouseMove = (e) => updateHoverAtClientX(e.clientX, e.currentTarget);
  const handleTouchMove = (e) => {
      if (e.touches && e.touches[0]) updateHoverAtClientX(e.touches[0].clientX, e.currentTarget);
  };

  const displayVal = hoverIdx !== null ? history[hoverIdx] : last;
  const isHovered = hoverIdx !== null;
  const endPoint = ptsObj[ptsObj.length - 1];

  return (
    <div className="flex items-center gap-1 opacity-95 hover:opacity-100 transition-opacity relative group" onMouseLeave={() => setHoverIdx(null)}>
      {labelNode ? labelNode : <span className="hidden 2xl:inline text-[9.5px] font-black text-slate-400 uppercase tracking-wider">{label}</span>}
      <svg width={width} height={height} className="overflow-visible cursor-crosshair shrink-0" onMouseMove={handleMouseMove} onTouchStart={handleTouchMove} onTouchMove={handleTouchMove} onTouchEnd={() => setHoverIdx(null)}>
        <defs>
          <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={activeColor} stopOpacity="0.5" />
            <stop offset="100%" stopColor={activeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <line x1="0" y1={height} x2={width} y2={height} stroke="#475569" strokeWidth="1.5" strokeDasharray="1,4" strokeLinecap="round" opacity="0.8" />
        <path d={areaPath} fill={`url(#grad-${id})`} className="pointer-events-none" />
        <path d={linePath} fill="none" stroke={activeColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none" />
        {!isHovered && <circle cx={endPoint.x} cy={endPoint.y} r="2.5" fill={activeColor} className={`pointer-events-none ${offlineBadge ? '' : 'animate-pulse'}`} />}
        {isHovered && (
            <g className="pointer-events-none">
                <line x1={ptsObj[hoverIdx].x} y1={0} x2={ptsObj[hoverIdx].x} y2={height} stroke="#94a3b8" strokeWidth="1" strokeDasharray="2,2" opacity="0.6" />
                <circle cx={ptsObj[hoverIdx].x} cy={ptsObj[hoverIdx].y} r="3" fill="#0f172a" stroke={activeColor} strokeWidth="1.5" />
            </g>
        )}
      </svg>
      <div className="flex flex-col justify-center items-end">
          <span className={`font-mono ${compact ? 'text-[10.5px]' : 'text-[11.5px]'} font-bold text-slate-100 leading-tight tracking-tight whitespace-nowrap`}>{formatValue(displayVal)}</span>
          {offlineBadge ? (
            <span className="text-[8px] font-black px-1 py-[1px] rounded mt-0.5 leading-none tracking-wider bg-rose-500/20 text-rose-300">
              OFFLINE
            </span>
          ) : (
            <span className={`text-[8.5px] font-black px-1 py-[1px] rounded flex items-center gap-0.5 mt-0.5 leading-none tracking-wider ${overallUp ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
               <Icon name={overallUp ? "ArrowUpRight" : "ArrowDownRight"} size={9} />
               {Math.abs(pctChange).toFixed(2)}%
            </span>
          )}
      </div>
      {isHovered && (
          <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 shadow-xl rounded-lg px-2.5 py-1 z-50 pointer-events-none animate-fade-in">
              <span className="text-[9px] text-slate-300 font-bold uppercase">{(typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(ptsObj[hoverIdx].date) : ptsObj[hoverIdx].date}</span>
          </div>
      )}
    </div>
  );
};

const BankSparklines = ({ data, isPrivacyMode = false, hideFx = false, t, variant = 'desktop' }) => {
  const isMobileVariant = variant === 'mobile';
  const banks = data?.banks || [];
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';
  const [fxData, setFxData] = React.useState(null);
  const [fxOffline, setFxOffline] = React.useState(false);
  const [isPickerOpen, setIsPickerOpen] = React.useState(false);
  const pickerRef = React.useRef(null);

  // Persistierte benutzerdefinierte Paar-Auswahl ({ from, to } oder null = Auto)
  const [customPair, setCustomPair] = React.useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem('finbundle_menubar_fx_pair');
      if (!saved || saved === 'AUTO') return null;
      const parsed = JSON.parse(saved);
      if (parsed && parsed.from && parsed.to && parsed.from !== parsed.to) return parsed;
    } catch (e) {}
    return null;
  });

  const [autoFromCurrency, setAutoFromCurrency] = React.useState(() => (baseCurrency === 'EUR' ? 'USD' : 'EUR'));
  const [isRefreshingFx, setIsRefreshingFx] = React.useState(false);
  const [tick, setTick] = React.useState(0);

  const fxFrom = customPair?.from || autoFromCurrency;
  const fxTo = customPair?.to || baseCurrency;

  const saveCustomPair = (pairOrNull) => {
    setCustomPair(pairOrNull);
    setFxData(null);
    if (typeof window !== 'undefined') {
      try {
        if (!pairOrNull) localStorage.setItem('finbundle_menubar_fx_pair', 'AUTO');
        else localStorage.setItem('finbundle_menubar_fx_pair', JSON.stringify(pairOrNull));
      } catch (e) {}
    }
  };

  React.useEffect(() => {
    const timer = setInterval(() => setTick(prev => prev + 1), 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const onNet = () => setTick(prev => prev + 1);
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    return () => {
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
    };
  }, []);

  React.useEffect(() => {
    if (!isPickerOpen) return;
    const handleOutside = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setIsPickerOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('touchstart', handleOutside);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('touchstart', handleOutside);
    };
  }, [isPickerOpen]);

  const allAssets = React.useMemo(() => {
      return (banks.length > 0 && typeof getAllAssets === 'function') ? getAllAssets(banks).filter(a => !a?.isArchived && !a?.isWatchlist) : [];
  }, [banks, tick]);

  const dates = React.useMemo(() => {
    const today = new Date();
    const startYear = today.getFullYear();
    const startMonth = today.getMonth() - 5;
    const sixMonthsAgo = new Date(startYear, startMonth, 1);
    const startStr = `${sixMonthsAgo.getFullYear()}-${String(sixMonthsAgo.getMonth() + 1).padStart(2, '0')}-01`;
    const endStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    let d = typeof generateMonthEnds === 'function' ? generateMonthEnds(startStr, endStr) : [startStr, endStr];
    if (d[d.length - 1] !== endStr) d.push(endStr);
    return d;
  }, [tick]);

  const wealthHistory = React.useMemo(() => {
    if (!allAssets.length) return [];
    return dates.map(date => 
      allAssets.reduce((sum, asset) => sum + (getAssetValueAtDate ? getAssetValueAtDate(asset, date, allAssets, baseCurrency) : 0), 0)
    );
  }, [dates, allAssets, baseCurrency, tick]);

  React.useEffect(() => {
     if (!allAssets.length) {
       setAutoFromCurrency(baseCurrency === 'EUR' ? 'USD' : 'EUR');
       return;
     }
     const currencies = allAssets.map(a => a.currency).filter(c => c && c !== baseCurrency);
     const counts = currencies.reduce((acc, c) => { acc[c] = (acc[c]||0)+1; return acc; }, {});
     const mostCommon = Object.keys(counts).sort((a,b) => counts[b] - counts[a])[0];
     setAutoFromCurrency(mostCommon || (baseCurrency === 'EUR' ? 'USD' : 'EUR'));
  }, [allAssets, baseCurrency]);

  const startStr = dates[0];
  const endStr = dates[dates.length - 1];
  const fallbackRate = (fxTo === baseCurrency && data?.settings?.exchangeRates?.[fxFrom]) ? data.settings.exchangeRates[fxFrom] : 1;

  // Lädt beim App-Start, Projekt- oder Währungspaar-Wechsel den Live-FX-Kurs (/v1/latest) + 6M-Verlauf (streng offline-sicher)
  React.useEffect(() => {
    if (!fxFrom || !fxTo || fxFrom === fxTo || !startStr || !endStr) return;
    let cancelled = false;

    const fetchWithFallback = async (path) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
      const hosts = ['https://api.frankfurter.dev/v1/', 'https://api.frankfurter.app/'];
      for (const host of hosts) {
        try {
          const controller = new AbortController();
          const tId = setTimeout(() => controller.abort(), 4500);
          try {
            const res = await fetch(`${host}${path}`, { cache: 'no-store', signal: controller.signal });
            if (res.ok) return await res.json();
          } finally {
            clearTimeout(tId);
          }
        } catch (e) {}
      }
      return null;
    };

    const fetchHistoryAndLatest = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setFxOffline(true);
        return;
      }
      setIsRefreshingFx(true);
      try {
        const [histData, latestData] = await Promise.all([
          fetchWithFallback(`${startStr}..${endStr}?base=${encodeURIComponent(fxFrom)}&symbols=${encodeURIComponent(fxTo)}`),
          fetchWithFallback(`latest?base=${encodeURIComponent(fxFrom)}&symbols=${encodeURIComponent(fxTo)}`)
        ]);
        if (cancelled) return;

        const liveRate = Number(latestData?.rates?.[fxTo] || 0);
        if (histData && histData.rates) {
          setFxOffline(false);
          const history = dates.map((d, idx) => {
            if (idx === dates.length - 1 && liveRate > 0) return liveRate;
            let rate = null;
            let checkDate = new Date(d);
            for (let i = 0; i < 10; i++) {
              const dStr = checkDate.toISOString().split('T')[0];
              if (histData.rates[dStr] && histData.rates[dStr][fxTo]) {
                rate = Number(histData.rates[dStr][fxTo]);
                break;
              }
              checkDate.setDate(checkDate.getDate() - 1);
            }
            return rate || (liveRate > 0 ? liveRate : fallbackRate);
          });
          setFxData(history);
        } else if (liveRate > 0) {
          setFxOffline(false);
          setFxData(dates.map(() => liveRate));
        } else {
          setFxOffline(true);
        }
      } finally {
        if (!cancelled) setIsRefreshingFx(false);
      }
    };

    fetchHistoryAndLatest();
    return () => { cancelled = true; };
  }, [fxFrom, fxTo, startStr, endStr, fallbackRate, tick]);

  const finalFxHistory = fxData || dates.map(() => fallbackRate);
  const hasWealth = banks.length > 0 && allAssets.length > 0 && typeof getAllAssets === 'function';

  const quickPairs = React.useMemo(() => {
    const basePeers = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF'].filter(c => c !== baseCurrency);
    const list = basePeers.map(c => ({ from: c, to: baseCurrency }));
    const crosses = [
      { from: 'EUR', to: 'USD' },
      { from: 'GBP', to: 'USD' },
      { from: 'GBP', to: 'EUR' },
      { from: baseCurrency, to: baseCurrency === 'EUR' ? 'USD' : 'EUR' }
    ];
    crosses.forEach(p => {
      if (p.from !== p.to && !list.some(x => x.from === p.from && x.to === p.to)) list.push(p);
    });
    return list;
  }, [baseCurrency]);

  const formatFxVal = (val) => {
    const n = Number(val || 0);
    if (n >= 100) return n.toFixed(2);
    if (n > 0 && n < 0.05) return n.toFixed(5);
    return n.toFixed(4);
  };

  const formatWealthCompact = (val) => {
    if (isPrivacyMode) return `•••• ${baseCurrency}`;
    if (typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) {
      return window.FinBundleFormat.formatCurrency(val, baseCurrency, data?.settings || {}, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }
    return `${Number(val || 0).toLocaleString('de-CH', { maximumFractionDigits: 0 })} ${baseCurrency}`;
  };

  return (
    <div
      ref={pickerRef}
      className={isMobileVariant
        ? "flex items-center gap-2.5 px-3 py-0.5 bg-slate-950/75 border border-slate-800 rounded-full shadow-inner relative z-30 shrink-0"
        : "hidden md:flex items-center gap-2 px-2 xl:px-2.5 py-0.5 bg-slate-950/60 border border-slate-800 rounded-full shadow-inner mr-0.5 xl:mr-1 relative z-30 shrink-0"}
      style={{ WebkitAppRegion: 'no-drag' }}
    >
      {hasWealth && (
        <>
          <MiniSparkline id={`total-wealth-${variant}`} label={safeT(t, 'sparklineTotal', 'GESAMT')} history={wealthHistory} dates={dates} formatValue={formatWealthCompact} compact={!isMobileVariant} large={isMobileVariant} t={t} />
          {!hideFx && <div className={`${isMobileVariant ? 'block' : 'hidden lg:block'} w-px h-5 bg-slate-800 shrink-0`}></div>}
        </>
      )}
      {!hideFx && (
      <div className={isMobileVariant ? "flex items-center gap-1.5 relative" : "hidden lg:flex items-center gap-1 relative"}>
        <MiniSparkline
          id={`fx-rate-${variant}-${fxFrom}-${fxTo}`}
          compact={false}
          large={isMobileVariant}
          label={`${fxFrom}/${fxTo}`}
          labelNode={
            <button
              type="button"
              onClick={() => setIsPickerOpen(prev => !prev)}
              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-800/80 hover:bg-blue-600/80 text-[10px] font-black text-slate-200 hover:text-white uppercase tracking-wider transition-colors cursor-pointer border border-slate-700/80"
              title={safeT(t, 'titleSelectFxPair', 'Währungspaar für Sparkline wählen')}
            >
              <span>{fxFrom}/{fxTo}</span>
              <Icon name="ChevronDown" size={9} className={`transition-transform ${isPickerOpen ? 'rotate-180' : ''}`} />
            </button>
          }
          history={finalFxHistory}
          dates={dates}
          formatValue={formatFxVal}
          offlineBadge={fxOffline}
          t={t}
        />
        <button
          type="button"
          onClick={() => setTick(prev => prev + 1)}
          className="p-1 rounded-full text-slate-400 hover:text-sky-400 hover:bg-slate-800/80 transition-colors cursor-pointer"
          title={safeT(t, 'titleRefreshFxNow', 'Wechselkurs jetzt live aktualisieren')}
        >
          <Icon name="RefreshCw" size={10} className={isRefreshingFx ? 'animate-spin text-sky-400' : ''} />
        </button>

        {isPickerOpen && (
          <div
            className="absolute right-0 top-[calc(100%+10px)] w-64 bg-slate-900 text-slate-100 border border-slate-700 rounded-2xl shadow-2xl p-3 z-[9999] space-y-2.5"
            style={{ WebkitAppRegion: 'no-drag' }}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Icon name="Globe" size={11} />
                {safeT(t, 'fxPairPickerTitle', 'FX-Sparkline Währungspaar')}
              </span>
              {customPair && (
                <button
                  type="button"
                  onClick={() => { saveCustomPair(null); setIsPickerOpen(false); }}
                  className="text-[10px] font-bold text-slate-400 hover:text-emerald-400 cursor-pointer"
                  title={safeT(t, 'fxPairResetAuto', 'Automatisch häufigste Portfolio-Währung nutzen')}
                >
                  Auto
                </button>
              )}
            </div>

            {/* Beliebte Paare als Schnellwahl */}
            <div className="grid grid-cols-3 gap-1">
              {quickPairs.map(pair => {
                const isActive = fxFrom === pair.from && fxTo === pair.to;
                return (
                  <button
                    key={`${pair.from}_${pair.to}`}
                    type="button"
                    onClick={() => { saveCustomPair(pair); setIsPickerOpen(false); }}
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                        : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                    }`}
                  >
                    {pair.from}/{pair.to}
                  </button>
                );
              })}
            </div>

            {/* Freie Kombination Von / Gegen + Tauschen */}
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                {safeT(t, 'fxPairCustomLabel', 'Beliebiges Paar wählen')}
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={fxFrom}
                  onChange={e => {
                    const nextFrom = e.target.value;
                    const altPeer = baseCurrency === 'EUR' ? 'USD' : 'EUR';
                    const nextTo = nextFrom === fxTo ? (nextFrom === baseCurrency ? altPeer : baseCurrency) : fxTo;
                    saveCustomPair({ from: nextFrom, to: nextTo });
                  }}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-white outline-none focus:border-blue-500 cursor-pointer"
                >
                  {FX_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>

                <button
                  type="button"
                  onClick={() => saveCustomPair({ from: fxTo, to: fxFrom })}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-blue-600 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer transition-colors"
                  title={safeT(t, 'fxPairSwap', 'Währungen tauschen')}
                >
                  ⇄
                </button>

                <select
                  value={fxTo}
                  onChange={e => {
                    const nextTo = e.target.value;
                    const altPeer = baseCurrency === 'USD' ? 'EUR' : 'USD';
                    const nextFrom = nextTo === fxFrom ? (nextTo === baseCurrency ? altPeer : baseCurrency) : fxFrom;
                    saveCustomPair({ from: nextFrom, to: nextTo });
                  }}
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-white outline-none focus:border-blue-500 cursor-pointer"
                >
                  {FX_CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
};


const ApiSyncEngine = getModule('ApiSyncEngine.jsx') || (typeof window !== 'undefined' && window.ApiSyncEngine) || null;

const DEFAULT_MARKET_INDICES = [
  { id: 'idx_smi', label: 'SMI', ticker: 'SSMI.INDX', region: 'CH' },
  { id: 'idx_sp500', label: 'S&P 500', ticker: 'GSPC.INDX', region: 'US' },
  { id: 'idx_ndx', label: 'NASDAQ 100', ticker: 'NDX.INDX', region: 'US' },
  { id: 'idx_dax', label: 'DAX', ticker: 'GDAXI.INDX', region: 'DE' },
  { id: 'idx_stoxx', label: 'Euro Stoxx 50', ticker: 'STOXX50E.INDX', region: 'EU' },
  { id: 'idx_gold', label: 'Gold', ticker: 'XAUUSD.FOREX', region: 'FX/CMD' },
  { id: 'idx_btc', label: 'Bitcoin', ticker: 'BTC-USD.CC', region: 'CRYPTO' }
];

const MarketIndicesButton = ({ data, setModalObj, t, variant = 'desktop' }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [quotes, setQuotes] = React.useState({});
  const [isLoading, setIsLoading] = React.useState(false);
  const [lastUpdated, setLastUpdated] = React.useState(null);
  const [errorMsg, setErrorMsg] = React.useState('');
  const popRef = React.useRef(null);

  const showMarketPulse = data?.settings?.showMarketPulse !== false;
  const eodhdKey = data?.settings?.finApiKeys?.eodhd || '';
  const configuredIndices = React.useMemo(() => {
    const raw = data?.settings?.marketIndices;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw
        .filter(item => item && item.ticker && String(item.ticker).trim())
        .map(item => String(item.ticker).trim().toUpperCase() === 'SMI.INDX' ? { ...item, ticker: 'SSMI.INDX' } : item);
    }
    return DEFAULT_MARKET_INDICES;
  }, [data?.settings?.marketIndices]);

  const tickerKey = configuredIndices.map(i => String(i.ticker).trim().toUpperCase()).join(',');

  const loadIndices = React.useCallback(async (forceFresh = false) => {
    if (!eodhdKey || configuredIndices.length === 0) return;
    const engine = ApiSyncEngine || (typeof window !== 'undefined' && window.ApiSyncEngine);
    if (!engine || typeof engine.fetchRealTimeBatch !== 'function') return;

    setIsLoading(true);
    setErrorMsg('');
    try {
      const tickers = configuredIndices.map(i => String(i.ticker).trim().toUpperCase());
      const resMap = await engine.fetchRealTimeBatch({
        tickers,
        finKeys: data?.settings?.finApiKeys || {},
        ttlMinutes: forceFresh ? 0 : 10
      });
      if (resMap && Object.keys(resMap).length > 0) {
        setQuotes(prev => ({ ...prev, ...resMap }));
        setLastUpdated(new Date());
      } else {
        setErrorMsg(safeT(t, 'marketPulseNoData', 'Keine Live-Indexdaten empfangen (Ticker oder EODHD-Plan prüfen).'));
      }
    } catch (err) {
      setErrorMsg(err?.message || safeT(t, 'marketPulseFetchErr', 'Abruf der Indexdaten fehlgeschlagen.'));
    } finally {
      setIsLoading(false);
    }
  }, [eodhdKey, tickerKey, data?.settings?.finApiKeys]);

  React.useEffect(() => {
    if (isOpen && eodhdKey) {
      loadIndices(false);
    }
  }, [isOpen, eodhdKey, loadIndices]);

  React.useEffect(() => {
    if (!showMarketPulse || !eodhdKey || configuredIndices.length === 0) return;
    const timer = setTimeout(() => { loadIndices(false); }, 1800);
    return () => clearTimeout(timer);
  }, [showMarketPulse, eodhdKey, tickerKey]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onDown = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) setIsOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    const onBack = (ev) => { ev.preventDefault(); setIsOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('finbundle-android-back', onBack);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('finbundle-android-back', onBack);
    };
  }, [isOpen]);

  if (!showMarketPulse) return null;

  const leadIdx = configuredIndices[0];
  const leadQuote = leadIdx ? quotes[String(leadIdx.ticker).trim().toUpperCase()] : null;
  const leadPct = (leadQuote && typeof leadQuote.change_p === 'number' && isFinite(leadQuote.change_p)) ? leadQuote.change_p : null;
  const isMobileBtn = variant === 'mobile';

  const formatIndexNumber = (num) => {
    const val = Number(num || 0);
    if (!isFinite(val)) return '—';
    const maxFrac = Math.abs(val) >= 1000 ? 0 : 2;
    if (typeof window !== 'undefined' && window.FinBundleFormat?.formatNumber) {
      return window.FinBundleFormat.formatNumber(val, data?.settings || {}, { minimumFractionDigits: maxFrac, maximumFractionDigits: maxFrac });
    }
    return val.toLocaleString('de-CH', { minimumFractionDigits: maxFrac, maximumFractionDigits: maxFrac });
  };

  return (
    <div ref={popRef} className="relative flex items-center shrink-0" style={{ WebkitAppRegion: 'no-drag' }}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={isMobileBtn
          ? `h-7 px-2 flex items-center gap-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer ${
              isOpen
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-800/90 border-slate-700/80 text-slate-200 active:bg-slate-700'
            }`
          : `px-1.5 h-7 rounded-md flex items-center gap-1 text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
              isOpen
                ? 'bg-blue-600/25 border-blue-500/60 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-600'
            }`
        }
        title={safeT(t, 'titleMarketPulse', 'Markt-Puls: Wichtige Börsen-Indizes anzeigen')}
      >
        <Icon name="Globe" size={12} className={isLoading ? 'animate-spin text-sky-400' : 'text-sky-400'} />
        {!isMobileBtn && (
          leadPct !== null ? (
            <span className="hidden 2xl:inline-flex items-center gap-1 font-mono text-[10px] tabular-nums">
              <span className="text-slate-300 font-bold">{leadIdx.label}</span>
              <span className={leadPct >= 0 ? 'text-emerald-400 font-black' : 'text-rose-400 font-black'}>
                {leadPct >= 0 ? '+' : ''}{leadPct.toFixed(1)}%
              </span>
            </span>
          ) : (
            <span className="hidden 2xl:inline text-[10.5px]">{safeT(t, 'btnMarketPulseShort', 'Märkte')}</span>
          )
        )}
      </button>

      {isOpen && (
        <div
          className={`${isMobileBtn ? 'fixed right-2 left-2 top-[84px] md:top-12 sm:left-auto sm:w-[440px]' : 'absolute right-0 top-9 w-[440px] max-w-[92vw]'} bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/90 rounded-2xl shadow-2xl z-[130] overflow-hidden`}
        >
          <div className="px-3.5 py-2.5 bg-gray-50 dark:bg-slate-900/95 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center shrink-0">
                <Icon name="Globe" size={13} className="text-sky-600 dark:text-sky-400" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{safeT(t, 'marketPulseTitle', 'Markt-Puls · Börsen-Indizes')}</span>
                  {lastUpdated && (
                    <span className="text-[9.5px] font-mono font-normal text-slate-500 dark:text-slate-400">
                      {lastUpdated.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {safeT(t, 'marketPulseSubtitle', 'Zentrale Marktübersicht · konfigurierbar in den Einstellungen')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {eodhdKey && (
                <button
                  type="button"
                  onClick={() => loadIndices(true)}
                  disabled={isLoading}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  title={safeT(t, 'btnRefresh', 'Aktualisieren')}
                >
                  <Icon name="RefreshCw" size={12} className={isLoading ? 'animate-spin text-sky-600 dark:text-sky-400' : ''} />
                </button>
              )}
              {typeof setModalObj === 'function' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setModalObj({ type: 'settings', initialTab: 'general' });
                  }}
                  className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  title={safeT(t, 'titleConfigureIndices', 'Indizes & Ticker konfigurieren')}
                >
                  <Icon name="Settings" size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <Icon name="X" size={12} />
              </button>
            </div>
          </div>

          <div className="p-3 max-h-[68vh] overflow-y-auto finspa-scrollbar">
            {!eodhdKey ? (
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-center space-y-2.5">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {safeT(t, 'marketPulseNoKey', 'Hinterlege deinen EODHD API-Key unter Einstellungen → Allgemein, um Live-Börsenindizes abzurufen.')}
                </p>
                {typeof setModalObj === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setModalObj({ type: 'settings', initialTab: 'general' });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    {safeT(t, 'fileSettings', 'Einstellungen')}
                  </button>
                )}
              </div>
            ) : (
              <>
                {errorMsg && (
                  <div className="mb-2.5 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-[11px]">
                    {errorMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {configuredIndices.map((idxItem) => {
                    const code = String(idxItem.ticker).trim().toUpperCase();
                    const q = quotes[code];
                    const hasVal = q && q.price > 0;
                    const chgPct = hasVal ? Number(q.change_p || 0) : null;
                    const chgAbs = hasVal ? Number(q.change || 0) : null;
                    const isUp = chgPct === null ? true : chgPct >= 0;
                    const low = hasVal ? Number(q.low || q.price) : 0;
                    const high = hasVal ? Number(q.high || q.price) : 0;
                    const rangePos = (high > low) ? Math.max(0, Math.min(100, ((q.price - low) / (high - low)) * 100)) : 50;

                    return (
                      <div
                        key={idxItem.id || code}
                        className="p-2.5 rounded-xl bg-gray-50/90 dark:bg-slate-900/90 border border-gray-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-slate-700 transition-colors flex flex-col gap-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">{idxItem.label || code}</span>
                              {idxItem.region && (
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-gray-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                                  {idxItem.region}
                                </span>
                              )}
                            </div>
                            <div className="text-[9.5px] font-mono text-slate-500 dark:text-slate-500 truncate">{code}</div>
                          </div>
                          <span className={`font-mono text-[10.5px] font-black px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                            chgPct === null
                              ? 'bg-gray-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              : (isUp
                                  ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300')
                          }`}>
                            {chgPct === null ? '—' : `${isUp ? '▲ ' : '▼ '}${isUp ? '+' : ''}${chgPct.toFixed(2)}%`}
                          </span>
                        </div>

                        <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
                          <span className="text-sm font-black text-slate-900 dark:text-slate-100">
                            {hasVal ? formatIndexNumber(q.price) : (isLoading ? '…' : '—')}
                          </span>
                          {chgAbs !== null && (
                            <span className={`text-[10px] font-semibold ${isUp ? 'text-emerald-600 dark:text-emerald-400/90' : 'text-rose-600 dark:text-rose-400/90'}`}>
                              {chgAbs >= 0 ? '+' : ''}{formatIndexNumber(chgAbs)}
                            </span>
                          )}
                        </div>

                        {hasVal && high > low && (
                          <div className="space-y-0.5 pt-0.5">
                            <div className="h-1 w-full bg-gray-200 dark:bg-slate-800 rounded-full relative overflow-hidden">
                              <div
                                className={`h-full rounded-full ${isUp ? 'bg-emerald-500 dark:bg-emerald-500/70' : 'bg-rose-500 dark:bg-rose-500/70'}`}
                                style={{ width: `${Math.max(8, rangePos)}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[8.5px] font-mono text-slate-500 dark:text-slate-500 tabular-nums">
                              <span>L {formatIndexNumber(low)}</span>
                              <span>H {formatIndexNumber(high)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


const UndoHistoryPopover = ({ undoEntries = [], redoEntries = [], onUndoTo, onRedoTo, onSelectiveUndo, onSelectiveRedo, variant = 'desktop', t }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const popRef = React.useRef(null);
  const totalCount = undoEntries.length + redoEntries.length;
  const isMobileBtn = variant === 'mobile';

  React.useEffect(() => {
    if (!isOpen) return;
    const onDown = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) setIsOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    const onBack = (ev) => { ev.preventDefault(); setIsOpen(false); };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('finbundle-android-back', onBack);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('finbundle-android-back', onBack);
    };
  }, [isOpen]);

  const fmtTime = (ts) => {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (e) { return ''; }
  };

  return (
    <div ref={popRef} className="relative flex items-center shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen(v => !v)}
        disabled={totalCount === 0}
        className={isMobileBtn
          ? `h-7 px-1.5 rounded-lg flex items-center gap-1 text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-30 shrink-0 ${
              isOpen
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-800/90 border-slate-700/80 text-slate-200 active:bg-slate-700'
            }`
          : `px-1.5 h-7 rounded-md flex items-center gap-1 text-[10px] font-bold border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0 ${
              isOpen
                ? 'bg-blue-600/25 border-blue-500/60 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-600'
            }`
        }
        title={safeT(t, 'titleUndoHistory', 'Änderungsverlauf anzeigen (einzelne Buchung oder bis Schritt rückgängig machen)')}
      >
        <Icon name="History" size={12} />
        {totalCount > 0 && (
          <span className="font-mono text-[9.5px] text-sky-400 tabular-nums">{undoEntries.length}{redoEntries.length > 0 ? `/${redoEntries.length}` : ''}</span>
        )}
      </button>

      {isOpen && (
        <div className={`${isMobileBtn ? 'fixed left-2 right-2 top-[84px] md:top-12 sm:left-auto sm:w-[390px]' : 'absolute right-0 top-9 w-[390px] max-w-[92vw]'} bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/90 rounded-2xl shadow-2xl z-[130] overflow-hidden`}>
          <div className="px-3.5 py-2.5 bg-gray-50 dark:bg-slate-900/95 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="History" size={14} className="text-sky-600 dark:text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                  {safeT(t, 'undoHistoryTitle', 'Änderungsverlauf (Undo / Redo)')}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {safeT(t, 'undoHistorySubtitle', 'Einzelne Buchung gezielt zurücknehmen oder zu Schritt springen')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <Icon name="X" size={12} />
            </button>
          </div>

          <div className="p-2.5 max-h-[62vh] overflow-y-auto finspa-scrollbar space-y-2.5">
            {redoEntries.length > 0 && (
              <div className="space-y-1">
                <div className="px-1.5 text-[9.5px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center justify-between">
                  <span>{safeT(t, 'undoHistoryRedoSection', 'Wiederherstellbar (Redo)')}</span>
                  <span className="font-mono">{redoEntries.length}</span>
                </div>
                {redoEntries.map((item) => (
                  <div
                    key={`redo_${item.id}`}
                    className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/40 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-amber-950 dark:text-amber-100 truncate">{item.label}</div>
                      <div className="text-[9.5px] font-mono text-amber-700/80 dark:text-amber-300/70">{fmtTime(item.timestamp)}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.delta && typeof onSelectiveRedo === 'function' && item.steps > 1 && (
                        <button
                          type="button"
                          onClick={() => { onSelectiveRedo(item.id); setIsOpen(false); }}
                          className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer"
                          title={safeT(t, 'tooltipSelectiveRedo', 'Stellt gezielt nur diese eine Buchung wieder her')}
                        >
                          {safeT(t, 'btnRedoOnlyThis', 'Nur diese')}
                        </button>
                      )}
                      {typeof onRedoTo === 'function' && (
                        <button
                          type="button"
                          onClick={() => { onRedoTo(item.steps); setIsOpen(false); }}
                          className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
                        >
                          {item.steps === 1
                            ? safeT(t, 'btnRedoToHere', 'Wiederherstellen')
                            : `${safeT(t, 'btnRedoToHere', 'Wiederherstellen')} (${item.steps}×)`}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              <div className="px-1.5 text-[9.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>{safeT(t, 'undoHistoryUndoSection', 'Letzte Aktionen (Undo)')}</span>
                <span className="font-mono">{undoEntries.length}</span>
              </div>
              {undoEntries.length === 0 ? (
                <div className="p-3 text-center text-xs text-slate-500 italic">
                  {safeT(t, 'undoHistoryEmpty', 'Noch keine rückgängig machbaren Aktionen in dieser Sitzung.')}
                </div>
              ) : (
                undoEntries.map((item, i) => (
                  <div
                    key={item.id}
                    className="p-2 rounded-xl bg-gray-50/90 dark:bg-slate-900/90 border border-gray-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-slate-700 transition-colors space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          <span className="font-mono text-[10px] text-sky-600 dark:text-sky-400 mr-1.5">#{i + 1}</span>
                          {item.label}
                        </div>
                        <div className="text-[9.5px] font-mono text-slate-500 mt-0.5">{fmtTime(item.timestamp)}</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {item.delta && typeof onSelectiveUndo === 'function' && (
                        <button
                          type="button"
                          onClick={() => { onSelectiveUndo(item.id); setIsOpen(false); }}
                          className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title={safeT(t, 'tooltipSelectiveUndo', 'Macht gezielt nur diese eine Buchung rückgängig – spätere Buchungen bleiben erhalten')}
                        >
                          <Icon name="RotateCcw" size={10} />
                          <span>{safeT(t, 'btnUndoOnlyThis', 'Nur diese rückgängig')}</span>
                        </button>
                      )}
                      {typeof onUndoTo === 'function' && (
                        <button
                          type="button"
                          onClick={() => { onUndoTo(item.steps); setIsOpen(false); }}
                          className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-gray-300 dark:border-slate-700 text-[10px] font-bold cursor-pointer transition-colors"
                          title={safeT(t, 'tooltipUndoToHere', 'Setzt alle Änderungen bis einschliesslich diesem Schritt zurück')}
                        >
                          {item.steps === 1
                            ? safeT(t, 'btnUndo', 'Rückgängig')
                            : safeT(t, 'btnUndoToStep', 'Bis hier ({n}×)').replace('{n}', item.steps)}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MenuBar = ({ 
  data, viewMode, setViewMode, activeReport, setActiveReport, setSelectedNode, 
  theme, setTheme, isPrivacyMode = false, togglePrivacyMode, canUndo = false, canRedo = false, undoCount = 0, redoCount = 0, undoLabel = '', redoLabel = '', undoEntries = [], redoEntries = [], onUndo, onRedo, onUndoTo, onRedoTo, onSelectiveUndo, onSelectiveRedo, showRunningBar = false, toggleRunningBar, isPropsVisible = true, togglePropsVisible, hideSparklines = false, activeProfile = null, activePlatform = null, lang, setLang, setModalObj, updateTreeData, t, 
  handleNewProject, handleOpenProject, handleSaveProject, 
  handleImportCSV, handleImportParqetCSV, handleExportCSV, handlePrint, handleExportPDF
}) => {
  const isStandalone = typeof window !== 'undefined' && Boolean(
    window.chrome?.webview ||
    window.finspaHostAPI ||
    (window.navigator && window.navigator.userAgent && window.navigator.userAgent.includes('Electron'))
  );
  const platReg = (typeof window !== 'undefined' && window.FinBundlePlatform) || getModule('PlatformRegistry.js') || null;
  const shortcutHelper = (typeof window !== 'undefined' && window.FinBundleShortcuts) || getModule('PlatformShortcutHelper.js') || null;
  const effPlatform = activePlatform || (typeof window !== 'undefined' && window.__finbundleActivePlatform) || (platReg?.resolveEffectivePlatform ? platReg.resolveEffectivePlatform(data?.settings || {}) : null);
  const isMac = effPlatform ? Boolean(effPlatform.isMac) : (typeof navigator !== 'undefined' && /mac|darwin/i.test(String(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '')) && !/iphone|ipad|ipod/i.test(String(navigator.userAgent || '')));
  const fmtKey = (actionKey, fallbackStr) => (shortcutHelper?.formatShortcut ? shortcutHelper.formatShortcut(actionKey, { activePlatform: effPlatform, lang }) : fallbackStr);

  // Automatisch erkennen, ob eine native System-Titelleiste sichtbar ist (outerHeight - innerHeight >= 24px)
  const detectFrameless = () => {
    if (typeof window === 'undefined') return false;
    if (window.__finspaFrameless === true) return true;
    if (window.__finspaFrameless === false) return false;
    if (!isStandalone) return false;
    const oh = Number(window.outerHeight || 0);
    const ih = Number(window.innerHeight || 0);
    if (oh > 0 && ih > 0) {
      return Math.abs(oh - ih) < 24;
    }
    return Boolean(window.chrome && window.chrome.webview);
  };

  const [isAutoFrameless, setIsAutoFrameless] = React.useState(detectFrameless);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !isStandalone) return;
    const onResize = () => setIsAutoFrameless(detectFrameless());
    onResize();
    const tmr = setTimeout(onResize, 250);
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(tmr);
      window.removeEventListener('resize', onResize);
    };
  }, [isStandalone]);

  // OS-sensitive Fenster-Chrome-Steuerung über PlatformRegistry (Windows/Linux Frameless -> — □ × rechts; macOS Frameless -> 76px Ampel-Reserve links; Web/Android -> keine)
  const isFramelessDesktop = isStandalone && (window.__finspaFrameless === true || (window.__finspaFrameless !== false && isAutoFrameless));
  const showWindowControls = isFramelessDesktop && (effPlatform?.windowChrome ? Boolean(effPlatform.windowChrome.showWindowControls) : !isMac);
  const reserveMacTrafficLights = isFramelessDesktop && (effPlatform?.windowChrome ? Boolean(effPlatform.windowChrome.reserveMacTrafficLights) : isMac);
  const isDraggableTitleBar = isFramelessDesktop;

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__finspaSetViewMode = setViewMode;
      window.__finspaSetActiveReport = setActiveReport;
      window.__finspaSetSelectedNode = setSelectedNode;
    }
    const handleNavigate = (e) => {
      if (e.detail) {
        const { viewMode: vMode, activeReport: aRep } = e.detail;
        if (vMode && typeof setViewMode === 'function') setViewMode(vMode);
        if (typeof setActiveReport === 'function') setActiveReport(aRep || null);
        if (typeof setSelectedNode === 'function') setSelectedNode(null);
      }
    };
    window.addEventListener('finspa-navigate', handleNavigate);
    return () => {
      window.removeEventListener('finspa-navigate', handleNavigate);
      if (typeof window !== 'undefined') {
        delete window.__finspaSetViewMode;
        delete window.__finspaSetActiveReport;
        delete window.__finspaSetSelectedNode;
      }
    };
  }, [setViewMode, setActiveReport, setSelectedNode]);

  const handleWindowAction = (action) => {
    if (typeof window === 'undefined') return;
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage({ command: action });
    } else if (window.finspaHostAPI && typeof window.finspaHostAPI.send === 'function') {
      window.finspaHostAPI.send('window-control', action);
    } else if (action === 'close') {
      window.close();
    }
  };

  const MenuItem = ({ title, alignRight = false, compact = false, children }) => (
    <div className="relative group px-0.5 h-full flex items-center cursor-pointer text-slate-300 hover:text-white text-[12px] font-medium transition-colors" style={{ WebkitAppRegion: 'no-drag' }}>
      <span className={`${compact ? 'px-1.5' : 'px-1.5 xl:px-2'} py-1 rounded-md group-hover:bg-slate-800/90 transition-colors flex items-center gap-1 whitespace-nowrap`}>{title}</span>
      <div className={`absolute ${alignRight ? 'right-0' : 'left-0'} top-full pt-1 opacity-0 pointer-events-none translate-y-1 group-hover:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 transition-all duration-150 z-[9999]`} style={{ WebkitAppRegion: 'no-drag', cursor: 'default' }}>
        <div className={`bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 shadow-2xl border border-slate-200 dark:border-slate-700/90 ${compact ? 'w-[170px]' : 'w-[264px]'} rounded-xl p-1.5`}>
          {children}
        </div>
      </div>
    </div>
  );
  
  const MenuSubItem = ({ label, onClick, iconName, rightText }) => (
    <div className="px-2.5 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800/90 hover:text-blue-700 dark:hover:text-blue-300 rounded-lg flex items-center justify-between cursor-pointer transition-colors duration-100" onClick={onClick} style={{ WebkitAppRegion: 'no-drag' }}>
      <div className="flex items-center gap-2.5 min-w-0">
        {iconName && <Icon name={iconName} size={13} className="w-4 shrink-0 opacity-75" />} 
        <span className="text-[13px] font-medium truncate">{label}</span>
      </div>
      {rightText && <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-bold bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded ml-2 shrink-0">{rightText}</span>}
    </div>
  );

  const MenuNestedItem = ({ label, iconName, children }) => (
    <div className="relative group/nested px-2.5 py-1.5 hover:bg-blue-50 dark:hover:bg-slate-800/90 hover:text-blue-700 dark:hover:text-blue-300 rounded-lg flex items-center justify-between cursor-pointer transition-colors duration-100" style={{ WebkitAppRegion: 'no-drag' }}>
      <div className="flex items-center gap-2.5 min-w-0">
        {iconName && <Icon name={iconName} size={13} className="w-4 shrink-0 opacity-75" />} 
        <span className="text-[13px] font-medium truncate">{label}</span>
      </div>
      <Icon name="ChevronRight" size={12} className="text-slate-400 shrink-0" />
      <div className="absolute left-[98%] top-0 pl-1 opacity-0 pointer-events-none translate-x-1 group-hover/nested:opacity-100 group-hover/nested:pointer-events-auto group-hover/nested:translate-x-0 transition-all duration-150 z-[9999]" style={{ WebkitAppRegion: 'no-drag', cursor: 'default' }}>
        <div className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 shadow-2xl border border-slate-200 dark:border-slate-700/90 w-[264px] rounded-xl p-1.5">
          {children}
        </div>
      </div>
    </div>
  );

  const jReg = (typeof window !== 'undefined' && window.FinBundleJurisdictions) || getModule('JurisdictionRegistry.js') || null;
  const pReg = (typeof window !== 'undefined' && window.FinBundleProfiles) || getModule('ProfileRegistry.js') || null;
  const effProfile = activeProfile || (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
  const hasFeat = (key) => {
    if (pReg && typeof pReg.isFeatureEnabled === 'function' && effProfile) {
      return pReg.isFeatureEnabled(effProfile, key);
    }
    return true;
  };
  const canRep = (repId) => {
    if (pReg && typeof pReg.isReportAllowed === 'function' && effProfile) {
      return pReg.isReportAllowed(effProfile, repId);
    }
    return true;
  };
  const profMeta = (pReg && typeof pReg.getProfileMeta === 'function' && effProfile)
    ? pReg.getProfileMeta(effProfile.id, lang)
    : { id: 'pro_investor', shortName: 'PRO', color: 'blue', name: 'PRO' };
  const profileBadgeCls = profMeta.color === 'emerald'
    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 hover:bg-emerald-500/30'
    : (profMeta.color === 'indigo'
        ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40 hover:bg-indigo-500/30'
        : 'bg-blue-600/20 text-sky-400 border-blue-500/30 hover:bg-blue-600/35');
  const activeCountryCode = data?.settings?.homeCountry || 'CH';
  const dynReportLabels = (jReg && typeof jReg.getReportLabels === 'function')
    ? jReg.getReportLabels(activeCountryCode, lang, t)
    : {
        pensionMenu: safeT(t, 'repPension3a', 'Säule 3a Performance'),
        taxMenu: safeT(t, 'repTax', 'Steuerreport (31.12)')
      };

  const plugins = data?.plugins || [];
  const groupedPlugins = React.useMemo(() => {
    const map = {};
    plugins.forEach(p => {
      const cat = p.category || 'Allgemein';
      if (!map[cat]) map[cat] = [];
      map[cat].push(p);
    });
    return map;
  }, [plugins]);

  return (
    <div 
      className="print-hide w-full max-w-full flex bg-slate-950 text-slate-200 select-none items-center shadow-sm border-b border-slate-800/90 relative z-50 h-11"
      style={{ WebkitAppRegion: isDraggableTitleBar ? 'drag' : 'auto' }}
      onDoubleClick={(e) => {
        if (isDraggableTitleBar && e.target === e.currentTarget) {
          handleWindowAction('maximize');
        }
      }}
    >
      {/* Reservierter Sicherheitsbereich für native macOS Ampel-Buttons (links vor dem Logo) */}
      {reserveMacTrafficLights && (
        <div
          className="w-[76px] h-full shrink-0"
          style={{ WebkitAppRegion: 'drag' }}
          onDoubleClick={() => handleWindowAction('maximize')}
        />
      )}

      {/* Professioneller FinBundle PRO Brand-Block links */}
      <div
        className="flex items-center gap-2 pl-2.5 pr-2.5 h-full border-r border-slate-800/90 shrink-0 cursor-pointer hover:bg-slate-900/80 transition-colors"
        style={{ WebkitAppRegion: 'no-drag' }}
        onClick={() => {
          setViewMode(effProfile?.defaultView || 'vermoegen');
          setActiveReport(effPlatform?.preferTileHub ? 'accountsHub' : (effProfile?.defaultReport || 'allocation'));
          setSelectedNode(null);
        }}
        title="FinBundle PRO"
      >
        <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center p-0.5 shadow-sm shadow-blue-600/30 shrink-0">
          <MenuBarLogo className="w-full h-full" />
        </div>
        <div className="flex items-baseline gap-1 leading-none">
          <span className="text-[12.5px] font-black tracking-tight text-white">FinBundle</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (typeof setModalObj === 'function') setModalObj({ type: 'settings', initialTab: 'profile' });
            }}
            className={`text-[9px] font-black tracking-wider uppercase px-1.5 py-0.5 rounded border transition-colors cursor-pointer ${profileBadgeCls}`}
            title={`${safeT(t, 'tabProfileDesign', 'Profil & Design')}: ${profMeta.name}`}
          >
            {profMeta.shortName || 'PRO'}
          </button>
        </div>
      </div>
      
      <div className="flex items-center h-full px-1 relative z-20 shrink-0">
          
          {/* 1. DATEI */}
          <MenuItem title={safeT(t, 'menuFile', 'Datei')}>
            <MenuSubItem label={safeT(t, 'fileNew', 'Neu (Leeres Projekt)')} iconName="FilePlus" onClick={handleNewProject} />
            {(typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function') ? (
              <MenuSubItem label={safeT(t, 'fileOpen', 'Öffnen')} iconName="FolderOpen" onClick={() => handleOpenProject()} />
            ) : (
              <label className="px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-lg flex items-center gap-3 cursor-pointer transition-colors duration-100" style={{ WebkitAppRegion: 'no-drag' }}>
                <Icon name="FolderOpen" size={14} className="w-4"/> 
                <span className="text-sm font-medium tracking-wide">{safeT(t, 'fileOpen', 'Öffnen')}</span>
                <input type="file" accept=".json,.zip" className="hidden" onChange={handleOpenProject} />
              </label>
            )}
            <MenuSubItem label={safeT(t, 'fileSave', 'Speichern')} iconName="Save" onClick={() => handleSaveProject(false)} />
            <MenuSubItem label={safeT(t, 'fileSaveAs', 'Speichern unter...')} iconName="Copy" onClick={() => handleSaveProject(true)} />
            <hr className="border-slate-100 dark:border-slate-800 my-1"/>
            
            <MenuNestedItem label={safeT(t, 'fileImport', 'Importieren')} iconName="Download">
              <MenuSubItem label={safeT(t, 'fileImportStandard', 'Buchungen importieren (CSV Wizard)')} iconName="List" onClick={() => setModalObj({type: 'csvImport'})} />
              {hasFeat('parqetImport') && (
                <label className="px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-lg flex items-center gap-3 cursor-pointer transition-colors duration-100">
                  <Icon name="TrendingUp" size={14} className="w-4"/> 
                  <span className="text-sm font-medium tracking-wide">{safeT(t, 'fileImportParqet', 'Parqet Daten importieren')}</span>
                  <input type="file" accept=".csv" className="hidden" onChange={handleImportParqetCSV} />
                </label>
              )}
              {hasFeat('aiPdfScanner') && (
                  <MenuSubItem label={safeT(t, 'fileImportPdfKI', 'PDF Rechnung scannen (KI)')} iconName="FileText" onClick={() => setModalObj({type: 'pdfImport'})} />
              )}
            </MenuNestedItem>
            
            <MenuNestedItem label={safeT(t, 'fileExportTitle', 'Exportieren')} iconName="Upload">
                <MenuSubItem label={safeT(t, 'fileExportCsv', 'Buchungen exportieren')} iconName="List" onClick={handleExportCSV} />
                <MenuSubItem label={safeT(t, 'filePrintPdf', 'Als PDF exportieren')} iconName="FileText" onClick={handleExportPDF} />
                <MenuSubItem 
                  label={safeT(t, 'fileExportFullPdf', 'Gesamtreport als PDF')} 
                  iconName="Layers" 
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.showToast) {
                      window.showToast(safeT(t, 'msgExportFullPdfStarted', "Generiere Gesamtreport im Hintergrund..."), "info");
                    }
                    window.dispatchEvent(new Event('triggerFullPdfBatch'));
                  }} 
                />
                <MenuSubItem 
                  label={safeT(t, 'fileExportExcel', 'Als Excel (.xlsx) exportieren')} 
                  iconName="FileExcel" 
                  onClick={async () => {
                    try {
                      if (typeof window !== 'undefined' && window.showToast) {
                        window.showToast(safeT(t, 'msgExportingExcel', "Excel-Export gestartet..."), "info");
                      }
                      let ExcelExportEngine;
                      if (typeof window !== 'undefined' && window.__FinSPAModules) {
                        const keys = Object.keys(window.__FinSPAModules);
                        const foundKey = keys.find(k => k.endsWith('ExcelExportEngine.jsx'));
                        if (foundKey && typeof window.require === 'function') ExcelExportEngine = window.require(foundKey);
                      }
                      if (!ExcelExportEngine) {
                        try { ExcelExportEngine = require('./print/ExcelExportEngine.jsx'); }
                        catch (err) {
                          try { ExcelExportEngine = require('../print/ExcelExportEngine.jsx'); } catch (e2) {}
                        }
                      }
                      if (!ExcelExportEngine || typeof ExcelExportEngine.exportPortfolio !== 'function') {
                        throw new Error(safeT(t, "errExcelEngineMissing", "ExcelExportEngine.jsx konnte nicht gefunden oder geladen werden."));
                      }
const blob = await ExcelExportEngine.exportPortfolio(data, DataEngine, t);
                      const fileName = `FinBundle_Portfolio_${new Date().toISOString().split('T')[0]}.xlsx`;
                      if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
                        await window.finbundleSaveOrShare(blob, fileName, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                      } else {
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = fileName;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        URL.revokeObjectURL(url);
                      }
                      if (typeof window !== 'undefined' && window.showToast) {
                        window.showToast(safeT(t, 'msgExportExcelSuccess', "Excel-Export erfolgreich!"), "success");
                      }
                    } catch (err) {
                      console.error("[FinBundle] Excel Export Error:", err);
                      if (typeof window !== 'undefined' && window.showToast) {
                        window.showToast(safeT(t, 'msgExportExcelError', "Fehler beim Excel-Export: ") + err.message, "error");
                      }
                    }
                  }} 
                />
            </MenuNestedItem>
            
            <hr className="border-slate-100 dark:border-slate-800 my-1"/>
            <MenuSubItem label={safeT(t, 'filePrint', 'Drucken')} iconName="Printer" onClick={handlePrint} rightText={fmtKey('print', isMac ? '⌘P' : 'Ctrl+P')} />
            <hr className="border-slate-100 dark:border-slate-800 my-1"/>
            <MenuSubItem label={safeT(t, 'fileSettings', 'Einstellungen')} iconName="Settings" onClick={() => setModalObj({type: 'settings'})} />
          </MenuItem>

          {/* 2. ARBEITSBEREICHE & BUCHFÜHRUNG (Kern-Navigation, laufende Werkzeuge & Darstellung) */}
          <MenuItem title={safeT(t, 'menuWorkspaces', 'Arbeitsbereiche')}>
            <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 mx-1">
              {safeT(t, 'menuHeaderCoreAreas', 'Kern-Bereiche')}
            </div>
            <MenuSubItem
              label={effPlatform?.preferTileHub ? safeT(t, 'repAccountsHubTitle', 'Konten · Kachel-Übersicht') : safeT(t, 'viewWealth', 'Vermögensverwaltung')}
              iconName={effPlatform?.preferTileHub ? 'LayoutGrid' : 'Shield'}
              onClick={() => {
                setViewMode('vermoegen');
                setActiveReport(effPlatform?.preferTileHub ? 'accountsHub' : (effProfile?.defaultReport || 'allocation'));
                setSelectedNode(null);
              }}
              rightText={viewMode === 'vermoegen' ? '✓' : ''}
            />
            {hasFeat('budget') && (
              <MenuSubItem
                label={safeT(t, 'viewBudget', 'Budgetverwaltung')}
                iconName="DollarSign"
                onClick={() => { setViewMode('budget'); setActiveReport(null); setSelectedNode(null); }}
                rightText={viewMode === 'budget' ? '✓' : ''}
              />
            )}

            <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 mt-2 mx-1">
              {safeT(t, 'menuHeaderBookkeepingTools', 'Buchführung & Werkzeuge')}
            </div>
            {hasFeat('recurringBookings') && (
              <MenuSubItem
                label={safeT(t, 'menuRecurringBookings', 'Automatische Buchungen')}
                iconName="RefreshCw"
                onClick={() => setModalObj({ type: 'manageRecurring' })}
                rightText={(data?.recurringBookings || []).filter(r => r.active !== false).length > 0 ? String((data?.recurringBookings || []).filter(r => r.active !== false).length) : ''}
              />
            )}
            {hasFeat('aiPdfScanner') && (
              <MenuSubItem
                label={safeT(t, 'fileImportPdfKI', 'PDF Beleg scannen (KI)')}
                iconName="FileText"
                onClick={() => setModalObj({ type: 'pdfImport' })}
              />
            )}
            {hasFeat('csvImport') && (
              <MenuSubItem
                label={safeT(t, 'fileImportStandard', 'Buchungen (CSV Wizard)')}
                iconName="List"
                onClick={() => setModalObj({ type: 'csvImport' })}
              />
            )}

            <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 mt-2 mx-1">
              {safeT(t, 'menuHeaderDisplay', 'Darstellung')}
            </div>
            {typeof togglePrivacyMode === 'function' && (
              <MenuSubItem
                label={safeT(t, 'menuPrivacyMode', 'Diskret-Modus (Privacy)')}
                iconName={isPrivacyMode ? 'Lock' : 'Eye'}
                onClick={togglePrivacyMode}
                rightText={isPrivacyMode ? '✓' : fmtKey('privacy', isMac ? '⌘⇧P' : 'Ctrl+Shift+P')}
              />
            )}
            {typeof togglePropsVisible === 'function' && (
              <MenuSubItem
                label={safeT(t, 'menuPropsPanel', 'Eigenschaften-Leiste')}
                iconName="Settings"
                onClick={togglePropsVisible}
                rightText={isPropsVisible ? '✓' : ''}
              />
            )}
            <MenuSubItem
              label={safeT(t, 'menuProfileAndDisplayMode', 'Profil, OS-Modus & Schriftart...')}
              iconName="SlidersHorizontal"
              onClick={() => setModalObj({ type: 'settings', initialTab: 'profile' })}
            />
          </MenuItem>

          {/* 3. KI & MÄRKTE (Dedizierte Top-Level-Ebene für die Vollbild-Editoren: LiveEditor, Trading Agent, KI-Copilot & Datensicht) */}
          {(hasFeat('liveEditor') || hasFeat('tradingAgent') || hasFeat('aiCopilot') || hasFeat('dataView')) && (
          <MenuItem title={safeT(t, 'menuAiMarkets', 'KI & Märkte')}>
            {(hasFeat('aiCopilot') || hasFeat('tradingAgent') || hasFeat('liveEditor')) && (
              <>
                <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 mx-1">
                  {safeT(t, 'menuHeaderStudioEditors', 'KI- & Markt-Editoren')}
                </div>
                {hasFeat('liveEditor') && (
                  <MenuSubItem
                    label={safeT(t, 'viewLiveEditor', 'API LiveEditor')}
                    iconName="Cloud"
                    onClick={() => { setViewMode('liveEditor'); setActiveReport(null); setSelectedNode(null); }}
                    rightText={viewMode === 'liveEditor' ? '✓' : ''}
                  />
                )}
                {hasFeat('tradingAgent') && (
                  <MenuSubItem
                    label={safeT(t, 'menuTradingAgent', 'Trading Agent (KI)')}
                    iconName="TrendingUp"
                    onClick={() => { setViewMode('tradingAgent'); setActiveReport(null); setSelectedNode(null); }}
                    rightText={viewMode === 'tradingAgent' ? '✓' : ''}
                  />
                )}
                {hasFeat('aiCopilot') && (
                  <MenuSubItem
                    label={safeT(t, 'menuAiAssistant', 'KI-Assistent (Copilot)')}
                    iconName="Cpu"
                    onClick={() => { setViewMode('ai'); setActiveReport(null); setSelectedNode(null); }}
                    rightText={viewMode === 'ai' ? '✓' : ''}
                  />
                )}
              </>
            )}
            {hasFeat('dataView') && (
              <>
                <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 mt-2 mx-1">
                  {safeT(t, 'menuHeaderSystemData', 'System & Daten')}
                </div>
                <MenuSubItem
                  label={safeT(t, 'viewData', 'Datensicht (JSON)')}
                  iconName="Code"
                  onClick={() => { setViewMode('datensicht'); setActiveReport(null); setSelectedNode(null); }}
                  rightText={viewMode === 'datensicht' ? '✓' : ''}
                />
              </>
            )}
          </MenuItem>
          )}

          {/* 3. REPORTS (RC16: dynamisch nach aktivem Profil gefiltert) */}
          <MenuItem title={safeT(t, 'menuReports', 'Reports')}>
            {(() => {
              const groups = [
                {
                  title: safeT(t, 'menuHeaderStockReports', 'Bestandesreports'),
                  items: [
                    ...(effPlatform?.preferTileHub ? [{ id: 'accountsHub', label: safeT(t, 'repAccountsHubTitle', 'Konten · Kachel-Übersicht'), icon: 'LayoutGrid' }] : []),
                    ...(effProfile?.id === 'bookkeeper' ? [{ id: 'bookkeeperHome', label: safeT(t, 'repBookkeeperHomeTitle', 'Konten & Budget · Übersicht'), icon: 'Wallet' }] : []),
                    { id: 'overview', label: safeT(t, 'repOverview', 'Banken & Kategorien'), icon: 'List' },
                    { id: 'allocation', label: safeT(t, 'repAlloc', 'Allokation nach Banken'), icon: 'PieChart' },
                    { id: 'liquidity', label: safeT(t, 'repLiq', 'Liquiditätsrisiko'), icon: 'PieChart' },
                    { id: 'history', label: safeT(t, 'repHist', 'Historischer Verlauf'), icon: 'TrendingUp' },
                    { id: 'tax', label: dynReportLabels.taxMenu, icon: 'List' },
                    { id: 'pension3a', label: dynReportLabels.pensionMenu, icon: 'Lock' },
                    { id: 'securities', label: safeT(t, 'repSecurities', 'Aktien & Fonds Performance'), icon: 'TrendingUp' }
                  ]
                },
                {
                  title: safeT(t, 'menuHeaderFlowReports', 'Bewegungsreports'),
                  items: [
                    { id: 'categoryFlow', label: safeT(t, 'repCatFlow', 'Kategorienfluss'), icon: 'BarChart' },
                    { id: 'waterfall', label: safeT(t, 'repWaterfall', 'Wasserfallfluss'), icon: 'BarChart' },
                    { id: 'passive', label: safeT(t, 'repPassive', 'Passives Einkommen'), icon: 'DollarSign' },
                    { id: 'topFlow', label: safeT(t, 'repTopFlow', 'Top Flow Assets'), icon: 'BarChart' },
                    { id: 'bookingAnalysis', label: safeT(t, 'repBookAna', 'Buchungsanalyse'), icon: 'PieChart' }
                  ]
                },
                {
                  title: safeT(t, 'menuHeaderFutureReports', 'Zukunftsreports'),
                  items: [
                    { id: 'dividendCalendar', label: safeT(t, 'repDividendCalendar', 'Dividenden-Kalender'), icon: 'Calendar' },
                    { id: 'future', label: safeT(t, 'repSimReg', 'Simulation & Regression'), icon: 'TrendingUp' },
                    { id: 'scenarios', label: safeT(t, 'repScenFire', 'Szenarien & FIRE'), icon: 'Target' }
                  ]
                }
              ].map(g => ({ ...g, items: g.items.filter(it => canRep(it.id)) })).filter(g => g.items.length > 0);

              return groups.map((g, gi) => (
                <React.Fragment key={g.title}>
                  <div className={`px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 ${gi > 0 ? 'mt-2' : ''} mx-1`}>
                    {g.title}
                  </div>
                  {g.items.map(it => (
                    <MenuSubItem
                      key={it.id}
                      label={it.label}
                      iconName={it.icon}
                      onClick={() => { setViewMode('vermoegen'); setSelectedNode(null); setActiveReport(it.id); }}
                      rightText={(viewMode === 'vermoegen' && activeReport === it.id) ? '✓' : ''}
                    />
                  ))}
                </React.Fragment>
              ));
            })()}
          </MenuItem>

          {/* 4. PLUGINS (nur wenn im Profil aktiv) */}
          {hasFeat('plugins') && (
          <MenuItem title="Plugins">
            {plugins.length === 0 ? (
              <>
                <div className="px-3 py-2 text-xs text-gray-400 italic">
                  {safeT(t, 'menuNoPluginsPresent', 'Keine Plugins vorhanden')}
                </div>
                <hr className="border-slate-100 dark:border-slate-800 my-1"/>
                <MenuSubItem 
                  label={safeT(t, 'menuCreateInAiCopilot', 'Im AI Copilot erstellen...')} 
                  iconName="Cpu" 
                  onClick={() => { setViewMode('ai'); setSelectedNode(null); setActiveReport(null); }} 
                />
              </>
            ) : (
              <>
                <div className="px-3 py-1 bg-slate-50 dark:bg-slate-800/60 rounded text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 mx-1">
                  {safeT(t, 'menuHeaderAiReports', 'Eigene AI Reports')}
                </div>
                
                {Object.entries(groupedPlugins).map(([category, catPlugins]) => (
                  <MenuNestedItem key={category} label={category} iconName="Folder">
                    {catPlugins.map(plugin => (
                      <MenuSubItem 
                        key={plugin.id} 
                        label={plugin.title || plugin.name} 
                        iconName="FileText" 
                        onClick={() => {
                          setViewMode('plugin');
                          setActiveReport(plugin.id);
                          setSelectedNode(null);
                        }}
                        rightText={(viewMode === 'plugin' && activeReport === plugin.id) ? '✓' : ''}
                      />
                    ))}
                  </MenuNestedItem>
                ))}

                <hr className="border-slate-100 dark:border-slate-800 my-1"/>
                <MenuSubItem 
                  label={safeT(t, 'menuNewPluginCopilot', 'Neues Plugin (AI Copilot)...')} 
                  iconName="PlusCircle" 
                  onClick={() => { setViewMode('ai'); setSelectedNode(null); setActiveReport(null); }} 
                />
                <MenuSubItem 
                  label={safeT(t, 'menuManagePlugins', 'Plugins verwalten...')} 
                  iconName="Settings" 
                  onClick={() => {
                    setViewMode('managePlugins');
                    setActiveReport(null);
                    setSelectedNode(null);
                  }} 
                  rightText={viewMode === 'managePlugins' ? '✓' : ''}
                />
              </>
            )}
          </MenuItem>
          )}
          
          {/* 5. HILFE */}
          <MenuItem title={safeT(t, 'menuHelp', 'Hilfe')}>
             <MenuSubItem label={safeT(t, 'helpManual', 'Benutzerhandbuch')} iconName="Info" onClick={() => setModalObj({type: 'help'})} />
             <MenuSubItem label={safeT(t, 'menuOnboardingWizard', 'Einrichtungsassistent')} iconName="SlidersHorizontal" onClick={() => setModalObj({type: 'onboarding'})} />
             <MenuSubItem label={safeT(t, 'menuSecurityHealth', 'Sicherheits- & Daten-Check')} iconName="ShieldCheck" onClick={() => setModalObj({type: 'securityHealth'})} />
             <hr className="border-slate-100 dark:border-slate-800 my-1"/>
             <MenuSubItem label={safeT(t, 'helpAbout', 'Über FinBundle')} iconName="Star" onClick={() => setModalObj({type: 'about'})} />
          </MenuItem>
      </div>

      {/* Dedizierte freie Fenster-Drag- & Doppelklick-Zone (Windows & macOS) */}
      <div
        className="flex-1 min-w-[6px] h-full cursor-default"
        style={{ WebkitAppRegion: isDraggableTitleBar ? 'drag' : 'auto' }}
        onDoubleClick={() => {
          if (isDraggableTitleBar) handleWindowAction('maximize');
        }}
        title={isDraggableTitleBar ? safeT(t, 'titleDoubleClickMaximize', 'Doppelklick zum Vergrössern / Verkleinern') : undefined}
      />

      <div className="flex items-center h-full relative z-20 gap-0.5 pl-1 shrink-0" style={{ WebkitAppRegion: 'no-drag' }}>      
         {!hideSparklines && <BankSparklines data={data} isPrivacyMode={isPrivacyMode} hideFx={!hasFeat('fxSparkline')} t={t} />}

         {/* Undo / Redo Buttons (RC15: Detaillierte Aktions-Tooltips & Verlaufs-History) */}
         {(typeof onUndo === 'function' || typeof onRedo === 'function') && (
           <div className="flex items-center gap-0.5 mr-0.5 pr-1 border-r border-slate-800/80 shrink-0">
             <button
               type="button"
               onClick={onUndo}
               disabled={!canUndo}
               className="px-1.5 h-7 rounded-md flex items-center gap-1 text-[11px] font-bold border border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
               title={canUndo
                 ? `${safeT(t, 'btnUndo', 'Rückgängig')}: ${undoLabel || safeT(t, 'labelLastChange', 'Letzte Änderung')} (${isMac ? '⌘Z' : 'Strg+Z'})${undoCount > 0 ? ` [${undoCount}]` : ''}`
                 : `${safeT(t, 'btnUndo', 'Rückgängig')} (${safeT(t, 'tooltipNoAction', 'keine Aktion verfügbar')})`}
             >
               <Icon name="RotateCcw" size={12} />
             </button>
             <button
               type="button"
               onClick={onRedo}
               disabled={!canRedo}
               className="px-1.5 h-7 rounded-md flex items-center gap-1 text-[11px] font-bold border border-slate-800 bg-slate-900 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
               title={canRedo
                 ? `${safeT(t, 'btnRedo', 'Wiederherstellen')}: ${redoLabel || safeT(t, 'labelLastChange', 'Letzte Änderung')} (${isMac ? '⌘⇧Z' : 'Strg+Y'})${redoCount > 0 ? ` [${redoCount}]` : ''}`
                 : `${safeT(t, 'btnRedo', 'Wiederherstellen')} (${safeT(t, 'tooltipNoAction', 'keine Aktion verfügbar')})`}
             >
               <Icon name="RotateCw" size={12} />
             </button>
             <UndoHistoryPopover
               undoEntries={undoEntries}
               redoEntries={redoEntries}
               onUndoTo={onUndoTo}
               onRedoTo={onRedoTo}
               onSelectiveUndo={onSelectiveUndo}
               onSelectiveRedo={onSelectiveRedo}
               variant="desktop"
               t={t}
             />
           </div>
         )}

         {/* Zentraler Markt-Puls (Börsen-Indizes Popover, nur wenn im Profil aktiv) */}
         {hasFeat('marketPulse') && (
           <MarketIndicesButton data={data} setModalObj={setModalObj} t={t} variant="desktop" />
         )}

         {/* Running-Bar (Börsen-Laufband) Toggle (nur wenn im Profil aktiv) */}
         {hasFeat('runningBar') && typeof toggleRunningBar === 'function' && (
           <button
             type="button"
             onClick={toggleRunningBar}
             className={`px-1.5 h-7 rounded-md flex items-center gap-1 text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
               showRunningBar
                 ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                 : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
             }`}
             title={showRunningBar ? safeT(t, 'titleHideRunningBar', 'Börsen-Laufband ausblenden') : safeT(t, 'titleShowRunningBar', 'Börsen-Laufband einblenden')}
           >
             <Icon name="Activity" size={12} />
           </button>
         )}

         {/* Direkter Diskret-/Privacy-Mode Toggle in der Menüleiste */}
         {typeof togglePrivacyMode === 'function' && (
           <button
             type="button"
             onClick={togglePrivacyMode}
             className={`px-1.5 h-7 rounded-md flex items-center gap-1 text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
               isPrivacyMode
                 ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                 : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:text-white hover:border-blue-400'
             }`}
             title={isPrivacyMode ? `${safeT(t, 'titlePrivacyOff', 'Diskret-Modus deaktivieren')} (${isMac ? '⌘⇧P' : 'Strg+Shift+P'})` : `${safeT(t, 'titlePrivacyOn', 'Diskret-Modus aktivieren')} (${isMac ? '⌘⇧P' : 'Strg+Shift+P'})`}
           >
             <Icon name={isPrivacyMode ? 'Lock' : 'Eye'} size={12} />
             {isPrivacyMode && <span className="hidden xl:inline font-mono text-[10px]">••••</span>}
           </button>
         )}

         <MenuItem title={lang.toUpperCase()} alignRight={true} compact={true}>
          <MenuSubItem label="Deutsch" onClick={() => setLang('de')} rightText={lang === 'de' ? '✓' : ''} />
          <MenuSubItem label="English" onClick={() => setLang('en')} rightText={lang === 'en' ? '✓' : ''} />
          <MenuSubItem label="Français" onClick={() => setLang('fr')} rightText={lang === 'fr' ? '✓' : ''} />
          <MenuSubItem label="Italiano" onClick={() => setLang('it')} rightText={lang === 'it' ? '✓' : ''} />
        </MenuItem>

        <button
          type="button"
          className="px-2 h-full flex items-center cursor-pointer text-slate-400 hover:text-white hover:bg-slate-800/80 border-l border-slate-800/80 transition-colors shrink-0"
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        >
          <Icon name={theme === 'light' ? "Moon" : "Sun"} size={14} />
        </button>

        {/* Kompakte Fenster-Buttons (nur bei rahmenlosem Windows/Linux-Desktop ohne native OS-Titelleiste) */}
        {showWindowControls && (
          <div className="flex items-center border-l border-slate-800/80 h-full shrink-0" style={{ WebkitAppRegion: 'no-drag' }}>
            <button
              type="button"
              className="w-8 h-full flex items-center justify-center cursor-pointer text-slate-400 hover:text-white hover:bg-slate-800/90 transition-colors shrink-0"
              onClick={() => handleWindowAction('minimize')}
              title={safeT(t, 'titleMinimize', 'Minimieren')}
            >
              <Icon name="Minus" size={13} />
            </button>
            <button
              type="button"
              className="w-8 h-full flex items-center justify-center cursor-pointer text-slate-400 hover:text-white hover:bg-slate-800/90 transition-colors shrink-0"
              onClick={() => handleWindowAction('maximize')}
              title={safeT(t, 'titleMaximize', 'Maximieren / Verkleinern')}
            >
              <Icon name="Square" size={11} />
            </button>
            <button
              type="button"
              className="w-8 h-full flex items-center justify-center cursor-pointer text-slate-400 hover:text-white hover:bg-red-600 transition-colors shrink-0"
              onClick={() => handleWindowAction('close')}
              title={safeT(t, 'titleCloseWindow', 'Schliessen')}
            >
              <Icon name="X" size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

MenuBar.BankSparklines = BankSparklines;
MenuBar.MarketIndicesButton = MarketIndicesButton;
MenuBar.UndoHistoryPopover = UndoHistoryPopover;
MenuBar.DEFAULT_MARKET_INDICES = DEFAULT_MARKET_INDICES;
module.exports = MenuBar;