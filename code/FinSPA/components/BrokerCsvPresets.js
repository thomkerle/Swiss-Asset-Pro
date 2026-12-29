/**
 * @file BrokerCsvPresets.js
 * @description 1-Klick-Broker- & Bank-CSV-Presets für FinBundle PRO RC14 (Welle 2).
 * Enthält Auto-Erkennung (Header-Scoring) und exakte Spalten-Mappings für:
 * Parqet.de, DEGIRO, Swissquote, Interactive Brokers (IBKR), Yuh, Trade Republic,
 * Scalable Capital, Migros Bank, PostFinance, UBS / Raiffeisen und Neon / Revolut.
 * 100 % offline, null externe Abhängigkeiten.
 */

const normHdr = (h) => String(h || '')
  .replace(/^\uFEFF/, '')
  .replace(/^["']|["']$/g, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

const BROKER_PRESETS = [
  {
    id: 'parqet',
    name: 'Parqet.de',
    badge: 'Broker / Portfolio',
    delimiter: ';',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['holdingname', 'identifier', 'shares', 'fee', 'tax'],
    optionalHeaders: ['holdingnickname', 'datetime', 'originalcurrency', 'fxrate', 'assettype', 'wkn', 'realizedgains', 'broker'],
    columns: {
      date: ['date', 'datetime'],
      type: ['type'],
      asset: ['holdingname', 'holdingnickname', 'holding'],
      isin: ['identifier', 'isin', 'wkn'],
      shares: ['shares'],
      price: ['price'],
      amount: ['amount'],
      fees: ['fee'],
      taxes: ['tax'],
      currency: ['currency', 'originalcurrency'],
      fxRate: ['fxrate'],
      comment: ['notes', 'broker', 'exchange']
    }
  },
  {
    id: 'degiro',
    name: 'DEGIRO',
    badge: 'Broker',
    delimiter: ',',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['produkt', 'isin', 'referenzbörse', 'anzahl', 'kurs'],
    signatureHeadersAlt: ['product', 'isin', 'reference exchange', 'quantity', 'price'],
    optionalHeaders: ['uhrzeit', 'transaktionsgebühren', 'autofx gebühr', 'wechselkurs', 'gesamtbetrag', 'bestell-id', 'order id', 'transaction costs', 'exchange rate', 'total'],
    columns: {
      date: ['datum', 'date'],
      asset: ['produkt', 'product'],
      isin: ['isin'],
      shares: ['anzahl', 'quantity'],
      price: ['kurs', 'price'],
      amount: ['gesamtbetrag', 'gesamt', 'total', 'wert in lokalwährung', 'wert', 'local value', 'value'],
      fees: ['transaktionsgebühren und/oder fremdkosten', 'transaktionsgebühren', 'transaction costs', 'autofx gebühr', 'autofx fee'],
      fxRate: ['wechselkurs', 'exchange rate'],
      currency: ['währung', 'currency'],
      comment: ['bestell-id', 'order id', 'beschreibung', 'description', 'referenzbörse', 'reference exchange']
    }
  },
  {
    id: 'swissquote',
    name: 'Swissquote',
    badge: 'CH Broker',
    delimiter: ';',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['transaktionen', 'symbol', 'isin', 'anzahl', 'stückpreis'],
    signatureHeadersAlt: ['transactions', 'symbol', 'isin', 'quantity', 'unit price'],
    optionalHeaders: ['auftrag #', 'order #', 'kosten', 'costs', 'nettobetrag', 'net amount', 'aufgelaufene zinsen', 'accrued interest', 'saldo', 'balance'],
    columns: {
      date: ['datum', 'date'],
      type: ['transaktionen', 'transactions', 'transaktion', 'transaction'],
      ticker: ['symbol'],
      asset: ['name', 'bezeichnung', 'title'],
      isin: ['isin'],
      shares: ['anzahl', 'quantity', 'quantité'],
      price: ['stückpreis', 'unit price', 'prix unitaire'],
      fees: ['kosten', 'costs', 'frais'],
      amount: ['nettobetrag', 'net amount', 'montant net'],
      currency: ['währung', 'currency', 'devise', 'nettobetrag währung'],
      comment: ['auftrag #', 'order #', 'ordre #']
    }
  },
  {
    id: 'ibkr',
    name: 'Interactive Brokers (IBKR)',
    badge: 'Global Broker',
    delimiter: ',',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['symbol', 'quantity', 't. price', 'proceeds', 'comm/fee'],
    signatureHeadersAlt: ['symbol', 'tradedate', 'quantity', 'tradeprice', 'ibcommission'],
    optionalHeaders: ['date/time', 'currencyprimary', 'fxratetobase', 'isin', 'buy/sell', 'netcash', 'withholdingtax', 'description', 'assetclass'],
    columns: {
      date: ['date/time', 'tradedate', 'trade date', 'date', 'reportdate'],
      type: ['buy/sell', 'code', 'type', 'activitydescription'],
      ticker: ['symbol'],
      asset: ['description', 'symbol'],
      isin: ['isin', 'securityid'],
      shares: ['quantity'],
      price: ['t. price', 'tradeprice', 'price'],
      amount: ['netcash', 'proceeds', 'amount', 'net amount'],
      fees: ['comm/fee', 'ibcommission', 'commission', 'fee'],
      taxes: ['withholdingtax', 'taxes', 'tax'],
      currency: ['currency', 'currencyprimary'],
      fxRate: ['fxratetobase', 'fx rate']
    }
  },
  {
    id: 'yuh',
    name: 'Yuh (CH)',
    badge: 'CH Broker & Konto',
    delimiter: ';',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['activity type', 'activity name', 'debit', 'credit'],
    optionalHeaders: ['debit currency', 'credit currency', 'fees/commission', 'price per unit', 'quantity', 'date'],
    columns: {
      date: ['date', 'datum'],
      type: ['activity type'],
      asset: ['activity name'],
      amountOut: ['debit'],
      amountIn: ['credit'],
      currency: ['debit currency', 'credit currency', 'currency'],
      fees: ['fees/commission', 'fees'],
      price: ['price per unit'],
      shares: ['quantity'],
      comment: ['recipient', 'sender', 'note', 'reference']
    }
  },
  {
    id: 'traderepublic',
    name: 'Trade Republic',
    badge: 'DE/AT Broker',
    delimiter: ';',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['datum', 'typ', 'isin', 'anzahl', 'betrag'],
    signatureHeadersAlt: ['date', 'type', 'isin', 'shares', 'amount'],
    optionalHeaders: ['titel', 'name', 'kurs', 'price', 'gebühren', 'fee', 'steuern', 'tax', 'währung', 'currency', 'notiz'],
    columns: {
      date: ['datum', 'date'],
      type: ['typ', 'type'],
      isin: ['isin'],
      asset: ['titel', 'name', 'wertpapier', 'asset', 'beschreibung', 'description'],
      shares: ['anzahl', 'stück', 'shares', 'quantity'],
      price: ['kurs', 'ausführungskurs', 'price'],
      fees: ['gebühren', 'gebühr', 'fee', 'fees'],
      taxes: ['steuern', 'steuer', 'tax', 'taxes'],
      amount: ['betrag', 'gesamt', 'amount', 'total'],
      currency: ['währung', 'currency'],
      comment: ['notiz', 'kommentar', 'referenz', 'note']
    }
  },
  {
    id: 'scalable',
    name: 'Scalable Capital',
    badge: 'DE/AT Broker',
    delimiter: ';',
    encoding: 'utf-8',
    importMode: 'category',
    signatureHeaders: ['date', 'status', 'reference', 'description', 'isin'],
    optionalHeaders: ['time', 'assettype', 'type', 'shares', 'price', 'amount', 'fee', 'tax', 'currency'],
    columns: {
      date: ['date', 'datum'],
      type: ['type', 'typ'],
      asset: ['description', 'beschreibung', 'name'],
      isin: ['isin'],
      shares: ['shares', 'anzahl'],
      price: ['price', 'kurs'],
      amount: ['amount', 'betrag'],
      fees: ['fee', 'gebühr'],
      taxes: ['tax', 'steuer'],
      currency: ['currency', 'währung'],
      comment: ['reference', 'referenz', 'status']
    }
  },
  {
    id: 'migrosbank',
    name: 'Migros Bank',
    badge: 'CH Konto',
    delimiter: ';',
    encoding: 'auto',
    importMode: 'single_asset',
    signatureHeaders: ['datum', 'buchungstext', 'mitteilung', 'betrag'],
    optionalHeaders: ['referenz', 'saldo', 'valuta', 'referenznummer'],
    columns: {
      date: ['datum', 'valuta'],
      asset: ['buchungstext'],
      comment: ['mitteilung', 'referenz', 'referenznummer'],
      amount: ['betrag'],
      currency: ['währung']
    }
  },
  {
    id: 'postfinance',
    name: 'PostFinance',
    badge: 'CH Konto',
    delimiter: ';',
    encoding: 'auto',
    importMode: 'single_asset',
    signatureHeaders: ['buchungsdatum', 'avisierungstext', 'gutschrift', 'lastschrift'],
    signatureHeadersAlt: ['datum', 'avisierungstext', 'gutschrift', 'lastschrift'],
    optionalHeaders: ['valuta', 'saldo', 'kategorie', 'tag'],
    columns: {
      date: ['buchungsdatum', 'datum', 'valuta'],
      asset: ['avisierungstext', 'buchungstext'],
      amountIn: ['gutschrift'],
      amountOut: ['lastschrift'],
      subCategory: ['kategorie', 'tag'],
      comment: ['mitteilung', 'referenz']
    }
  },
  {
    id: 'ubs_raiffeisen',
    name: 'UBS / Raiffeisen',
    badge: 'CH Konto',
    delimiter: ';',
    encoding: 'auto',
    importMode: 'single_asset',
    signatureHeaders: ['abschlussdatum', 'beschreibung', 'belastung', 'gutschrift'],
    signatureHeadersAlt: ['valutadatum', 'text', 'belastung', 'gutschrift'],
    optionalHeaders: ['booked at', 'valuta', 'währung', 'currency', 'saldo', 'beschreibung 1', 'beschreibung 2', 'beschreibung 3', 'debit', 'credit'],
    columns: {
      date: ['abschlussdatum', 'booked at', 'buchungsdatum', 'valutadatum', 'datum', 'date'],
      asset: ['beschreibung 1', 'beschreibung', 'text', 'description'],
      comment: ['beschreibung 2', 'beschreibung 3', 'mitteilung', 'referenz', 'footnotes'],
      amountOut: ['belastung', 'debit'],
      amountIn: ['gutschrift', 'credit'],
      amount: ['betrag', 'amount'],
      currency: ['währung', 'currency']
    }
  },
  {
    id: 'neon_revolut',
    name: 'Neon / Revolut',
    badge: 'Neo-Bank',
    delimiter: ';',
    encoding: 'utf-8',
    importMode: 'single_asset',
    signatureHeaders: ['started date', 'description', 'amount', 'currency'],
    signatureHeadersAlt: ['date', 'amount', 'subject', 'category'],
    optionalHeaders: ['completed date', 'fee', 'type', 'product', 'state', 'original amount', 'original currency', 'exchange rate'],
    columns: {
      date: ['completed date', 'started date', 'date', 'datum'],
      type: ['type'],
      asset: ['description', 'subject', 'merchant'],
      amount: ['amount', 'betrag'],
      fees: ['fee'],
      currency: ['currency', 'währung'],
      fxRate: ['exchange rate'],
      subCategory: ['category', 'kategorie'],
      comment: ['state', 'product', 'reference']
    }
  }
];

const scoreHeaderAgainstPreset = (hdrCells, preset) => {
  const normSet = new Set(hdrCells.map(normHdr).filter(Boolean));
  if (normSet.size < 3) return 0;

  const scoreSig = (sigList) => {
    if (!Array.isArray(sigList) || sigList.length === 0) return 0;
    let hits = 0;
    sigList.forEach(req => {
      if (normSet.has(req)) hits++;
    });
    return hits / sigList.length;
  };

  const primaryRatio = scoreSig(preset.signatureHeaders);
  const altRatio = scoreSig(preset.signatureHeadersAlt || []);
  const bestSig = Math.max(primaryRatio, altRatio);
  if (bestSig < 0.6) return 0;

  let optHits = 0;
  (preset.optionalHeaders || []).forEach(opt => {
    if (normSet.has(opt)) optHits++;
  });
  const optBonus = Math.min(0.2, optHits * 0.04);
  return Math.min(1, bestSig * 0.8 + optBonus);
};

const buildColumnMappingForPreset = (hdrCells, preset) => {
  const mapping = {};
  if (!preset || !preset.columns || !Array.isArray(hdrCells)) return mapping;
  const normCells = hdrCells.map(normHdr);
  const usedCols = new Set();

  Object.entries(preset.columns).forEach(([fieldKey, candidates]) => {
    const allowMultiple = fieldKey === 'comment';
    for (const cand of (candidates || [])) {
      const idx = normCells.findIndex((h, i) => !usedCols.has(i) && h === cand);
      if (idx >= 0) {
        mapping[idx] = fieldKey;
        usedCols.add(idx);
        if (!allowMultiple) break;
      }
    }
    if (!Object.values(mapping).includes(fieldKey)) {
      for (const cand of (candidates || [])) {
        if (cand.length < 4) continue;
        const idx = normCells.findIndex((h, i) => !usedCols.has(i) && h.includes(cand));
        if (idx >= 0) {
          mapping[idx] = fieldKey;
          usedCols.add(idx);
          break;
        }
      }
    }
  });

  if (preset.id === 'degiro' && !Object.values(mapping).includes('currency')) {
    const amtCol = Number(Object.keys(mapping).find(k => mapping[k] === 'amount'));
    if (!isNaN(amtCol) && normCells[amtCol + 1] === '') {
      mapping[amtCol + 1] = 'currency';
    }
  }

  return mapping;
};

const detectBrokerPreset = (parsedRows) => {
  if (!Array.isArray(parsedRows) || parsedRows.length === 0) return null;
  let best = null;
  const scanLimit = Math.min(parsedRows.length, 25);

  for (let rowIdx = 0; rowIdx < scanLimit; rowIdx++) {
    const row = parsedRows[rowIdx];
    if (!Array.isArray(row) || row.length < 3) continue;
    for (const preset of BROKER_PRESETS) {
      const score = scoreHeaderAgainstPreset(row, preset);
      if (score >= 0.6 && (!best || score > best.confidence)) {
        const colMapping = buildColumnMappingForPreset(row, preset);
        best = {
          preset,
          presetId: preset.id,
          headerRow: rowIdx,
          startRow: rowIdx + 1,
          confidence: Number(score.toFixed(2)),
          colMapping
        };
      }
    }
  }
  return best;
};

const applyPresetToRows = (presetId, parsedRows, fallbackHeaderRow = 0) => {
  const preset = BROKER_PRESETS.find(p => p.id === presetId);
  if (!preset || !Array.isArray(parsedRows) || parsedRows.length === 0) return null;

  let bestRowIdx = fallbackHeaderRow;
  let bestScore = -1;
  const scanLimit = Math.min(parsedRows.length, 25);
  for (let i = 0; i < scanLimit; i++) {
    const s = scoreHeaderAgainstPreset(parsedRows[i] || [], preset);
    if (s > bestScore) {
      bestScore = s;
      bestRowIdx = i;
    }
  }
  const hdrIdx = bestScore > 0 ? bestRowIdx : fallbackHeaderRow;
  return {
    preset,
    presetId: preset.id,
    headerRow: hdrIdx,
    startRow: hdrIdx + 1,
    confidence: Number(Math.max(0, bestScore).toFixed(2)),
    colMapping: buildColumnMappingForPreset(parsedRows[hdrIdx] || [], preset)
  };
};

const normalizeBrokerType = (rawType, amountNum = 0, fallbackText = '', presetId = '') => {
  const raw = String(rawType || '').toLowerCase().trim();
  const combined = `${raw} ${String(fallbackText || '').toLowerCase()}`;

  if (presetId === 'parqet' || ['transferin', 'transferout', 'buy', 'sell', 'dividend', 'interest'].includes(raw)) {
    if (raw === 'buy' || raw === 'savingsplan' || raw === 'sparplan') return 'Kauf';
    if (raw === 'sell') return 'Verkauf';
    if (raw === 'dividend') return 'Dividende';
    if (raw === 'interest') return 'Zinszahlung';
    if (raw === 'tax' || raw === 'fee') return 'Gebühr';
    if (raw === 'transferin' || raw === 'deposit') return 'Einzahlung';
    if (raw === 'transferout' || raw === 'withdrawal') return 'Auszahlung';
  }

  if (raw.includes('split') || combined.includes('aktiensplit') || combined.includes('stock split')) return 'Split';
  if (raw.includes('divid') || raw.includes('ausschüttung') || raw.includes('ausschuettung') || raw.includes('ertragsausschüttung')) return 'Dividende';
  if (raw.includes('zins') || raw.includes('interest') || raw.includes('coupon')) return 'Zinszahlung';
  if (raw.includes('stempel') || raw.includes('courtage') || raw.includes('depotgeb') || raw.includes('gebühr') || raw.includes('gebuehr') || raw.includes('kommission') || raw.includes('fee') || raw.includes('tax') || raw.includes('steuer') || raw.includes('quellensteuer') || raw.includes('spesen')) return 'Gebühr';
  if (raw.includes('verkauf') || raw === 'sell' || raw === 's' || raw.includes('sold') || raw.includes('vente') || raw.includes('invest_order_sell')) return 'Verkauf';
  if (raw.includes('kauf') || raw === 'buy' || raw === 'b' || raw.includes('bought') || raw.includes('achat') || raw.includes('sparplan') || raw.includes('savings') || raw.includes('invest_order_buy')) return 'Kauf';
  if (raw.includes('wertanpassung') || raw.includes('bewertung')) return 'Wertanpassung';
  if (raw.includes('auszahlung') || raw.includes('belastung') || raw.includes('lastschrift') || raw.includes('debit') || raw.includes('withdrawal') || raw.includes('payment') || raw.includes('bezahlung') || raw.includes('kartenzahlung')) return 'Auszahlung';
  if (raw.includes('einzahlung') || raw.includes('gutschrift') || raw.includes('credit') || raw.includes('deposit') || raw.includes('lohn') || raw.includes('gehalt') || raw.includes('salary')) return 'Einzahlung';

  if (presetId === 'degiro') {
    if (combined.includes('divid')) return 'Dividende';
    return amountNum < 0 ? 'Kauf' : 'Verkauf';
  }

  return amountNum < 0 ? 'Auszahlung' : 'Einzahlung';
};

const BrokerCsvPresets = {
  BROKER_PRESETS,
  detectBrokerPreset,
  applyPresetToRows,
  normalizeBrokerType
};

if (typeof window !== 'undefined') {
  window.FinBundleBrokerPresets = BrokerCsvPresets;
}

module.exports = BrokerCsvPresets;
