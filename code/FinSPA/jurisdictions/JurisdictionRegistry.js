/**
 * @file JurisdictionRegistry.js
 * @description Zentrale RC10-Länder-Engine (CH, DE, FR, IT, UK, US) für FinBundle Pro.
 * Kapselt Rentensysteme, Steuerjahre (inkl. UK 06.04.–05.04.), Wertschriften-Nebenkosten,
 * Dividenden-Quellensteuer, Broker-Presets, Trading-Guardrails und lokale PII-Muster.
 */

const loadPack = (relPath, keySuffix) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try {
    return require(relPath);
  } catch (e) {
    console.warn('[JurisdictionRegistry] Pack nicht ladbar:', relPath, e);
    return null;
  }
};

const packCH = loadPack('./packs/pack_ch.js', 'jurisdictions/packs/pack_ch.js');
const packDE = loadPack('./packs/pack_de.js', 'jurisdictions/packs/pack_de.js');
const packAT = loadPack('./packs/pack_at.js', 'jurisdictions/packs/pack_at.js');
const packES = loadPack('./packs/pack_es.js', 'jurisdictions/packs/pack_es.js');
const packFR = loadPack('./packs/pack_fr.js', 'jurisdictions/packs/pack_fr.js');
const packIT = loadPack('./packs/pack_it.js', 'jurisdictions/packs/pack_it.js');
const packUK = loadPack('./packs/pack_uk.js', 'jurisdictions/packs/pack_uk.js');
const packUS = loadPack('./packs/pack_us.js', 'jurisdictions/packs/pack_us.js');

const JURISDICTION_PACKS = {};
[packCH, packDE, packAT, packES, packFR, packIT, packUK, packUS].forEach(p => {
  if (p && p.code) JURISDICTION_PACKS[p.code] = p;
});

const SUPPORTED_CODES = ['CH', 'DE', 'AT', 'ES', 'FR', 'IT', 'UK', 'US'];

const getLocalizedLabel = (obj, lang = 'de', fallback = '') => {
  if (!obj) return fallback;
  if (typeof obj === 'string') return obj;
  const code = String(lang || 'de').slice(0, 2).toLowerCase();
  return obj[code] || obj.de || obj.en || fallback;
};

const getJurisdictionPack = (code = 'CH') => {
  const norm = String(code || 'CH').trim().toUpperCase();
  return JURISDICTION_PACKS[norm] || JURISDICTION_PACKS.CH || Object.values(JURISDICTION_PACKS)[0] || null;
};

const getActiveJurisdiction = (settings = {}) => {
  return getJurisdictionPack(settings?.homeCountry || 'CH');
};

const listJurisdictions = (lang = 'de') => {
  return SUPPORTED_CODES
    .map(code => JURISDICTION_PACKS[code])
    .filter(Boolean)
    .map(pack => ({
      code: pack.code,
      flag: pack.flag || '',
      name: getLocalizedLabel(pack.name, lang, pack.code),
      defaultCurrency: pack.defaultCurrency,
      taxYearLabel: getLocalizedLabel(pack.taxYear?.label, lang, ''),
      summary: getLocalizedLabel(pack.summary, lang, ''),
      pack
    }));
};

/**
 * Berechnet Start- und Enddatum des Steuerjahres für ein Referenzdatum (ISO YYYY-MM-DD).
 * Berücksichtigt u. a. das britische Steuerjahr (06.04. bis 05.04. Folgejahr).
 */
const getTaxYearBounds = (packOrCode, referenceDateStr = null) => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const ref = referenceDateStr ? String(referenceDateStr) : (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
  const parts = ref.split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || 1;
  const day = parts[2] || 1;

  if (pack?.taxYear?.type === 'uk_april6') {
    const isBeforeApr6 = month < 4 || (month === 4 && day < 6);
    const startYr = isBeforeApr6 ? year - 1 : year;
    const endYr = startYr + 1;
    return {
      taxYearId: `${startYr}/${String(endYr).slice(-2)}`,
      startYear: startYr,
      from: `${startYr}-04-06`,
      to: `${endYr}-04-05`
    };
  }

  return {
    taxYearId: String(year),
    startYear: year,
    from: `${year}-01-01`,
    to: `${year}-12-31`
  };
};

/**
 * Liefert den landesspezifischen Anzeigenamen für eine interne Asset-Klasse
 * (rückwärtskompatibel zu bestehenden CH-Projektdateien).
 */
const getAssetClassLabel = (packOrCode, assetClassId, lang = 'de', fallback = '') => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const entry = pack?.assetClassLabels?.[assetClassId];
  return entry ? getLocalizedLabel(entry, lang, fallback) : fallback;
};

/**
 * Liefert die sichtbaren Kosten-/Steuerfelder für Wertschriftenbuchungen (Kauf, Verkauf, Dividende)
 * inkl. lokalisierter Labels und 1-Klick-Steuersatz-Presets.
 */
const getTradeCostFields = (packOrCode, txType = 'Kauf', lang = 'de') => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const low = String(txType || '').toLowerCase().trim();
  const bucketKey = (low === 'verkauf' || low === 'sell')
    ? 'sell'
    : ((low === 'dividende' || low === 'ausschüttung' || low === 'dividend') ? 'dividend' : 'buy');

  const rawFields = pack?.tradeCosts?.[bucketKey] || [];
  return rawFields
    .filter(f => f.visible !== false)
    .map(f => ({
      ...f,
      labelText: getLocalizedLabel(f.label, lang, f.subCategory || f.key)
    }));
};

/**
 * Berechnet die jährlichen Vorsorge-Höchstbeträge je Topf für ein Land & Jahr.
 */
const getContributionLimits = (packOrCode, year, settings = {}) => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const yr = Number(year) || new Date().getFullYear();
  const buckets = pack?.pension?.buckets || [];
  const status = settings?.employmentStatus || 'employed';
  const netIncome = Number(settings?.annualNetIncome || 0);

  return buckets.map(bucket => {
    const yearsAvail = Object.keys(bucket.limitsByYear || {}).map(Number).filter(isFinite).sort((a, b) => a - b);
    let chosenYr = yearsAvail[yearsAvail.length - 1] || yr;
    if (bucket.limitsByYear && bucket.limitsByYear[yr]) {
      chosenYr = yr;
    } else if (yearsAvail.length > 0 && yr < yearsAvail[0]) {
      chosenYr = yearsAvail[0];
    }
    const spec = (bucket.limitsByYear && bucket.limitsByYear[chosenYr]) || {};

    let limit = Number(spec[status] ?? spec.employed ?? 0);
    if (pack.code === 'CH' && (status === 'self_employed' || status === 'self_employed_no_pk')) {
      const cap = Number(spec.selfEmployedCap || 36288);
      const rate = Number(spec.selfEmployedRate || 0.20);
      limit = netIncome > 0 ? Math.min(cap, Math.round(netIncome * rate)) : cap;
    }
    if (pack.code === 'CH' && Number(settings?.pillar3aMaxLimit) > 0) {
      limit = Number(settings.pillar3aMaxLimit);
    }

    return {
      ...bucket,
      year: yr,
      limit,
      currency: bucket.currency || pack.defaultCurrency
    };
  });
};

/**
 * Berechnet lokale Orderkosten & Transaktionssteuern für den Trading Agent & Kostenrechner.
 */
const calculateLocalOrderCosts = (packOrCode, profile, volumeBase, { isDomestic = true, needsFx = false, isBuy = true } = {}) => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const vol = Math.max(0, Number(volumeBase || 0));
  if (vol <= 0 || !profile) {
    return { brokerage: 0, transactionTax: 0, fxCost: 0, totalCost: 0, feeDragPct: 0, roundTripBreakEvenPct: 0, belowMinOrder: false };
  }

  let brokerage = Math.max(Number(profile.minFee || 0), vol * (Number(profile.feePercent || 0) / 100));
  if (Number(profile.maxFee) > 0) brokerage = Math.min(brokerage, Number(profile.maxFee));

  let transactionTax = 0;
  const txRule = pack?.taxRules?.transactionTax;
  if (txRule?.enabled) {
    const appliesSide = isBuy ? txRule.onBuy : txRule.onSell;
    const appliesProfile = pack.code === 'CH' ? Boolean(profile.stampDutyCH) : true;
    if (appliesSide && appliesProfile) {
      const rate = isDomestic ? Number(txRule.domesticRate || 0) : Number(txRule.foreignRate || 0);
      transactionTax = vol * rate;
    }
  }

  const fxCost = needsFx ? vol * (Number(profile.fxSpreadPercent || 0) / 100) : 0;
  const totalCost = brokerage + transactionTax + fxCost;
  const feeDragPct = vol > 0 ? (totalCost / vol) * 100 : 0;

  return {
    brokerage: Number(brokerage.toFixed(2)),
    transactionTax: Number(transactionTax.toFixed(2)),
    stampDuty: Number(transactionTax.toFixed(2)), // Abwärtskompatibles Alias
    fxCost: Number(fxCost.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    feeDragPct: Number(feeDragPct.toFixed(2)),
    roundTripBreakEvenPct: Number((feeDragPct * 2).toFixed(2)),
    belowMinOrder: Number(profile.minOrderVolume || 0) > 0 && vol < Number(profile.minOrderVolume)
  };
};

const getBrokerPresets = (packOrCode, lang = 'de') => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  return (pack?.brokerPresets || []).map(bp => ({
    ...bp,
    labelText: getLocalizedLabel(bp.label, lang, bp.id)
  }));
};

const getTradingGuardRules = (packOrCode, lang = 'de') => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const g = pack?.tradingGuard || {};
  return {
    ...g,
    labelText: getLocalizedLabel(g.label, lang, ''),
    promptText: getLocalizedLabel(g.promptInstruction, lang, '')
  };
};

const getPiiPatterns = (packOrCode) => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  return (pack?.piiPatterns || []).map(p => ({
    ...p,
    compiled: new RegExp(p.regex, 'gi')
  }));
};

/**
 * Liefert landesspezifische, lokalisierte Menü-, Header- und Chart-Beschriftungen
 * für den Vorsorge-Report, den Steuer-Report und Makro-Kategorien (RC10).
 * Nutzt vorrangig i18n-Schlüssel aus Translations (t), mit Pack-Fallback.
 */
const getReportLabels = (packOrCode, lang = 'de', t = null) => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const code = pack?.code || 'CH';
  const rl = pack?.reportLabels || {};
  const tr = (key, fb) => {
    if (typeof t === 'function' && key) {
      const val = t(key);
      if (val && val !== key) return val;
    }
    return fb;
  };
  const loc = (obj, fb) => getLocalizedLabel(obj, lang, fb);

  const pensionMenuFb = loc(rl.pensionMenu, code === 'CH' ? 'Säule 3a & PK Performance' : `Vorsorge Performance (${code})`);
  const taxMenuFb = loc(rl.taxMenu, 'Steuerreport (31.12.)');
  const pensionSubFb = loc(rl.pensionSub, code === 'CH' ? 'Säule 3a & PK' : loc(pack?.pension?.systemName, code));

  return {
    countryCode: code,
    pensionMenu: tr(rl.pensionMenuKey || `repPension_${code}`, pensionMenuFb),
    pensionTitle: tr(code === 'CH' ? 'repPenTitle' : `repPenTitle_${code}`, loc(rl.pensionTitle, 'Vorsorge Performance')),
    pensionSub: tr(code === 'CH' ? 'repPenSub' : `repPenSub_${code}`, pensionSubFb),
    taxMenu: tr(rl.taxMenuKey || (code === 'UK' ? 'repTax_UK' : (code === 'US' ? 'repTax_US' : 'repTax')), taxMenuFb),
    taxSub: tr(code === 'CH' ? 'repTaxSub' : `repTaxSub_${code}`, loc(rl.taxSub, 'Steuerrelevante Daten')),
    chartTitle: loc(rl.chartTitle, tr('titleHistTrackPensionGeneric', 'Historischer Verlauf Vorsorge')),
    series1: loc(rl.series1, tr('colPillar2', 'Vorsorge 1')),
    series2: loc(rl.series2, tr('colPillar3a', 'Vorsorge 2')),
    col1Short: loc(rl.col1Short, 'P1'),
    col2Short: loc(rl.col2Short, 'P2'),
    macroPension: tr(code === 'CH' ? 'catMacroPension' : `catMacroPension_${code}`, loc(rl.macroPension, tr('catPensionShort', 'Vorsorge')))
  };
};

/**
 * Berechnet aktuelles Alter, reguläres Rentenalter (länderabhängig) und verbleibende Jahre bis zur Pensionierung.
 */
const getRetirementInfo = (packOrCode, birthDateStr) => {
  const pack = typeof packOrCode === 'string' ? getJurisdictionPack(packOrCode) : (packOrCode || getJurisdictionPack('CH'));
  const retirementAge = Number(pack?.retirementAge || 65);
  if (!birthDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(birthDateStr).trim())) {
    return { hasBirthDate: false, age: null, retirementAge, yearsToRetirement: null, retirementYear: null };
  }
  const [by, bm, bd] = String(birthDateStr).split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - by;
  const hadBirthday = (now.getMonth() + 1 > bm) || (now.getMonth() + 1 === bm && now.getDate() >= bd);
  if (!hadBirthday) age -= 1;
  const retirementYear = by + retirementAge;
  const retDate = new Date(retirementYear, bm - 1, bd);
  const msLeft = retDate.getTime() - now.getTime();
  const yearsExact = msLeft > 0 ? Number((msLeft / (365.2425 * 86400000)).toFixed(1)) : 0;
  return {
    hasBirthDate: true,
    age: Math.max(0, age),
    retirementAge,
    yearsToRetirement: yearsExact,
    retirementYear,
    isRetired: age >= retirementAge
  };
};

const JurisdictionRegistry = {
  SUPPORTED_CODES,
  JURISDICTION_PACKS,
  getLocalizedLabel,
  getJurisdictionPack,
  getActiveJurisdiction,
  listJurisdictions,
  getTaxYearBounds,
  getAssetClassLabel,
  getTradeCostFields,
  getContributionLimits,
  calculateLocalOrderCosts,
  getBrokerPresets,
  getTradingGuardRules,
  getPiiPatterns,
  getReportLabels,
  getRetirementInfo
};

if (typeof window !== 'undefined') {
  window.FinBundleJurisdictions = JurisdictionRegistry;
}

module.exports = JurisdictionRegistry;
