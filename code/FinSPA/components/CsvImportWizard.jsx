const React = require('react');
const { useState, useEffect, useMemo, useRef } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('./Icons.jsx') || window.Icon || (({name}) => <span>[{name}]</span>);
const DataEngine = safeRequire('../data/DataEngine.jsx') || window.__FinSPAModules?.['data/DataEngine.jsx']?.exports || window.DataEngine || {};
const CsvEngine = safeRequire('./CsvEngine.jsx') || safeRequire('../components/CsvEngine.jsx') || window.CsvEngine || {};
const BrokerCsvPresets = (() => {
    try {
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const k = Object.keys(window.__FinSPAModules).find(x => x === 'components/BrokerCsvPresets.js' || x.endsWith('/BrokerCsvPresets.js'));
            if (k && typeof window.require === 'function') return window.require(k);
        }
    } catch (e) {}
    try { return require('./BrokerCsvPresets.js'); } catch (e) { return (typeof window !== 'undefined' && window.FinBundleBrokerPresets) || null; }
})();
const FormattedDateInput = (() => {
    try {
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const k = Object.keys(window.__FinSPAModules).find(x => x === 'components/FormattedDateInput.jsx' || x.endsWith('/FormattedDateInput.jsx'));
            if (k && typeof window.require === 'function') {
                const m = window.require(k);
                if (m) return m.default || m;
            }
        }
    } catch (e) {}
    try { const m = require('./FormattedDateInput.jsx'); if (m) return m.default || m; } catch (e) {}
    return ({ value, onChange, className, disabled }) => <input type="date" value={value || ''} onChange={onChange} className={className} disabled={disabled} />;
})();

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const makeUniqueBookingId = (idx = 0) => {
    const rand = Math.random().toString(36).substring(2, 8);
    return `imp_${Date.now()}_${idx}_${rand}`;
};

// Robuster Zahlenparser (CH: 1'234.50 / 1’234.50 / 1 234.50, DE: 1.234,50, US: 1,234.50, Accounting: (45.20), Trailing Minus: 45.20-)
const parseNumberRobust = (raw) => {
    if (raw === null || raw === undefined || raw === '') return 0;
    if (typeof raw === 'number') return isFinite(raw) ? raw : 0;

    let s = String(raw).trim();
    if (!s) return 0;

    let isNegative = false;
    if (/^\(.*\)$/.test(s)) {
        isNegative = true;
        s = s.slice(1, -1).trim();
    }
    if (s.endsWith('-')) {
        isNegative = true;
        s = s.slice(0, -1).trim();
    }
    if (s.startsWith('-')) {
        isNegative = true;
        s = s.slice(1).trim();
    } else if (s.startsWith('+')) {
        s = s.slice(1).trim();
    }

    // Währungscodes & Leerzeichen/Apostrophe entfernen
    s = s.replace(/\b[A-Z]{3}\b/gi, '').replace(/[CHF€$£¥\s\u00A0\u0027\u2019\u0060\u00B4_]/g, '');

    const hasComma = s.includes(',');
    const hasDot = s.includes('.');

    if (hasComma && hasDot) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            // DE-Format: 1.234,56
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            // US-Format: 1,234.56
            s = s.replace(/,/g, '');
        }
    } else if (hasComma) {
        const parts = s.split(',');
        if (parts.length === 2 && parts[1].length <= 4) {
            s = parts[0] + '.' + parts[1];
        } else {
            s = s.replace(/,/g, '');
        }
    }

    const num = parseFloat(s);
    if (!isFinite(num)) return 0;
    return isNegative ? -Math.abs(num) : num;
};

// Robuster Datumsparser (ISO, DD.MM.YYYY, DD.MM.YY, DD/MM/YYYY, YYYY/MM/DD, Timestamps)
const parseDateRobust = (raw) => {
    if (!raw) return '';
    let s = String(raw).trim().replace(/^"|"$/g, '');
    if (!s) return '';

    // Zeitanteil entfernen (z.B. "2026-12-18T10:15:00" oder "18.12.2026 14:30")
    s = s.split('T')[0].split(' ')[0].trim();

    // YYYY-MM-DD oder YYYY/MM/DD oder YYYY.MM.DD
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (m) {
        const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
        if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
            return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    // DD.MM.YYYY oder DD/MM/YYYY oder DD-MM-YYYY (CH/EU)
    m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    if (m) {
        let d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
        if (y < 100) y += (y >= 70 ? 1900 : 2000);
        // Falls zweiter Wert > 12 (US MM/DD/YYYY)
        if (mo > 12 && d <= 12) {
            const tmp = d; d = mo; mo = tmp;
        }
        if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
            return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    // YYYYMMDD kompakt
    m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m) {
        return `${m[1]}-${m[2]}-${m[3]}`;
    }

    // Fallback an CsvEngine.parseDate, falls vorhanden
    if (typeof CsvEngine.parseDate === 'function') {
        const fallback = CsvEngine.parseDate(raw);
        if (fallback && /^\d{4}-\d{2}-\d{2}$/.test(fallback)) return fallback;
    }
    return '';
};

const normalizeTypeRobust = (rawType, amountNum = 0, fallbackText = '') => {
    const combined = `${rawType || ''} ${fallbackText || ''}`.toLowerCase();
    const raw = String(rawType || '').toLowerCase().trim();

    if (raw.includes('split') || combined.includes('aktiensplit')) return 'Split';
    if (raw.includes('divid') || raw.includes('ausschüttung') || raw.includes('ausschuettung')) return 'Dividende';
    if (raw.includes('zins') || raw.includes('interest')) return 'Zinszahlung';
    if (raw.includes('gebühr') || raw.includes('gebuehr') || raw.includes('kommission') || raw.includes('fee') || raw.includes('courtage') || raw.includes('spesen')) return 'Gebühr';
    if (raw.includes('verkauf') || raw === 'sell') return 'Verkauf';
    if (raw.includes('kauf') || raw === 'buy') return 'Kauf';
    if (raw.includes('wertanpassung') || raw.includes('bewertung')) return 'Wertanpassung';
    if (raw.includes('auszahlung') || raw.includes('belastung') || raw.includes('lastschrift') || raw.includes('debit') || raw.includes('bezahlung') || raw.includes('kartenzahlung')) return 'Auszahlung';
    if (raw.includes('einzahlung') || raw.includes('gutschrift') || raw.includes('credit') || raw.includes('lohn') || raw.includes('gehalt')) return 'Einzahlung';

    if (typeof CsvEngine.normalizeType === 'function' && raw) {
        const fromEngine = CsvEngine.normalizeType(rawType);
        if (fromEngine) {
            if (fromEngine === 'Einzahlung' && amountNum < 0) return 'Auszahlung';
            return fromEngine;
        }
    }

    return amountNum < 0 ? 'Auszahlung' : 'Einzahlung';
};

const guessSubCategory = (type, text, bookingCategories) => {
    const s = String(text || '').toLowerCase();
    const catsForType = bookingCategories?.[type] || [];

    const matchExisting = (keywordList, fallbackLabel) => {
        for (const kw of keywordList) {
            const found = catsForType.find(c => c.toLowerCase().includes(kw));
            if (found) return found;
        }
        return fallbackLabel;
    };

    if (type === 'Dividende' || s.includes('dividende')) return matchExisting(['divid'], 'Dividenden');
    if (type === 'Zinszahlung' || s.includes('zins')) return matchExisting(['zins'], 'Zinsen');
    if (type === 'Gebühr' || s.includes('gebühr') || s.includes('spesen') || s.includes('courtage')) return matchExisting(['gebühr', 'fee'], 'Gebühren');
    if (s.includes('lohn') || s.includes('gehalt') || s.includes('salär') || s.includes('salary')) return matchExisting(['lohn', 'gehalt'], 'Lohn');
    if (s.includes('migros') || s.includes('coop') || s.includes('aldi') || s.includes('lidl') || s.includes('denner') || s.includes('volg') || s.includes('spar')) return matchExisting(['lebensmittel', 'food', 'grocer'], 'Lebensmittel');
    if (s.includes('sbb') || s.includes('bls') || s.includes('bernmobil') || s.includes('tankstelle') || s.includes('shell') || s.includes('bp ') || s.includes('avia') || s.includes('parking')) return matchExisting(['verkehr', 'mobilit', 'transport'], 'Verkehr');
    if (s.includes('swisscom') || s.includes('salt') || s.includes('sunrise') || s.includes('wingo') || s.includes('galaxus mobile')) return matchExisting(['telekom', 'handy', 'internet'], 'Telekommunikation');
    if (s.includes('steuer') || s.includes('tax') || s.includes('finanzverwaltung')) return matchExisting(['steuer', 'tax'], 'Steuern');
    if (s.includes('krankenkasse') || s.includes('css') || s.includes('helsana') || s.includes('swica') || s.includes('sanitas') || s.includes('visana') || s.includes('mobiliar') || s.includes('axa') || s.includes('zurich') || s.includes('versicherung')) return matchExisting(['versicher'], 'Versicherungen');
    if (s.includes('miete') || s.includes('wohnung') || s.includes('nebenkosten')) return matchExisting(['miete', 'wohn'], type === 'Einzahlung' ? 'Mieteinnahmen' : 'Wohnen');
    if (s.includes('übertrag') || s.includes('umbuchung') || s.includes('transfer')) return matchExisting(['umbuchung', 'transfer'], type === 'Einzahlung' ? 'Umbuchung Eingang' : 'Umbuchung Ausgang');
    if (s.includes('kreditkarte') || s.includes('viseca') || s.includes('cembra') || s.includes('cornercard') || s.includes('mastercard') || s.includes('visa')) return matchExisting(['kreditkarte'], 'Kreditkartenabrechnung');

    if (catsForType.includes('Sonstiges')) return 'Sonstiges';
    return catsForType[0] || 'Sonstiges';
};

const normalizeFingerprintText = (str) => String(str || '').toLowerCase().replace(/\s+/g, ' ').trim();

// Robuster CSV-Parser (Quote-sicher, BOM-bereinigt)
const parseCSVTextRobust = (csvText, delim) => {
    const cleanText = String(csvText || '').replace(/^\uFEFF/, '');
    const rows = [];
    let currentRow = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
        const c = cleanText[i];
        const nextC = cleanText[i + 1];

        if (inQuotes) {
            if (c === '"') {
                if (nextC === '"') {
                    currentCell += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                currentCell += c;
            }
        } else {
            if (c === '"') {
                inQuotes = true;
            } else if (c === delim) {
                currentRow.push(currentCell.trim());
                currentCell = '';
            } else if (c === '\n' || c === '\r') {
                if (c === '\r' && nextC === '\n') i++;
                if (currentRow.length > 0 || currentCell.trim() !== '') {
                    currentRow.push(currentCell.trim());
                    rows.push(currentRow);
                }
                currentRow = [];
                currentCell = '';
            } else {
                currentCell += c;
            }
        }
    }

    if (currentRow.length > 0 || currentCell.trim() !== '') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
    }

    return rows;
};

const detectDelimiter = (text) => {
    const sampleLines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, 10).filter(l => l.trim().length > 0);
    const counts = { ';': 0, ',': 0, '\t': 0 };
    sampleLines.forEach(line => {
        counts[';'] += (line.match(/;/g) || []).length;
        counts[','] += (line.match(/,/g) || []).length;
        counts['\t'] += (line.match(/\t/g) || []).length;
    });
    if (counts['\t'] > counts[';'] && counts['\t'] > counts[',']) return '\t';
    return counts[';'] >= counts[','] ? ';' : ',';
};

const guessColumnMapping = (parsedRows, headerIdx) => {
    const guessMap = {};
    const hdrRow = parsedRows[headerIdx] || [];
    hdrRow.forEach((headerRaw, idx) => {
        const header = String(headerRaw || '').replace(/^\uFEFF/, '').toLowerCase().trim();
        if (!header) {
            if (idx > 0 && String(hdrRow[idx - 1] || '').toLowerCase().trim() === 'änderung') {
                guessMap[idx] = 'amountIn';
            }
            return;
        }
        if (header.includes('datum') || header.includes('date') || header.includes('valuta') || header.includes('buchungstag')) {
            if (!Object.values(guessMap).includes('date')) guessMap[idx] = 'date';
        } else if (header === 'typ' || header.includes('transaktionsart') || header.includes('aktion') || header === 'type') {
            guessMap[idx] = 'type';
        } else if (header.includes('kategorie') || header.includes('category') || header.includes('rubrik')) {
            guessMap[idx] = 'subCategory';
        } else if (header.includes('notiz') || header.includes('kommentar') || header.includes('referenz') || header.includes('verwendungszweck') || header.includes('mitteilung')) {
            guessMap[idx] = 'comment';
        } else if (header.includes('produkt') || header.includes('asset') || header.includes('name') || header.includes('isin') || header.includes('avisierungstext') || header.includes('buchungstext') || header.includes('beschreibung') || header.includes('text') || header.includes('empfänger') || header.includes('begünstigter')) {
            if (!Object.values(guessMap).includes('asset')) guessMap[idx] = 'asset';
            else if (!Object.values(guessMap).includes('comment')) guessMap[idx] = 'comment';
        } else if (header === 'wert' || header.includes('betrag') || header.includes('total') || header.includes('umsatz') || header.includes('bewegung') || header === 'amount') {
            guessMap[idx] = 'amount';
        } else if (header === 'gutschrift' || header.includes('eingang') || header.includes('haben') || header === 'credit') {
            guessMap[idx] = 'amountIn';
        } else if (header.includes('lastschrift') || header.includes('belastung') || header.includes('ausgang') || header.includes('soll') || header === 'debit') {
            guessMap[idx] = 'amountOut';
        } else if (header.includes('wechselkurs') || header.includes('fx') || header === 'devisenkurs') {
            guessMap[idx] = 'fxRate';
        } else if (header.includes('währung') || header.includes('currency') || header === 'whg' || header === 'änderung') {
            guessMap[idx] = 'currency';
        } else if (header.includes('menge') || header.includes('stück') || header.includes('anzahl') || header === 'qty' || header === 'shares') {
            guessMap[idx] = 'shares';
        } else if (header === 'kurs' || header.includes('price') || header.includes('preis')) {
            guessMap[idx] = 'price';
        } else if (header === 'isin' || header === 'identifier' || header === 'wkn') {
            guessMap[idx] = 'isin';
        } else if (header === 'symbol' || header === 'ticker') {
            guessMap[idx] = 'ticker';
        } else if (header.includes('gebühr') || header.includes('gebuehr') || header === 'fee' || header === 'fees' || header.includes('courtage') || header.includes('kommission') || header === 'kosten' || header === 'costs') {
            guessMap[idx] = 'fees';
        } else if (header === 'tax' || header === 'taxes' || header.includes('steuer') || header.includes('withholding')) {
            guessMap[idx] = 'taxes';
        }
    });
    return guessMap;
};

const CsvImportWizard = ({ data, updateTreeData, setModalObj, showToast, t }) => {
    const [step, setStep] = useState(1);
    const [fileTypeLabel, setFileTypeLabel] = useState('CSV');
    const [rawFileBuffer, setRawFileBuffer] = useState(null);
    const [encoding, setEncoding] = useState('auto'); // 'auto' | 'utf-8' | 'windows-1252'
    const [detectedEncodingLabel, setDetectedEncodingLabel] = useState('UTF-8');

    const [allRows, setAllRows] = useState([]);
    const [config, setConfig] = useState({ delimiter: ';', headerRow: 0, startRow: 1 });
    const [colMapping, setColMapping] = useState({});
    const [selectedPresetId, setSelectedPresetId] = useState('auto');
    const [detectedPresetInfo, setDetectedPresetInfo] = useState(null);

    const [previewData, setPreviewData] = useState([]);
    const [importErrors, setImportErrors] = useState([]);

    const [importMode, setImportMode] = useState('single_asset');
    // 'skip_exact' (Standard: nur exakte Duplikate abwählen; 2x gleicher Betrag am selben Tag werden BEIDE importiert!),
    // 'import_all' (Alle importieren, Duplikat-Filter komplett aus),
    // 'skip_date_amount' (Frequenzbasierte Prüfung auf Datum + Typ + Betrag)
    const [duplicatePolicy, setDuplicatePolicy] = useState('skip_exact');
    const [previewSearch, setPreviewSearch] = useState('');

    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const bookingCategories = data?.settings?.bookingCategories || DataEngine.defaultBookingCategories || {
        'Einzahlung': ['Lohn', 'Dividenden', 'Zinsen', 'Verkauf', 'Mieteinnahmen', 'Umbuchung Eingang', 'Sonstiges'],
        'Auszahlung': ['Steuern', 'Gebühren', 'Lebensmittel', 'Telekommunikation', 'Versicherungen', 'Verkehr', 'Umbuchung Ausgang', 'Sonstiges']
    };

    const availableAssets = useMemo(() => {
        const list = [];
        const traverse = (nodes, bankName = '', catName = '') => {
            (nodes || []).forEach(n => {
                if (n.type === 'bank') traverse(n.children || [], n.name, catName);
                else if (n.type === 'category') traverse(n.children || [], bankName, n.name);
                else if (n.type === 'asset') {
                    list.push({
                        id: n.id,
                        name: n.name,
                        path: `${bankName}${catName ? ' ➔ ' + catName : ''} ➔ ${n.name}`,
                        currency: n.currency || baseCurrency,
                        exchangeRate: n.exchangeRate || 1,
                        assetClass: n.assetClass || 'cash',
                        isin: n.isin || '',
                        ticker: n.ticker || '',
                        bookings: n.bookings || []
                    });
                }
            });
        };
        traverse(data?.banks || []);
        return list;
    }, [data?.banks, baseCurrency]);

    const availableCategories = useMemo(() => {
        const list = [];
        (data?.banks || []).forEach(bank => {
            (bank.children || []).forEach(cat => {
                if (cat.type === 'category') {
                    list.push({ id: `${bank.id}|${cat.id}`, path: `${bank.name} ➔ ${cat.name}` });
                }
            });
        });
        return list;
    }, [data?.banks]);

    const [selectedAssetId, setSelectedAssetId] = useState(() => (availableAssets.length > 0 ? availableAssets[0].id : ''));
    const [selectedCategoryId, setSelectedCategoryId] = useState(() => (availableCategories.length > 0 ? availableCategories[0].id : 'new_import'));

    useEffect(() => {
        if (!selectedAssetId && availableAssets.length > 0) {
            setSelectedAssetId(availableAssets[0].id);
        }
    }, [availableAssets, selectedAssetId]);

    const step2ScrollRef = useRef(null);
    const dragScrollState = useRef({ isDown: false, startX: 0, scrollLeft: 0 });

    const scrollTableHorizontally = (delta) => {
        if (step2ScrollRef.current) step2ScrollRef.current.scrollBy({ left: delta, behavior: 'smooth' });
    };

    const handleTableMouseDown = (e) => {
        if (!step2ScrollRef.current) return;
        const tag = (e.target.tagName || '').toLowerCase();
        if (['select', 'option', 'input', 'button'].includes(tag)) return;
        dragScrollState.current = {
            isDown: true,
            startX: e.pageX - step2ScrollRef.current.offsetLeft,
            scrollLeft: step2ScrollRef.current.scrollLeft
        };
    };

    const handleTableMouseLeaveOrUp = () => { dragScrollState.current.isDown = false; };

    const handleTableMouseMove = (e) => {
        if (!dragScrollState.current.isDown || !step2ScrollRef.current) return;
        e.preventDefault();
        const x = e.pageX - step2ScrollRef.current.offsetLeft;
        const walk = (x - dragScrollState.current.startX) * 1.4;
        step2ScrollRef.current.scrollLeft = dragScrollState.current.scrollLeft - walk;
    };

    const handleHeaderWheel = (e) => {
        if (!step2ScrollRef.current) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            step2ScrollRef.current.scrollLeft += e.deltaY;
        }
    };

    // Dekodiert ArrayBuffer automatisch als UTF-8 (strict) oder fällt sauber auf Windows-1252 (Schweizer Banken) zurück
    const decodeBuffer = (buffer, mode = 'auto') => {
        if (mode === 'windows-1252') {
            return { text: new TextDecoder('windows-1252').decode(buffer), used: 'Windows-1252' };
        }
        if (mode === 'utf-8') {
            return { text: new TextDecoder('utf-8').decode(buffer), used: 'UTF-8' };
        }
        try {
            const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
            return { text, used: 'UTF-8' };
        } catch (e) {
            return { text: new TextDecoder('windows-1252').decode(buffer), used: 'Windows-1252 (Auto)' };
        }
    };

    const parseCsvFromText = (text, forcedDelimiter = null, forcedPresetId = null) => {
        const activePresetChoice = forcedPresetId !== null ? forcedPresetId : selectedPresetId;
        const explicitPresetObj = (BrokerCsvPresets && activePresetChoice && activePresetChoice !== 'auto')
            ? (BrokerCsvPresets.BROKER_PRESETS || []).find(p => p.id === activePresetChoice)
            : null;
        const delim = forcedDelimiter || (explicitPresetObj ? explicitPresetObj.delimiter : detectDelimiter(text));
        let parsedRows = parseCSVTextRobust(text, delim);
        if (!forcedDelimiter && parsedRows.length > 0 && parsedRows[0].length <= 2) {
            const autoDelim = detectDelimiter(text);
            if (autoDelim !== delim) {
                parsedRows = parseCSVTextRobust(text, autoDelim);
            }
        }
        if (parsedRows.length < 2) {
            if (showToast) showToast(safeT('errCsvEmpty', 'Datei ist leer oder hat kein gültiges Format.'), 'error');
            return false;
        }

        const effectiveDelim = parsedRows[0]?.length > 2 ? (forcedDelimiter || detectDelimiter(text)) : delim;

        let presetMatch = null;
        if (BrokerCsvPresets) {
            if (activePresetChoice && activePresetChoice !== 'auto' && typeof BrokerCsvPresets.applyPresetToRows === 'function') {
                presetMatch = BrokerCsvPresets.applyPresetToRows(activePresetChoice, parsedRows, 0);
            } else if (typeof BrokerCsvPresets.detectBrokerPreset === 'function') {
                presetMatch = BrokerCsvPresets.detectBrokerPreset(parsedRows);
            }
        }

        if (presetMatch && presetMatch.colMapping && Object.keys(presetMatch.colMapping).length >= 2) {
            setAllRows(parsedRows);
            setConfig({ delimiter: effectiveDelim, headerRow: presetMatch.headerRow, startRow: presetMatch.startRow });
            setColMapping(presetMatch.colMapping);
            setDetectedPresetInfo(presetMatch);
            setSelectedPresetId(presetMatch.presetId);
            if (presetMatch.preset?.importMode) {
                setImportMode(presetMatch.preset.importMode);
            }
            if (showToast && activePresetChoice === 'auto') {
                showToast(`${safeT('wizPresetAutoDetected', 'Broker-Profil erkannt')}: ${presetMatch.preset.name} (${Math.round(presetMatch.confidence * 100)}%)`, 'success');
            }
            return true;
        }

        setDetectedPresetInfo(null);
        let guessHeaderIdx = 0;
        for (let i = 0; i < Math.min(parsedRows.length, 25); i++) {
            const rowStr = parsedRows[i].join(' ').toLowerCase();
            if (
                (rowStr.includes('datum') || rowStr.includes('date') || rowStr.includes('valuta')) &&
                (rowStr.includes('betrag') || rowStr.includes('gutschrift') || rowStr.includes('belastung') || rowStr.includes('typ') || rowStr.includes('änderung') || rowStr.includes('amount') || rowStr.includes('umsatz') || rowStr.includes('proceeds'))
            ) {
                guessHeaderIdx = i;
                break;
            }
        }

        const guessMap = guessColumnMapping(parsedRows, guessHeaderIdx);
        setAllRows(parsedRows);
        setConfig({ delimiter: effectiveDelim, headerRow: guessHeaderIdx, startRow: guessHeaderIdx + 1 });
        setColMapping(guessMap);
        return true;
    };

    const handleSelectBrokerPresetInStep2 = (nextPresetId) => {
        setSelectedPresetId(nextPresetId);
        if (!rawFileBuffer) return;
        const presetObj = BrokerCsvPresets?.BROKER_PRESETS?.find(p => p.id === nextPresetId);
        const encToUse = presetObj?.encoding || encoding;
        const { text, used } = decodeBuffer(rawFileBuffer, encToUse);
        setEncoding(encToUse);
        setDetectedEncodingLabel(used);
        parseCsvFromText(text, null, nextPresetId === 'auto' ? 'auto' : nextPresetId);
    };

    // CAMT.053 Parser inkl. Batch-<TxDtls> (Sammelbuchungen!) und <DtTm>
    const parseCamt053 = (xmlText) => {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
        const entries = xmlDoc.getElementsByTagName('Ntry');
        const results = [];
        let seq = 0;

        const firstText = (node, tag) => {
            if (!node) return '';
            const el = node.getElementsByTagName(tag)[0];
            return el ? String(el.textContent || '').trim() : '';
        };

        const extractDt = (node) => {
            const bookgDtNode = node.getElementsByTagName('BookgDt')[0] || node.getElementsByTagName('ValDt')[0];
            if (!bookgDtNode) return '';
            const rawDt = firstText(bookgDtNode, 'Dt') || firstText(bookgDtNode, 'DtTm');
            return parseDateRobust(rawDt);
        };

        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const entryAmtNode = entry.getElementsByTagName('Amt')[0];
            const entryCdtDbtInd = firstText(entry, 'CdtDbtInd');
            const dt = extractDt(entry);
            const entryAddtlNtryInf = firstText(entry, 'AddtlNtryInf');

            const txDtlsList = entry.getElementsByTagName('TxDtls');
            // Falls ein <Ntry> mehrere <TxDtls> mit eigenen Beträgen enthält (Sammelbuchung), jede Einzelbuchung auslesen!
            const useTxDtls = txDtlsList.length > 1;
            const units = useTxDtls ? Array.from(txDtlsList) : [entry];

            units.forEach((unit) => {
                const amtNode = unit.getElementsByTagName('Amt')[0] || entryAmtNode;
                const cdtDbtInd = firstText(unit, 'CdtDbtInd') || entryCdtDbtInd;
                const isDebit = cdtDbtInd === 'DBIT';

                const cdtrNode = unit.getElementsByTagName('Cdtr')[0];
                const dbtrNode = unit.getElementsByTagName('Dbtr')[0];
                const cdtrNm = firstText(cdtrNode, 'Nm');
                const dbtrNm = firstText(dbtrNode, 'Nm');
                const counterParty = (isDebit ? cdtrNm : dbtrNm) || cdtrNm || dbtrNm || '';

                const ustrd = firstText(unit, 'Ustrd');
                const addtlTxInf = firstText(unit, 'AddtlTxInf');
                const ref = firstText(unit, 'Ref') || firstText(unit, 'AcctSvcrRef') || firstText(unit, 'EndToEndId');

                const textParts = [];
                if (ustrd) textParts.push(ustrd);
                if (ref && ref.toUpperCase() !== 'NOTPROVIDED') textParts.push(`Ref: ${ref}`);
                if (addtlTxInf && !textParts.includes(addtlTxInf)) textParts.push(addtlTxInf);
                if (!useTxDtls && entryAddtlNtryInf && !textParts.includes(entryAddtlNtryInf)) textParts.push(entryAddtlNtryInf);

                const assetParts = [];
                if (counterParty) assetParts.push(counterParty);
                if (textParts.length > 0) assetParts.push(textParts.join(', '));

                const assetStr = assetParts.join(' - ').trim().substring(0, 180) || safeT('txtCamtDefaultBooking', 'CAMT.053 Buchung');
                if (amtNode && dt) {
                    const amount = Math.abs(parseNumberRobust(amtNode.textContent));
                    const currency = amtNode.getAttribute('Ccy') || baseCurrency;
                    const entryType = isDebit ? 'Auszahlung' : 'Einzahlung';

                    results.push({
                        _originalIndex: seq++,
                        date: dt,
                        type: entryType,
                        asset: assetStr,
                        subCategory: guessSubCategory(entryType, assetStr, bookingCategories),
                        comment: '',
                        amount,
                        currency,
                        fxRate: '',
                        shares: '',
                        price: '',
                        rawType: entryType,
                        selected: true
                    });
                }
            });
        }
        return results;
    };

    // MT940 Parser (inkl. korrekter RC/RD Storno-Logik!)
    const parseMT940 = (text) => {
        let mtCurrency = baseCurrency;
        const currMatch = text.match(/:6[02][FM]:[CD]\d{6}([A-Z]{3})/);
        if (currMatch) mtCurrency = currMatch[1];

        const lines = text.split(/\r?\n/);
        const results = [];
        let currentEntry = null;
        let seq = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line.startsWith(':61:')) {
                if (currentEntry) { results.push(currentEntry); currentEntry = null; }

                const match = line.match(/^:61:(\d{6})(?:\d{4})?(RC|RD|C|D)([A-Z]{1})?([\d,.]+)/);
                if (match) {
                    const dateStr = match[1];
                    const typeInd = match[2];
                    const amountVal = Math.abs(parseNumberRobust(match[4]));

                    const yy = parseInt(dateStr.substring(0, 2), 10);
                    const year = (yy >= 70 ? 1900 : 2000) + yy;
                    const month = dateStr.substring(2, 4);
                    const day = dateStr.substring(4, 6);

                    // C = Gutschrift, RD = Storno Belastung (positiv); D = Belastung, RC = Storno Gutschrift (negativ)
                    const isCredit = (typeInd === 'C' || typeInd === 'RD');
                    const entryType = isCredit ? 'Einzahlung' : 'Auszahlung';
                    currentEntry = {
                        _originalIndex: seq++,
                        date: `${year}-${month}-${day}`,
                        type: entryType,
                        amount: amountVal,
                        currency: mtCurrency,
                        asset: '',
                        subCategory: '',
                        comment: '',
                        fxRate: '',
                        shares: '',
                        price: '',
                        rawType: entryType,
                        selected: true
                    };
                }
            } else if (line.startsWith(':86:')) {
                if (currentEntry) currentEntry.asset += line.substring(4) + ' ';
            } else if (line.startsWith(':')) {
                if (currentEntry) { results.push(currentEntry); currentEntry = null; }
            } else {
                if (currentEntry) currentEntry.asset += line + ' ';
            }
        }
        if (currentEntry) results.push(currentEntry);

        const defaultMtText = safeT('txtMt940DefaultBooking', 'MT940 Buchung');
        results.forEach(p => {
            p.asset = p.asset.trim().substring(0, 180) || defaultMtText;
            p.subCategory = guessSubCategory(p.type, p.asset, bookingCategories);
        });
        return results;
    };

    // Frequenzbasierte Duplikat-Analyse: Vergleicht NUR gegen bereits bestehende Buchungen im Zielkonto (niemals gegen andere Zeilen im selben CSV!)
    const applyDuplicateAnalysis = (rows, targetAssetId, mode, policy) => {
        if (!rows || rows.length === 0) return [];
        if (policy === 'import_all') {
            return rows.map(r => ({ ...r, duplicateStatus: 'none', selected: true }));
        }

        const targetAsset = mode === 'single_asset' ? availableAssets.find(a => a.id === targetAssetId) : null;
        const existingBookings = mode === 'single_asset'
            ? (targetAsset?.bookings || []).filter(b => !b._isAutoValuation)
            : availableAssets.flatMap(a => (a.bookings || []).filter(b => !b._isAutoValuation));

        // Häufigkeitszähler (Multiset): Wenn am 12.10. 0 Buchungen à CHF 14.00 existieren und die CSV 2 Zeilen à CHF 14.00 enthält -> BEIDE bleiben 'none' (neu)!
        // Wenn 1 Buchung à CHF 14.00 existiert und die CSV 2 Zeilen enthält -> nur die 1. wird als Duplikat markiert, die 2. bleibt 'none' (neu)!
        const strictQuota = {};
        const looseQuota = {};

        existingBookings.forEach(b => {
            const amtKey = Math.abs(Number(b.amount || 0)).toFixed(2);
            const looseKey = `${b.date}|${b.type}|${amtKey}`;
            const txtKey = normalizeFingerprintText(b.comment || b.subCategory || '');
            const strictKey = `${looseKey}|${txtKey}`;
            looseQuota[looseKey] = (looseQuota[looseKey] || 0) + 1;
            strictQuota[strictKey] = (strictQuota[strictKey] || 0) + 1;
        });

        return rows.map(row => {
            const amtKey = Math.abs(Number(row.amount || 0)).toFixed(2);
            const looseKey = `${row.date}|${row.type}|${amtKey}`;
            const combinedRowText = normalizeFingerprintText(
                row.comment ? `${row.asset || ''} ${row.comment}` : (row.asset || row.subCategory || '')
            );
            const strictKey = `${looseKey}|${combinedRowText}`;

            let status = 'none';
            if ((strictQuota[strictKey] || 0) > 0) {
                strictQuota[strictKey] -= 1;
                if ((looseQuota[looseKey] || 0) > 0) looseQuota[looseKey] -= 1;
                status = 'exact';
            } else if ((looseQuota[looseKey] || 0) > 0) {
                looseQuota[looseKey] -= 1;
                status = 'possible';
            }

            let autoSelect = true;
            if (policy === 'skip_exact' && status === 'exact') autoSelect = false;
            if (policy === 'skip_date_amount' && (status === 'exact' || status === 'possible')) autoSelect = false;

            return {
                ...row,
                duplicateStatus: status,
                selected: autoSelect
            };
        });
    };

    // Re-Analyse sobald Zielkonto, Modus oder Duplikat-Regel in Schritt 3 geändert wird
    useEffect(() => {
        if (step === 3 && previewData.length > 0) {
            setPreviewData(prev => applyDuplicateAnalysis(prev, selectedAssetId, importMode, duplicatePolicy));
        }
    }, [selectedAssetId, importMode, duplicatePolicy]);

    const handleFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const fileName = file.name.toLowerCase();
        const reader = new FileReader();
        reader.onload = (event) => {
            const buffer = event.target.result;
            setRawFileBuffer(buffer);
            const { text, used } = decodeBuffer(buffer, 'auto');
            setEncoding('auto');
            setDetectedEncodingLabel(used);
            setImportErrors([]);

            const trimmed = text.replace(/^\uFEFF/, '').trim();
            const isXML = fileName.endsWith('.xml') || trimmed.startsWith('<?xml') || trimmed.includes('<BkToCstmrStmt');
            const isMT940 = fileName.endsWith('.mt940') || fileName.endsWith('.sta') || (fileName.endsWith('.txt') && (trimmed.startsWith('{1:') || trimmed.includes(':20:') && trimmed.includes(':61:')));

            if (isXML) {
                setFileTypeLabel('CAMT.053');
                const parsedCamt = parseCamt053(text);
                if (parsedCamt.length === 0) setImportErrors([safeT('errCamtNoEntries', 'Konnte keine gültigen Buchungen (Ntry) in der CAMT-Datei finden.')]);
                setPreviewData(applyDuplicateAnalysis(parsedCamt, selectedAssetId, importMode, duplicatePolicy));
                setStep(3);
                return;
            }

            if (isMT940) {
                setFileTypeLabel('MT940');
                const parsedMt = parseMT940(text);
                if (parsedMt.length === 0) setImportErrors([safeT('errMt940NoEntries', 'Konnte keine gültigen Buchungen (:61:) in der MT940-Datei finden.')]);
                setPreviewData(applyDuplicateAnalysis(parsedMt, selectedAssetId, importMode, duplicatePolicy));
                setStep(3);
                return;
            }

            setFileTypeLabel('CSV');
            if (parseCsvFromText(text)) {
                setStep(2);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    const handleReparseCsvSettings = (nextDelim, nextEncoding) => {
        if (!rawFileBuffer) return;
        const { text, used } = decodeBuffer(rawFileBuffer, nextEncoding);
        setEncoding(nextEncoding);
        setDetectedEncodingLabel(used);
        parseCsvFromText(text, nextDelim);
    };

    const generatePreview = () => {
        const preview = [];
        const errors = [];
        const dataRows = allRows.slice(config.startRow);

        const getMappedFields = (row) => {
            const map = { date: '', type: '', asset: '', isin: '', ticker: '', subCategory: '', comment: '', amount: '', amountIn: '', amountOut: '', currency: '', fxRate: '', shares: '', price: '', fees: '', taxes: '' };
            row.forEach((cell, idx) => {
                const targetField = colMapping[idx];
                if (!targetField) return;
                // Falls mehrere Spalten auf dasselbe Textfeld gemappt werden (z.B. comment), sauber zusammenführen!
                if (['asset', 'comment'].includes(targetField) && map[targetField] && cell) {
                    map[targetField] = `${map[targetField]} | ${cell}`;
                } else {
                    map[targetField] = cell;
                }
            });
            return map;
        };

        dataRows.forEach((row, relativeIdx) => {
            if (row.length === 0 || row.every(c => String(c || '').trim() === '')) return;

            const fields = getMappedFields(row);
            const actualRowIndex = config.startRow + relativeIdx + 1;
            const parsedDate = parseDateRobust(fields.date);

            // Betrags-Erkennung FIX: 0.00 in amountIn darf amountOut NICHT blockieren!
            let finalAmount = 0;
            let hasValidAmount = false;

            const amtNum = fields.amount && String(fields.amount).trim() !== '' ? parseNumberRobust(fields.amount) : null;
            const inNum = fields.amountIn && String(fields.amountIn).trim() !== '' ? parseNumberRobust(fields.amountIn) : null;
            const outNum = fields.amountOut && String(fields.amountOut).trim() !== '' ? parseNumberRobust(fields.amountOut) : null;

            if (amtNum !== null && (Math.abs(amtNum) > 0 || (inNum === null && outNum === null))) {
                finalAmount = amtNum;
                hasValidAmount = true;
            } else if (inNum !== null && Math.abs(inNum) > 0) {
                finalAmount = Math.abs(inNum);
                hasValidAmount = true;
            } else if (outNum !== null && Math.abs(outNum) > 0) {
                finalAmount = -Math.abs(outNum);
                hasValidAmount = true;
            } else if (inNum !== null || outNum !== null) {
                finalAmount = 0;
                hasValidAmount = true;
            }

            if (!parsedDate) {
                const dateErrPattern = safeT('errRowInvalidDate', 'Zeile {row}: Ungültiges Datum ({value})');
                errors.push(dateErrPattern.replace('{row}', actualRowIndex).replace('{value}', fields.date || safeT('labelEmpty', 'Leer')));
                return;
            }

            if (!hasValidAmount) {
                errors.push(`${safeT('wizColRow', 'Zeile')} ${actualRowIndex}: ${safeT('errRowNoAmount', 'Kein gültiger Betrag gefunden')}`);
                return;
            }

            const assetTextClean = fields.asset ? fields.asset.replace(/^"|"$/g, '').trim() : '';
            const commentClean = fields.comment ? fields.comment.replace(/^"|"$/g, '').trim() : '';
            const activePId = detectedPresetInfo?.presetId || (selectedPresetId !== 'auto' ? selectedPresetId : '');
            const entryType = (BrokerCsvPresets && typeof BrokerCsvPresets.normalizeBrokerType === 'function')
                ? BrokerCsvPresets.normalizeBrokerType(fields.type, finalAmount, `${assetTextClean} ${commentClean}`, activePId)
                : normalizeTypeRobust(fields.type, finalAmount, `${assetTextClean} ${commentClean}`);

            let parsedShares = fields.shares ? parseNumberRobust(fields.shares) : '';
            let parsedPrice = fields.price ? parseNumberRobust(fields.price) : '';

            if (!parsedShares || !parsedPrice) {
                const textMatch = `${fields.type || ''} ${assetTextClean} ${commentClean}`.match(/(?:Kauf|Verkauf|Buy|Sell)\s+([\d.'’,]+)\s+(?:zu je|à|@)\s+([\d.'’,]+)/i);
                if (textMatch) {
                    parsedShares = parseNumberRobust(textMatch[1]);
                    parsedPrice = parseNumberRobust(textMatch[2]);
                }
            }

            const rawAmountText = fields.amount || fields.amountIn || fields.amountOut || '';
            let detectedCurrency = fields.currency ? fields.currency.trim().toUpperCase().substring(0, 3) : '';
            if (!detectedCurrency && rawAmountText) {
                const currMatch = String(rawAmountText).match(/\b([A-Z]{3})\b/);
                if (currMatch) detectedCurrency = currMatch[1];
            }

            const mappedSubCat = fields.subCategory ? fields.subCategory.trim() : '';
            const autoSubCat = mappedSubCat || guessSubCategory(entryType, `${assetTextClean} ${commentClean}`, bookingCategories);
            const parsedFx = fields.fxRate ? parseNumberRobust(fields.fxRate) : '';
            const parsedFees = fields.fees ? Math.abs(parseNumberRobust(fields.fees)) : 0;
            const parsedTaxes = fields.taxes ? Math.abs(parseNumberRobust(fields.taxes)) : 0;
            const rawIsin = fields.isin ? fields.isin.replace(/^["']|["']$/g, '').trim().toUpperCase() : '';
            const rawTicker = fields.ticker ? fields.ticker.replace(/^["']|["']$/g, '').trim().toUpperCase() : '';

            preview.push({
                _originalIndex: actualRowIndex,
                date: parsedDate,
                type: entryType,
                asset: assetTextClean || rawTicker || rawIsin || commentClean || safeT('txtCsvDefaultBooking', 'Buchung / Text'),
                isin: rawIsin,
                ticker: rawTicker,
                subCategory: autoSubCat,
                comment: commentClean && commentClean !== assetTextClean ? commentClean : '',
                amount: Math.abs(finalAmount),
                currency: detectedCurrency || baseCurrency,
                fxRate: parsedFx > 0 ? parsedFx : '',
                shares: parsedShares !== '' ? Math.abs(parsedShares) : '',
                price: parsedPrice !== '' ? Math.abs(parsedPrice) : '',
                fees: parsedFees > 0 ? parsedFees : '',
                taxes: parsedTaxes > 0 ? parsedTaxes : '',
                rawType: fields.type,
                selected: true
            });
        });

        setPreviewData(applyDuplicateAnalysis(preview, selectedAssetId, importMode, duplicatePolicy));
        setImportErrors(errors);
        setStep(3);
    };

    const handleRowEdit = (index, field, value) => {
        setPreviewData(prevData => {
            const newData = [...prevData];
            newData[index] = { ...newData[index], [field]: value };
            return newData;
        });
    };

    const handleRowDelete = (index) => {
        setPreviewData(prevData => prevData.filter((_, i) => i !== index));
    };

    const toggleAllRows = (e) => {
        const isChecked = e.target.checked;
        setPreviewData(prevData => prevData.map(row => ({ ...row, selected: isChecked })));
    };

    // Transparenter, verlustfreier Direkt-Import: Importiert GARANTIERT 100% der vom Benutzer angehakten Zeilen – auch bei mehreren identischen Beträgen am selben Tag!
    const processImport = () => {
        const rowsToImport = previewData.filter(item => item.selected !== false);
        if (rowsToImport.length === 0) {
            if (showToast) showToast(safeT('warnNoEntriesSelected', 'Es wurden keine Einträge zum Importieren ausgewählt.'), 'warning');
            return;
        }

        try {
            const updatedBanks = JSON.parse(JSON.stringify(data?.banks || []));
            let importedCount = 0;

            if (importMode === 'single_asset') {
                if (!selectedAssetId) {
                    throw new Error(safeT('errSelectTargetAccount', 'Bitte zuerst ein Ziel-Konto auswählen.'));
                }

                let foundTarget = false;
                const attachToAsset = (nodes) => {
                    for (let i = 0; i < (nodes || []).length; i++) {
                        const n = nodes[i];
                        if (n.id === selectedAssetId) {
                            foundTarget = true;
                            if (!Array.isArray(n.bookings)) n.bookings = [];
                            const isForeign = n.currency && n.currency !== baseCurrency;
                            const defaultFx = isForeign ? (parseNumberRobust(n.exchangeRate) || 1) : 1;

                            // Höchste bestehende customOrder je Datum bestimmen, damit die Reihenfolge gleicher Tagesbuchungen exakt bleibt
                            const maxOrderByDate = {};
                            n.bookings.forEach(b => {
                                const cur = Number(b.customOrder || 0);
                                if (b.date && (maxOrderByDate[b.date] === undefined || cur > maxOrderByDate[b.date])) {
                                    maxOrderByDate[b.date] = cur;
                                }
                            });

                            rowsToImport.forEach((row, idx) => {
                                const nextOrder = (maxOrderByDate[row.date] ?? -1) + 1;
                                maxOrderByDate[row.date] = nextOrder;

                                const fullComment = row.comment
                                    ? (row.asset && row.asset !== row.comment ? `${row.asset} — ${row.comment}` : row.comment)
                                    : (row.asset || '');

                                const bookingObj = {
                                    id: makeUniqueBookingId(idx),
                                    date: row.date || getLocalTodayStr(),
                                    type: row.type || 'Einzahlung',
                                    subCategory: row.subCategory || guessSubCategory(row.type || 'Einzahlung', fullComment, bookingCategories),
                                    comment: fullComment,
                                    amount: Math.abs(parseNumberRobust(row.amount)),
                                    bookingExchangeRate: row.fxRate ? parseNumberRobust(row.fxRate) : defaultFx,
                                    customOrder: nextOrder
                                };

                                if (row.shares !== '' && Number(row.shares) > 0) bookingObj.shares = Math.abs(parseNumberRobust(row.shares));
                                if (row.price !== '' && Number(row.price) > 0) bookingObj.price = Math.abs(parseNumberRobust(row.price));
                                if (row.fees !== '' && Number(row.fees) > 0) {
                                    bookingObj.fees = Math.abs(parseNumberRobust(row.fees));
                                    if (['Kauf', 'Verkauf'].includes(bookingObj.type)) bookingObj.courtage = bookingObj.fees;
                                }
                                if (row.taxes !== '' && Number(row.taxes) > 0) {
                                    bookingObj.taxes = Math.abs(parseNumberRobust(row.taxes));
                                    if (bookingObj.type === 'Dividende') bookingObj.withholdingTax = bookingObj.taxes;
                                }

                                n.bookings.push(bookingObj);
                                importedCount++;
                            });
                            return;
                        }
                        if (n.children) attachToAsset(n.children);
                    }
                };

                attachToAsset(updatedBanks);
                if (!foundTarget) {
                    throw new Error(safeT('errTargetAccountNotFound', 'Ausgewähltes Ziel-Konto wurde nicht gefunden.'));
                }
            } else {
                // Broker / Multi-Asset Modus: Gruppiert nach Asset-Name und ordnet bestehende Assets zu oder legt neue an
                let targetCatNode = null;

                if (selectedCategoryId === 'new_import') {
                    const presetTitle = detectedPresetInfo?.preset?.name || fileTypeLabel;
                    const importBankName = `${presetTitle} Import (${getLocalTodayStr()})`;
                    const newCat = {
                        id: makeUniqueBookingId('cat'),
                        name: safeT('labelImportedPositions', 'Importierte Positionen'),
                        type: 'category',
                        children: []
                    };
                    const newBank = {
                        id: makeUniqueBookingId('bank'),
                        name: importBankName,
                        type: 'bank',
                        isArchived: false,
                        children: [newCat]
                    };
                    updatedBanks.push(newBank);
                    targetCatNode = newCat;
                } else {
                    const [bId, cId] = String(selectedCategoryId).split('|');
                    const bankNode = updatedBanks.find(b => b.id === bId);
                    targetCatNode = (bankNode?.children || []).find(c => c.id === cId);
                    if (!targetCatNode) {
                        throw new Error(safeT('errTargetCategoryNotFound', 'Ziel-Kategorie wurde nicht gefunden.'));
                    }
                    if (!Array.isArray(targetCatNode.children)) targetCatNode.children = [];
                }

                rowsToImport.forEach((row, idx) => {
                    const assetName = String(row.asset || safeT('txtCsvDefaultBooking', 'Import Asset')).trim();
                    const normName = assetName.toLowerCase();

                    const rowIsinNorm = String(row.isin || '').trim().toUpperCase();
                    const rowTickerNorm = String(row.ticker || '').trim().toUpperCase();
                    let assetNode = targetCatNode.children.find(a => {
                        if (a.type !== 'asset') return false;
                        if (rowIsinNorm && a.isin && String(a.isin).trim().toUpperCase() === rowIsinNorm) return true;
                        if (rowTickerNorm && a.ticker && String(a.ticker).trim().toUpperCase() === rowTickerNorm) return true;
                        return String(a.name || '').trim().toLowerCase() === normName;
                    });

                    const hasSecData = (row.shares !== '' && Number(row.shares) > 0) || Boolean(rowIsinNorm) || ['Kauf', 'Verkauf', 'Dividende', 'Split'].includes(row.type);

                    if (!assetNode) {
                        const guessedClass = hasSecData
                            ? (normName.includes('etf') || normName.includes('fund') || normName.includes('fonds') || normName.includes('ishares') || normName.includes('vanguard') ? 'fund' : 'stock')
                            : 'cash';
                        assetNode = {
                            id: makeUniqueBookingId(`asset_${idx}`),
                            name: assetName,
                            type: 'asset',
                            isin: rowIsinNorm || '',
                            ticker: rowTickerNorm || '',
                            assetClass: guessedClass,
                            currency: row.currency || baseCurrency,
                            exchangeRate: row.fxRate ? parseNumberRobust(row.fxRate) : 1,
                            price: row.price ? parseNumberRobust(row.price) : 0,
                            isLiquid: guessedClass === 'cash',
                            isArchived: false,
                            balances: [],
                            bookings: []
                        };
                        targetCatNode.children.push(assetNode);
                    } else {
                        if (rowIsinNorm && !assetNode.isin) assetNode.isin = rowIsinNorm;
                        if (rowTickerNorm && !assetNode.ticker) assetNode.ticker = rowTickerNorm;
                    }

                    if (!Array.isArray(assetNode.bookings)) assetNode.bookings = [];
                    const isForeign = assetNode.currency && assetNode.currency !== baseCurrency;
                    const defaultFx = isForeign ? (parseNumberRobust(assetNode.exchangeRate) || 1) : 1;

                    const bookingObj = {
                        id: makeUniqueBookingId(idx),
                        date: row.date || getLocalTodayStr(),
                        type: row.type || 'Kauf',
                        subCategory: row.subCategory || guessSubCategory(row.type || 'Kauf', `${assetName} ${row.comment || ''}`, bookingCategories),
                        comment: row.comment || '',
                        amount: Math.abs(parseNumberRobust(row.amount)),
                        bookingExchangeRate: row.fxRate ? parseNumberRobust(row.fxRate) : defaultFx,
                        customOrder: assetNode.bookings.length
                    };
                    if (row.shares !== '' && Number(row.shares) > 0) bookingObj.shares = Math.abs(parseNumberRobust(row.shares));
                    if (row.price !== '' && Number(row.price) > 0) {
                        bookingObj.price = Math.abs(parseNumberRobust(row.price));
                        assetNode.price = bookingObj.price;
                    }
                    if (row.fees !== '' && Number(row.fees) > 0) {
                        bookingObj.fees = Math.abs(parseNumberRobust(row.fees));
                        if (['Kauf', 'Verkauf'].includes(bookingObj.type)) bookingObj.courtage = bookingObj.fees;
                    }
                    if (row.taxes !== '' && Number(row.taxes) > 0) {
                        bookingObj.taxes = Math.abs(parseNumberRobust(row.taxes));
                        if (bookingObj.type === 'Dividende') bookingObj.withholdingTax = bookingObj.taxes;
                    }

                    assetNode.bookings.push(bookingObj);
                    importedCount++;
                });
            }

            updateTreeData({ banks: updatedBanks }, { historyLabel: `${detectedPresetInfo?.preset?.name || fileTypeLabel} Import` });
            if (showToast) {
                showToast(`${importedCount} ${safeT('msgImportSuccess', 'Buchungen erfolgreich importiert.')}`, 'success');
            }
            setModalObj(null);
        } catch (err) {
            console.error('[FinBundle Pro] CSV/Bank Import Error:', err);
            if (showToast) showToast(err.message, 'error');
        }
    };

    const maxCols = allRows.length > 0 ? Math.max(...allRows.map(r => r.length)) : 0;
    const selectedRows = previewData.filter(r => r.selected !== false);
    const selectedCount = selectedRows.length;
    const exactDupCount = previewData.filter(r => r.duplicateStatus === 'exact').length;
    const possibleDupCount = previewData.filter(r => r.duplicateStatus === 'possible').length;

    const previewSumIn = selectedRows.reduce((s, r) => s + (['Einzahlung', 'Dividende', 'Zinszahlung', 'Verkauf'].includes(r.type) ? Math.abs(Number(r.amount || 0)) : 0), 0);
    const previewSumOut = selectedRows.reduce((s, r) => s + (['Auszahlung', 'Kauf', 'Gebühr'].includes(r.type) ? Math.abs(Number(r.amount || 0)) : 0), 0);

    const visiblePreviewRows = previewData
        .map((row, idx) => ({ row, idx }))
        .filter(({ row }) => {
            if (!previewSearch.trim()) return true;
            const q = previewSearch.toLowerCase();
            return (
                String(row.date || '').toLowerCase().includes(q) ||
                String(row.asset || '').toLowerCase().includes(q) ||
                String(row.subCategory || '').toLowerCase().includes(q) ||
                String(row.comment || '').toLowerCase().includes(q) ||
                String(row.type || '').toLowerCase().includes(q) ||
                String(row.amount || '').toLowerCase().includes(q)
            );
        });

    const isAmountMapped = Object.values(colMapping).includes('amount') ||
                           Object.values(colMapping).includes('amountIn') ||
                           Object.values(colMapping).includes('amountOut');

    const stepLabel = fileTypeLabel === 'CSV'
        ? safeT('wizStepCounter', `Schritt ${step} von 3`).replace('{step}', step).replace('{total}', '3')
        : (step === 3 ? safeT('wizStepAutoExtracted', 'Automatisch extrahiert') : safeT('wizStepReady', 'Bereit'));

    const isAndroidSheet = Boolean(
        typeof window !== 'undefined' &&
        (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
    );

    const wizardNode = (
        <div className={`fixed inset-0 bg-slate-950/65 backdrop-blur-xs flex z-[205] ${isAndroidSheet ? 'items-end justify-center p-0' : 'items-center justify-center p-2 sm:p-4'}`} onClick={() => setModalObj(null)}>
            <div
                data-android-sheet={isAndroidSheet ? 'true' : undefined}
                onClick={e => e.stopPropagation()}
                className={`bg-white dark:bg-slate-900 shadow-2xl w-full flex flex-col overflow-hidden ${
                    isAndroidSheet
                        ? 'max-w-3xl rounded-t-3xl border-t border-slate-700/60 h-[93vh] max-h-[93vh]'
                        : 'max-w-6xl rounded-2xl border border-gray-200 dark:border-slate-700 h-[92vh] sm:h-[88vh] max-h-[92vh]'
                }`}
            >
                <style>{`
                  .csv-wizard-scroll {
                    scrollbar-width: auto;
                    scrollbar-color: #64748b #f1f5f9;
                  }
                  .dark .csv-wizard-scroll {
                    scrollbar-color: #64748b #0f172a;
                  }
                  .csv-wizard-scroll::-webkit-scrollbar { width: 10px; height: 12px; }
                  .csv-wizard-scroll::-webkit-scrollbar-track { background: rgba(148, 163, 184, 0.15); border-radius: 8px; }
                  .csv-wizard-scroll::-webkit-scrollbar-thumb { background-color: #64748b; border-radius: 8px; border: 2px solid transparent; background-clip: content-box; }
                  .csv-wizard-scroll::-webkit-scrollbar-thumb:hover { background-color: #3b82f6; }
                `}</style>

                <div className={isAndroidSheet
                    ? 'bg-slate-900 text-white px-4 pt-2.5 pb-3 border-b border-slate-800 shrink-0'
                    : 'px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex justify-between items-center shrink-0'
                }>
                    {isAndroidSheet && (
                        <div className="flex justify-center mb-2">
                            <span className="w-10 h-1 rounded-full bg-slate-600/80" />
                        </div>
                    )}
                    <div className="flex justify-between items-center gap-2.5 w-full">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                            <div className={isAndroidSheet
                                ? 'w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0'
                                : 'p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg text-blue-600 dark:text-blue-400 shrink-0'
                            }>
                                <Icon name="List" size={isAndroidSheet ? 16 : 20} className={isAndroidSheet ? 'text-white' : ''} />
                            </div>
                            <div className="min-w-0">
                                <h3 className={`font-extrabold flex items-center gap-2 truncate ${isAndroidSheet ? 'text-sm text-white' : 'text-base sm:text-lg text-slate-800 dark:text-white'}`}>
                                    <span className="truncate">{safeT('wizBankImportTitle', 'Bankdaten Import')}</span>
                                    <span className="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded-full shrink-0">{fileTypeLabel}</span>
                                    {step > 1 && fileTypeLabel === 'CSV' && (
                                        <span className="text-[10px] font-mono bg-gray-200 dark:bg-slate-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded hidden sm:inline shrink-0">
                                            {detectedEncodingLabel}
                                        </span>
                                    )}
                                </h3>
                                <div className={`text-[10.5px] font-medium truncate mt-0.5 ${isAndroidSheet ? 'text-sky-300/90' : 'text-gray-500'}`}>{stepLabel}</div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setModalObj(null)}
                            className={isAndroidSheet
                                ? 'w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors'
                                : 'text-gray-400 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0'
                            }
                        >
                            <Icon name="X" size={isAndroidSheet ? 15 : 22} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col min-h-0 min-w-0 p-0 bg-gray-50 dark:bg-slate-950">
                    {step === 1 && (
                        <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-12 px-6">
                            <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-1">
                                <Icon name="Upload" size={34} />
                            </div>
                            <h4 className="text-xl font-bold text-slate-800 dark:text-white">{safeT('wizSelectFile', 'Datei auswählen')}</h4>
                            <p className="text-sm text-gray-500 max-w-md">{safeT('wizSelectFileDesc', 'Lade einen Kontoauszug hoch. Unterstützt werden generische CSV-Dateien (UTF-8 & Windows-1252) sowie Bankstandards wie CAMT.053 (XML inkl. Sammelbuchungen) und MT940 (.sta/.txt).')}</p>

                            <div className="flex flex-wrap justify-center gap-2 mt-1">
                                <span className="bg-gray-200 dark:bg-slate-800 text-xs px-2.5 py-1 rounded text-gray-600 dark:text-gray-400 font-mono">.csv</span>
                                <span className="bg-blue-100 dark:bg-blue-900/30 text-xs px-2.5 py-1 rounded text-blue-700 dark:text-blue-400 font-mono border border-blue-200 dark:border-blue-800">.xml (CAMT.053)</span>
                                <span className="bg-emerald-100 dark:bg-emerald-900/30 text-xs px-2.5 py-1 rounded text-emerald-700 dark:text-emerald-400 font-mono border border-emerald-200 dark:border-emerald-800">.sta / .mt940</span>
                            </div>

                            {BrokerCsvPresets && Array.isArray(BrokerCsvPresets.BROKER_PRESETS) && (
                                <div className="w-full max-w-3xl mt-3 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 text-left space-y-2 shadow-xs">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                            <Icon name="Sliders" size={12} className="text-blue-600 dark:text-blue-400" />
                                            <span>{safeT('wizBrokerPresetsTitle', '1-Klick Broker- & Bank-CSV-Profile')}</span>
                                        </span>
                                        <span className="text-[10px] text-gray-400">{safeT('wizBrokerPresetsHint', 'Standard: Automatische Erkennung')}</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedPresetId('auto')}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${selectedPresetId === 'auto' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400'}`}
                                        >
                                            {safeT('wizPresetAuto', 'Auto-Erkennung')}
                                        </button>
                                        {BrokerCsvPresets.BROKER_PRESETS.map(pr => (
                                            <button
                                                key={pr.id}
                                                type="button"
                                                onClick={() => setSelectedPresetId(pr.id)}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${selectedPresetId === pr.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400'}`}
                                                title={`${pr.name} (${pr.badge})`}
                                            >
                                                {pr.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <label className="mt-6 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl cursor-pointer shadow-md transition-all">
                                <span className="flex items-center gap-2"><Icon name="FileText" size={18}/> {safeT('wizBtnSelectFile', 'Datei wählen')}</span>
                                <input type="file" accept=".csv,.xml,.txt,.mt940,.sta" className="hidden" onChange={handleFileUpload} />
                            </label>
                        </div>
                    )}

                    {step === 2 && fileTypeLabel === 'CSV' && (
                        <div className="flex-1 flex flex-col min-h-0 min-w-0 w-full overflow-hidden">
                            <div className="p-3.5 sm:p-4 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 flex flex-wrap gap-3 items-end shrink-0">
                                {BrokerCsvPresets && Array.isArray(BrokerCsvPresets.BROKER_PRESETS) && (
                                    <div>
                                        <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                            <span>{safeT('wizBrokerPresetLabel', 'Broker-Profil')}</span>
                                            {detectedPresetInfo?.confidence >= 0.6 && (
                                                <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[9px] font-mono">
                                                    {Math.round(detectedPresetInfo.confidence * 100)}% ✓
                                                </span>
                                            )}
                                        </label>
                                        <select
                                            value={selectedPresetId}
                                            onChange={(e) => handleSelectBrokerPresetInStep2(e.target.value)}
                                            className="p-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-300 dark:border-blue-800 rounded-lg outline-none text-xs font-bold text-blue-800 dark:text-blue-200 cursor-pointer"
                                        >
                                            <option value="auto">{safeT('wizPresetAuto', 'Auto-Erkennung')}</option>
                                            {BrokerCsvPresets.BROKER_PRESETS.map(pr => (
                                                <option key={pr.id} value={pr.id}>{pr.name} ({pr.badge})</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">{safeT('wizDelimiter', 'Trennzeichen')}</label>
                                    <select
                                        value={config.delimiter}
                                        onChange={(e) => handleReparseCsvSettings(e.target.value, encoding)}
                                        className="p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg outline-none text-xs font-bold text-slate-800 dark:text-slate-100"
                                    >
                                        <option value=";">Semikolon (;)</option>
                                        <option value=",">Komma (,)</option>
                                        <option value={'\t'}>Tabulator (\t)</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">{safeT('wizEncoding', 'Zeichensatz')}</label>
                                    <select
                                        value={encoding}
                                        onChange={(e) => handleReparseCsvSettings(config.delimiter, e.target.value)}
                                        className="p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg outline-none text-xs font-bold text-slate-800 dark:text-slate-100"
                                    >
                                        <option value="auto">Auto ({detectedEncodingLabel})</option>
                                        <option value="utf-8">UTF-8</option>
                                        <option value="windows-1252">Windows-1252 / ISO</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">{safeT('wizHeaderRow', 'Kopfzeile')}</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max={allRows.length}
                                        value={config.headerRow + 1}
                                        onChange={(e) => {
                                            const nextHdr = Math.max(0, (parseInt(e.target.value, 10) || 1) - 1);
                                            setConfig({ ...config, headerRow: nextHdr, startRow: Math.max(nextHdr + 1, config.startRow) });
                                            setColMapping(guessColumnMapping(allRows, nextHdr));
                                        }}
                                        className="w-20 p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg outline-none text-xs font-bold"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">{safeT('wizDataRow', 'Daten ab Zeile')}</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max={allRows.length}
                                        value={config.startRow + 1}
                                        onChange={(e) => setConfig({ ...config, startRow: Math.max(0, (parseInt(e.target.value, 10) || 1) - 1) })}
                                        className="w-20 p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg outline-none text-xs font-bold text-blue-600"
                                    />
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button type="button" onClick={() => scrollTableHorizontally(-360)} className="px-2.5 py-2 bg-gray-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-gray-300 dark:border-slate-600 rounded-lg text-xs font-bold cursor-pointer">
                                        {safeT('wizScrollLeft', '◀ Links')}
                                    </button>
                                    <button type="button" onClick={() => scrollTableHorizontally(360)} className="px-2.5 py-2 bg-gray-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-gray-300 dark:border-slate-600 rounded-lg text-xs font-bold cursor-pointer">
                                        {safeT('wizScrollRight', 'Rechts ▶')}
                                    </button>
                                </div>

                                <div className="ml-auto text-xs text-gray-500 max-w-xs leading-tight hidden lg:block">
                                    <Icon name="Info" size={12} className="inline mr-1 text-blue-500"/>
                                    {safeT('wizColMappingDesc', 'Ordne jeder benötigten Spalte das passende FinBundle-Feld zu.')}
                                </div>
                            </div>

                            <div
                                ref={step2ScrollRef}
                                onMouseDown={handleTableMouseDown}
                                onMouseLeave={handleTableMouseLeaveOrUp}
                                onMouseUp={handleTableMouseLeaveOrUp}
                                onMouseMove={handleTableMouseMove}
                                className="flex-1 w-full min-w-0 min-h-0 overflow-x-scroll overflow-y-auto p-4 csv-wizard-scroll cursor-grab active:cursor-grabbing select-none"
                            >
                                <div className="inline-block min-w-full border border-gray-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900 shadow-sm">
                                    <table className="w-max min-w-full text-sm text-left border-collapse">
                                        <thead className="bg-gray-100 dark:bg-slate-800" onWheel={handleHeaderWheel}>
                                            <tr>
                                                <th className="p-2 border-r border-gray-200 dark:border-slate-700 bg-gray-200 dark:bg-slate-900 w-12 text-center text-xs text-gray-500 sticky left-0 z-10 shadow-[1px_0_0_rgba(0,0,0,0.1)]">{safeT('wizColRow', 'Zeile')}</th>
                                                {Array.from({ length: maxCols }).map((_, colIdx) => (
                                                    <th key={colIdx} className="p-2 border-r border-gray-200 dark:border-slate-700 min-w-[165px] max-w-[210px]">
                                                        <select
                                                            value={colMapping[colIdx] || ''}
                                                            onChange={(e) => setColMapping({ ...colMapping, [colIdx]: e.target.value })}
                                                            className={`w-full p-1.5 text-xs bg-white dark:bg-slate-900 border rounded cursor-pointer outline-none focus:ring-1 focus:ring-blue-500 ${colMapping[colIdx] ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 font-bold' : 'border-gray-300 dark:border-slate-600 text-gray-500'}`}
                                                        >
                                                            <option value="">{safeT('wizOptIgnore', '-- Ignorieren --')}</option>
                                                            <option value="date">{safeT('wizOptDate', '📅 Datum (Pflicht)')}</option>
                                                            <option value="type">{safeT('wizOptType', '⚙️ Typ (Kauf, Zins...)')}</option>
                                                            <option value="asset">{safeT('wizOptAsset', '🏷️ Asset / Empfänger')}</option>
                                                            <option value="subCategory">{safeT('wizOptSubCategory', '📂 Kategorie')}</option>
                                                            <option value="comment">{safeT('wizOptComment', '📝 Notiz / Referenz')}</option>
                                                            <option value="amount">{safeT('wizOptAmount', '💰 Betrag (+/-)')}</option>
                                                            <option value="amountIn">{safeT('wizOptAmountIn', '➕ Nur Gutschrift')}</option>
                                                            <option value="amountOut">{safeT('wizOptAmountOut', '➖ Nur Belastung')}</option>
                                                            <option value="currency">{safeT('wizOptCurrency', '🌍 Währung')}</option>
                                                            <option value="fxRate">{safeT('wizOptFxRate', '💱 Wechselkurs')}</option>
                                                            <option value="isin">{safeT('wizOptIsin', '🔖 ISIN / WKN')}</option>
                                                            <option value="ticker">{safeT('wizOptTicker', '🎯 Ticker / Symbol')}</option>
                                                            <option value="shares">{safeT('wizOptShares', '📚 Stückzahl')}</option>
                                                            <option value="price">{safeT('wizOptPrice', '📈 Ausführungskurs')}</option>
                                                            <option value="fees">{safeT('wizOptFees', '🧾 Gebühren / Courtage')}</option>
                                                            <option value="taxes">{safeT('wizOptTaxes', '🏛️ Steuern / Quellensteuer')}</option>
                                                        </select>
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200 dark:divide-slate-700 font-mono text-xs">
                                            {allRows.slice(0, Math.max(config.startRow + 15, 20)).map((row, rowIdx) => {
                                                const isHeader = rowIdx === config.headerRow;
                                                const isData = rowIdx >= config.startRow;
                                                const isSkipped = !isHeader && !isData;

                                                return (
                                                    <tr key={rowIdx} className={`hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors ${isHeader ? 'bg-yellow-50 dark:bg-yellow-900/20 font-bold shadow-sm' : isSkipped ? 'opacity-40 bg-gray-50 dark:bg-slate-800/50' : 'bg-white dark:bg-slate-900'}`}>
                                                        <td className="p-2 border-r border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800/80 text-center text-gray-400 sticky left-0 z-10">
                                                            {rowIdx + 1}
                                                        </td>
                                                        {Array.from({ length: maxCols }).map((_, colIdx) => (
                                                            <td key={colIdx} className={`p-2 border-r border-gray-200 dark:border-slate-700 truncate max-w-[210px] ${colMapping[colIdx] && isData ? 'text-blue-900 dark:text-blue-200 font-medium' : 'text-slate-600 dark:text-slate-400'}`} title={row[colIdx]}>
                                                                {row[colIdx] || ''}
                                                            </td>
                                                        ))}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                {allRows.length > (config.startRow + 15) && (
                                    <div className="mt-3 text-center text-xs text-gray-400">
                                        {safeT('wizMoreRowsHidden', '... weitere Zeilen verborgen.').replace('...', `... ${allRows.length - (config.startRow + 15)}`)}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="p-4 sm:p-5 space-y-4 flex flex-col flex-1 min-h-0 min-w-0 overflow-y-auto csv-wizard-scroll">
                            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-gray-200 dark:border-slate-700 space-y-3 shrink-0 shadow-xs">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <label className={`p-3 rounded-xl border cursor-pointer flex items-start gap-3 transition-all ${importMode === 'single_asset' ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-500 ring-1 ring-blue-500' : 'bg-gray-50 dark:bg-slate-800/50 border-gray-200 dark:border-slate-700'}`}>
                                        <input type="radio" name="importMode" value="single_asset" checked={importMode === 'single_asset'} onChange={() => setImportMode('single_asset')} className="mt-1 text-blue-600" />
                                        <div>
                                            <div className="font-bold text-sm text-slate-800 dark:text-white">{safeT('wizModeAccount', 'Kontoauszug (Einzel-Konto)')}</div>
                                            <div className="text-xs text-gray-500">{safeT('wizModeAccountDesc', 'Fügt alle ausgewählten Buchungen direkt in ein bestehendes Konto (Asset) ein.')}</div>
                                        </div>
                                    </label>

                                    <label className={`p-3 rounded-xl border cursor-pointer flex items-start gap-3 transition-all ${importMode === 'category' ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-500 ring-1 ring-blue-500' : 'bg-gray-50 dark:bg-slate-800/50 border-gray-200 dark:border-slate-700'}`}>
                                        <input type="radio" name="importMode" value="category" checked={importMode === 'category'} onChange={() => setImportMode('category')} className="mt-1 text-blue-600" />
                                        <div>
                                            <div className="font-bold text-sm text-slate-800 dark:text-white">{safeT('wizModeBroker', 'Broker / Depot (Multi-Asset)')}</div>
                                            <div className="text-xs text-gray-500">{safeT('wizModeBrokerDesc', 'Ordnet jedes Produkt/Wertpapier einem eigenen Asset zu oder legt es an.')}</div>
                                        </div>
                                    </label>
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                                    {importMode === 'single_asset' ? (
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">{safeT('wizTargetAccount', 'Ziel-Konto wählen:')}</label>
                                            <select value={selectedAssetId} onChange={(e) => setSelectedAssetId(e.target.value)} className="w-full p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg text-xs sm:text-sm font-medium outline-none">
                                                {availableAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.path} ({asset.currency})</option>)}
                                            </select>
                                        </div>
                                    ) : (
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">{safeT('wizTargetCategory', 'Ziel-Kategorie wählen:')}</label>
                                            <select value={selectedCategoryId} onChange={(e) => setSelectedCategoryId(e.target.value)} className="w-full p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg text-xs sm:text-sm font-medium outline-none">
                                                <option value="new_import">{safeT('wizNewImportFolder', '➕ Als neuen Import-Ordner anlegen')}</option>
                                                {availableCategories.map(cat => <option key={cat.id} value={cat.id}>{cat.path}</option>)}
                                            </select>
                                        </div>
                                    )}

                                    {/* Duplikatschutz-Steuerung (Konto- & Broker-Modus) */}
                                    {true && (
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                                                {safeT('wizDuplicateHandling', 'Duplikat-Erkennung (gleicher Tag & Betrag bleiben erhalten):')}
                                            </label>
                                            <select
                                                value={duplicatePolicy}
                                                onChange={(e) => setDuplicatePolicy(e.target.value)}
                                                className="w-full p-2 bg-gray-50 dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg text-xs sm:text-sm font-medium outline-none"
                                            >
                                                <option value="skip_exact">{safeT('wizDupSkipExact', 'Smart: Nur exakte Kontoduplikate abwählen (Empfohlen)')}</option>
                                                <option value="import_all">{safeT('wizDupImportAll', 'Alle Zeilen importieren (Duplikat-Filter aus)')}</option>
                                                <option value="skip_date_amount">{safeT('wizDupSkipDateAmt', 'Streng: Bestehende Datum+Betrag-Treffer abwählen')}</option>
                                            </select>
                                        </div>
                                    )}
                                </div>

                                {(exactDupCount > 0 || possibleDupCount > 0) && (
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 px-3 py-2 rounded-lg">
                                        <Icon name="Info" size={14} className="shrink-0 text-amber-600" />
                                        <span>
                                            {exactDupCount > 0 && <strong>{exactDupCount} exakte(s) Duplikat(e)</strong>}
                                            {exactDupCount > 0 && possibleDupCount > 0 && ' • '}
                                            {possibleDupCount > 0 && <span>{possibleDupCount} ähnliche(r) Eintrag/Einträge (gleicher Tag & Betrag, anderer Text – bleiben ausgewählt)</span>}.
                                            {' '}{safeT('wizDupHint', 'Mehrfache identische Buchungen innerhalb derselben Datei werden niemals gegeneinander blockiert.')}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {importErrors.length > 0 && (
                                <div className="bg-red-50 dark:bg-red-900/30 p-3.5 rounded-xl border border-red-200 dark:border-red-800 shrink-0">
                                    <h4 className="font-bold text-xs sm:text-sm text-red-800 dark:text-red-300 mb-1.5 flex items-center gap-2">
                                        <Icon name="AlertTriangle" size={15}/> {importErrors.length} {safeT('wizWarnings', 'Warnungen')}
                                    </h4>
                                    <ul className="text-xs text-red-600 dark:text-red-400 list-disc pl-5 space-y-0.5">
                                        {importErrors.slice(0, 5).map((e, i) => <li key={i}>{e}</li>)}
                                        {importErrors.length > 5 && <li>{safeT('wizMoreIgnored', '...und weitere ignoriert.')}</li>}
                                    </ul>
                                </div>
                            )}

                            <div className="border border-gray-200 dark:border-slate-700 rounded-xl flex-1 overflow-hidden flex flex-col min-h-[280px] bg-white dark:bg-slate-900">
                                <div className="bg-gray-100 dark:bg-slate-800 p-2.5 sm:p-3 border-b border-gray-200 dark:border-slate-700 shrink-0 flex flex-wrap justify-between items-center gap-2">
                                    <div className="flex flex-wrap items-center gap-3 text-xs">
                                        <span className="font-bold text-slate-800 dark:text-slate-200">
                                            {safeT('wizEditPreview', 'Import-Vorschau')} ({selectedCount}/{previewData.length})
                                        </span>
                                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">+{previewSumIn.toFixed(2)}</span>
                                        <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">-{previewSumOut.toFixed(2)}</span>
                                    </div>
                                    <div className="relative w-full sm:w-56">
                                        <Icon name="Search" size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            value={previewSearch}
                                            onChange={e => setPreviewSearch(e.target.value)}
                                            placeholder={safeT('placeholderFilterPreview', 'Vorschau filtern...')}
                                            className="w-full pl-7 pr-2.5 py-1 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-blue-500"
                                        />
                                    </div>
                                </div>

                                <div className="overflow-x-auto overflow-y-auto csv-wizard-scroll flex-1 relative min-h-[220px]">
                                    <table className="w-full text-left text-xs sm:text-sm min-w-max">
                                        <thead className="bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-300 sticky top-0 z-10 shadow-xs text-[11px] uppercase">
                                            <tr>
                                                <th className="p-2.5 border-r dark:border-slate-700 w-10 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={previewData.length > 0 && previewData.every(r => r.selected !== false)}
                                                        onChange={toggleAllRows}
                                                        className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                                                        title={safeT('wizTitleSelectAll', 'Alle auswählen/abwählen')}
                                                    />
                                                </th>
                                                <th className="p-2.5 border-r dark:border-slate-700 w-32">{safeT('wizColDate', 'Datum')}</th>
                                                <th className="p-2.5 border-r dark:border-slate-700 w-36">{safeT('wizColType', 'Typ')}</th>
                                                <th className="p-2.5 border-r dark:border-slate-700 w-40">{safeT('category', 'Kategorie')}</th>
                                                <th className="p-2.5 border-r dark:border-slate-700 min-w-[200px]">{safeT('wizColAssetText', 'Asset / Text')}</th>
                                                <th className="p-2.5 text-right border-r dark:border-slate-700 w-20">{safeT('wizColShares', 'Menge')}</th>
                                                <th className="p-2.5 text-right border-r dark:border-slate-700 w-24">{safeT('wizColPrice', 'Kurs')}</th>
                                                <th className="p-2.5 text-right border-r dark:border-slate-700 w-28">{safeT('wizColAmount', 'Betrag')}</th>
                                                <th className="p-2.5 text-center w-10">{safeT('wizColAction', 'Del')}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                                            {visiblePreviewRows.map(({ row, idx: i }) => {
                                                const catOptions = bookingCategories[row.type] || bookingCategories['Auszahlung'] || ['Sonstiges'];
                                                return (
                                                    <tr key={i} className={`group transition-all ${row.selected === false ? 'opacity-50 bg-gray-50 dark:bg-slate-800/30' : 'hover:bg-gray-50 dark:hover:bg-slate-800/40'}`}>
                                                        <td className="p-1.5 border-r dark:border-slate-700 text-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={row.selected !== false}
                                                                onChange={(e) => handleRowEdit(i, 'selected', e.target.checked)}
                                                                className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                                                            />
                                                        </td>
                                                        <td className="p-1.5 border-r dark:border-slate-700">
                                                            <FormattedDateInput
                                                                compact={true}
                                                                settings={data?.settings}
                                                                value={row.date || ''}
                                                                onChange={(e) => handleRowEdit(i, 'date', e.target.value)}
                                                                className="w-full p-1.5 bg-transparent outline-none dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs font-mono"
                                                                disabled={row.selected === false}
                                                            />
                                                        </td>
                                                        <td className="p-1.5 border-r dark:border-slate-700">
                                                            <select
                                                                value={row.type || 'Einzahlung'}
                                                                onChange={(e) => handleRowEdit(i, 'type', e.target.value)}
                                                                className="w-full p-1.5 bg-transparent outline-none dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs font-semibold"
                                                                disabled={row.selected === false}
                                                            >
                                                                <option value="Einzahlung">{safeT('typeDeposit', 'Einzahlung')}</option>
                                                                <option value="Auszahlung">{safeT('typeWithdrawal', 'Auszahlung')}</option>
                                                                <option value="Kauf">{safeT('typeBuy', 'Kauf')}</option>
                                                                <option value="Verkauf">{safeT('typeSell', 'Verkauf')}</option>
                                                                <option value="Dividende">{safeT('typeDividend', 'Dividende')}</option>
                                                                <option value="Zinszahlung">{safeT('typeInterest', 'Zinszahlung')}</option>
                                                                <option value="Gebühr">{safeT('typeFee', 'Gebühr')}</option>
                                                                <option value="Wertanpassung">{safeT('typeRevaluation', 'Wertanpassung')}</option>
                                                            </select>
                                                        </td>
                                                        <td className="p-1.5 border-r dark:border-slate-700">
                                                            <select
                                                                value={catOptions.includes(row.subCategory) ? row.subCategory : '__custom__'}
                                                                onChange={(e) => {
                                                                    if (e.target.value !== '__custom__') handleRowEdit(i, 'subCategory', e.target.value);
                                                                }}
                                                                className="w-full p-1.5 bg-transparent outline-none dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs"
                                                                disabled={row.selected === false}
                                                            >
                                                                {!catOptions.includes(row.subCategory) && row.subCategory && (
                                                                    <option value="__custom__">{row.subCategory}</option>
                                                                )}
                                                                {catOptions.map(c => <option key={c} value={c}>{c}</option>)}
                                                            </select>
                                                        </td>
                                                        <td className="p-1.5 border-r dark:border-slate-700">
                                                            <div className="flex items-center gap-1.5">
                                                                <input
                                                                    type="text"
                                                                    value={row.asset || ''}
                                                                    onChange={(e) => handleRowEdit(i, 'asset', e.target.value)}
                                                                    className="w-full p-1.5 bg-transparent outline-none dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs"
                                                                    placeholder={safeT('wizPlaceholderCategory', 'Text / Empfänger')}
                                                                    disabled={row.selected === false}
                                                                />
                                                                {row.duplicateStatus === 'exact' && (
                                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 shrink-0" title={safeT('wizDupExactTooltip', 'Exakt identische Buchung existiert bereits im Zielkonto')}>
                                                                        DUP
                                                                    </span>
                                                                )}
                                                                {row.duplicateStatus === 'possible' && (
                                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 shrink-0" title={safeT('wizDupPossibleTooltip', 'Gleiches Datum & gleicher Betrag im Zielkonto, aber anderer Buchungstext (bleibt ausgewählt)')}>
                                                                        ≈
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="p-1.5 text-right border-r dark:border-slate-700">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                value={row.shares !== undefined ? row.shares : ''}
                                                                onChange={(e) => handleRowEdit(i, 'shares', e.target.value)}
                                                                className="w-full p-1.5 text-right bg-transparent outline-none dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs font-mono"
                                                                placeholder="-"
                                                                disabled={row.selected === false}
                                                            />
                                                        </td>
                                                        <td className="p-1.5 text-right border-r dark:border-slate-700">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                value={row.price !== undefined ? row.price : ''}
                                                                onChange={(e) => handleRowEdit(i, 'price', e.target.value)}
                                                                className="w-full p-1.5 text-right bg-transparent outline-none dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs font-mono"
                                                                placeholder="-"
                                                                disabled={row.selected === false}
                                                            />
                                                        </td>
                                                        <td className="p-1.5 text-right border-r dark:border-slate-700">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                value={row.amount !== undefined ? row.amount : ''}
                                                                onChange={(e) => handleRowEdit(i, 'amount', e.target.value)}
                                                                className="w-full p-1.5 text-right bg-transparent outline-none font-bold font-mono dark:text-white rounded border border-transparent hover:border-gray-300 focus:border-blue-500 text-xs"
                                                                disabled={row.selected === false}
                                                            />
                                                        </td>
                                                        <td className="p-1.5 text-center align-middle">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRowDelete(i)}
                                                                className="p-1.5 text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-all rounded-lg cursor-pointer"
                                                                title={safeT('wizTitleDeleteEntry', 'Eintrag entfernen')}
                                                            >
                                                                <Icon name="Trash" size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="fb-sheet-footer px-4 sm:px-6 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex justify-between items-center gap-2 shrink-0">
                    <button onClick={() => setModalObj(null)} className="px-4 py-2 font-bold text-xs sm:text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer">
                        {safeT('wizBtnCancel', 'Abbrechen')}
                    </button>

                    <div className="flex gap-2">
                        {step === 2 && fileTypeLabel === 'CSV' && (
                            <button
                                onClick={generatePreview}
                                disabled={!Object.values(colMapping).includes('date') || !isAmountMapped}
                                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                            >
                                {safeT('wizBtnGeneratePreview', 'Vorschau generieren')} <Icon name="ArrowRight" size={15}/>
                            </button>
                        )}
                        {step === 3 && (
                            <>
                                {fileTypeLabel === 'CSV' && (
                                    <button onClick={() => setStep(2)} className="px-4 py-2 font-bold text-xs sm:text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer">
                                        {safeT('wizBtnBack', 'Zurück')}
                                    </button>
                                )}
                                <button
                                    onClick={processImport}
                                    disabled={(importMode === 'single_asset' && !selectedAssetId) || selectedCount === 0}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                                >
                                    <Icon name="Check" size={15}/> {safeT('wizBtnImport', 'Importieren')} ({selectedCount})
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );

    try {
        const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
        if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
            return rDom.createPortal(wizardNode, document.body);
        }
    } catch (e) {}
    return wizardNode;
};

module.exports = CsvImportWizard;
