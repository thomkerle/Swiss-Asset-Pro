/**
 * @file ParqetCsvImport.jsx
 * @description Robuster Parqet.de CSV-Importer für FinBundle PRO RC14.
 * Unterstützt Semikolon- & Komma-Trennzeichen, RFC-4180 Anführungszeichen, UTF-8 BOM,
 * ISIN/WKN-Übernahme, FX-Kurse, Gebühren, Steuern/Quellensteuer sowie alle Parqet-Typen
 * (Buy, Sell, Dividend, TransferIn, TransferOut, Interest, Tax, Fee).
 */

const parseParqetNum = (val) => {
  if (val === null || val === undefined || val === '') return 0;
  let s = String(val).trim().replace(/^["']|["']$/g, '');
  if (!s) return 0;
  s = s.replace(/\s+/g, '');
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
};

const parseParqetDate = (dateStr) => {
  if (!dateStr) return (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();
  const s = String(dateStr).trim().replace(/^["']|["']$/g, '').split('T')[0].split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parts = s.split('.');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  const sl = s.split('/');
  if (sl.length === 3 && sl[2].length === 4) {
    return `${sl[2]}-${sl[1].padStart(2, '0')}-${sl[0].padStart(2, '0')}`;
  }
  return s;
};

const parseCsvRowsRfc = (text, delim) => {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQ = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQ) {
      if (ch === '"' && next === '"') { cell += '"'; i++; }
      else if (ch === '"') { inQ = false; }
      else { cell += ch; }
    } else {
      if (ch === '"') { inQ = true; }
      else if (ch === delim) { row.push(cell.trim()); cell = ''; }
      else if (ch === '\r' && next === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
      else { cell += ch; }
    }
  }
  if (row.length > 0 || cell.trim() !== '') {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c !== ''));
};

const importParqetCSV = (csvContent, t) => {
  if (!csvContent) return [];

  const firstLine = String(csvContent).replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '';
  const delim = (firstLine.match(/;/g) || []).length >= (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = parseCsvRowsRfc(csvContent, delim);
  if (rows.length < 2) return [];

  const header = rows[0];
  const colIdx = {};
  header.forEach((col, index) => {
    colIdx[String(col || '').trim().toLowerCase()] = index;
  });

  const assetsMap = {};

  for (let i = 1; i < rows.length; i++) {
    const columns = rows[i];
    const getValue = (...colNames) => {
      for (const name of colNames) {
        const idx = colIdx[name.toLowerCase()];
        if (idx !== undefined && columns[idx] !== undefined && columns[idx] !== '') {
          return String(columns[idx]).trim();
        }
      }
      return '';
    };

    const holdingName = getValue('holdingname', 'name');
    const holdingNickname = getValue('holdingnickname');
    const identifier = getValue('identifier', 'isin');
    const wkn = getValue('wkn');
    const assetTypeRaw = getValue('assettype').toLowerCase();
    const currency = (getValue('currency', 'originalcurrency') || 'EUR').toUpperCase().slice(0, 3);
    const csvType = getValue('type');
    const notes = getValue('notes', 'note');
    const brokerName = getValue('broker');

    const assetKey = identifier || holdingNickname || holdingName;
    if (!assetKey) continue;

    const resolvedName = holdingName || holdingNickname || identifier || (t ? t('parqetUnknownAsset') : 'Unbekanntes Asset');
    const isIsin = /^[A-Z]{2}[A-Z0-9]{10}$/i.test(identifier);

    if (!assetsMap[assetKey]) {
      let assetClass = 'stock';
      const lowerName = resolvedName.toLowerCase();
      const lowerNick = holdingNickname.toLowerCase();

      if (assetTypeRaw.includes('crypto') || lowerName.includes('bitcoin') || lowerName.includes('ethereum')) {
        assetClass = 'crypto';
      } else if (assetTypeRaw.includes('etf') || assetTypeRaw.includes('fund') || lowerName.includes('etf') || lowerName.includes('fund') || lowerName.includes('fonds') || lowerName.includes('ishares') || lowerName.includes('vanguard')) {
        assetClass = 'fund';
      } else if (assetTypeRaw.includes('cash') || lowerNick === 'axa - p' || lowerName.includes('sparkonto') || lowerName.includes('wallet') || lowerName.includes('verrechnungskonto') || lowerName.includes('cash')) {
        assetClass = 'cash';
      }

      assetsMap[assetKey] = {
        id: `ast_pq_${assetKey.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        name: resolvedName,
        type: 'asset',
        isin: isIsin ? identifier.toUpperCase() : '',
        wkn: wkn || '',
        currency,
        exchangeRate: 1.0,
        isLiquid: assetClass === 'cash',
        isArchived: false,
        assetClass,
        balances: [],
        bookings: []
      };
    }

    const currentAsset = assetsMap[assetKey];
    const typeNorm = csvType.toLowerCase();
    let bookingType = 'Einzahlung';
    let subCategory = 'Sonstiges';

    if (typeNorm === 'buy' || typeNorm === 'savingsplan') {
      bookingType = 'Kauf';
      subCategory = 'Investition';
    } else if (typeNorm === 'sell') {
      bookingType = 'Verkauf';
      subCategory = 'Teilverkauf';
    } else if (typeNorm === 'dividend') {
      bookingType = 'Dividende';
      subCategory = 'Ausschüttung';
    } else if (typeNorm === 'transferin' || typeNorm === 'deposit') {
      bookingType = 'Einzahlung';
      subCategory = resolvedName.toLowerCase().includes('lohn') ? 'Lohn' : 'Umbuchung Eingang';
    } else if (typeNorm === 'transferout' || typeNorm === 'withdrawal') {
      bookingType = 'Auszahlung';
      subCategory = 'Umbuchung Ausgang';
    } else if (typeNorm === 'interest') {
      bookingType = 'Zinszahlung';
      subCategory = 'Zinsen';
    } else if (typeNorm === 'fee' || typeNorm === 'tax') {
      bookingType = 'Gebühr';
      subCategory = typeNorm === 'tax' ? 'Quellen-/Verrechnungssteuer' : 'Transaktionsgebühr';
    }

    const rawAmt = Math.abs(parseParqetNum(getValue('amount')));
    const fxVal = parseParqetNum(getValue('fxrate'));
    const commentParts = [notes, brokerName ? `Broker: ${brokerName}` : ''].filter(Boolean);

    const bookingItem = {
      id: `bk_parqet_${i}_${Math.random().toString(36).slice(2, 7)}`,
      date: parseParqetDate(getValue('date', 'datetime')),
      type: bookingType,
      subCategory,
      comment: commentParts.join(' | '),
      amount: rawAmt,
      bookingExchangeRate: fxVal > 0 ? fxVal : 1
    };

    const shares = Math.abs(parseParqetNum(getValue('shares')));
    const price = Math.abs(parseParqetNum(getValue('price')));
    const fee = Math.abs(parseParqetNum(getValue('fee')));
    const tax = Math.abs(parseParqetNum(getValue('tax')));

    if (shares > 0) bookingItem.shares = shares;
    if (price > 0) {
      bookingItem.price = price;
      currentAsset.price = price;
    }
    if (fee > 0) {
      bookingItem.fees = fee;
      if (['Kauf', 'Verkauf'].includes(bookingType)) bookingItem.courtage = fee;
    }
    if (tax > 0) {
      bookingItem.taxes = tax;
      if (bookingType === 'Dividende') bookingItem.withholdingTax = tax;
    }

    currentAsset.bookings.push(bookingItem);
  }

  const cashAssets = [];
  const securityAssets = [];

  Object.values(assetsMap).forEach(asset => {
    asset.bookings.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (asset.assetClass === 'cash') cashAssets.push(asset);
    else securityAssets.push(asset);
  });

  const categories = [];
  if (cashAssets.length > 0) {
    categories.push({
      id: `cat_parqet_cash_${Date.now()}`,
      name: (t && t('parqetCatCash') !== 'parqetCatCash') ? t('parqetCatCash') : 'Parqet Konten & Liquidität',
      type: 'category',
      isArchived: false,
      children: cashAssets
    });
  }
  if (securityAssets.length > 0) {
    categories.push({
      id: `cat_parqet_sec_${Date.now()}`,
      name: (t && t('parqetCatSecurities') !== 'parqetCatSecurities') ? t('parqetCatSecurities') : 'Parqet Depot & Wertpapiere',
      type: 'category',
      isArchived: false,
      children: securityAssets
    });
  }

  if (categories.length === 0) return [];

  return [
    {
      id: `bank_parqet_${Date.now()}`,
      name: (t && t('parqetBankName') !== 'parqetBankName') ? t('parqetBankName') : 'Parqet.de Import-Depot',
      type: 'bank',
      isArchived: false,
      children: categories
    }
  ];
};

module.exports = {
  importParqetCSV
};
