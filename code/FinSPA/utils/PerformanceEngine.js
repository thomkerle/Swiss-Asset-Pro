/**
 * @file PerformanceEngine.js
 * @description Bankübliche Performance- & Attributions-Engine für FinBundle PRO RC14 (Welle 3).
 * - XIRR (Money-Weighted Return p.a.) mittels Newton-Raphson + Bisektions-Fallback auf exakten Cashflow-Daten
 * - TWR (Time-Weighted Return, kumuliert & annualisiert p.a.) über Sub-Perioden-Verkettung an Cashflow-Stichtagen
 * - Exakte Zerlegung der Fremdwährungs-Gesamtrendite in:
 *     1) Reiner Kurseffekt (Asset-Performance in Originalwährung)
 *     2) Währungseffekt (FX-Impact aus Wechselkursänderung)
 *     3) Dividenden-/Zinsertrag (in Basiswährung)
 * 100 % lokal, offline-fähig, null externe Abhängigkeiten.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_YEAR = 365.25;

const parseIsoLocal = (iso) => {
  if (!iso) return null;
  const p = String(iso).trim().slice(0, 10).split('-').map(Number);
  if (p.length !== 3 || p.some(isNaN)) return null;
  return new Date(p[0], p[1] - 1, p[2]);
};

const parseRateSafe = (r) => {
  const n = parseFloat(String(r ?? '').replace(',', '.'));
  return (isFinite(n) && n > 0) ? n : 0;
};

const daysBetween = (d1, d2) => Math.round((d2.getTime() - d1.getTime()) / DAY_MS);

/**
 * Berechnet XIRR (annualisierte geldgewichtete Rendite als Dezimalzahl, z.B. 0.085 = 8.5% p.a.)
 * cashflows: [{ date: 'YYYY-MM-DD', amount: number }]
 * Konvention: Abfluss (Kauf/Einzahlung/Startbestand) < 0, Zufluss (Verkauf/Dividende/Endwert) > 0.
 */
const computeXIRR = (cashflows) => {
  if (!Array.isArray(cashflows) || cashflows.length < 2) return null;

  // Cashflows am selben Datum aggregieren
  const byDate = {};
  cashflows.forEach(cf => {
    if (!cf || !cf.date) return;
    const amt = Number(cf.amount);
    if (!isFinite(amt) || Math.abs(amt) < 1e-6) return;
    const dKey = String(cf.date).slice(0, 10);
    byDate[dKey] = (byDate[dKey] || 0) + amt;
  });

  const entries = Object.keys(byDate)
    .sort()
    .map(d => ({ date: d, dateObj: parseIsoLocal(d), amount: byDate[d] }))
    .filter(e => e.dateObj && Math.abs(e.amount) >= 1e-4);

  if (entries.length < 2) return null;
  const hasPos = entries.some(e => e.amount > 0);
  const hasNeg = entries.some(e => e.amount < 0);
  if (!hasPos || !hasNeg) return null;

  const t0 = entries[0].dateObj;
  const totalDays = daysBetween(t0, entries[entries.length - 1].dateObj);
  if (totalDays < 7) return null; // Unter 7 Tagen ergibt Annualisierung keine sinnvolle p.a.-Zahl

  const pts = entries.map(e => ({
    t: daysBetween(t0, e.dateObj) / DAYS_PER_YEAR,
    cf: e.amount
  }));

  const npv = (rate) => {
    const base = 1 + rate;
    if (base <= 1e-9) return NaN;
    let sum = 0;
    for (let i = 0; i < pts.length; i++) {
      sum += pts[i].cf / Math.pow(base, pts[i].t);
    }
    return sum;
  };

  const npvAndDeriv = (rate) => {
    const base = 1 + rate;
    if (base <= 1e-9) return { f: NaN, df: NaN };
    const invBase = 1 / base;
    let f = 0;
    let df = 0;
    for (let i = 0; i < pts.length; i++) {
      const t = pts[i].t;
      const pv = t === 0 ? pts[i].cf : pts[i].cf / Math.pow(base, t);
      f += pv;
      if (t !== 0) df -= t * pv * invBase;
    }
    return { f, df };
  };

  // 1. Newton-Raphson mit mehreren Startwerten (einzelner Math.pow-Durchlauf je Iteration)
  const seeds = [0.08, 0.0, 0.25, -0.2, 0.6];
  for (const seed of seeds) {
    let r = seed;
    let ok = true;
    for (let iter = 0; iter < 60; iter++) {
      const { f, df } = npvAndDeriv(r);
      if (!isFinite(f) || !isFinite(df) || Math.abs(df) < 1e-12) { ok = false; break; }
      const next = r - f / df;
      if (!isFinite(next) || next <= -0.9999 || next > 50) { ok = false; break; }
      if (Math.abs(next - r) < 1e-7 && Math.abs(npv(next)) < 1e-3) {
        return next;
      }
      r = next;
    }
    if (ok && Math.abs(npv(r)) < 1e-2 && r > -0.999 && r < 50) return r;
  }

  // 2. Bisektions-Fallback über abgestufte Intervalle
  const brackets = [[-0.99, 0.0], [0.0, 1.0], [1.0, 10.0], [-0.999, 20.0]];
  for (const [loInit, hiInit] of brackets) {
    let lo = loInit, hi = hiInit;
    let fLo = npv(lo), fHi = npv(hi);
    if (!isFinite(fLo) || !isFinite(fHi) || fLo * fHi > 0) continue;
    for (let iter = 0; iter < 90; iter++) {
      const mid = (lo + hi) / 2;
      const fMid = npv(mid);
      if (!isFinite(fMid)) break;
      if (Math.abs(fMid) < 1e-4 || (hi - lo) < 1e-7) return mid;
      if (fLo * fMid <= 0) { hi = mid; fHi = fMid; }
      else { lo = mid; fLo = fMid; }
    }
    return (lo + hi) / 2;
  }
  return null;
};

/**
 * Ermittelt den effektiven Wechselkurs eines Assets an einem Stichtag (konsistent zu DataEngine).
 */
const resolveAssetFxAtDate = (asset, targetDate, allAssets, baseCurrency, portfolioEval = null) => {
  if (!asset || !asset.currency || asset.currency === baseCurrency) return 1;
  if (portfolioEval && typeof portfolioEval.getEvaluator === 'function') {
    const ev = portfolioEval.getEvaluator(asset);
    if (ev && typeof ev.getPerfFxAt === 'function') return ev.getPerfFxAt(targetDate);
  }
  let rate = 0;
  const bks = (asset.bookings || [])
    .filter(b => b && !b._isAutoValuation && b.date && b.date <= targetDate && parseRateSafe(b.bookingExchangeRate) > 0 && parseRateSafe(b.bookingExchangeRate) !== 1)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (bks.length > 0) rate = parseRateSafe(bks[0].bookingExchangeRate);

  if (!rate) {
    let latestD = '1970-01-01';
    (allAssets || []).forEach(other => {
      if (other.currency === asset.currency && Array.isArray(other.bookings)) {
        other.bookings.forEach(b => {
          const br = parseRateSafe(b.bookingExchangeRate);
          if (br > 0 && br !== 1 && b.date <= targetDate && b.date > latestD) {
            rate = br;
            latestD = b.date;
          }
        });
      }
    });
  }
  if (!rate) rate = parseRateSafe(asset.exchangeRate) || 1;
  return rate;
};

/**
 * Extrahiert externe Cashflows eines Assets (für XIRR & TWR) in Basiswährung.
 * Externe Cashflows:
 * - Kauf / Einzahlung -> investor cashflow < 0 (Mittelzufluss ins Portfolio)
 * - Verkauf / Auszahlung -> investor cashflow > 0 (Mittelabfluss aus Portfolio)
 * - Dividende / Zinszahlung -> bei XIRR positiver Rückfluss (sofern nicht im Endwert enthalten; bei managed_fund bereits im Saldo -> nicht doppelt zählen)
 */
const extractAssetCashflows = (asset, allAssets, startDate, endDate, baseCurrency, DataEngine, portfolioEval = null) => {
  const { getAssetValueAtDate = () => 0 } = DataEngine || {};
  const assetEval = portfolioEval && typeof portfolioEval.getEvaluator === 'function' ? portfolioEval.getEvaluator(asset) : null;
  const valAt = (d) => assetEval ? assetEval.getValueAt(d) : Number(getAssetValueAtDate(asset, d, allAssets, baseCurrency) || 0);
  const fxAt = (d) => assetEval ? assetEval.getPerfFxAt(d) : resolveAssetFxAtDate(asset, d, allAssets, baseCurrency, portfolioEval);

  const xirrFlows = [];
  const externalFlowByDate = {}; // Für TWR: Netto-Einzahlung am Tag d (>0 = Einzahlung ins Depot, <0 = Entnahme)
  const isManaged = asset.assetClass === 'managed_fund' || asset.assetClass === 'pension_3a_managed';
  const curFxDefault = fxAt(endDate);

  // Anfangsbestand am Tag vor startDate (bei periodischer Betrachtung)
  let startVal = 0;
  if (startDate) {
    const sdObj = parseIsoLocal(startDate);
    if (sdObj) {
      const prevDay = new Date(sdObj.getFullYear(), sdObj.getMonth(), sdObj.getDate() - 1);
      const prevStr = `${prevDay.getFullYear()}-${String(prevDay.getMonth() + 1).padStart(2, '0')}-${String(prevDay.getDate()).padStart(2, '0')}`;
      startVal = Number(valAt(prevStr) || 0);
      if (startVal > 0.01) {
        xirrFlows.push({ date: startDate, amount: -startVal });
      }
    }
  }

  const baseBookings = assetEval
    ? assetEval.validBookings.filter(b => b.date && (!startDate || b.date >= startDate) && b.date <= endDate)
    : [...(asset.bookings || [])]
        .filter(b => b && !b._isAutoValuation && b.date && (!startDate || b.date >= startDate) && b.date <= endDate)
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const sortedBalsAll = assetEval
    ? assetEval.sortedBalances.filter(b => b.date <= endDate)
    : (Array.isArray(asset.balances) && asset.balances.length > 0
        ? [...asset.balances].filter(b => b && b.date && b.date <= endDate).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
        : []);

  // Falls kein Startbestand vor startDate und nur Balances ohne Buchungen existieren: ersten Saldo als Start-Cashflow nutzen
  if (startVal <= 0.01 && baseBookings.length === 0 && sortedBalsAll.length > 0) {
    const firstBal = sortedBalsAll.find(b => !startDate || b.date >= startDate) || sortedBalsAll[0];
    if (firstBal && Number(firstBal.amount) > 0) {
      const balFx = fxAt(firstBal.date);
      const vBase = Number(firstBal.amount) * balFx;
      xirrFlows.push({ date: firstBal.date, amount: -vBase });
    }
  } else if (startVal <= 0.01 && sortedBalsAll.length > 0) {
    const firstBal = sortedBalsAll[0];
    if (firstBal && (!baseBookings[0] || firstBal.date <= baseBookings[0].date) && Number(firstBal.amount) > 0) {
      const balFx = fxAt(firstBal.date);
      const vBase = Number(firstBal.amount) * balFx;
      xirrFlows.push({ date: firstBal.date, amount: -vBase });
    }
  }

  const isForeign = Boolean(asset.currency && asset.currency !== baseCurrency);
  for (let i = 0; i < baseBookings.length; i++) {
    const bk = baseBookings[i];
    const bType = String(bk.type || '').toLowerCase().trim();
    if (bType === 'split' || bType === 'wertanpassung') continue;
    const sub = String(bk.subCategory || '').toLowerCase().trim();
    const rawAmt = Math.abs(Number(bk.amount || 0));
    if (rawAmt <= 0) continue;

    const bkFx = isForeign
      ? (parseRateSafe(bk.bookingExchangeRate) || fxAt(bk.date) || curFxDefault)
      : 1;
    const amtBase = rawAmt * bkFx;

    const isDivOrInt = bType === 'dividende' || bType === 'ausschüttung' || bType === 'zinszahlung' ||
      (bType === 'einzahlung' && (sub.includes('dividende') || sub.includes('ausschüttung') || sub.includes('zins')));

    if (isDivOrInt) {
      if (!isManaged) {
        xirrFlows.push({ date: bk.date, amount: amtBase });
      }
      continue;
    }

    if (bType === 'gebühr' || bType === 'gebuehr') {
      if (!isManaged) {
        xirrFlows.push({ date: bk.date, amount: -amtBase });
      }
      continue;
    }

    if (bType === 'kauf' || bType === 'einzahlung') {
      xirrFlows.push({ date: bk.date, amount: -amtBase });
      externalFlowByDate[bk.date] = (externalFlowByDate[bk.date] || 0) + amtBase;
    } else if (bType === 'verkauf' || bType === 'auszahlung') {
      xirrFlows.push({ date: bk.date, amount: amtBase });
      externalFlowByDate[bk.date] = (externalFlowByDate[bk.date] || 0) - amtBase;
    }
  }

  const endVal = Number(valAt(endDate) || 0);
  if (endVal > 0.01) {
    xirrFlows.push({ date: endDate, amount: endVal });
  }

  return { xirrFlows, externalFlowByDate, startVal, endVal };
};

/**
 * Berechnet die bankübliche Zeitgewichtete Rendite (TWR, kumuliert & p.a.)
 * über Sub-Perioden-Verkettung an Cashflow- & Monatsend-Stichtagen.
 */
const computePortfolioTWR = (assets, allAssets, startDate, endDate, baseCurrency, DataEngine, portfolioEval = null, precomputedFlowsByAsset = null) => {
  const { getAssetValueAtDate = () => 0, generateMonthEnds = () => [] } = DataEngine || {};
  if (!Array.isArray(assets) || assets.length === 0 || !startDate || !endDate || startDate >= endDate) {
    return { twrCumPct: null, twrAnnPct: null, periodsCount: 0 };
  }

  const activeEval = portfolioEval || (DataEngine && typeof DataEngine.createPortfolioEvaluator === 'function'
    ? DataEngine.createPortfolioEvaluator(assets, allAssets, baseCurrency)
    : null);

  const aggFlows = {};
  const dividendsByDate = {};
  const datesSet = new Set([startDate, endDate]);

  const monthEnds = typeof generateMonthEnds === 'function' ? generateMonthEnds(startDate, endDate) : [];
  monthEnds.forEach(d => { if (d >= startDate && d <= endDate) datesSet.add(d); });

  for (let ai = 0; ai < assets.length; ai++) {
    const asset = assets[ai];
    const isManaged = asset.assetClass === 'managed_fund' || asset.assetClass === 'pension_3a_managed';
    const isForeign = Boolean(asset.currency && asset.currency !== baseCurrency);
    const assetEval = activeEval ? activeEval.getEvaluator(asset) : null;

    const extFlows = (precomputedFlowsByAsset && precomputedFlowsByAsset.has(asset))
      ? precomputedFlowsByAsset.get(asset)
      : extractAssetCashflows(asset, allAssets, startDate, endDate, baseCurrency, DataEngine, activeEval).externalFlowByDate;

    const flowKeys = Object.keys(extFlows);
    for (let k = 0; k < flowKeys.length; k++) {
      const d = flowKeys[k];
      if (d < startDate || d > endDate) continue;
      aggFlows[d] = (aggFlows[d] || 0) + extFlows[d];
      datesSet.add(d);
    }

    // Dividenden als interner Ertrag der Sub-Periode erfassen (bei nicht-managed Wertpapieren)
    if (!isManaged) {
      const bks = assetEval ? assetEval.validBookings : (asset.bookings || []);
      for (let bi = 0; bi < bks.length; bi++) {
        const bk = bks[bi];
        if (!bk || bk._isAutoValuation || !bk.date || bk.date < startDate || bk.date > endDate) continue;
        const bt = String(bk.type || '').toLowerCase().trim();
        if (bt === 'dividende' || bt === 'ausschüttung' || bt === 'zinszahlung') {
          const fx = isForeign
            ? (parseRateSafe(bk.bookingExchangeRate) || (assetEval ? assetEval.getPerfFxAt(bk.date) : resolveAssetFxAtDate(asset, bk.date, allAssets, baseCurrency, activeEval)) || 1)
            : 1;
          dividendsByDate[bk.date] = (dividendsByDate[bk.date] || 0) + Math.abs(Number(bk.amount || 0)) * fx;
          datesSet.add(bk.date);
        }
      }
    }
  }

  const sortedDates = Array.from(datesSet).sort();
  if (sortedDates.length < 2) return { twrCumPct: null, twrAnnPct: null, periodsCount: 0 };

  const portValAt = activeEval
    ? (dStr) => activeEval.getPortfolioValueAt(dStr)
    : (dStr) => assets.reduce((sum, a) => sum + Number(getAssetValueAtDate(a, dStr, allAssets, baseCurrency) || 0), 0);

  let twrFactor = 1.0;
  let validPeriods = 0;
  let firstActiveDate = null;

  // Jeder Stichtag wird genau EINMAL ausgewertet (vStart = vEnd des Vorschritts -> halbiert alle Bewertungen!)
  let vStart = portValAt(sortedDates[0]);
  for (let i = 1; i < sortedDates.length; i++) {
    const prevDate = sortedDates[i - 1];
    const currDate = sortedDates[i];
    const vEnd = portValAt(currDate);
    const cf = aggFlows[currDate] || 0; // positiver CF = Einzahlung ins Depot
    const divInc = dividendsByDate[currDate] || 0;

    // Exakte Sub-Perioden-Rendite (Cashflow am Periodenende)
    if (vStart > 1.0) {
      if (!firstActiveDate) firstActiveDate = prevDate;
      const subRet = (vEnd - cf + divInc - vStart) / vStart;
      if (isFinite(subRet) && subRet > -0.95 && subRet < 10) {
        twrFactor *= (1 + subRet);
        validPeriods++;
      }
    } else if (vEnd > 1.0 && cf > 1.0) {
      if (!firstActiveDate) firstActiveDate = currDate;
      const subRet = (vEnd + divInc - cf) / cf;
      if (isFinite(subRet) && subRet > -0.95 && subRet < 10) {
        twrFactor *= (1 + subRet);
        validPeriods++;
      }
    }
    vStart = vEnd;
  }

  if (validPeriods === 0) return { twrCumPct: null, twrAnnPct: null, periodsCount: 0 };

  const twrCum = twrFactor - 1;
  const effStartObj = parseIsoLocal(firstActiveDate || startDate);
  const endObj = parseIsoLocal(endDate);
  const spanDays = (effStartObj && endObj) ? daysBetween(effStartObj, endObj) : 0;
  const twrAnn = (spanDays >= 30 && twrFactor > 0)
    ? (Math.pow(twrFactor, DAYS_PER_YEAR / spanDays) - 1)
    : null;

  return {
    twrCumPct: Number((twrCum * 100).toFixed(2)),
    twrAnnPct: twrAnn !== null && isFinite(twrAnn) ? Number((twrAnn * 100).toFixed(2)) : null,
    periodsCount: validPeriods
  };
};

/**
 * Exakte Kurs- vs. Währungseffekt-Zerlegung für ein einzelnes Asset (in Basiswährung):
 * - basePriceProfit = currentValueBase - investedBase (ohne Dividenden)
 * - localPriceProfit = currentValueRaw - investedRaw
 * - priceEffectBase = localPriceProfit * fxEnd (reiner Börsenkurseffekt zum aktuellen Kurs)
 * - fxEffectBase = basePriceProfit - priceEffectBase (reiner Währungseffekt auf das eingesetzte Kapital!)
 * Identität: priceEffectBase + fxEffectBase === basePriceProfit (100 % konsistent!)
 */
const computeFxPriceAttribution = (asset, allAssets, targetDate, baseCurrency, DataEngine, overrideInvestedBase = null, overrideDividendsBase = null, portfolioEval = null) => {
  const { getAssetRawValueAtDate = () => 0, getAssetValueAtDate = () => 0 } = DataEngine || {};
  const assetEval = portfolioEval && typeof portfolioEval.getEvaluator === 'function' ? portfolioEval.getEvaluator(asset) : null;
  const isForeign = Boolean(asset?.currency && asset.currency !== baseCurrency);
  const currentRaw = assetEval ? Number(assetEval.getRawValueAt(targetDate) || 0) : Number(getAssetRawValueAtDate(asset, targetDate) || 0);
  const currentBase = assetEval ? Number(assetEval.getValueAt(targetDate) || 0) : Number(getAssetValueAtDate(asset, targetDate, allAssets, baseCurrency) || 0);
  const fxLookup = (d) => assetEval ? assetEval.getPerfFxAt(d) : resolveAssetFxAtDate(asset, d, allAssets, baseCurrency, portfolioEval);
  const currentFx = isForeign ? (currentRaw > 0.01 ? (currentBase / currentRaw) : fxLookup(targetDate)) : 1;

  // Berechne investiertes Kapital in Originalwährung & Basiswährung (exakt wie DataEngine)
  let investedRaw = 0;
  let investedBase = 0;
  let dividendsBase = 0;
  let dividendsRaw = 0;

  const sortedBalances = assetEval
    ? assetEval.sortedBalances.filter(b => b.date <= targetDate)
    : [...(asset.balances || [])].filter(b => b && b.date && b.date <= targetDate).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const sortedBookings = assetEval
    ? assetEval.validBookings.filter(b => b.date && b.date <= targetDate)
    : [...(asset.bookings || [])].filter(b => b && !b._isAutoValuation && b.date && b.date <= targetDate).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let cutoffDate = '1970-01-01';
  if (sortedBalances.length > 0 && (!sortedBookings[0] || sortedBalances[0].date <= sortedBookings[0].date)) {
    const firstDate = sortedBalances[0].date;
    let openBal = sortedBalances[0];
    for (let i = 1; i < sortedBalances.length && sortedBalances[i].date === firstDate; i++) {
      openBal = sortedBalances[i];
    }
    const openFx = isForeign ? fxLookup(firstDate) : 1;
    investedRaw = Number(openBal.amount || 0);
    investedBase = investedRaw * openFx;
    cutoffDate = firstDate;
  }

  sortedBookings.forEach(bk => {
    const bType = String(bk.type || '').toLowerCase().trim();
    if (bType === 'split' || bType === 'wertanpassung' || bType === 'gebühr' || bType === 'gebuehr') return;
    const sub = String(bk.subCategory || '').toLowerCase().trim();
    const amtRaw = Math.abs(Number(bk.amount || 0));
    const bkFx = isForeign ? (parseRateSafe(bk.bookingExchangeRate) || fxLookup(bk.date) || currentFx) : 1;
    const isYield = bType === 'dividende' || bType === 'ausschüttung' || bType === 'zinszahlung' ||
      (bType === 'einzahlung' && (sub.includes('dividende') || sub.includes('ausschüttung') || sub.includes('zins')));

    if (isYield) {
      dividendsRaw += amtRaw;
      dividendsBase += amtRaw * bkFx;
      return;
    }
    if (bk.date <= cutoffDate) return;
    if (bType === 'kauf' || bType === 'einzahlung') {
      investedRaw += amtRaw;
      investedBase += amtRaw * bkFx;
    } else if (bType === 'verkauf' || bType === 'auszahlung') {
      investedRaw -= amtRaw;
      investedBase -= amtRaw * bkFx;
    }
  });

  const isManaged = asset.assetClass === 'managed_fund' || asset.assetClass === 'pension_3a_managed';
  const effInvestedBase = overrideInvestedBase !== null ? Number(overrideInvestedBase) : investedBase;
  const effDivBase = overrideDividendsBase !== null ? Number(overrideDividendsBase) : dividendsBase;

  let basePriceProfit = currentBase - effInvestedBase;
  if (isManaged) basePriceProfit -= effDivBase;

  let localPriceProfit = currentRaw - investedRaw;
  if (isManaged) localPriceProfit -= dividendsRaw;

  const priceEffectBase = isForeign ? (localPriceProfit * currentFx) : basePriceProfit;
  const fxEffectBase = isForeign ? (basePriceProfit - priceEffectBase) : 0;

  const avgEntryFx = (isForeign && Math.abs(investedRaw) > 0.01) ? (investedBase / investedRaw) : currentFx;
  const localReturnPct = Math.abs(investedRaw) > 0.01 ? (localPriceProfit / Math.abs(investedRaw)) * 100 : 0;
  const fxReturnPct = (isForeign && avgEntryFx > 0) ? ((currentFx - avgEntryFx) / avgEntryFx) * 100 : 0;

  return {
    isForeignCurrency: isForeign,
    currency: asset.currency || baseCurrency,
    avgEntryFx: Number(avgEntryFx.toFixed(4)),
    currentFx: Number(currentFx.toFixed(4)),
    localReturnPct: Number(localReturnPct.toFixed(2)),
    fxReturnPct: Number(fxReturnPct.toFixed(2)),
    priceEffectBase: Number(priceEffectBase.toFixed(2)),
    fxEffectBase: Number(fxEffectBase.toFixed(2)),
    dividendEffectBase: Number(effDivBase.toFixed(2)),
    totalProfitBase: Number((priceEffectBase + fxEffectBase + effDivBase).toFixed(2))
  };
};

/**
 * Komplette Portfolio- & Einzelpositions-Kennzahlen (XIRR, TWR & Kurs- vs. FX-Split).
 */
const computePortfolioPerformanceMetrics = ({ assets = [], allAssets = [], startDate = null, endDate, baseCurrency = 'CHF', DataEngine, portfolioEval = null }) => {
  const safeAssets = (assets || []).filter(a => a && !a.isArchived && !a.isWatchlist);
  const safeAll = (allAssets && allAssets.length > 0) ? allAssets : safeAssets;

  // Einmaliger O(log B)-Evaluator für alle Assets & Devisen (wird zwischen Cashflows, Attribution & TWR geteilt!)
  const activeEval = portfolioEval || (DataEngine && typeof DataEngine.createPortfolioEvaluator === 'function'
    ? DataEngine.createPortfolioEvaluator(safeAssets, safeAll, baseCurrency)
    : null);

  // Frühestes Buchungsdatum ermitteln falls startDate fehlt
  let effStart = startDate;
  if (!effStart) {
    let minD = endDate;
    safeAssets.forEach(a => {
      (a.bookings || []).forEach(b => { if (b?.date && !b._isAutoValuation && b.date < minD) minD = b.date; });
      (a.balances || []).forEach(b => { if (b?.date && b.date < minD) minD = b.date; });
    });
    effStart = minD;
  }

  const portfolioXirrFlows = [];
  const externalFlowsByAsset = new Map();
  const byAssetId = {};
  let totalPriceEffectBase = 0;
  let totalFxEffectBase = 0;
  let totalDividendEffectBase = 0;
  let foreignAssetsCount = 0;

  safeAssets.forEach(asset => {
    const { xirrFlows, externalFlowByDate } = extractAssetCashflows(asset, safeAll, startDate, endDate, baseCurrency, DataEngine, activeEval);
    externalFlowsByAsset.set(asset, externalFlowByDate);
    for (let i = 0; i < xirrFlows.length; i++) portfolioXirrFlows.push(xirrFlows[i]);

    const assetXirrDec = computeXIRR(xirrFlows);
    const attr = computeFxPriceAttribution(asset, safeAll, endDate, baseCurrency, DataEngine, null, null, activeEval);

    if (attr.isForeignCurrency) foreignAssetsCount++;
    totalPriceEffectBase += attr.priceEffectBase;
    totalFxEffectBase += attr.fxEffectBase;
    totalDividendEffectBase += attr.dividendEffectBase;

    byAssetId[asset.id] = {
      ...attr,
      xirrPct: assetXirrDec !== null && isFinite(assetXirrDec) ? Number((assetXirrDec * 100).toFixed(2)) : null
    };
  });

  const portXirrDec = computeXIRR(portfolioXirrFlows);
  const twrRes = computePortfolioTWR(safeAssets, safeAll, effStart, endDate, baseCurrency, DataEngine, activeEval, externalFlowsByAsset);

  return {
    xirrPct: portXirrDec !== null && isFinite(portXirrDec) ? Number((portXirrDec * 100).toFixed(2)) : null,
    twrCumPct: twrRes.twrCumPct,
    twrAnnPct: twrRes.twrAnnPct,
    twrPeriods: twrRes.periodsCount,
    totalPriceEffectBase: Number(totalPriceEffectBase.toFixed(2)),
    totalFxEffectBase: Number(totalFxEffectBase.toFixed(2)),
    totalDividendEffectBase: Number(totalDividendEffectBase.toFixed(2)),
    totalProfitBase: Number((totalPriceEffectBase + totalFxEffectBase + totalDividendEffectBase).toFixed(2)),
    foreignAssetsCount,
    byAssetId
  };
};

const PerformanceEngine = {
  computeXIRR,
  computePortfolioTWR,
  computeFxPriceAttribution,
  computePortfolioPerformanceMetrics
};

if (typeof window !== 'undefined') {
  window.FinBundlePerformance = PerformanceEngine;
}

module.exports = PerformanceEngine;
