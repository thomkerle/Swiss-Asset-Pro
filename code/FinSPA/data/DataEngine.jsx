const generateId = () => Math.random().toString(36).substr(2, 9);

const defaultBookingCategories = {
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
    'Gebühr': ['Depotgebühr', 'Transaktionsgebühr']
};

const ensureDefaultAssetClasses = (loadedData) => {
    if (!loadedData) return loadedData;
    if (!loadedData.settings || typeof loadedData.settings !== 'object' || Array.isArray(loadedData.settings)) loadedData.settings = {};
    if (!Array.isArray(loadedData.settings.assetClasses)) loadedData.settings.assetClasses = [];
    loadedData.settings.assetClasses = loadedData.settings.assetClasses.filter(c => c && typeof c === 'object' && c.id);
    if (!Array.isArray(loadedData.alerts)) loadedData.alerts = [];
    if (!Array.isArray(loadedData.recurringBookings)) loadedData.recurringBookings = [];
    if (!Array.isArray(loadedData.tradingAgentLog)) loadedData.tradingAgentLog = [];
    if (!Array.isArray(loadedData.tradingAgentHistory)) loadedData.tradingAgentHistory = [];
    if (!Array.isArray(loadedData.plugins)) loadedData.plugins = [];
    if (!loadedData.logoCache || typeof loadedData.logoCache !== 'object') loadedData.logoCache = {};
    if (!loadedData.settings.homeCountry) loadedData.settings.homeCountry = 'CH';
    if (!loadedData.settings.finApiKeys) loadedData.settings.finApiKeys = { alphavantage: '', eodhd: '', logodev: '' };
    if (loadedData.settings.finApiKeys.logodev === undefined) loadedData.settings.finApiKeys.logodev = '';
    if (!loadedData.settings.aiApiKeys) loadedData.settings.aiApiKeys = { openai: '', anthropic: '', gemini: '' };
    if (loadedData.settings.showAssetLogos === undefined) loadedData.settings.showAssetLogos = true;
    if (!loadedData.settings.tradingAgentDefaults) {
        loadedData.settings.tradingAgentDefaults = { mandate: 'optimize', riskProfile: 'balanced', maxFeeDragPct: 1.25, estvGuard: true };
    }

    const defaultClasses = [
        { id: 'cash', name: 'Konto', description: 'Liquide Mittel und Girokonten' },
        { id: 'credit_card', name: 'Kreditkarte', description: 'Kreditkarten, Kartenlimiten und laufende Monatsbelastungen' }, // NEU: Kreditkartenklasse
        { id: 'fund', name: 'Fonds / ETF', description: 'Investmentfonds und passive ETFs' },
        { id: 'stock', name: 'Aktie', description: 'Direktinvestitionen in Einzelaktien' },
        { id: 'crypto', name: 'Krypto', description: 'Kryptowährungen wie BTC, ETH' },
        { id: 'realestate', name: 'Immobilie', description: 'Liegenschaften, Haus, Wohnung' },
        { id: 'mortgage', name: 'Hypothek', description: 'Hypothekarische Belastungen' },
        { id: 'pension_cash', name: 'Pensionskasse (2. Säule)', description: 'Berufliche Vorsorge (2. Säule) / Pensionsguthaben' },
        { id: 'pension_3a_cash', name: '3a Vorsorgekonto', description: 'Säule 3a Sparkonto (Vorsorgeguthaben Cash)' },
        { id: 'pension_3a_fund', name: '3a Vorsorgefonds', description: 'Säule 3a Wertschriftenlösung (Vorsorgeguthaben Fonds)' },
        { id: 'managed_fund', name: 'Verwaltetes Vermögen', description: 'Robo-Advisor oder Fonds ohne Einzelkurse (z.B. TrueWealth)' },
        { id: 'pension_3a_managed', name: '3a Fonds (Gesamtwert)', description: 'Säule 3a Fondslösung über Gesamtwert (z.B. Viac, frankly)' }
    ];

    defaultClasses.forEach(defClass => {
        const exists = loadedData.settings.assetClasses.find(c => c.id === defClass.id);
        if (!exists) {
            loadedData.settings.assetClasses.push(defClass);
        }
    });

    if (!loadedData.settings.bookingCategories || typeof loadedData.settings.bookingCategories !== 'object' || Array.isArray(loadedData.settings.bookingCategories)) {
        loadedData.settings.bookingCategories = JSON.parse(JSON.stringify(defaultBookingCategories));
    } else if (!Array.isArray(loadedData.settings.bookingCategories.Split)) {
        loadedData.settings.bookingCategories.Split = ['Aktiensplit', 'Reverse-Split', 'Spin-off'];
    }

    return loadedData;
};

const initialData = {
  version: "Version 1.0.0 RC17", 
  lastModified: new Date().toISOString(), 
  settings: { 
      homeCountry: 'CH',
      language: 'de',
      baseCurrency: 'CHF',
      formatLocale: '',
      dateFormat: 'auto',
      currencyFormat: 'auto',
      currencyDisplay: 'auto',
      currencyPosition: 'auto',
      currencyDecimals: '2',
      eodhdPlan: 'auto',
      chartEngine: 'echarts',
      userName: '',
      birthDate: '',
      pdfCompanyName: 'FINBUNDLE PRO',
      pdfSubtitle: 'ENTERPRISE ASSET MANAGEMENT & REPORTING',
      appProfile: 'pro_investor',
      profileOverrides: {},
      onboardingCompleted: false,
      investorProfile: {
          riskProfile: 'balanced',
          horizonYears: 15,
          strategyFocus: 'balanced',
          targetCashPct: 10,
          rebalancingTolerancePct: 5,
          monthlySavingsTarget: '',
          esgPreference: 'neutral',
          experienceLevel: 'intermediate'
      },
      saveMethod: 'plaintext',
      baseDirectoryName: '',
      defaultProjectFileName: 'FinBundle_Projekt',
      autoBackupOnSave: true,
      maxBackupCount: 10,
      showAssetLogos: true,
      fxSparklinePair: null,
      employmentStatus: 'employed',
      annualNetIncome: '',
      pillar3aMaxLimit: '',
      reportStartMode: 'prev_year_start',
      reportStartDate: '',
      showTaxesForDividends: true, 
      showFeesForSecurities: true,
      aiEnabled: true,
      aiModels: [],
      tradingAgentEnabled: false,
      tradingAgentWatchlist: [],
      tradingAgentDefaults: {
          mandate: 'optimize',
          riskProfile: 'balanced',
          maxFeeDragPct: 1.25,
          estvGuard: true
      },
      tradingAgentDisclaimerAcceptedAt: null,
      bookingCategories: defaultBookingCategories,
      finApiKeys: {
          alphavantage: '',
          eodhd: '',
          logodev: ''
      },
      aiApiKeys: {
          openai: '',
          anthropic: '',
          gemini: ''
      },
      assetClasses: [
          { id: 'cash', name: 'Konto', description: 'Liquide Mittel und Girokonten' },
          { id: 'credit_card', name: 'Kreditkarte', description: 'Kreditkarten, Kartenlimiten und laufende Monatsbelastungen' },
          { id: 'fund', name: 'Fonds / ETF', description: 'Investmentfonds und passive ETFs' },
          { id: 'stock', name: 'Aktie', description: 'Direktinvestitionen in Einzelaktien' },
          { id: 'crypto', name: 'Krypto', description: 'Kryptowährungen wie BTC, ETH' },
          { id: 'realestate', name: 'Immobilie', description: 'Liegenschaften, Haus, Wohnung' },
          { id: 'mortgage', name: 'Hypothek', description: 'Hypothekarische Belastungen' },
          { id: 'pension_cash', name: 'Pensionskasse (2. Säule)', description: 'Berufliche Vorsorge (2. Säule) / Pensionsguthaben' },
          { id: 'pension_3a_cash', name: '3a Vorsorgekonto', description: 'Säule 3a Sparkonto (Vorsorgeguthaben Cash)' },
          { id: 'pension_3a_fund', name: '3a Vorsorgefonds', description: 'Säule 3a Wertschriftenlösung (Vorsorgeguthaben Fonds)' },
          { id: 'managed_fund', name: 'Verwaltetes Vermögen', description: 'Robo-Advisor oder Fonds ohne Einzelkurse (z.B. TrueWealth)' },
          { id: 'pension_3a_managed', name: '3a Fonds (Gesamtwert)', description: 'Säule 3a Fondslösung über Gesamtwert (z.B. Viac, frankly)' }
      ]
  },
  banks: [],
  recurringBookings: [],
  budget: { incomeSources: [], expenses: [], subscriptions: [] },
  goals: { fire: { target: 500000, year: new Date().getFullYear() + 15 } }, 
  scenarios: [],
  alerts: [], // Alert-Speicher für Kurs-Benachrichtigungen
  logoCache: {},
  plugins: [],
  tradingAgentLog: [],
  tradingAgentHistory: [],
  aiContext: { history: [], apiMessages: [] } 
};

const isSecurity = (assetClass) => ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes((assetClass || '').toLowerCase());

const parseRate = (val) => parseFloat(String(val || '1').replace(',', '.'));
const getTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const parseIsoDateLocal = (isoStr) => {
    if (!isoStr || typeof isoStr !== 'string') return new Date();
    const parts = isoStr.split('-').map(Number);
    if (parts.length === 3 && !parts.some(isNaN)) {
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date(isoStr);
};

const isAssetLiquid = (asset) => {
    if (!asset) return false;
    const ac = (asset.assetClass || '').toLowerCase();
    const name = (asset.name || '').toLowerCase();
    const is3b = name.includes('3b') || ac.includes('3b');
    const isPension = !is3b && (ac.includes('pension') || name.includes('vorsorge') || name.includes('3a') || name.includes('pensionskasse') || name.includes('bvg'));

    // Feste, schwankende und gebundene Anlagen sind NIEMALS liquide (auch wenn im JSON historisch isLiquid: true gesetzt wurde)
    if (['stock', 'fund', 'managed_fund', 'crypto', 'realestate', 'mortgage', 'pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'].includes(ac)) {
        return false;
    }
    if (isPension) return false;

    if (asset.hasOwnProperty('isLiquid')) return Boolean(asset.isLiquid);
    return true;
};

const classifyBooking = (bk, asset) => {
    const isLiquid = isAssetLiquid(asset);
    
    const rawCategory = bk.normCategory || bk.category || bk.subCategory || '';
    const catLower = rawCategory.toLowerCase();
    const rawType = String(bk.type || bk.normType || '').toLowerCase();
    
    let classification = {
        type: 'neutral', 
        category: rawCategory || 'Unkategorisiert',
        isLiquid: isLiquid
    };

    if (rawType === 'split') {
        classification.type = 'ignore';
        classification.category = rawCategory || 'Aktiensplit';
        return classification;
    }

    if (['dividende', 'ausschüttung'].includes(rawType) || catLower.includes('dividende')) {
        const ac = (asset.assetClass || '').toLowerCase();
        const isSecurityAsset = ['stock', 'fund', 'managed_fund', 'pension_fund', 'pension_3a_fund', 'pension_3a_managed'].includes(ac);
        
        if (isSecurityAsset || !isLiquid) {
            classification.type = 'income';
        } else {
            classification.type = 'shift'; 
        }
        classification.category = 'Dividenden'; 
        return classification;
    }

    if (['zinszahlung'].includes(rawType) || catLower.includes('zinsen')) {
        classification.type = 'income';
        classification.category = 'Zinsen'; 
        return classification;
    }

    if (catLower.includes('miete')) {
        classification.type = 'income';
        classification.category = 'Mieteinnahmen'; 
        return classification;
    }

    if (!isLiquid) {
        classification.type = 'ignore';
        return classification;
    }

    const isTransfer = catLower.includes('umbuchung') || catLower.includes('transfer') || catLower.includes('ausgleich') || catLower.includes('abrechnung');
    if (isTransfer) {
        classification.type = 'shift';
        return classification;
    }

    if (['einzahlung', 'verkauf'].includes(rawType)) {
        classification.type = 'income';
    } else if (['auszahlung', 'kauf', 'abzahlung', 'gebühr'].includes(rawType)) {
        classification.type = 'expense';
    }

    return classification;
};

const getAllAssets = (nodes, curBankName = '', curBankId = '', curCatName = '', curCatId = '', ancestorIds = [], ancestorNames = [], includeArchived = false, curParentArchived = false) => {
  let assets = [];
  (nodes || []).forEach(node => {
      if (!node) return;
      if (!includeArchived && node.isArchived) return;
      const isNodeArchived = Boolean(node.isArchived);
      const nextParentArchived = Boolean(curParentArchived || (node.type !== 'asset' && isNodeArchived));
      let bName = curBankName, bId = curBankId;
      let cName = curCatName, cId = curCatId;
      let nextAncIds = [...ancestorIds];
      let nextAncNames = [...ancestorNames];
      if (node.type === 'bank') { bName = node.name || bName; bId = node.id || bId; }
      if (node.type === 'category') {
          cName = node.name || cName;
          cId = node.id || cId;
          if (node.id) nextAncIds.push(node.id);
          if (node.name) nextAncNames.push(node.name);
      }
      if (node.type === 'asset') {
          assets.push(Object.assign({}, node, {
              bankId: node.bankId || bId || '',
              bankName: node.bankName || bName || 'Unbekannt',
              categoryId: node.categoryId || cId || bId || '',
              categoryName: node.categoryName || cName || bName || 'Hauptportfolio',
              ancestorCategoryIds: node.ancestorCategoryIds || nextAncIds,
              ancestorCategoryNames: node.ancestorCategoryNames || nextAncNames,
              isPinned: Boolean(node.isPinned),
              _parentArchived: Boolean(curParentArchived),
              _effectiveArchived: Boolean(isNodeArchived || curParentArchived)
          }));
      }
      if (node.children) {
          assets = assets.concat(getAllAssets(node.children, bName, bId, cName, cId, nextAncIds, nextAncNames, includeArchived, nextParentArchived));
      }
  });
  return assets;
};

const compareIsoDatesFast = (a, b) => {
    const sa = a ? String(a) : '';
    const sb = b ? String(b) : '';
    if (sa === sb) return 0;
    if (sa.length === 10 && sb.length === 10 && sa.charCodeAt(4) === 45 && sb.charCodeAt(4) === 45) {
        return sa < sb ? -1 : 1;
    }
    return new Date(sa || 0) - new Date(sb || 0);
};

const sortBookingsChronological = (bookings = []) => {
    return [...bookings].sort((a, b) => {
        const dDiff = compareIsoDatesFast(a?.date, b?.date);
        if (dDiff !== 0) return dDiff;
        return (a?.customOrder || 0) - (b?.customOrder || 0);
    });
};

const resolveSplitRatio = (b) => {
    const ratio = Number(b?.splitRatio) || ((Number(b?.splitTo) || 1) / (Number(b?.splitFrom) || 1)) || 1;
    return ratio > 0 ? ratio : 1;
};

const getAssetSharesAtDate = (asset, targetDate) => {
    if (!asset || !isSecurity(asset.assetClass)) return 0;
    const dStr = targetDate || getTodayStr();
    let sh = 0;
    let hadShareHistory = false;
    if (asset.bookings && asset.bookings.length > 0) {
        const sorted = sortBookingsChronological(asset.bookings.filter(b => !b._isAutoValuation && b.date <= dStr));
        sorted.forEach(b => {
            const bType = String(b.type || '').toLowerCase();
            if (bType === 'split') {
                const ratio = resolveSplitRatio(b);
                if (sh > 0) {
                    sh = sh * ratio;
                    hadShareHistory = true;
                }
                return;
            }
            // RC16 Hotfix: Bar-Dividenden/Ausschüttungen dürfen niemals Stückzahlen addieren (Reinvestitionen werden als 'Kauf' gebucht)
            if (['kauf', 'einzahlung'].includes(bType) && b.shares) {
                sh += Number(b.shares);
                hadShareHistory = true;
            }
            if (['verkauf', 'auszahlung'].includes(bType) && b.shares) {
                sh -= Number(b.shares);
                hadShareHistory = true;
            }
        });
    }
    if (Math.abs(sh) < 1e-8) sh = 0;
    if (hadShareHistory) return sh > 0 ? Number(sh.toFixed(6)) : 0;
    return Number(asset.shares) || 0;
};

const getAssetPriceAtDate = (asset, targetDate) => {
    if (!asset || !isSecurity(asset.assetClass)) return 1;
    const dStr = targetDate || getTodayStr();

    let p = 0;
    let preSplitPrice = 0;
    let lastPriceDate = '';
    let lastSplitDate = '';
    let hasPostSplitSync = false;

    if (asset.bookings && asset.bookings.length > 0) {
        const sorted = sortBookingsChronological(asset.bookings.filter(b => !b._isAutoValuation && b.date <= dStr));
        sorted.forEach(b => {
            const bType = String(b.type || '').toLowerCase();
            if (bType === 'split') {
                const ratio = resolveSplitRatio(b);
                if (p > 0) {
                    preSplitPrice = p;
                    p = p / ratio;
                }
                lastSplitDate = b.date || lastSplitDate;
                return;
            }
            if (['kauf', 'verkauf', 'wertanpassung'].includes(bType) && Number(b.price) > 0) {
                p = Number(b.price);
                lastPriceDate = b.date || lastPriceDate;
            }
        });
        if (lastSplitDate) {
            hasPostSplitSync = asset.bookings.some(b => b && b._isAutoValuation && b.date && b.date >= lastSplitDate);
        }
    }

    const liveP = Number(asset.price) || 0;
    // Live-Kurs für heute hat Vorrang (ausser legacy-unbereinigter Pre-Split-Kurs ohne Sync nach dem Split)
    if (dStr >= getTodayStr() && liveP > 0) {
        const isLegacyUnadjusted = Boolean(
            lastSplitDate && lastSplitDate >= lastPriceDate && !hasPostSplitSync &&
            preSplitPrice > 0 && Math.abs(liveP - preSplitPrice) < 1e-4
        );
        if (!isLegacyUnadjusted) return liveP;
    }

    if (lastSplitDate && lastSplitDate >= lastPriceDate && p > 0) {
        return Number(p.toFixed(4));
    }

    return p > 0 ? Number(p.toFixed(4)) : liveP;
};

const getBookingFlow = (booking) => {
    if (!booking) return { isPositive: true, amount: 0 };
    const type = String(booking.type || '').toLowerCase().trim();
    if (type === 'split') {
        return { isPositive: true, amount: 0 };
    }

    let amt = Number(booking.amount || 0);
    const subCat = String(booking.subCategory || booking.category || '').toLowerCase().trim();
    const comment = String(booking.comment || '').toLowerCase().trim();

    let isPositive = ['einzahlung', 'kauf', 'wertanpassung', 'dividende', 'ausschüttung', 'abzahlung', 'zinszahlung'].includes(type);

    if (type === 'umbuchung' || type === 'transfer') {
        isPositive = subCat.includes('eingang') || comment.includes('gutschrift') || comment.includes('übertrag von') || comment.includes('kontoübertrag von');
    }

    if (type === 'wertanpassung' && amt < 0) {
        isPositive = false;
        amt = Math.abs(amt);
    }

    return {
        isPositive,
        amount: amt
    };
};

const getAssetRawValueAtDate = (asset, targetDate) => {
    if (!asset) return 0;
    const dStr = targetDate || getTodayStr();
    const hasShares = isSecurity(asset.assetClass) && (Number(asset.shares) > 0 || (asset.bookings || []).some(b => Number(b.shares) > 0));
    if (hasShares) {
        const sh = getAssetSharesAtDate(asset, dStr);
        if (sh <= 0) return 0;
        const pr = getAssetPriceAtDate(asset, dStr);
        if (pr > 0) return sh * pr;
    }

    let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a, b) => compareIsoDatesFast(a.date, b.date));
    let applicableBalance = [...sortedBalances].reverse().find(b => b.date <= dStr);
    let baseAmount = applicableBalance ? Number(applicableBalance.amount) : 0;
    let baseDate = applicableBalance ? applicableBalance.date : '1970-01-01';
    let netBookings = 0;

    if (asset.bookings) {
        const sorted = sortBookingsChronological(asset.bookings);
        sorted.forEach(bk => {
            if (bk._isAutoValuation || String(bk.type || '').toLowerCase() === 'split') return;
            if (bk.date > baseDate && bk.date <= dStr) {
                const flow = getBookingFlow(bk);
                if (flow.isPositive) netBookings += flow.amount;
                else netBookings -= flow.amount;
            }
        });
    }
    return baseAmount + netBookings;
};

const getAssetValueAtDate = (asset, targetDate, allAssets = [], baseCurrency = 'CHF') => {
    if (!asset) return 0;
    const dStr = targetDate || getTodayStr();
    const rawValue = getAssetRawValueAtDate(asset, dStr);
    
    if (!asset.currency || asset.currency === baseCurrency) return rawValue;

    if (dStr >= getTodayStr() && asset.exchangeRate) {
        return rawValue * parseRate(asset.exchangeRate);
    }

    let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a, b) => compareIsoDatesFast(a.date, b.date));
    let applicableBalance = [...sortedBalances].reverse().find(b => b.date <= dStr);
    let applicableRate = applicableBalance && applicableBalance.bookingExchangeRate ? applicableBalance.bookingExchangeRate : parseRate(asset.exchangeRate);
    let baseDate = applicableBalance ? applicableBalance.date : '1970-01-01';

    if (asset.bookings) {
        const sorted = sortBookingsChronological(asset.bookings);
        sorted.forEach(bk => {
            if (bk.date > baseDate && bk.date <= dStr && String(bk.type || '').toLowerCase() !== 'split') {
                if (bk.bookingExchangeRate && Number(bk.bookingExchangeRate) !== 1) applicableRate = bk.bookingExchangeRate;
            }
        });
    }

    if (!applicableRate || Number(applicableRate) === 1) {
        let latestDate = '1970-01-01';
        allAssets.forEach(otherAsset => {
            if (otherAsset.currency === asset.currency) {
                if (otherAsset.bookings) {
                    otherAsset.bookings.forEach(b => {
                        if (b.bookingExchangeRate && Number(b.bookingExchangeRate) !== 1 && b.date <= dStr && b.date > latestDate) {
                            applicableRate = b.bookingExchangeRate;
                            latestDate = b.date;
                        }
                    });
                }
            }
        });
    }

    return rawValue * parseRate(applicableRate || 1);
};

// --- Investiertes Kapital berechnen (inkl. Erstguthaben-Stichtagssaldo & FX-Handhabung) ---
// Bei Wertschriften, verwalteten Depots und allen Vorsorgeklassen (2. Säule & 3a) ist nur der
// chronologisch allererste Stichtagssaldo das Erstguthaben (Anfangsbestand). Alle weiteren
// Stichtagssalden sind effektive Marktwerte zum jeweiligen Stichtag und verändern das investierte Kapital nicht.
const getInvestedCapitalAtDate = (asset, targetDate, allAssets = [], baseCurrency = 'CHF') => {
    if (!asset) return 0;
    const dStr = targetDate || getTodayStr();
    let investedRaw = 0;
    const ac = (asset.assetClass || '').toLowerCase();
    const isInitialBalanceTracked = [
        'stock', 'fund', 'crypto',
        'pension_cash', 'pension_fund',
        'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed',
        'managed_fund'
    ].includes(ac);

    if (isInitialBalanceTracked) {
        const sortedBalances = [...(asset.balances || [])]
            .filter(b => b && b.date && b.date <= dStr)
            .sort((a, b) => compareIsoDatesFast(a.date, b.date));

        const sortedBookings = sortBookingsChronological(
            (asset.bookings || []).filter(b => b && !b._isAutoValuation && b.date && b.date <= dStr)
        );

        const firstBal = sortedBalances.length > 0 ? sortedBalances[0] : null;
        const firstBooking = sortedBookings.length > 0 ? sortedBookings[0] : null;

        let cutoffDate = '1970-01-01';
        if (firstBal && (!firstBooking || firstBal.date <= firstBooking.date)) {
            // Bei mehreren Salden am selben Eröffnungsdatum gilt der letzte Eintrag dieses Tages
            const sameDayBalances = sortedBalances.filter(b => b.date === firstBal.date);
            const openingBal = sameDayBalances[sameDayBalances.length - 1];
            investedRaw = Number(openingBal.amount || 0);
            cutoffDate = openingBal.date;
        }

        sortedBookings.forEach(bk => {
            if (bk.date <= cutoffDate) return;
            const bType = String(bk.type || '').toLowerCase().trim();
            if (bType === 'split' || bType === 'wertanpassung' || bType === 'gebühr' || bType === 'gebuehr') return;
            const sub = String(bk.subCategory || bk.category || '').toLowerCase().trim();
            const isYield =
                bType === 'dividende' ||
                bType === 'ausschüttung' ||
                bType === 'zinszahlung' ||
                (bType === 'einzahlung' && (sub.includes('zins') || sub.includes('dividende') || sub.includes('ausschüttung')));
            if (isYield) return;

            if (bType === 'kauf' || bType === 'einzahlung') {
                investedRaw += Math.abs(Number(bk.amount || 0));
            } else if (bType === 'verkauf' || bType === 'auszahlung') {
                investedRaw -= Math.abs(Number(bk.amount || 0));
            } else if (bType === 'umbuchung' || bType === 'transfer') {
                const flow = getBookingFlow(bk);
                if (flow.isPositive) investedRaw += flow.amount;
                else investedRaw -= flow.amount;
            }
        });
    } else {
        let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a, b) => compareIsoDatesFast(a.date, b.date));
        let applicableBalance = [...sortedBalances].reverse().find(b => b.date <= dStr);
        let baseDate = '1970-01-01';

        if (applicableBalance) {
            investedRaw = Number(applicableBalance.amount || 0);
            baseDate = applicableBalance.date;
        }

        (asset.bookings || []).forEach(bk => {
            if (bk._isAutoValuation || String(bk.type || '').toLowerCase() === 'split') return;
            if (bk.date > baseDate && bk.date <= dStr) {
                const bType = String(bk.type || '');
                const sub = String(bk.subCategory || '');
                if (bType === 'Kauf' || (bType === 'Einzahlung' && sub !== 'Zinsen')) {
                    investedRaw += Number(bk.amount || 0);
                } else if (bType === 'Verkauf' || bType === 'Auszahlung') {
                    investedRaw -= Number(bk.amount || 0);
                } else if (bType === 'Umbuchung') {
                    const flow = getBookingFlow(bk);
                    if (flow.isPositive) investedRaw += flow.amount;
                    else investedRaw -= flow.amount;
                }
            }
        });
    }

    if (!asset.currency || asset.currency === baseCurrency) return investedRaw;
    if (targetDate >= getTodayStr() && asset.exchangeRate) {
        return investedRaw * parseRate(asset.exchangeRate);
    }

    let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a, b) => compareIsoDatesFast(a.date, b.date));
    let applicableBalance = [...sortedBalances].reverse().find(b => b.date <= targetDate);
    let applicableRate = applicableBalance && applicableBalance.bookingExchangeRate ? applicableBalance.bookingExchangeRate : parseRate(asset.exchangeRate);
    let baseDate = applicableBalance ? applicableBalance.date : '1970-01-01';

    if (asset.bookings) {
        asset.bookings.forEach(bk => {
            if (bk.date > baseDate && bk.date <= targetDate) {
                if (bk.bookingExchangeRate && bk.bookingExchangeRate !== 1) applicableRate = bk.bookingExchangeRate;
            }
        });
    }

    if (!applicableRate || applicableRate === 1) {
        let latestDate = '1970-01-01';
        allAssets.forEach(otherAsset => {
            if (otherAsset.currency === asset.currency && otherAsset.bookings) {
                otherAsset.bookings.forEach(b => {
                    if (b.bookingExchangeRate && b.bookingExchangeRate !== 1 && b.date <= targetDate && b.date > latestDate) {
                        applicableRate = b.bookingExchangeRate;
                        latestDate = b.date;
                    }
                });
            }
        });
    }

    return investedRaw * parseRate(applicableRate || 1);
};

const getTotalWealthAtDate = (assets, date, baseCurrency = 'CHF') => (assets || []).reduce((sum, a) => ((a?.isArchived || a?.isWatchlist) ? sum : sum + getAssetValueAtDate(a, date, assets, baseCurrency)), 0);

const generateMonthEnds = (startStr, endStr) => {
    let dates = [];
    let curr = parseIsoDateLocal(startStr);
    let end = parseIsoDateLocal(endStr);
    if (isNaN(curr.getTime()) || isNaN(end.getTime()) || curr > end) {
        return endStr ? [endStr] : [];
    }
    while (curr <= end) {
        let lastDay = new Date(curr.getFullYear(), curr.getMonth() + 1, 0);
        if (lastDay > end) lastDay = end;
        const iso = lastDay.getFullYear() + '-' + String(lastDay.getMonth() + 1).padStart(2, '0') + '-' + String(lastDay.getDate()).padStart(2, '0');
        if (!dates.includes(iso)) dates.push(iso);
        curr = new Date(curr.getFullYear(), curr.getMonth() + 1, 1);
    }
    if (endStr && !dates.includes(endStr)) dates.push(endStr);
    return dates;
};

// RC8: Liefert sowohl Börsenkurs- als auch Gesamtperformance-Reihen (inkl. kumulierter Dividenden)
const getAssetPerformanceSeries = (asset, dates = [], allAssets = [], baseCurrency = 'CHF') => {
    const marketRaw = [];
    const marketBase = [];
    const totalRaw = [];
    const totalBase = [];
    const isSec = isSecurity(asset?.assetClass);

    dates.forEach(d => {
        const rawVal = getAssetRawValueAtDate(asset, d);
        const baseVal = getAssetValueAtDate(asset, d, allAssets, baseCurrency);
        if (isSec) {
            const price = getAssetPriceAtDate(asset, d);
            const fxRate = (rawVal && rawVal !== 0) ? (baseVal / rawVal) : (asset?.currency && asset.currency !== baseCurrency ? parseRate(asset.exchangeRate) : 1);
            let accDivRaw = 0;
            let accDivBase = 0;
            (asset.bookings || []).forEach(b => {
                if (b.type === 'Dividende' && b.date <= d) {
                    const amt = Number(b.amount || 0);
                    const bRate = (asset.currency && asset.currency !== baseCurrency)
                        ? (b.bookingExchangeRate ? parseRate(b.bookingExchangeRate) : (parseRate(asset.exchangeRate) || 1))
                        : 1;
                    accDivRaw += amt;
                    accDivBase += amt * bRate;
                }
            });
            marketRaw.push(price);
            marketBase.push(price * fxRate);
            totalRaw.push(rawVal + accDivRaw);
            totalBase.push(baseVal + accDivBase);
        } else {
            marketRaw.push(rawVal);
            marketBase.push(baseVal);
            totalRaw.push(rawVal);
            totalBase.push(baseVal);
        }
    });
    return { dates, marketRaw, marketBase, totalRaw, totalBase };
};

const calcLinearRegression = (points) => {
  const n = points.length; 
  if (n < 2) return (x) => points[0]?.y || 0;
  let sX = 0, sY = 0, sXY = 0, sXX = 0;
  points.forEach((p, i) => { sX += i; sY += p.y; sXY += i * p.y; sXX += i * i; });
  const slope = (n * sXY - sX * sY) / (n * sXX - sX * sX);
  const inc = (sY - slope * sX) / n;
  return (x) => slope * x + inc;
};

const calcExpRegression = (points) => {
  const n = points.length; 
  if (n < 2) return (x) => points[0]?.y || 0;
  let sX = 0, sLnY = 0, sXLnY = 0, sXX = 0;
  points.forEach((p, i) => { const lnY = Math.log(Math.max(p.y, 1)); sX += i; sLnY += lnY; sXLnY += i * lnY; sXX += i * i; });
  const b = (n * sXLnY - sX * sLnY) / (n * sXX - sX * sX);
  const a = Math.exp((sLnY - b * sX) / n);
  return (x) => a * Math.exp(b * x);
};

const formatCurrency = (val, lang, currency = 'CHF') => {
  if (typeof window !== 'undefined' && window.FinBundleFormat && typeof window.FinBundleFormat.formatCurrency === 'function') {
    return window.FinBundleFormat.formatCurrency(val || 0, currency, null, { lang, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }
  const localeMap = { de: 'de-CH', en: 'en-US', fr: 'fr-FR', it: 'it-IT' };
  return new Intl.NumberFormat(localeMap[lang] || 'de-CH', { style: 'currency', currency, maximumFractionDigits: 0 }).format(val || 0);
};

const getNormalizedBookings = (assets) => {
    let allBookings = [];
    (assets || []).forEach(asset => {
        if (asset.isArchived || asset.isWatchlist) return;
        const assetBookings = asset.bookings || [];
        // Indexiere verknüpfte Quellensteuer-/Steuerrückbehalt-Buchungen für abwärtskompatible Brutto/Netto-Berechnung
        const linkedTaxByParent = {};
        assetBookings.forEach(b => {
            if (b && b.linkedBookingId && (b.feeKind === 'withholdingTax' || b.feeKind === 'additionalTaxRetention')) {
                linkedTaxByParent[b.linkedBookingId] = (linkedTaxByParent[b.linkedBookingId] || 0) + Math.abs(Number(b.amount || 0));
            }
        });

        assetBookings.forEach(bk => {
            if (bk._isAutoValuation || String(bk.type || '').toLowerCase() === 'split') return;
            const classif = classifyBooking(bk, asset);
            const bkRate = bk.bookingExchangeRate ? parseRate(bk.bookingExchangeRate) : 0;
            const assetRate = parseRate(asset.exchangeRate || 1);
            const appliedRate = (bkRate !== 0 && bkRate !== 1) ? bkRate : assetRate;
            const grossBase = Number(bk.amount || 0) * appliedRate;

            // Quellensteuer + zusätzl. Steuerrückbehalt USA (falls auf neuer Brutto-Dividende erfasst; alte Netto-Dividenden haben 0!)
            const inlineWht = Math.abs(Number(bk.withholdingTax || 0)) + Math.abs(Number(bk.additionalTaxRetention || 0));
            const linkedWht = linkedTaxByParent[bk.id] || 0;
            const effectiveTaxRaw = inlineWht > 0 ? inlineWht : linkedWht;
            const taxBase = (classif.category === 'Dividenden' && effectiveTaxRaw > 0) ? (effectiveTaxRaw * appliedRate) : 0;
            const netBase = taxBase > 0 ? Math.max(0, grossBase - taxBase) : grossBase;

            allBookings.push({
                ...bk,
                ...classif,
                _baseValue: grossBase,
                _grossBaseValue: grossBase,
                _taxDeductedBase: taxBase,
                _netBaseValue: netBase,
                _hasExplicitTax: taxBase > 0,
                assetId: asset.id,
                assetName: asset.name
            });
        });
    });
    return allBookings;
};

// ============================================================================
// RC17 Performance-Engine Beschleunigung: O(log B) Timeline- & FX-Evaluator
// Erzeugt einmal pro Report-Berechnung vorsortierte Präfix-Timelines (kein globaler
// Cache -> 100 % konsistent bei jeder Änderung) und vermeidet O(D * A * B log B).
// ============================================================================

const binarySearchLastLE = (arr, targetStr) => {
    let lo = 0;
    let hi = arr.length - 1;
    let ans = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] <= targetStr) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return ans;
};

const buildFxIndex = (allAssets = []) => {
    const byCurrencyMap = Object.create(null);
    const positiveByCurrencyMap = Object.create(null);

    (allAssets || []).forEach(otherAsset => {
        const cur = otherAsset?.currency;
        if (!cur || !Array.isArray(otherAsset.bookings)) return;
        let mapData = byCurrencyMap[cur];
        let mapPos = positiveByCurrencyMap[cur];
        const bks = otherAsset.bookings;
        for (let i = 0; i < bks.length; i++) {
            const b = bks[i];
            if (!b || !b.date || b.date <= '1970-01-01') continue;
            const rawRate = b.bookingExchangeRate;
            if (rawRate && Number(rawRate) !== 1) {
                if (!mapData) mapData = byCurrencyMap[cur] = new Map();
                // Exakt wie DataEngine (b.date > latestDate): erster Treffer pro Datum gewinnt
                if (!mapData.has(b.date)) mapData.set(b.date, rawRate);
            }
            const parsedPos = parseFloat(String(rawRate ?? '').replace(',', '.'));
            if (isFinite(parsedPos) && parsedPos > 0 && parsedPos !== 1) {
                if (!mapPos) mapPos = positiveByCurrencyMap[cur] = new Map();
                if (!mapPos.has(b.date)) mapPos.set(b.date, parsedPos);
            }
        }
    });

    const finalize = (dict) => {
        const out = Object.create(null);
        Object.keys(dict).forEach(cur => {
            const entries = Array.from(dict[cur].entries()).sort((a, b) => compareIsoDatesFast(a[0], b[0]));
            out[cur] = {
                dates: entries.map(e => e[0]),
                rates: entries.map(e => e[1])
            };
        });
        return out;
    };

    const dataTable = finalize(byCurrencyMap);
    const posTable = finalize(positiveByCurrencyMap);

    return {
        lookupDataEngineRate: (currency, targetDate) => {
            const t = dataTable[currency];
            if (!t || t.dates.length === 0) return 0;
            const idx = binarySearchLastLE(t.dates, targetDate);
            return idx >= 0 ? t.rates[idx] : 0;
        },
        lookupPositiveRate: (currency, targetDate) => {
            const t = posTable[currency];
            if (!t || t.dates.length === 0) return 0;
            const idx = binarySearchLastLE(t.dates, targetDate);
            return idx >= 0 ? t.rates[idx] : 0;
        }
    };
};

const createAssetTimelineEvaluator = (asset, fxIndex, baseCurrency = 'CHF', todayRealOverride = null) => {
    const todayReal = todayRealOverride || getTodayStr();
    const isSec = isSecurity(asset?.assetClass);
    const ac = (asset?.assetClass || '').toLowerCase();
    const isForeign = Boolean(asset?.currency && asset.currency !== baseCurrency);
    const assetFxNum = parseRate(asset?.exchangeRate);
    const assetPriceNum = Number(asset?.price) || 0;
    const assetSharesNum = Number(asset?.shares) || 0;
    const isInitialBalanceTracked = [
        'stock', 'fund', 'crypto',
        'pension_cash', 'pension_fund',
        'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed',
        'managed_fund'
    ].includes(ac);

    // 1) Einmalige Vorsortierung der Salden und Buchungen
    const rawBalances = Array.isArray(asset?.balances) ? asset.balances : [];
    const sortedBalances = rawBalances
        .filter(b => b && b.date)
        .sort((a, b) => compareIsoDatesFast(a.date, b.date));
    const balDates = sortedBalances.map(b => b.date);

    const rawBookings = Array.isArray(asset?.bookings) ? asset.bookings : [];
    const allSortedBookings = sortBookingsChronological(rawBookings);

    // Non-auto Buchungen mit Datum (für Shares, Preis, Invested, Flow, Dividenden)
    const validBookings = [];
    let hasShareBooking = false;
    for (let i = 0; i < allSortedBookings.length; i++) {
        const b = allSortedBookings[i];
        if (!b) continue;
        if (Number(b.shares) > 0) hasShareBooking = true;
        if (!b._isAutoValuation && b.date !== undefined && b.date !== null) {
            validBookings.push(b);
        }
    }
    const hasShares = isSec && (assetSharesNum > 0 || hasShareBooking);

    // Frühestes Datum für hasHistoryOnOrBefore (O(1))
    let earliestHistDate = null;
    if (balDates.length > 0) earliestHistDate = balDates[0];
    for (let i = 0; i < rawBookings.length; i++) {
        const bd = rawBookings[i]?.date;
        if (bd && (!earliestHistDate || bd < earliestHistDate)) earliestHistDate = bd;
    }

    // 2) Öffnungsbestand & Cutoff für isInitialBalanceTracked (konstant für alle dStr >= openingDate!)
    let openingDate = null;
    let openingAmount = 0;
    let cutoffDate = '1970-01-01';
    if (isInitialBalanceTracked && sortedBalances.length > 0) {
        const firstBalDate = sortedBalances[0].date;
        const firstValidBk = validBookings.find(b => b.date);
        if (!firstValidBk || firstBalDate <= firstValidBk.date) {
            let lastSameDay = sortedBalances[0];
            for (let i = 1; i < sortedBalances.length && sortedBalances[i].date === firstBalDate; i++) {
                lastSameDay = sortedBalances[i];
            }
            openingDate = firstBalDate;
            openingAmount = Number(lastSameDay.amount || 0);
            cutoffDate = firstBalDate;
        }
    }

    // 3) Einmaliger linearer Präfix-Aufbau über alle validBookings
    const vbDates = new Array(validBookings.length);
    const sharesPrefix = new Array(validBookings.length);
    const pricePrefixVal = new Array(validBookings.length);
    const pricePrefixSplit = new Array(validBookings.length);
    const pricePrefixPreSplit = new Array(validBookings.length);
    const pricePrefixLastSplitDate = new Array(validBookings.length);
    const flowPrefix = new Array(validBookings.length);
    const invDeltaPrefix = new Array(validBookings.length);
    const invSimplePrefix = new Array(validBookings.length);
    const divBasePrefix = new Array(validBookings.length);

    let runShares = 0;
    let hadShareHistory = false;
    let runPrice = 0;
    let runPreSplitPrice = 0;
    let lastPriceDate = '';
    let lastSplitDate = '';
    let runFlow = 0;
    let runInvDelta = 0;
    let runInvSimple = 0;
    let runDivBase = 0;

    for (let i = 0; i < validBookings.length; i++) {
        const b = validBookings[i];
        const bDate = b.date || '';
        vbDates[i] = bDate;
        const bType = String(b.type || '').toLowerCase();
        const bTypeTrim = bType.trim();

        // Shares & Price
        if (bType === 'split') {
            const ratio = resolveSplitRatio(b);
            if (runShares > 0) {
                runShares = runShares * ratio;
                hadShareHistory = true;
            }
            if (runPrice > 0) {
                runPreSplitPrice = runPrice;
                runPrice = runPrice / ratio;
            }
            lastSplitDate = bDate || lastSplitDate;
        } else {
            if ((bType === 'kauf' || bType === 'einzahlung') && b.shares) {
                runShares += Number(b.shares);
                hadShareHistory = true;
            } else if ((bType === 'verkauf' || bType === 'auszahlung') && b.shares) {
                runShares -= Number(b.shares);
                hadShareHistory = true;
            }

            if ((bType === 'kauf' || bType === 'verkauf' || bType === 'wertanpassung') && Number(b.price) > 0) {
                runPrice = Number(b.price);
                lastPriceDate = bDate || lastPriceDate;
            }

            // Net booking flow (non-split)
            const flow = getBookingFlow(b);
            if (flow.isPositive) runFlow += flow.amount;
            else runFlow -= flow.amount;

            // Invested Capital (isInitialBalanceTracked)
            if (isInitialBalanceTracked && bDate && bDate > cutoffDate) {
                if (bTypeTrim !== 'wertanpassung' && bTypeTrim !== 'gebühr' && bTypeTrim !== 'gebuehr') {
                    const sub = String(b.subCategory || b.category || '').toLowerCase().trim();
                    const isYield =
                        bTypeTrim === 'dividende' ||
                        bTypeTrim === 'ausschüttung' ||
                        bTypeTrim === 'zinszahlung' ||
                        (bTypeTrim === 'einzahlung' && (sub.includes('zins') || sub.includes('dividende') || sub.includes('ausschüttung')));
                    if (!isYield) {
                        if (bTypeTrim === 'kauf' || bTypeTrim === 'einzahlung') {
                            runInvDelta += Math.abs(Number(b.amount || 0));
                        } else if (bTypeTrim === 'verkauf' || bTypeTrim === 'auszahlung') {
                            runInvDelta -= Math.abs(Number(b.amount || 0));
                        } else if (bTypeTrim === 'umbuchung' || bTypeTrim === 'transfer') {
                            if (flow.isPositive) runInvDelta += flow.amount;
                            else runInvDelta -= flow.amount;
                        }
                    }
                }
            }

            // Invested Capital (non-tracked fallback)
            if (!isInitialBalanceTracked) {
                const rawBT = String(b.type || '');
                const rawSub = String(b.subCategory || '');
                if (rawBT === 'Kauf' || (rawBT === 'Einzahlung' && rawSub !== 'Zinsen')) {
                    runInvSimple += Number(b.amount || 0);
                } else if (rawBT === 'Verkauf' || rawBT === 'Auszahlung') {
                    runInvSimple -= Number(b.amount || 0);
                } else if (rawBT === 'Umbuchung') {
                    if (flow.isPositive) runInvSimple += flow.amount;
                    else runInvSimple -= flow.amount;
                }
            }

            // Kumulierte Dividenden in Basiswährung (exakt wie SecuritiesPerformanceReport)
            if (bDate) {
                const catStr = String(b.subCategory || b.category || '').toLowerCase();
                if (bType === 'dividende' || bType === 'ausschüttung' || catStr.includes('dividende')) {
                    const bkRate = parseFloat(String(b.bookingExchangeRate || '0').replace(',', '.'));
                    const rate = isForeign ? ((bkRate && bkRate !== 1) ? bkRate : (assetFxNum || 1)) : 1;
                    runDivBase += Number(b.amount || 0) * rate;
                }
            }
        }

        const shClean = Math.abs(runShares) < 1e-8 ? 0 : runShares;
        sharesPrefix[i] = hadShareHistory ? (shClean > 0 ? Number(shClean.toFixed(6)) : 0) : assetSharesNum;
        pricePrefixVal[i] = runPrice;
        pricePrefixSplit[i] = Boolean(lastSplitDate && lastSplitDate >= lastPriceDate && runPrice > 0);
        pricePrefixPreSplit[i] = runPreSplitPrice;
        pricePrefixLastSplitDate[i] = lastSplitDate;
        flowPrefix[i] = runFlow;
        invDeltaPrefix[i] = runInvDelta;
        invSimplePrefix[i] = runInvSimple;
        divBasePrefix[i] = runDivBase;
    }

    // 4) Vorsortierte Asset-FX-Buchungen (einmalig)
    const assetFxDates = [];
    const assetFxRates = [];
    const perfFxDates = [];
    const perfFxRates = [];
    if (isForeign) {
        for (let i = 0; i < allSortedBookings.length; i++) {
            const bk = allSortedBookings[i];
            if (!bk || !bk.date) continue;
            const bType = String(bk.type || '').toLowerCase();
            if (bType !== 'split' && bk.bookingExchangeRate && Number(bk.bookingExchangeRate) !== 1) {
                assetFxDates.push(bk.date);
                assetFxRates.push(bk.bookingExchangeRate);
            }
            if (!bk._isAutoValuation) {
                const pr = parseFloat(String(bk.bookingExchangeRate ?? '').replace(',', '.'));
                if (isFinite(pr) && pr > 0 && pr !== 1) {
                    perfFxDates.push(bk.date);
                    perfFxRates.push(pr);
                }
            }
        }
    }

    const getSharesAt = (targetDate) => {
        if (!asset || !isSec) return 0;
        const dStr = targetDate || todayReal;
        const idx = binarySearchLastLE(vbDates, dStr);
        return idx >= 0 ? sharesPrefix[idx] : assetSharesNum;
    };

    let latestAutoValDate = '';
    for (let i = 0; i < rawBookings.length; i++) {
        const rb = rawBookings[i];
        if (rb && rb._isAutoValuation && rb.date && rb.date > latestAutoValDate) {
            latestAutoValDate = rb.date;
        }
    }

    const getPriceAt = (targetDate) => {
        if (!asset || !isSec) return 1;
        const dStr = targetDate || todayReal;
        const idx = binarySearchLastLE(vbDates, dStr);
        if (dStr >= todayReal && assetPriceNum > 0) {
            const spDate = idx >= 0 ? pricePrefixLastSplitDate[idx] : '';
            const hasSync = Boolean(spDate && latestAutoValDate && latestAutoValDate >= spDate);
            const isLegacyUnadjusted = Boolean(
                idx >= 0 && pricePrefixSplit[idx] && !hasSync &&
                pricePrefixPreSplit[idx] > 0 && Math.abs(assetPriceNum - pricePrefixPreSplit[idx]) < 1e-4
            );
            if (!isLegacyUnadjusted) return assetPriceNum;
        }
        if (idx >= 0 && pricePrefixSplit[idx]) {
            return Number(pricePrefixVal[idx].toFixed(4));
        }
        return (idx >= 0 && pricePrefixVal[idx] > 0) ? Number(pricePrefixVal[idx].toFixed(4)) : assetPriceNum;
    };

    const getRawValueAt = (targetDate) => {
        if (!asset) return 0;
        const dStr = targetDate || todayReal;
        if (hasShares) {
            const sh = getSharesAt(dStr);
            if (sh <= 0) return 0;
            const pr = getPriceAt(dStr);
            if (pr > 0) return sh * pr;
        }
        const bIdx = binarySearchLastLE(balDates, dStr);
        const baseAmount = bIdx >= 0 ? Number(sortedBalances[bIdx].amount) : 0;
        const baseDate = bIdx >= 0 ? balDates[bIdx] : '1970-01-01';
        const endFlowIdx = binarySearchLastLE(vbDates, dStr);
        const startFlowIdx = binarySearchLastLE(vbDates, baseDate);
        const endFlow = endFlowIdx >= 0 ? flowPrefix[endFlowIdx] : 0;
        const startFlow = startFlowIdx >= 0 ? flowPrefix[startFlowIdx] : 0;
        return baseAmount + (endFlow - startFlow);
    };

    const getFxAt = (targetDate) => {
        if (!isForeign) return 1;
        const dStr = targetDate || todayReal;
        if (dStr >= todayReal && asset.exchangeRate) {
            return assetFxNum;
        }
        const bIdx = binarySearchLastLE(balDates, dStr);
        const appBal = bIdx >= 0 ? sortedBalances[bIdx] : null;
        let applicableRate = (appBal && appBal.bookingExchangeRate) ? appBal.bookingExchangeRate : assetFxNum;
        const baseDate = appBal ? appBal.date : '1970-01-01';

        const fxIdx = binarySearchLastLE(assetFxDates, dStr);
        if (fxIdx >= 0 && assetFxDates[fxIdx] > baseDate) {
            applicableRate = assetFxRates[fxIdx];
        }

        if ((!applicableRate || Number(applicableRate) === 1) && fxIndex) {
            const fallback = fxIndex.lookupDataEngineRate(asset.currency, dStr);
            if (fallback) applicableRate = fallback;
        }
        return parseRate(applicableRate || 1);
    };

    const getPerfFxAt = (targetDate) => {
        if (!isForeign) return 1;
        const dStr = targetDate || todayReal;
        const idx = binarySearchLastLE(perfFxDates, dStr);
        if (idx >= 0) return perfFxRates[idx];
        if (fxIndex) {
            const globalR = fxIndex.lookupPositiveRate(asset.currency, dStr);
            if (globalR > 0) return globalR;
        }
        const own = parseFloat(String(asset.exchangeRate ?? '').replace(',', '.'));
        return (isFinite(own) && own > 0) ? own : 1;
    };

    const getValueAt = (targetDate) => {
        if (!asset) return 0;
        const dStr = targetDate || todayReal;
        const rawValue = getRawValueAt(dStr);
        if (!isForeign) return rawValue;
        return rawValue * getFxAt(dStr);
    };

    const getInvestedAt = (targetDate) => {
        if (!asset) return 0;
        const dStr = targetDate || todayReal;
        let investedRaw = 0;
        if (isInitialBalanceTracked) {
            if (openingDate && dStr >= openingDate) {
                investedRaw = openingAmount;
            }
            const idx = binarySearchLastLE(vbDates, dStr);
            if (idx >= 0) investedRaw += invDeltaPrefix[idx];
        } else {
            const bIdx = binarySearchLastLE(balDates, dStr);
            const appBal = bIdx >= 0 ? sortedBalances[bIdx] : null;
            const baseDate = appBal ? appBal.date : '1970-01-01';
            investedRaw = appBal ? Number(appBal.amount || 0) : 0;
            const endIdx = binarySearchLastLE(vbDates, dStr);
            const startIdx = binarySearchLastLE(vbDates, baseDate);
            investedRaw += (endIdx >= 0 ? invSimplePrefix[endIdx] : 0) - (startIdx >= 0 ? invSimplePrefix[startIdx] : 0);
        }
        if (!isForeign) return investedRaw;
        return investedRaw * getFxAt(dStr);
    };

    const getDividendsBaseAt = (targetDate) => {
        const dStr = targetDate || todayReal;
        const idx = binarySearchLastLE(vbDates, dStr);
        return idx >= 0 ? divBasePrefix[idx] : 0;
    };

    const hasHistoryOnOrBefore = (targetDate) => {
        return Boolean(earliestHistDate && earliestHistDate <= targetDate);
    };

    return {
        asset,
        sortedBalances,
        validBookings,
        getSharesAt,
        getPriceAt,
        getRawValueAt,
        getFxAt,
        getPerfFxAt,
        getValueAt,
        getInvestedAt,
        getDividendsBaseAt,
        hasHistoryOnOrBefore
    };
};

const createPortfolioEvaluator = (assets = [], allAssets = [], baseCurrency = 'CHF') => {
    const todayReal = getTodayStr();
    const fxIndex = buildFxIndex((allAssets && allAssets.length > 0) ? allAssets : assets);
    const byId = new Map();
    const list = [];

    (assets || []).forEach(a => {
        if (!a) return;
        const ev = createAssetTimelineEvaluator(a, fxIndex, baseCurrency, todayReal);
        if (a.id !== undefined && a.id !== null) byId.set(a.id, ev);
        list.push(ev);
    });

    const getEvaluator = (asset) => {
        if (!asset) return null;
        if (asset.id !== undefined && asset.id !== null && byId.has(asset.id)) {
            return byId.get(asset.id);
        }
        const ev = createAssetTimelineEvaluator(asset, fxIndex, baseCurrency, todayReal);
        if (asset.id !== undefined && asset.id !== null) byId.set(asset.id, ev);
        return ev;
    };

    return {
        fxIndex,
        list,
        byId,
        todayReal,
        getEvaluator,
        getValueAt: (asset, dStr) => {
            const ev = getEvaluator(asset);
            return ev ? ev.getValueAt(dStr) : 0;
        },
        getRawValueAt: (asset, dStr) => {
            const ev = getEvaluator(asset);
            return ev ? ev.getRawValueAt(dStr) : 0;
        },
        getInvestedAt: (asset, dStr) => {
            const ev = getEvaluator(asset);
            return ev ? ev.getInvestedAt(dStr) : 0;
        },
        getPortfolioValueAt: (dStr) => {
            let sum = 0;
            for (let i = 0; i < list.length; i++) {
                sum += list[i].getValueAt(dStr);
            }
            return sum;
        }
    };
};

module.exports = { 
    generateId, 
    initialData, 
    defaultBookingCategories, 
    getAllAssets, 
    getAssetSharesAtDate,
    getAssetPriceAtDate,
    getAssetRawValueAtDate, 
    getAssetValueAtDate, 
    getInvestedCapitalAtDate,
    getTotalWealthAtDate, 
    generateMonthEnds, 
    calcLinearRegression, 
    calcExpRegression, 
    formatCurrency,
    getNormalizedBookings,
    getBookingFlow,
    getAssetPerformanceSeries,
    ensureDefaultAssetClasses,
    buildFxIndex,
    createAssetTimelineEvaluator,
    createPortfolioEvaluator
};