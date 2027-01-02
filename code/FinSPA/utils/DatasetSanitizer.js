/**
 * @file DatasetSanitizer.js
 * @description Zentrale, 100 % lokale Datenhygiene- & Reparatur-Engine für FinBundle PRO (v1.0.0).
 * Erkennt und repariert fehlerhafte/freitextliche Kategorien, ungültige Asset-Klassen,
 * korrupte Buchungstypen, ungültige Währungen, NaN-/Komma-Zahlen, kaputte Datumsformate,
 * defekte Aktiensplits, fehlende/doppelte IDs, korrupte Arrays sowie verwaiste Daueraufträge.
 * Reines JS ohne externe Abhängigkeiten (100 % Web-, Electron-, Android- & ZIP-Loader-kompatibel).
 */

const VALID_SYSTEM_ASSET_CLASSES = new Set([
  'cash', 'credit_card', 'fund', 'stock', 'crypto', 'realestate', 'mortgage',
  'pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund',
  'managed_fund', 'pension_3a_managed'
]);

const DEFAULT_BOOKING_CATEGORIES = {
  'Einzahlung': ['Lohn', 'Dividenden', 'Zinsen', 'Verkauf', 'Mieteinnahmen', 'Umbuchung Eingang', 'Kreditkartenabrechnung', 'Sonstiges'],
  'Auszahlung': ['Steuern', 'Gebühren', 'Lebensmittel', 'Telekommunikation', 'Versicherungen', 'Verkehr', 'Umbuchung Ausgang', 'Kartenzahlung', 'Sonstiges'],
  'Kauf': ['Investition', 'Reinvestition'],
  'Verkauf': ['Liquidation', 'Teilverkauf'],
  'Dividende': ['Ausschüttung'],
  'Split': ['Aktiensplit', 'Reverse-Split', 'Spin-off'],
  'Wertanpassung': ['Marktbewertung', 'Abschreibung'],
  'Abzahlung': ['Amortisation', 'Sondertilgung'],
  'Zinszahlung': ['Hypothekarzins', 'Sollzins'],
  'Schulderhöhung': ['Aufstockung'],
  'Gebühr': ['Depotgebühr', 'Transaktionsgebühr', 'Courtage', 'Stempelsteuer', 'Sonstige Gebühren', 'Quellen-/Verrechnungssteuer', 'Zusätzl. Steuerrückbehalt USA'],
  'Umbuchung': ['Umbuchung Ausgang', 'Umbuchung Eingang']
};

const VALID_BOOKING_TYPES = new Set(Object.keys(DEFAULT_BOOKING_CATEGORIES));

const CURRENCY_SYMBOL_MAP = {
  'FR.': 'CHF', 'FR': 'CHF', 'SFR': 'CHF', 'SFR.': 'CHF', 'SWISS FRANC': 'CHF',
  '€': 'EUR', 'EURO': 'EUR',
  '$': 'USD', 'US$': 'USD', 'DOLLAR': 'USD',
  '£': 'GBP', 'POUND': 'GBP',
  '¥': 'JPY'
};

const VALID_BUDGET_FREQS = new Set(['monthly', 'quarterly', 'semi-annually', 'yearly', 'weekly', 'bi-weekly', 'monatlich', 'vierteljährlich', 'halbjährlich', 'jährlich', 'wöchentlich', 'zweiwöchentlich']);
const VALID_RULE_CATS = new Set(['needs', 'wants', 'savings']);

const getLocalTodayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const makeSanId = (prefix, idx) => `${prefix}_san_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`;

const cleanControlChars = (val) => {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return '';
  return String(val).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
};

const parseSafeNumber = (val, fallback = 0) => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
  if (val === null || val === undefined || val === '') return fallback;
  let s = String(val).trim().replace(/[\u0027\u2019\u00A0\s]/g, '');
  if (!s) return fallback;
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
};

const normalizeIsoDate = (raw, fallbackDate) => {
  if (raw === null || raw === undefined || raw === '') return { value: fallbackDate, fixed: true };
  const s = cleanControlChars(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return { value: s, fixed: false };
  // ISO timestamp e.g. 2026-05-01T12:00:00Z
  const mIso = s.match(/^(\d{4}-\d{2}-\d{2})[T\s]/);
  if (mIso) return { value: mIso[1], fixed: true };
  // DD.MM.YYYY
  const mDe = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (mDe) return { value: `${mDe[3]}-${mDe[2].padStart(2, '0')}-${mDe[1].padStart(2, '0')}`, fixed: true };
  // YYYY/MM/DD
  const mSlashY = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (mSlashY) return { value: `${mSlashY[1]}-${mSlashY[2].padStart(2, '0')}-${mSlashY[3].padStart(2, '0')}`, fixed: true };
  // DD/MM/YYYY
  const mSlashD = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mSlashD) return { value: `${mSlashD[3]}-${mSlashD[2].padStart(2, '0')}-${mSlashD[1].padStart(2, '0')}`, fixed: true };
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const out = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
    return { value: out, fixed: true };
  }
  return { value: fallbackDate, fixed: true };
};

const normalizeCurrency = (raw, fallbackCur = 'CHF') => {
  const s = cleanControlChars(raw).toUpperCase();
  if (!s) return { value: fallbackCur, fixed: true };
  if (/^[A-Z]{3}$/.test(s)) return { value: s, fixed: s !== raw };
  if (CURRENCY_SYMBOL_MAP[s]) return { value: CURRENCY_SYMBOL_MAP[s], fixed: true };
  const m3 = s.match(/\b([A-Z]{3})\b/);
  if (m3) return { value: m3[1], fixed: true };
  return { value: fallbackCur, fixed: true };
};

const inferAssetClass = (rawVal, customClassIds = new Set(), assetName = '') => {
  const rawStr = cleanControlChars(rawVal);
  const low = rawStr.toLowerCase();
  if (low && (VALID_SYSTEM_ASSET_CLASSES.has(low) || customClassIds.has(rawStr) || customClassIds.has(low))) {
    const canonical = VALID_SYSTEM_ASSET_CLASSES.has(low) ? low : (customClassIds.has(rawStr) ? rawStr : low);
    return { value: canonical, fixed: canonical !== rawVal, reason: '' };
  }
  // Zuerst expliziten Klassen-Freitext prüfen, erst danach Fallback über Asset-Namen (mit Wortgrenzen gegen Fehlklassifikation wie 'ETH Zürich Konto')
  const nameLow = cleanControlChars(assetName).toLowerCase();
  const matchFromText = (txt, allowLooseName = false) => {
    if (!txt) return null;
    if (/(?:^|\b)(?:konto|giro|sparkonto|tagesgeld|bargeld|checking|savings|cash)(?:\b|$)/.test(txt)) return 'cash';
    if (/3a.*(?:fond|etf|viac|frankly|finpension|invest|global|wertschrift)/.test(txt)) return 'pension_3a_managed';
    if (/\b3a\b|säule\s*3|pillar\s*3|rürup|basisrente/.test(txt)) return 'pension_3a_cash';
    if (/pensionskasse|\bbvg\b|2\.\s*säule|\blpp\b|401\(?k\)?|\bsipp\b/.test(txt)) return 'pension_cash';
    if (/kreditkarte|credit[_\s-]?card|\bvisa\b|\bmastercard\b|\bamex\b/.test(txt)) return 'credit_card';
    if (/hypothek|\bmortgage\b|darlehen/.test(txt)) return 'mortgage';
    if (/immobili|real\s*estate|liegenschaft/.test(txt)) return 'realestate';
    if (/krypto|crypto|bitcoin|ethereum|solana|\bbtc\b|\bcoin\b|\btoken\b/.test(txt)) return 'crypto';
    if (!allowLooseName && /\beth\b/.test(txt)) return 'crypto';
    if (/robo|true\s*wealth|verwalte|\bmanaged\b/.test(txt)) return 'managed_fund';
    if (/\betf\b|\bfonds?\b|\bfund\b|\bucits\b|\bishares\b|\bvanguard\b/.test(txt)) return 'fund';
    if (/aktie|\bstock\b|\bequity\b|\bshare\b|\breit\b/.test(txt)) return 'stock';
    return null;
  };
  const inferred = matchFromText(low, false) || matchFromText(nameLow, true) || 'cash';
  return {
    value: inferred,
    fixed: true,
    reason: rawStr ? `Freitext-Klasse "${rawStr}" → ${inferred}` : `Fehlende Asset-Klasse → ${inferred}`
  };
};

const normalizeBookingType = (rawType, amountVal = 0) => {
  const s = cleanControlChars(rawType);
  if (VALID_BOOKING_TYPES.has(s)) return { value: s, fixed: s !== rawType };
  const low = s.toLowerCase();
  if (/^(kauf|buy|purchase|invest)/.test(low)) return { value: 'Kauf', fixed: true };
  if (/^(verkauf|sell|sale|liquid)/.test(low)) return { value: 'Verkauf', fixed: true };
  if (/^(divid|ausschütt|distribution)/.test(low)) return { value: 'Dividende', fixed: true };
  if (/^(split|aktiensplit|reverse.?split)/.test(low)) return { value: 'Split', fixed: true };
  if (/^(zins|interest|coupon)/.test(low)) return { value: 'Zinszahlung', fixed: true };
  if (/^(gebühr|fee|steuer|tax|courtage|stempel|kosten)/.test(low)) return { value: 'Gebühr', fixed: true };
  if (/^(wertanpassung|valuation|bewertung|kurs)/.test(low)) return { value: 'Wertanpassung', fixed: true };
  if (/^(umbuchung|transfer|übertrag)/.test(low)) return { value: 'Umbuchung', fixed: true };
  if (/^(abzahlung|amort|tilgung)/.test(low)) return { value: 'Abzahlung', fixed: true };
  if (/^(schulderhöhung|aufstockung)/.test(low)) return { value: 'Schulderhöhung', fixed: true };
  if (/^(auszahlung|withdrawal|expense|ausgabe|belastung|debit)/.test(low)) return { value: 'Auszahlung', fixed: true };
  if (/^(einzahlung|deposit|income|einnahme|gutschrift|credit|lohn)/.test(low)) return { value: 'Einzahlung', fixed: true };
  return { value: Number(amountVal) < 0 ? 'Auszahlung' : 'Einzahlung', fixed: true };
};

/**
 * Prüft und bereinigt einen kompletten FinBundle-Datensatz.
 * Gibt IMMER eine tiefe, sichere Kopie plus ein detailliertes Diagnose-Protokoll zurück.
 */
const sanitizeProjectData = (rawProject, options = {}) => {
  const { dryRun = false } = options || {};
  const issues = [];
  let fixedCount = 0;
  let idSeq = 1;

  const pushIssue = (severity, code, path, message, fixed = true, assetRef = null) => {
    issues.push({
      id: `san_${issues.length + 1}`,
      severity, // 'critical' | 'warn' | 'info'
      code,
      path,
      message,
      fixed: Boolean(fixed),
      assetRef: assetRef || null
    });
    if (fixed) fixedCount++;
  };

  if (!rawProject || typeof rawProject !== 'object' || Array.isArray(rawProject)) {
    return {
      project: rawProject,
      report: { totalIssues: 0, fixedCount: 0, warningsCount: 0, criticalCount: 0, issues: [] }
    };
  }

  let project;
  try {
    project = JSON.parse(JSON.stringify(rawProject));
  } catch (e) {
    project = { ...rawProject };
  }

  const todayIso = getLocalTodayIso();

  // 1. Settings & Base Currency
  if (!project.settings || typeof project.settings !== 'object' || Array.isArray(project.settings)) {
    project.settings = {};
    pushIssue('critical', 'INVALID_SETTINGS', 'settings', 'Fehlendes oder ungültiges settings-Objekt wiederhergestellt.');
  }
  const baseCurNorm = normalizeCurrency(project.settings.baseCurrency || 'CHF', 'CHF');
  if (baseCurNorm.fixed) {
    pushIssue('warn', 'INVALID_BASE_CURRENCY', 'settings.baseCurrency', `Ungültige Basiswährung "${project.settings.baseCurrency}" auf "${baseCurNorm.value}" normalisiert.`);
  }
  project.settings.baseCurrency = baseCurNorm.value;
  const baseCur = project.settings.baseCurrency;

  // 2. settings.assetClasses bereinigen
  if (!Array.isArray(project.settings.assetClasses)) {
    project.settings.assetClasses = [];
    pushIssue('warn', 'INVALID_ASSET_CLASSES_ARR', 'settings.assetClasses', 'settings.assetClasses war kein Array und wurde repariert.');
  } else {
    const cleanClasses = [];
    const seenCls = new Set();
    project.settings.assetClasses.forEach((cls, idx) => {
      if (!cls || typeof cls !== 'object') {
        pushIssue('critical', 'CORRUPT_ASSET_CLASS_ENTRY', `settings.assetClasses[${idx}]`, 'Ungültiger Eintrag in settings.assetClasses entfernt.');
        return;
      }
      const cid = cleanControlChars(cls.id);
      const cname = cleanControlChars(cls.name) || cid;
      if (!cid || seenCls.has(cid)) {
        pushIssue('warn', 'DUP_OR_EMPTY_ASSET_CLASS', `settings.assetClasses[${idx}]`, `Leere oder doppelte Anlageklasse ("${cid}") bereinigt.`);
        return;
      }
      seenCls.add(cid);
      cleanClasses.push({ ...cls, id: cid, name: cname });
    });
    project.settings.assetClasses = cleanClasses;
  }
  const customClassIds = new Set(project.settings.assetClasses.map(c => c.id));

  // 3. settings.bookingCategories strikt prüfen & reparieren (typische Crash-Quelle bei Freitext-Strings!)
  const rawCats = project.settings.bookingCategories;
  const cleanBookingCats = {};
  if (!rawCats || typeof rawCats !== 'object' || Array.isArray(rawCats)) {
    Object.keys(DEFAULT_BOOKING_CATEGORIES).forEach(k => {
      cleanBookingCats[k] = [...DEFAULT_BOOKING_CATEGORIES[k]];
    });
    if (rawCats !== undefined) {
      pushIssue('critical', 'CORRUPT_BOOKING_CATEGORIES', 'settings.bookingCategories', 'settings.bookingCategories war kein gültiges Objekt (Crash-Risiko) und wurde auf Standard-Kategorien repariert.');
    }
  } else {
    const allKeys = Array.from(new Set([...Object.keys(DEFAULT_BOOKING_CATEGORIES), ...Object.keys(rawCats)]));
    allKeys.forEach(k => {
      const cleanKey = cleanControlChars(k);
      if (!cleanKey) return;
      const val = rawCats[k];
      let arr = [];
      if (Array.isArray(val)) {
        val.forEach((entry, eIdx) => {
          const s = cleanControlChars(entry);
          if (!s) {
            pushIssue('warn', 'EMPTY_CATEGORY_ITEM', `settings.bookingCategories.${cleanKey}[${eIdx}]`, `Leerer oder ungültiger Kategorie-Eintrag unter "${cleanKey}" entfernt.`);
          } else {
            arr.push(s);
          }
        });
      } else if (typeof val === 'string') {
        // Freitext statt Array -> sauber an Komma/Semikolon splitten!
        arr = val.split(/[,;]+/).map(cleanControlChars).filter(Boolean);
        pushIssue('critical', 'FREETEXT_CATEGORY_LIST', `settings.bookingCategories.${cleanKey}`, `Kategorie-Liste für "${cleanKey}" war als Freitext-String statt Array gespeichert (Crash-Gefahr) → in ${arr.length} Listeneinträge konvertiert.`);
      } else if (val !== undefined && val !== null) {
        pushIssue('critical', 'INVALID_CATEGORY_LIST', `settings.bookingCategories.${cleanKey}`, `Ungültiger Datentyp in bookingCategories["${cleanKey}"] repariert.`);
      }
      const defaults = DEFAULT_BOOKING_CATEGORIES[cleanKey] || [];
      cleanBookingCats[cleanKey] = Array.from(new Set([...arr, ...(arr.length === 0 ? defaults : [])]));
    });
  }
  project.settings.bookingCategories = cleanBookingCats;

  // Lookup-Map (case-insensitive) für bekannte Buchungskategorien je Typ
  const catCanonicalByType = {};
  Object.keys(cleanBookingCats).forEach(tKey => {
    const m = new Map();
    (cleanBookingCats[tKey] || []).forEach(c => m.set(c.toLowerCase(), c));
    catCanonicalByType[tKey] = m;
  });

  // 4. Strukturbaum (banks -> categories -> assets) rekursiv prüfen & reparieren
  if (!Array.isArray(project.banks)) {
    project.banks = [];
    pushIssue('critical', 'INVALID_BANKS_ARR', 'banks', 'Projekt-Wurzel "banks" war kein Array und wurde repariert.');
  }

  const seenNodeIds = new Set();
  const validAssetIds = new Set();

  const sanitizeNode = (node, depth = 0, parentPath = '') => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      pushIssue('critical', 'CORRUPT_TREE_NODE', parentPath || 'banks', 'Ungültiger/leerer Knoten aus dem Strukturbaum entfernt.');
      return null;
    }

    // Node-ID prüfen & deduplizieren
    let nid = cleanControlChars(node.id);
    if (!nid || seenNodeIds.has(nid)) {
      const oldId = nid;
      nid = makeSanId(depth === 0 ? 'bank' : (node.type || 'node'), idSeq++);
      pushIssue('warn', 'MISSING_OR_DUP_NODE_ID', `${parentPath}/${node.name || '?'}`, oldId ? `Doppelte Knoten-ID "${oldId}" neu vergeben.` : `Fehlende Knoten-ID ergänzt.`);
      node.id = nid;
    }
    seenNodeIds.add(nid);

    // Node-Typ prüfen (bank / category / asset)
    const rawType = cleanControlChars(node.type).toLowerCase();
    let nType = rawType;
    if (!['bank', 'category', 'asset'].includes(nType)) {
      if (depth === 0) nType = 'bank';
      else if (Array.isArray(node.bookings) || Array.isArray(node.balances) || node.assetClass || node.ticker) nType = 'asset';
      else nType = 'category';
      pushIssue('critical', 'INVALID_NODE_TYPE', `${parentPath}/${node.name || nid}`, `Ungültiger Knotentyp "${node.type}" auf "${nType}" korrigiert.`);
      node.type = nType;
    } else if (node.type !== nType) {
      node.type = nType;
    }

    // Node-Name prüfen
    const cleanName = cleanControlChars(node.name);
    if (!cleanName) {
      node.name = nType === 'bank' ? 'Unbenannte Bank' : (nType === 'category' ? 'Kategorie' : 'Unbenanntes Asset');
      pushIssue('warn', 'EMPTY_NODE_NAME', `${parentPath}/${nid}`, `Fehlender Knotenname auf "${node.name}" gesetzt.`);
    } else if (cleanName !== node.name) {
      node.name = cleanName;
    }

    const nodePath = parentPath ? `${parentPath} › ${node.name}` : node.name;

    if (nType === 'asset') {
      validAssetIds.add(node.id);

      // Asset-Klasse prüfen (Freitext-Klassen sauber reparieren!)
      const acRes = inferAssetClass(node.assetClass, customClassIds, node.name);
      if (acRes.fixed) {
        pushIssue('critical', 'INVALID_ASSET_CLASS', nodePath, acRes.reason || `Ungültige Anlageklasse "${node.assetClass}" auf "${acRes.value}" korrigiert.`, true, { id: node.id, name: node.name });
        node.assetClass = acRes.value;
      }

      // Währung prüfen
      const curRes = normalizeCurrency(node.currency || baseCur, baseCur);
      if (curRes.fixed) {
        pushIssue('warn', 'INVALID_ASSET_CURRENCY', nodePath, `Währung "${node.currency}" auf "${curRes.value}" normalisiert.`, true, { id: node.id, name: node.name });
        node.currency = curRes.value;
      }

      // Wechselkurs prüfen
      const fxNum = parseSafeNumber(node.exchangeRate, 1);
      if (node.currency === baseCur) {
        if (Number(node.exchangeRate) !== 1 && node.exchangeRate !== undefined) {
          node.exchangeRate = 1;
        }
      } else if (!(fxNum > 0)) {
        pushIssue('warn', 'INVALID_FX_RATE', nodePath, `Ungültiger Wechselkurs "${node.exchangeRate}" auf 1 gesetzt.`, true, { id: node.id, name: node.name });
        node.exchangeRate = 1;
      } else if (typeof node.exchangeRate !== 'number') {
        node.exchangeRate = fxNum;
      }

      // Preis & Stückzahl prüfen
      if (node.price !== undefined && node.price !== null && node.price !== '') {
        const pNum = parseSafeNumber(node.price, 0);
        if (!Number.isFinite(pNum) || pNum < 0) {
          pushIssue('warn', 'INVALID_ASSET_PRICE', nodePath, `Ungültiger Preis "${node.price}" bereinigt.`, true, { id: node.id, name: node.name });
          node.price = 0;
        } else if (typeof node.price !== 'number') {
          node.price = pNum;
        }
      }
      if (node.shares !== undefined && node.shares !== null && node.shares !== '') {
        const sNum = parseSafeNumber(node.shares, 0);
        if (!Number.isFinite(sNum) || sNum < 0) {
          pushIssue('warn', 'INVALID_ASSET_SHARES', nodePath, `Ungültige Stückzahl "${node.shares}" bereinigt.`, true, { id: node.id, name: node.name });
          node.shares = 0;
        } else if (typeof node.shares !== 'number') {
          node.shares = sNum;
        }
      }

      // Balances-Array prüfen
      if (!Array.isArray(node.balances)) {
        if (node.balances !== undefined) {
          pushIssue('critical', 'INVALID_BALANCES_ARR', nodePath, 'node.balances war kein Array und wurde repariert.', true, { id: node.id, name: node.name });
        }
        node.balances = [];
      } else {
        const cleanBals = [];
        node.balances.forEach((bal, bIdx) => {
          if (!bal || typeof bal !== 'object') {
            pushIssue('critical', 'CORRUPT_BALANCE', `${nodePath} › Salden[${bIdx}]`, 'Ungültiger Salden-Eintrag entfernt.', true, { id: node.id, name: node.name });
            return;
          }
          if (!cleanControlChars(bal.id)) bal.id = makeSanId('bal', idSeq++);
          const dRes = normalizeIsoDate(bal.date, todayIso);
          if (dRes.fixed) {
            pushIssue('warn', 'INVALID_BALANCE_DATE', `${nodePath} › Saldo`, `Salden-Datum "${bal.date}" auf "${dRes.value}" korrigiert.`, true, { id: node.id, name: node.name });
            bal.date = dRes.value;
          }
          const amt = parseSafeNumber(bal.amount, NaN);
          if (!Number.isFinite(amt)) {
            pushIssue('critical', 'NAN_BALANCE_AMOUNT', `${nodePath} › Saldo ${bal.date}`, `Ungültiger Saldenbetrag "${bal.amount}" auf 0 gesetzt.`, true, { id: node.id, name: node.name });
            bal.amount = 0;
          } else if (typeof bal.amount !== 'number') {
            bal.amount = amt;
          }
          cleanBals.push(bal);
        });
        node.balances = cleanBals;
      }

      // Bookings-Array prüfen (inkl. Freitext-Kategorien, Typen, Zahlen, Daten & Splits!)
      if (!Array.isArray(node.bookings)) {
        if (node.bookings !== undefined) {
          pushIssue('critical', 'INVALID_BOOKINGS_ARR', nodePath, 'node.bookings war kein Array und wurde repariert.', true, { id: node.id, name: node.name });
        }
        node.bookings = [];
      } else {
        const cleanBks = [];
        const seenBkIds = new Set();
        node.bookings.forEach((bk, bIdx) => {
          if (!bk || typeof bk !== 'object') {
            pushIssue('critical', 'CORRUPT_BOOKING', `${nodePath} › Buchung[${bIdx}]`, 'Ungültige/leere Buchung entfernt.', true, { id: node.id, name: node.name });
            return;
          }
          let bid = cleanControlChars(bk.id);
          if (!bid || seenBkIds.has(bid)) {
            bid = makeSanId('bk', idSeq++);
            bk.id = bid;
          }
          seenBkIds.add(bid);

          const dRes = normalizeIsoDate(bk.date, todayIso);
          if (dRes.fixed) {
            pushIssue('warn', 'INVALID_BOOKING_DATE', `${nodePath} › Buchung`, `Buchungsdatum "${bk.date}" auf "${dRes.value}" korrigiert.`, true, { id: node.id, name: node.name });
            bk.date = dRes.value;
          }

          const rawAmt = parseSafeNumber(bk.amount, NaN);
          if (!Number.isFinite(rawAmt)) {
            pushIssue('critical', 'NAN_BOOKING_AMOUNT', `${nodePath} › ${bk.date}`, `Ungültiger Buchungsbetrag "${bk.amount}" auf 0 gesetzt.`, true, { id: node.id, name: node.name });
            bk.amount = 0;
          } else if (typeof bk.amount !== 'number') {
            bk.amount = rawAmt;
          }

          // Buchungstyp normalisieren
          const tRes = normalizeBookingType(bk.type, bk.amount);
          if (tRes.fixed) {
            const origTypeStr = cleanControlChars(bk.type);
            if (origTypeStr && !cleanControlChars(bk.comment).includes(origTypeStr)) {
              bk.comment = cleanControlChars(`${bk.comment || ''} [Typ: ${origTypeStr}]`);
            }
            pushIssue('critical', 'INVALID_BOOKING_TYPE', `${nodePath} › ${bk.date}`, `Ungültiger Buchungstyp "${bk.type}" auf "${tRes.value}" korrigiert.`, true, { id: node.id, name: node.name });
            bk.type = tRes.value;
          }

          // Buchungs-Kategorie (subCategory) prüfen — verhindert Crashes bei kaputtem Freitext / Nicht-Strings / nicht registrierten Kategorien!
          const rawSub = bk.subCategory;
          if (rawSub !== undefined && rawSub !== null && typeof rawSub !== 'string') {
            const fallbackSub = (cleanBookingCats[bk.type] && cleanBookingCats[bk.type][0]) || 'Sonstiges';
            pushIssue('critical', 'NON_STRING_SUBCATEGORY', `${nodePath} › ${bk.date}`, `Ungültige Kategorie (Datentyp ${typeof rawSub}) auf "${fallbackSub}" repariert.`, true, { id: node.id, name: node.name });
            bk.subCategory = fallbackSub;
          } else {
            const cleanSub = cleanControlChars(rawSub);
            if (cleanSub) {
              // Prüfe gegen registrierte Kategorien dieses Typs
              const typeMap = catCanonicalByType[bk.type] || new Map();
              const canonical = typeMap.get(cleanSub.toLowerCase());
              const hasBrokenChars = /[<>{}\[\]\\]|^\d+$/.test(cleanSub) || cleanSub.length > 52;
              if (canonical) {
                if (canonical !== rawSub) bk.subCategory = canonical;
              } else if (hasBrokenChars) {
                const fallbackSub = (cleanBookingCats[bk.type] && cleanBookingCats[bk.type].includes('Sonstiges')) ? 'Sonstiges' : ((cleanBookingCats[bk.type] && cleanBookingCats[bk.type][0]) || 'Sonstiges');
                if (!cleanControlChars(bk.comment).includes(cleanSub.slice(0, 30))) {
                  bk.comment = cleanControlChars(`${bk.comment || ''} [Kat: ${cleanSub.slice(0, 60)}]`);
                }
                pushIssue('critical', 'INVALID_FREETEXT_SUBCATEGORY', `${nodePath} › ${bk.date}`, `Ungültige Freitext-Kategorie "${cleanSub.slice(0, 40)}" auf "${fallbackSub}" bereinigt (Original im Kommentar gesichert).`, true, { id: node.id, name: node.name });
                bk.subCategory = fallbackSub;
              } else {
                // Saubere benutzerdefinierte Freitext-Kategorie -> sicher in settings.bookingCategories[bk.type] aufnehmen,
                // damit alle Dropdowns, Reports & Filter konsistent arbeiten und niemals crashen!
                if (!bk._isAutoValuation && !cleanSub.toLowerCase().includes('auto-anpassung')) {
                  if (!cleanBookingCats[bk.type]) cleanBookingCats[bk.type] = [];
                  cleanBookingCats[bk.type].push(cleanSub);
                  if (!catCanonicalByType[bk.type]) catCanonicalByType[bk.type] = new Map();
                  catCanonicalByType[bk.type].set(cleanSub.toLowerCase(), cleanSub);
                  pushIssue('info', 'UNREGISTERED_FREETEXT_SUBCATEGORY', `${nodePath} › ${bk.date}`, `Freitext-Kategorie "${cleanSub}" sauber in den Buchungskategorien ("${bk.type}") registriert.`, true, { id: node.id, name: node.name });
                }
                bk.subCategory = cleanSub;
              }
            } else if (rawSub !== '' && rawSub !== undefined) {
              bk.subCategory = '';
            }
          }

          // Numerische Zusatzfelder absichern
          ['shares', 'price', 'courtage', 'stampDuty', 'otherFees', 'withholdingTax', 'additionalTaxRetention', 'fees', 'taxes'].forEach(field => {
            if (bk[field] !== undefined && bk[field] !== null && bk[field] !== '') {
              const numVal = parseSafeNumber(bk[field], NaN);
              if (!Number.isFinite(numVal)) {
                pushIssue('warn', 'NAN_BOOKING_FIELD', `${nodePath} › ${bk.date}`, `Ungültiger Zahlenwert in "${field}" (${bk[field]}) bereinigt.`, true, { id: node.id, name: node.name });
                delete bk[field];
              } else if (typeof bk[field] !== 'number') {
                bk[field] = numVal;
              }
            }
          });

          // Split-Validierung & numerische Normalisierung
          if (bk.type === 'Split') {
            const sf = parseSafeNumber(bk.splitFrom, 1);
            const st = parseSafeNumber(bk.splitTo, 1);
            const sr = parseSafeNumber(bk.splitRatio, sf > 0 ? st / sf : 0);
            if (!(sf > 0) || !(st > 0) || !(sr > 0)) {
              pushIssue('critical', 'INVALID_SPLIT_RATIO', `${nodePath} › ${bk.date}`, `Defektes Split-Verhältnis (${bk.splitFrom}:${bk.splitTo}) auf 1:1 abgesichert.`, true, { id: node.id, name: node.name });
              bk.splitFrom = 1; bk.splitTo = 1; bk.splitRatio = 1;
            } else {
              const normRatio = Number((sr > 0 ? sr : (st / sf)).toFixed(6));
              if (typeof bk.splitFrom !== 'number' || typeof bk.splitTo !== 'number' || typeof bk.splitRatio !== 'number') {
                bk.splitFrom = sf;
                bk.splitTo = st;
                bk.splitRatio = normRatio;
              }
            }
          }

          // Booking FX absichern
          if (bk.bookingExchangeRate !== undefined && bk.bookingExchangeRate !== null && bk.bookingExchangeRate !== '') {
            const bfx = parseSafeNumber(bk.bookingExchangeRate, 1);
            if (!(bfx > 0)) {
              bk.bookingExchangeRate = 1;
              pushIssue('warn', 'INVALID_BOOKING_FX', `${nodePath} › ${bk.date}`, 'Ungültiger Buchungs-Wechselkurs auf 1 gesetzt.', true, { id: node.id, name: node.name });
            } else if (typeof bk.bookingExchangeRate !== 'number') {
              bk.bookingExchangeRate = bfx;
            }
          }

          if (bk.comment !== undefined && bk.comment !== null && typeof bk.comment !== 'string') {
            bk.comment = cleanControlChars(bk.comment);
          }

          cleanBks.push(bk);
        });
        node.bookings = cleanBks;
      }
    } else {
      // Bank oder Kategorie: children muss Array sein
      if (node.children !== undefined && !Array.isArray(node.children)) {
        pushIssue('critical', 'INVALID_CHILDREN_ARR', nodePath, 'children-Feld war kein Array und wurde repariert.');
        node.children = [];
      }
      node.children = (node.children || []).map(ch => sanitizeNode(ch, depth + 1, nodePath)).filter(Boolean);
    }

    return node;
  };

  project.banks = project.banks.map(b => sanitizeNode(b, 0, '')).filter(Boolean);

  // 5. Budget-Struktur prüfen
  if (!project.budget || typeof project.budget !== 'object' || Array.isArray(project.budget)) {
    project.budget = { incomeSources: [], expenses: [], subscriptions: [] };
    pushIssue('warn', 'INVALID_BUDGET_OBJ', 'budget', 'Fehlendes/ungültiges budget-Objekt repariert.');
  }
  ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => {
    if (!Array.isArray(project.budget[grp])) {
      project.budget[grp] = [];
      pushIssue('warn', 'INVALID_BUDGET_ARR', `budget.${grp}`, `budget.${grp} war kein Array und wurde repariert.`);
      return;
    }
    project.budget[grp] = project.budget[grp].filter(item => item && typeof item === 'object').map((item, idx) => {
      if (!cleanControlChars(item.id)) item.id = makeSanId(`bud_${grp}`, idSeq++);
      if (!cleanControlChars(item.name)) {
        item.name = `Position ${idx + 1}`;
        pushIssue('warn', 'EMPTY_BUDGET_NAME', `budget.${grp}[${idx}]`, 'Fehlender Name einer Budget-Position ergänzt.');
      }
      const origBudgetAmt = item.amount;
      const amt = parseSafeNumber(origBudgetAmt, NaN);
      if (!Number.isFinite(amt)) {
        item.amount = 0;
        pushIssue('critical', 'NAN_BUDGET_AMOUNT', `budget.${grp} › ${item.name}`, `Ungültiger Budget-Betrag "${origBudgetAmt}" auf 0 gesetzt.`);
      } else if (typeof item.amount !== 'number') {
        item.amount = amt;
      }
      const freqLow = cleanControlChars(item.frequency || 'monthly').toLowerCase();
      if (!VALID_BUDGET_FREQS.has(freqLow)) {
        pushIssue('warn', 'INVALID_BUDGET_FREQ', `budget.${grp} › ${item.name}`, `Ungültige Budget-Frequenz "${item.frequency}" auf "monthly" normalisiert.`);
        item.frequency = 'monthly';
      } else if (item.frequency !== freqLow && item.frequency !== undefined) {
        item.frequency = freqLow;
      }
      if (grp !== 'incomeSources' && item.ruleCategory) {
        const rcLow = cleanControlChars(item.ruleCategory).toLowerCase();
        if (!VALID_RULE_CATS.has(rcLow)) {
          pushIssue('warn', 'INVALID_BUDGET_RULE_CAT', `budget.${grp} › ${item.name}`, `Ungültige 50/30/20-Kategorie "${item.ruleCategory}" auf "needs" normalisiert.`);
          item.ruleCategory = 'needs';
        } else if (item.ruleCategory !== rcLow) {
          item.ruleCategory = rcLow;
        }
      }
      if (item.category !== undefined && item.category !== null && typeof item.category !== 'string') {
        item.category = cleanControlChars(item.category);
      }
      return item;
    });
  });

  // 6. Daueraufträge (recurringBookings) auf verwaiste Referenzen, NaN-Beträge, Daten & Typen prüfen
  if (project.recurringBookings !== undefined && !Array.isArray(project.recurringBookings)) {
    project.recurringBookings = [];
    pushIssue('critical', 'INVALID_RECURRING_ARR', 'recurringBookings', 'recurringBookings war kein Array und wurde repariert.');
  } else if (Array.isArray(project.recurringBookings)) {
    project.recurringBookings = project.recurringBookings.filter(r => r && typeof r === 'object').map((r, idx) => {
      if (!cleanControlChars(r.id)) r.id = makeSanId('rec', idSeq++);
      const origRecAmt = r.amount;
      const recAmt = parseSafeNumber(origRecAmt, NaN);
      if (!Number.isFinite(recAmt)) {
        r.amount = 0;
        pushIssue('critical', 'NAN_RECURRING_AMOUNT', `recurringBookings[${idx}]`, `Ungültiger Betrag "${origRecAmt}" im Dauerauftrag "${r.name || r.id}" auf 0 gesetzt.`);
      } else if (typeof r.amount !== 'number') {
        r.amount = recAmt;
      }
      if (r.startDate) {
        const sd = normalizeIsoDate(r.startDate, todayIso);
        if (sd.fixed) {
          pushIssue('warn', 'INVALID_RECURRING_DATE', `recurringBookings[${idx}]`, `Startdatum "${r.startDate}" im Dauerauftrag "${r.name || r.id}" auf "${sd.value}" korrigiert.`);
          r.startDate = sd.value;
        }
      }
      if (r.type) {
        const rt = normalizeBookingType(r.type, r.amount);
        if (rt.fixed) {
          pushIssue('warn', 'INVALID_RECURRING_TYPE', `recurringBookings[${idx}]`, `Ungültiger Typ "${r.type}" im Dauerauftrag "${r.name || r.id}" auf "${rt.value}" korrigiert.`);
          r.type = rt.value;
        }
      }
      if (r.assetId && !validAssetIds.has(r.assetId) && r.active !== false) {
        r.active = false;
        pushIssue('warn', 'ORPHANED_RECURRING_RULE', `recurringBookings[${idx}]`, `Dauerauftrag "${r.name || r.id}" verwies auf ein gelöschtes Konto und wurde sicher pausiert.`);
      }
      if (r.targetAssetId && !validAssetIds.has(r.targetAssetId)) {
        r.targetAssetId = '';
        pushIssue('warn', 'ORPHANED_RECURRING_TARGET', `recurringBookings[${idx}]`, `Gegenkonto eines Dauerauftrags ("${r.name || r.id}") existiert nicht mehr und wurde entkoppelt.`);
      }
      return r;
    });
  }

  // 7. Weitere Top-Level-Arrays absichern
  ['scenarios', 'alerts', 'plugins', 'tradingAgentLog', 'tradingAgentHistory'].forEach(arrKey => {
    if (project[arrKey] !== undefined && !Array.isArray(project[arrKey])) {
      project[arrKey] = [];
      pushIssue('warn', 'INVALID_TOP_ARRAY', arrKey, `Feld "${arrKey}" war kein Array und wurde repariert.`);
    }
  });

  const criticalCount = issues.filter(i => i.severity === 'critical').length;
  const warningsCount = issues.filter(i => i.severity === 'warn').length;

  return {
    project: dryRun ? rawProject : project,
    report: {
      totalIssues: issues.length,
      fixedCount,
      criticalCount,
      warningsCount,
      infoCount: issues.filter(i => i.severity === 'info').length,
      issues,
      timestamp: new Date().toISOString()
    }
  };
};

const DatasetSanitizer = {
  sanitizeProjectData,
  analyzeProjectData: (rawProject) => sanitizeProjectData(rawProject, { dryRun: true }).report,
  VALID_SYSTEM_ASSET_CLASSES,
  VALID_BOOKING_TYPES,
  DEFAULT_BOOKING_CATEGORIES
};

if (typeof window !== 'undefined') {
  window.FinBundleDatasetSanitizer = DatasetSanitizer;
}

module.exports = DatasetSanitizer;
