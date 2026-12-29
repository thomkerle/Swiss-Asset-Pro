/**
 * @file TaxLotEngine.js
 * @description Steuer-Los- & Kapitalgewinn-Engine (FIFO / Durchschnittskosten / UK Section-104)
 * sowie länderbewusster Quellensteuer-Auszug für FinBundle PRO RC14 (Welle 4).
 * Unterstützt:
 * - CH: Steuerfreier privater Kapitalgewinn + ESTV 6M-Wächter + Auszug CH 35% VSt / US 15% DA-1 / US 15% R-US 164
 * - DE: Anlage KAP mit getrennten Verlusttöpfen (Aktienverlusttopf vs. Sonstiger Topf) & Sparer-Pauschbetrag
 * - US: Form 8949 / 1099-B (Short-Term <= 365T vs. Long-Term > 365T) + 30-Tage Wash-Sale-Detektor
 * - UK: Section-104 Pool (AVG) + 30-Tage Bed-&-Breakfast-Matching + CGT Allowance (£3'000)
 * - AT / ES / FR / IT: Lokale Kapitalertragsteuersätze & ES 2-Monate Anti-Aplicación-Check
 * 100 % lokal, offline-fähig, berücksichtigt Aktiensplits & verknüpfte Transaktionskosten.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const SECURITIES_CLASSES = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund', 'managed_fund', 'pension_3a_managed'];
const TAX_FREE_PENSION_CLASSES = ['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'];

const parseIsoLocal = (iso) => {
  if (!iso) return null;
  const p = String(iso).trim().slice(0, 10).split('-').map(Number);
  if (p.length !== 3 || p.some(isNaN)) return null;
  return new Date(p[0], p[1] - 1, p[2]);
};

const daysBetween = (d1Str, d2Str) => {
  const a = parseIsoLocal(d1Str);
  const b = parseIsoLocal(d2Str);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
};

const parseNum = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  const n = parseFloat(String(v).replace(',', '.'));
  return isFinite(n) ? n : 0;
};

const round2 = (n) => Number((Number(n || 0)).toFixed(2));
const round4 = (n) => Number((Number(n || 0)).toFixed(4));

const resolveFxRate = (bk, asset, baseCurrency) => {
  if (!asset || !asset.currency || asset.currency === baseCurrency) return 1;
  const bkR = parseNum(bk?.bookingExchangeRate);
  if (bkR > 0 && bkR !== 1) return bkR;
  const aR = parseNum(asset.exchangeRate);
  return aR > 0 ? aR : 1;
};

const getDefaultMethodForCountry = (countryCode) => {
  const c = String(countryCode || 'CH').toUpperCase();
  return c === 'UK' ? 'avg' : 'fifo';
};

const isUsSecurity = (asset) => {
  const tk = String(asset?.ticker || '').toUpperCase();
  const isin = String(asset?.isin || '').toUpperCase();
  const cur = String(asset?.currency || '').toUpperCase();
  return tk.endsWith('.US') || isin.startsWith('US') || (cur === 'USD' && !tk.endsWith('.SW') && !tk.endsWith('.DE'));
};

const isChSecurity = (asset) => {
  const tk = String(asset?.ticker || '').toUpperCase();
  const isin = String(asset?.isin || '').toUpperCase();
  const cur = String(asset?.currency || '').toUpperCase();
  return tk.endsWith('.SW') || tk.endsWith('.VX') || isin.startsWith('CH') || (cur === 'CHF' && !isin.startsWith('US'));
};

/**
 * Berechnet alle realisierten Verkäufe (Steuer-Lose) & offenen Lose über die gesamte Portfolio-Historie
 * und filtert das Ergebnis sauber auf das gewünschte Steuerjahr (yearStart .. periodEnd).
 */
const computeTaxLotReport = ({
  assets = [],
  yearStart,
  periodEnd,
  countryCode = 'CH',
  method = null, // 'fifo' | 'avg'
  baseCurrency = 'CHF',
  employmentStatus = 'employed'
}) => {
  const cc = String(countryCode || 'CH').toUpperCase();
  const effMethod = (method === 'fifo' || method === 'avg') ? method : getDefaultMethodForCountry(cc);
  const taxableSecAssets = (assets || []).filter(a =>
    a && !a.isArchived && !a.isWatchlist &&
    SECURITIES_CLASSES.includes(a.assetClass) &&
    !TAX_FREE_PENSION_CLASSES.includes(a.assetClass)
  );

  const realizedDisposals = [];
  const openLotsSummary = [];

  taxableSecAssets.forEach(asset => {
    const rawBookings = Array.isArray(asset.bookings) ? asset.bookings : [];

    // Indexiere verknüpfte Gebühren (Courtage, Stempelsteuer, Sonstige) je Hauptbuchung
    const linkedFeesRawByParent = {};
    rawBookings.forEach(b => {
      if (b && b.linkedBookingId && ['courtage', 'stampDuty', 'otherFees'].includes(b.feeKind)) {
        linkedFeesRawByParent[b.linkedBookingId] = (linkedFeesRawByParent[b.linkedBookingId] || 0) + Math.abs(parseNum(b.amount));
      }
    });

    // Chronologische Events (Kauf, Verkauf, Split) bis periodEnd
    const events = rawBookings
      .filter(b => b && !b._isAutoValuation && b.date && b.date <= periodEnd)
      .map((b, origIdx) => ({ ...b, _origIdx: origIdx }))
      .sort((a, b) => {
        const cmp = String(a.date).localeCompare(String(b.date));
        if (cmp !== 0) return cmp;
        const prio = (t) => (t === 'Split' ? 0 : (t === 'Kauf' ? 1 : (t === 'Verkauf' ? 2 : 3)));
        const pd = prio(a.type) - prio(b.type);
        if (pd !== 0) return pd;
        return (Number(a.customOrder || 0) - Number(b.customOrder || 0)) || (a._origIdx - b._origIdx);
      });

    // Alle Käufe sammeln für US 30d Wash-Sale, UK 30d Bed-&-Breakfast & ES 60d Anti-Aplicación
    const allBuyEvents = events.filter(e => e.type === 'Kauf' && parseNum(e.shares) > 0);
    const consumedUkBnbSharesById = {};

    let openLots = []; // [{ id, date, shares, unitCostBase, currency }]

    events.forEach(ev => {
      const fx = resolveFxRate(ev, asset, baseCurrency);

      if (ev.type === 'Split') {
        const sFrom = parseNum(ev.splitFrom) || 1;
        const sTo = parseNum(ev.splitTo) || 1;
        const ratio = parseNum(ev.splitRatio) || (sFrom > 0 ? sTo / sFrom : 1);
        if (ratio > 0 && Math.abs(ratio - 1) > 1e-6) {
          openLots = openLots.map(lot => ({
            ...lot,
            shares: lot.shares * ratio,
            unitCostBase: lot.unitCostBase / ratio
          }));
        }
        return;
      }

      if (ev.type === 'Kauf') {
        const sh = Math.abs(parseNum(ev.shares));
        const rawAmt = Math.abs(parseNum(ev.amount));
        const px = Math.abs(parseNum(ev.price));
        const origShares = sh > 0 ? sh : (px > 0 && rawAmt > 0 ? rawAmt / px : 0);
        if (!(origShares > 0)) return;

        const alreadyMatched = Number(consumedUkBnbSharesById[ev.id] || 0);
        const remainingBuyShares = origShares - alreadyMatched;
        if (remainingBuyShares <= 1e-8) return;

        const inlineFeeRaw = Math.abs(parseNum(ev.courtage)) + Math.abs(parseNum(ev.stampDuty)) + Math.abs(parseNum(ev.otherFees));
        const feeRaw = inlineFeeRaw > 0 ? inlineFeeRaw : (linkedFeesRawByParent[ev.id] || Math.abs(parseNum(ev.fees)) || 0);
        const grossCostBase = (rawAmt > 0 ? rawAmt : origShares * px) * fx;
        const totalCostBase = grossCostBase + (feeRaw * fx);
        const unitCostBase = totalCostBase / origShares;

        openLots.push({
          id: ev.id,
          date: ev.date,
          shares: remainingBuyShares,
          unitCostBase
        });
        return;
      }

      if (ev.type === 'Verkauf') {
        const sh = Math.abs(parseNum(ev.shares));
        const rawAmt = Math.abs(parseNum(ev.amount));
        const px = Math.abs(parseNum(ev.price));
        const sellShares = sh > 0 ? sh : (px > 0 && rawAmt > 0 ? rawAmt / px : 0);
        if (!(sellShares > 0)) return;

        const inlineFeeRaw = Math.abs(parseNum(ev.courtage)) + Math.abs(parseNum(ev.stampDuty)) + Math.abs(parseNum(ev.otherFees));
        const sellFeeRaw = inlineFeeRaw > 0 ? inlineFeeRaw : (linkedFeesRawByParent[ev.id] || Math.abs(parseNum(ev.fees)) || 0);
        const grossProceedsBase = (rawAmt > 0 ? rawAmt : sellShares * px) * fx;
        const sellFeesBase = sellFeeRaw * fx;
        const netProceedsBase = grossProceedsBase - sellFeesBase;

        let remainingToMatch = sellShares;
        let matchedCostBase = 0;
        let weightedHoldDaysSum = 0;
        let matchedSharesTotal = 0;
        let ukBnbMatchedShares = 0;
        let earliestBuyDate = null;

        // UK 30-Tage Bed-&-Breakfast Regel: Käufe innerhalb der nächsten 30 Tage nach Verkauf zuerst matchen (inkl. Teilmengen)!
        if (cc === 'UK') {
          const bnbBuys = allBuyEvents.filter(b => {
            const avail = Math.abs(parseNum(b.shares)) - Number(consumedUkBnbSharesById[b.id] || 0);
            if (avail <= 1e-8) return false;
            const dDiff = daysBetween(ev.date, b.date);
            return dDiff > 0 && dDiff <= 30;
          });
          for (const bb of bnbBuys) {
            if (remainingToMatch <= 1e-8) break;
            const bSh = Math.abs(parseNum(bb.shares));
            const availSh = bSh - Number(consumedUkBnbSharesById[bb.id] || 0);
            const bFx = resolveFxRate(bb, asset, baseCurrency);
            const bAmt = Math.abs(parseNum(bb.amount));
            const bFee = (Math.abs(parseNum(bb.courtage)) + Math.abs(parseNum(bb.stampDuty)) + Math.abs(parseNum(bb.otherFees))) || linkedFeesRawByParent[bb.id] || 0;
            const bUnitCost = bSh > 0 ? ((bAmt + bFee) * bFx) / bSh : 0;
            const take = Math.min(remainingToMatch, availSh);
            if (take > 0 && bUnitCost > 0) {
              matchedCostBase += take * bUnitCost;
              matchedSharesTotal += take;
              ukBnbMatchedShares += take;
              remainingToMatch -= take;
              consumedUkBnbSharesById[bb.id] = Number(consumedUkBnbSharesById[bb.id] || 0) + take;
            }
          }
        }

        if (remainingToMatch > 1e-8) {
          if (effMethod === 'avg') {
            // Durchschnittskosten / UK Section-104 Pool
            const poolShares = openLots.reduce((s, l) => s + l.shares, 0);
            const poolCost = openLots.reduce((s, l) => s + l.shares * l.unitCostBase, 0);
            if (poolShares > 1e-8) {
              const avgUnitCost = poolCost / poolShares;
              const take = Math.min(remainingToMatch, poolShares);
              matchedCostBase += take * avgUnitCost;
              matchedSharesTotal += take;
              const avgHold = openLots.reduce((s, l) => s + l.shares * Math.max(0, daysBetween(l.date, ev.date)), 0) / poolShares;
              weightedHoldDaysSum += take * avgHold;
              if (openLots.length > 0) earliestBuyDate = openLots[0].date;

              // Pool anteilig reduzieren
              const keepRatio = Math.max(0, (poolShares - take) / poolShares);
              openLots = keepRatio > 1e-8
                ? openLots.map(l => ({ ...l, shares: l.shares * keepRatio })).filter(l => l.shares > 1e-8)
                : [];
              remainingToMatch -= take;
            }
          } else {
            // FIFO: älteste Steuer-Lose zuerst verbrauchen
            while (remainingToMatch > 1e-8 && openLots.length > 0) {
              const lot = openLots[0];
              if (!earliestBuyDate) earliestBuyDate = lot.date;
              const take = Math.min(remainingToMatch, lot.shares);
              matchedCostBase += take * lot.unitCostBase;
              weightedHoldDaysSum += take * Math.max(0, daysBetween(lot.date, ev.date));
              matchedSharesTotal += take;
              lot.shares -= take;
              remainingToMatch -= take;
              if (lot.shares <= 1e-8) openLots.shift();
            }
          }
        }

        // Falls Verkauf im ausgewählten Steuerjahr liegt -> dokumentieren!
        if (ev.date >= yearStart && ev.date <= periodEnd) {
          const avgHoldDays = matchedSharesTotal > 0 ? Math.round(weightedHoldDaysSum / matchedSharesTotal) : 0;
          const realizedGainBase = netProceedsBase - matchedCostBase;
          const isLoss = realizedGainBase < -0.01;
          const isLongTerm = avgHoldDays > 365;

          // US 30-Tage Wash-Sale-Check (±30 Tage um Verlustverkauf)
          const hasRepurchase30d = isLoss && allBuyEvents.some(b => {
            if (b.id === ev.id) return false;
            const dDiff = Math.abs(daysBetween(ev.date, b.date));
            return dDiff <= 30 && b.date !== earliestBuyDate;
          });
          // ES 2-Monate Regla Anti-Aplicación (±60 Tage um Verlustverkauf)
          const hasRepurchase60d = isLoss && allBuyEvents.some(b => {
            if (b.id === ev.id) return false;
            const dDiff = Math.abs(daysBetween(ev.date, b.date));
            return dDiff <= 60 && b.date !== earliestBuyDate;
          });

          const isWashSale = cc === 'US' && hasRepurchase30d;
          const isEsBlockedLoss = cc === 'ES' && hasRepurchase60d;
          const isChShortHold = cc === 'CH' && avgHoldDays > 0 && avgHoldDays < 180;
          const isUkBedAndBreakfast = cc === 'UK' && ukBnbMatchedShares > 0;

          let taxTag = '';
          if (cc === 'CH') taxTag = isChShortHold ? 'ESTV <6M' : 'Steuerfrei (CH)';
          else if (cc === 'DE') taxTag = asset.assetClass === 'stock' ? 'Aktientopf (KAP)' : 'Sonst. Topf (KAP)';
          else if (cc === 'US') taxTag = isWashSale ? 'Wash-Sale (30d)' : (isLongTerm ? 'Long-Term (>1J)' : 'Short-Term (≤1J)');
          else if (cc === 'UK') taxTag = isUkBedAndBreakfast ? '30d Bed & Breakfast' : 'Section-104 Pool';
          else if (cc === 'ES') taxTag = isEsBlockedLoss ? 'Anti-Aplicación (2M)' : 'Base del Ahorro';
          else if (cc === 'AT') taxTag = 'KESt 27.5%';
          else if (cc === 'FR') taxTag = 'PFU 30%';
          else if (cc === 'IT') taxTag = 'Imposta 26%';

          realizedDisposals.push({
            id: ev.id,
            date: ev.date,
            assetId: asset.id,
            assetName: asset.name,
            ticker: asset.ticker || asset.isin || '',
            isin: asset.isin || '',
            assetClass: asset.assetClass,
            currency: asset.currency || baseCurrency,
            shares: round4(sellShares),
            unmatchedShares: remainingToMatch > 1e-4 ? round4(remainingToMatch) : 0,
            holdingDays: avgHoldDays,
            isLongTerm,
            costBasisBase: round2(matchedCostBase),
            grossProceedsBase: round2(grossProceedsBase),
            feesBase: round2(sellFeesBase),
            netProceedsBase: round2(netProceedsBase),
            realizedGainBase: round2(realizedGainBase),
            isWashSale,
            isEsBlockedLoss,
            isChShortHold,
            isUkBedAndBreakfast,
            taxTag
          });
        }
      }
    });

    const remShares = openLots.reduce((s, l) => s + l.shares, 0);
    if (remShares > 1e-6) {
      const remCost = openLots.reduce((s, l) => s + l.shares * l.unitCostBase, 0);
      openLotsSummary.push({
        assetId: asset.id,
        assetName: asset.name,
        ticker: asset.ticker || asset.isin || '',
        isin: asset.isin || '',
        assetClass: asset.assetClass,
        currency: asset.currency || baseCurrency,
        lotsCount: openLots.length,
        totalShares: round4(remShares),
        avgCostBase: round4(remCost / remShares),
        totalCostBasisBase: round2(remCost),
        oldestLotDate: openLots[0]?.date || ''
      });
    }
  });

  realizedDisposals.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  openLotsSummary.sort((a, b) => b.totalCostBasisBase - a.totalCostBasisBase);

  // Aggregierte Kennzahlen
  const totalGainsBase = round2(realizedDisposals.filter(d => d.realizedGainBase > 0).reduce((s, d) => s + d.realizedGainBase, 0));
  const totalLossesBase = round2(realizedDisposals.filter(d => d.realizedGainBase < 0).reduce((s, d) => s + Math.abs(d.realizedGainBase), 0));
  const netRealizedBase = round2(totalGainsBase - totalLossesBase);

  // US Short- vs. Long-Term & Wash-Sale
  const usShortTermNet = round2(realizedDisposals.filter(d => !d.isLongTerm && !d.isWashSale).reduce((s, d) => s + d.realizedGainBase, 0));
  const usLongTermNet = round2(realizedDisposals.filter(d => d.isLongTerm && !d.isWashSale).reduce((s, d) => s + d.realizedGainBase, 0));
  const usWashSaleDisallowed = round2(realizedDisposals.filter(d => d.isWashSale).reduce((s, d) => s + Math.abs(d.realizedGainBase), 0));

  // DE Verlusttöpfe (Aktienverlusttopf vs. Sonstiger Topf)
  const deStockGains = round2(realizedDisposals.filter(d => d.assetClass === 'stock' && d.realizedGainBase > 0).reduce((s, d) => s + d.realizedGainBase, 0));
  const deStockLosses = round2(realizedDisposals.filter(d => d.assetClass === 'stock' && d.realizedGainBase < 0).reduce((s, d) => s + Math.abs(d.realizedGainBase), 0));
  const deStockNet = round2(deStockGains - deStockLosses);
  const deStockLossCarryforward = deStockNet < 0 ? Math.abs(deStockNet) : 0;

  const deOtherGains = round2(realizedDisposals.filter(d => d.assetClass !== 'stock' && d.realizedGainBase > 0).reduce((s, d) => s + d.realizedGainBase, 0));
  const deOtherLosses = round2(realizedDisposals.filter(d => d.assetClass !== 'stock' && d.realizedGainBase < 0).reduce((s, d) => s + Math.abs(d.realizedGainBase), 0));
  const deOtherNet = round2(deOtherGains - deOtherLosses);
  // In DE dürfen sonstige Verluste auch mit Aktiengewinnen verrechnet werden, aber Aktienverluste NICHT mit sonstigen Gewinnen!
  const deTaxableCapGains = round2(Math.max(0, Math.max(0, deStockNet) + deOtherNet));
  const deAllowance = employmentStatus === 'married' ? 2000 : 1000;

  // UK CGT Allowance (£3'000)
  const ukCgtAllowance = 3000;
  const ukTaxableCgt = round2(Math.max(0, netRealizedBase - ukCgtAllowance));
  const ukBnbCount = realizedDisposals.filter(d => d.isUkBedAndBreakfast).length;

  // CH ESTV 6M-Hinweis
  const chShortHoldCount = realizedDisposals.filter(d => d.isChShortHold).length;
  // ES 2M-Hinweis
  const esBlockedCount = realizedDisposals.filter(d => d.isEsBlockedLoss).length;

  return {
    countryCode: cc,
    method: effMethod,
    disposals: realizedDisposals,
    openLots: openLotsSummary,
    totalGainsBase,
    totalLossesBase,
    netRealizedBase,
    countryDetails: {
      ch: { shortHoldCount: chShortHoldCount },
      de: {
        stockGains: deStockGains,
        stockLosses: deStockLosses,
        stockNet: deStockNet,
        stockLossCarryforward: deStockLossCarryforward,
        otherGains: deOtherGains,
        otherLosses: deOtherLosses,
        otherNet: deOtherNet,
        taxableCapGains: deTaxableCapGains,
        allowance: deAllowance
      },
      us: {
        shortTermNet: usShortTermNet,
        longTermNet: usLongTermNet,
        washSaleDisallowed: usWashSaleDisallowed,
        washSaleCount: realizedDisposals.filter(d => d.isWashSale).length
      },
      uk: {
        cgtAllowance: ukCgtAllowance,
        taxableCgt: ukTaxableCgt,
        bnbCount: ukBnbCount
      },
      es: {
        antiAplicacionCount: esBlockedCount
      }
    }
  };
};

/**
 * Erstellt den detaillierten Quellensteuer- & Verrechnungssteuer-Auszug für das Steuerjahr
 * (CH: 35% VSt, US 15% DA-1, US 15% R-US 164; DE: Anlage KAP; US: 1099-DIV / 1116; UK: SA106; etc.)
 */
const buildWithholdingTaxStatement = ({
  assets = [],
  yearStart,
  periodEnd,
  countryCode = 'CH',
  baseCurrency = 'CHF'
}) => {
  const cc = String(countryCode || 'CH').toUpperCase();
  const rows = [];

  (assets || []).filter(a => a && !a.isArchived && !a.isWatchlist).forEach(asset => {
    const bks = Array.isArray(asset.bookings) ? asset.bookings : [];
    const linkedWhtByParent = {};
    const linkedAddRetByParent = {};

    bks.forEach(b => {
      if (!b || !b.linkedBookingId) return;
      if (b.feeKind === 'withholdingTax') {
        linkedWhtByParent[b.linkedBookingId] = (linkedWhtByParent[b.linkedBookingId] || 0) + Math.abs(parseNum(b.amount));
      } else if (b.feeKind === 'additionalTaxRetention') {
        linkedAddRetByParent[b.linkedBookingId] = (linkedAddRetByParent[b.linkedBookingId] || 0) + Math.abs(parseNum(b.amount));
      }
    });

    bks.forEach(bk => {
      if (!bk || bk._isAutoValuation || !bk.date || bk.date < yearStart || bk.date > periodEnd) return;
      const bt = String(bk.type || '').toLowerCase().trim();
      const sub = String(bk.subCategory || '').toLowerCase().trim();
      const isDiv = bt === 'dividende' || bt === 'ausschüttung' || (bt === 'einzahlung' && (sub.includes('dividende') || sub.includes('ausschüttung')));
      const isInt = bt === 'zinszahlung' || (bt === 'einzahlung' && sub.includes('zins'));
      if (!isDiv && !isInt) return;

      const fx = resolveFxRate(bk, asset, baseCurrency);
      const grossRaw = Math.abs(parseNum(bk.amount));
      if (!(grossRaw > 0)) return;

      const whtRaw = Math.abs(parseNum(bk.withholdingTax)) || linkedWhtByParent[bk.id] || 0;
      const addRetRaw = Math.abs(parseNum(bk.additionalTaxRetention)) || linkedAddRetByParent[bk.id] || 0;
      const totalTaxRaw = whtRaw + addRetRaw;

      const grossBase = round2(grossRaw * fx);
      const whtBase = round2(whtRaw * fx);
      const addRetBase = round2(addRetRaw * fx);
      const totalTaxBase = round2(whtBase + addRetBase);
      const netBase = round2(Math.max(0, grossBase - totalTaxBase));

      // Formular- & Rückforderungs-Zuordnung nach Land & Wertpapier-Herkunft
      const isUs = isUsSecurity(asset);
      const isCh = isChSecurity(asset);
      let formTag = '';
      let bucket = 'other';

      if (cc === 'CH') {
        if (isCh) {
          formTag = 'CH Wertschriften (35% VSt)';
          bucket = 'ch_vst';
        } else if (isUs) {
          formTag = addRetBase > 0 ? 'DA-1 (15%) + R-US 164 (15%)' : 'Formular DA-1 (USA)';
          bucket = addRetBase > 0 ? 'us_da1_rus' : 'us_da1';
        } else {
          formTag = 'Formular DA-1 (Ausland)';
          bucket = 'foreign_da1';
        }
      } else if (cc === 'DE') {
        formTag = 'Anlage KAP (Zeile 7 / 41)';
        bucket = 'de_kap';
      } else if (cc === 'US') {
        formTag = isUs ? 'Form 1099-DIV' : 'Form 1099-DIV / 1116 (FTC)';
        bucket = isUs ? 'us_dom' : 'us_ftc';
      } else if (cc === 'UK') {
        formTag = 'SA100 / SA106 Foreign';
        bucket = 'uk_sa';
      } else if (cc === 'AT') {
        formTag = 'E1kv (KESt 27.5%)';
        bucket = 'at_kest';
      } else if (cc === 'ES') {
        formTag = 'IRPF Retención (19%)';
        bucket = 'es_irpf';
      } else if (cc === 'FR') {
        formTag = 'IFU / Formulaire 2047';
        bucket = 'fr_ifu';
      } else if (cc === 'IT') {
        formTag = 'Quadro RM / Imposta 26%';
        bucket = 'it_rm';
      }

      rows.push({
        id: bk.id,
        date: bk.date,
        assetId: asset.id,
        assetName: asset.name,
        ticker: asset.ticker || asset.isin || '',
        isin: asset.isin || '',
        kind: isDiv ? 'Dividende' : 'Zins',
        currency: asset.currency || baseCurrency,
        grossRaw: round2(grossRaw),
        grossBase,
        whtBase,
        addRetBase,
        totalTaxBase,
        netBase,
        effTaxPct: grossBase > 0 ? Number(((totalTaxBase / grossBase) * 100).toFixed(1)) : 0,
        formTag,
        bucket
      });
    });
  });

  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const totalGrossBase = round2(rows.reduce((s, r) => s + r.grossBase, 0));
  const totalWhtBase = round2(rows.reduce((s, r) => s + r.whtBase, 0));
  const totalAddRetBase = round2(rows.reduce((s, r) => s + r.addRetBase, 0));
  const totalTaxBase = round2(totalWhtBase + totalAddRetBase);
  const totalNetBase = round2(rows.reduce((s, r) => s + r.netBase, 0));

  // CH-spezifische Summen für Steuererklärung
  const chVstBase = round2(rows.filter(r => r.bucket === 'ch_vst').reduce((s, r) => s + r.whtBase, 0));
  const chDa1Base = round2(rows.filter(r => r.bucket === 'us_da1' || r.bucket === 'us_da1_rus' || r.bucket === 'foreign_da1').reduce((s, r) => s + r.whtBase, 0));
  const chRus164Base = round2(rows.reduce((s, r) => s + r.addRetBase, 0));

  return {
    countryCode: cc,
    rows,
    totalGrossBase,
    totalWhtBase,
    totalAddRetBase,
    totalTaxBase,
    totalNetBase,
    chBreakdown: {
      vstBase: chVstBase,
      da1Base: chDa1Base,
      rus164Base: chRus164Base,
      totalReclaimableBase: round2(chVstBase + chDa1Base + chRus164Base)
    }
  };
};

const TaxLotEngine = {
  getDefaultMethodForCountry,
  computeTaxLotReport,
  buildWithholdingTaxStatement
};

if (typeof window !== 'undefined') {
  window.FinBundleTaxLots = TaxLotEngine;
}

module.exports = TaxLotEngine;
