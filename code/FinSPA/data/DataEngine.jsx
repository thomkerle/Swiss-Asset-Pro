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
    if (!loadedData.settings) loadedData.settings = {};
    if (!loadedData.settings.assetClasses) loadedData.settings.assetClasses = [];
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

    if (!loadedData.settings.bookingCategories) {
        loadedData.settings.bookingCategories = JSON.parse(JSON.stringify(defaultBookingCategories));
    } else if (!loadedData.settings.bookingCategories.Split) {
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

const getAllAssets = (nodes, curBankName = '', curBankId = '', curCatName = '', curCatId = '', ancestorIds = [], ancestorNames = []) => {
  let assets = [];
  (nodes || []).forEach(node => {
      if (!node || node.isArchived) return;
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
              isPinned: Boolean(node.isPinned)
          }));
      }
      if (node.children) {
          assets = assets.concat(getAllAssets(node.children, bName, bId, cName, cId, nextAncIds, nextAncNames));
      }
  });
  return assets;
};

const sortBookingsChronological = (bookings = []) => {
    return [...bookings].sort((a, b) => {
        const dDiff = new Date(a.date || 0) - new Date(b.date || 0);
        if (dDiff !== 0) return dDiff;
        return (a.customOrder || 0) - (b.customOrder || 0);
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
    let lastPriceDate = '';
    let lastSplitDate = '';

    if (asset.bookings && asset.bookings.length > 0) {
        const sorted = sortBookingsChronological(asset.bookings.filter(b => !b._isAutoValuation && b.date <= dStr));
        sorted.forEach(b => {
            const bType = String(b.type || '').toLowerCase();
            if (bType === 'split') {
                const ratio = resolveSplitRatio(b);
                if (p > 0) p = p / ratio;
                lastSplitDate = b.date || lastSplitDate;
                return;
            }
            if (['kauf', 'verkauf', 'wertanpassung'].includes(bType) && Number(b.price) > 0) {
                p = Number(b.price);
                lastPriceDate = b.date || lastPriceDate;
            }
        });
    }

    // Falls ein Split NACH der letzten Kursbuchung erfolgte, hat der split-bereinigte Kurs Vorrang
    if (lastSplitDate && lastSplitDate >= lastPriceDate && p > 0) {
        return Number(p.toFixed(4));
    }

    if (dStr >= getTodayStr() && Number(asset.price) > 0) {
        return Number(asset.price);
    }

    return p > 0 ? Number(p.toFixed(4)) : (Number(asset.price) || 0);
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

    let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a,b) => String(a.date).localeCompare(String(b.date)));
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

    let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a,b) => String(a.date).localeCompare(String(b.date)));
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
            .sort((a, b) => String(a.date).localeCompare(String(b.date)));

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
        let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a,b) => String(a.date).localeCompare(String(b.date)));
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

    let sortedBalances = [...(asset.balances || [])].filter(b => b && b.date).sort((a,b) => String(a.date).localeCompare(String(b.date)));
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

const getTotalWealthAtDate = (assets, date) => (assets || []).reduce((sum, a) => ((a?.isArchived || a?.isWatchlist) ? sum : sum + getAssetValueAtDate(a, date, assets)), 0);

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
    ensureDefaultAssetClasses 
};