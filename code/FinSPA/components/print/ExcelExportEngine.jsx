/**
 * @file ExcelExportEngine.jsx
 * @description FinBundle Pro Excel-Export-Engine (RC8 / 2027-ready):
 * - Dynamische Basiswährung & 4-Sprachen-Locale (DE/EN/FR/IT)
 * - Zeitzonensicheres lokales Datum & kollisionsfreie Excel-Blattnamen
 * - Korrekte Behandlung von credit_card, Split, _isAutoValuation & DataEngine.getInvestedCapitalAtDate
 * - Säule-3a-Check (2027 BSV/ESTV: CHF 7'373 Angestellt / 20% bis CHF 36'864 Selbstständig)
 * - Eigenes Budget-Arbeitsblatt (Einnahmen, Ausgaben, Abos, 50/30/20 & Netto-Puffer)
 * - Korrektes Freeze-Pane direkt unter dem Buchungs-Tabellenkopf je Bankblatt
 */

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getActiveLang = (data) => {
  const raw = (typeof window !== 'undefined' && (window.__finbundleLang || window.__finspaLang)) || data?.settings?.language || 'de';
  const l = String(raw).toLowerCase().slice(0, 2);
  return ['de', 'en', 'fr', 'it'].includes(l) ? l : 'de';
};

const getActiveLocale = (data) => {
  return ({ de: 'de-CH', en: 'en-US', fr: 'fr-CH', it: 'it-CH' }[getActiveLang(data)] || 'de-CH');
};

const getBsvPillar3aLimit = (year, settings = {}) => {
  const y = Number(year) || new Date().getFullYear();
  const bounds = y >= 2027 ? { small: 7373, large: 36864 }
    : (y >= 2025 ? { small: 7258, large: 36288 }
    : (y >= 2023 ? { small: 7056, large: 35280 }
    : { small: 6883, large: 34416 }));

  const yrOverride = Number(settings?.pillar3aLimits?.[y]);
  if (yrOverride > 0) return yrOverride;
  const customOverride = Number(settings?.pillar3aMaxLimit);
  if (customOverride > 0) return customOverride;

  if (settings?.employmentStatus === 'self_employed' || settings?.employmentStatus === 'self_employed_no_pk') {
    const inc = Number(settings?.annualNetIncome || 0);
    if (inc > 0) return Math.min(Math.round(inc * 0.20), bounds.large);
    return bounds.large;
  }
  return bounds.small;
};

const makeUniqueSheetName = (rawName, usedNames) => {
  let base = String(rawName || 'Bank')
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/^'+|'+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) base = 'Bank';
  if (base.toLowerCase() === 'dashboard' || base.toLowerCase() === 'budget') {
    base = `${base} Konto`;
  }
  let candidate = base.substring(0, 31).trim();
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter++})`;
    candidate = base.substring(0, 31 - suffix.length).trim() + suffix;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
};

const getMonthlyBudgetAmt = (item) => {
  const amt = Number(item?.amount || 0);
  const f = String(item?.frequency || 'monthly').toLowerCase();
  if (f === 'yearly' || f === 'jährlich') return amt / 12;
  if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return amt / 6;
  if (f === 'quarterly' || f === 'vierteljährlich') return amt / 3;
  if (f === 'weekly' || f === 'wöchentlich') return (amt * 52) / 12;
  if (f === 'bi-weekly' || f === 'zweiwöchentlich') return (amt * 26) / 12;
  return amt;
};

const ExcelExportEngine = {
  /**
   * Generiert das FinBundle Pro-Logo on-the-fly als Base64 Bild
   */
  generateLogoBase64: () => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 200; canvas.height = 200;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 200, 200);

    ctx.beginPath(); ctx.arc(100, 100, 88, 0, 2 * Math.PI);
    ctx.lineWidth = 10; ctx.strokeStyle = '#2563eb'; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(56, 124); ctx.lineTo(84, 144); ctx.lineTo(136, 84);
    ctx.lineWidth = 12; ctx.strokeStyle = '#10b981'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(108, 84); ctx.lineTo(136, 84); ctx.lineTo(136, 112);
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(72, 64, 14, 14, 4) : ctx.fillRect(72, 64, 14, 14); ctx.fill();
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(104, 44, 14, 14, 4) : ctx.fillRect(104, 44, 14, 14); ctx.fill();

    return canvas.toDataURL('image/png');
  },

  exportPortfolio: async (data, DataEngine, t) => {
    const getText = (key, fallback) => (typeof t === 'function' && t(key) && t(key) !== key ? t(key) : fallback);

    const { getAssetValueAtDate, getAssetRawValueAtDate, getInvestedCapitalAtDate, getAllAssets, getBookingFlow } = DataEngine || {};
    const todayStr = getLocalTodayStr();
    const currentYear = new Date().getFullYear();
    const locale = getActiveLocale(data);
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const allAssets = (typeof getAllAssets === 'function' ? getAllAssets(data?.banks || []) : []).filter(a => a && !a.isArchived && !a.isWatchlist);

    if (typeof window !== 'undefined' && !window.ExcelJS) {
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.3.0/exceljs.min.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('ExcelJS konnte nicht via CDN geladen werden.'));
          document.head.appendChild(script);
        });
      } catch (e) {
        throw new Error(getText('errExcelOnlineRequired', 'ExcelJS konnte nicht geladen werden. Bitte Internetverbindung prüfen.'));
      }
    }

    const ExcelJS = window.ExcelJS;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'FinBundle Pro';
    workbook.created = new Date();

    const primaryBlue = '2563EB';
    const emeraldGreen = '10B981';
    const purpleHex = '8B5CF6';
    const amberHex = 'D97706';
    const headerGray = '334155';
    const textDark = '1E293B';

    const mapAssetClass = (key) => {
      const map = {
        'cash': getText('exclCatCash', 'Giro- & Sparkonten'),
        'credit_card': getText('exclCatCreditCard', 'Kreditkarten'),
        'stock': getText('exclCatStock', 'Aktien & ETFs'),
        'crypto': getText('exclCatCrypto', 'Kryptowährungen'),
        'fund': getText('exclCatFund', 'Anlagefonds'),
        'managed_fund': getText('acManagedFund', 'Verwaltetes Vermögen'),
        'pension_cash': getText('exclCatPensionCash', 'Pensionskasse (Cash)'),
        'pension_fund': getText('exclCatPensionFund', 'Pensionskasse (Wertschriften)'),
        'pension_3a_cash': getText('exclCatPension3aCash', 'Säule 3a (Cash)'),
        'pension_3a_fund': getText('exclCatPension3aFund', 'Säule 3a (Wertschriften)'),
        'pension_3a_managed': getText('acPension3aManaged', '3a Fonds (Gesamtwert)'),
        'realestate': getText('exclCatRealEstate', 'Immobilien'),
        'mortgage': getText('exclCatMortgage', 'Hypothek (Schuld)')
      };
      return map[key?.toLowerCase()] || key?.toUpperCase() || getText('exclCatOther', 'SONSTIGE');
    };

    // =========================================================================
    // 1. DATEN-ANALYSE (RC8 + 2027: credit_card, Split, _isAutoValuation, 3a)
    // =========================================================================
    let portfolioTotal = 0;
    let portfolioInvestedTotal = 0;
    let pillar3aYtdDeposits = 0;

    const bankData = [];
    const assetClassTotals = {};
    const performanceTotals = {};
    const liquidityTotals = { cash: 0, market: 0, tied: 0, illiquid: 0, debt: 0 };
    const allAssetsList = [];
    const usedSheetNames = new Set(['dashboard', 'budget']);
    const bankSheetNameMap = {};

    (data?.banks || []).forEach(bank => {
      if (!bank || bank.isArchived) return;
      const sheetName = makeUniqueSheetName(bank.name, usedSheetNames);
      bankSheetNameMap[bank.id] = sheetName;

      let bankTotalValue = 0;
      const processAssetsForTotal = (nodes) => {
        (nodes || []).forEach(node => {
          if (!node || node.isArchived || node.isWatchlist) return;
          if (node.type === 'asset') {
            const val = typeof getAssetValueAtDate === 'function' ? getAssetValueAtDate(node, todayStr, allAssets, baseCurrency) : 0;
            bankTotalValue += val;

            const aClass = mapAssetClass(node.assetClass);
            assetClassTotals[aClass] = (assetClassTotals[aClass] || 0) + val;

            const rawClass = (node.assetClass || '').toLowerCase();
            if (rawClass === 'cash') {
              liquidityTotals.cash += val;
            } else if (rawClass === 'credit_card') {
              if (val < 0) liquidityTotals.debt += val;
              else liquidityTotals.cash += val;
            } else if (['stock', 'fund', 'crypto', 'managed_fund'].includes(rawClass)) {
              liquidityTotals.market += val;
            } else if (rawClass.includes('pension')) {
              liquidityTotals.tied += val;
            } else if (rawClass === 'mortgage' || val < 0) {
              liquidityTotals.debt += val;
            } else {
              liquidityTotals.illiquid += val;
            }

            // 3a Neugeld YTD (exkl. Split, _isAutoValuation & Zinsen/Umbuchungen)
            if (['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'].includes(rawClass)) {
              const yearPrefix = `${currentYear}-`;
              const isForeign = node.currency && node.currency !== baseCurrency;
              (node.bookings || []).forEach(bk => {
                if (bk._isAutoValuation || !bk.date || !bk.date.startsWith(yearPrefix)) return;
                if (bk.type === 'Split' || bk.type === 'Wertanpassung') return;
                const sub = String(bk.subCategory || bk.category || '').toLowerCase();
                const cmt = String(bk.comment || '').toLowerCase();
                if (sub.includes('zins') || sub.includes('dividende') || sub.includes('umbuchung') || sub.includes('transfer') || sub.includes('übertrag')) return;
                const isDep = bk.type === 'Einzahlung' || (bk.type === 'Kauf' && (sub.includes('direkteinzahlung') || sub.includes('neugeld') || sub.includes('einzahlung') || sub.includes('nachzahlung') || cmt.includes('#neugeld') || cmt.includes('#nachzahlung')));
                if (isDep) {
                  const rate = isForeign ? (parseFloat(String(bk.bookingExchangeRate || node.exchangeRate || 1).replace(',', '.')) || 1) : 1;
                  pillar3aYtdDeposits += Math.abs(Number(bk.amount || 0)) * rate;
                }
              });
            }

            // Investiertes Kapital über DataEngine (oder sauberer Fallback ohne _isAutoValuation & Split)
            let finalInvested = val;
            if (typeof getInvestedCapitalAtDate === 'function') {
              finalInvested = getInvestedCapitalAtDate(node, todayStr, allAssets, baseCurrency);
            } else if (node.bookings && node.bookings.length > 0) {
              let inv = 0;
              const isForeign = node.currency && node.currency !== baseCurrency;
              node.bookings.forEach(b => {
                if (b._isAutoValuation || b.type === 'Split') return;
                const bRate = isForeign ? (parseFloat(String(b.bookingExchangeRate || node.exchangeRate || 1).replace(',', '.')) || 1) : 1;
                const amtBase = Number(b.amount || 0) * bRate;
                if (['Einzahlung', 'Kauf'].includes(b.type)) inv += amtBase;
                else if (['Auszahlung', 'Verkauf'].includes(b.type)) inv -= amtBase;
              });
              finalInvested = inv;
            } else if (node.balances && node.balances.length > 0) {
              const sortedBals = [...node.balances].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
              const isForeign = node.currency && node.currency !== baseCurrency;
              const bRate = isForeign ? (parseFloat(String(node.exchangeRate || 1).replace(',', '.')) || 1) : 1;
              finalInvested = Number(sortedBals[0].amount || 0) * bRate;
            }

            if (!performanceTotals[aClass]) performanceTotals[aClass] = { invested: 0, current: 0 };
            performanceTotals[aClass].invested += finalInvested;
            performanceTotals[aClass].current += val;
            portfolioInvestedTotal += finalInvested;

            allAssetsList.push({ name: node.name, bankName: bank.name, value: val });
          }
          if (node.children) processAssetsForTotal(node.children);
        });
      };
      processAssetsForTotal(bank.children || []);
      portfolioTotal += bankTotalValue;
      bankData.push({ bank, bankTotalValue, sheetName });
    });

    const top5Assets = allAssetsList.filter(a => a.value > 0).sort((a, b) => b.value - a.value).slice(0, 5);
    const max3aLimitYear = getBsvPillar3aLimit(currentYear, data?.settings);
    const remaining3aYear = Math.max(0, max3aLimitYear - pillar3aYtdDeposits);
    const empStatusLabel = (data?.settings?.employmentStatus === 'self_employed' || data?.settings?.employmentStatus === 'self_employed_no_pk')
      ? getText('labelSelfEmployedShort', 'Selbstständig (ohne PK)')
      : getText('labelEmployedShort', 'Angestellt (mit PK)');

    // =========================================================================
    // 2. HAUPT-DASHBOARD AUFBAUEN
    // =========================================================================
    const wsDashboard = workbook.addWorksheet('Dashboard', { views: [{ showGridLines: false }] });

    wsDashboard.columns = [
      { header: '', key: 'padding', width: 3 },
      { header: '', key: 'name', width: 34 },
      { header: '', key: 'value', width: 22, style: { numFmt: `#,##0.00 "${baseCurrency}"` } },
      { header: '', key: 'percent', width: 16, style: { numFmt: '0.00%' } },
      { header: '', key: 'action', width: 18 },
      { header: '', key: 'pad2', width: 4 },
      { header: '', key: 'name2', width: 34 },
      { header: '', key: 'val2', width: 22, style: { numFmt: `#,##0.00 "${baseCurrency}"` } },
      { header: '', key: 'perc2', width: 16, style: { numFmt: '0.00%' } }
    ];

    const logoBase64 = ExcelExportEngine.generateLogoBase64();
    if (logoBase64) {
      const logoId = workbook.addImage({ base64: logoBase64, extension: 'png' });
      wsDashboard.addImage(logoId, { tl: { col: 1, row: 1 }, ext: { width: 90, height: 90 } });
    }

    wsDashboard.getCell('C2').value = data?.settings?.pdfCompanyName || 'FinBundle Pro';
    wsDashboard.getCell('C2').font = { size: 22, bold: true, color: { argb: primaryBlue } };
    wsDashboard.getCell('C3').value = getText('exclTitle', 'Portfolio Übersicht & Analyse');
    wsDashboard.getCell('C3').font = { size: 13, italic: true, color: { argb: '64748B' } };

    wsDashboard.getCell('C5').value = getText('exclDate', 'Stichtag:');
    wsDashboard.getCell('D5').value = (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(new Date(), data?.settings || {}) : new Date().toLocaleDateString(locale);
    wsDashboard.getCell('C6').value = getText('exclOwner', 'Inhaber:');
    wsDashboard.getCell('D6').value = data?.settings?.userName || getText('exclDefaultUser', 'Portfolio Inhaber');
    ['C5', 'C6'].forEach(c => { wsDashboard.getCell(c).font = { bold: true, color: { argb: '94A3B8' } }; });

    // Säule 3a Status-Box oben rechts (2027-fähig!)
    wsDashboard.getCell('G2').value = `${getText('labelPillar3aShort', 'SÄULE 3A')} ${currentYear} (${empStatusLabel})`;
    wsDashboard.getCell('G2').font = { size: 10, bold: true, color: { argb: emeraldGreen } };
    wsDashboard.getCell('G3').value = getText('label3aPaidYtd', 'Eingezahlt YTD:');
    wsDashboard.getCell('H3').value = pillar3aYtdDeposits;
    wsDashboard.getCell('I3').value = max3aLimitYear > 0 ? Math.min(1, pillar3aYtdDeposits / max3aLimitYear) : 0;
    wsDashboard.getCell('G4').value = getText('label3aLegalMax', 'Gesetzliches Maximum:');
    wsDashboard.getCell('H4').value = max3aLimitYear;
    wsDashboard.getCell('G5').value = getText('label3aRemaining', 'Verbleibender Spielraum:');
    wsDashboard.getCell('H5').value = remaining3aYear;
    ['G3', 'G4', 'G5'].forEach(c => { wsDashboard.getCell(c).font = { size: 10, color: { argb: '64748B' }, bold: true }; });
    ['H3', 'H4', 'H5'].forEach(c => {
      wsDashboard.getCell(c).font = { size: 10, color: { argb: textDark }, bold: true };
      wsDashboard.getCell(c).numFmt = `#,##0.00 "${baseCurrency}"`;
    });
    wsDashboard.getCell('I3').font = { size: 10, color: { argb: emeraldGreen }, bold: true };

    let leftRow = 9;
    let rightRow = 9;

    // --- LINKE SEITE: TABELLE 1 (BANKEN) ---
    wsDashboard.getCell(`B${leftRow}`).value = getText('exclWealthByInst', 'VERMÖGEN NACH INSTITUT');
    wsDashboard.getCell(`B${leftRow}`).font = { size: 12, bold: true, color: { argb: primaryBlue } };
    leftRow++;

    const headerRowBank = wsDashboard.getRow(leftRow);
    headerRowBank.values = ['', getText('exclInstitution', 'Institut'), `${getText('exclValue', 'Wert')} (${baseCurrency})`, getText('exclShare', 'Anteil'), getText('exclDetailView', 'Detailansicht')];
    headerRowBank.font = { bold: true, color: { argb: 'FFFFFF' } };
    for (let i = 2; i <= 5; i++) headerRowBank.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };
    leftRow++;

    const bankStartRow = leftRow;
    bankData.forEach(bd => {
      const share = portfolioTotal !== 0 ? (bd.bankTotalValue / portfolioTotal) : 0;
      const row = wsDashboard.getRow(leftRow);
      row.getCell('name').value = bd.bank.name;
      row.getCell('value').value = bd.bankTotalValue;
      row.getCell('percent').value = share;
      row.getCell('action').value = { text: getText('exclOpenBank', 'Bank öffnen ->'), hyperlink: `#'${bd.sheetName}'!A1` };

      row.getCell('name').font = { color: { argb: textDark } };
      row.getCell('value').font = { color: { argb: textDark } };
      row.getCell('percent').font = { color: { argb: textDark } };
      row.getCell('action').font = { color: { argb: '0563C1' }, underline: true };

      for (let i = 2; i <= 5; i++) row.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
      leftRow++;
    });

    const bankEndRow = leftRow - 1;
    if (bankData.length > 0) {
      wsDashboard.addConditionalFormatting({
        ref: `D${bankStartRow}:D${bankEndRow}`,
        rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: `FF${primaryBlue}` } }]
      });
    }

    const totalRow = wsDashboard.getRow(leftRow);
    totalRow.getCell('name').value = getText('exclPortfolioTotal', 'PORTFOLIO TOTAL');
    totalRow.getCell('value').value = bankData.length > 0
      ? { formula: `SUM(C${bankStartRow}:C${bankEndRow})`, result: portfolioTotal }
      : portfolioTotal;
    totalRow.font = { bold: true, size: 12, color: { argb: textDark } };
    totalRow.getCell('value').border = { top: { style: 'thin', color: { argb: '000000' } }, bottom: { style: 'double', color: { argb: '000000' } } };
    leftRow += 3;

    // --- LINKE SEITE: TABELLE 2 (ANLAGEKLASSEN) ---
    wsDashboard.getCell(`B${leftRow}`).value = getText('exclAssetAlloc', 'ASSET ALLOKATION (KLASSEN)');
    wsDashboard.getCell(`B${leftRow}`).font = { size: 12, bold: true, color: { argb: emeraldGreen } };
    leftRow++;

    const headerRowClass = wsDashboard.getRow(leftRow);
    headerRowClass.getCell('name').value = getText('exclAssetClass', 'Anlageklasse');
    headerRowClass.getCell('value').value = `${getText('exclValue', 'Wert')} (${baseCurrency})`;
    headerRowClass.getCell('percent').value = getText('exclShare', 'Anteil');
    headerRowClass.font = { bold: true, color: { argb: 'FFFFFF' } };
    for (let i = 2; i <= 4; i++) headerRowClass.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };
    leftRow++;

    const classStartRow = leftRow;
    Object.keys(assetClassTotals).sort((a, b) => assetClassTotals[b] - assetClassTotals[a]).forEach(aClass => {
      const val = assetClassTotals[aClass];
      const share = portfolioTotal !== 0 ? (val / portfolioTotal) : 0;

      const row = wsDashboard.getRow(leftRow);
      row.getCell('name').value = aClass;
      row.getCell('value').value = val;
      row.getCell('percent').value = share;

      row.getCell('name').font = { color: { argb: textDark } };
      row.getCell('value').font = { color: { argb: textDark } };
      row.getCell('percent').font = { color: { argb: textDark } };

      for (let i = 2; i <= 4; i++) row.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
      leftRow++;
    });

    if (Object.keys(assetClassTotals).length > 0) {
      wsDashboard.addConditionalFormatting({
        ref: `D${classStartRow}:D${leftRow - 1}`,
        rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: `FF${emeraldGreen}` } }]
      });
    }

    // --- RECHTE SEITE: TOP 5 ---
    wsDashboard.getCell(`G${rightRow}`).value = getText('exclTop5', 'TOP 5 POSITIONEN');
    wsDashboard.getCell(`G${rightRow}`).font = { size: 12, bold: true, color: { argb: amberHex } };
    rightRow++;

    const headerRowTop = wsDashboard.getRow(rightRow);
    headerRowTop.getCell('name2').value = getText('exclAssetInst', 'Asset (Institut)');
    headerRowTop.getCell('val2').value = `${getText('exclValue', 'Wert')} (${baseCurrency})`;
    headerRowTop.getCell('perc2').value = getText('exclPortfolioShare', 'Portfolio-Anteil');
    headerRowTop.font = { bold: true, color: { argb: 'FFFFFF' } };
    for (let i = 7; i <= 9; i++) headerRowTop.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };
    rightRow++;

    top5Assets.forEach(asset => {
      const share = portfolioTotal > 0 ? (asset.value / portfolioTotal) : 0;
      const row = wsDashboard.getRow(rightRow);
      row.getCell('name2').value = `${asset.name} (${asset.bankName})`;
      row.getCell('val2').value = asset.value;
      row.getCell('perc2').value = share;

      row.getCell('name2').font = { color: { argb: textDark } };
      row.getCell('val2').font = { color: { argb: textDark } };
      row.getCell('perc2').font = { color: { argb: textDark } };

      for (let i = 7; i <= 9; i++) row.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
      rightRow++;
    });
    rightRow += 3;

    // --- RECHTE SEITE: LIQUIDITÄTS-ANALYSE ---
    wsDashboard.getCell(`G${rightRow}`).value = getText('exclLiqAnalysis', 'LIQUIDITÄTS-ANALYSE');
    wsDashboard.getCell(`G${rightRow}`).font = { size: 12, bold: true, color: { argb: purpleHex } };
    rightRow++;

    const headerRowLiq = wsDashboard.getRow(rightRow);
    headerRowLiq.getCell('name2').value = getText('exclAvailability', 'Verfügbarkeit');
    headerRowLiq.getCell('val2').value = `${getText('exclValue', 'Wert')} (${baseCurrency})`;
    headerRowLiq.getCell('perc2').value = getText('exclShareTotal', 'Anteil am Total');
    headerRowLiq.font = { bold: true, color: { argb: 'FFFFFF' } };
    for (let i = 7; i <= 9; i++) headerRowLiq.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };
    rightRow++;

    const liqStartRow = rightRow;
    const liqLabels = {
      cash: getText('exclLiqCash', 'Sofort verfügbar (Cash)'),
      market: getText('exclLiqMarket', 'Markt-Liquidität (Aktien/Fonds)'),
      tied: getText('exclLiqTied', 'Gebundene Vorsorge (3a/PK)'),
      illiquid: getText('exclLiqIlliquid', 'Illiquide (Immo/Sonstige)'),
      debt: getText('exclLiqDebt', 'Verbindlichkeiten (Hypothek/KK)')
    };

    Object.keys(liquidityTotals).forEach(internalKey => {
      const val = liquidityTotals[internalKey];
      if (val === 0 && internalKey !== 'cash') return;

      const share = portfolioTotal !== 0 ? (val / portfolioTotal) : 0;
      const row = wsDashboard.getRow(rightRow);

      row.getCell('name2').value = liqLabels[internalKey];
      row.getCell('val2').value = val;
      row.getCell('perc2').value = share;

      row.getCell('name2').font = { color: { argb: textDark } };
      row.getCell('val2').font = { color: { argb: val < 0 ? 'EF4444' : textDark } };
      row.getCell('perc2').font = { color: { argb: textDark } };

      for (let i = 7; i <= 9; i++) row.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
      rightRow++;
    });

    if (rightRow > liqStartRow) {
      wsDashboard.addConditionalFormatting({
        ref: `I${liqStartRow}:I${rightRow - 1}`,
        rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: `FF${purpleHex}` } }]
      });
    }

    // --- ZENTRALE PERFORMANCE-ANALYSE ---
    let bottomRow = Math.max(leftRow, rightRow) + 3;

    wsDashboard.getCell(`B${bottomRow}`).value = getText('exclPerfReturn', 'PERFORMANCE & RENDITE');
    wsDashboard.getCell(`B${bottomRow}`).font = { size: 14, bold: true, color: { argb: emeraldGreen } };
    bottomRow++;

    const headerRowPerf = wsDashboard.getRow(bottomRow);
    headerRowPerf.getCell(2).value = getText('exclAssetClass', 'Anlageklasse');
    headerRowPerf.getCell(3).value = `${getText('exclInvested', 'Investiert')} (${baseCurrency})`;
    headerRowPerf.getCell(4).value = `${getText('exclCurrent', 'Aktuell')} (${baseCurrency})`;
    wsDashboard.mergeCells(bottomRow, 4, bottomRow, 5);
    headerRowPerf.getCell(6).value = getText('exclProfitLoss', 'Gewinn / Verlust');
    wsDashboard.mergeCells(bottomRow, 6, bottomRow, 7);
    headerRowPerf.getCell(8).value = getText('exclRoi', 'Rendite');
    wsDashboard.mergeCells(bottomRow, 8, bottomRow, 9);

    headerRowPerf.font = { bold: true, color: { argb: 'FFFFFF' } };
    [2, 3, 4, 5, 6, 7, 8, 9].forEach(i => {
      headerRowPerf.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };
      headerRowPerf.getCell(i).numFmt = '@';
    });
    bottomRow++;

    const perfStartRow = bottomRow;
    Object.keys(performanceTotals).sort((a, b) => performanceTotals[b].current - performanceTotals[a].current).forEach(aClass => {
      const perf = performanceTotals[aClass];
      if (perf.current === 0 && perf.invested === 0) return;

      const profit = perf.current - perf.invested;
      const roi = perf.invested !== 0 ? (profit / Math.abs(perf.invested)) : 0;

      const row = wsDashboard.getRow(bottomRow);
      row.getCell(2).value = aClass;
      row.getCell(3).value = perf.invested;
      row.getCell(4).value = perf.current;
      wsDashboard.mergeCells(bottomRow, 4, bottomRow, 5);
      row.getCell(6).value = { formula: `D${bottomRow}-C${bottomRow}`, result: profit };
      wsDashboard.mergeCells(bottomRow, 6, bottomRow, 7);
      row.getCell(8).value = perf.invested !== 0 ? { formula: `IF(C${bottomRow}<>0,F${bottomRow}/ABS(C${bottomRow}),0)`, result: roi } : 0;
      wsDashboard.mergeCells(bottomRow, 8, bottomRow, 9);

      row.getCell(3).numFmt = `#,##0.00 "${baseCurrency}"`;
      row.getCell(4).numFmt = `#,##0.00 "${baseCurrency}"`;
      row.getCell(6).numFmt = `+#,##0.00 "${baseCurrency}";[Red]-#,##0.00 "${baseCurrency}"`;
      row.getCell(8).numFmt = '+0.00%;[Red]-0.00%';

      const colorProfit = profit >= 0 ? emeraldGreen : 'EF4444';
      row.getCell(6).font = { color: { argb: colorProfit }, bold: true };
      row.getCell(8).font = { color: { argb: colorProfit }, bold: true };
      row.getCell(2).font = { color: { argb: textDark } };
      row.getCell(3).font = { color: { argb: textDark } };
      row.getCell(4).font = { color: { argb: textDark } };

      [2, 3, 4, 5, 6, 7, 8, 9].forEach(i => { row.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } }; });
      bottomRow++;
    });

    const perfEndRow = bottomRow - 1;
    const totalProfit = portfolioTotal - portfolioInvestedTotal;
    const totalRoi = portfolioInvestedTotal !== 0 ? (totalProfit / Math.abs(portfolioInvestedTotal)) : 0;

    const rowTotalPerf = wsDashboard.getRow(bottomRow);
    rowTotalPerf.getCell(2).value = getText('exclPortfolioOverall', 'PORTFOLIO GESAMT');
    rowTotalPerf.getCell(3).value = perfEndRow >= perfStartRow
      ? { formula: `SUM(C${perfStartRow}:C${perfEndRow})`, result: portfolioInvestedTotal }
      : portfolioInvestedTotal;
    rowTotalPerf.getCell(4).value = perfEndRow >= perfStartRow
      ? { formula: `SUM(D${perfStartRow}:D${perfEndRow})`, result: portfolioTotal }
      : portfolioTotal;
    wsDashboard.mergeCells(bottomRow, 4, bottomRow, 5);
    rowTotalPerf.getCell(6).value = { formula: `D${bottomRow}-C${bottomRow}`, result: totalProfit };
    wsDashboard.mergeCells(bottomRow, 6, bottomRow, 7);
    rowTotalPerf.getCell(8).value = { formula: `IF(C${bottomRow}<>0,F${bottomRow}/ABS(C${bottomRow}),0)`, result: totalRoi };
    wsDashboard.mergeCells(bottomRow, 8, bottomRow, 9);

    rowTotalPerf.getCell(3).numFmt = `#,##0.00 "${baseCurrency}"`;
    rowTotalPerf.getCell(4).numFmt = `#,##0.00 "${baseCurrency}"`;
    rowTotalPerf.getCell(6).numFmt = `+#,##0.00 "${baseCurrency}";[Red]-#,##0.00 "${baseCurrency}"`;
    rowTotalPerf.getCell(8).numFmt = '+0.00%;[Red]-0.00%';

    const totalColor = totalProfit >= 0 ? emeraldGreen : 'EF4444';
    rowTotalPerf.font = { bold: true, size: 12, color: { argb: textDark } };
    rowTotalPerf.getCell(6).font = { color: { argb: totalColor }, bold: true };
    rowTotalPerf.getCell(8).font = { color: { argb: totalColor }, bold: true };

    [2, 3, 4, 5, 6, 7, 8, 9].forEach(i => {
      rowTotalPerf.getCell(i).border = { top: { style: 'thin', color: { argb: '000000' } }, bottom: { style: 'double', color: { argb: '000000' } } };
    });

    // =========================================================================
    // 3. OPTIONALER REITER: BUDGET (falls Budget-Positionen vorhanden)
    // =========================================================================
    const budgetIncs = data?.budget?.incomeSources || [];
    const budgetExps = data?.budget?.expenses || [];
    const budgetSubs = data?.budget?.subscriptions || [];
    if (budgetIncs.length + budgetExps.length + budgetSubs.length > 0) {
      const wsBudget = workbook.addWorksheet('Budget', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] });
      wsBudget.columns = [
        { key: 'name', width: 34 },
        { key: 'group', width: 18 },
        { key: 'rule', width: 16 },
        { key: 'freq', width: 16 },
        { key: 'entered', width: 18, style: { numFmt: `#,##0.00 "${baseCurrency}"` } },
        { key: 'monthly', width: 20, style: { numFmt: `+#,##0.00 "${baseCurrency}";[Red]-#,##0.00 "${baseCurrency}"` } },
        { key: 'yearly', width: 20, style: { numFmt: `+#,##0.00 "${baseCurrency}";[Red]-#,##0.00 "${baseCurrency}"` } }
      ];

      wsBudget.getCell('A1').value = { text: getText('exclBackToDash', 'Zurück zum Haupt-Dashboard'), hyperlink: "#'Dashboard'!A1" };
      wsBudget.getCell('A1').font = { color: { argb: '0563C1' }, underline: true, bold: true, size: 11 };
      wsBudget.getCell('A3').value = getText('menuBudget', 'BUDGET & CASHFLOW-PLANUNG').toUpperCase();
      wsBudget.getCell('A3').font = { size: 16, bold: true, color: { argb: primaryBlue } };

      const bHdr = wsBudget.getRow(5);
      bHdr.values = {
        name: getText('budgetName', 'Bezeichnung'),
        group: getText('colGroup', 'Gruppe'),
        rule: getText('budgetRuleCat', '50/30/20'),
        freq: getText('budgetFreq', 'Frequenz'),
        entered: getText('labelEnteredAmount', 'Erfasst'),
        monthly: getText('colMonthlyNorm', 'Monatlich'),
        yearly: getText('colAnnualNorm', 'Jährlich (x12)')
      };
      bHdr.font = { bold: true, color: { argb: 'FFFFFF' } };
      for (let i = 1; i <= 7; i++) bHdr.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };

      let bRowIdx = 6;
      const bStartRow = bRowIdx;
      let netMonthlySum = 0;

      const appendBudgetGroup = (items, groupLabel, isIncome) => {
        items.forEach(item => {
          const mRaw = getMonthlyBudgetAmt(item);
          const signedM = isIncome ? mRaw : -mRaw;
          netMonthlySum += signedM;
          const r = wsBudget.getRow(bRowIdx);
          r.values = {
            name: item.name + (item.noticePeriod ? ` (${item.noticePeriod})` : ''),
            group: groupLabel,
            rule: isIncome ? '-' : String(item.ruleCategory || 'needs').toUpperCase(),
            freq: item.frequency || 'monthly',
            entered: Number(item.amount || 0),
            monthly: signedM,
            yearly: { formula: `F${bRowIdx}*12`, result: signedM * 12 }
          };
          r.getCell('name').font = { color: { argb: textDark }, bold: false };
          r.getCell('monthly').font = { color: { argb: isIncome ? emeraldGreen : 'EF4444' }, bold: true };
          r.getCell('yearly').font = { color: { argb: isIncome ? emeraldGreen : 'EF4444' } };
          for (let i = 1; i <= 7; i++) r.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
          bRowIdx++;
        });
      };

      appendBudgetGroup(budgetIncs, getText('incomeSources', 'Einnahmen'), true);
      appendBudgetGroup(budgetExps, getText('expensePositions', 'Ausgaben'), false);
      appendBudgetGroup(budgetSubs, getText('subscriptions', 'Abonnements'), false);

      const bEndRow = bRowIdx - 1;
      const bTot = wsBudget.getRow(bRowIdx);
      bTot.getCell('name').value = getText('labelBudgetNetTotal', 'NETTO-ÜBERSCHUSS (PUFFER)');
      bTot.getCell('monthly').value = { formula: `SUM(F${bStartRow}:F${bEndRow})`, result: netMonthlySum };
      bTot.getCell('yearly').value = { formula: `SUM(G${bStartRow}:G${bEndRow})`, result: netMonthlySum * 12 };
      bTot.font = { bold: true, size: 11, color: { argb: textDark } };
      for (let i = 1; i <= 7; i++) {
        bTot.getCell(i).border = { top: { style: 'thin', color: { argb: '000000' } }, bottom: { style: 'double', color: { argb: '000000' } } };
      }
    }

    // =========================================================================
    // 4. BANK BLÄTTER (Mit Mini-Dashboard, Outlines & korrektem Freeze-Pane)
    // =========================================================================
    const sheetFreezeMap = {};

    bankData.forEach(({ bank, bankTotalValue: specificBankTotal, sheetName }) => {
      const wsBank = workbook.addWorksheet(sheetName);
      const specificBankAssetClassTotals = {};
      const specificBankAssetsList = [];

      const preProcessBankAssets = (nodes) => {
        (nodes || []).forEach(node => {
          if (!node || node.isArchived || node.isWatchlist) return;
          if (node.type === 'asset') {
            const val = typeof getAssetValueAtDate === 'function' ? getAssetValueAtDate(node, todayStr, allAssets, baseCurrency) : 0;
            const aClass = mapAssetClass(node.assetClass);
            specificBankAssetClassTotals[aClass] = (specificBankAssetClassTotals[aClass] || 0) + val;
            specificBankAssetsList.push({ name: node.name, value: val });
          }
          if (node.children) preProcessBankAssets(node.children);
        });
      };
      preProcessBankAssets(bank.children || []);
      const specificBankTopAssets = specificBankAssetsList.sort((a, b) => b.value - a.value).slice(0, 5);

      wsBank.columns = [
        { key: 'date', width: 36 },
        { key: 'type', width: 26 },
        { key: 'cat', width: 24 },
        { key: 'comment', width: 46 },
        { key: 'amtOrig', width: 20 },
        { key: 'amtBase', width: 20, style: { numFmt: `#,##0.00 "${baseCurrency}"` } }
      ];

      wsBank.getCell('A1').value = { text: getText('exclBackToDash', 'Zurück zum Haupt-Dashboard'), hyperlink: "#'Dashboard'!A1" };
      wsBank.getCell('A1').font = { color: { argb: '0563C1' }, underline: true, bold: true, size: 11 };

      wsBank.getCell('A3').value = String(bank.name || 'BANK').toUpperCase();
      wsBank.getCell('A3').font = { size: 18, bold: true, color: { argb: primaryBlue } };

      let dashRow = 5;
      wsBank.getCell(`A${dashRow}`).value = getText('exclBankTotalVal', 'Gesamtwert der Bank:');
      wsBank.getCell(`A${dashRow}`).font = { color: { argb: '64748B' }, bold: true };
      wsBank.getCell(`B${dashRow}`).value = specificBankTotal;
      wsBank.getCell(`B${dashRow}`).font = { size: 14, bold: true, color: { argb: textDark } };
      wsBank.getCell(`B${dashRow}`).numFmt = `#,##0.00 "${baseCurrency}"`;
      dashRow += 2;

      wsBank.getCell(`A${dashRow}`).value = getText('exclTopPositions', 'Top Positionen:');
      wsBank.getCell(`A${dashRow}`).font = { bold: true, color: { argb: primaryBlue } };
      wsBank.getCell(`C${dashRow}`).value = getText('exclAssetAllocShort', 'Asset Allokation:');
      wsBank.getCell(`C${dashRow}`).font = { bold: true, color: { argb: emeraldGreen } };
      dashRow++;

      const startMiniDashRow = dashRow;
      const allocKeys = Object.keys(specificBankAssetClassTotals).sort((a, b) => specificBankAssetClassTotals[b] - specificBankAssetClassTotals[a]);
      const maxRows = Math.max(specificBankTopAssets.length, allocKeys.length);

      for (let i = 0; i < maxRows; i++) {
        const row = wsBank.getRow(dashRow);
        if (i < specificBankTopAssets.length) {
          row.getCell('date').value = specificBankTopAssets[i].name;
          row.getCell('type').value = specificBankTopAssets[i].value;
          row.getCell('type').numFmt = `#,##0.00 "${baseCurrency}"`;
          row.getCell('date').font = { color: { argb: textDark } };
          row.getCell('type').font = { color: { argb: textDark } };
        }
        if (i < allocKeys.length) {
          const aClass = allocKeys[i];
          const val = specificBankAssetClassTotals[aClass];
          const share = specificBankTotal !== 0 ? val / specificBankTotal : 0;
          row.getCell('cat').value = aClass;
          row.getCell('comment').value = share;
          row.getCell('comment').numFmt = '0.00%';
          row.getCell('amtOrig').value = val;
          row.getCell('amtOrig').numFmt = `#,##0.00 "${baseCurrency}"`;
          row.getCell('cat').font = { color: { argb: textDark } };
          row.getCell('comment').font = { color: { argb: textDark } };
          row.getCell('amtOrig').font = { color: { argb: textDark } };
        }
        dashRow++;
      }

      if (allocKeys.length > 0) {
        wsBank.addConditionalFormatting({
          ref: `D${startMiniDashRow}:D${dashRow - 1}`,
          rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: `FF${emeraldGreen}` } }]
        });
      }

      dashRow += 2;
      sheetFreezeMap[sheetName] = dashRow;

      const tableHeaderRow = wsBank.getRow(dashRow);
      tableHeaderRow.values = {
        date: getText('exclDateAssetName', 'Datum / Asset Name'),
        type: getText('exclTypeClass', 'Buchungstyp / Anlageklasse'),
        cat: getText('exclCatCurr', 'Kategorie / Währung'),
        comment: getText('exclNoteComment', 'Notiz / Kommentar'),
        amtOrig: getText('exclValAmtOrig', 'Wert / Betrag (Orig)'),
        amtBase: `${getText('exclValAmt', 'Wert / Betrag')} (${baseCurrency})`
      };
      tableHeaderRow.font = { bold: true, color: { argb: 'FFFFFF' }, size: 11 };
      for (let i = 1; i <= 6; i++) {
        tableHeaderRow.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerGray } };
      }

      let bankCurrentRow = dashRow + 1;

      const processAssets = (nodes) => {
        (nodes || []).forEach(node => {
          if (!node || node.isArchived || node.isWatchlist) return;
          if (node.type === 'asset') {
            const rawVal = typeof getAssetRawValueAtDate === 'function' ? getAssetRawValueAtDate(node, todayStr) : 0;
            const baseVal = typeof getAssetValueAtDate === 'function' ? getAssetValueAtDate(node, todayStr, allAssets, baseCurrency) : 0;
            const mappedClass = mapAssetClass(node.assetClass);
            const assetCur = node.currency || baseCurrency;
            const isForeign = assetCur !== baseCurrency;

            const assetRow = wsBank.getRow(bankCurrentRow);
            assetRow.getCell('date').value = node.name + (node.ticker ? ` [${node.ticker}]` : '');
            assetRow.getCell('type').value = `${getText('exclClassPrefix', 'Klasse:')} ${mappedClass}`;
            assetRow.getCell('cat').value = assetCur;
            assetRow.getCell('amtBase').value = baseVal;

            if (isForeign) {
              assetRow.getCell('amtOrig').value = rawVal;
              assetRow.getCell('amtOrig').numFmt = `#,##0.00 "${assetCur}"`;
            }

            assetRow.font = { bold: true, size: 11, color: { argb: textDark } };
            assetRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
            for (let i = 1; i <= 6; i++) {
              assetRow.getCell(i).border = { top: { style: 'thin', color: { argb: 'E2E8F0' } }, bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
            }
            bankCurrentRow++;

            // Synthetische _isAutoValuation-Einträge ausklammern; Splits sauber anzeigen
            const rawItems = [
              ...(node.balances || []).map(b => ({ ...b, _isBal: true })),
              ...(node.bookings || []).filter(b => !b._isAutoValuation)
            ];

            if (rawItems.length > 0) {
              const sortedItems = rawItems.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

              sortedItems.forEach(item => {
                const bRow = wsBank.getRow(bankCurrentRow);
                const isSplit = !item._isBal && item.type === 'Split';
                const usedRate = isForeign
                  ? (parseFloat(String(item.bookingExchangeRate || node.exchangeRate || 1).replace(',', '.')) || 1)
                  : 1;

                bRow.getCell('date').value = `      ${item.date || ''}`;
                bRow.getCell('cat').value = getText(item.subCategory, item.subCategory) || '';
                bRow.getCell('comment').value = item.comment || '';

                if (isSplit) {
                  const ratioLabel = `${item.splitFrom || 1} : ${item.splitTo || 1}`;
                  bRow.getCell('type').value = getText('typeSplit', 'Aktiensplit');
                  bRow.getCell('amtOrig').value = ratioLabel;
                  bRow.getCell('amtOrig').numFmt = '@';
                  bRow.getCell('amtBase').value = '';
                  bRow.getCell('amtOrig').font = { color: { argb: purpleHex }, bold: true };
                } else {
                  let displayAmtOrig = 0;
                  let fontColorHex = '475569';

                  if (item._isBal) {
                    displayAmtOrig = Number(item.amount || 0);
                    fontColorHex = primaryBlue;
                    bRow.getCell('type').value = getText('exclBalanceTarget', 'SALDO (Stichtag)');
                  } else {
                    let flow = { isPositive: true, amount: 0 };
                    if (typeof getBookingFlow === 'function') {
                      flow = getBookingFlow(item);
                    } else {
                      let amt = Number(item.amount || 0);
                      let isPos = ['Einzahlung', 'Kauf', 'Wertanpassung', 'Dividende', 'Abzahlung'].includes(item.type);
                      if (item.type === 'Wertanpassung' && amt < 0) { isPos = false; amt = Math.abs(amt); }
                      flow = { isPositive: isPos, amount: amt };
                    }
                    displayAmtOrig = flow.isPositive ? flow.amount : -flow.amount;
                    fontColorHex = flow.isPositive ? emeraldGreen : 'EF4444';
                    bRow.getCell('type').value = getText(item.type, item.type);
                  }

                  bRow.getCell('amtOrig').value = displayAmtOrig;
                  bRow.getCell('amtOrig').numFmt = `#,##0.00 "${assetCur}"`;
                  bRow.getCell('amtBase').value = displayAmtOrig * usedRate;
                  bRow.getCell('amtOrig').font = { color: { argb: fontColorHex }, bold: Boolean(item._isBal) };
                  bRow.getCell('amtBase').font = { color: { argb: fontColorHex }, bold: Boolean(item._isBal) };
                }

                ['date', 'type', 'cat', 'comment'].forEach(col => {
                  bRow.getCell(col).font = { color: { argb: '64748B' }, size: 10 };
                });
                for (let i = 1; i <= 6; i++) {
                  bRow.getCell(i).border = { bottom: { style: 'thin', color: { argb: 'F8FAFC' } } };
                }

                bRow.outlineLevel = 1;
                bankCurrentRow++;
              });
            } else {
              const emptyRow = wsBank.getRow(bankCurrentRow);
              emptyRow.getCell('date').value = getText('exclNoBookings', '      Keine Buchungen/Salden erfasst');
              emptyRow.font = { italic: true, color: { argb: '94A3B8' }, size: 10 };
              emptyRow.outlineLevel = 1;
              bankCurrentRow++;
            }
          }
          if (node.children) processAssets(node.children);
        });
      };

      processAssets(bank.children || []);
    });

    // =========================================================================
    // 5. ABSCHLUSS: Gridlinien deaktivieren & korrekte Tabellenköpfe einfrieren
    // =========================================================================
    workbook.worksheets.forEach(ws => {
      if (ws.name === 'Dashboard') {
        ws.views = [{ showGridLines: false }];
      } else if (ws.name === 'Budget') {
        ws.views = [{ state: 'frozen', ySplit: 5, showGridLines: false }];
      } else {
        ws.properties.outlineProperties = { summaryBelow: false, summaryRight: false };
        const frozenRow = sheetFreezeMap[ws.name] || 10;
        ws.views = [{ state: 'frozen', ySplit: frozenRow, showGridLines: false }];
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
};

module.exports = ExcelExportEngine;
