/**
 * @file tradingAgentCosts.js
 * @description Ausgelagerte, länderbewusste Gebühren-, Steuerwächter-, Technik- und JSON-Helper
 * für den FinBundle Trading Agent (RC10 — angebunden an JurisdictionRegistry).
 */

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

const DataEngine = loadMod('data/DataEngine.jsx', '../../data/DataEngine.jsx') || {};
const getAllAssets = DataEngine.getAllAssets || (() => []);
const JurisdictionRegistry = (typeof window !== 'undefined' && window.FinBundleJurisdictions)
  || loadMod('jurisdictions/JurisdictionRegistry.js', '../../jurisdictions/JurisdictionRegistry.js');

const TRADABLE_CLASSES = ['stock', 'fund', 'crypto', 'managed_fund'];
const READONLY_CLASSES = ['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'realestate', 'mortgage'];

// Prüft, ob ein Wertpapier für das aktive Land als Inlandstitel gilt (relevant für CH-Stempelsteuer, UK SDRT, FR TTF, IT IFTT)
const isDomesticSecurityForPack = (pack, ticker, currency, isin) => {
  const code = pack?.code || 'CH';
  const tk = String(ticker || '').toUpperCase();
  const cur = String(currency || '').toUpperCase();
  const isinStr = String(isin || '').toUpperCase();
  if (code === 'CH') return cur === 'CHF' || tk.endsWith('.SW') || isinStr.startsWith('CH') || isinStr.startsWith('LI');
  if (code === 'DE') return tk.endsWith('.XETRA') || tk.endsWith('.F') || isinStr.startsWith('DE');
  if (code === 'FR') return tk.endsWith('.PA') || isinStr.startsWith('FR');
  if (code === 'IT') return tk.endsWith('.MI') || isinStr.startsWith('IT');
  if (code === 'UK') return tk.endsWith('.LSE') || tk.endsWith('.L') || isinStr.startsWith('GB');
  if (code === 'US') return tk.endsWith('.US') || isinStr.startsWith('US') || cur === 'USD';
  return false;
};

// Standard-Gebührenprofil ermitteln (lädt länderspezifische Defaults aus dem aktiven Jurisdiction-Pack)
const resolveBankTradingProfile = (bank, baseCurrency = 'CHF', jurisdictionPack = null) => {
  const bankAssets = getAllAssets([bank]).filter(a => !a.isArchived);
  const hasOnlyReadOnly = bankAssets.length > 0 && bankAssets.every(a => READONLY_CLASSES.includes(a.assetClass));
  const pack = jurisdictionPack || (typeof window !== 'undefined' ? window.__finbundleJurisdiction : null);
  const packPresets = pack?.brokerPresets || [];
  const defBroker = packPresets.find(p => p.profile?.instituteType === 'broker')?.profile || {
    instituteType: 'broker', tradingAllowed: true, feeCurrency: baseCurrency,
    minFee: 3, feePercent: 0.10, maxFee: 15, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500
  };
  const defBank = packPresets.find(p => p.profile?.instituteType === 'bank')?.profile || {
    instituteType: 'bank', tradingAllowed: true, feeCurrency: baseCurrency,
    minFee: 45, feePercent: 0.40, maxFee: 250, stampDutyCH: (pack?.code || 'CH') === 'CH', fxSpreadPercent: 1.25, minOrderVolume: 4500
  };

  const existing = bank?.tradingProfile;
  if (existing && typeof existing === 'object') {
    const isBrk = existing.instituteType === 'broker';
    const ref = isBrk ? defBroker : defBank;
    return {
      instituteType: existing.instituteType || (hasOnlyReadOnly ? 'pension_readonly' : 'bank'),
      tradingAllowed: existing.instituteType === 'pension_readonly' ? false : (existing.tradingAllowed !== false),
      feeCurrency: existing.feeCurrency || ref.feeCurrency || baseCurrency,
      minFee: Number(existing.minFee ?? ref.minFee),
      feePercent: Number(existing.feePercent ?? ref.feePercent),
      maxFee: Number(existing.maxFee ?? ref.maxFee),
      stampDutyCH: existing.stampDutyCH !== undefined ? Boolean(existing.stampDutyCH) : Boolean(ref.stampDutyCH),
      fxSpreadPercent: Number(existing.fxSpreadPercent ?? ref.fxSpreadPercent),
      minOrderVolume: Number(existing.minOrderVolume ?? ref.minOrderVolume),
      notes: existing.notes || '',
      isDefault: false
    };
  }

  if (hasOnlyReadOnly) {
    return {
      instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: baseCurrency,
      minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0,
      notes: '', isDefault: true
    };
  }

  const lowerName = String(bank?.name || '').toLowerCase();
  const looksLikeBroker = /(broker|degiro|ibkr|interactive|swissquote|saxo|trade|neon|yuh|etoro|crypto|vault|scalable|flatex|fidelity|schwab|vanguard|trading\s*212|directa|boursorama)/i.test(lowerName);
  const chosen = looksLikeBroker ? defBroker : defBank;
  return {
    ...chosen,
    feeCurrency: chosen.feeCurrency || baseCurrency,
    notes: '',
    isDefault: true
  };
};

// Deterministische Gebührenberechnung über JurisdictionRegistry (CH Stempelsteuer, UK SDRT, FR TTF, IT IFTT, DE/US $0)
const calculateOrderCosts = (profile, orderVolumeBase, isDomesticSecurity, needsFxConversion, jurisdictionPack = null, isBuy = true) => {
  const vol = Math.max(0, Number(orderVolumeBase) || 0);
  if (vol <= 0 || !profile || !profile.tradingAllowed) {
    return { brokerage: 0, stampDuty: 0, transactionTax: 0, fxCost: 0, totalCost: 0, feeDragPct: 0, roundTripBreakEvenPct: 0, belowMinOrder: false };
  }
  const pack = jurisdictionPack || (typeof window !== 'undefined' ? window.__finbundleJurisdiction : null);
  if (JurisdictionRegistry?.calculateLocalOrderCosts && pack) {
    return JurisdictionRegistry.calculateLocalOrderCosts(pack, profile, vol, {
      isDomestic: Boolean(isDomesticSecurity),
      needsFx: Boolean(needsFxConversion),
      isBuy: Boolean(isBuy)
    });
  }
  const rawPctFee = vol * (Number(profile.feePercent || 0) / 100);
  let brokerage = Math.max(Number(profile.minFee || 0), rawPctFee);
  if (Number(profile.maxFee || 0) > 0) brokerage = Math.min(Number(profile.maxFee), brokerage);
  const stampRate = profile.stampDutyCH ? (isDomesticSecurity ? 0.00075 : 0.0015) : 0;
  const stampDuty = vol * stampRate;
  const fxCost = needsFxConversion ? vol * (Number(profile.fxSpreadPercent || 0) / 100) : 0;
  const totalCost = brokerage + stampDuty + fxCost;
  const feeDragPct = (totalCost / vol) * 100;
  return {
    brokerage: Number(brokerage.toFixed(2)),
    stampDuty: Number(stampDuty.toFixed(2)),
    transactionTax: Number(stampDuty.toFixed(2)),
    fxCost: Number(fxCost.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    feeDragPct: Number(feeDragPct.toFixed(2)),
    roundTripBreakEvenPct: Number((feeDragPct * 2).toFixed(2)),
    belowMinOrder: Number(profile.minOrderVolume || 0) > 0 && vol < Number(profile.minOrderVolume)
  };
};

// Technische Indikatoren aus EODHD-Tageskursen berechnen (deterministisch)
const computeTechnicalsFromEod = (rows) => {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const valid = rows
    .filter(r => r && Number(r.adjusted_close || r.close) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (valid.length === 0) return null;

  const closes = valid.map(r => Number(r.close || r.adjusted_close));
  const last = valid[valid.length - 1];
  const lastPrice = Number(last.close || last.adjusted_close);
  const n = closes.length;

  const avgSlice = (len) => {
    if (n < len) return null;
    const sub = closes.slice(n - len);
    return Number((sub.reduce((s, v) => s + v, 0) / len).toFixed(2));
  };
  const pctFromOffset = (offset) => {
    const idx = Math.max(0, n - 1 - offset);
    const base = closes[idx];
    return base > 0 ? Number((((lastPrice - base) / base) * 100).toFixed(2)) : null;
  };

  const sma50 = avgSlice(50);
  const sma200 = avgSlice(200);
  const high52w = Number(Math.max(...closes).toFixed(2));
  const low52w = Number(Math.min(...closes).toFixed(2));
  const drawdownFromHighPct = high52w > 0 ? Number((((lastPrice - high52w) / high52w) * 100).toFixed(2)) : 0;

  // RSI 14
  let rsi14 = null;
  if (n >= 15) {
    let gains = 0, losses = 0;
    for (let i = n - 14; i < n; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gains += diff;
      else losses += Math.abs(diff);
    }
    const avgG = gains / 14;
    const avgL = losses / 14;
    rsi14 = avgL === 0 ? 100 : Number((100 - (100 / (1 + avgG / avgL))).toFixed(1));
  }

  // Annualisierte Volatilität (letzte ~60 Handelstage)
  let volPct = null;
  if (n >= 22) {
    const look = Math.min(60, n - 1);
    const rets = [];
    for (let i = n - look; i < n; i++) {
      if (closes[i - 1] > 0) rets.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    if (rets.length > 5) {
      const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
      const variance = rets.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / rets.length;
      volPct = Number((Math.sqrt(variance) * Math.sqrt(252) * 100).toFixed(1));
    }
  }

  return {
    lastPrice: Number(lastPrice.toFixed(4)),
    lastDate: last.date,
    perf1M: pctFromOffset(21),
    perf3M: pctFromOffset(63),
    perf12M: pctFromOffset(250),
    sma50,
    sma200,
    distSma200Pct: sma200 ? Number((((lastPrice - sma200) / sma200) * 100).toFixed(2)) : null,
    high52w,
    low52w,
    drawdownFromHighPct,
    rsi14,
    volatilityPct: volPct
  };
};

// Robustes JSON-Parsing aus Cloud-LLM-Antwort
const extractJsonObject = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidates = [];
  if (fenceMatch && fenceMatch[1]) candidates.push(fenceMatch[1].trim());
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(cleaned.substring(firstBrace, lastBrace + 1));
  }
  candidates.push(cleaned);

  for (const cand of candidates) {
    try {
      const parsed = JSON.parse(cand);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (e) {}
  }
  return null;
};

module.exports = {
  TRADABLE_CLASSES,
  READONLY_CLASSES,
  isDomesticSecurityForPack,
  resolveBankTradingProfile,
  calculateOrderCosts,
  computeTechnicalsFromEod,
  extractJsonObject
};
