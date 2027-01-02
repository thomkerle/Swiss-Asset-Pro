/**
 * @file PensionCalculator.js
 * @description Zentrale, länderbewusste Vorsorge- & Steuer-Rechenengine (RC10)
 * für CH, DE, FR, IT, UK und US. Nutzt den verifizierten 2-Stufen-Abfluss-Pool
 * gegen Doppelzählungen bei internen 3a/Vorsorge-Fondskäufen.
 */

const loadRegistry = () => {
  try {
    if (typeof window !== 'undefined' && window.FinBundleJurisdictions) return window.FinBundleJurisdictions;
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === 'jurisdictions/JurisdictionRegistry.js' || k.endsWith('/JurisdictionRegistry.js'));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require('./JurisdictionRegistry.js'); } catch (e) { return null; }
};

const JurisdictionRegistry = loadRegistry();

const parseNumSafe = (v) => {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v === null || v === undefined || v === '') return 0;
  const n = parseFloat(String(v).replace(/['\s\u00A0]/g, '').replace(',', '.'));
  return isFinite(n) ? n : 0;
};

const parseIsoLocal = (isoStr) => {
  if (!isoStr || typeof isoStr !== 'string') return new Date();
  const p = isoStr.split('-').map(Number);
  return (p.length === 3 && !p.some(isNaN)) ? new Date(p[0], p[1] - 1, p[2]) : new Date(isoStr);
};

const getInitialBalanceEntry = (asset, maxDate = null) => {
  const bals = [...(asset?.balances || [])]
    .filter(b => b && b.date && (!maxDate || b.date <= maxDate))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (bals.length === 0) return null;
  const firstBalDate = bals[0].date;
  const hasEarlierBooking = (asset?.bookings || []).some(bk => bk && !bk._isAutoValuation && bk.date && bk.date < firstBalDate);
  if (hasEarlierBooking) return null;
  const sameDayBals = bals.filter(b => b.date === firstBalDate);
  return sameDayBals[sameDayBals.length - 1];
};

const isIncomingTransferBooking = (bk) => {
  const bType = String(bk?.type || '').toLowerCase().trim();
  if (bType !== 'umbuchung' && bType !== 'transfer') return false;
  const sub = String(bk?.subCategory || bk?.category || '').toLowerCase().trim();
  const comment = String(bk?.comment || '').toLowerCase().trim();
  return (
    sub.includes('eingang') ||
    comment.includes('gutschrift') ||
    comment.includes('übertrag von') ||
    comment.includes('kontoübertrag von')
  );
};

const getLocalized = (obj, lang = 'de', fallback = '') => {
  if (JurisdictionRegistry?.getLocalizedLabel) {
    return JurisdictionRegistry.getLocalizedLabel(obj, lang, fallback);
  }
  if (!obj) return fallback;
  if (typeof obj === 'string') return obj;
  const code = String(lang || 'de').slice(0, 2).toLowerCase();
  return obj[code] || obj.de || obj.en || fallback;
};

/**
 * Normalisiert den gespeicherten employmentStatus auf eine gültige Option des aktiven Country Packs.
 * Erhält volle Rückwärtskompatibilität zu CH ('employed' / 'self_employed').
 */
const resolveStatusForPack = (pack, savedStatus) => {
  const opts = pack?.pension?.employmentOptions || [];
  if (opts.length === 0) return savedStatus || 'employed';
  const ids = opts.map(o => o.id);
  const raw = String(savedStatus || '').trim();
  if (ids.includes(raw)) return raw;
  // CH-Kompatibilitäts-Mapping: 'self_employed' <-> 'self_employed_no_pk'
  if (raw === 'self_employed' && ids.includes('self_employed_no_pk')) return 'self_employed_no_pk';
  if (raw === 'self_employed_no_pk' && ids.includes('self_employed')) return 'self_employed';
  return ids[0];
};

/**
 * Berechnet echte Neugeld-Einzahlungen (ohne Stichtagssalden und ohne interne Fondskauf-Doppelzählungen)
 * innerhalb eines Zeitfensters [periodFrom, periodTo] (oder kumuliert bei Lifetime-Caps wie FR PEA).
 */
const computePeriodContributions = ({ assets = [], allPensionPoolAssets = [], periodFrom, periodTo, baseCurrency = 'CHF', isLifetimeCap = false }) => {
  const targetAssets = Array.isArray(assets) ? assets : [];
  if (targetAssets.length === 0) return 0;

  const poolAssets = (Array.isArray(allPensionPoolAssets) && allPensionPoolAssets.length > 0) ? allPensionPoolAssets : targetAssets;
  const startCutoff = isLifetimeCap ? '1900-01-01' : (periodFrom || '1900-01-01');
  const endCutoff = periodTo || '2999-12-31';

  // 1. Interne Abflüsse im Zeitfenster sammeln (verhindert Doppelzählung bei Konto -> Fonds-Depot)
  const outflows = [];
  let remainingOutflowPool = 0;

  poolAssets.forEach(asset => {
    const isForeign = asset.currency && asset.currency !== baseCurrency;
    const initBalCutoff = getInitialBalanceEntry(asset, endCutoff)?.date || '1970-01-01';
    (asset.bookings || []).forEach(bk => {
      if (bk._isAutoValuation || !bk.date || bk.date <= initBalCutoff || bk.date < startCutoff || bk.date > endCutoff) return;
      const bType = String(bk.type || '').toLowerCase().trim();
      const isOutgoingTransfer = (bType === 'umbuchung' || bType === 'transfer') && !isIncomingTransferBooking(bk);
      if (bType === 'auszahlung' || bType === 'verkauf' || isOutgoingTransfer) {
        const amt = Math.abs(parseNumSafe(bk.amount));
        if (amt <= 0) return;
        const rate = isForeign ? (parseNumSafe(bk.bookingExchangeRate || asset.exchangeRate) || 1) : 1;
        const amtBase = amt * rate;
        outflows.push({
          assetId: asset.id,
          bookingId: bk.id,
          dateMs: parseIsoLocal(bk.date).getTime(),
          amountBase: amtBase,
          used: false
        });
        remainingOutflowPool += amtBase;
      }
    });
  });

  const consumeOutflow = (o) => {
    o.used = true;
    remainingOutflowPool = Math.max(0, remainingOutflowPool - o.amountBase);
  };

  const matchInternalOutflow = (assetId, bk, amtBase) => {
    const bkMs = parseIsoLocal(bk.date).getTime();
    if (bk.linkedBookingId) {
      const direct = outflows.find(o => !o.used && o.assetId !== assetId && o.bookingId === bk.linkedBookingId);
      if (direct) { consumeOutflow(direct); return true; }
    }
    const tol = Math.max(10, amtBase * 0.02);
    const fuzzy = outflows.find(o => !o.used && o.assetId !== assetId && Math.abs(o.dateMs - bkMs) <= 10 * 86400000 && Math.abs(o.amountBase - amtBase) <= tol);
    if (fuzzy) { consumeOutflow(fuzzy); return true; }
    return false;
  };

  // 2. Pass A: Echte Einzahlungen & explizit eingehende Umbuchungen; Pass B: Fondskäufe gegen Abfluss-Pool
  let totalDeposits = 0;
  const pendingFundBuys = [];

  targetAssets.forEach(asset => {
    const isForeign = asset.currency && asset.currency !== baseCurrency;
    const initBalCutoff = getInitialBalanceEntry(asset, endCutoff)?.date || '1970-01-01';

    (asset.bookings || []).forEach(bk => {
      if (bk._isAutoValuation || !bk.date || bk.date <= initBalCutoff || bk.date < startCutoff || bk.date > endCutoff) return;

      const bType = String(bk.type || '').toLowerCase().trim();
      if (['split', 'wertanpassung', 'gebühr', 'gebuehr', 'zinszahlung', 'dividende', 'ausschüttung', 'auszahlung', 'verkauf'].includes(bType)) return;

      const sub = String(bk.subCategory || bk.category || '').toLowerCase().trim();
      const comment = String(bk.comment || '').toLowerCase().trim();

      const isYieldOrReinvest =
        sub.includes('zins') || sub.includes('dividende') || sub.includes('ausschüttung') ||
        sub.includes('performance') || sub.includes('marktbewertung') || sub.includes('rendite') || sub.includes('reinvest');
      if (isYieldOrReinvest) return;

      const isExplicitSwitch =
        sub.includes('3a-übertrag') || sub.includes('3a übertrag') || sub.includes('übertrag 3a') ||
        sub.includes('anbieterwechsel') || sub.includes('stiftungswechsel') || sub.includes('depotübertrag') ||
        sub.includes('freizügigkeit') || sub.includes('saldovortrag') || sub.includes('rollover') ||
        comment.includes('#intern') || comment.includes('#3a-übertrag') || comment.includes('#anbieterwechsel');
      if (isExplicitSwitch) return;

      const isEinzahlung = (bType === 'einzahlung');
      const isIncomingTransfer = isIncomingTransferBooking(bk);
      const isKauf = (bType === 'kauf');
      if (!isEinzahlung && !isIncomingTransfer && !isKauf) return;

      const amt = Math.abs(parseNumSafe(bk.amount));
      if (amt <= 0) return;
      const rate = isForeign ? (parseNumSafe(bk.bookingExchangeRate || asset.exchangeRate) || 1) : 1;
      const amtBase = amt * rate;

      const isExplicitNewMoney =
        sub.includes('3a beitrag') || sub.includes('direkteinzahlung') || sub.includes('neugeld') ||
        sub.includes('nachzahlung') || sub.includes('einkauf') || comment.includes('#neugeld') || comment.includes('#nachzahlung');

      if (isKauf) {
        pendingFundBuys.push({ assetId: asset.id, bk, amtBase, isExplicitNewMoney });
        return;
      }

      if (!isExplicitNewMoney && matchInternalOutflow(asset.id, bk, amtBase)) {
        return;
      }

      totalDeposits += amtBase;
    });
  });

  pendingFundBuys.forEach(({ assetId, bk, amtBase, isExplicitNewMoney }) => {
    if (isExplicitNewMoney) {
      totalDeposits += amtBase;
      return;
    }
    if (matchInternalOutflow(assetId, bk, amtBase)) return;
    if (remainingOutflowPool > 0) {
      if (amtBase <= remainingOutflowPool * 1.02 + 5) {
        remainingOutflowPool = Math.max(0, remainingOutflowPool - amtBase);
        return;
      }
      const excess = amtBase - remainingOutflowPool;
      remainingOutflowPool = 0;
      if (excess > 5) totalDeposits += excess;
      return;
    }
    totalDeposits += amtBase;
  });

  return Number(totalDeposits.toFixed(2));
};

/**
 * Berechnet alle Vorsorge-Töpfe und Höchstbeträge für das aktive Land (CH, DE, FR, IT, UK, US).
 */
const computeJurisdictionPensionSummary = ({
  pack,
  activeAssets = [],
  referenceDateStr = null,
  explicitTaxYear = null,
  settings = {},
  baseCurrency = 'CHF',
  lang = 'de'
}) => {
  const activePack = pack || JurisdictionRegistry?.getActiveJurisdiction?.(settings) || { code: 'CH', defaultCurrency: 'CHF', pension: { buckets: [], employmentOptions: [] } };
  const refDate = referenceDateStr || (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();

  // Steuerjahr-Grenzen berechnen (für UK: 06.04.YYYY bis 05.04.YYYY+1)
  let bounds;
  if (explicitTaxYear !== null && explicitTaxYear !== undefined) {
    const yr = Number(explicitTaxYear);
    if (activePack?.taxYear?.type === 'uk_april6') {
      bounds = {
        taxYearId: `${yr}/${String(yr + 1).slice(-2)}`,
        startYear: yr,
        from: `${yr}-04-06`,
        to: `${yr + 1}-04-05`
      };
    } else {
      bounds = {
        taxYearId: String(yr),
        startYear: yr,
        from: `${yr}-01-01`,
        to: `${yr}-12-31`
      };
    }
  } else {
    bounds = JurisdictionRegistry?.getTaxYearBounds
      ? JurisdictionRegistry.getTaxYearBounds(activePack, refDate)
      : { taxYearId: refDate.substring(0, 4), startYear: Number(refDate.substring(0, 4)), from: `${refDate.substring(0, 4)}-01-01`, to: `${refDate.substring(0, 4)}-12-31` };
  }

  const effectiveTo = explicitTaxYear !== null && explicitTaxYear !== undefined
    ? bounds.to
    : (refDate < bounds.to ? refDate : bounds.to);

  const effectiveStatus = resolveStatusForPack(activePack, settings?.employmentStatus);
  const normalizedSettings = { ...settings, employmentStatus: effectiveStatus };

  const limitsList = JurisdictionRegistry?.getContributionLimits
    ? JurisdictionRegistry.getContributionLimits(activePack, bounds.startYear, normalizedSettings)
    : [];

  const pensionClasses = ['pension_cash', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'pension_fund'];
  const allPensionAssets = (activeAssets || []).filter(a => pensionClasses.includes(a.assetClass));

  const buckets = limitsList.map(b => {
    const bucketAssets = allPensionAssets.filter(a => (b.assetClasses || []).includes(a.assetClass));
    const paid = computePeriodContributions({
      assets: bucketAssets,
      allPensionPoolAssets: allPensionAssets,
      periodFrom: bounds.from,
      periodTo: effectiveTo,
      baseCurrency,
      isLifetimeCap: Boolean(b.isLifetimeCap)
    });
    const limit = Math.max(0, Number(b.limit || 0));
    const remaining = Math.max(0, limit - paid);
    const overpayment = Math.max(0, paid - limit);
    const pctRaw = limit > 0 ? (paid / limit) * 100 : 0;
    return {
      id: b.id,
      name: getLocalized(b.name, lang, b.id),
      currency: b.currency || activePack.defaultCurrency || baseCurrency,
      assetClasses: b.assetClasses || [],
      isLifetimeCap: Boolean(b.isLifetimeCap),
      limit,
      paid,
      remaining,
      overpayment,
      pctUsed: Math.min(100, pctRaw),
      pctDisplay: pctRaw,
      assetCount: bucketAssets.length
    };
  });

  const primaryBucket = buckets[0] || {
    id: 'default',
    name: 'Vorsorge',
    currency: baseCurrency,
    limit: 0,
    paid: 0,
    remaining: 0,
    overpayment: 0,
    pctUsed: 0,
    pctDisplay: 0,
    isLifetimeCap: false,
    assetCount: 0
  };

  const employmentOptions = (activePack?.pension?.employmentOptions || []).map(opt => ({
    id: opt.id,
    label: getLocalized(opt.label, lang, opt.id)
  }));

  const annualBuckets = buckets.filter(b => !b.isLifetimeCap);
  const totalAnnualPaid = annualBuckets.reduce((s, b) => s + b.paid, 0);
  const totalAnnualLimit = annualBuckets.reduce((s, b) => s + b.limit, 0);

  return {
    countryCode: activePack.code || 'CH',
    countryFlag: activePack.flag || '',
    countryName: getLocalized(activePack.name, lang, activePack.code || 'CH'),
    systemName: getLocalized(activePack?.pension?.systemName, lang, 'Vorsorge'),
    taxYearBounds: bounds,
    effectiveTo,
    effectiveStatus,
    employmentOptions,
    supportsBuyIn: Boolean(activePack?.pension?.supportsBuyIn),
    buyInMaxLookbackYears: Number(activePack?.pension?.buyInMaxLookbackYears || 0),
    buckets,
    primaryBucket,
    totalAnnualPaid,
    totalAnnualLimit
  };
};

/**
 * Berechnet länderspezifische Steuer-Kennzahlen für den TaxReport (DE, FR, IT, UK, US, CH).
 */
const computeJurisdictionTaxInsights = ({
  pack,
  yearDividends = 0,
  yearInterests = 0,
  yearRents = 0,
  securitiesTotal = 0,
  effectiveStatus = 'employed',
  lang = 'de'
}) => {
  const code = pack?.code || 'CH';
  const rules = pack?.taxRules || {};
  const capIncome = Number(yearDividends || 0) + Number(yearInterests || 0);
  const isDe = lang === 'de';
  const isFr = lang === 'fr';
  const isIt = lang === 'it';

  if (code === 'AT') {
    const estKestDiv = Number(yearDividends || 0) * Number(rules.capitalGainsTaxRate || 0.275);
    const estKestInt = Number(yearInterests || 0) * Number(rules.bankInterestTaxRate || 0.25);
    return {
      code,
      items: [
        {
          label: isDe ? 'Geschätzte KESt Dividenden (27.5 %)' : (isFr ? 'KESt dividendes est. (27.5 %)' : (isIt ? 'KESt dividendi stimata (27.5%)' : 'Est. KESt Dividends (27.5%)')),
          amount: estKestDiv,
          sub: isDe ? 'Endbesteuerung Wertschriften (AT — kein Freibetrag)' : 'Austrian securities withholding tax (no allowance)'
        },
        {
          label: isDe ? 'Geschätzte KESt Zinsen (25 %)' : (isFr ? 'KESt intérêts est. (25 %)' : (isIt ? 'KESt interessi stimata (25%)' : 'Est. KESt Bank Interest (25%)')),
          amount: estKestInt,
          sub: isDe ? 'Auf Spareinlagen & Girokonten (AT)' : 'On savings & bank accounts (AT)'
        }
      ],
      note: isDe
        ? 'Hinweis AT: Kapitalerträge unterliegen in Österreich 27.5 % KESt (25 % auf Bankzinsen). Ein Verlustausgleich ist nur innerhalb desselben Kalenderjahres möglich; bei ETFs auf OeKB-Meldefonds achten.'
        : 'AT Note: Austrian securities income is subject to 27.5% KESt (25% on bank interest). Losses offset only within the same calendar year; prefer OeKB Meldefonds ETFs.'
    };
  }

  if (code === 'ES') {
    // Progressive Base del Ahorro Berechnung (19% bis 6k, 21% bis 50k, 23% bis 200k, 27% bis 300k, 30% > 300k)
    const calcBaseAhorro = (inc) => {
      let rem = Math.max(0, Number(inc || 0));
      let tax = 0;
      const brackets = [[6000, 0.19], [44000, 0.21], [150000, 0.23], [100000, 0.27], [Infinity, 0.30]];
      for (const [span, rate] of brackets) {
        if (rem <= 0) break;
        const slice = Math.min(rem, span);
        tax += slice * rate;
        rem -= slice;
      }
      return tax;
    };
    const estAhorro = calcBaseAhorro(capIncome);
    const estRetencion = capIncome * Number(rules.dividendWithholdingDefault || 0.19);
    return {
      code,
      items: [
        {
          label: isDe ? 'IRPF Base del Ahorro (19–30 %)' : 'IRPF Base del Ahorro (19–30%)',
          amount: estAhorro,
          sub: isDe ? 'Progressiver Steuertarif auf Kapitalerträge (ES)' : 'Progressive Spanish savings tax scale'
        },
        {
          label: isDe ? 'Vorab-Retención (19 %)' : 'Withholding Retención (19%)',
          amount: estRetencion,
          sub: isDe ? 'Anrechenbare Quellensteuer auf Dividenden/Zinsen' : 'Creditable 19% Spanish withholding'
        }
      ],
      note: isDe
        ? 'Hinweis ES: Fondsumschichtungen (Traspasos) zwischen registrierten Investmentfonds sind steuerfrei. Verlustverkäufe unterliegen der 2-Monate-Regel (Regla Anti-Aplicación); bei Auslandsvermögen > 50\'000 € je Block ggf. Modelo 720 beachten.'
        : 'ES Note: Mutual fund transfers (traspasos) are tax-deferred. Loss sales are subject to the 2-month anti-application rule; foreign assets > €50,000 per category may require Modelo 720.'
    };
  }

  if (code === 'DE') {
    const allowance = effectiveStatus === 'married'
      ? Number(rules.allowanceMarried || 2000)
      : Number(rules.allowanceSingle || 1000);
    const usedAllowance = Math.min(allowance, capIncome);
    const remainingAllowance = Math.max(0, allowance - capIncome);
    const taxableCapIncome = Math.max(0, capIncome - allowance);
    const estAbgeltung = taxableCapIncome * Number(rules.capitalGainsTaxRate || 0.26375);
    return {
      code,
      items: [
        {
          label: isDe ? 'Sparer-Pauschbetrag' : (isFr ? 'Abattement épargne' : (isIt ? 'Franchigia risparmiatori' : 'Saver Tax Allowance')),
          amount: usedAllowance,
          sub: `${isDe ? 'Rest' : 'Left'}: ${remainingAllowance.toFixed(0)} / ${allowance}`
        },
        {
          label: isDe ? 'Geschätzte Abgeltungssteuer (26.375%)' : (isFr ? 'Impôt libératoire est. (26.375%)' : (isIt ? 'Imposta stimata (26.375%)' : 'Est. Capital Gains Tax (26.375%)')),
          amount: estAbgeltung,
          sub: isDe ? 'Auf Kapitalerträge über Pauschbetrag (zzgl. opt. KiSt)' : 'On capital income above allowance'
        }
      ],
      note: isDe
        ? 'Hinweis DE: Bei Aktien-ETFs gilt zusätzlich 30 % Teilfreistellung (InvStG) sowie ggf. die jährliche Vorabpauschale.'
        : 'DE Note: Equity UCITS ETFs benefit from 30% partial tax exemption (Teilfreistellung).'
    };
  }

  if (code === 'FR') {
    const estPfu = capIncome * Number(rules.capitalGainsTaxRate || 0.30);
    const irPart = capIncome * 0.128;
    const psPart = capIncome * 0.172;
    return {
      code,
      items: [
        {
          label: isFr ? 'PFU / Flat Tax estimé (30 %)' : (isDe ? 'Geschätzte PFU Flat Tax (30 %)' : 'Est. PFU Flat Tax (30%)'),
          amount: estPfu,
          sub: `IR 12.8%: ${irPart.toFixed(2)} | PS 17.2%: ${psPart.toFixed(2)}`
        }
      ],
      note: isFr
        ? 'Note FR : Les revenus au sein d\'un PEA (> 5 ans) sont exonérés d\'IR (seuls 17.2 % de prélèvements sociaux s\'appliquent au retrait).'
        : (isDe
            ? 'Hinweis FR: Erträge innerhalb eines PEA (> 5 Jahre) sind von der 12.8 % IR befreit (nur 17.2 % Sozialabgaben bei Entnahme).'
            : 'FR Note: Income inside a PEA (>5Y) is exempt from 12.8% income tax (17.2% social levies apply upon withdrawal).')
    };
  }

  if (code === 'IT') {
    const estSost = capIncome * Number(rules.capitalGainsTaxRate || 0.26);
    const estBollo = Number(securitiesTotal || 0) * Number(rules.bolloRateAnnual || 0.002);
    return {
      code,
      items: [
        {
          label: isIt ? 'Imposta sostitutiva stimata (26%)' : (isDe ? 'Geschätzte Imposta sostitutiva (26 %)' : 'Est. Imposta sostitutiva (26%)'),
          amount: estSost,
          sub: isIt ? '12.5% per titoli di Stato White List' : (isDe ? '12.5 % auf White-List-Staatsanleihen' : '12.5% for white-list govt bonds')
        },
        {
          label: isIt ? 'Imposta di bollo stimata (0.2% p.a.)' : (isDe ? 'Geschätzte Imposta di bollo (0.2 % p.a.)' : 'Est. Imposta di bollo (0.2% p.a.)'),
          amount: estBollo,
          sub: isIt ? 'Sul valore del deposito titoli' : (isDe ? 'Auf steuerbaren Wertschriftenbestand' : 'On securities portfolio value')
        }
      ],
      note: isIt
        ? 'Nota IT: Deduzione Fondo Pensione fino a 5\'300 € dal 2026 (escluso TFR).'
        : (isDe ? 'Hinweis IT: Fondo-Pensione-Abzug ab 2026 bis 5\'300 € p.a. (exkl. TFR).' : 'IT Note: Fondo Pensione deduction up to €5,300/yr from 2026 (excl. TFR).')
    };
  }

  if (code === 'UK') {
    const divAllow = Number(rules.dividendAllowance || 500);
    const cgtAllow = Number(rules.cgtAllowance || 3000);
    const taxableDiv = Math.max(0, Number(yearDividends || 0) - divAllow);
    return {
      code,
      items: [
        {
          label: isDe ? 'UK Dividend Allowance (£500)' : 'UK Dividend Allowance (£500)',
          amount: Math.min(divAllow, Number(yearDividends || 0)),
          sub: `${isDe ? 'Steuerpflichtige Div. darüber' : 'Taxable div. above allowance'}: ${taxableDiv.toFixed(2)}`
        },
        {
          label: isDe ? 'UK CGT Freibetrag (£3\'000)' : 'UK CGT Annual Exempt (£3,000)',
          amount: cgtAllow,
          sub: isDe ? 'ISA- & SIPP-Erträge bleiben komplett steuerfrei' : 'ISA & SIPP holdings grow tax-free'
        }
      ],
      note: isDe
        ? 'Hinweis UK: Alle Auswertungen laufen im britischen Steuerjahr (06.04. bis 05.04.). Beachte die 30-Tage Bed-&-Breakfast-Regel.'
        : 'UK Note: Figures reflect the UK tax year (6 April – 5 April). Account for the 30-day Bed & Breakfast share-matching rule.'
    };
  }

  if (code === 'US') {
    return {
      code,
      items: [
        {
          label: isDe ? 'Dividenden & Zinsen (Form 1099-DIV / INT)' : 'Dividends & Interest (1099-DIV / INT)',
          amount: capIncome,
          sub: isDe ? 'Qualified Dividends: 0% / 15% / 20% LTCG-Tarif' : 'Qualified dividends taxed at 0% / 15% / 20% LTCG rates'
        }
      ],
      note: isDe
        ? 'Hinweis US: Kapitalgewinne nach > 1 Jahr Haltedauer zählen als Long-Term Capital Gains (Form 8949 / Schedule D); Verlustverkäufe unterliegen der 30-Tage Wash-Sale Rule.'
        : 'US Note: Gains held > 1 year qualify for Long-Term Capital Gains rates (Form 8949 / Schedule D); losses are subject to the 30-day Wash-Sale rule.'
    };
  }

  // CH Default
  return {
    code: 'CH',
    items: [],
    note: ''
  };
};

const PensionCalculator = {
  resolveStatusForPack,
  computePeriodContributions,
  computeJurisdictionPensionSummary,
  computeJurisdictionTaxInsights,
  getInitialBalanceEntry,
  isIncomingTransferBooking
};

if (typeof window !== 'undefined') {
  window.FinBundlePensionCalculator = PensionCalculator;
}

module.exports = PensionCalculator;
