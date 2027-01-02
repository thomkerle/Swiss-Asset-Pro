const React = require('react');
const { useState, useEffect, useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('./Icons.jsx') || (({name}) => <span>[{name}]</span>);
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
const AssetLogo = safeRequire('./AssetLogo.jsx') || (typeof window !== 'undefined' && window.AssetLogo) || null;
const LogoService = safeRequire('../api/LogoService.js') || safeRequire('../../api/LogoService.js') || (typeof window !== 'undefined' && window.LogoService) || null;
const RecurringBookingEngine = safeRequire('./RecurringBookingEngine.js') || (typeof window !== 'undefined' && window.RecurringBookingEngine) || {};
const TradeCostSection = safeRequire('./TradeCostSection.jsx') || (() => null);
const JurisdictionRegistry = (typeof window !== 'undefined' && window.FinBundleJurisdictions)
  || safeRequire('../jurisdictions/JurisdictionRegistry.js')
  || null;
const DataEngine = safeRequire('../data/DataEngine.jsx') || {};
const { 
  generateId = () => Math.random().toString(36).substr(2, 9),
  getAllAssets = (banks) => []
} = DataEngine;

const resolvePdfExporter = () => {
  try {
    const mod = require('./print/PdfToolkit.jsx');
    if (mod && (mod.exportReport || mod.default?.exportReport)) return mod.default || mod;
  } catch (e) {}
  try {
    const mod = require('../print/PdfToolkit.jsx');
    if (mod && (mod.exportReport || mod.default?.exportReport)) return mod.default || mod;
  } catch (e) {}
  try {
    const mod = require('./print/PdfExportEngine.jsx');
    if (mod && (mod.exportReport || mod.default?.exportReport)) return mod.default || mod;
  } catch (e) {}
  try {
    const mod = require('../print/PdfExportEngine.jsx');
    if (mod && (mod.exportReport || mod.default?.exportReport)) return mod.default || mod;
  } catch (e) {}
  if (typeof window !== 'undefined') {
    if (window.PdfToolkit && typeof window.PdfToolkit.exportReport === 'function') return window.PdfToolkit;
    if (window.PdfExportEngine && typeof window.PdfExportEngine.exportReport === 'function') return window.PdfExportEngine;
  }
  return { exportReport: () => alert('PdfExportEngine konnte nicht geladen werden.') };
};

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
const fmtDateFM = (isoStr, settings) => {
    if (!isoStr || isoStr === '-') return isoStr || '-';
    if (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) {
        return window.FinBundleFormat.formatDate(isoStr, settings || null);
    }
    return isoStr;
};

const getAvailableBookingTypesForClass = (ac) => {
    if (ac === 'realestate') return ['Wertanpassung', 'Einzahlung', 'Auszahlung', 'Gebühr'];
    if (ac === 'mortgage') return ['Abzahlung', 'Zinszahlung', 'Schulderhöhung', 'Gebühr'];
    if (ac === 'credit_card') return ['Auszahlung', 'Einzahlung', 'Gebühr', 'Zinszahlung', 'Umbuchung'];
    if (['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac)) {
        return ['Kauf', 'Verkauf', 'Dividende', 'Split', 'Gebühr', 'Wertanpassung'];
    }
    if (['pension_cash', 'pension_3a_cash'].includes(ac)) {
        return ['Einzahlung', 'Auszahlung', 'Umbuchung', 'Zinszahlung', 'Gebühr'];
    }
    if (['managed_fund', 'pension_3a_managed'].includes(ac)) {
        return ['Einzahlung', 'Auszahlung', 'Umbuchung', 'Wertanpassung', 'Dividende', 'Zinszahlung', 'Gebühr'];
    }
    return ['Einzahlung', 'Auszahlung', 'Umbuchung', 'Zinszahlung', 'Gebühr'];
};

const FormModal = ({ data, modalObj, setModalObj, selectedNode, setSelectedNode, updateTreeData, t, defaultBookingCategories, activeProfile = null }) => {
    const effProfile = activeProfile || (typeof window !== 'undefined' && window.__finbundleActiveProfile) || null;
    const pRegForm = (typeof window !== 'undefined' && window.FinBundleProfiles) || null;
    const canPickAssetClass = (acId) => {
        if (form?.assetClass === acId) return true;
        if (pRegForm && typeof pRegForm.isAssetClassAllowed === 'function' && effProfile) {
            return pRegForm.isAssetClassAllowed(effProfile, acId);
        }
        return true;
    };
    const showSecuritiesInputs = effProfile?.features?.securitiesTools !== false;
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const isAndroidSheet = Boolean(
        typeof window !== 'undefined' &&
        (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
    );
    const renderModalPortaled = (node) => {
        try {
            const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
            if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
                return rDom.createPortal(node, document.body);
            }
        } catch (e) {}
        return node;
    };
    const allAssets = useMemo(() => getAllAssets(data?.banks || []), [data?.banks]);
    const todayIso = typeof RecurringBookingEngine.getLocalTodayStr === 'function'
        ? RecurringBookingEngine.getLocalTodayStr()
        : (() => { const _d = new Date(); return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, '0')}-${String(_d.getDate()).padStart(2, '0')}`; })();

    // Ziel-Elternknoten für neues Asset / neue Kategorie (erlaubt Bank- & Kategorie-Auswahl direkt im Dialog auf Android & Tablet!)
    const [targetParentId, setTargetParentId] = useState(() => {
        if (modalObj?.parentId) return modalObj.parentId;
        const firstBank = (data?.banks || []).find(b => !b.isArchived) || (data?.banks || [])[0];
        return firstBank?.id || '';
    });

    const parentOptions = useMemo(() => {
        const opts = [];
        const walkCats = (children, bankName, depth = 0) => {
            (children || []).forEach(ch => {
                if (!ch || ch.type !== 'category') return;
                const prefix = depth > 0 ? `${'  '.repeat(depth)}↳ ` : '↳ ';
                opts.push({
                    id: ch.id,
                    label: `${bankName} ${prefix}${ch.name}`,
                    type: 'category',
                    bankName
                });
                if (Array.isArray(ch.children)) walkCats(ch.children, bankName, depth + 1);
            });
        };
        (data?.banks || []).forEach(b => {
            if (!b) return;
            opts.push({
                id: b.id,
                label: `${b.name}${b.isArchived ? ` (${safeT(t, 'isArchived', 'Archiviert')})` : ''}`,
                type: 'bank',
                bankName: b.name
            });
            walkCats(b.children, b.name, 0);
        });
        return opts;
    }, [data?.banks]);

    const [activeAssetId, setActiveAssetId] = useState(() => {
        if (modalObj?.assetId) return modalObj.assetId;
        if (modalObj?.rule?.assetId) return modalObj.rule.assetId;
        if (selectedNode?.type === 'asset') return selectedNode.id;
        return allAssets.find(a => !a.isArchived && a.assetClass === 'cash')?.id
            || allAssets.find(a => !a.isArchived)?.id
            || '';
    });

    const targetAssetNode = useMemo(() => {
        if (activeAssetId) {
            const found = allAssets.find(a => a.id === activeAssetId);
            if (found) return found;
        }
        return selectedNode;
    }, [activeAssetId, selectedNode, allAssets]);

    const normCurCode = (c) => String(c || '').trim().toUpperCase();
    const isForeignCurrency = Boolean(targetAssetNode?.currency && normCurCode(targetAssetNode.currency) !== normCurCode(baseCurrency));
    const currentYear = new Date().getFullYear();

    const getActualShares = (node) => {
        if (!node) return 0;
        let sh = 0;
        if (node.bookings && node.bookings.length > 0) {
            const sorted = [...node.bookings]
                .filter(b => !b._isAutoValuation)
                .sort((a, b) => {
                    const dDiff = new Date(a.date) - new Date(b.date);
                    return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
                });
            sorted.forEach(b => {
                if (b.type === 'Split') {
                    const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
                    if (ratio > 0) sh = sh * ratio;
                    return;
                }
                if (['Kauf', 'Einzahlung'].includes(b.type) && b.shares) sh += Number(b.shares);
                if (['Verkauf', 'Auszahlung'].includes(b.type) && b.shares) sh -= Number(b.shares);
            });
        }
        return sh > 0 ? Number(sh.toFixed(6)) : (node.shares || 0);
    };

    const getActualPrice = (node) => {
        if (!node) return 0;
        let p = 0;
        if (node.bookings && node.bookings.length > 0) {
            const sorted = [...node.bookings]
                .filter(b => !b._isAutoValuation)
                .sort((a, b) => {
                    const dDiff = new Date(a.date) - new Date(b.date);
                    return dDiff === 0 ? ((a.customOrder || 0) - (b.customOrder || 0)) : dDiff;
                });
            sorted.forEach(b => {
                if (b.type === 'Split') {
                    const ratio = Number(b.splitRatio) || ((Number(b.splitTo) || 1) / (Number(b.splitFrom) || 1)) || 1;
                    if (ratio > 0 && p > 0) p = p / ratio;
                    return;
                }
                if (['Kauf', 'Verkauf', 'Wertanpassung'].includes(b.type) && Number(b.price) > 0) {
                    p = Number(b.price);
                }
            });
        }
        return p > 0 ? Number(p.toFixed(4)) : (node.price || 0);
    };

    const initialAssetClass = modalObj?.item?.assetClass || modalObj?.defaultAssetClass || 'cash';
    const initialDefaultType = modalObj?.rule?.type || modalObj?.defaultType || (targetAssetNode?.assetClass === 'credit_card' ? 'Auszahlung' : (['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(targetAssetNode?.assetClass) ? 'Kauf' : 'Einzahlung'));

    const parseNum = (v) => {
        if (v === '' || v === null || v === undefined) return NaN;
        return parseFloat(String(v).replace(',', '.'));
    };

    const [form, setForm] = useState(() => {
        const src = modalObj.rule || modalObj.item || modalObj.prefill;
        const initRate = src?.bookingExchangeRate || (isForeignCurrency ? (targetAssetNode?.exchangeRate || 1) : 1);
        const rNum = parseFloat(String(initRate || 1).replace(',', '.')) || 1;
        const todayDay = parseInt(todayIso.split('-')[2], 10) || 1;

        if (src) {
            const courtageInit = src.courtage ?? src.fees ?? '';
            const stampInit = src.stampDuty ?? (src.type !== 'Dividende' ? src.taxes : '') ?? '';
            const otherFeesInit = src.otherFees ?? '';
            const whtInit = src.withholdingTax ?? (src.type === 'Dividende' ? src.taxes : '') ?? '';
            const addTaxInit = src.additionalTaxRetention ?? '';
            return {
                ...src,
                type: src.type || initialDefaultType,
                date: modalObj.rule ? (src.startDate || todayIso) : (modalObj.prefill ? (src.date || todayIso) : (src.date || todayIso)),
                subCategory: src.subCategory ?? '',
                comment: src.comment ?? '',
                shares: src.shares ?? '',
                price: src.price ?? '',
                courtage: courtageInit,
                courtageBase: courtageInit !== '' ? (Number(courtageInit) * rNum).toFixed(2) : '',
                stampDuty: stampInit,
                stampDutyBase: stampInit !== '' ? (Number(stampInit) * rNum).toFixed(2) : '',
                otherFees: otherFeesInit,
                otherFeesBase: otherFeesInit !== '' ? (Number(otherFeesInit) * rNum).toFixed(2) : '',
                withholdingTax: whtInit,
                withholdingTaxBase: whtInit !== '' ? (Number(whtInit) * rNum).toFixed(2) : '',
                additionalTaxRetention: addTaxInit,
                additionalTaxRetentionBase: addTaxInit !== '' ? (Number(addTaxInit) * rNum).toFixed(2) : '',
                amount: src.amount ?? '',
                splitFrom: src.splitFrom ?? 1,
                splitTo: src.splitTo ?? 2,
                bookingExchangeRate: initRate,
                amountBase: src.amount !== undefined && src.amount !== '' ? (Number(src.amount) * rNum).toFixed(2) : '',
                priceBase: src.price !== undefined && src.price !== '' ? (Number(src.price) * rNum).toFixed(4) : '',
                targetAssetId: modalObj.targetAssetId || src.targetAssetId || '',
                isRecurring: Boolean(modalObj.type === 'editRecurring' || modalObj.asRecurring),
                recurringName: src.name || '',
                recurringFrequency: src.frequency || 'monthly',
                recurringDayMode: src.dayMode || 'fixed',
                recurringDayOfMonth: src.dayOfMonth || todayDay,
                recurringEndDate: src.endDate || '',
                recurringActive: src.active !== false
            };
        }

        return {
            date: todayIso,
            fromDate: `${currentYear}-01-01`,
            toDate: todayIso,
            filterType: 'all',
            type: initialDefaultType,
            name: '',
            target: data?.goals?.fire?.target || 1000000,
            year: data?.goals?.fire?.year || (currentYear + 15),
            assetClass: initialAssetClass,
            currency: baseCurrency,
            cardLimit: 5000,
            amount: '',
            amountBase: '',
            subCategory: '',
            comment: '',
            shares: '',
            price: '',
            priceBase: '',
            courtage: '',
            courtageBase: '',
            stampDuty: '',
            stampDutyBase: '',
            otherFees: '',
            otherFeesBase: '',
            withholdingTax: '',
            withholdingTaxBase: '',
            additionalTaxRetention: '',
            additionalTaxRetentionBase: '',
            splitFrom: 1,
            splitTo: 2,
            bookingExchangeRate: isForeignCurrency ? (targetAssetNode?.exchangeRate || 1) : 1,
            targetAssetId: modalObj.targetAssetId || '',
            bulkOperation: 'delete',
            ticker: '',
            isin: '',
            frequency: 'monthly',
            ruleCategory: 'needs',
            isRecurring: Boolean(modalObj.asRecurring || modalObj.type === 'editRecurring'),
            recurringName: '',
            recurringFrequency: 'monthly',
            recurringDayMode: 'fixed',
            recurringDayOfMonth: todayDay,
            recurringEndDate: '',
            recurringActive: true
        };
    });

    const [inputCurrencyMode, setInputCurrencyMode] = useState(modalObj?.item?.enteredCurrency || 'asset');
    const [suggestedFxRate, setSuggestedFxRate] = useState(null);
    const [isFetchingFx, setIsFetchingFx] = useState(false);

    const activeFxRate = (() => {
        const r = parseNum(form.bookingExchangeRate);
        return (!isNaN(r) && r > 0) ? r : 1;
    })();

    const applyFxRateChange = (rawRateVal) => {
        const newRate = parseNum(rawRateVal);
        setForm(prev => {
            const next = { ...prev, bookingExchangeRate: rawRateVal };
            if (isNaN(newRate) || newRate <= 0) return next;
            if (inputCurrencyMode === 'base') {
                const aB = parseNum(prev.amountBase);
                const pB = parseNum(prev.priceBase);
                const cB = parseNum(prev.courtageBase);
                const sB = parseNum(prev.stampDutyBase);
                const oB = parseNum(prev.otherFeesBase);
                const wB = parseNum(prev.withholdingTaxBase);
                const aTB = parseNum(prev.additionalTaxRetentionBase);
                if (!isNaN(aB)) next.amount = (aB / newRate).toFixed(2);
                if (!isNaN(pB)) next.price = (pB / newRate).toFixed(4);
                if (!isNaN(cB)) next.courtage = (cB / newRate).toFixed(2);
                if (!isNaN(sB)) next.stampDuty = (sB / newRate).toFixed(2);
                if (!isNaN(oB)) next.otherFees = (oB / newRate).toFixed(2);
                if (!isNaN(wB)) next.withholdingTax = (wB / newRate).toFixed(2);
                if (!isNaN(aTB)) next.additionalTaxRetention = (aTB / newRate).toFixed(2);
            } else {
                const aA = parseNum(prev.amount);
                const pA = parseNum(prev.price);
                const cA = parseNum(prev.courtage);
                const sA = parseNum(prev.stampDuty);
                const oA = parseNum(prev.otherFees);
                const wA = parseNum(prev.withholdingTax);
                const aTA = parseNum(prev.additionalTaxRetention);
                if (!isNaN(aA)) next.amountBase = (aA * newRate).toFixed(2);
                if (!isNaN(pA)) next.priceBase = (pA * newRate).toFixed(4);
                if (!isNaN(cA)) next.courtageBase = (cA * newRate).toFixed(2);
                if (!isNaN(sA)) next.stampDutyBase = (sA * newRate).toFixed(2);
                if (!isNaN(oA)) next.otherFeesBase = (oA * newRate).toFixed(2);
                if (!isNaN(wA)) next.withholdingTaxBase = (wA * newRate).toFixed(2);
                if (!isNaN(aTA)) next.additionalTaxRetentionBase = (aTA * newRate).toFixed(2);
            }
            return next;
        });
    };

    const fetchHistoricalRate = async (manualTrigger = false, customFromCur = null) => {
        const dateToFetch = form.date || todayIso;
        const fromCur = customFromCur || (modalObj.type === 'addAsset' ? form.currency : targetAssetNode?.currency);
        const toCur = baseCurrency;

        if (!fromCur || fromCur === toCur || !dateToFetch) {
            setSuggestedFxRate(null);
            return;
        }

        const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isOffline) {
            setSuggestedFxRate(null);
            if (manualTrigger && typeof window !== 'undefined' && window.showToast) {
                window.showToast(safeT(t, 'msgOfflineNoFx', 'Offline – kein Live-Wechselkurs abrufbar.'), 'warning');
            }
            return;
        }

        setIsFetchingFx(true);
        let rate = null;
        const targetEndpoint = dateToFetch > todayIso ? 'latest' : dateToFetch;

        try {
            try {
                const res = await fetch(`https://api.frankfurter.dev/v1/${targetEndpoint}?base=${fromCur}&symbols=${toCur}`, { cache: 'no-store' });
                if (res.ok) {
                    const json = await res.json();
                    rate = json.rates?.[toCur];
                }
            } catch (e) {}

            if (!rate) {
                try {
                    const res = await fetch(`https://api.frankfurter.app/${targetEndpoint}?base=${fromCur}&symbols=${toCur}`, { cache: 'no-store' });
                    if (res.ok) {
                        const json = await res.json();
                        rate = json.rates?.[toCur];
                    }
                } catch (e) {}
            }

            if (!rate && targetEndpoint !== 'latest') {
                try {
                    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${fromCur}&symbols=${toCur}`, { cache: 'no-store' });
                    if (res.ok) {
                        const json = await res.json();
                        rate = json.rates?.[toCur];
                    }
                } catch (e) {}
            }

            if (rate) {
                setSuggestedFxRate(rate);
                if (manualTrigger) {
                    applyFxRateChange(rate);
                    if (typeof window !== 'undefined' && window.showToast) {
                        window.showToast(`${safeT(t, 'msgRateUpdated', 'Kurs aktualisiert')}: 1 ${fromCur} = ${rate} ${toCur}`, 'success');
                    }
                }
            } else {
                setSuggestedFxRate(null);
                if (manualTrigger && typeof window !== 'undefined' && window.showToast) {
                    window.showToast(safeT(t, 'msgNoRateFound', 'Kein Kurs für diese Währung gefunden.'), 'error');
                }
            }
        } catch (error) {
            setSuggestedFxRate(null);
        } finally {
            setIsFetchingFx(false);
        }
    };

    useEffect(() => {
        if (modalObj.type === 'manageRecurring') return;
        if (isForeignCurrency || (modalObj.type === 'addAsset' && form.currency !== baseCurrency)) {
            const timeoutId = setTimeout(() => fetchHistoricalRate(false), 450);
            return () => clearTimeout(timeoutId);
        }
    }, [form.date, form.currency, targetAssetNode?.currency, baseCurrency, isForeignCurrency, modalObj.type]);

    const refreshActiveNode = (newBanks) => {
        const refId = targetAssetNode?.id || selectedNode?.id;
        if (!refId) return;
        const findNode = (nodes) => {
            for (let n of (nodes || [])) {
                if (n.id === refId) return n;
                if (n.children) {
                    let r = findNode(n.children);
                    if (r) return r;
                }
            }
            return null;
        };
        const updatedNode = findNode(newBanks);
        if (updatedNode && setSelectedNode && selectedNode?.id === refId) setSelectedNode(updatedNode);
    };

    // Für Wertschriften-Kauf/Verkauf bleibt der Hauptbuchungs-Betrag der saubere Kurswert (Stücke × Kurs).
    // Ausgefüllte Schweizer Kosten (Courtage, Stempelsteuer, Sonstige Gebühren) werden separat als Gebühr-Buchungen erfasst!
    const recalculateTradeValue = (shVal, prAssetVal, txType, rate = activeFxRate) => {
        if (!['Kauf', 'Verkauf'].includes(txType)) {
            return { amount: form.amount, amountBase: form.amountBase };
        }
        const sh = parseNum(shVal);
        const pr = parseNum(prAssetVal);
        if (!isNaN(sh) && sh > 0 && !isNaN(pr) && pr > 0) {
            const tradeVal = sh * pr;
            return {
                amount: tradeVal.toFixed(2),
                amountBase: (tradeVal * rate).toFixed(2)
            };
        }
        return { amount: form.amount, amountBase: form.amountBase };
    };

    const handleCostInputChange = (fieldAsset, fieldBase, rawVal) => {
        const num = parseNum(rawVal);
        if (isForeignCurrency && inputCurrencyMode === 'base') {
            const assetVal = !isNaN(num) && activeFxRate > 0 ? (num / activeFxRate).toFixed(2) : '';
            setForm(prev => ({ ...prev, [fieldBase]: rawVal, [fieldAsset]: assetVal }));
        } else {
            const baseVal = !isNaN(num) ? (num * activeFxRate).toFixed(2) : '';
            setForm(prev => ({ ...prev, [fieldAsset]: rawVal, [fieldBase]: baseVal }));
        }
    };

    const applyPercentPreset = (fieldAsset, fieldBase, pct) => {
        const baseAmt = parseNum(form.amount);
        if (isNaN(baseAmt) || baseAmt <= 0) {
            if (pct === 0) setForm(prev => ({ ...prev, [fieldAsset]: '', [fieldBase]: '' }));
            return;
        }
        if (pct === 0) {
            setForm(prev => ({ ...prev, [fieldAsset]: '', [fieldBase]: '' }));
            return;
        }
        const assetAmt = Number((baseAmt * (pct / 100)).toFixed(2));
        setForm(prev => ({
            ...prev,
            [fieldAsset]: assetAmt.toFixed(2),
            [fieldBase]: (assetAmt * activeFxRate).toFixed(2)
        }));
    };

    const handlePrintAssetBookings = () => {
        if (!targetAssetNode) return;
        const { fromDate, toDate, filterType } = form;
        const items = [...(targetAssetNode.balances || []).map(b => ({ ...b, _isBal: true })), ...(targetAssetNode.bookings || [])];

        const filtered = items.filter(item => {
            if (fromDate && item.date < fromDate) return false;
            if (toDate && item.date > toDate) return false;
            if (filterType !== 'all') {
                if (item._isBal) return false;
                const isFlowIn = ['Einzahlung', 'Kauf', 'Dividende', 'Zinszahlung', 'Abzahlung'].includes(item.type);
                const isFlowOut = ['Auszahlung', 'Verkauf', 'Gebühr', 'Schulderhöhung', 'Umbuchung'].includes(item.type);
                const isReval = item.type === 'Wertanpassung';
                if (filterType === 'in' && !isFlowIn) return false;
                if (filterType === 'out' && !isFlowOut) return false;
                if (filterType === 'reval' && !isReval) return false;
            }
            return true;
        });

        filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
        const tableHeaders = [safeT(t, 'date', 'Datum'), safeT(t, 'entryType', 'Eintrag'), safeT(t, 'entryDetail', 'Detail'), safeT(t, 'amount', 'Betrag')];

        const tableBody = filtered.map(item => {
            let typeLabel = item.type;
            if (item._isBal) typeLabel = safeT(t, 'balanceLabel', 'SALDO');
            else {
                const typeMap = { 'Einzahlung': 'typeDeposit', 'Auszahlung': 'typeWithdrawal', 'Kauf': 'typeBuy', 'Verkauf': 'typeSell', 'Split': 'typeSplit', 'Abzahlung': 'typeAmortization', 'Wertanpassung': 'typeReval', 'Zinszahlung': 'typeInterest', 'Dividende': 'typeDiv', 'Schulderhöhung': 'typeDebtInc', 'Gebühr': 'typeFee', 'Umbuchung': 'typeTransfer' };
                if (typeMap[item.type] && t) typeLabel = safeT(t, typeMap[item.type], item.type);
            }

            let details = item._isBal ? safeT(t, 'systemManual', 'System/Manuell') : (item.subCategory || '');
            if (item.type === 'Split') {
                const sFrom = Number(item.splitFrom) || 1;
                const sTo = Number(item.splitTo) || 1;
                const sRatio = Number(item.splitRatio) || (sTo / sFrom);
                details = `${details ? details + ' | ' : ''}${safeT(t, 'typeSplit', 'Aktiensplit')} ${sFrom}:${sTo} (×${sRatio.toFixed(4)})`;
            }
            if (item.comment) details += ` | ${item.comment}`;
            if (!item._isBal && ['Kauf', 'Verkauf'].includes(item.type) && item.shares) details += ` (${item.shares} ${safeT(t, 'pcsAt', 'Stk. à')} ${item.price})`;

            let displayAmount = Number(item.amount || 0);
            let isPositiveType = ['Einzahlung', 'Kauf', 'Wertanpassung', 'Dividende', 'Abzahlung', 'Zinszahlung'].includes(item.type);
            if (item.type === 'Wertanpassung' && displayAmount < 0) { isPositiveType = false; displayAmount = Math.abs(displayAmount); }

            const prefix = !item._isBal ? (isPositiveType ? '+' : '-') : '';
            const currency = targetAssetNode?.currency || baseCurrency;
            const _fmtAmt = (v, c) => (typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(v, c, data?.settings || {}) : `${Number(v || 0).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c}`;
            const formattedAmount = item.type === 'Split' ? '—' : `${prefix}${_fmtAmt(displayAmount, currency)}`;

            const dispDate = (typeof window !== 'undefined' && window.FinBundleFormat?.formatDate) ? window.FinBundleFormat.formatDate(item.date, data?.settings || {}) : item.date;
            return [dispDate, typeLabel, details, formattedAmount];
        });

        if (tableBody.length === 0) {
            tableBody.push([{ text: safeT(t, 'noEntries', 'Keine Einträge.'), colSpan: 4, alignment: 'center' }, {}, {}, {}]);
        } else {
            let totalIn = 0; let totalOut = 0; const currency = targetAssetNode?.currency || baseCurrency;
            filtered.forEach(item => {
                if (item._isBal || item.type === 'Wertanpassung' || item.type === 'Split') return;
                let amt = Number(item.amount || 0);
                let isPositiveType = ['Einzahlung', 'Kauf', 'Dividende', 'Abzahlung', 'Zinszahlung'].includes(item.type);
                if (isPositiveType) totalIn += amt; else totalOut += amt;
            });

            tableBody.push(["", "", "", ""]);
            tableBody.push([{ text: safeT(t, 'totalIn', 'Total Ein (+)'), bold: true }, "", "", { text: `+${(typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(totalIn, currency, data?.settings || {}) : totalIn.toLocaleString('de-CH', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ' + currency}`, bold: true }]);
            tableBody.push([{ text: safeT(t, 'totalOut', 'Total Aus (-)'), bold: true }, "", "", { text: `-${(typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(totalOut, currency, data?.settings || {}) : totalOut.toLocaleString('de-CH', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ' + currency}`, bold: true }]);
            const netFlow = totalIn - totalOut; const netPrefix = netFlow >= 0 ? '+' : '';
            tableBody.push([{ text: safeT(t, 'totalNet', 'Total Netto'), bold: true }, "", "", { text: `${netPrefix}${(typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(netFlow, currency, data?.settings || {}) : netFlow.toLocaleString('de-CH', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ' + currency}`, bold: true }]);
        }

        let filterLabel = safeT(t, 'filterAll', "Alle Buchungen");
        if (filterType === 'in') filterLabel = safeT(t, 'filterIn', "Nur Zuflüsse/Einzahlungen");
        if (filterType === 'out') filterLabel = safeT(t, 'filterOut', "Nur Abflüsse/Auszahlungen");
        if (filterType === 'reval') filterLabel = safeT(t, 'filterReval', "Nur Wertanpassungen");

        if ((form.exportFormat || 'pdf') === 'xlsx') {
            (async () => {
                try {
                    if (typeof window !== 'undefined' && !window.ExcelJS) {
                        await new Promise((resolve, reject) => {
                            const s = document.createElement('script');
                            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.3.0/exceljs.min.js';
                            s.onload = resolve;
                            s.onerror = () => reject(new Error('ExcelJS CDN nicht erreichbar'));
                            document.head.appendChild(s);
                        });
                    }
                    const currency = targetAssetNode?.currency || baseCurrency;
                    const safeAssetSlug = String(targetAssetNode.name || 'Journal').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 32);
                    const fileName = `FinBundle_Journal_${safeAssetSlug}_${new Date().toISOString().split('T')[0]}.xlsx`;

                    if (typeof window !== 'undefined' && window.ExcelJS) {
                        const wb = new window.ExcelJS.Workbook();
                        wb.creator = 'FinBundle PRO RC17';
                        wb.created = new Date();
                        const ws = wb.addWorksheet(String(targetAssetNode.name || 'Journal').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Journal');

                        ws.addRow([`${safeT(t, 'bookingJournal', 'Buchungsjournal')} – ${targetAssetNode.name}`]);
                        ws.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };
                        ws.addRow([`${safeT(t, 'dateRangeTitle', 'Zeitraum:')} ${fromDate || safeT(t, 'labelBeginning', 'Anfang')} ${safeT(t, 'wordTo', 'bis')} ${toDate || safeT(t, 'labelToday', 'Heute')} | Filter: ${filterLabel} | ${safeT(t, 'currency', 'Währung')}: ${currency}`]);
                        ws.getRow(2).font = { italic: true, size: 10, color: { argb: 'FF64748B' } };
                        ws.addRow([]);

                        const hdrRow = ws.addRow([
                            safeT(t, 'date', 'Datum'),
                            safeT(t, 'entryType', 'Eintrag'),
                            safeT(t, 'category', 'Kategorie'),
                            safeT(t, 'comment', 'Kommentar / Detail'),
                            safeT(t, 'shares', 'Stücke'),
                            safeT(t, 'price', 'Kurs'),
                            `${safeT(t, 'amount', 'Betrag')} (${currency})`
                        ]);
                        hdrRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
                        hdrRow.eachCell(cell => {
                            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
                            cell.alignment = { vertical: 'middle', horizontal: 'left' };
                        });

                        let totalIn = 0;
                        let totalOut = 0;
                        filtered.forEach(item => {
                            const isPos = ['Einzahlung', 'Kauf', 'Wertanpassung', 'Dividende', 'Abzahlung', 'Zinszahlung'].includes(item.type);
                            const rawAmt = Number(item.amount || 0);
                            const signedAmt = item._isBal ? rawAmt : (item.type === 'Split' ? 0 : (item.type === 'Wertanpassung' ? rawAmt : (isPos ? Math.abs(rawAmt) : -Math.abs(rawAmt))));
                            if (!item._isBal && item.type !== 'Wertanpassung' && item.type !== 'Split') {
                                if (signedAmt >= 0) totalIn += signedAmt; else totalOut += Math.abs(signedAmt);
                            }
                            const row = ws.addRow([
                                item.date || '',
                                item._isBal ? safeT(t, 'balanceLabel', 'SALDO') : (item.type || ''),
                                item._isBal ? safeT(t, 'systemManual', 'System/Manuell') : (item.subCategory || ''),
                                item.comment || '',
                                item.shares ? Number(item.shares) : null,
                                item.price ? Number(item.price) : null,
                                item.type === 'Split' ? null : signedAmt
                            ]);
                            row.getCell(7).numFmt = '#,##0.00';
                            if (item.shares) row.getCell(5).numFmt = '#,##0.####';
                            if (item.price) row.getCell(6).numFmt = '#,##0.00##';
                        });

                        ws.addRow([]);
                        const rIn = ws.addRow(['', safeT(t, 'totalIn', 'Total Ein (+)'), '', '', '', '', totalIn]);
                        const rOut = ws.addRow(['', safeT(t, 'totalOut', 'Total Aus (-)'), '', '', '', '', -totalOut]);
                        const rNet = ws.addRow(['', safeT(t, 'totalNet', 'Total Netto'), '', '', '', '', totalIn - totalOut]);
                        [rIn, rOut, rNet].forEach(r => {
                            r.font = { bold: true };
                            r.getCell(7).numFmt = '#,##0.00';
                        });

                        ws.columns = [
                            { width: 13 }, { width: 18 }, { width: 24 }, { width: 42 }, { width: 12 }, { width: 14 }, { width: 18 }
                        ];
                        ws.views = [{ state: 'frozen', ySplit: 4 }];

                        const buf = await wb.xlsx.writeBuffer();
                        const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                        if (typeof window.finbundleSaveOrShare === 'function') {
                            await window.finbundleSaveOrShare(blob, fileName, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                        } else {
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = fileName;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                        }
                        if (window.showToast) window.showToast(safeT(t, 'msgExportExcelSuccess', 'Excel-Export erfolgreich!'), 'success');
                    } else {
                        // Offline-Fallback: sauberes UTF-8 CSV für Excel
                        const csvLines = ['\uFEFFDatum;Eintrag;Detail;Betrag'];
                        tableBody.forEach(r => {
                            csvLines.push(r.map(c => `"${String(typeof c === 'object' ? (c.text || '') : (c ?? '')).replace(/"/g, '""')}"`).join(';'));
                        });
                        const csvBlob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
                        const csvName = fileName.replace(/\.xlsx$/, '.csv');
                        if (typeof window.finbundleSaveOrShare === 'function') {
                            await window.finbundleSaveOrShare(csvBlob, csvName, 'text/csv');
                        } else {
                            const a = document.createElement('a');
                            a.href = URL.createObjectURL(csvBlob);
                            a.download = csvName;
                            a.click();
                        }
                        if (window.showToast) window.showToast(safeT(t, 'msgExportCsvFallback', 'Als Excel-kompatible CSV exportiert (Offline-Fallback).'), 'info');
                    }
                } catch (err) {
                    console.error('[FormModal] Journal Excel Export Fehler:', err);
                    if (typeof window !== 'undefined' && window.showToast) {
                        window.showToast(`${safeT(t, 'msgExportExcelError', 'Fehler beim Excel-Export: ')}${err.message}`, 'error');
                    }
                }
            })();
            setModalObj(null);
            return;
        }

        const exporter = resolvePdfExporter();
        exporter.exportReport({
            title: `${safeT(t, 'bookingJournal', 'Buchungsjournal')} - ${targetAssetNode.name}`,
            subtitle: `${safeT(t, 'dateRangeTitle', 'Zeitraum:')} ${fromDate ? fmtDateFM(fromDate, data?.settings) : safeT(t, 'labelBeginning', 'Anfang')} ${safeT(t, 'wordTo', 'bis')} ${toDate ? fmtDateFM(toDate, data?.settings) : safeT(t, 'labelToday', 'Heute')} | Filter: ${filterLabel} | ${safeT(t, 'currency', 'Währung')}: ${targetAssetNode.currency || baseCurrency}`,
            tableHeaders,
            tableBody,
            data
        });
        setModalObj(null);
    };

    const handleSave = () => {
        let newData = { ...data };

        // 0. RECURRING RULE CREATE / EDIT (entweder editRecurring oder addBooking mit isRecurring=true)
        if (modalObj.type === 'editRecurring' || (modalObj.type === 'addBooking' && form.isRecurring)) {
            const targetId = activeAssetId || modalObj.assetId || targetAssetNode?.id;
            if (!targetId) {
                if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgSelectTargetAssetFirst', 'Bitte zuerst ein Ziel-Asset wählen.'), 'warning');
                return;
            }
            const startDateVal = form.date || todayIso;
            const startDay = parseInt(String(startDateVal).split('-')[2], 10) || 1;
            const existingRule = modalObj.rule || null;
            const ruleId = existingRule?.id || `rec_${generateId()}`;

            const courtageNum = Math.abs(parseNum(form.courtage) || 0);
            const stampNum = Math.abs(parseNum(form.stampDuty) || 0);
            const otherFeesNum = Math.abs(parseNum(form.otherFees) || 0);
            const whtNum = Math.abs(parseNum(form.withholdingTax) || 0);
            const addTaxNum = Math.abs(parseNum(form.additionalTaxRetention) || 0);

            const newRule = {
                id: ruleId,
                name: (form.recurringName || form.subCategory || form.comment || `${form.type} (${targetAssetNode?.name || 'Asset'})`).trim(),
                assetId: targetId,
                type: form.type || 'Einzahlung',
                subCategory: form.subCategory || '',
                comment: form.comment || '',
                amount: Math.abs(parseNum(form.amount) || 0),
                shares: parseNum(form.shares) > 0 ? parseNum(form.shares) : undefined,
                price: parseNum(form.price) > 0 ? parseNum(form.price) : undefined,
                courtage: courtageNum > 0 ? courtageNum : undefined,
                stampDuty: stampNum > 0 ? stampNum : undefined,
                otherFees: otherFeesNum > 0 ? otherFeesNum : undefined,
                withholdingTax: whtNum > 0 ? whtNum : undefined,
                additionalTaxRetention: addTaxNum > 0 ? addTaxNum : undefined,
                bookingExchangeRate: isForeignCurrency ? activeFxRate : 1,
                targetAssetId: form.targetAssetId || '',
                frequency: form.recurringFrequency || 'monthly',
                dayMode: form.recurringDayMode || 'fixed',
                dayOfMonth: Number(form.recurringDayOfMonth) || startDay,
                startDate: startDateVal,
                endDate: form.recurringEndDate || '',
                active: form.recurringActive !== false,
                lastExecutedDate: existingRule?.lastExecutedDate || null,
                executionCount: existingRule?.executionCount || 0,
                createdAt: existingRule?.createdAt || new Date().toISOString()
            };

            const existingRules = Array.isArray(newData.recurringBookings) ? [...newData.recurringBookings] : [];
            const idx = existingRules.findIndex(r => r.id === ruleId);
            if (idx >= 0) existingRules[idx] = newRule;
            else existingRules.push(newRule);

            let draftData = { ...newData, recurringBookings: existingRules };
            let executedNow = 0;

            if (typeof RecurringBookingEngine.processDueRecurringBookings === 'function') {
                const res = RecurringBookingEngine.processDueRecurringBookings(draftData, todayIso);
                if (res && res.changed) {
                    draftData = { ...draftData, banks: res.nextBanks, recurringBookings: res.nextRecurringBookings };
                    executedNow = res.executedCount || 0;
                }
            }

            updateTreeData({ banks: draftData.banks, recurringBookings: draftData.recurringBookings });
            refreshActiveNode(draftData.banks);

            if (typeof window !== 'undefined' && window.showToast) {
                window.showToast(
                    executedNow > 0
                        ? `${safeT(t, 'msgRecurringSavedAndRun', 'Automatische Buchung gespeichert & fällige Buchung(en) direkt ausgeführt')}: ${executedNow}`
                        : safeT(t, 'msgRecurringSavedFuture', 'Automatische Buchung gespeichert. Sie wird am Stichtag automatisch ausgeführt.'),
                    'success'
                );
            }
            setModalObj(null);
            return;
        }

        if (modalObj.type === 'bulkAction') {
            if (form.bulkOperation === 'exportCsv') {
                const asset = targetAssetNode;
                const rows = [...(asset?.bookings || []), ...(asset?.balances || []).map(b => ({ ...b, type: 'SALDO' }))]
                    .filter(b => modalObj.selectedIds.includes(b.id))
                    .sort((a, b) => new Date(b.date) - new Date(a.date));
                const esc = (v) => '"' + String(v ?? '').split('"').join('""') + '"';
                const header = ['Datum', 'Typ', 'Kategorie', 'Betrag', 'Währung', 'Stücke', 'Kurs', 'FX-Kurs', 'Kommentar'].join(';');
                const csvLines = [header, ...rows.map(r => [
                    r.date, r.type, r.subCategory || '', r.amount ?? 0, asset?.currency || baseCurrency,
                    r.shares ?? '', r.price ?? '', r.bookingExchangeRate ?? 1, r.comment || ''
                ].map(esc).join(';'))];
                const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
                const fname = `${(asset?.name || 'Auswahl').replace(/[^a-zA-Z0-9_-]/g, '_')}_Auswahl.csv`;
                if (typeof window !== 'undefined' && typeof window.finbundleSaveOrShare === 'function') {
                    window.finbundleSaveOrShare(blob, fname, 'text/csv');
                } else {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url; a.download = fname; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
                }
                if (typeof window !== 'undefined' && window.showToast) window.showToast(`${rows.length} ${safeT(t, 'msgCsvExported', 'Einträge als CSV exportiert')}`, 'success');
                setModalObj(null);
                return;
            }

            const updateRecursive = (nodes) => nodes.map(n => {
                if (n.id === modalObj.assetId) {
                    let copy = { ...n };
                    if (form.bulkOperation === 'delete') {
                        if (copy.bookings) copy.bookings = copy.bookings.filter(b => !modalObj.selectedIds.includes(b.id));
                        if (copy.balances) copy.balances = copy.balances.filter(b => !modalObj.selectedIds.includes(b.id));
                    } else if (form.bulkOperation === 'changeCategory' && form.subCategory) {
                        if (copy.bookings) copy.bookings = copy.bookings.map(b => modalObj.selectedIds.includes(b.id) ? { ...b, subCategory: form.subCategory } : b);
                    } else if (form.bulkOperation === 'changeComment' && form.comment) {
                        if (copy.bookings) copy.bookings = copy.bookings.map(b => modalObj.selectedIds.includes(b.id) ? { ...b, comment: form.comment } : b);
                    } else if (form.bulkOperation === 'appendTag' && form.comment) {
                        const tagClean = form.comment.trim();
                        if (copy.bookings) copy.bookings = copy.bookings.map(b => {
                            if (!modalObj.selectedIds.includes(b.id)) return b;
                            const cur = String(b.comment || '').trim();
                            if (cur.toLowerCase().includes(tagClean.toLowerCase())) return b;
                            return { ...b, comment: cur ? `${cur} ${tagClean}` : tagClean };
                        });
                    } else if (form.bulkOperation === 'changeDate' && form.date) {
                        if (copy.bookings) copy.bookings = copy.bookings.map(b => modalObj.selectedIds.includes(b.id) ? { ...b, date: form.date } : b);
                        if (copy.balances) copy.balances = copy.balances.map(b => modalObj.selectedIds.includes(b.id) ? { ...b, date: form.date } : b);
                    }
                    return copy;
                }
                if (n.children) return { ...n, children: updateRecursive(n.children) };
                return n;
            });
            newData.banks = updateRecursive(newData.banks);
            if (typeof window !== 'undefined' && window.showToast) window.showToast(`${modalObj.selectedIds.length} ${safeT(t, 'msgEntriesEdited', 'Einträge bearbeitet')}`, "success");
            updateTreeData(newData);
            refreshActiveNode(newData.banks);
            setModalObj(null);
            return;
        }

        if (modalObj.type === 'editGoal') {
            newData.goals = { ...(data.goals || {}), fire: { target: Number(form.target || 0), year: Number(form.year || (currentYear + 15)) } };
        } else if (modalObj.type === 'addScenario') {
            newData.scenarios = [...(data.scenarios || []), { id: generateId(), name: form.name || safeT(t, 'newTargetName', 'Neu'), date: form.date, impact: Number(form.impact || 0) }];
        } else if (modalObj.type === 'addBank') {
            const createdBankName = (form.name || '').trim() || safeT(t, 'newBankName', 'Neue Bank');
            newData.banks = [...(data.banks || []), { id: generateId(), name: createdBankName, type: 'bank', isArchived: false, children: [] }];
            if (typeof window !== 'undefined') {
                setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('finbundle-tilehub-navigate', {
                        detail: { bankName: createdBankName, categoryName: 'ALL' }
                    }));
                }, 40);
            }
        } else if (modalObj.type === 'addBudget' || modalObj.type === 'editBudget') {
            const group = modalObj.budgetGroup;
            newData.budget = {
                incomeSources: [...(data.budget?.incomeSources || [])],
                expenses: [...(data.budget?.expenses || [])],
                subscriptions: [...(data.budget?.subscriptions || [])]
            };
            if (!newData.budget[group]) newData.budget[group] = [];
            if (modalObj.type === 'editBudget') {
                newData.budget[group] = newData.budget[group].map(item =>
                    item.id === modalObj.item.id ? { ...item, name: form.name, amount: Number(form.amount || 0), frequency: form.frequency || 'monthly', ruleCategory: form.ruleCategory || 'needs' } : item
                );
            } else {
                newData.budget[group] = [...newData.budget[group], { id: generateId(), name: form.name || safeT(t, 'newBudgetItem', 'Neuer Posten'), amount: Number(form.amount || 0), frequency: form.frequency || 'monthly', ruleCategory: form.ruleCategory || 'needs' }];
            }
        } else if (['addBooking', 'editBooking', 'addBalance', 'editBalance'].includes(modalObj.type)) {
            const bookingRate = form.bookingExchangeRate ? parseFloat(String(form.bookingExchangeRate).replace(',', '.')) : 0;
            const nodeRate = targetAssetNode?.exchangeRate ? parseFloat(String(targetAssetNode.exchangeRate).replace(',', '.')) : 1;
            const sourceRate = isForeignCurrency ? (bookingRate || nodeRate || 1) : 1;
            const mainBookingId = modalObj.item?.id || generateId();

            const courtageVal = Math.abs(parseNum(form.courtage) || 0);
            const stampDutyVal = Math.abs(parseNum(form.stampDuty) || 0);
            const otherFeesVal = Math.abs(parseNum(form.otherFees) || 0);
            const whtVal = Math.abs(parseNum(form.withholdingTax) || 0);
            const addTaxVal = Math.abs(parseNum(form.additionalTaxRetention) || 0);
            const totalFeesLegacy = Number((courtageVal + otherFeesVal).toFixed(2));
            const totalTaxesLegacy = Number((stampDutyVal + whtVal + addTaxVal).toFixed(2));

            const cleanMainAmount = Number(parseNum(form.amount) || 0);
            const isCreditCardSettlement = targetAssetNode?.assetClass === 'credit_card' && form.type === 'Einzahlung';

            // Für das optionale Verrechnungskonto (Cash-Konto) die effektive Netto-Belastung bzw. Gutschrift inkl. Gebühren berechnen
            let cashCounterpartAssetAmount = Math.abs(cleanMainAmount);
            if (form.type === 'Kauf') {
                cashCounterpartAssetAmount = Math.abs(cleanMainAmount) + courtageVal + stampDutyVal + otherFeesVal;
            } else if (form.type === 'Verkauf') {
                cashCounterpartAssetAmount = Math.max(0, Math.abs(cleanMainAmount) - courtageVal - stampDutyVal - otherFeesVal);
            } else if (form.type === 'Dividende') {
                cashCounterpartAssetAmount = Math.max(0, Math.abs(cleanMainAmount) - whtVal - addTaxVal - otherFeesVal);
            }
            const counterpartAmountInBase = cashCounterpartAssetAmount * sourceRate;
            let generatedFeeCount = 0;

            const updateRecursive = (nodes) => nodes.map(n => {
                let copy = { ...n };

                // Gegenbuchung auf Ziel- / Verrechnungskonto (bei Kauf, Verkauf, Dividende, Umbuchung, Kreditkarten-Ausgleich)
                if (form.targetAssetId && n.id === form.targetAssetId && modalObj.type === 'addBooking') {
                    copy.bookings = Array.isArray(n.bookings) ? [...n.bookings] : [];
                    const isTargetSecurity = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(copy.assetClass);
                    const isTargetForeign = copy.currency && copy.currency !== baseCurrency;
                    let targetRate = copy.exchangeRate ? parseFloat(String(copy.exchangeRate).replace(',', '.')) : 1;
                    if (!isTargetForeign) targetRate = 1;
                    const finalTargetAmount = targetRate !== 0 ? (counterpartAmountInBase / targetRate) : counterpartAmountInBase;

                    let targetType = isTargetSecurity ? 'Kauf' : 'Einzahlung';
                    let targetSubCat = safeT(t, 'transferIn', 'Umbuchung Eingang');
                    let targetComment = form.comment || '';

                    if (isCreditCardSettlement) {
                        targetType = 'Auszahlung';
                        targetSubCat = safeT(t, 'ccSettlementOut', `Kartenabrechnung ${targetAssetNode?.name || ''}`).trim();
                        targetComment = form.comment || '#Kreditkartenausgleich';
                    } else if (form.type === 'Kauf') {
                        targetType = 'Auszahlung';
                        targetSubCat = `Wertschriftenkauf ${targetAssetNode?.name || ''}`.trim();
                        targetComment = form.comment || `${form.shares || ''} Stk. à ${form.price || ''} (inkl. Spesen)`.trim();
                    } else if (form.type === 'Verkauf') {
                        targetType = 'Einzahlung';
                        targetSubCat = `Wertschriftenverkauf ${targetAssetNode?.name || ''}`.trim();
                        targetComment = form.comment || `${form.shares || ''} Stk. à ${form.price || ''} (Netto)`.trim();
                    } else if (form.type === 'Dividende') {
                        targetType = isTargetSecurity ? 'Kauf' : 'Einzahlung';
                        targetSubCat = safeT(t, 'divIn', 'Dividenden Eingang');
                    }

                    copy.bookings.push({
                        id: generateId(),
                        date: form.date,
                        type: targetType,
                        subCategory: targetSubCat,
                        comment: targetComment,
                        amount: Number(finalTargetAmount.toFixed(2)),
                        bookingExchangeRate: isTargetForeign ? targetRate : 1,
                        linkedBookingId: mainBookingId,
                        _timestamp: Date.now()
                    });
                }

                if (n.id === (activeAssetId || modalObj.assetId)) {
                    if (modalObj.type.includes('Booking')) {
                        copy.bookings = Array.isArray(n.bookings) ? [...n.bookings] : [];
                        if (modalObj.item) {
                            // Alte Hauptbuchung und eventuell zugehörige automatisch generierte Gebührenbuchungen ersetzen
                            copy.bookings = copy.bookings.filter(b => b.id !== modalObj.item.id && b.linkedBookingId !== modalObj.item.id);
                        }

                        const existingSameDate = copy.bookings.filter(b => b.date === form.date);
                        const baseOrder = existingSameDate.reduce((m, b) => Math.max(m, Number(b.customOrder || 0)), -1) + 1;

                        let saveType = form.type;
                        let saveCat = form.subCategory;
                        if (form.type === 'Umbuchung') {
                            saveType = 'Auszahlung';
                            saveCat = saveCat || safeT(t, 'transferOut', 'Umbuchung Ausgang');
                        } else if (isCreditCardSettlement && !saveCat) {
                            saveCat = safeT(t, 'ccSettlementIn', 'Kartenabrechnung Ausgleich');
                        }

                        if (saveType === 'Wertanpassung' && Number(form.price) > 0) {
                            copy.price = Number(form.price);
                        }

                        if (saveType === 'Split') {
                            const sFrom = Math.max(0.0001, parseNum(form.splitFrom) || 1);
                            const sTo = Math.max(0.0001, parseNum(form.splitTo) || 1);
                            const sRatio = Number((sTo / sFrom).toFixed(6));
                            if (!modalObj.item && Number(copy.price) > 0 && sRatio > 0) {
                                copy.price = Number((Number(copy.price) / sRatio).toFixed(4));
                            }
                            copy.bookings.push({
                                id: mainBookingId,
                                date: form.date,
                                type: 'Split',
                                subCategory: saveCat || (sRatio >= 1 ? safeT(t, 'catStockSplit', 'Aktiensplit') : safeT(t, 'catReverseSplit', 'Reverse-Split')),
                                comment: form.comment,
                                amount: 0,
                                splitFrom: sFrom,
                                splitTo: sTo,
                                splitRatio: sRatio,
                                bookingExchangeRate: 1,
                                customOrder: baseOrder,
                                _timestamp: modalObj.item?._timestamp || Date.now()
                            });
                        } else {
                            copy.bookings.push({
                                id: mainBookingId,
                                date: form.date,
                                type: saveType,
                                subCategory: saveCat,
                                comment: form.comment,
                                amount: cleanMainAmount,
                                shares: saveType === 'Wertanpassung' ? undefined : (form.shares ? Number(form.shares) : undefined),
                                price: form.price ? Number(form.price) : undefined,
                                courtage: courtageVal > 0 ? courtageVal : undefined,
                                stampDuty: stampDutyVal > 0 ? stampDutyVal : undefined,
                                otherFees: otherFeesVal > 0 ? otherFeesVal : undefined,
                                withholdingTax: whtVal > 0 ? whtVal : undefined,
                                additionalTaxRetention: addTaxVal > 0 ? addTaxVal : undefined,
                                fees: totalFeesLegacy > 0 ? totalFeesLegacy : undefined,
                                taxes: totalTaxesLegacy > 0 ? totalTaxesLegacy : undefined,
                                bookingExchangeRate: form.bookingExchangeRate ? Number(form.bookingExchangeRate) : 1,
                                enteredCurrency: isForeignCurrency ? inputCurrencyMode : 'asset',
                                customOrder: modalObj.item?.customOrder ?? baseOrder,
                                _timestamp: modalObj.item?._timestamp || Date.now()
                            });

                            // Alle ausgefüllten optionalen Schweizer Nebenkosten als echte Gebühr-Buchungen auf dem Asset verbuchen!
                            if (typeof RecurringBookingEngine.buildSwissFeeBookings === 'function' && ['Kauf', 'Verkauf', 'Dividende'].includes(form.type)) {
                                const feeBookings = RecurringBookingEngine.buildSwissFeeBookings({
                                    parentBookingId: mainBookingId,
                                    date: form.date,
                                    courtage: ['Kauf', 'Verkauf'].includes(form.type) ? courtageVal : 0,
                                    stampDuty: ['Kauf', 'Verkauf'].includes(form.type) ? stampDutyVal : 0,
                                    otherFees: otherFeesVal,
                                    withholdingTax: form.type === 'Dividende' ? whtVal : 0,
                                    additionalTaxRetention: form.type === 'Dividende' ? addTaxVal : 0,
                                    bookingExchangeRate: form.bookingExchangeRate ? Number(form.bookingExchangeRate) : 1,
                                    baseComment: form.comment || `${form.type} ${targetAssetNode?.name || ''}`.trim(),
                                    baseCustomOrder: baseOrder,
                                    jurisdiction: JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null,
                                    txType: form.type
                                });
                                generatedFeeCount = feeBookings.length;
                                feeBookings.forEach(fb => copy.bookings.push(fb));
                            }
                        }
                    } else {
                        copy.balances = Array.isArray(n.balances) ? [...n.balances] : [];
                        if (modalObj.item) copy.balances = copy.balances.filter(b => b.id !== modalObj.item.id);
                        copy.balances.push({
                            id: modalObj.item?.id || generateId(),
                            date: form.date,
                            amount: Number(form.amount || 0),
                            comment: form.comment || '',
                            bookingExchangeRate: Number(form.bookingExchangeRate || 1)
                        });
                    }
                }
                if (n.children) copy.children = updateRecursive(n.children);
                return copy;
            });
            newData.banks = updateRecursive(newData.banks);
            refreshActiveNode(newData.banks);

            if (typeof window !== 'undefined' && window.showToast) {
                window.showToast(
                    generatedFeeCount > 0
                        ? `${safeT(t, 'msgSaveSuccess2', 'Erfolgreich gespeichert')} (+ ${generatedFeeCount} ${safeT(t, 'msgFeeBookingsAddedSuffix', 'Gebühren-/Steuerbuchung(en) verbucht')})`
                        : safeT(t, 'msgSaveSuccess2', 'Erfolgreich gespeichert'),
                    'success'
                );
            }
            updateTreeData(newData);
            setModalObj(null);
            return;
        } else if (modalObj.type === 'addCategory' || modalObj.type === 'addAsset') {
            const effectiveParentId = targetParentId || modalObj.parentId || ((data?.banks || []).find(b => !b.isArchived)?.id || (data?.banks || [])[0]?.id);
            if (!effectiveParentId) {
                if (typeof window !== 'undefined' && window.showToast) {
                    window.showToast(safeT(t, 'msgCreateBankFirst', 'Bitte zuerst eine Bank / ein Institut anlegen.'), 'warning');
                }
                return;
            }
            const updateRecursive = (nodes) => nodes.map(n => {
                if (n.id === effectiveParentId) {
                    let copy = { ...n, children: Array.isArray(n.children) ? [...n.children] : [] };
                    if (modalObj.type === 'addCategory') {
                        copy.children.push({
                            id: generateId(),
                            name: form.name || safeT(t, 'newCategoryName', 'Neue Kategorie'),
                            type: 'category',
                            isArchived: false,
                            children: []
                        });
                    } else {
                        const ac = form.assetClass || 'cash';
                        const selectedCur = form.currency || baseCurrency;
                        const fxRate = selectedCur === baseCurrency ? 1.0 : (Number(suggestedFxRate) || Number(form.bookingExchangeRate) || 1.0);
                        const isLiq = !['pension_cash', 'pension_fund', 'realestate', 'mortgage', 'pension_3a_managed', 'pension_3a_cash', 'pension_3a_fund'].includes(ac);

                        const newAssetObj = {
                            id: generateId(),
                            name: form.name || (ac === 'credit_card' ? safeT(t, 'newCreditCardName', 'Neue Kreditkarte') : safeT(t, 'newAssetName', 'Neues Asset')),
                            type: 'asset',
                            currency: selectedCur,
                            exchangeRate: fxRate,
                            isLiquid: isLiq,
                            isArchived: false,
                            assetClass: ac,
                            balances: [],
                            bookings: [],
                            ticker: form.ticker || '',
                            isin: form.isin || ''
                        };

                        if (ac === 'credit_card') {
                            newAssetObj.cardLimit = Number(form.cardLimit || 5000);
                        }
                        copy.children.push(newAssetObj);
                    }
                    return copy;
                }
                if (n.children) return { ...n, children: updateRecursive(n.children) };
                return n;
            });
            newData.banks = updateRecursive(newData.banks);
        }

        if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgSaveSuccess2', 'Erfolgreich gespeichert'), 'success');
        updateTreeData(newData);
        if (LogoService && data?.settings?.showAssetLogos !== false && (modalObj.type === 'addAsset' || modalObj.type === 'addBank')) {
            const candidateNode = modalObj.type === 'addBank'
                ? { type: 'bank', name: form.name }
                : { type: 'asset', name: form.name, assetClass: form.assetClass, ticker: form.ticker, isin: form.isin };
            if (candidateNode.type === 'bank' || candidateNode.ticker || candidateNode.isin) {
                LogoService.fetchLogoDataUrl({ node: candidateNode, finKeys: data?.settings?.finApiKeys || {} })
                    .then(res => {
                        if (res && res.dataUrl && res.key) {
                            const nextCache = { ...(newData.logoCache || {}), [res.key]: res.dataUrl };
                            const ci = LogoService.cleanIsin(candidateNode.isin);
                            const ct = LogoService.cleanTickerFull(candidateNode.ticker);
                            if (ci) nextCache[ci] = res.dataUrl;
                            if (ct) nextCache[ct] = res.dataUrl;
                            updateTreeData({ logoCache: nextCache });
                        }
                    })
                    .catch(() => {});
            }
        }
        setModalObj(null);
    };

    const handleItemDelete = () => {
        if (modalObj.type === 'editRecurring' && modalObj.rule) {
            const nextRules = (data.recurringBookings || []).filter(r => r.id !== modalObj.rule.id);
            updateTreeData({ recurringBookings: nextRules });
            if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgRecurringDeleted', 'Automatische Buchung gelöscht.'), 'success');
            setModalObj({ type: 'manageRecurring', assetId: modalObj.assetId });
            return;
        }
        if (!modalObj.item || !modalObj.assetId) return;
        let newData = { ...data };
        const updateRecursive = (nodes) => nodes.map(n => {
            if (n.id === modalObj.assetId) {
                let copy = { ...n };
                if (modalObj.type.includes('Booking') && copy.bookings) {
                    copy.bookings = copy.bookings.filter(b => b.id !== modalObj.item.id && b.linkedBookingId !== modalObj.item.id);
                } else if (modalObj.type.includes('Balance') && copy.balances) {
                    copy.balances = copy.balances.filter(b => b.id !== modalObj.item.id);
                }
                return copy;
            }
            if (n.children) return { ...n, children: updateRecursive(n.children) };
            return n;
        });
        newData.banks = updateRecursive(newData.banks);
        updateTreeData(newData);
        refreshActiveNode(newData.banks);
        if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgDeleted', 'Gelöscht'), 'success');
        setModalObj(null);
    };

    // =========================================================================
    // VERWALTUNGS-MODAL FÜR AUTOMATISCHE BUCHUNGEN (manageRecurring)
    // =========================================================================
    if (modalObj.type === 'manageRecurring') {
        const allRules = Array.isArray(data?.recurringBookings) ? data.recurringBookings : [];
        const filterAssetId = modalObj.assetId || null;
        const visibleRules = filterAssetId ? allRules.filter(r => r.assetId === filterAssetId) : allRules;
        const filteredAsset = filterAssetId ? allAssets.find(a => a.id === filterAssetId) : null;

        const handleToggleRule = (ruleId) => {
            const next = allRules.map(r => r.id === ruleId ? { ...r, active: r.active === false ? true : false } : r);
            updateTreeData({ recurringBookings: next });
        };

        const handleDeleteRule = (ruleId) => {
            if (!window.confirm(safeT(t, 'confirmDeleteRecurringRule', 'Diese automatische Buchungsregel wirklich löschen? (Bereits ausgeführte Buchungen bleiben erhalten.)'))) return;
            updateTreeData({ recurringBookings: allRules.filter(r => r.id !== ruleId) });
            if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgRecurringDeleted', 'Automatische Buchung gelöscht.'), 'info');
        };

        const handleRunDueNow = () => {
            if (typeof RecurringBookingEngine.processDueRecurringBookings !== 'function') return;
            const res = RecurringBookingEngine.processDueRecurringBookings(data, todayIso);
            if (res && res.changed) {
                updateTreeData({ banks: res.nextBanks, recurringBookings: res.nextRecurringBookings });
                refreshActiveNode(res.nextBanks);
                if (typeof window !== 'undefined' && window.showToast) {
                    window.showToast(
                        res.executedCount > 0
                            ? `${res.executedCount} ${safeT(t, 'msgRecurringExecuted', 'automatische Buchung(en) per Stichtag ausgeführt.')} (${todayIso})`
                            : safeT(t, 'msgRecurringUpToDate', 'Alle Regeln sind bereits auf dem aktuellen Stand.'),
                        res.executedCount > 0 ? 'success' : 'info'
                    );
                }
            } else if (typeof window !== 'undefined' && window.showToast) {
                window.showToast(`${safeT(t, 'msgRecurringNoneDue', 'Keine fälligen Buchungen bis zum Stichtag')} ${todayIso}.`, 'info');
            }
        };

        return renderModalPortaled(
            <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[205] p-2 sm:p-4" onClick={() => setModalObj(null)}>
                <div
                    data-android-sheet={isAndroidSheet ? 'true' : undefined}
                    onClick={e => e.stopPropagation()}
                    className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[96vw] sm:max-w-3xl border border-slate-200 dark:border-slate-700/90 overflow-hidden flex flex-col max-h-[90vh]"
                >
                    <div className="flex justify-between items-center gap-2.5 px-4 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                <Icon name="RefreshCw" size={17} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">
                                    {safeT(t, 'menuRecurringBookings', 'Automatische Buchungen')}
                                    {filteredAsset ? ` – ${filteredAsset.name}` : ''}
                                </h3>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                    {safeT(t, 'descRecurringSubtitle', 'Daueraufträge & Sparpläne werden am Stichtag automatisch gebucht')} (<span className="font-mono font-bold">{fmtDateFM(todayIso, data?.settings)}</span>)
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setModalObj(null)}
                            className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        >
                            <Icon name="X" size={15} />
                        </button>
                    </div>

                    <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3 finspa-scrollbar">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setModalObj({
                                        type: 'addBooking',
                                        assetId: filterAssetId || (selectedNode?.type === 'asset' ? selectedNode.id : allAssets.find(a => !a.isArchived)?.id),
                                        asRecurring: true,
                                        defaultType: filteredAsset ? getAvailableBookingTypesForClass(filteredAsset.assetClass)[0] : 'Einzahlung'
                                    })}
                                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                                >
                                    <Icon name="Plus" size={14} /> {safeT(t, 'btnNewRecurringBooking', 'Neue automatische Buchung')}
                                </button>
                                {filterAssetId && (
                                    <button
                                        type="button"
                                        onClick={() => setModalObj({ type: 'manageRecurring' })}
                                        className="px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                        {safeT(t, 'btnShowAllAssets', 'Alle Assets anzeigen')} ({allRules.length})
                                    </button>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={handleRunDueNow}
                                className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                                <Icon name="CheckCircle" size={13} /> {safeT(t, 'btnRunDueNow', 'Fällige jetzt prüfen')}
                            </button>
                        </div>

                        {visibleRules.length === 0 ? (
                            <div className="p-8 text-center rounded-2xl border-2 border-dashed border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/30 space-y-2">
                                <Icon name="Calendar" size={32} className="mx-auto text-gray-400 opacity-50" />
                                <div className="font-bold text-sm text-slate-700 dark:text-slate-200">
                                    {safeT(t, 'emptyRecurringTitle', 'Noch keine automatischen Buchungen eingerichtet')}
                                </div>
                                <p className="text-xs text-gray-500 max-w-md mx-auto">
                                    {safeT(t, 'emptyRecurringDesc', 'Richte wiederkehrende Lohnzahlungen, Mieten, 3a-Daueraufträge oder ETF-Sparpläne ein — täglich, monatlich, am Monatsanfang (1.) oder am Monatsende (28.–31.).')}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {visibleRules.map(rule => {
                                    const asset = allAssets.find(a => a.id === rule.assetId);
                                    const cur = asset?.currency || baseCurrency;
                                    const isActive = rule.active !== false;
                                    const nextDue = typeof RecurringBookingEngine.computeNextOccurrence === 'function'
                                        ? (rule.lastExecutedDate ? RecurringBookingEngine.computeNextOccurrence(rule, rule.lastExecutedDate) : RecurringBookingEngine.computeNextOccurrence(rule, null))
                                        : rule.nextDueDate;
                                    const schedLabel = typeof RecurringBookingEngine.formatScheduleSummary === 'function'
                                        ? RecurringBookingEngine.formatScheduleSummary(rule)
                                        : rule.frequency;

                                    return (
                                        <div
                                            key={rule.id}
                                            className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                                isActive
                                                    ? 'bg-white dark:bg-slate-800/60 border-gray-200 dark:border-slate-700 shadow-xs'
                                                    : 'bg-gray-50 dark:bg-slate-900/40 border-gray-200/60 dark:border-slate-800 opacity-65'
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                                                    <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{rule.name || rule.subCategory || rule.type}</span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                                                        {rule.type}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                        {schedLabel}
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                                    <span>Asset: <strong className="text-slate-700 dark:text-slate-200">{asset?.name || '(Gelöscht)'}</strong></span>
                                                    <span>{safeT(t, 'labelNextDueDate', 'Nächster Termin')}: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{nextDue ? fmtDateFM(nextDue, data?.settings) : safeT(t, 'labelEnded', 'Beendet')}</strong></span>
                                                    {rule.lastExecutedDate && (
                                                        <span>{safeT(t, 'labelLastExecuted', 'Zuletzt')}: <span className="font-mono">{fmtDateFM(rule.lastExecutedDate, data?.settings)}</span> ({rule.executionCount || 0}×)</span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                                <span className="font-mono font-black text-sm text-slate-900 dark:text-white">
                                                    {(typeof window !== 'undefined' && window.FinBundleFormat?.formatCurrency) ? window.FinBundleFormat.formatCurrency(rule.amount || 0, cur, data?.settings || {}) : `${Number(rule.amount || 0).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur}`}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleRule(rule.id)}
                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                                        isActive
                                                            ? 'border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
                                                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                                                    }`}
                                                >
                                                    {isActive ? safeT(t, 'btnPauseRule', 'Pausieren') : safeT(t, 'btnActivateRule', 'Aktivieren')}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setModalObj({ type: 'editRecurring', rule, assetId: rule.assetId })}
                                                    className="p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-500 hover:text-blue-600 hover:border-blue-400 cursor-pointer"
                                                    title={safeT(t, 'titleEditRule', 'Regel bearbeiten')}
                                                >
                                                    <Icon name="Edit" size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteRule(rule.id)}
                                                    className="p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-400 hover:text-rose-600 hover:border-rose-400 cursor-pointer"
                                                    title={safeT(t, 'titleDeleteRule', 'Regel löschen')}
                                                >
                                                    <Icon name="Trash" size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="fb-sheet-footer p-3.5 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex justify-end shrink-0">
                        <button
                            type="button"
                            onClick={() => setModalObj(null)}
                            className={`px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-xs ${isAndroidSheet ? 'w-full sm:w-auto' : ''}`}
                        >
                            {safeT(t, 'btnClose', 'Schliessen')}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const ac = targetAssetNode?.assetClass || 'cash';
    const isBookingModal = (modalObj.type?.includes('Booking') && modalObj.type !== 'printAssetBookings') || modalObj.type === 'editRecurring';
    const availableBookingTypes = isBookingModal ? getAvailableBookingTypesForClass(ac) : ['Einzahlung', 'Auszahlung', 'Umbuchung'];

    const activeBookingCategories = data.settings?.bookingCategories || defaultBookingCategories || {};
    const availableSubCategories = activeBookingCategories[form.type] || [];
    const isSecurities = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(ac);
    const isCreditCardAsset = ac === 'credit_card';

    const currentSh = getActualShares(targetAssetNode);
    const currentPr = getActualPrice(targetAssetNode);

    const tradeAmountNum = Math.abs(parseNum(form.amount) || 0);
    const courtageNum = Math.abs(parseNum(form.courtage) || 0);
    const stampDutyNum = Math.abs(parseNum(form.stampDuty) || 0);
    const otherFeesNum = Math.abs(parseNum(form.otherFees) || 0);
    const whtNum = Math.abs(parseNum(form.withholdingTax) || 0);
    const addTaxNumPreview = Math.abs(parseNum(form.additionalTaxRetention) || 0);
    const totalSecCosts = ['Kauf', 'Verkauf'].includes(form.type)
        ? (courtageNum + stampDutyNum + otherFeesNum)
        : (form.type === 'Dividende' ? (whtNum + addTaxNumPreview + otherFeesNum) : 0);
    const netSettlementPreview = form.type === 'Kauf'
        ? (tradeAmountNum + totalSecCosts)
        : Math.max(0, tradeAmountNum - totalSecCosts);

    const recurringPreviewDates = useMemo(() => {
        if (!form.isRecurring || typeof RecurringBookingEngine.getUpcomingOccurrences !== 'function') return [];
        const startDay = parseInt(String(form.date || todayIso).split('-')[2], 10) || 1;
        return RecurringBookingEngine.getUpcomingOccurrences({
            frequency: form.recurringFrequency || 'monthly',
            dayMode: form.recurringDayMode || 'fixed',
            dayOfMonth: Number(form.recurringDayOfMonth) || startDay,
            startDate: form.date || todayIso,
            endDate: form.recurringEndDate || ''
        }, 3);
    }, [form.isRecurring, form.recurringFrequency, form.recurringDayMode, form.recurringDayOfMonth, form.date, form.recurringEndDate, todayIso]);

    const freqMeta = (RecurringBookingEngine.RECURRING_FREQUENCIES || []).find(f => f.id === form.recurringFrequency);
    const showDayModeControls = Boolean(freqMeta ? freqMeta.usesDayMode : ['monthly', 'quarterly', 'semi_annually', 'yearly'].includes(form.recurringFrequency));

    let modalTitle = modalObj.type.includes('edit') ? safeT(t, 'modalEdit', 'Bearbeiten') : safeT(t, 'modalNew', 'Neu');
    if (modalObj.type === 'addBooking') modalTitle = form.isRecurring ? safeT(t, 'modalNewRecurring', 'Automatische Buchung anlegen') : (isSecurities ? safeT(t, 'modalNewSecTx', 'Wertschriften-Transaktion erfassen') : (isCreditCardAsset ? safeT(t, 'modalNewCardTx', 'Kreditkartenbuchung erfassen') : safeT(t, 'addBookingBtn', 'Buchung erfassen')));
    if (modalObj.type === 'editRecurring') modalTitle = safeT(t, 'modalEditRecurring', 'Automatische Buchung bearbeiten');
    if (modalObj.type === 'addAsset' && form.assetClass === 'credit_card') modalTitle = safeT(t, 'addCreditCard', 'Kreditkarte hinzufügen');
    if (modalObj.type === 'printAssetBookings') modalTitle = safeT(t, 'printTitle', 'Journal Drucken');
    if (modalObj.type === 'bulkAction') modalTitle = safeT(t, 'titleBulkAction', 'Massenbearbeitung');

    const modalWidthClass = isBookingModal ? 'max-w-xl' : 'max-w-md';
    const assetCurLabel = targetAssetNode?.currency || baseCurrency;
    const costDisplayCur = (isForeignCurrency && inputCurrencyMode === 'base') ? baseCurrency : assetCurLabel;

    const androidHeaderIcon = modalObj.type === 'bulkAction' ? 'Layers'
        : modalObj.type === 'printAssetBookings' ? 'Printer'
        : modalObj.type === 'addBank' ? 'Building'
        : modalObj.type === 'addCategory' ? 'FolderPlus'
        : modalObj.type === 'addBudget' ? 'DollarSign'
        : (modalObj.type === 'addAsset' && form.assetClass === 'credit_card') ? 'CreditCard'
        : (isSecurities ? 'TrendingUp' : (isCreditCardAsset ? 'CreditCard' : 'Wallet'));

    return renderModalPortaled(
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[205] p-2 sm:p-4" onClick={() => setModalObj(null)}>
        <div
          data-android-sheet={isAndroidSheet ? 'true' : undefined}
          onClick={e => e.stopPropagation()}
          className={`bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[96vw] ${isBookingModal ? 'sm:max-w-2xl' : 'sm:max-w-lg'} border border-slate-200 dark:border-slate-700/90 max-h-[90vh] overflow-hidden flex flex-col`}
        >
          <div className="flex justify-between items-center gap-2.5 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    {AssetLogo && targetAssetNode && (isBookingModal || modalObj.type.includes('Balance')) ? (
                        <AssetLogo node={targetAssetNode} logoCache={data?.logoCache} enabled={data?.settings?.showAssetLogos !== false} size={22} fallbackIcon={androidHeaderIcon} fallbackColor="text-blue-600" />
                    ) : (
                        <Icon name={androidHeaderIcon} size={17} />
                    )}
                </div>
                <div className="min-w-0">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white truncate leading-tight">{modalTitle}</h3>
                    {targetAssetNode && (isBookingModal || modalObj.type.includes('Balance')) && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {targetAssetNode.bankName ? `${targetAssetNode.bankName} · ` : ''}{targetAssetNode.name} • <span className="font-mono font-bold">{assetCurLabel}</span>
                        </div>
                    )}
                </div>
            </div>
            <button
                type="button"
                onClick={() => setModalObj(null)}
                className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
                <Icon name="X" size={15}/>
            </button>
          </div>
          
          <div className="p-4 sm:p-5 space-y-4 text-sm text-gray-700 dark:text-gray-300 overflow-y-auto finspa-scrollbar flex-1">

              {modalObj.type === 'bulkAction' && (
                  <div className="space-y-4">
                      <div className="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-800 dark:text-indigo-300 p-4 rounded-xl border border-indigo-200 dark:border-indigo-800/50 text-sm font-medium shadow-sm flex items-start gap-3">
                          <Icon name="Info" size={18} className="mt-0.5 shrink-0" />
                          <span>{safeT(t, 'descBulkEdit1', 'Sie bearbeiten aktuell')} <strong>{modalObj.selectedIds.length}</strong> {safeT(t, 'descBulkEdit2', 'ausgewählte Einträge.')}</span>
                      </div>
                      
                      <div>
                          <label className="block font-bold mb-2 text-xs uppercase tracking-wider text-gray-500">{safeT(t, 'labelSelectAction', 'Aktion wählen')}</label>
                          <select 
                              className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500 outline-none" 
                              value={form.bulkOperation} 
                              onChange={e => setForm({...form, bulkOperation: e.target.value})}
                          >
                              <option value="delete">{safeT(t, 'optBulkDelete', 'Ausgewählte Einträge löschen')}</option>
                              <option value="changeCategory">{safeT(t, 'optBulkCategory', 'Kategorie (Dropdown) ändern')}</option>
                              <option value="appendTag">{safeT(t, 'optBulkAppendTag', '#Tag an bestehende Kommentare anhängen')}</option>
                              <option value="changeComment">{safeT(t, 'optBulkComment', 'Kommentar komplett überschreiben')}</option>
                              <option value="changeDate">{safeT(t, 'optBulkDate', 'Datum für alle ändern')}</option>
                              <option value="exportCsv">{safeT(t, 'optBulkExportCsv', 'Ausgewählte Buchungen als CSV exportieren')}</option>
                          </select>
                      </div>

                      {form.bulkOperation === 'changeCategory' && (
                          <div className="animate-fade-in mt-4">
                              <label className="block font-bold mb-2 text-xs uppercase tracking-wider text-gray-500">{safeT(t, 'labelSetNewCategory', 'Neue Kategorie setzen')}</label>
                              <input type="text" list="bulk-categories" className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder={safeT(t, 'placeholderCategory', 'Kategorie wählen oder tippen...')} value={form.subCategory || ''} onChange={e => setForm({...form, subCategory: e.target.value})} />
                              <datalist id="bulk-categories">
                                  {Object.values(activeBookingCategories).flat().filter((v,i,a)=>a.indexOf(v)===i).map(cat => <option key={cat} value={cat} />)}
                              </datalist>
                          </div>
                      )}

                      {(form.bulkOperation === 'changeComment' || form.bulkOperation === 'appendTag') && (
                          <div className="animate-fade-in mt-4">
                              <label className="block font-bold mb-2 text-xs uppercase tracking-wider text-gray-500">{safeT(t, 'labelSetNewComment', 'Neuer Kommentar / Tags')}</label>
                              <input type="text" className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-white shadow-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder={safeT(t, 'placeholderTaxExample', `#Steuererklärung${currentYear}`)} value={form.comment || ''} onChange={e => setForm({...form, comment: e.target.value})} />
                          </div>
                      )}

                      {form.bulkOperation === 'changeDate' && (
                          <div className="animate-fade-in mt-4">
                              <label className="block font-bold mb-2 text-xs uppercase tracking-wider text-gray-500">{safeT(t, 'labelSetNewDate', 'Neues Datum setzen')}</label>
                              <FormattedDateInput settings={data?.settings} className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-white shadow-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono tabular-nums" value={form.date || ''} onChange={e => setForm({...form, date: e.target.value})} />
                          </div>
                      )}
                  </div>
              )}

              {modalObj.type === 'printAssetBookings' && (
                  <>
                      <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-400 p-3 rounded-lg border border-blue-200 dark:border-blue-900/50 mb-4 text-xs font-medium">
                          {safeT(t, 'printBookingsNotice', 'Wählen Sie Zeitraum und Buchungsart für den Export.')}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                          <div>
                              <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'fromDate', 'Von Datum')}</label>
                              <FormattedDateInput settings={data?.settings} className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent font-mono tabular-nums" value={form.fromDate || ''} onChange={e=>setForm({...form, fromDate: e.target.value})} />
                          </div>
                          <div>
                              <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'toDate', 'Bis Datum')}</label>
                              <FormattedDateInput settings={data?.settings} className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent font-mono tabular-nums" value={form.toDate || ''} onChange={e=>setForm({...form, toDate: e.target.value})} />
                          </div>
                      </div>
                      <div className="mt-2">
                          <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'filterBookings', 'Buchungen filtern')}</label>
                          <select className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent text-slate-800 dark:text-slate-100" value={form.filterType} onChange={e=>setForm({...form, filterType: e.target.value})}>
                              <option value="all">{safeT(t, 'filterAll', 'Alle Buchungen & Salden')}</option>
                              <option value="in">{safeT(t, 'filterIn', 'Nur Zuflüsse (Einzahlung, Kauf, Zins...)')}</option>
                              <option value="out">{safeT(t, 'filterOut', 'Nur Abflüsse (Auszahlung, Verkauf, Gebühr...)')}</option>
                              <option value="reval">{safeT(t, 'filterReval', 'Nur Wertanpassungen')}</option>
                          </select>
                      </div>
                      <div className="mt-3">
                          <label className="block font-bold mb-1.5 text-xs uppercase text-gray-500">{safeT(t, 'labelExportFormat', 'Export-Format')}</label>
                          <div className="grid grid-cols-2 gap-2.5">
                              <button
                                  type="button"
                                  onClick={() => setForm({ ...form, exportFormat: 'pdf' })}
                                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                                      (form.exportFormat || 'pdf') === 'pdf'
                                          ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-blue-400'
                                  }`}
                              >
                                  <Icon name="FileText" size={15} />
                                  <span>{safeT(t, 'optExportPdf', 'PDF Dokument')}</span>
                              </button>
                              <button
                                  type="button"
                                  onClick={() => setForm({ ...form, exportFormat: 'xlsx' })}
                                  className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                                      form.exportFormat === 'xlsx'
                                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-emerald-400'
                                  }`}
                              >
                                  <Icon name="FileExcel" size={15} />
                                  <span>{safeT(t, 'optExportExcel', 'Excel (.xlsx)')}</span>
                              </button>
                          </div>
                      </div>
                  </>
              )}

              {modalObj.type === 'editGoal' && (
                  <>
                      <div>
                          <label className="block font-bold mb-1">{safeT(t, 'goalTarget', 'Zielwert')}</label>
                          <input type="number" inputMode="decimal" className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent tabular-nums" value={form.target || ''} onChange={e=>setForm({...form, target: e.target.value})}/>
                      </div>
                      <div>
                          <label className="block font-bold mb-1">{safeT(t, 'goalYear', 'Zieljahr')}</label>
                          <input type="number" inputMode="decimal" className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent tabular-nums" value={form.year || ''} onChange={e=>setForm({...form, year: e.target.value})}/>
                      </div>
                  </>
              )}

              {modalObj.type === 'addScenario' && (
                  <>
                      <div>
                          <label className="block font-bold mb-1">{safeT(t, 'scenarioName', 'Name')}</label>
                          <input type="text" className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent" value={form.name || ''} onChange={e=>setForm({...form, name: e.target.value})}/>
                      </div>
                      <div>
                          <label className="block font-bold mb-1">{safeT(t, 'scenarioDate', 'Datum')}</label>
                          <FormattedDateInput settings={data?.settings} className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent font-mono tabular-nums" value={form.date || ''} onChange={e=>setForm({...form, date: e.target.value})} />
                      </div>
                      <div>
                          <label className="block font-bold mb-1">{safeT(t, 'scenarioImpact', 'Auswirkung')}</label>
                          <input type="number" inputMode="decimal" className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent tabular-nums" value={form.impact || ''} onChange={e=>setForm({...form, impact: e.target.value})}/>
                      </div>
                  </>
              )}

              {(modalObj.type === 'addCategory' || modalObj.type === 'addAsset' || modalObj.type === 'addBank' || modalObj.type === 'addBudget' || modalObj.type === 'editBudget') && (
                  <>
                      {(modalObj.type === 'addAsset' || modalObj.type === 'addCategory') && parentOptions.length > 0 && (
                          <div className="mb-3">
                              <label className="block font-bold mb-1 text-xs uppercase text-gray-500">
                                  {modalObj.type === 'addCategory'
                                      ? safeT(t, 'labelTargetBank', 'Bank / Institut')
                                      : safeT(t, 'labelTargetBankOrCategory', 'Bank / Kategorie (Zielordner)')}
                              </label>
                              <select
                                  className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-slate-800 dark:text-slate-100 bg-transparent font-semibold text-xs sm:text-sm"
                                  value={targetParentId || ''}
                                  onChange={e => setTargetParentId(e.target.value)}
                              >
                                  {parentOptions
                                      .filter(opt => modalObj.type === 'addCategory' ? opt.type === 'bank' : true)
                                      .map(opt => (
                                          <option key={opt.id} value={opt.id}>
                                              {opt.label}
                                          </option>
                                      ))}
                              </select>
                          </div>
                      )}
                      <div>
                          <label className="block font-bold mb-1">{safeT(t, 'propName', 'Name')}</label>
                          <input 
                              type="text" 
                              autoFocus
                              placeholder={modalObj.type === 'addAsset' && form.assetClass === 'credit_card' ? safeT(t, 'placeholderEgCreditCard', 'z.B. Cembra Mastercard / Viseca') : ''}
                              className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent" 
                              value={form.name || ''} 
                              onChange={e=>setForm({...form, name: e.target.value})}
                          />
                      </div>

                      {(modalObj.type === 'addBudget' || modalObj.type === 'editBudget') && (
                          <>
                              <div>
                                  <label className="block font-bold mb-1 mt-3">{safeT(t, 'amount', 'Betrag')}</label>
                                  <input type="number" inputMode="decimal" step="any" className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent tabular-nums" value={form.amount || ''} onChange={e=>setForm({...form, amount: e.target.value})}/>
                              </div>
                              <div>
                                  <label className="block font-bold mb-1 mt-3">{safeT(t, 'budgetFreq', 'Frequenz')}</label>
                                  <select className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent text-slate-800 dark:text-slate-100" value={form.frequency || 'monthly'} onChange={e=>setForm({...form, frequency: e.target.value})}>
                                      <option value="monthly">{safeT(t, 'freqMonthly', 'Monatlich')}</option>
                                      <option value="yearly">{safeT(t, 'freqYearly', 'Jährlich')}</option>
                                  </select>
                              </div>
                              <div>
                                  <label className="block font-bold mb-1 mt-3">{safeT(t, 'ruleNeeds', 'Regelwerk')}</label>
                                  <select className="w-full p-2 border rounded dark:bg-slate-800 bg-transparent text-slate-800 dark:text-slate-100" value={form.ruleCategory || 'needs'} onChange={e=>setForm({...form, ruleCategory: e.target.value})}>
                                      <option value="needs">{safeT(t, 'ruleNeedsFix', 'Bedürfnisse')}</option>
                                      <option value="wants">{safeT(t, 'ruleWantsLife', 'Wünsche')}</option>
                                      <option value="savings">{safeT(t, 'ruleSavingsSave', 'Sparen/Investieren')}</option>
                                  </select>
                              </div>
                          </>
                      )}

                      {modalObj.type === 'addAsset' && (
                          <div className="space-y-3 mt-3">
                              <div className="grid grid-cols-3 gap-3">
                                  <div className="col-span-2">
                                      <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'assetClass', 'Asset-Klasse')}</label>
                                      <select 
                                          className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-slate-800 dark:text-slate-100 bg-transparent" 
                                          value={form.assetClass || 'cash'} 
                                          onChange={e => setForm({...form, assetClass: e.target.value})}
                                      >
                                          {canPickAssetClass('cash') && <option value="cash">{safeT(t, 'acCash', 'Bargeld / Bankkonto')}</option>}
                                          {canPickAssetClass('credit_card') && <option value="credit_card">{safeT(t, 'acCreditCard', 'Kreditkarte')}</option>}
                                          {canPickAssetClass('fund') && <option value="fund">{safeT(t, 'acFund', 'Fonds / ETF')}</option>}
                                          {canPickAssetClass('stock') && <option value="stock">{safeT(t, 'acStock', 'Aktien')}</option>}
                                          {canPickAssetClass('crypto') && <option value="crypto">{safeT(t, 'acCrypto', 'Krypto')}</option>}
                                          {canPickAssetClass('realestate') && <option value="realestate">{safeT(t, 'acRealEstate', 'Immobilien')}</option>}
                                          {canPickAssetClass('mortgage') && <option value="mortgage">{safeT(t, 'acMortgage', 'Hypothek')}</option>}
                                          {(() => {
                                              const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
                                              const pack = JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null;
                                              const isCH = (pack?.code || data?.settings?.homeCountry || 'CH') === 'CH';
                                              const pLbl = (id, key, fb) => {
                                                  const base = safeT(t, key, fb);
                                                  return (!isCH && pack && JurisdictionRegistry?.getAssetClassLabel)
                                                      ? JurisdictionRegistry.getAssetClassLabel(pack, id, uiLang, base)
                                                      : base;
                                              };
                                              return (
                                                  <>
                                                      {canPickAssetClass('pension_cash') && <option value="pension_cash">{pLbl('pension_cash', 'acPensionCash', 'Pensionskasse (PK)')}</option>}
                                                      {canPickAssetClass('pension_fund') && <option value="pension_fund">{pLbl('pension_fund', 'acPensionFund', 'Vorsorge Fonds')}</option>}
                                                      {canPickAssetClass('pension_3a_cash') && <option value="pension_3a_cash">{pLbl('pension_3a_cash', 'acPension3aCash', 'Säule 3a Cash')}</option>}
                                                      {canPickAssetClass('pension_3a_fund') && <option value="pension_3a_fund">{pLbl('pension_3a_fund', 'acPension3aFund', 'Säule 3a Fonds')}</option>}
                                                      {canPickAssetClass('managed_fund') && <option value="managed_fund">{safeT(t, 'acManagedFund', 'Verwaltetes Portfolio (Robo-Advisor)')}</option>}
                                                      {canPickAssetClass('pension_3a_managed') && <option value="pension_3a_managed">{pLbl('pension_3a_managed', 'acPension3aManaged', '3a Fonds (Gesamtwert)')}</option>}
                                                  </>
                                              );
                                          })()}
                                      </select>
                                  </div>

                                  <div>
                                      <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'currency', 'Währung')}</label>
                                      <select 
                                          className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-slate-800 dark:text-slate-100 bg-transparent font-mono font-bold"
                                          value={form.currency || baseCurrency}
                                          onChange={e => setForm({...form, currency: e.target.value})}
                                      >
                                          {Array.from(new Set([baseCurrency, 'EUR', 'CHF', 'USD', 'GBP', 'JPY', 'CAD', 'AUD', 'SEK', 'NOK', 'DKK'])).map(c => (
                                              <option key={c} value={c}>{c}{c === baseCurrency ? ` (${safeT(t, 'labelBaseShort', 'Basis')})` : ''}</option>
                                          ))}
                                      </select>
                                  </div>
                              </div>

                              {form.assetClass === 'credit_card' && (
                                  <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 space-y-2">
                                      <label className="block font-bold text-xs uppercase text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                                          <Icon name="CreditCard" size={13} />
                                          {safeT(t, 'labelCardLimit', 'Kreditkarten-Limite')} ({form.currency || baseCurrency})
                                      </label>
                                      <input 
                                          type="number" inputMode="decimal" 
                                          step="100"
                                          className="w-full p-2 border border-indigo-300 dark:border-indigo-700 rounded-lg bg-white dark:bg-slate-900 font-mono font-bold tabular-nums"
                                          value={form.cardLimit ?? 5000}
                                          onChange={e => setForm({...form, cardLimit: e.target.value})}
                                      />
                                      <p className="text-[11px] text-indigo-600/80 dark:text-indigo-300/80">
                                          {safeT(t, 'descCreditCardLimit', 'Kartenausgaben werden als Verbindlichkeit gebucht und reduzieren das verfügbare Kartenlimit.')}
                                      </p>
                                  </div>
                              )}

                              {normCurCode(form.currency || baseCurrency) !== normCurCode(baseCurrency) && (
                                  <div className="px-3 py-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 text-[11px] font-mono text-blue-800 dark:text-blue-300 flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5">
                                          <Icon name="Globe" size={12} />
                                          <span>{safeT(t, 'labelForeignAssetFxHint', 'Fremdwährung')} ({form.currency} → {baseCurrency})</span>
                                      </span>
                                      <span className="font-bold">
                                          {isFetchingFx ? '…' : (suggestedFxRate ? `1 ${form.currency} = ${Number(suggestedFxRate).toFixed(4)} ${baseCurrency}` : safeT(t, 'labelRateAuto', 'Auto'))}
                                      </span>
                                  </div>
                              )}

                              {showSecuritiesInputs && ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund', 'managed_fund', 'pension_3a_managed'].includes(form.assetClass || 'cash') && (() => {
                                  const hc = String(data?.settings?.homeCountry || 'CH').toUpperCase();
                                  const tickerEx = ({ DE: 'z.B. SAP.XETRA / VWCE.XETRA', AT: 'z.B. EBS.VI / OMV.VI', FR: 'z.B. MC.PA / TTE.PA', IT: 'z.B. ENEL.MI / ISP.MI', ES: 'z.B. SAN.MC / ITX.MC', UK: 'z.B. SHEL.LSE / VWRL.LSE', US: 'z.B. AAPL.US / O.US', CH: 'z.B. NESN.SW / O.US' }[hc]) || 'z.B. AAPL.US / VWCE.XETRA';
                                  const isinEx = ({ DE: 'z.B. DE0007164600', AT: 'z.B. AT0000652011', FR: 'z.B. FR0000121014', IT: 'z.B. IT0003128367', ES: 'z.B. ES0113900J37', UK: 'z.B. GB00BP6MXD84', US: 'z.B. US0378331005', CH: 'z.B. CH0038863350' }[hc]) || 'z.B. IE00BK5BQT80';
                                  return (
                                  <div className="grid grid-cols-2 gap-3 pt-1">
                                      <div>
                                          <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'ticker', 'Ticker (API)')}</label>
                                          <input type="text" className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent uppercase text-sm font-mono" placeholder={tickerEx} value={form.ticker || ''} onChange={e=>setForm({...form, ticker: e.target.value.toUpperCase()})}/>
                                      </div>
                                      <div>
                                          <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'isin', 'ISIN')}</label>
                                          <input type="text" className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent uppercase text-sm font-mono" placeholder={isinEx} value={form.isin || ''} onChange={e=>setForm({...form, isin: e.target.value.toUpperCase()})}/>
                                      </div>
                                  </div>
                                  );
                              })()}
                          </div>
                      )}
                  </>
              )}

              {modalObj.type.includes('Balance') && (
                  <>
                      <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-400 p-3 rounded-lg border border-yellow-200 dark:border-yellow-900/50 text-xs font-medium">{safeT(t, 'balanceNotice', 'Stichtags-Salden überschreiben historische Buchungen.')}</div>
                      <div>
                          <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'labelBalanceDate', 'Datum')}</label>
                          <FormattedDateInput settings={data?.settings} className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent font-mono tabular-nums" value={form.date} onChange={e=>setForm({...form, date: e.target.value})} />
                      </div>
                      <div className={`grid gap-3 ${isForeignCurrency ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          <div>
                              <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'labelAbsoluteBalance', 'Saldo')} ({assetCurLabel})</label>
                              <input
                                  type="number" inputMode="decimal"
                                  step="any"
                                  className={`w-full p-2.5 border rounded-lg dark:bg-slate-800 bg-transparent font-bold tabular-nums ${isForeignCurrency && inputCurrencyMode === 'asset' ? 'border-blue-500 ring-1 ring-blue-400/40' : 'border-gray-300 dark:border-slate-600'}`}
                                  value={form.amount}
                                  onChange={e => {
                                      const val = e.target.value;
                                      const num = parseNum(val);
                                      setInputCurrencyMode('asset');
                                      setForm({ ...form, amount: val, amountBase: !isNaN(num) ? (num * activeFxRate).toFixed(2) : '' });
                                  }}
                              />
                          </div>
                          {isForeignCurrency && (
                              <div>
                                  <label className="block font-bold mb-1 text-xs uppercase text-blue-600 dark:text-blue-400">⇄ {safeT(t, 'labelAbsoluteBalance', 'Saldo')} ({baseCurrency})</label>
                                  <input
                                      type="number" inputMode="decimal"
                                      step="any"
                                      className={`w-full p-2.5 border rounded-lg bg-blue-50/40 dark:bg-slate-800 font-bold tabular-nums ${inputCurrencyMode === 'base' ? 'border-blue-500 ring-1 ring-blue-400/40' : 'border-blue-200 dark:border-slate-600'}`}
                                      value={form.amountBase}
                                      onChange={e => {
                                          const val = e.target.value;
                                          const num = parseNum(val);
                                          setInputCurrencyMode('base');
                                          setForm({ ...form, amountBase: val, amount: !isNaN(num) ? (num / activeFxRate).toFixed(2) : '' });
                                      }}
                                  />
                              </div>
                          )}
                      </div>
                      <div>
                          <label className="block font-bold mb-1 text-xs uppercase text-gray-500">{safeT(t, 'comment', 'Kommentar (Optional)')}</label>
                          <input type="text" className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent text-xs" placeholder="z.B. Jahresendauszug" value={form.comment || ''} onChange={e=>setForm({...form, comment: e.target.value})}/>
                      </div>
                      {isForeignCurrency && (
                          <div>
                              <label className="block font-bold mb-1 text-[10px] uppercase text-gray-500">{safeT(t, 'labelExchangeRateDate', 'Kurs')} ({targetAssetNode?.currency} → {baseCurrency})</label>
                              <div className="relative">
                                 <input type="number" inputMode="decimal" step="0.0001" className="w-full p-2 pr-8 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 bg-white tabular-nums" value={form.bookingExchangeRate} onChange={e=>applyFxRateChange(e.target.value)}/>
                                 <button type="button" onMouseDown={(e) => { e.preventDefault(); }} onClick={() => fetchHistoricalRate(true)} className={`absolute right-2 top-1/2 -translate-y-1/2 text-blue-500 hover:text-blue-700 transition-colors cursor-pointer ${isFetchingFx ? 'animate-spin text-gray-400' : ''}`} title={safeT(t, 'titleUpdateRate', 'Kurs ermitteln')}>
                                     <Icon name="RefreshCw" size={14} />
                                 </button>
                              </div>
                              <div className="h-5 flex items-center mt-1">
                                  {!isFetchingFx && suggestedFxRate !== null && suggestedFxRate !== Number(form.bookingExchangeRate) && (
                                      <button type="button" onClick={() => applyFxRateChange(suggestedFxRate)} className="text-[10px] text-blue-600 dark:text-blue-400 hover:text-blue-800 font-medium flex items-center gap-1 cursor-pointer">
                                          <Icon name="Download" size={10} /> {safeT(t, 'labelFxSuggestion', 'Vorschlag:')} <span className="font-bold">{suggestedFxRate}</span> {safeT(t, 'btnApply', 'übernehmen')}
                                      </button>
                                  )}
                              </div>
                          </div>
                      )}
                  </>
              )}

              {/* ============================================================
                  ÜBERARBEITETER BUCHUNGS- & DAUERAUFTRAGSDIALOG (SCHWEIZER VERHÄLTNISSE)
                 ============================================================ */}
              {isBookingModal && (
                  <div className="space-y-4">
                      {/* Zielkonto-Auswahl: bei JEDER neuen Buchung (und Dauerauftrag) transparent sichtbar & direkt wechselbar! */}
                      {(modalObj.type === 'addBooking' || modalObj.type === 'editRecurring') && (
                          <div className={`p-3.5 rounded-xl border ${
                              modalObj.allowAccountSelect || !modalObj.assetId
                                  ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-800/70'
                                  : 'bg-slate-50 dark:bg-slate-800/60 border-gray-200 dark:border-slate-700'
                          }`}>
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                  <label className="font-bold text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                                      <Icon name="Wallet" size={12} className="text-blue-600 dark:text-blue-400" />
                                      <span>
                                          {modalObj.type === 'editRecurring'
                                              ? safeT(t, 'labelRecurringAsset', 'Konto / Asset für automatische Buchung')
                                              : safeT(t, 'labelBookingTargetAccount', 'Zielkonto / Ziel-Depot')}
                                      </span>
                                  </label>
                                  {targetAssetNode?.currency && (
                                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                                          {targetAssetNode.currency}
                                      </span>
                                  )}
                              </div>
                              <select
                                  value={activeAssetId}
                                  onChange={e => {
                                      const nextId = e.target.value;
                                      setActiveAssetId(nextId);
                                      const nextAsset = allAssets.find(a => a.id === nextId);
                                      if (nextAsset) {
                                          const allowed = getAvailableBookingTypesForClass(nextAsset.assetClass);
                                          const nextType = allowed.includes(form.type) ? form.type : (nextAsset.assetClass === 'credit_card' ? 'Auszahlung' : allowed[0]);
                                          setForm(prev => ({
                                              ...prev,
                                              type: nextType,
                                              targetAssetId: prev.targetAssetId === nextId ? '' : prev.targetAssetId,
                                              bookingExchangeRate: nextAsset.currency && nextAsset.currency !== baseCurrency ? (nextAsset.exchangeRate || 1) : 1
                                          }));
                                      }
                                  }}
                                  className="fb-touch-field w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-900 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                              >
                                  {(data.banks || []).map(bank => {
                                      const bAssets = getAllAssets([bank]).filter(a => !a.isArchived && !a.isWatchlist);
                                      if (bAssets.length === 0) return null;
                                      return (
                                          <optgroup key={bank.id} label={bank.name}>
                                              {bAssets.map(a => (
                                                  <option key={a.id} value={a.id}>
                                                      {a.isPinned ? '★ ' : ''}{a.name} ({a.currency || baseCurrency})
                                                  </option>
                                              ))}
                                          </optgroup>
                                      );
                                  })}
                              </select>
                              {(modalObj.allowAccountSelect || !modalObj.assetId) && (
                                  <p className="text-[11px] text-blue-700/85 dark:text-blue-300/85 mt-1.5">
                                      {safeT(t, 'hintSelectBookingAccount', 'Wähle oben das gewünschte Konto oder Depot — Buchungstypen & Währung passen sich automatisch an.')}
                                  </p>
                              )}
                          </div>
                      )}

                      {isCreditCardAsset && (
                          <div className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2.5 ${
                              form.type === 'Einzahlung'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800/60 text-indigo-800 dark:text-indigo-300'
                          }`}>
                              <Icon name={form.type === 'Einzahlung' ? 'CheckCircle' : 'CreditCard'} size={15} />
                              <span>
                                  {form.type === 'Einzahlung'
                                      ? safeT(t, 'infoCcSettle', 'Abrechnungs-Ausgleich / Gutschrift: Reduziert den offenen Kartensaldo.')
                                      : safeT(t, 'infoCcExpense', 'Kartenausgabe / Einkauf: Erhöht den offenen Kartensaldo.')}
                              </span>
                          </div>
                      )}

                      {/* KARTE 1: BASISDATEN (DATUM, TYP, DUAL-WÄHRUNG) */}
                      <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-gray-200/90 dark:border-slate-700/80 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                  <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                                      {form.isRecurring ? safeT(t, 'labelRecurringStartDate', 'Startdatum (Erste Ausführung)') : safeT(t, 'date', 'Datum')}
                                  </label>
                                  <FormattedDateInput
                                      settings={data?.settings}
                                      className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 tabular-nums text-xs font-mono font-semibold"
                                      value={form.date}
                                      onChange={e => {
                                          const dVal = e.target.value;
                                          const dNum = parseInt(String(dVal).split('-')[2], 10);
                                          setForm(prev => ({ ...prev, date: dVal, recurringDayOfMonth: dNum || prev.recurringDayOfMonth }));
                                      }}
                                  />
                              </div>

                              <div>
                                  <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">{safeT(t, 'entryType', 'Buchungstyp')}</label>
                                  <select
                                      className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs font-bold"
                                      value={form.type}
                                      onChange={e => setForm({ ...form, type: e.target.value, subCategory: '' })}
                                  >
                                      {availableBookingTypes.map(tOption => {
                                          const typeMap = { 'Einzahlung': 'typeDeposit', 'Auszahlung': 'typeWithdrawal', 'Kauf': 'typeBuy', 'Verkauf': 'typeSell', 'Split': 'typeSplit', 'Abzahlung': 'typeAmortization', 'Wertanpassung': 'typeReval', 'Zinszahlung': 'typeInterest', 'Dividende': 'typeDiv', 'Schulderhöhung': 'typeDebtInc', 'Gebühr': 'typeFee', 'Umbuchung': 'typeTransfer' };
                                          const translationKey = typeMap[tOption] || tOption;
                                          let label = safeT(t, translationKey, tOption);
                                          if (tOption === 'Split') label = `${label} (z.B. 1:4 / 10:1)`;
                                          if (isCreditCardAsset && tOption === 'Auszahlung') label = `${label} (Kartenbelastung)`;
                                          if (isCreditCardAsset && tOption === 'Einzahlung') label = `${label} (Abrechnung ausgleichen)`;
                                          return <option key={tOption} value={tOption}>{label}</option>;
                                      })}
                                  </select>
                              </div>
                          </div>

                          {/* FREMDWÄHRUNG ↔ APP-WÄHRUNG SCHNELLUMSCHALTER */}
                          {isForeignCurrency && form.type !== 'Split' && (
                              <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-1.5 font-bold text-blue-800 dark:text-blue-300">
                                      <Icon name="Globe" size={13} />
                                      <span>{safeT(t, 'labelDualCurrencyMode', 'Auto-Umrechnung')}:</span>
                                  </div>
                                  <div className="flex items-center bg-white dark:bg-slate-900 rounded-lg p-0.5 border border-blue-200 dark:border-slate-700 font-bold text-[11px]">
                                      <button
                                          type="button"
                                          onClick={() => setInputCurrencyMode('asset')}
                                          className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${inputCurrencyMode === 'asset' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-700 dark:hover:text-gray-200'}`}
                                      >
                                          {targetAssetNode.currency}
                                      </button>
                                      <span className="px-1 text-gray-400">⇄</span>
                                      <button
                                          type="button"
                                          onClick={() => setInputCurrencyMode('base')}
                                          className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${inputCurrencyMode === 'base' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-500 hover:text-slate-700 dark:hover:text-gray-200'}`}
                                      >
                                          {baseCurrency} ({safeT(t, 'labelAppCurrency', 'App')})
                                      </button>
                                  </div>
                                  <div className="w-full text-[10px] font-mono text-blue-700/80 dark:text-blue-300/80 flex justify-between">
                                      <span>1 {targetAssetNode.currency} = {activeFxRate.toFixed(4)} {baseCurrency}</span>
                                      <span>1 {baseCurrency} = {(1 / activeFxRate).toFixed(4)} {targetAssetNode.currency}</span>
                                  </div>
                              </div>
                          )}
                      </div>

                      {/* AKTIENSPLIT-KONFIGURATION */}
                      {isSecurities && form.type === 'Split' && (() => {
                          const sFrom = Math.max(0.0001, parseNum(form.splitFrom) || 1);
                          const sTo = Math.max(0.0001, parseNum(form.splitTo) || 1);
                          const sRatio = sTo / sFrom;
                          const projectedShares = currentSh * sRatio;
                          const projectedPrice = currentPr > 0 ? (currentPr / sRatio) : 0;
                          const presets = [
                              { label: '1 : 2', from: 1, to: 2 },
                              { label: '1 : 4', from: 1, to: 4 },
                              { label: '1 : 5', from: 1, to: 5 },
                              { label: '1 : 10', from: 1, to: 10 },
                              { label: '10 : 1 (Rev)', from: 10, to: 1 }
                          ];
                          return (
                              <div className="p-4 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 space-y-3">
                                  <div className="flex items-center justify-between">
                                      <span className="text-xs font-black uppercase tracking-wider text-violet-800 dark:text-violet-300 flex items-center gap-1.5">
                                          <Icon name="GitMerge" size={14} /> {safeT(t, 'titleStockSplit', 'Aktiensplit (Alt : Neu)')}
                                      </span>
                                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-violet-200/80 dark:bg-violet-900/60 text-violet-900 dark:text-violet-200">
                                          {sRatio >= 1 ? `×${sRatio.toFixed(4)}` : `÷${(1 / sRatio).toFixed(4)}`}
                                      </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                      {presets.map(p => (
                                          <button
                                              key={p.label}
                                              type="button"
                                              onClick={() => setForm({ ...form, splitFrom: p.from, splitTo: p.to })}
                                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${Number(form.splitFrom) === p.from && Number(form.splitTo) === p.to ? 'bg-violet-600 text-white border-violet-600' : 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800 hover:border-violet-400'}`}
                                          >
                                              {p.label}
                                          </button>
                                      ))}
                                  </div>
                                  <div className="grid grid-cols-5 gap-2 items-end">
                                      <div className="col-span-2">
                                          <label className="block font-bold mb-1 text-[10px] uppercase text-violet-700 dark:text-violet-300">{safeT(t, 'labelSplitFrom', 'Alt (Vorher)')}</label>
                                          <input type="number" inputMode="decimal" step="any" min="0.0001" className="w-full p-2 border border-violet-300 dark:border-violet-700 rounded-lg bg-white dark:bg-slate-900 font-mono font-bold text-center tabular-nums" value={form.splitFrom} onChange={e => setForm({ ...form, splitFrom: e.target.value })} />
                                      </div>
                                      <div className="text-center font-black text-lg text-violet-500 pb-2">→</div>
                                      <div className="col-span-2">
                                          <label className="block font-bold mb-1 text-[10px] uppercase text-violet-700 dark:text-violet-300">{safeT(t, 'labelSplitTo', 'Neu (Nachher)')}</label>
                                          <input type="number" inputMode="decimal" step="any" min="0.0001" className="w-full p-2 border border-violet-300 dark:border-violet-700 rounded-lg bg-white dark:bg-slate-900 font-mono font-bold text-center tabular-nums" value={form.splitTo} onChange={e => setForm({ ...form, splitTo: e.target.value })} />
                                      </div>
                                  </div>
                                  <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-violet-200/70 dark:border-violet-800/50 text-[11px] space-y-1 font-mono">
                                      <div className="flex justify-between">
                                          <span className="text-gray-500 font-sans">{safeT(t, 'shares', 'Stücke')}:</span>
                                          <span className="font-bold text-slate-800 dark:text-slate-100">{currentSh.toLocaleString('de-CH', { maximumFractionDigits: 4 })} → <span className="text-violet-600 dark:text-violet-400">{projectedShares.toLocaleString('de-CH', { maximumFractionDigits: 4 })}</span> {safeT(t, 'labelPcs', 'Stk.')}</span>
                                      </div>
                                      {currentPr > 0 && (
                                          <div className="flex justify-between">
                                              <span className="text-gray-500 font-sans">{safeT(t, 'labelMarketPrice', 'Börsenkurs')}:</span>
                                              <span className="font-bold text-slate-800 dark:text-slate-100">{currentPr.toFixed(2)} → <span className="text-violet-600 dark:text-violet-400">{projectedPrice.toFixed(2)}</span> {assetCurLabel}</span>
                                          </div>
                                      )}
                                  </div>
                              </div>
                          );
                      })()}

                      {/* KARTE 2: BETRAG / STÜCKE & KURS */}
                      {form.type !== 'Split' && (
                          <div className={`p-3.5 rounded-xl border space-y-3 ${form.type === 'Wertanpassung' && isSecurities ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60' : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700'}`}>
                              {isSecurities && ['Kauf', 'Verkauf'].includes(form.type) && (
                                  <div className={`grid gap-3 ${isForeignCurrency ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
                                      <div>
                                          <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">{safeT(t, 'shares', 'Stückzahl')}</label>
                                          <input
                                              type="number" inputMode="decimal"
                                              step="any"
                                              placeholder="z.B. 10"
                                              className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-slate-50 dark:bg-slate-800 font-mono font-bold text-xs tabular-nums"
                                              value={form.shares || ''}
                                              onChange={e => {
                                                  const sh = e.target.value;
                                                  const res = recalculateTradeValue(sh, form.price, form.type);
                                                  setForm({ ...form, shares: sh, amount: res.amount, amountBase: res.amountBase });
                                              }}
                                          />
                                      </div>

                                      <div>
                                          <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                                              {safeT(t, 'labelMarketPrice', 'Ausführungskurs')} ({assetCurLabel})
                                          </label>
                                          <input
                                              type="number" inputMode="decimal"
                                              step="any"
                                              placeholder={currentPr ? `${currentPr}` : '0.00'}
                                              className={`w-full p-2 border rounded-lg bg-slate-50 dark:bg-slate-800 font-mono font-bold text-xs tabular-nums ${isForeignCurrency && inputCurrencyMode === 'asset' ? 'border-blue-500' : 'border-gray-300 dark:border-slate-600'}`}
                                              value={form.price || ''}
                                              onChange={e => {
                                                  const pr = e.target.value;
                                                  const prNum = parseNum(pr);
                                                  setInputCurrencyMode('asset');
                                                  const prBase = !isNaN(prNum) ? (prNum * activeFxRate).toFixed(4) : '';
                                                  const res = recalculateTradeValue(form.shares, pr, form.type);
                                                  setForm({ ...form, price: pr, priceBase: prBase, amount: res.amount, amountBase: res.amountBase });
                                              }}
                                          />
                                      </div>

                                      {isForeignCurrency && (
                                          <div>
                                              <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                                  ⇄ Kurs ({baseCurrency})
                                              </label>
                                              <input
                                                  type="number" inputMode="decimal"
                                                  step="any"
                                                  placeholder={currentPr ? `≈ ${(currentPr * activeFxRate).toFixed(2)}` : '0.00'}
                                                  className={`w-full p-2 border rounded-lg bg-blue-50/40 dark:bg-slate-800 font-mono font-bold text-xs tabular-nums ${inputCurrencyMode === 'base' ? 'border-blue-500 ring-1 ring-blue-400/40' : 'border-blue-200 dark:border-slate-600'}`}
                                                  value={form.priceBase || ''}
                                                  onChange={e => {
                                                      const prB = e.target.value;
                                                      const prBNum = parseNum(prB);
                                                      setInputCurrencyMode('base');
                                                      const prAsset = !isNaN(prBNum) ? (prBNum / activeFxRate).toFixed(4) : '';
                                                      const res = recalculateTradeValue(form.shares, prAsset, form.type);
                                                      setForm({ ...form, priceBase: prB, price: prAsset, amount: res.amount, amountBase: res.amountBase });
                                                  }}
                                              />
                                          </div>
                                      )}
                                  </div>
                              )}

                              {isSecurities && form.type === 'Wertanpassung' && (
                                  <div className="space-y-2">
                                      <div className={`grid gap-3 ${isForeignCurrency ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                          <div>
                                              <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                                  {safeT(t, 'labelNewMarketPrice', 'Neuer Börsenkurs')} ({assetCurLabel})
                                              </label>
                                              <input
                                                  type="number" inputMode="decimal"
                                                  step="any"
                                                  placeholder={currentPr ? `Bisher: ${currentPr}` : ''}
                                                  className="w-full p-2 border border-emerald-300 dark:border-emerald-700 rounded-lg bg-white dark:bg-slate-900 font-mono font-bold text-xs tabular-nums"
                                                  value={form.price || ''}
                                                  onChange={e => {
                                                      const pr = e.target.value;
                                                      const prNum = parseNum(pr);
                                                      setInputCurrencyMode('asset');
                                                      setForm({ ...form, price: pr, priceBase: !isNaN(prNum) ? (prNum * activeFxRate).toFixed(4) : '', amount: 0, amountBase: '0.00' });
                                                  }}
                                              />
                                          </div>
                                          {isForeignCurrency && (
                                              <div>
                                                  <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                                      ⇄ Kurs ({baseCurrency})
                                                  </label>
                                                  <input
                                                      type="number" inputMode="decimal"
                                                      step="any"
                                                      className="w-full p-2 border border-blue-200 dark:border-slate-600 rounded-lg bg-blue-50/40 dark:bg-slate-900 font-mono font-bold text-xs tabular-nums"
                                                      value={form.priceBase || ''}
                                                      onChange={e => {
                                                          const prB = e.target.value;
                                                          const prBNum = parseNum(prB);
                                                          setInputCurrencyMode('base');
                                                          setForm({ ...form, priceBase: prB, price: !isNaN(prBNum) ? (prBNum / activeFxRate).toFixed(4) : '', amount: 0, amountBase: '0.00' });
                                                      }}
                                                  />
                                              </div>
                                          )}
                                      </div>
                                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                                          <Icon name="Info" size={13} /> {safeT(t, 'infoValuationAuto', 'Die Wertermittlung erfolgt automatisch über die aktuellen Stücke')} ({currentSh} {safeT(t, 'labelPcs', 'Stk.')}).
                                      </div>
                                  </div>
                              )}

                              {!(isSecurities && form.type === 'Wertanpassung') && (
                                  <div className={`grid gap-3 ${isForeignCurrency ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                      <div>
                                          <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                                              {['Kauf', 'Verkauf'].includes(form.type)
                                                  ? `${safeT(t, 'labelTradeAmount', 'Kurswert / Titelbetrag')} (${assetCurLabel})`
                                                  : (form.type === 'Dividende' ? `${safeT(t, 'labelGrossDividend', 'Brutto-Dividende')} (${assetCurLabel})` : `${safeT(t, 'amount', 'Betrag')} (${assetCurLabel})`)}
                                          </label>
                                          <input
                                              type="number" inputMode="decimal"
                                              step="any"
                                              placeholder="0.00"
                                              className={`w-full p-2.5 border rounded-lg bg-slate-50 dark:bg-slate-800 font-mono font-black text-sm tabular-nums ${isForeignCurrency && inputCurrencyMode === 'asset' ? 'border-blue-500 ring-1 ring-blue-400/40' : 'border-gray-300 dark:border-slate-600'}`}
                                              value={form.amount}
                                              onChange={e => {
                                                  const val = e.target.value;
                                                  const num = parseNum(val);
                                                  setInputCurrencyMode('asset');
                                                  setForm({ ...form, amount: val, amountBase: !isNaN(num) ? (num * activeFxRate).toFixed(2) : '' });
                                              }}
                                          />
                                      </div>
                                      {isForeignCurrency && (
                                          <div>
                                              <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-blue-600 dark:text-blue-400">
                                                  ⇄ {['Kauf', 'Verkauf'].includes(form.type) ? safeT(t, 'labelTradeValueShort', 'Kurswert') : safeT(t, 'amount', 'Betrag')} ({baseCurrency})
                                              </label>
                                              <input
                                                  type="number" inputMode="decimal"
                                                  step="any"
                                                  placeholder="0.00"
                                                  className={`w-full p-2.5 border rounded-lg bg-blue-50/40 dark:bg-slate-800 font-mono font-black text-sm tabular-nums ${inputCurrencyMode === 'base' ? 'border-blue-500 ring-1 ring-blue-400/40' : 'border-blue-200 dark:border-slate-600'}`}
                                                  value={form.amountBase}
                                                  onChange={e => {
                                                      const val = e.target.value;
                                                      const num = parseNum(val);
                                                      setInputCurrencyMode('base');
                                                      setForm({ ...form, amountBase: val, amount: !isNaN(num) ? (num / activeFxRate).toFixed(2) : '' });
                                                  }}
                                              />
                                          </div>
                                      )}
                                  </div>
                              )}
                          </div>
                      )}

                      {/* KARTE 3: LANDESSPEZIFISCHE TRANSAKTIONSKOSTEN & STEUERN (RC10 MODULAR) */}
                      {isSecurities && ['Kauf', 'Verkauf', 'Dividende'].includes(form.type) && (
                          <TradeCostSection
                              form={form}
                              settings={data?.settings}
                              isForeignCurrency={isForeignCurrency}
                              inputCurrencyMode={inputCurrencyMode}
                              costDisplayCur={costDisplayCur}
                              assetCurLabel={assetCurLabel}
                              baseCurrency={baseCurrency}
                              activeFxRate={activeFxRate}
                              tradeAmountNum={tradeAmountNum}
                              totalSecCosts={totalSecCosts}
                              netSettlementPreview={netSettlementPreview}
                              handleCostInputChange={handleCostInputChange}
                              applyPercentPreset={applyPercentPreset}
                              t={t}
                          />
                      )}

                      {/* KARTE 4: KATEGORIE, VERRECHNUNGSKONTO, KOMMENTAR & FX-KURS */}
                      <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-gray-200/90 dark:border-slate-700/80 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {availableSubCategories.length > 0 && (
                                  <div>
                                      <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">{safeT(t, 'category', 'Kategorie')}</label>
                                      <select className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs" value={form.subCategory || ''} onChange={e=>setForm({...form, subCategory: e.target.value})}>
                                          <option value="">{safeT(t, 'optOptional', '-- Keine --')}</option>
                                          {availableSubCategories.map(cat => <option key={cat} value={cat}>{safeT(t, cat, cat)}</option>)}
                                      </select>
                                  </div>
                              )}

                              <div className={availableSubCategories.length > 0 ? '' : 'sm:col-span-2'}>
                                  <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">{safeT(t, 'comment', 'Kommentar / Tags')}</label>
                                  <input type="text" className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs" placeholder={safeT(t, 'placeholderTaxExample', `#Steuern${currentYear} oder Notiz...`)} value={form.comment || ''} onChange={e=>setForm({...form, comment: e.target.value})}/>
                              </div>
                          </div>

                          {/* Optionales Gegen- / Verrechnungskonto (jetzt auch bei Kauf & Verkauf!) */}
                          {(['Kauf', 'Verkauf', 'Dividende', 'Umbuchung'].includes(form.type) || (isCreditCardAsset && form.type === 'Einzahlung')) && !modalObj.item && (
                              <div>
                                  <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">
                                      {isCreditCardAsset && form.type === 'Einzahlung'
                                          ? safeT(t, 'debitAccountOpt', 'Belastungskonto für Ausgleich (Optional)')
                                          : form.type === 'Kauf'
                                              ? safeT(t, 'labelDebitSettlementAcc', 'Verrechnungskonto belasten (Optional — bucht Total inkl. Spesen ab)')
                                              : form.type === 'Verkauf'
                                                  ? safeT(t, 'labelCreditSettlementAcc', 'Verrechnungskonto gutschreiben (Optional — bucht Netto-Erlös gut)')
                                                  : safeT(t, 'targetAccount', 'Zielkonto (Optional)')}
                                  </label>
                                  <select className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100" value={form.targetAssetId || ''} onChange={e=>setForm({...form, targetAssetId: e.target.value})}>
                                      <option value="">
                                          {form.type === 'Kauf' || (isCreditCardAsset && form.type === 'Einzahlung')
                                              ? safeT(t, 'optDebitCashAcc', '-- Optional: Bank-/Cash-Konto mitbelasten --')
                                              : safeT(t, 'optTargetAccount', '-- Optional: Zielkonto wählen --')}
                                      </option>
                                      {(data.banks || []).filter(b => b && !b.isArchived).map(bank => {
                                          const eligibleAssets = getAllAssets([bank]).filter(a =>
                                              a.id !== targetAssetNode?.id && !a.isArchived && !a.isWatchlist &&
                                              (['Kauf', 'Verkauf'].includes(form.type)
                                                  ? ['cash', 'pension_cash', 'pension_3a_cash'].includes(a.assetClass)
                                                  : ['cash', 'credit_card', 'pension_cash', 'pension_3a_cash', 'stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(a.assetClass))
                                          );
                                          if (eligibleAssets.length === 0) return null;
                                          return (
                                              <optgroup key={bank.id} label={bank.name}>
                                                  {eligibleAssets.map(a => <option key={a.id} value={a.id}>{a.name} ({a.currency || baseCurrency})</option>)}
                                              </optgroup>
                                          );
                                      })}
                                  </select>
                              </div>
                          )}

                          {isForeignCurrency && form.type !== 'Split' && (
                              <div>
                                  <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500">{safeT(t, 'labelExchangeRateDate', 'Wechselkurs')} ({targetAssetNode?.currency} → {baseCurrency})</label>
                                  <div className="relative">
                                      <input type="number" inputMode="decimal" step="0.0001" className="w-full p-2 pr-8 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 bg-white font-mono text-xs tabular-nums" value={form.bookingExchangeRate} onChange={e=>applyFxRateChange(e.target.value)}/>
                                      <button type="button" onMouseDown={(e) => { e.preventDefault(); }} onClick={() => fetchHistoricalRate(true)} className={`absolute right-2 top-1/2 -translate-y-1/2 text-blue-500 hover:text-blue-700 transition-colors cursor-pointer ${isFetchingFx ? 'animate-spin text-gray-400' : ''}`} title={safeT(t, 'titleUpdateRate', 'Kurs ermitteln')}>
                                          <Icon name="RefreshCw" size={14} />
                                      </button>
                                  </div>
                                  <div className="h-4 flex items-center mt-1">
                                      {!isFetchingFx && suggestedFxRate !== null && suggestedFxRate !== Number(form.bookingExchangeRate) && (
                                          <button type="button" onClick={() => applyFxRateChange(suggestedFxRate)} className="text-[10px] text-blue-600 dark:text-blue-400 hover:text-blue-800 font-medium flex items-center gap-1 cursor-pointer">
                                              <Icon name="Download" size={10} /> {safeT(t, 'labelFxSuggestion', 'Vorschlag:')} <span className="font-bold">{suggestedFxRate}</span> {safeT(t, 'btnApply', 'übernehmen')}
                                          </button>
                                      )}
                                  </div>
                              </div>
                          )}
                      </div>

                      {/* KARTE 5: AUTOMATISCHE BUCHUNG / DAUERAUFTRAG */}
                      {!modalObj.item && form.type !== 'Split' && (
                          <div className={`p-3.5 rounded-xl border transition-all space-y-3 ${form.isRecurring ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/60' : 'bg-gray-50/70 dark:bg-slate-800/30 border-gray-200 dark:border-slate-700'}`}>
                              <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                                  <div className="flex items-center gap-2">
                                      <input
                                          type="checkbox"
                                          checked={Boolean(form.isRecurring)}
                                          disabled={modalObj.type === 'editRecurring'}
                                          onChange={e => setForm({ ...form, isRecurring: e.target.checked })}
                                          className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                                      />
                                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                          <Icon name="RefreshCw" size={13} className="text-emerald-600 dark:text-emerald-400" />
                                          {safeT(t, 'labelEnableRecurring', 'Als automatische Buchung (Dauerauftrag / Sparplan) einrichten')}
                                      </span>
                                  </div>
                                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">{safeT(t, 'badgeAutoKeyDate', 'Auto-Stichtag')}</span>
                              </label>

                              {form.isRecurring && (
                                  <div className="space-y-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/40">
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                          <div>
                                              <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT(t, 'labelRuleName', 'Bezeichnung der Regel')}</label>
                                              <input
                                                  type="text"
                                                  placeholder={safeT(t, 'placeholderRuleName', 'z.B. Monatslohn, Miete, 3a-Sparplan')}
                                                  value={form.recurringName || ''}
                                                  onChange={e => setForm({ ...form, recurringName: e.target.value })}
                                                  className="w-full p-2 border border-emerald-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs font-semibold"
                                              />
                                          </div>
                                          <div>
                                              <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT(t, 'labelRecurringInterval', 'Intervall')}</label>
                                              <select
                                                  value={form.recurringFrequency || 'monthly'}
                                                  onChange={e => setForm({ ...form, recurringFrequency: e.target.value })}
                                                  className="w-full p-2 border border-emerald-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs font-bold"
                                              >
                                                  {(RecurringBookingEngine.RECURRING_FREQUENCIES || [
                                                      { id: 'daily', label: 'Täglich' },
                                                      { id: 'weekdays', label: 'Werktags (Mo–Fr)' },
                                                      { id: 'weekly', label: 'Wöchentlich' },
                                                      { id: 'biweekly', label: 'Alle 2 Wochen' },
                                                      { id: 'monthly', label: 'Monatlich' },
                                                      { id: 'quarterly', label: 'Vierteljährlich' },
                                                      { id: 'semi_annually', label: 'Halbjährlich' },
                                                      { id: 'yearly', label: 'Jährlich' }
                                                  ]).map(fr => <option key={fr.id} value={fr.id}>{safeT(t, `recFreq_${fr.id}`, fr.label)}</option>)}
                                              </select>
                                          </div>
                                      </div>

                                      {showDayModeControls && (
                                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                                              <div className="sm:col-span-2">
                                                  <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT(t, 'labelExecutionDay', 'Ausführungstag')}</label>
                                                  <select
                                                      value={form.recurringDayMode || 'fixed'}
                                                      onChange={e => setForm({ ...form, recurringDayMode: e.target.value })}
                                                      className="w-full p-2 border border-emerald-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs font-semibold"
                                                  >
                                                      <option value="fixed">{safeT(t, 'recDayModeFixed', 'Bestimmter Tag im Monat (z.B. 25.)')}</option>
                                                      <option value="month_start">{safeT(t, 'recDayModeStart', 'Anfangs Monat (immer am 1.)')}</option>
                                                      <option value="month_end">{safeT(t, 'recDayModeEnd', 'Ende Monat (immer letzter Tag: 28./29./30./31.)')}</option>
                                                  </select>
                                              </div>
                                              {form.recurringDayMode === 'fixed' && (
                                                  <div>
                                                      <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT(t, 'labelDayOfMonth', 'Tag (1–31)')}</label>
                                                      <input
                                                          type="number" inputMode="decimal"
                                                          min="1"
                                                          max="31"
                                                          value={form.recurringDayOfMonth ?? 1}
                                                          onChange={e => setForm({ ...form, recurringDayOfMonth: Math.max(1, Math.min(31, Number(e.target.value) || 1)) })}
                                                          className="w-full p-2 border border-emerald-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs font-mono font-bold text-center"
                                                      />
                                                  </div>
                                              )}
                                          </div>
                                      )}

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                                          <div>
                                              <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT(t, 'labelRecurringEndDate', 'Enddatum (Optional, leer = unbefristet)')}</label>
                                              <FormattedDateInput
                                                  settings={data?.settings}
                                                  value={form.recurringEndDate || ''}
                                                  onChange={e => setForm({ ...form, recurringEndDate: e.target.value })}
                                                  className="w-full p-2 border border-emerald-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-xs font-mono"
                                              />
                                          </div>
                                          {recurringPreviewDates.length > 0 && (
                                              <div className="p-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-emerald-200/70 dark:border-slate-700 text-[10px]">
                                                  <div className="font-bold text-emerald-700 dark:text-emerald-400 uppercase mb-0.5">{safeT(t, 'labelNextDates', 'Nächste Termine:')}</div>
                                                  <div className="font-mono text-slate-700 dark:text-slate-200">
                                                      {recurringPreviewDates.map(d => fmtDateFM(d, data?.settings)).join(' • ')}
                                                  </div>
                                              </div>
                                          )}
                                      </div>
                                  </div>
                              )}
                          </div>
                      )}
                  </div>
              )}

          </div>

          <div className={`fb-sheet-footer p-3.5 sm:p-4 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0 ${isAndroidSheet ? '' : 'rounded-b-2xl'}`}>
            {(modalObj.item || modalObj.type === 'editRecurring') ? (
                <button type="button" onClick={handleItemDelete} className="px-3.5 py-2.5 text-rose-600 dark:text-rose-400 font-bold bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200/70 dark:border-rose-800/60 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer text-xs sm:text-sm shrink-0">
                    <Icon name="Trash" size={15}/> <span className="hidden sm:inline">{safeT(t, 'btnDelete', 'Löschen')}</span>
                </button>
            ) : <div></div>}
            
            <div className="flex gap-2 flex-1 justify-end">
                <button type="button" onClick={() => setModalObj(null)} className="px-4 sm:px-5 py-2.5 text-slate-700 dark:text-slate-200 font-bold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer text-xs sm:text-sm">
                    {safeT(t, 'btnCancel', 'Abbrechen')}
                </button>
                <button 
                    type="button"
                    onClick={modalObj.type === 'printAssetBookings' ? handlePrintAssetBookings : handleSave} 
                    className={`px-5 sm:px-6 py-2.5 text-white font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 cursor-pointer text-xs sm:text-sm ${isAndroidSheet ? 'flex-1 sm:flex-initial' : ''}`}
                >
                    {modalObj.type === 'printAssetBookings'
                        ? (form.exportFormat === 'xlsx'
                            ? <><Icon name="FileExcel" size={17}/> {safeT(t, 'btnExportExcel', 'Als Excel exportieren')}</>
                            : <><Icon name="Printer" size={17}/> {safeT(t, 'btnExportPdf', 'Als PDF exportieren')}</>)
                        : (modalObj.type === 'bulkAction'
                            ? <><Icon name="Check" size={18}/> {safeT(t, 'btnExecute', 'Ausführen')}</>
                            : <><Icon name="Save" size={18}/> {form.isRecurring ? safeT(t, 'btnSaveRecurring', 'Dauerauftrag speichern') : safeT(t, 'btnSave', 'Speichern')}</>)}
                </button>
            </div>
          </div>
        </div>
      </div>
    );
};

module.exports = FormModal;
