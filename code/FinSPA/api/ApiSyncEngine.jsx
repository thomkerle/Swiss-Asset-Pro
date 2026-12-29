// ApiSyncEngine.jsx (RC8: Dual-FX-Helper & Corporate Splits Support)
const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const ApiSyncEngine = {
    fetchHybrid: async (url) => {
        const isElectron = typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron');
        if (isElectron) {
            try {
                const nodeRequire = window.require || require;
                const electron = nodeRequire('electron');
                if (electron && electron.ipcRenderer) {
                    const response = await electron.ipcRenderer.invoke('fetch-live-price', url);
                    if (response && response.error) throw new Error(response.error);
                    return response;
                }
            } catch (e) {
                console.warn("Electron IPC Aufruf fehlgeschlagen, versuche Fallback...", e);
            }
        } 
        
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP status: ${res.status}`);
        return await res.json();
    },

    _fundamentalsUnavailable: false,

    // --- Intelligentes Caching via LocalStorage (cached niemals leere/Fehlerantworten!) ---
    fetchCached: async (url, ttlMinutes = 15, forceRefresh = false) => {
        const cacheKey = 'finspa_api_' + url.replace(/[^a-zA-Z0-9]/g, '_');
        if (!forceRefresh && ttlMinutes > 0) {
            const cachedStr = typeof localStorage !== 'undefined' ? localStorage.getItem(cacheKey) : null;
            if (cachedStr) {
                try {
                    const cached = JSON.parse(cachedStr);
                    if (Date.now() - cached.timestamp < ttlMinutes * 60 * 1000 && cached.data !== null && cached.data !== undefined) {
                        return cached.data;
                    }
                } catch (e) {}
            }
        }

        const data = await ApiSyncEngine.fetchHybrid(url);
        const isEmptyObj = data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 0;
        const isErrorPayload = data && typeof data === 'object' && !Array.isArray(data) && (data.error || data.Error || data.message === 'Forbidden');
        if (data !== null && data !== undefined && !isEmptyObj && !isErrorPayload) {
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data }));
                }
            } catch (e) {
                console.warn("LocalStorage Limit erreicht, Caching übersprungen.");
            }
        }
        return data;
    },

    fetchAssetPrice: async ({ assetNode, finKeys, baseCurrency, showToast, safeT, t }) => {
        let ticker = assetNode.ticker;
        const isin = assetNode.isin;

        if (!ticker && !isin) {
            if (showToast) showToast(safeT(t, 'msgNoTicker', 'Bitte zuerst ein Ticker-Symbol (z.B. AAPL.US) oder eine ISIN eintragen.'), 'warning');
            return null;
        }

        if (!finKeys.eodhd && !finKeys.alphavantage) {
            if (showToast) showToast(safeT(t, 'msgNoFinApiKeys', 'Keine API-Keys konfiguriert.'), 'info');
            return null;
        }

        if (showToast) showToast(safeT(t, 'msgFetchingPrice', 'Rufe Live-Kurs & Wechselkurs ab...'), 'info');

        let price = 0;
        let provider = '';
        let apiDate = getLocalTodayStr();

        try {
            if (!ticker && isin && finKeys.eodhd) {
                try {
                    // Caching für ISIN-Suche (selten veränderlich -> 24 Stunden TTL)
                    const searchJson = await ApiSyncEngine.fetchCached(`https://eodhd.com/api/search/${isin}?api_token=${finKeys.eodhd}&fmt=json`, 24 * 60);
                    if (Array.isArray(searchJson) && searchJson.length > 0) {
                        ticker = `${searchJson[0].Code}.${searchJson[0].Exchange}`;
                    }
                } catch (e) {
                    console.warn("ISIN Auflösung fehlgeschlagen:", e);
                }
            }

            if (!ticker) {
                if (showToast) showToast(safeT(t, 'msgTickerResolveFail', 'ISIN konnte nicht aufgelöst werden. Bitte Ticker manuell eintragen.'), 'warning');
                return null;
            }

            if (finKeys.eodhd) {
                try {
                    // 1. Live/Real-Time API (TTL: 5 Minuten für Schonung des Tageslimits)
                    const rtJson = await ApiSyncEngine.fetchCached(`https://eodhd.com/api/real-time/${ticker}?api_token=${finKeys.eodhd}&fmt=json`, 5);
                    if (rtJson && rtJson.close !== undefined && rtJson.close !== 'NA' && Number(rtJson.close) > 0) {
                        price = Number(rtJson.close);
                        provider = 'EODHD (Live)';
                        apiDate = getLocalTodayStr();
                    } else {
                        // 2. Fallback auf End of Day (TTL: 12 Stunden)
                        const json = await ApiSyncEngine.fetchCached(`https://eodhd.com/api/eod/${ticker}?api_token=${finKeys.eodhd}&fmt=json`, 12 * 60);
                        if (Array.isArray(json) && json.length > 0) {
                            const latestEod = json[json.length - 1];
                            const eodhdPrice = Number(latestEod.close) || 0;
                            if (eodhdPrice > 0) { 
                                price = eodhdPrice; 
                                provider = 'EODHD (EOD)'; 
                                if (latestEod.date) apiDate = latestEod.date; 
                            }
                        }
                    }
                } catch (e) {
                    console.warn("EODHD Fetch Fehler:", e);
                }
            }

            if (!price && finKeys.alphavantage) {
                try {
                    const avTicker = ticker.endsWith('.US') ? ticker.replace('.US', '') : ticker;
                    // Alpha Vantage (TTL: 15 Minuten)
                    const json = await ApiSyncEngine.fetchCached(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${avTicker}&apikey=${finKeys.alphavantage}`, 15);
                    const quote = json['Global Quote'];
                    if (quote && quote['05. price']) {
                        price = Number(quote['05. price']);
                        provider = 'Alpha Vantage';
                        if (quote['07. latest trading day']) {
                            apiDate = quote['07. latest trading day'];
                        }
                    }
                } catch (e) {
                    console.warn("Alpha Vantage Fetch Fehler:", e);
                }
            }
        } catch (e) {
            console.error("API Stock Fetch Error:", e);
        }

        let currentFxRate = parseFloat(String(assetNode.exchangeRate || '1').replace(',', '.')) || 1;
        const fromCurrency = assetNode.currency;
        
        if (fromCurrency && fromCurrency !== baseCurrency) {
            try {
                let liveFx = null;
                try {
                    // FX-Raten (TTL: 12 Stunden)
                    const fxJson = await ApiSyncEngine.fetchCached(`https://api.frankfurter.dev/v1/${apiDate}?base=${fromCurrency}&symbols=${baseCurrency}`, 12 * 60);
                    liveFx = fxJson.rates[baseCurrency];
                } catch (fxErr) {
                    const fxJson2 = await ApiSyncEngine.fetchCached(`https://api.frankfurter.app/${apiDate}?base=${fromCurrency}&symbols=${baseCurrency}`, 12 * 60);
                    liveFx = fxJson2.rates[baseCurrency];
                }
                if (liveFx) currentFxRate = liveFx;
            } catch (fxErr) {
                console.warn("FX Fetch via Frankfurter failed, using fallback/stored rate:", fxErr);
            }
        }

        return { price, provider, apiDate, currentFxRate, ticker };
    },

    // --- RC10: Persistenter lokaler Intraday-Snapshot-Cache (für EODHD $19.99 & $29.99) ---
    _readIntradayStore: () => {
        if (typeof window === 'undefined' || !window.localStorage) return {};
        try {
            const raw = localStorage.getItem('finbundle_intraday_cache_v1');
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (e) {
            return {};
        }
    },

    _writeIntradayStore: (store) => {
        if (typeof window === 'undefined' || !window.localStorage) return;
        try {
            // Maximal 5 Handelstage pro Ticker behalten, damit localStorage schlank bleibt
            const pruned = {};
            Object.keys(store || {}).forEach(tk => {
                const daysObj = store[tk];
                if (!daysObj || typeof daysObj !== 'object') return;
                const sortedDays = Object.keys(daysObj).sort().slice(-5);
                pruned[tk] = {};
                sortedDays.forEach(d => {
                    const pts = Array.isArray(daysObj[d]) ? daysObj[d].slice(-200) : [];
                    if (pts.length > 0) pruned[tk][d] = pts;
                });
            });
            localStorage.setItem('finbundle_intraday_cache_v1', JSON.stringify(pruned));
        } catch (e) {
            console.warn('[ApiSyncEngine] Intraday-Cache konnte nicht gespeichert werden:', e);
        }
    },

    recordIntradayPoint: (ticker, quoteObj) => {
        if (!ticker || !quoteObj) return;
        const price = Number(quoteObj.close ?? quoteObj.price ?? 0);
        if (!(price > 0)) return;
        const cleanTk = String(ticker).trim().toUpperCase();
        const now = new Date();
        const dayStr = getLocalTodayStr();
        const timeStr = `${dayStr} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const store = ApiSyncEngine._readIntradayStore();
        if (!store[cleanTk]) store[cleanTk] = {};
        if (!Array.isArray(store[cleanTk][dayStr])) store[cleanTk][dayStr] = [];
        const list = store[cleanTk][dayStr];

        // Falls erster Snapshot heute & previousClose/open bekannt: Tagesstart-Anker setzen für sinnvolle Tageskurve
        const openRef = Number(quoteObj.open || quoteObj.previousClose || 0);
        if (list.length === 0 && openRef > 0 && Math.abs(openRef - price) / openRef < 0.5) {
            const startTime = `${dayStr} 09:00`;
            if (startTime < timeStr) {
                list.push({
                    datetime: startTime,
                    open: openRef,
                    high: openRef,
                    low: openRef,
                    close: openRef,
                    source: 'open_anchor'
                });
            }
        }

        const newPoint = {
            datetime: timeStr,
            open: Number(quoteObj.open || price),
            high: Number(quoteObj.high || price),
            low: Number(quoteObj.low || price),
            close: price,
            source: quoteObj.source || 'realtime_snapshot'
        };

        const last = list[list.length - 1];
        if (last && last.datetime === timeStr) {
            list[list.length - 1] = newPoint;
        } else {
            list.push(newPoint);
        }
        ApiSyncEngine._writeIntradayStore(store);
    },

    saveIntradaySeries: (ticker, points) => {
        if (!ticker || !Array.isArray(points) || points.length === 0) return;
        const cleanTk = String(ticker).trim().toUpperCase();
        const store = ApiSyncEngine._readIntradayStore();
        if (!store[cleanTk]) store[cleanTk] = {};
        const byDay = {};
        points.forEach(p => {
            const dt = String(p.datetime || p.date || '').trim();
            const day = dt.split(' ')[0];
            if (!day || day.length < 10) return;
            if (!byDay[day]) byDay[day] = [];
            byDay[day].push({
                datetime: dt,
                open: Number(p.open || p.close || 0),
                high: Number(p.high || p.close || 0),
                low: Number(p.low || p.close || 0),
                close: Number(p.close || 0),
                source: 'eodhd_intraday'
            });
        });
        Object.keys(byDay).forEach(d => {
            store[cleanTk][d] = byDay[d];
        });
        ApiSyncEngine._writeIntradayStore(store);
    },

    getIntradayPoints: (ticker) => {
        if (!ticker) return { date: null, points: [], source: 'none' };
        const cleanTk = String(ticker).trim().toUpperCase();
        const store = ApiSyncEngine._readIntradayStore();
        const daysObj = store[cleanTk];
        if (!daysObj || typeof daysObj !== 'object') return { date: null, points: [], source: 'none' };
        const days = Object.keys(daysObj).sort();
        if (days.length === 0) return { date: null, points: [], source: 'none' };
        const latestDay = days[days.length - 1];
        const pts = (daysObj[latestDay] || []).filter(p => p && Number(p.close) > 0);
        const src = pts.some(p => p.source === 'eodhd_intraday') ? 'eodhd_intraday_cache' : 'local_snapshot_cache';
        return { date: latestDay, points: pts, source: src };
    },

    // --- RC10: EODHD Multi-Ticker Batch Real-Time ($19.99 All-World inklusive!) ---
    fetchRealTimeBatch: async ({ tickers = [], finKeys, ttlMinutes = 5 }) => {
        const key = finKeys?.eodhd;
        const resultMap = {};
        if (!key || !Array.isArray(tickers) || tickers.length === 0) return resultMap;

        const uniqueTickers = Array.from(new Set(
            tickers.map(tk => String(tk || '').trim().toUpperCase()).filter(Boolean)
        ));
        if (uniqueTickers.length === 0) return resultMap;

        const chunkSize = 20;
        for (let i = 0; i < uniqueTickers.length; i += chunkSize) {
            const chunk = uniqueTickers.slice(i, i + chunkSize);
            const first = chunk[0];
            const rest = chunk.slice(1);
            const sParam = rest.length > 0 ? `&s=${encodeURIComponent(rest.join(','))}` : '';
            const url = `https://eodhd.com/api/real-time/${encodeURIComponent(first)}?api_token=${key}&fmt=json${sParam}`;

            try {
                const json = await ApiSyncEngine.fetchCached(url, ttlMinutes);
                const rows = Array.isArray(json) ? json : (json && typeof json === 'object' ? [json] : []);
                rows.forEach(item => {
                    if (!item || !item.code) return;
                    const code = String(item.code).trim().toUpperCase();
                    const closeVal = Number(item.close);
                    const prevVal = Number(item.previousClose || 0);
                    const effPrice = (isFinite(closeVal) && closeVal > 0) ? closeVal : (isFinite(prevVal) && prevVal > 0 ? prevVal : 0);
                    if (!(effPrice > 0)) return;
                    const qObj = {
                        code,
                        price: effPrice,
                        close: effPrice,
                        open: Number(item.open) > 0 ? Number(item.open) : effPrice,
                        high: Number(item.high) > 0 ? Number(item.high) : effPrice,
                        low: Number(item.low) > 0 ? Number(item.low) : effPrice,
                        previousClose: prevVal > 0 ? prevVal : effPrice,
                        change: isFinite(Number(item.change)) ? Number(item.change) : 0,
                        change_p: isFinite(Number(item.change_p)) ? Number(item.change_p) : 0,
                        volume: isFinite(Number(item.volume)) ? Number(item.volume) : 0,
                        timestamp: item.timestamp || Math.floor(Date.now() / 1000)
                    };
                    resultMap[code] = qObj;
                    ApiSyncEngine.recordIntradayPoint(code, qObj);
                });
            } catch (e) {
                console.warn('[ApiSyncEngine] Batch Real-Time Chunk Fehler:', chunk[0], e);
            }
        }
        return resultMap;
    },

    // --- RC10: EODHD Dividenden-Historie ($19.99 All-World inklusive!) ---
    fetchDividends: async ({ ticker, finKeys, fromDate = null, forceRefresh = false }) => {
        if (!ticker || !finKeys?.eodhd) return [];
        const fallbackFrom = fromDate || (() => {
            const d = new Date();
            d.setFullYear(d.getFullYear() - 5);
            return d.toISOString().split('T')[0];
        })();
        const url = `https://eodhd.com/api/div/${encodeURIComponent(ticker)}?from=${encodeURIComponent(fallbackFrom)}&api_token=${finKeys.eodhd}&fmt=json`;
        try {
            const json = await ApiSyncEngine.fetchCached(url, 12 * 60, forceRefresh);
            if (!Array.isArray(json)) return [];
            return json
                .filter(d => d && d.date && Number(d.value || d.unadjustedValue || 0) > 0)
                .map(d => ({
                    date: d.date,
                    paymentDate: d.paymentDate || d.date,
                    value: Number(d.unadjustedValue || d.value || 0),
                    adjustedValue: Number(d.value || d.unadjustedValue || 0),
                    currency: d.currency || '',
                    period: d.period || ''
                }))
                .sort((a, b) => String(b.date).localeCompare(String(a.date)));
        } catch (e) {
            console.warn('[ApiSyncEngine] EODHD Dividends Fetch Error:', e);
            throw e;
        }
    },

    // --- RC10: EODHD $19.99 All-World Detail-Paket (Dividenden-Historie + Splits + 52W / SMA / RSI / Volumen aus 1J-EOD) ---
    fetchAllWorldDetails: async ({ ticker, finKeys, currentPrice = 0, forceRefresh = false }) => {
        if (!ticker || !finKeys?.eodhd) return null;
        const today = new Date();
        const from1Y = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()).toISOString().split('T')[0];
        const toStr = getLocalTodayStr();
        const eodUrl = `https://eodhd.com/api/eod/${encodeURIComponent(ticker)}?from=${from1Y}&to=${toStr}&period=d&api_token=${finKeys.eodhd}&fmt=json`;

        const errors = [];
        const [eodRows, divRows, splitRows] = await Promise.all([
            ApiSyncEngine.fetchCached(eodUrl, 12 * 60, forceRefresh).catch(err => { errors.push(`EOD: ${err.message}`); return []; }),
            ApiSyncEngine.fetchDividends({ ticker, finKeys, forceRefresh }).catch(err => { errors.push(`DIV: ${err.message}`); return []; }),
            ApiSyncEngine.fetchSplits({ ticker, finKeys, fromDate: '2010-01-01' }).catch(err => { errors.push(`SPLIT: ${err.message}`); return []; })
        ]);

        let high52 = null, low52 = null, sma50 = null, sma200 = null, rsi14 = null, lastClose = Number(currentPrice || 0), return1Y = null, avgVolume = null, eodCount = 0;
        if (Array.isArray(eodRows) && eodRows.length > 0) {
            const sorted = [...eodRows].filter(r => r && Number(r.close) > 0).sort((a, b) => String(a.date).localeCompare(String(b.date)));
            eodCount = sorted.length;
            const closes = sorted.map(r => Number(r.close));
            const highs = sorted.map(r => Number(r.high || r.close));
            const lows = sorted.map(r => Number(r.low || r.close));
            const vols = sorted.map(r => Number(r.volume || 0)).filter(v => v > 0);
            if (closes.length > 0) {
                lastClose = closes[closes.length - 1];
                high52 = Math.max(...highs);
                low52 = Math.min(...lows);
                if (vols.length > 0) {
                    const last20 = vols.slice(-20);
                    avgVolume = Math.round(last20.reduce((s, v) => s + v, 0) / last20.length);
                }
                if (closes.length >= 2 && closes[0] > 0) {
                    return1Y = ((lastClose - closes[0]) / closes[0]) * 100;
                }
                const avg = (n) => closes.length >= n ? (closes.slice(-n).reduce((s, v) => s + v, 0) / n) : null;
                sma50 = avg(50);
                sma200 = avg(200);
                if (closes.length >= 15) {
                    let gains = 0, losses = 0;
                    const slice = closes.slice(-15);
                    for (let i = 1; i < slice.length; i++) {
                        const diff = slice[i] - slice[i - 1];
                        if (diff >= 0) gains += diff;
                        else losses += Math.abs(diff);
                    }
                    const avgG = gains / 14;
                    const avgL = losses / 14;
                    rsi14 = avgL === 0 ? 100 : (100 - (100 / (1 + (avgG / avgL))));
                }
            }
        }

        const cutoff12M = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()).toISOString().split('T')[0];
        const safeDivs = Array.isArray(divRows) ? divRows : [];
        let divsForYield = safeDivs.filter(d => d.date >= cutoff12M);
        let yieldBasisNote = 'TTM (12M)';
        if (divsForYield.length === 0 && safeDivs.length > 0) {
            const latestYr = String(safeDivs[0].date).slice(0, 4);
            divsForYield = safeDivs.filter(d => String(d.date).startsWith(latestYr));
            yieldBasisNote = `${latestYr}`;
        }

        const ttmDividend = divsForYield.reduce((s, d) => s + Number(d.value || 0), 0);
        const payoutMonthsSet = new Set(
            divsForYield.map(d => parseInt(String(d.paymentDate || d.date).split('-')[1], 10)).filter(m => m >= 1 && m <= 12)
        );
        const payoutMonths = Array.from(payoutMonthsSet).sort((a, b) => a - b);
        const divCount12M = divsForYield.length;
        const inferredInterval = divCount12M >= 10 ? 'monthly' : (divCount12M >= 3 ? 'quarterly' : (divCount12M === 2 ? 'semi-annual' : (divCount12M === 1 ? 'annual' : '')));

        const refPrice = lastClose > 0 ? lastClose : Number(currentPrice || 0);
        const computedYield = (ttmDividend > 0 && refPrice > 0) ? (ttmDividend / refPrice) : null;
        const latestDiv = safeDivs[0] || null;
        const safeSplits = Array.isArray(splitRows)
            ? [...splitRows].sort((a, b) => String(b.date).localeCompare(String(a.date)))
            : [];
        const latestSplit = safeSplits[0] || null;

        return {
            source: 'eodhd_all_world',
            endpointsOk: {
                eod: eodCount > 0,
                div: safeDivs.length > 0,
                splits: safeSplits.length > 0
            },
            errors,
            eodCount,
            avgVolume,
            yield: computedYield,
            yieldBasisNote,
            ttmDividend: ttmDividend > 0 ? Number(ttmDividend.toFixed(4)) : null,
            divCount12M,
            payoutMonths,
            inferredInterval,
            exDate: latestDiv?.date || null,
            paymentDate: latestDiv?.paymentDate || null,
            dividendHistory: safeDivs.slice(0, 36),
            splitHistory: safeSplits.slice(0, 12),
            high52,
            low52,
            sma50,
            sma200,
            rsi14,
            return1Y,
            lastClose: refPrice > 0 ? refPrice : null,
            splitsCount: safeSplits.length,
            lastSplit: latestSplit ? `${latestSplit.date} (${latestSplit.splitFrom}:${latestSplit.splitTo})` : null
        };
    },

    // --- RC10: Abruf von Fundamentaldaten / All-World-Profil (respektiert eodhdPlan ohne unnötige 403-Calls!) ---
    fetchFundamentals: async ({ ticker, finKeys, currentPrice = 0, eodhdPlan = 'auto', forceRefresh = false }) => {
        if (!ticker) return null;

        const wantFundamentalsApi = eodhdPlan === 'fundamentals' || (eodhdPlan === 'auto' && !ApiSyncEngine._fundamentalsUnavailable);

        if (finKeys?.eodhd && wantFundamentalsApi) {
            const url = `https://eodhd.com/api/fundamentals/${encodeURIComponent(ticker)}?api_token=${finKeys.eodhd}&fmt=json`;
            try {
                const json = await ApiSyncEngine.fetchCached(url, 24 * 60, forceRefresh);
                if (json && typeof json === 'object' && (json.Highlights || json.General || json.Valuation)) {
                    const awExtra = await ApiSyncEngine.fetchAllWorldDetails({ ticker, finKeys, currentPrice, forceRefresh }).catch(() => null);
                    const rawFundYield = json.Highlights?.DividendYield ?? json.Valuation?.ForwardAnnualDividendYield;
                    const numFundYield = rawFundYield !== undefined && rawFundYield !== null ? Number(rawFundYield) : null;
                    const effYield = (numFundYield && numFundYield > 0) ? numFundYield : (awExtra?.yield || null);
                    return {
                        ...(awExtra || {}),
                        source: 'eodhd_fundamentals',
                        endpointsOk: { ...(awExtra?.endpointsOk || {}), fundamentals: true },
                        yield: effYield,
                        exDate: json.SplitsDividends?.ExDividendDate || json.SplitsDividends?.ForwardExDividendDate || awExtra?.exDate || null,
                        pe: json.Valuation?.TrailingPE || json.Highlights?.PERatio || null,
                        eps: json.Highlights?.EPSEstimateCurrentYear || json.Highlights?.EPS || null,
                        high52: json.Technicals?.['52WeekHigh'] || awExtra?.high52 || null,
                        low52: json.Technicals?.['52WeekLow'] || awExtra?.low52 || null,
                        mcap: json.Highlights?.MarketCapitalization || null,
                        sector: json.General?.Sector || null,
                        industry: json.General?.Industry || null,
                        description: json.General?.Description || null
                    };
                }
            } catch (e) {
                if (String(e.message || '').includes('403') || String(e.message || '').includes('401')) {
                    ApiSyncEngine._fundamentalsUnavailable = true;
                }
                console.warn("EODHD Fundamentals Fetch (wechsle auf All-World-Profil):", e.message);
            }
        }

        if (finKeys?.eodhd) {
            try {
                const awData = await ApiSyncEngine.fetchAllWorldDetails({ ticker, finKeys, currentPrice, forceRefresh });
                if (awData && (awData.eodCount > 0 || (awData.dividendHistory && awData.dividendHistory.length > 0) || (awData.splitHistory && awData.splitHistory.length > 0) || (awData.errors && awData.errors.length > 0))) {
                    return awData;
                }
            } catch (e) {
                console.warn('EODHD All-World Details Error:', e);
            }
        }

        if (finKeys?.alphavantage) {
            const avTicker = ticker.endsWith('.US') ? ticker.replace('.US', '') : ticker;
            const url = `https://www.alphavantage.co/query?function=OVERVIEW&symbol=${encodeURIComponent(avTicker)}&apikey=${finKeys.alphavantage}`;
            try {
                const json = await ApiSyncEngine.fetchCached(url, 24 * 60, forceRefresh);
                if (json && Object.keys(json).length > 0 && !json.Note && !json.Information) {
                    return {
                        source: 'alphavantage',
                        endpointsOk: { fundamentals: true },
                        yield: Number(json.DividendYield || 0) || null,
                        exDate: json.ExDividendDate || null,
                        pe: json.PERatio || null,
                        eps: json.EPS || null,
                        high52: json['52WeekHigh'] || null,
                        low52: json['52WeekLow'] || null,
                        mcap: json.MarketCapitalization || null,
                        sector: json.Sector || null,
                        industry: json.Industry || null,
                        description: json.Description || null,
                        dividendHistory: [],
                        splitHistory: []
                    };
                }
            } catch (e) {
                console.warn("Alpha Vantage Fundamentals Fetch Error", e);
            }
        }
        return null;
    },

    // --- RC8: Bidirektionaler FX-Kursabruf (Fremdwährung <-> App-Währung) ---
    fetchFxRate: async ({ fromCurrency, toCurrency, date = null }) => {
        if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return 1;
        const todayStr = getLocalTodayStr();
        const endpointDate = (!date || date > todayStr) ? 'latest' : date;

        const urls = [
            `https://api.frankfurter.dev/v1/${endpointDate}?base=${encodeURIComponent(fromCurrency)}&symbols=${encodeURIComponent(toCurrency)}`,
            `https://api.frankfurter.app/${endpointDate}?base=${encodeURIComponent(fromCurrency)}&symbols=${encodeURIComponent(toCurrency)}`
        ];
        if (endpointDate !== 'latest') {
            urls.push(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(fromCurrency)}&symbols=${encodeURIComponent(toCurrency)}`);
        }

        for (const u of urls) {
            try {
                const json = await ApiSyncEngine.fetchCached(u, 12 * 60);
                if (json?.rates?.[toCurrency]) {
                    return Number(json.rates[toCurrency]);
                }
            } catch (e) {}
        }
        return null;
    },

    // --- RC8: Historische Aktiensplits über EODHD abrufen ---
    fetchSplits: async ({ ticker, finKeys, fromDate = '2000-01-01' }) => {
        if (!ticker || !finKeys?.eodhd) return [];
        const url = `https://eodhd.com/api/splits/${encodeURIComponent(ticker)}?from=${encodeURIComponent(fromDate)}&api_token=${finKeys.eodhd}&fmt=json`;
        try {
            const json = await ApiSyncEngine.fetchCached(url, 24 * 60);
            if (!Array.isArray(json)) return [];
            return json.map(item => {
                // EODHD Format: { date: '2024-06-10', split: '10.000000/1.000000' } (Neu/Alt)
                const parts = String(item.split || '1/1').split('/').map(Number);
                const splitTo = parts[0] > 0 ? parts[0] : 1;
                const splitFrom = parts[1] > 0 ? parts[1] : 1;
                return {
                    date: item.date,
                    splitFrom,
                    splitTo,
                    splitRatio: Number((splitTo / splitFrom).toFixed(6)),
                    rawSplit: item.split
                };
            }).filter(s => s.date && s.splitRatio > 0 && Math.abs(s.splitRatio - 1) > 1e-6);
        } catch (e) {
            console.warn("EODHD Splits Fetch Error:", e);
            return [];
        }
    }
};

module.exports = ApiSyncEngine;