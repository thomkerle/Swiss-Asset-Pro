/**
 * @file FinBundleWriteEngine.js
 * @description Transaktionssichere Schreib-API für FinBundle Pro.
 * Unterstützt gezieltes Konto-Matching über Bank- und Kontonamen sowie Valuta-Buchungen.
 */

const resolveDataEngine = () => {
  if (typeof window !== 'undefined' && window.DataEngine) return window.DataEngine;
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k.includes('DataEngine'));
    if (foundKey) {
      const exp = window.__FinSPAModules[foundKey].exports;
      return exp?.default || exp || {};
    }
  }
  if (typeof window !== 'undefined' && typeof window.require === 'function') {
    try { return window.require('DataEngine.jsx'); } catch (e) {}
  }
  try { return require('../data/DataEngine.jsx'); } catch (e) {}
  try { return require('./data/DataEngine.jsx'); } catch (e) {}
  return {};
};

const DataEngine = resolveDataEngine();
const { 
  generateId = () => Math.random().toString(36).substr(2, 9), 
  getAllAssets = (banks) => [] 
} = DataEngine;

class FinBundleWriteEngine {
  constructor(data, updateTreeDataCallback) {
    this.data = data || { banks: [] };
    this.updateTreeData = updateTreeDataCallback;
  }

  // Findet ein Konto präzise – priorisiert über den übergebenen Banknamen
  findAssetByNameOrId(accountQuery, bankQuery) {
    if (!accountQuery && !bankQuery) return null;
    const banks = this.data.banks || [];
    const accLower = String(accountQuery || '').toLowerCase().trim();
    const bankLower = String(bankQuery || '').toLowerCase().trim();

    // 1. Wenn Bankname angegeben ist: gezielt in dieser aktiven Bank suchen
    if (bankLower) {
      const activeBanks = banks.filter(b => b && !b.isArchived);
      const targetBank = activeBanks.find(b =>
        (b.name || '').toLowerCase() === bankLower ||
        (b.name || '').toLowerCase().includes(bankLower)
      );

      if (targetBank) {
        const bankAssets = [];
        const traverse = (node) => {
          if (!node || node.isArchived || node.isWatchlist) return;
          if (node.type === 'asset') bankAssets.push(node);
          if (node.children) node.children.forEach(traverse);
        };
        (targetBank.children || []).forEach(traverse);

        // Treffer in der Zielbank nach exaktem oder Teil-Namen
        const matchInBank = bankAssets.find(a => (a.name || '').toLowerCase() === accLower) ||
                            bankAssets.find(a => (a.name || '').toLowerCase().includes(accLower));
        if (matchInBank) return matchInBank;

        // Falls Konto nicht genannt, aber Zielbank gefunden: erstes Standardkonto der Bank nehmen
        if (!accLower && bankAssets.length > 0) return bankAssets[0];
      }
    }

    // 2. Globales Matching über alle aktiven Konten (exkl. Watchlist & Archiv)
    const all = (getAllAssets(banks) || []).filter(a => a && !a.isArchived && !a.isWatchlist);

    // ID-Treffer
    let match = all.find(a => a.id === accountQuery);
    if (match) return match;

    // Exakter Name
    match = all.find(a => (a.name || '').toLowerCase() === accLower);
    if (match) return match;

    // Name enthält Suchbegriff (z. B. 'Hauptkonto' -> 'UBS Hauptkonto CHF')
    match = all.find(a => (a.name || '').toLowerCase().includes(accLower));
    if (match) return match;

    // Kreditkarten-Fallback
    if (accLower.includes('kredit') || accLower.includes('karte') || accLower.includes('visa') || accLower.includes('mastercard')) {
      match = all.find(a => a.assetClass === 'credit_card' || (a.name || '').toLowerCase().includes('kredit'));
      if (match) return match;
    }

    return null;
  }

  /**
   * Bucht eine Einzeltransaktion mit Valuta, Kategorie, Buchungstext und automatischer
   * Umrechnung zwischen App-Basiswährung und Fremdwährung (RC8)
   */
  bookTransaction({ bankName, assetIdOrName, amount, type = 'Auszahlung', category = 'Sonstiges', comment = '', date, inputCurrency = null, shares = undefined, price = undefined, exchangeRate = null }) {
    const asset = this.findAssetByNameOrId(assetIdOrName, bankName);
    if (!asset) {
      throw new Error(`Konto "${assetIdOrName || 'Standard'}" ${bankName ? `bei ${bankName}` : ''} konnte in FinBundle Pro nicht gefunden werden.`);
    }

    const baseCur = String(this.data?.settings?.baseCurrency || 'CHF').trim().toUpperCase();
    const assetCur = String(asset.currency || baseCur).trim().toUpperCase();
    const fxRate = parseFloat(String(exchangeRate || asset.exchangeRate || 1).replace(',', '.')) || 1;

    // Valuta-Datum absichern (Fallback auf Heute lokal)
    let bookingDate = date;
    if (!bookingDate || !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
      const d = new Date();
      bookingDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    const cleanComment = comment ? String(comment).trim() : '';
    let finalAmount = Math.abs(Number(amount || 0));
    let finalPrice = price !== undefined && price !== null && price !== '' ? Number(price) : undefined;
    let enteredCurrency = 'asset';

    // Automatische Umrechnung App-Währung -> Asset-Fremdwährung
    const normInputCur = inputCurrency ? String(inputCurrency).trim().toUpperCase() : null;
    if (normInputCur && normInputCur !== assetCur && normInputCur === baseCur && fxRate > 0) {
      finalAmount = Number((finalAmount / fxRate).toFixed(2));
      if (finalPrice !== undefined) finalPrice = Number((finalPrice / fxRate).toFixed(4));
      enteredCurrency = 'base';
    }

    const newBooking = {
      id: generateId(),
      date: bookingDate,
      type: type,
      subCategory: category,
      amount: finalAmount,
      shares: shares !== undefined && shares !== null && shares !== '' ? Number(shares) : undefined,
      price: finalPrice,
      comment: cleanComment,
      bookingExchangeRate: assetCur !== baseCur ? fxRate : 1,
      enteredCurrency,
      _timestamp: Date.now()
    };

    const updateRecursive = (nodes) => nodes.map(n => {
      let copy = { ...n };
      if (n.id === asset.id) {
        copy.bookings = [newBooking, ...(copy.bookings || [])];
      }
      if (n.children) copy.children = updateRecursive(n.children);
      return copy;
    });

    const newBanks = updateRecursive(this.data.banks || []);
    this.updateTreeData({ banks: newBanks });

    const fxNote = enteredCurrency === 'base' ? ` (umgerechnet aus ${Number(amount || 0).toFixed(2)} ${baseCur} @ ${fxRate})` : '';
    return {
      success: true,
      booking: newBooking,
      assetName: asset.name,
      message: `${type} von ${newBooking.amount.toFixed(2)} ${assetCur}${fxNote} auf "${asset.name}" (Valuta: ${bookingDate}, Text: "${cleanComment || category}") erfolgreich verbucht.`
    };
  }

  /**
   * RC8: Verbucht einen Aktiensplit (Alt : Neu) auf einem Wertpapier
   */
  bookStockSplit({ bankName, assetIdOrName, splitFrom = 1, splitTo = 2, date, comment = '' }) {
    const asset = this.findAssetByNameOrId(assetIdOrName, bankName);
    if (!asset) {
      throw new Error(`Wertpapier "${assetIdOrName || 'Unbekannt'}" ${bankName ? `bei ${bankName}` : ''} konnte nicht gefunden werden.`);
    }

    let bookingDate = date;
    if (!bookingDate || !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
      const d = new Date();
      bookingDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    const sFrom = Math.max(0.0001, Number(splitFrom) || 1);
    const sTo = Math.max(0.0001, Number(splitTo) || 1);
    const sRatio = Number((sTo / sFrom).toFixed(6));

    const splitBooking = {
      id: generateId(),
      date: bookingDate,
      type: 'Split',
      subCategory: sRatio >= 1 ? 'Aktiensplit' : 'Reverse-Split',
      amount: 0,
      splitFrom: sFrom,
      splitTo: sTo,
      splitRatio: sRatio,
      comment: comment ? String(comment).trim() : `Split ${sFrom}:${sTo}`,
      bookingExchangeRate: 1,
      _timestamp: Date.now()
    };

    const updateRecursive = (nodes) => nodes.map(n => {
      let copy = { ...n };
      if (n.id === asset.id) {
        if (Number(copy.price) > 0 && sRatio > 0) {
          copy.price = Number((Number(copy.price) / sRatio).toFixed(4));
        }
        copy.bookings = [splitBooking, ...(copy.bookings || [])];
      }
      if (n.children) copy.children = updateRecursive(n.children);
      return copy;
    });

    const newBanks = updateRecursive(this.data.banks || []);
    this.updateTreeData({ banks: newBanks });

    return {
      success: true,
      booking: splitBooking,
      assetName: asset.name,
      message: `Aktiensplit ${sFrom}:${sTo} (×${sRatio.toFixed(4)}) auf "${asset.name}" per ${bookingDate} erfolgreich verbucht.`
    };
  }

  /**
   * Bucht mehrere Transaktionen (Sammelabrechnung)
   */
  bookBatchTransactions(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Keine Buchungsposten übergeben.');
    }

    const results = [];
    let updatedBanks = JSON.parse(JSON.stringify(this.data.banks || []));

    items.forEach(item => {
      let targetAsset = this.findAssetByNameOrId(item.accountName, item.bankName);
      if (!targetAsset) {
        const all = (getAllAssets(updatedBanks) || []).filter(a => a && !a.isArchived && !a.isWatchlist);
        targetAsset = all.find(a => a.assetClass === 'credit_card') || all[0];
      }

      if (targetAsset) {
        let bDate = item.date;
        if (!bDate || !/^\d{4}-\d{2}-\d{2}$/.test(bDate)) {
          const dNow = new Date();
          bDate = `${dNow.getFullYear()}-${String(dNow.getMonth() + 1).padStart(2, '0')}-${String(dNow.getDate()).padStart(2, '0')}`;
        }

        const baseCur = String(this.data?.settings?.baseCurrency || 'CHF').trim().toUpperCase();
        const assetCur = String(targetAsset.currency || baseCur).trim().toUpperCase();
        const fxRate = parseFloat(String(targetAsset.exchangeRate || 1).replace(',', '.')) || 1;
        let finalAmt = Math.abs(Number(item.amount || 0));
        let enteredCurrency = 'asset';
        const normInCur = item.inputCurrency ? String(item.inputCurrency).trim().toUpperCase() : null;
        if (normInCur && normInCur !== assetCur && normInCur === baseCur && fxRate > 0) {
          finalAmt = Number((finalAmt / fxRate).toFixed(2));
          enteredCurrency = 'base';
        }

        const newBooking = {
          id: generateId(),
          date: bDate,
          type: item.type || 'Auszahlung',
          subCategory: item.category || 'Sonstiges',
          amount: finalAmt,
          comment: item.bookingText || item.description || '',
          bookingExchangeRate: assetCur !== baseCur ? fxRate : 1,
          enteredCurrency,
          _timestamp: Date.now()
        };

        const inject = (nodes) => nodes.map(n => {
          let copy = { ...n };
          if (n.id === targetAsset.id) {
            copy.bookings = [newBooking, ...(copy.bookings || [])];
          }
          if (n.children) copy.children = inject(n.children);
          return copy;
        });

        updatedBanks = inject(updatedBanks);
        results.push(`${newBooking.amount.toFixed(2)} ${assetCur} [${newBooking.subCategory}] (${newBooking.comment || 'Kein Text'}) -> "${targetAsset.name}" [${bDate}]`);
      }
    });

    this.updateTreeData({ banks: updatedBanks });

    return {
      success: true,
      count: results.length,
      message: `${results.length} Buchungen verbucht:\n• ${results.join('\n• ')}`
    };
  }

  /**
   * Begleichung der Kreditkartenrechnung (unterstützt cardIdOrName & cardName + FX-Umrechnung)
   */
  settleCreditCardBill({ fromBankNameOrId, cardIdOrName, cardName, amount, date }) {
    const bankAsset = this.findAssetByNameOrId(fromBankNameOrId);
    const resolvedCardQuery = cardIdOrName || cardName || 'kreditkarte';
    const cardAsset = this.findAssetByNameOrId(resolvedCardQuery);

    if (!bankAsset || !cardAsset) {
      throw new Error('Bankkonto oder Kreditkartenkonto für den Ausgleich wurde nicht gefunden.');
    }

    const d = new Date();
    const todayLocal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const bookingDate = (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) ? date : todayLocal;
    const parsedAmount = Math.abs(Number(amount));
    const baseCur = String(this.data?.settings?.baseCurrency || 'CHF').trim().toUpperCase();
    const bankCur = String(bankAsset.currency || baseCur).trim().toUpperCase();
    const cardCur = String(cardAsset.currency || baseCur).trim().toUpperCase();
    const bankRate = bankCur !== baseCur ? (parseFloat(String(bankAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;
    const cardRate = cardCur !== baseCur ? (parseFloat(String(cardAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;
    // Betrag gilt in Kartenwährung; bei abweichender Bankwährung sauber über Basiswährung umrechnen
    const amountInBase = parsedAmount * cardRate;
    const bankAmount = bankCur === cardCur ? parsedAmount : Number((amountInBase / (bankRate || 1)).toFixed(2));

    const bankOutBooking = {
      id: generateId(),
      date: bookingDate,
      type: 'Auszahlung',
      subCategory: 'Umbuchung Ausgang',
      comment: `Ausgleich Kreditkarte: ${cardAsset.name}`,
      amount: bankAmount,
      bookingExchangeRate: bankCur !== baseCur ? bankRate : 1,
      _timestamp: Date.now()
    };

    const cardInBooking = {
      id: generateId(),
      date: bookingDate,
      type: 'Einzahlung',
      subCategory: 'Umbuchung Eingang',
      comment: `Monatsabrechnung via ${bankAsset.name}`,
      amount: parsedAmount,
      bookingExchangeRate: cardCur !== baseCur ? cardRate : 1,
      _timestamp: Date.now()
    };

    const updateRecursive = (nodes) => nodes.map(n => {
      let copy = { ...n };
      if (n.id === bankAsset.id) copy.bookings = [bankOutBooking, ...(copy.bookings || [])];
      if (n.id === cardAsset.id) copy.bookings = [cardInBooking, ...(copy.bookings || [])];
      if (n.children) copy.children = updateRecursive(n.children);
      return copy;
    });

    const newBanks = updateRecursive(this.data.banks || []);
    this.updateTreeData({ banks: newBanks });

    return {
      success: true,
      amount: parsedAmount,
      message: `Kreditkartenabrechnung von ${parsedAmount.toFixed(2)} ${cardAsset.currency || baseCur} beglichen (${bankAsset.name} -> ${cardAsset.name}).`
    };
  }
}

if (typeof window !== 'undefined') {
  window.FinBundleWriteEngine = FinBundleWriteEngine;
}

module.exports = FinBundleWriteEngine;