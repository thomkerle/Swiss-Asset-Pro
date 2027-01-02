const React = require('react');
const Icon = require('./Icons.jsx');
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

const loadJurisdictionRegistry = () => {
    try {
        if (typeof window !== 'undefined' && window.FinBundleJurisdictions) return window.FinBundleJurisdictions;
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const keys = Object.keys(window.__FinSPAModules);
            const found = keys.find(k => k === 'jurisdictions/JurisdictionRegistry.js' || k.endsWith('/JurisdictionRegistry.js'));
            if (found && typeof window.require === 'function') return window.require(found);
        }
    } catch (e) {}
    try { return require('../jurisdictions/JurisdictionRegistry.js'); } catch (e) { return null; }
};
const JurisdictionRegistry = loadJurisdictionRegistry();

const loadProjectStorageEngine = () => {
    try {
        if (typeof window !== 'undefined' && window.FinBundleStorage) return window.FinBundleStorage;
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const keys = Object.keys(window.__FinSPAModules);
            const found = keys.find(k => k === 'utils/ProjectStorageEngine.js' || k.endsWith('/ProjectStorageEngine.js'));
            if (found && typeof window.require === 'function') return window.require(found);
        }
    } catch (e) {}
    try { return require('../utils/ProjectStorageEngine.js'); } catch (e) { return null; }
};
const ProjectStorageEngine = loadProjectStorageEngine();

const loadProfileRegistry = () => {
    try {
        if (typeof window !== 'undefined' && window.FinBundleProfiles) return window.FinBundleProfiles;
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const keys = Object.keys(window.__FinSPAModules);
            const found = keys.find(k => k === 'profiles/ProfileRegistry.js' || k.endsWith('/ProfileRegistry.js'));
            if (found && typeof window.require === 'function') return window.require(found);
        }
    } catch (e) {}
    try { return require('../profiles/ProfileRegistry.js'); } catch (e) { return null; }
};
const ProfileRegistry = loadProfileRegistry();

const loadPlatformRegistry = () => {
    try {
        if (typeof window !== 'undefined' && window.FinBundlePlatform) return window.FinBundlePlatform;
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const keys = Object.keys(window.__FinSPAModules);
            const found = keys.find(k => k === 'platforms/PlatformRegistry.js' || k.endsWith('/PlatformRegistry.js'));
            if (found && typeof window.require === 'function') return window.require(found);
        }
    } catch (e) {}
    try { return require('../platforms/PlatformRegistry.js'); } catch (e) { return null; }
};
const PlatformRegistry = loadPlatformRegistry();

const DEFAULT_MARKET_INDICES_CFG = [
    { id: 'idx_smi', label: 'SMI', ticker: 'SSMI.INDX', region: 'CH' },
    { id: 'idx_sp500', label: 'S&P 500', ticker: 'GSPC.INDX', region: 'US' },
    { id: 'idx_ndx', label: 'NASDAQ 100', ticker: 'NDX.INDX', region: 'US' },
    { id: 'idx_dax', label: 'DAX', ticker: 'GDAXI.INDX', region: 'DE' },
    { id: 'idx_stoxx', label: 'Euro Stoxx 50', ticker: 'STOXX50E.INDX', region: 'EU' },
    { id: 'idx_gold', label: 'Gold', ticker: 'XAUUSD.FOREX', region: 'FX/CMD' },
    { id: 'idx_btc', label: 'Bitcoin', ticker: 'BTC-USD.CC', region: 'CRYPTO' }
];

const COUNTRY_DEFAULT_CUR_FALLBACK = { CH: 'CHF', DE: 'EUR', AT: 'EUR', ES: 'EUR', FR: 'EUR', IT: 'EUR', UK: 'GBP', US: 'USD' };
const USD_PIVOT_RATES_SETTINGS = {
    USD: 1.0, EUR: 0.92, CHF: 0.88, GBP: 0.79, JPY: 150.0, CAD: 1.38, AUD: 1.52, SEK: 10.6, NOK: 10.8, DKK: 6.86
};
const estimateCrossFxRate = (fromCur, toCur) => {
    const f = String(fromCur || '').toUpperCase();
    const tCur = String(toCur || '').toUpperCase();
    if (!f || !tCur || f === tCur) return 1;
    const rf = USD_PIVOT_RATES_SETTINGS[f];
    const rt = USD_PIVOT_RATES_SETTINGS[tCur];
    if (rf && rt) return Number((rt / rf).toFixed(4));
    return 1;
};

const SettingsModal = ({ data, updateTreeData, setModalObj, showToast, defaultBookingCategories, initialTab = null, activeProfile = null, activePlatform = null, t }) => {
    const { useState, useEffect } = React;
    const [activeTab, setActiveTab] = useState(() => (initialTab && ['profile', 'user', 'categories', 'assets', 'ai', 'general'].includes(initialTab) ? initialTab : 'user'));
    const [visibleKeys, setVisibleKeys] = useState({});
    const [currencyMigrationMode, setCurrencyMigrationMode] = useState('convert_same_base');
    const originalBaseCurrency = String(data?.settings?.baseCurrency || 'CHF').toUpperCase();

    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setModalObj(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [setModalObj]);

    const toggleKeyVisibility = (k) => setVisibleKeys(prev => ({ ...prev, [k]: !prev[k] }));
    
    const [localSettings, setLocalSettings] = useState(() => {
        const initial = JSON.parse(JSON.stringify(data.settings || {}));
        
        if (!initial.homeCountry) initial.homeCountry = 'CH';
        if (!initial.userName) initial.userName = '';
        if (initial.address === undefined) initial.address = '';
        if (initial.zip === undefined) initial.zip = '';
        if (initial.city === undefined) initial.city = '';
        if (initial.employerName === undefined) initial.employerName = '';
        if (initial.customRedactionTerms === undefined) initial.customRedactionTerms = '';
        if (initial.birthDate === undefined) initial.birthDate = '';
        if (initial.formatLocale === undefined) initial.formatLocale = '';
        if (!initial.dateFormat) initial.dateFormat = 'auto';
        if (!initial.currencyFormat) initial.currencyFormat = 'auto';
        if (!initial.currencyDisplay) initial.currencyDisplay = 'auto';
        if (!initial.currencyPosition) initial.currencyPosition = 'auto';
        if (initial.currencyDecimals === undefined) initial.currencyDecimals = '2';
        if (!initial.eodhdPlan) initial.eodhdPlan = 'auto';
        if (!initial.pdfCompanyName) initial.pdfCompanyName = 'FINBUNDLE PRO';
        if (!initial.pdfSubtitle) initial.pdfSubtitle = 'ENTERPRISE ASSET MANAGEMENT & REPORTING';
        if (!initial.appProfile) initial.appProfile = 'pro_investor';
        if (!initial.profileOverrides || typeof initial.profileOverrides !== 'object') initial.profileOverrides = {};
        if (!initial.platformUiMode) initial.platformUiMode = 'auto';
        if (!initial.fontFamily) initial.fontFamily = 'auto';
        if (!initial.numericFontMode) initial.numericFontMode = 'unified';
        if (!initial.investorProfile || typeof initial.investorProfile !== 'object') {
            initial.investorProfile = {
                riskProfile: initial.tradingAgentDefaults?.riskProfile || 'balanced',
                horizonYears: 15,
                strategyFocus: 'balanced',
                targetCashPct: 10,
                rebalancingTolerancePct: 5,
                monthlySavingsTarget: '',
                esgPreference: 'neutral',
                experienceLevel: 'intermediate'
            };
        }
        if (!initial.saveMethod) initial.saveMethod = 'plaintext';
        if (initial.baseDirectoryName === undefined) initial.baseDirectoryName = '';
        if (!initial.defaultProjectFileName) initial.defaultProjectFileName = 'FinBundle_Projekt';
        if (initial.autoBackupOnSave === undefined) initial.autoBackupOnSave = true;
        if (!initial.maxBackupCount) initial.maxBackupCount = 10;
        if (!initial.employmentStatus) initial.employmentStatus = 'employed';
        if (initial.annualNetIncome === undefined) initial.annualNetIncome = '';
        if (initial.pillar3aMaxLimit === undefined) initial.pillar3aMaxLimit = '';
        if (!initial.reportStartMode) initial.reportStartMode = 'prev_year_start';
        if (initial.reportStartDate === undefined) initial.reportStartDate = '';

        if (!initial.bookingCategories) initial.bookingCategories = defaultBookingCategories;
        
        if (initial.aiEnabled === undefined) initial.aiEnabled = true;
        if (initial.tradingAgentEnabled === undefined) initial.tradingAgentEnabled = (initial.appProfile || 'pro_investor') === 'pro_investor';
        if (!initial.tradingAgentDefaults) {
            initial.tradingAgentDefaults = {
                mandate: 'optimize',
                riskProfile: 'balanced',
                maxFeeDragPct: 1.25,
                estvGuard: true
            };
        }
        
        if (!initial.aiApiKeys) {
            initial.aiApiKeys = {
                openai: '',
                anthropic: '',
                gemini: ''
            };
        }

        if (!initial.finApiKeys) {
            initial.finApiKeys = {
                alphavantage: '',
                eodhd: '',
                logodev: ''
            };
        } else if (initial.finApiKeys.logodev === undefined) {
            initial.finApiKeys.logodev = '';
        }
        if (initial.showAssetLogos === undefined) initial.showAssetLogos = true;
        if (initial.showMarketPulse === undefined) initial.showMarketPulse = true;
        if (!Array.isArray(initial.marketIndices) || initial.marketIndices.length === 0) {
            initial.marketIndices = DEFAULT_MARKET_INDICES_CFG.map(item => ({ ...item }));
        } else {
            initial.marketIndices = initial.marketIndices.map(item =>
                (item && String(item.ticker || '').trim().toUpperCase() === 'SMI.INDX')
                    ? { ...item, ticker: 'SSMI.INDX' }
                    : item
            );
        }

        if (!initial.aiModels) {
            initial.aiModels = [
                { id: 'qwen2.5-coder:14b', name: 'Qwen 2.5 Coder (14B)' },
                { id: 'llama3:latest', name: 'Llama 3 (8B)' }
            ];
        }

        if (!initial.assetClasses) {
            initial.assetClasses = [];
        }
        
        const systemClasses = [
            { id: 'cash', name: safeT('acCash', 'Bargeld / Konto'), description: safeT('descCash', 'Liquide Mittel und Girokonten') },
            { id: 'credit_card', name: safeT('acCreditCard', 'Kreditkarte'), description: safeT('descCreditCardLimit', 'Kartenausgaben werden als Verbindlichkeit gebucht und reduzieren das verfügbare Kartenlimit.') },
            { id: 'fund', name: safeT('acFund', 'Fonds / ETF'), description: safeT('descFund', 'Investmentfonds und passive ETFs') },
            { id: 'stock', name: safeT('acStock', 'Aktien'), description: safeT('descStock', 'Direktinvestitionen in Einzelaktien') },
            { id: 'crypto', name: safeT('acCrypto', 'Krypto'), description: safeT('descCrypto', 'Kryptowährungen wie BTC, ETH') },
            { id: 'realestate', name: safeT('acRealEstate', 'Immobilien'), description: safeT('descRealEstate', 'Liegenschaften, Haus, Wohnung') },
            { id: 'mortgage', name: safeT('acMortgage', 'Hypothek'), description: safeT('descMortgage', 'Hypothekarische Belastungen') },
            { id: 'pension_cash', name: safeT('acPensionCash', 'Pensionskasse'), description: safeT('descPensionCash', 'Berufliche Vorsorge (2. Säule) / Pensionsguthaben') },
            { id: 'pension_3a_cash', name: safeT('acPension3aCash', '3a Vorsorgekonto'), description: safeT('descPension3aCash', 'Säule 3a Sparkonto (Vorsorgeguthaben Cash)') },
            { id: 'pension_3a_fund', name: safeT('acPension3aFund', '3a Vorsorgefonds'), description: safeT('descPension3aFund', 'Säule 3a Wertschriftenlösung (Vorsorgeguthaben Fonds)') },
            { id: 'managed_fund', name: safeT('acManagedFund', 'Verwaltetes Vermögen'), description: safeT('descManagedFund', 'Robo-Advisor oder Fonds ohne Einzelkurse (z.B. TrueWealth)') },
            { id: 'pension_3a_managed', name: safeT('acPension3aManaged', '3a Verwaltetes Vermögen'), description: safeT('descPension3aManaged', 'Säule 3a Fondslösung über Gesamtwert (z.B. Viac, frankly)') }
        ];

        systemClasses.forEach(sysClass => {
            if (!initial.assetClasses.find(c => c.id === sysClass.id)) {
                initial.assetClasses.push(sysClass);
            }
        });
        
        return initial;
    });
    
    const categoriesKeys = Object.keys(localSettings.bookingCategories || {});
    const [selectedCatType, setSelectedCatType] = useState(categoriesKeys[0] || 'Einzahlung');
    const [newCatName, setNewCatName] = useState('');

    const [newAiModelId, setNewAiModelId] = useState('');
    const [newAiModelName, setNewAiModelName] = useState('');

    const [newAssetName, setNewAssetName] = useState('');
    const [newAssetDesc, setNewAssetDesc] = useState('');
    const [newIndexLabel, setNewIndexLabel] = useState('');
    const [newIndexTicker, setNewIndexTicker] = useState('');
    const [newIndexRegion, setNewIndexRegion] = useState('');

    // Basisverzeichnis & lokales Backup-Archiv State (RC15)
    const [baseDirStatus, setBaseDirStatus] = useState(() => ({
        supported: Boolean(ProjectStorageEngine?.supportsDirectoryPicker?.()),
        connected: false,
        name: localSettings.baseDirectoryName || ''
    }));
    const [localBackups, setLocalBackups] = useState([]);

    const refreshStorageInfo = async () => {
        if (!ProjectStorageEngine) return;
        try {
            const h = await ProjectStorageEngine.getSavedBaseDirHandle();
            setBaseDirStatus({
                supported: Boolean(ProjectStorageEngine.supportsDirectoryPicker()),
                connected: Boolean(h && h.name),
                name: h?.name || ''
            });
            const list = await ProjectStorageEngine.listLocalBackups();
            setLocalBackups(Array.isArray(list) ? list : []);
        } catch (e) {}
    };

    useEffect(() => {
        refreshStorageInfo();
    }, []);

    const handlePickBaseDir = async () => {
        if (!ProjectStorageEngine?.pickBaseDirectory) return;
        const res = await ProjectStorageEngine.pickBaseDirectory();
        if (res.ok) {
            setBaseDirStatus({ supported: true, connected: true, name: res.name });
            setLocalSettings(prev => ({ ...prev, baseDirectoryName: res.name }));
            if (showToast) showToast(`${safeT('msgBaseDirSelected', 'Basisverzeichnis gesetzt')}: ${res.name}`, 'success');
        } else if (!res.aborted && showToast) {
            showToast(safeT('msgBaseDirSelectFailed', 'Basisverzeichnis konnte nicht verknüpft werden.'), 'warning');
        }
    };

    const handleTestBaseDir = async () => {
        if (!ProjectStorageEngine) return;
        const h = await ProjectStorageEngine.getSavedBaseDirHandle();
        const chk = await ProjectStorageEngine.verifyDirectoryAccessible(h, true);
        if (chk.ok) {
            if (showToast) showToast(`${safeT('msgBaseDirOk', 'Basisverzeichnis erreichbar & schreibbar')}: ${chk.name}`, 'success');
        } else {
            if (showToast) showToast(safeT('msgBaseDirFallback', 'Basisverzeichnis nicht erreichbar – weiche auf Standardverzeichnis aus.'), 'warning');
        }
    };

    const handleClearBaseDir = async () => {
        if (!ProjectStorageEngine?.clearBaseDirHandle) return;
        await ProjectStorageEngine.clearBaseDirHandle();
        setBaseDirStatus(prev => ({ ...prev, connected: false, name: '' }));
        setLocalSettings(prev => ({ ...prev, baseDirectoryName: '' }));
        if (showToast) showToast(safeT('msgBaseDirCleared', 'Basisverzeichnis zurückgesetzt (Standardverzeichnis aktiv).'), 'info');
    };

    const handleDownloadLocalBackup = async (id) => {
        if (!ProjectStorageEngine?.downloadLocalBackup) return;
        const ok = await ProjectStorageEngine.downloadLocalBackup(id);
        if (ok && showToast) showToast(safeT('msgBackupDownloaded', 'Backup heruntergeladen.'), 'success');
    };

    const handleDeleteLocalBackup = async (id) => {
        if (!ProjectStorageEngine?.deleteLocalBackup) return;
        await ProjectStorageEngine.deleteLocalBackup(id);
        refreshStorageInfo();
    };

    const handleClearAllLocalBackups = async () => {
        if (!ProjectStorageEngine?.clearLocalBackups) return;
        await ProjectStorageEngine.clearLocalBackups();
        refreshStorageInfo();
        if (showToast) showToast(safeT('msgBackupsCleared', 'Lokales Backup-Archiv geleert.'), 'info');
    };

    const updateMarketIndexField = (idxPos, field, value) => {
        setLocalSettings(prev => ({
            ...prev,
            marketIndices: (prev.marketIndices || []).map((item, i) => i === idxPos ? { ...item, [field]: value } : item)
        }));
    };
    const moveMarketIndex = (idxPos, dir) => {
        setLocalSettings(prev => {
            const list = [...(prev.marketIndices || [])];
            const target = idxPos + dir;
            if (target < 0 || target >= list.length) return prev;
            const tmp = list[idxPos];
            list[idxPos] = list[target];
            list[target] = tmp;
            return { ...prev, marketIndices: list };
        });
    };
    const removeMarketIndex = (idxPos) => {
        setLocalSettings(prev => ({
            ...prev,
            marketIndices: (prev.marketIndices || []).filter((_, i) => i !== idxPos)
        }));
    };
    const addMarketIndex = () => {
        const cleanTicker = newIndexTicker.trim().toUpperCase();
        if (!cleanTicker) return;
        const cleanLabel = newIndexLabel.trim() || cleanTicker.split('.')[0];
        const cleanRegion = newIndexRegion.trim().toUpperCase();
        setLocalSettings(prev => ({
            ...prev,
            marketIndices: [
                ...(prev.marketIndices || []),
                { id: `idx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, label: cleanLabel, ticker: cleanTicker, region: cleanRegion }
            ]
        }));
        setNewIndexLabel('');
        setNewIndexTicker('');
        setNewIndexRegion('');
    };

    const addCategory = () => {
        if(!newCatName.trim()) return;
        const updatedCats = JSON.parse(JSON.stringify(localSettings.bookingCategories || {}));
        if(!updatedCats[selectedCatType]) updatedCats[selectedCatType] = [];
        if(!updatedCats[selectedCatType].includes(newCatName.trim())) {
            updatedCats[selectedCatType].push(newCatName.trim());
        }
        setLocalSettings({...localSettings, bookingCategories: updatedCats}); 
        setNewCatName('');
    };

    const handleSaveSettings = () => { 
        let finalSettings = JSON.parse(JSON.stringify(localSettings));

        if (newCatName.trim()) {
            if (!finalSettings.bookingCategories[selectedCatType]) finalSettings.bookingCategories[selectedCatType] = [];
            if (!finalSettings.bookingCategories[selectedCatType].includes(newCatName.trim())) {
                finalSettings.bookingCategories[selectedCatType].push(newCatName.trim());
            }
        }

        if (newAiModelId.trim()) {
            finalSettings.aiModels = [...finalSettings.aiModels, { 
                id: newAiModelId.trim(), 
                name: newAiModelName.trim() || newAiModelId.trim() 
            }];
        }

        if (newAssetName.trim()) {
            const generatedId = newAssetName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
            if (!finalSettings.assetClasses.find(a => a.id === generatedId)) {
                finalSettings.assetClasses = [...finalSettings.assetClasses, {
                    id: generatedId,
                    name: newAssetName.trim(),
                    description: newAssetDesc.trim()
                }];
            }
        }

        if (newIndexTicker.trim()) {
            const ct = newIndexTicker.trim().toUpperCase();
            finalSettings.marketIndices = [
                ...(finalSettings.marketIndices || []),
                { id: `idx_${Date.now()}`, label: newIndexLabel.trim() || ct.split('.')[0], ticker: ct, region: newIndexRegion.trim().toUpperCase() }
            ];
        }
        finalSettings.marketIndices = (finalSettings.marketIndices || []).filter(i => i && i.ticker && String(i.ticker).trim());

        const nextBaseCur = String(finalSettings.baseCurrency || 'CHF').toUpperCase();
        const baseChanged = nextBaseCur !== originalBaseCurrency;
        let migratedBanks = null;

        if (baseChanged) {
            finalSettings.fxSparklinePair = null;
            try { localStorage.setItem('finbundle_menubar_fx_pair', 'AUTO'); } catch (e) {}

            if (Array.isArray(data?.banks) && data.banks.length > 0) {
                const crossOldToNew = estimateCrossFxRate(originalBaseCurrency, nextBaseCur);
                const migrateNodes = (nodes) => (nodes || []).map(n => {
                    if (!n) return n;
                    let copy = { ...n };
                    if (copy.type === 'asset') {
                        const nodeCur = String(copy.currency || originalBaseCurrency).toUpperCase();
                        if (nodeCur === originalBaseCurrency) {
                            if (currencyMigrationMode === 'convert_same_base') {
                                copy.currency = nextBaseCur;
                                copy.exchangeRate = 1;
                                if (Array.isArray(copy.bookings)) {
                                    copy.bookings = copy.bookings.map(b => (b ? { ...b, bookingExchangeRate: 1 } : b));
                                }
                                if (Array.isArray(copy.balances)) {
                                    copy.balances = copy.balances.map(b => (b && b.bookingExchangeRate ? { ...b, bookingExchangeRate: 1 } : b));
                                }
                            } else {
                                copy.currency = originalBaseCurrency;
                                copy.exchangeRate = crossOldToNew;
                            }
                        } else if (nodeCur === nextBaseCur) {
                            copy.exchangeRate = 1;
                            if (Array.isArray(copy.bookings)) {
                                copy.bookings = copy.bookings.map(b => (b ? { ...b, bookingExchangeRate: 1 } : b));
                            }
                            if (Array.isArray(copy.balances)) {
                                copy.balances = copy.balances.map(b => (b && b.bookingExchangeRate ? { ...b, bookingExchangeRate: 1 } : b));
                            }
                        } else {
                            copy.exchangeRate = estimateCrossFxRate(nodeCur, nextBaseCur);
                        }
                    }
                    if (Array.isArray(copy.children)) {
                        copy.children = migrateNodes(copy.children);
                    }
                    return copy;
                });
                migratedBanks = migrateNodes(data.banks);
            }
        }

        try {
            if (finalSettings.tradingAgentDisclaimerAcceptedAt) {
                localStorage.setItem('finbundle_ta_disclaimer_accepted', '1');
            } else if (finalSettings.tradingAgentDisclaimerAcceptedAt === null) {
                localStorage.removeItem('finbundle_ta_disclaimer_accepted');
            }
        } catch (e) {}
        updateTreeData(migratedBanks ? { settings: finalSettings, banks: migratedBanks } : { settings: finalSettings });
        setModalObj(null);
        showToast(
            baseChanged
                ? `${safeT('msgSettingsSaved', 'Einstellungen erfolgreich gespeichert.')} (${originalBaseCurrency} → ${nextBaseCur})`
                : safeT('msgSettingsSaved', 'Einstellungen erfolgreich gespeichert.'),
            "success"
        );
    };
    
    const removeCategory = (cat) => {
        const updatedCats = {...localSettings.bookingCategories};
        updatedCats[selectedCatType] = updatedCats[selectedCatType].filter(c => c !== cat);
        setLocalSettings({...localSettings, bookingCategories: updatedCats});
    };

    const addAiModel = () => {
        if (!newAiModelId.trim()) return;
        const newModels = [...localSettings.aiModels, { 
            id: newAiModelId.trim(), 
            name: newAiModelName.trim() || newAiModelId.trim() 
        }];
        setLocalSettings({ ...localSettings, aiModels: newModels });
        setNewAiModelId('');
        setNewAiModelName('');
    };

    const removeAiModel = (idToRemove) => {
        const newModels = localSettings.aiModels.filter(m => m.id !== idToRemove);
        setLocalSettings({ ...localSettings, aiModels: newModels });
    };

    const updateAssetDesc = (id, newDesc) => {
        const updatedClasses = localSettings.assetClasses.map(a => 
            a.id === id ? { ...a, description: newDesc } : a
        );
        setLocalSettings({ ...localSettings, assetClasses: updatedClasses });
    };

    const addAssetClass = () => {
        if (!newAssetName.trim()) return;
        const generatedId = newAssetName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
        
        if (localSettings.assetClasses.find(a => a.id === generatedId)) {
            showToast(safeT('msgAssetExists', 'Asset-Klasse existiert bereits'), 'error');
            return;
        }

        const newClasses = [...localSettings.assetClasses, {
            id: generatedId,
            name: newAssetName.trim(),
            description: newAssetDesc.trim()
        }];
        setLocalSettings({ ...localSettings, assetClasses: newClasses });
        setNewAssetName('');
        setNewAssetDesc('');
    };

    const updateApiKey = (provider, value) => {
        setLocalSettings({
            ...localSettings,
            aiApiKeys: {
                ...localSettings.aiApiKeys,
                [provider]: value
            }
        });
    };

    const updateFinApiKey = (provider, value) => {
        setLocalSettings({
            ...localSettings,
            finApiKeys: {
                ...localSettings.finApiKeys,
                [provider]: value
            }
        });
    };

    const getTranslatedAsset = (asset) => {
        const titleMap = {
            'cash': 'acCash', 'credit_card': 'acCreditCard', 'fund': 'acFund', 'stock': 'acStock', 'crypto': 'acCrypto',
            'realestate': 'acRealEstate', 'mortgage': 'acMortgage', 
            'pension_cash': 'acPensionCash', 'pension_3a_cash': 'acPension3aCash', 'pension_3a_fund': 'acPension3aFund',
            'managed_fund': 'acManagedFund', 'pension_3a_managed': 'acPension3aManaged'
        };
        const baseName = titleMap[asset.id] ? safeT(titleMap[asset.id], asset.name) : asset.name;
        const hc = localSettings.homeCountry || 'CH';
        if (hc !== 'CH' && JurisdictionRegistry?.getAssetClassLabel) {
            const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || localSettings.language || 'de';
            return JurisdictionRegistry.getAssetClassLabel(hc, asset.id, uiLang, baseName);
        }
        return baseName;
    };

    const navTabs = [
        { id: 'profile', label: safeT('tabProfileDesign', 'Profil & Design'), icon: 'SlidersHorizontal' },
        { id: 'user', label: safeT('tabUser', 'Benutzer & PDF'), icon: 'User' },
        { id: 'general', label: safeT('tabGeneral', 'Allgemein & Sicherheit'), icon: 'Sliders' },
        { id: 'ai', label: safeT('tabAI', 'KI-Assistent'), icon: 'Cpu' },
        { id: 'categories', label: safeT('tabCategories', 'Kategorien'), icon: 'List' },
        { id: 'assets', label: safeT('tabAssets', 'Asset-Klassen'), icon: 'Layers' }
    ];

    const renderSecretField = (fieldKey, value, onChangeFn, placeholder, compact = false) => {
        const isShown = Boolean(visibleKeys[fieldKey]);
        return (
            <div className="relative max-w-lg">
                <input
                    type={isShown ? 'text' : 'password'}
                    value={value}
                    onChange={onChangeFn}
                    placeholder={placeholder}
                    className={`w-full ${compact ? 'p-2 pr-9 text-xs' : 'p-2.5 pr-10 text-sm'} border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 font-mono text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500`}
                />
                <button
                    type="button"
                    onClick={() => toggleKeyVisibility(fieldKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                    title={isShown ? 'Hide' : 'Show'}
                >
                    <Icon name={isShown ? 'EyeOff' : 'Eye'} size={15} />
                </button>
            </div>
        );
    };

    const isAndroidSheet = Boolean(
        typeof window !== 'undefined' &&
        (activePlatform?.useMobileShell || activePlatform?.isAndroid || window.__finbundleActivePlatform?.useMobileShell || window.innerWidth < 768)
    );

    const modalNode = (
        <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center z-[205] p-2 sm:p-4 animate-fade-in"
            onClick={() => setModalObj(null)}
        >
            <div
                data-android-sheet={isAndroidSheet ? 'true' : undefined}
                className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[96vw] lg:max-w-5xl border border-slate-200 dark:border-slate-700/90 overflow-hidden flex flex-col h-[90vh] max-h-[92vh]"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-slate-800 bg-gray-50/95 dark:bg-slate-900 shrink-0 gap-2.5">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <Icon name="Settings" size={18} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h3 className="font-extrabold text-sm sm:text-lg tracking-tight text-slate-900 dark:text-white leading-none truncate">
                                    {safeT('fileSettings', 'Einstellungen')}
                                </h3>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shrink-0">
                                    RC17
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                FinBundle PRO • {navTabs.find(nt => nt.id === activeTab)?.label}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setModalObj(null)}
                        className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        title={safeT('btnClose', 'Schliessen')}
                    >
                        <Icon name="X" size={15} />
                    </button>
                </div>

                <div className={`${isAndroidSheet ? 'flex' : 'flex lg:hidden'} border-b border-gray-200 dark:border-slate-800 px-3 py-2 gap-1.5 bg-gray-50/70 dark:bg-slate-800/50 shrink-0 overflow-x-auto no-scrollbar`}>
                    {navTabs.map(nt => (
                        <button
                            key={nt.id}
                            type="button"
                            onClick={() => setActiveTab(nt.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 border ${
                                activeTab === nt.id
                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-slate-700'
                            }`}
                        >
                            <Icon name={nt.icon} size={13} className={activeTab === nt.id ? 'text-white' : ''} />
                            <span>{nt.label}</span>
                        </button>
                    ))}
                </div>

                {/* Hauptbereich: Linke Icon-Sidebar (Desktop) + Scrollbarer Inhalt */}
                <div className="flex flex-1 min-h-0 overflow-hidden">
                    <aside className={`${isAndroidSheet ? 'hidden' : 'hidden lg:flex'} flex-col w-56 shrink-0 border-r border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-950/40 p-3 space-y-1`}>
                        {navTabs.map(nt => {
                            const isAct = activeTab === nt.id;
                            return (
                                <button
                                    key={nt.id}
                                    type="button"
                                    onClick={() => setActiveTab(nt.id)}
                                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-all cursor-pointer ${
                                        isAct
                                            ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                                            : 'text-slate-600 dark:text-slate-400 hover:bg-gray-200/60 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${isAct ? 'bg-white/20 text-white' : 'bg-gray-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                                        <Icon name={nt.icon} size={13} />
                                    </div>
                                    <span className="truncate">{nt.label}</span>
                                </button>
                            );
                        })}
                        <div className="mt-auto pt-3 border-t border-gray-200/80 dark:border-slate-800 px-2 text-[10px] text-gray-400 space-y-1">
                            <div className="font-mono font-bold text-slate-500 dark:text-slate-400">
                                {localSettings.homeCountry || 'CH'} • {localSettings.baseCurrency || 'CHF'}
                            </div>
                            <div>Local-First • AES-256</div>
                        </div>
                    </aside>

                    <div className="p-5 sm:p-6 flex-1 overflow-y-auto finspa-scrollbar bg-white dark:bg-slate-900">
                    
                    {activeTab === 'profile' && (() => {
                        const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || localSettings.language || 'de';
                        const profilesMeta = ProfileRegistry?.getAllProfilesMeta ? ProfileRegistry.getAllProfilesMeta(uiLang) : [];
                        const selectedId = localSettings.appProfile || 'pro_investor';
                        const previewResolved = ProfileRegistry?.resolveEffectiveProfile
                            ? ProfileRegistry.resolveEffectiveProfile(localSettings)
                            : null;
                        const inv = localSettings.investorProfile || {};
                        const overrideCount = Object.keys(localSettings.profileOverrides || {}).length;

                        const handleSelectProfile = (nextId) => {
                            if (ProfileRegistry?.buildProfileSettingsPatch) {
                                const patched = ProfileRegistry.buildProfileSettingsPatch(localSettings, nextId);
                                setLocalSettings(patched);
                            } else {
                                setLocalSettings({ ...localSettings, appProfile: nextId, profileOverrides: {} });
                            }
                        };

                        const toggleModuleOverride = (featKey) => {
                            const currentVal = previewResolved?.features?.[featKey] !== false;
                            const nextVal = !currentVal;
                            const nextOverrides = { ...(localSettings.profileOverrides || {}), [featKey]: nextVal };
                            const nextState = { ...localSettings, profileOverrides: nextOverrides };
                            if (featKey === 'aiCopilot') nextState.aiEnabled = nextVal;
                            if (featKey === 'marketPulse') nextState.showMarketPulse = nextVal;
                            if (featKey === 'assetLogos') nextState.showAssetLogos = nextVal;
                            if (featKey === 'tradingAgent') nextState.tradingAgentEnabled = nextVal;
                            setLocalSettings(nextState);
                        };

                        const updateInvestorField = (field, value) => {
                            const nextInv = { ...(localSettings.investorProfile || {}), [field]: value };
                            const nextState = { ...localSettings, investorProfile: nextInv };
                            if (field === 'riskProfile') {
                                nextState.tradingAgentDefaults = {
                                    ...(localSettings.tradingAgentDefaults || {}),
                                    riskProfile: value
                                };
                            }
                            setLocalSettings(nextState);
                        };

                        const colorStyles = {
                            emerald: {
                                activeBorder: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20',
                                badge: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300',
                                iconBg: 'bg-emerald-600 text-white'
                            },
                            indigo: {
                                activeBorder: 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20',
                                badge: 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300',
                                iconBg: 'bg-indigo-600 text-white'
                            },
                            blue: {
                                activeBorder: 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20',
                                badge: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300',
                                iconBg: 'bg-blue-600 text-white'
                            }
                        };

                        const moduleToggles = [
                            { key: 'aiCopilot', icon: 'Cpu', label: safeT('modAiCopilot', 'KI-Copilot & Sprache') },
                            { key: 'aiPdfScanner', icon: 'Scan', label: safeT('modPdfScanner', 'PDF- & Bild-Scanner') },
                            { key: 'marketPulse', icon: 'Globe', label: safeT('modMarketPulse', 'Markt-Puls (Indizes)') },
                            { key: 'runningBar', icon: 'Activity', label: safeT('modRunningBar', 'Börsen-Laufband') },
                            { key: 'liveEditor', icon: 'Cloud', label: safeT('modLiveEditor', 'API LiveEditor & Kurse') },
                            { key: 'tradingAgent', icon: 'TrendingUp', label: safeT('modTradingAgent', 'Trading Agent (KI)') },
                            { key: 'pension3a', icon: 'Lock', label: safeT('modPensionTax', 'Vorsorge & Steuern') },
                            { key: 'assetLogos', icon: 'Image', label: safeT('modAssetLogos', 'Firmen- & Banklogos') }
                        ];

                        return (
                            <div className="space-y-6">
                                {/* Info-Banner + Assistent-Button */}
                                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200/80 dark:border-blue-800/60 text-blue-900 dark:text-blue-200 p-3.5 rounded-xl text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-2.5 min-w-0">
                                        <Icon name="SlidersHorizontal" size={16} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                                        <div>
                                            <div className="font-bold text-xs sm:text-sm">
                                                {safeT('settingsProfileHeader', 'Nutzungsprofil & dynamisches Design-Skript')}
                                            </div>
                                            <p className="mt-0.5 opacity-90 leading-relaxed">
                                                {safeT('settingsProfileDesc', 'Wähle das passende Profil für deinen Alltag. Das zugehörige Design-Skript wird dynamisch zur Laufzeit geladen und passt Oberfläche, Menüs und Android-Bedienung sofort an – deine Projekt- und Buchungsdaten bleiben beim Wechsel immer zu 100 % erhalten.')}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setModalObj({ type: 'onboarding' })}
                                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center shadow-xs transition-colors"
                                    >
                                        <Icon name="Sparkles" size={13} />
                                        <span>{safeT('btnLaunchOnboarding', 'Assistent starten')}</span>
                                    </button>
                                </div>

                                {/* 3 Profil-Karten */}
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                                    {profilesMeta.map(prof => {
                                        const isSel = selectedId === prof.id;
                                        const cs = colorStyles[prof.color] || colorStyles.blue;
                                        return (
                                            <div
                                                key={prof.id}
                                                onClick={() => handleSelectProfile(prof.id)}
                                                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-2.5 ${
                                                    isSel
                                                        ? cs.activeBorder
                                                        : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:border-gray-300 dark:hover:border-slate-600'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${isSel ? cs.iconBg : 'bg-gray-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                                                            <Icon name={prof.icon} size={16} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white leading-tight">
                                                                {prof.name}
                                                            </div>
                                                            <div className="font-mono text-[10px] text-slate-400 truncate mt-0.5">
                                                                {prof.scriptName}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {isSel && (
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${cs.badge}`}>
                                                            {safeT('badgeActive', 'Aktiv')}
                                                        </span>
                                                    )}
                                                </div>

                                                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                                                    {prof.tagline}
                                                </p>

                                                <ul className="space-y-1 mt-auto pt-2 border-t border-gray-200/70 dark:border-slate-800">
                                                    {(prof.highlights || []).map((hl, idx) => (
                                                        <li key={idx} className="text-[11px] text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                            <Icon name="Check" size={11} className="text-emerald-500 shrink-0" />
                                                            <span className="truncate">{hl}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Aktives Design-Skript Status & Modul-Feinjustierung */}
                                <div className="bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                <Icon name="Layers" size={13} className="text-blue-500" />
                                                <span>{safeT('settingsModuleOverridesTitle', 'Optionale Modul-Feinjustierung')}</span>
                                            </h4>
                                            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                                {safeT('settingsActiveDesignScript', 'Aktives Design-Skript')}: <code className="font-mono font-bold text-blue-600 dark:text-blue-400">{previewResolved?.scriptName || 'design_pro.js'}</code> • {safeT('labelLayoutDensity', 'Dichte')}: <span className="font-mono font-bold">{previewResolved?.density || 'compact'}</span>
                                            </p>
                                        </div>
                                        {overrideCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => handleSelectProfile(selectedId)}
                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 cursor-pointer flex items-center gap-1"
                                            >
                                                <Icon name="RotateCcw" size={11} />
                                                <span>{safeT('btnResetProfileDefaults', 'Profil-Standard')}</span>
                                            </button>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                        {moduleToggles.map(mt => {
                                            const enabled = previewResolved?.features?.[mt.key] !== false;
                                            return (
                                                <label
                                                    key={mt.key}
                                                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                                                        enabled
                                                            ? 'bg-white dark:bg-slate-900 border-blue-200 dark:border-blue-800/70 text-slate-800 dark:text-slate-100'
                                                            : 'bg-gray-100/70 dark:bg-slate-900/40 border-gray-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={enabled}
                                                        onChange={() => toggleModuleOverride(mt.key)}
                                                        className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer shrink-0"
                                                    />
                                                    <Icon name={mt.icon} size={13} className={enabled ? 'text-blue-500 shrink-0' : 'text-slate-400 shrink-0'} />
                                                    <span className="truncate">{mt.label}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Betriebssystem & Darstellungsmodus (RC16 Welle 3 OS-Switcher) */}
                                {(() => {
                                    const currentUiMode = localSettings.platformUiMode || 'auto';
                                    const previewPlatform = PlatformRegistry?.resolveEffectivePlatform
                                        ? PlatformRegistry.resolveEffectivePlatform(localSettings)
                                        : (activePlatform || { os: 'web', formFactor: 'desktop', scriptName: 'platform_web.js', navigationMode: 'desktop_tree', preferTileHub: false });
                                    const osMeta = PlatformRegistry?.getOsDisplayMeta
                                        ? PlatformRegistry.getOsDisplayMeta(previewPlatform.os, uiLang)
                                        : { id: previewPlatform.os || 'web', icon: 'Monitor', name: previewPlatform.os || 'Web' };
                                    const formLabel = PlatformRegistry?.getFormFactorLabel
                                        ? PlatformRegistry.getFormFactorLabel(previewPlatform.formFactor, uiLang)
                                        : (previewPlatform.formFactor || 'Desktop');
                                    const uiModes = PlatformRegistry?.PLATFORM_UI_MODES || [
                                        { id: 'auto', icon: 'Sparkles', titleKey: 'platformModeAutoTitle', descKey: 'platformModeAutoDesc', fallbackTitle: { de: 'Automatisch (OS-Erkennung)' }, fallbackDesc: { de: 'Android nutzt Kachel-Hub; Desktop nutzt Menüleiste & Strukturbaum.' } },
                                        { id: 'tiles', icon: 'LayoutGrid', titleKey: 'platformModeTilesTitle', descKey: 'platformModeTilesDesc', fallbackTitle: { de: 'Touch & Kacheln' }, fallbackDesc: { de: 'Konsequente Konten-Kachel-Übersicht mit + Schnellbuchung.' } },
                                        { id: 'desktop', icon: 'Monitor', titleKey: 'platformModeDesktopTitle', descKey: 'platformModeDesktopDesc', fallbackTitle: { de: 'Klassischer Desktop' }, fallbackDesc: { de: 'Menüleiste, angedockter Strukturbaum und Tabellenansicht.' } }
                                    ];

                                    return (
                                        <div className="bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-2xl p-4 space-y-3.5">
                                            <div className="flex flex-wrap items-start justify-between gap-2.5">
                                                <div>
                                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                        <Icon name={osMeta.icon || 'Monitor'} size={14} className="text-indigo-500" />
                                                        <span>{safeT('settingsPlatformModeTitle', 'Betriebssystem & Darstellungsmodus (OS-Switcher)')}</span>
                                                    </h4>
                                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                                                        {safeT('settingsPlatformModeDesc', 'Steuert, ob FinBundle automatisch nach Betriebssystem (Android, Windows, macOS, Linux) umschaltet oder dauerhaft im Touch-Kachel- bzw. klassischen Desktop-Modus startet.')}
                                                    </p>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-1.5 text-[10px] shrink-0">
                                                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 font-black">
                                                        {osMeta.name} • {formLabel}
                                                    </span>
                                                    <code className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 font-mono text-slate-600 dark:text-slate-300">
                                                        {previewPlatform.scriptName || 'platform_web.js'}
                                                    </code>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                                {uiModes.map(mode => {
                                                    const isSelected = currentUiMode === mode.id;
                                                    const modeTitle = safeT(mode.titleKey, mode.fallbackTitle?.[uiLang] || mode.fallbackTitle?.de || mode.id);
                                                    const modeDesc = safeT(mode.descKey, mode.fallbackDesc?.[uiLang] || mode.fallbackDesc?.de || '');
                                                    return (
                                                        <button
                                                            key={mode.id}
                                                            type="button"
                                                            onClick={() => setLocalSettings({ ...localSettings, platformUiMode: mode.id })}
                                                            className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col gap-1.5 ${
                                                                isSelected
                                                                    ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/35 ring-2 ring-indigo-500/15'
                                                                    : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:border-indigo-300 dark:hover:border-slate-600'
                                                            }`}
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <div className="flex items-center gap-2 min-w-0">
                                                                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                                        isSelected
                                                                            ? 'bg-indigo-600 text-white shadow-xs'
                                                                            : 'bg-gray-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                                                    }`}>
                                                                        <Icon name={mode.icon} size={14} />
                                                                    </div>
                                                                    <span className="font-black text-xs text-slate-900 dark:text-white leading-tight">
                                                                        {modeTitle}
                                                                    </span>
                                                                </div>
                                                                {isSelected && (
                                                                    <Icon name="CheckCircle" size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                                                                )}
                                                            </div>
                                                            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                                                                {modeDesc}
                                                            </p>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {/* Einheitliche App-Schriftart & Zahlen-Typografie (gilt app-weit inkl. Budget & Reports) */}
                                            <div className="pt-3 border-t border-gray-200 dark:border-slate-700/80 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                                                <div className="md:col-span-5">
                                                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                                        {safeT('settingsFontFamilyLabel', 'Einheitliche App-Schriftart')}
                                                    </label>
                                                    <select
                                                        value={localSettings.fontFamily || 'auto'}
                                                        onChange={e => setLocalSettings({ ...localSettings, fontFamily: e.target.value })}
                                                        className="w-full p-2.5 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                                    >
                                                        {(PlatformRegistry?.FONT_PRESETS || [
                                                            { id: 'auto', labelKey: 'fontPresetAuto', fallbackLabel: { de: 'System-Standard (OS-optimiert)' } },
                                                            { id: 'clean_sans', labelKey: 'fontPresetCleanSans', fallbackLabel: { de: 'Modern Fintech (Inter / Segoe UI / SF Pro)' } },
                                                            { id: 'swiss_neo', labelKey: 'fontPresetSwissNeo', fallbackLabel: { de: 'Schweizer Präzision (Helvetica Neue / Arial)' } },
                                                            { id: 'roboto', labelKey: 'fontPresetRoboto', fallbackLabel: { de: 'Android Material (Roboto / Noto Sans)' } },
                                                            { id: 'humanist', labelKey: 'fontPresetHumanist', fallbackLabel: { de: 'Klare Lesbarkeit (Verdana / Tahoma)' } }
                                                        ]).map(fp => (
                                                            <option key={fp.id} value={fp.id}>
                                                                {safeT(fp.labelKey, fp.fallbackLabel?.[uiLang] || fp.fallbackLabel?.de || fp.id)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>

                                                <div className="md:col-span-4">
                                                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                                        {safeT('settingsNumericFontLabel', 'Zahlen-Darstellung (Beträge)')}
                                                    </label>
                                                    <select
                                                        value={localSettings.numericFontMode || 'unified'}
                                                        onChange={e => setLocalSettings({ ...localSettings, numericFontMode: e.target.value })}
                                                        className="w-full p-2.5 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                                    >
                                                        <option value="unified">{safeT('numericFontUnified', 'Einheitlich wie App-Schrift (Tabellenziffern)')}</option>
                                                        <option value="mono">{safeT('numericFontMono', 'Klassisch Monospace (Festbreitenschrift)')}</option>
                                                    </select>
                                                </div>

                                                <div
                                                    className="md:col-span-3 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 flex flex-col justify-center"
                                                    style={{ fontFamily: previewPlatform.resolvedFontStack }}
                                                >
                                                    <span className="text-[9px] uppercase font-bold text-slate-400 leading-none">
                                                        {safeT('settingsFontPreviewLabel', 'Vorschau')}
                                                    </span>
                                                    <div className="flex items-baseline justify-between gap-2 mt-1">
                                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                                                            {safeT('menuBudget', 'Budget')}
                                                        </span>
                                                        <span
                                                            className="text-xs font-black text-indigo-600 dark:text-indigo-400 tabular-nums shrink-0"
                                                            style={{
                                                                fontFamily: (localSettings.numericFontMode || 'unified') === 'mono'
                                                                    ? 'ui-monospace, Consolas, monospace'
                                                                    : previewPlatform.resolvedFontStack
                                                            }}
                                                        >
                                                            {"Fr. 470'242.52"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 pt-0.5">
                                                <Icon name="Info" size={12} className="text-indigo-500 shrink-0" />
                                                <span>
                                                    {safeT('settingsPlatformPreviewHint', 'Tipp für Tests im Browser: Mit ?os=android, ?os=macos, ?os=windows oder ?os=linux in der URL lässt sich jedes Betriebssystem direkt simulieren.')}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Persönliches Anlageprofil (für PRO / Vorsorge / Trading Agent) */}
                                <div className="border-t border-gray-200 dark:border-slate-700 pt-5 space-y-4">
                                    <div>
                                        <h4 className="font-bold text-xs text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
                                            <Icon name="Target" size={14} />
                                            <span>{safeT('settingsInvestorProfileTitle', 'Persönliches Anlageprofil (Börse, FIRE & Trading Agent)')}</span>
                                        </h4>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            {safeT('settingsInvestorProfileDesc', 'Definiere Risikobereitschaft, Anlagehorizont, Strategie-Fokus und Ziel-Cash-Quote. Diese Parameter fliessen lokal in Analysen, den Trading Agent und das Rebalancing ein.')}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                                {safeT('labelRiskProfile', 'Risikoprofil')}
                                            </label>
                                            <select
                                                value={inv.riskProfile || 'balanced'}
                                                onChange={e => updateInvestorField('riskProfile', e.target.value)}
                                                className="w-full p-2.5 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                                            >
                                                <option value="conservative">{safeT('riskConservative', 'Konservativ (Kapitalerhalt)')}</option>
                                                <option value="balanced">{safeT('riskBalanced', 'Ausgewogen (Balanced)')}</option>
                                                <option value="growth">{safeT('riskGrowth', 'Wachstum (Aktienfokus)')}</option>
                                                <option value="aggressive">{safeT('riskAggressive', 'Offensiv (Hohe Rendite)')}</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                                {safeT('labelStrategyFocus', 'Strategie-Fokus')}
                                            </label>
                                            <select
                                                value={inv.strategyFocus || 'balanced'}
                                                onChange={e => updateInvestorField('strategyFocus', e.target.value)}
                                                className="w-full p-2.5 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                                            >
                                                <option value="dividend">{safeT('stratDividend', 'Dividenden & Passiver Cashflow')}</option>
                                                <option value="balanced">{safeT('stratBalanced', 'Ausgewogen (Core-Satellite)')}</option>
                                                <option value="growth">{safeT('stratGrowth', 'Langfristiges Wachstum (ETF / Tech)')}</option>
                                                <option value="preservation">{safeT('stratPreservation', 'Vermögenserhalt & Liquidität')}</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                                {safeT('labelInvestmentHorizon', 'Anlagehorizont')}
                                            </label>
                                            <select
                                                value={Number(inv.horizonYears) || 15}
                                                onChange={e => updateInvestorField('horizonYears', Number(e.target.value))}
                                                className="w-full p-2.5 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                                            >
                                                <option value={3}>{safeT('horizonShort', 'Kurzfristig (1–3 Jahre)')}</option>
                                                <option value={7}>{safeT('horizonMedium', 'Mittelfristig (4–8 Jahre)')}</option>
                                                <option value={15}>{safeT('horizonLong', 'Langfristig (10–20 Jahre)')}</option>
                                                <option value={25}>{safeT('horizonVeryLong', 'Sehr langfristig (20+ Jahre / Vorsorge)')}</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                                {safeT('labelTargetCashPct', 'Ziel-Cash-Quote (%)')}
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                step="1"
                                                value={inv.targetCashPct ?? 10}
                                                onChange={e => updateInvestorField('targetCashPct', Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                                                className="w-full p-2.5 text-xs font-mono font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                                {safeT('labelMonthlySavingsTarget', 'Monatl. Sparziel')} ({localSettings.baseCurrency || 'CHF'})
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="50"
                                                placeholder="z.B. 1500"
                                                value={inv.monthlySavingsTarget ?? ''}
                                                onChange={e => updateInvestorField('monthlySavingsTarget', e.target.value)}
                                                className="w-full p-2.5 text-xs font-mono rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                                {safeT('labelExperienceLevel', 'Erfahrungsstufe')}
                                            </label>
                                            <select
                                                value={inv.experienceLevel || 'intermediate'}
                                                onChange={e => updateInvestorField('experienceLevel', e.target.value)}
                                                className="w-full p-2.5 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                                            >
                                                <option value="beginner">{safeT('expBeginner', 'Einsteiger (einfache Erklärungen)')}</option>
                                                <option value="intermediate">{safeT('expIntermediate', 'Fortgeschritten (ETFs & Aktien)')}</option>
                                                <option value="advanced">{safeT('expAdvanced', 'Erfahren (REITs, BDCs, Steuer-Lose)')}</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    {activeTab === 'user' && (
                        <div className="space-y-6">
                            <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded text-sm mb-4">
                                {safeT('settingsUserDesc', 'Hinterlege hier deinen Namen und passe die Kopfzeilen für das Deckblatt der PDF-Reports an.')}
                            </div>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                                <div>
                                    <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelOwnerName', 'Name des Inhabers')}</label>
                                    <input 
                                        type="text" 
                                        className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                        value={localSettings.userName}
                                        placeholder={safeT('placeholderOwnerName', 'z.B. Max Mustermann')}
                                        onChange={e => setLocalSettings({...localSettings, userName: e.target.value})}
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                                        <Icon name="Calendar" size={14} className="text-blue-500" />
                                        <span>{safeT('labelBirthDate', 'Geburtsdatum (Pensionsplanung)')}</span>
                                    </label>
                                    <FormattedDateInput
                                        settings={localSettings}
                                        className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-mono text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        value={localSettings.birthDate || ''}
                                        onChange={e => setLocalSettings({...localSettings, birthDate: e.target.value})}
                                    />
                                    {(() => {
                                        const rInfo = JurisdictionRegistry?.getRetirementInfo
                                            ? JurisdictionRegistry.getRetirementInfo(localSettings.homeCountry || 'CH', localSettings.birthDate)
                                            : null;
                                        if (!rInfo?.hasBirthDate) {
                                            return (
                                                <p className="text-[11px] text-gray-400 mt-1">
                                                    {safeT('hintBirthDateOptional', 'Optional: berechnet Alter & Jahre bis zur Pensionierung im Vorsorge-Report.')}
                                                </p>
                                            );
                                        }
                                        return (
                                            <div className="mt-1.5 inline-flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-1 rounded-lg">
                                                <span>{safeT('labelCurrentAge', 'Alter')}: {rInfo.age}</span>
                                                <span>•</span>
                                                <span>
                                                    {rInfo.isRetired
                                                        ? safeT('labelRetiredStatus', 'Rentenalter erreicht')
                                                        : `${safeT('labelYearsToRetirement', 'Bis Pensionierung')} (${rInfo.retirementAge}): ${rInfo.yearsToRetirement} J. (${rInfo.retirementYear})`}
                                                </span>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Datenschutz & automatische PDF-/KI-Schwärzung (RC15) */}
                            <div className="pt-4 border-t border-gray-200 dark:border-slate-700 max-w-2xl space-y-3.5">
                                <div className="flex items-start gap-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 p-3 rounded-xl">
                                    <Icon name="Shield" size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                    <div>
                                        <div className="text-xs font-black uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                                            {safeT('settingsPrivacyRedactionTitle', 'Datenschutz & Automatische Schwärzung (PDF-Scanner & KI)')}
                                        </div>
                                        <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                                            {safeT('settingsPrivacyRedactionDesc', 'Hinterlegte Angaben (Strassenname, PLZ, Ort, Arbeitgeber & eigene Sperrbegriffe) bleiben rein lokal und werden vor jedem PDF- oder KI-Cloud-Aufruf automatisch maskiert.')}
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                                    <div className="sm:col-span-6">
                                        <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">{safeT('labelStreetAddress', 'Strasse & Hausnummer')}</label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            value={localSettings.address || ''}
                                            placeholder={safeT('placeholderStreetAddress', 'z.B. Bahnhofstrasse 12a (Strassenname wird auch allein maskiert)')}
                                            onChange={e => setLocalSettings({ ...localSettings, address: e.target.value })}
                                        />
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">{safeT('labelZipCode', 'PLZ')}</label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-mono outline-none focus:ring-2 focus:ring-blue-500"
                                            value={localSettings.zip || ''}
                                            placeholder={safeT('placeholderZipCode', 'z.B. 3150')}
                                            onChange={e => setLocalSettings({ ...localSettings, zip: e.target.value })}
                                        />
                                    </div>
                                    <div className="sm:col-span-4">
                                        <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">{safeT('labelCity', 'Ort / Gemeinde')}</label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            value={localSettings.city || ''}
                                            placeholder={safeT('placeholderCity', 'z.B. Bern')}
                                            onChange={e => setLocalSettings({ ...localSettings, city: e.target.value })}
                                        />
                                    </div>
                                    <div className="sm:col-span-3">
                                        <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">{safeT('labelEmployerName', 'Arbeitgeber (optional)')}</label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            value={localSettings.employerName || ''}
                                            placeholder={safeT('placeholderEmployerName', 'z.B. Muster AG')}
                                            onChange={e => setLocalSettings({ ...localSettings, employerName: e.target.value })}
                                        />
                                    </div>
                                    <div className="sm:col-span-3">
                                        <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">{safeT('labelCustomRedactionTerms', 'Weitere Sperrbegriffe (kommagetrennt)')}</label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            value={localSettings.customRedactionTerms || ''}
                                            placeholder={safeT('placeholderCustomRedactionTerms', 'z.B. Kundennummer, Partnername, c/o')}
                                            onChange={e => setLocalSettings({ ...localSettings, customRedactionTerms: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-slate-700">
                                <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelPdfTitle', 'PDF-Titel (Deckblatt)')}</label>
                                <input 
                                    type="text" 
                                    className="w-full max-w-sm p-3 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                    value={localSettings.pdfCompanyName}
                                    placeholder={safeT('placeholderPdfTitle', 'z.B. MEIN PORTFOLIO')}
                                    onChange={e => setLocalSettings({...localSettings, pdfCompanyName: e.target.value})}
                                />
                            </div>

                            <div>
                                <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelPdfSubtitle', 'PDF-Untertitel (Deckblatt)')}</label>
                                <input 
                                    type="text" 
                                    className="w-full max-w-sm p-3 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                    value={localSettings.pdfSubtitle}
                                    placeholder={safeT('placeholderPdfSubtitle', 'z.B. VERMÖGENSÜBERSICHT 2027')}
                                    onChange={e => setLocalSettings({...localSettings, pdfSubtitle: e.target.value})}
                                />
                            </div>

                            {/* Länderbewusste Vorsorge- & Steuerstatus-Sektion (RC10 — CH, DE, FR, IT, UK, US) */}
                            {(() => {
                                const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || localSettings.language || 'de';
                                const hc = localSettings.homeCountry || 'CH';
                                const activePack = JurisdictionRegistry?.getJurisdictionPack ? JurisdictionRegistry.getJurisdictionPack(hc) : null;
                                const isCH = hc === 'CH';

                                if (isCH || !activePack) {
                                    return (
                                        <div className="pt-5 border-t border-gray-200 dark:border-slate-700 space-y-4">
                                            <div>
                                                <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                                    <Icon name="Shield" size={15} className="text-emerald-500" />
                                                    <span>{safeT('settingsPillar3aTitle', 'Vorsorge & Säule 3a (Erwerbsstatus)')}</span>
                                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">🇨🇭 CH</span>
                                                </h4>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                    {safeT('settingsPillar3aDesc', 'Bestimmt automatisch den gesetzlichen Schweizer Säule-3a-Maximalbetrag im Vorsorge- und Steuer-Report (inkl. Erhöhung ab 2027).')}
                                                </p>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                                                <button
                                                    type="button"
                                                    onClick={() => setLocalSettings({...localSettings, employmentStatus: 'employed'})}
                                                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                        (localSettings.employmentStatus || 'employed') === 'employed'
                                                            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500'
                                                            : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-blue-300'
                                                    }`}
                                                >
                                                    <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center justify-between">
                                                        <span>{safeT('labelEmployedWithPk', 'Angestellt (mit Pensionskasse)')}</span>
                                                        {(localSettings.employmentStatus || 'employed') === 'employed' && <Icon name="CheckCircle" size={14} className="text-blue-600" />}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-mono">
                                                        2026: CHF 7'258 • 2027: CHF 7'373
                                                    </div>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setLocalSettings({...localSettings, employmentStatus: 'self_employed'})}
                                                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                        (localSettings.employmentStatus === 'self_employed' || localSettings.employmentStatus === 'self_employed_no_pk')
                                                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500'
                                                            : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-emerald-300'
                                                    }`}
                                                >
                                                    <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center justify-between">
                                                        <span>{safeT('labelSelfEmployedNoPk', 'Selbstständig (ohne Pensionskasse)')}</span>
                                                        {(localSettings.employmentStatus === 'self_employed' || localSettings.employmentStatus === 'self_employed_no_pk') && <Icon name="CheckCircle" size={14} className="text-emerald-600" />}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-mono">
                                                        20% Eink. • max. 2026: 36'288 / 2027: 36'864
                                                    </div>
                                                </button>
                                            </div>

                                            {(localSettings.employmentStatus === 'self_employed' || localSettings.employmentStatus === 'self_employed_no_pk') && (
                                                <div className="max-w-sm">
                                                    <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">
                                                        {safeT('labelAnnualNetIncome', 'Netto-Erwerbseinkommen p.a. (optional, für 20%-Grenze)')}
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="1000"
                                                        className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-sm"
                                                        value={localSettings.annualNetIncome ?? ''}
                                                        placeholder={safeT('placeholderNetIncome3a', 'z.B. 120000 (leer = gesetzl. Maximum)')}
                                                        onChange={e => setLocalSettings({...localSettings, annualNetIncome: e.target.value === '' ? '' : Number(e.target.value)})}
                                                    />
                                                    {Number(localSettings.annualNetIncome) > 0 && (
                                                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono font-semibold">
                                                            20%: CHF {Math.round(Number(localSettings.annualNetIncome) * 0.2).toLocaleString('de-CH')} → 2027 Max: CHF {Math.min(Math.round(Number(localSettings.annualNetIncome) * 0.2), 36864).toLocaleString('de-CH')}
                                                        </p>
                                                    )}
                                                </div>
                                            )}

                                            <div className="max-w-sm">
                                                <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">
                                                    {safeT('labelCustom3aOverride', 'Manuelles 3a-Jahreslimit (optional, überschreibt BSV-Tabelle)')}
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="100"
                                                    className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                                                    value={localSettings.pillar3aMaxLimit ?? ''}
                                                    placeholder={safeT('placeholderAutoBsvLimit', 'Leer lassen für automatische BSV-Jahrestabelle')}
                                                    onChange={e => setLocalSettings({...localSettings, pillar3aMaxLimit: e.target.value === '' ? '' : Number(e.target.value)})}
                                                />
                                            </div>
                                        </div>
                                    );
                                }

                                // Dynamische Anzeige für DE, FR, IT, UK, US (KEIN Schweizer 3a mehr!)
                                const locLbl = (o, fb = '') => JurisdictionRegistry?.getLocalizedLabel ? JurisdictionRegistry.getLocalizedLabel(o, uiLang, fb) : fb;
                                const sysTitle = locLbl(activePack.pension?.systemName, activePack.code);
                                const sysSummary = locLbl(activePack.summary, '');
                                const taxYrLbl = locLbl(activePack.taxYear?.label, '');
                                const opts = activePack.pension?.employmentOptions || [];
                                const validIds = opts.map(o => o.id);
                                const activeStatusId = validIds.includes(localSettings.employmentStatus) ? localSettings.employmentStatus : (validIds[0] || 'employed');
                                const buckets = activePack.pension?.buckets || [];

                                const formatOptionLimits = (optId) => {
                                    return buckets.map(b => {
                                        const bName = locLbl(b.name, b.id);
                                        const cur = b.currency || activePack.defaultCurrency || '';
                                        const l26 = Number(b.limitsByYear?.[2026]?.[optId] ?? b.limitsByYear?.[2026]?.employed ?? 0);
                                        const l27 = Number(b.limitsByYear?.[2027]?.[optId] ?? b.limitsByYear?.[2027]?.employed ?? l26);
                                        const shortName = bName.split('(')[0].trim();
                                        if (l26 === l27) {
                                            return `${shortName}: ${cur} ${l26.toLocaleString('de-CH')}`;
                                        }
                                        return `${shortName}: 2026 ${cur} ${l26.toLocaleString('de-CH')} · 2027 ${cur} ${l27.toLocaleString('de-CH')}`;
                                    }).join(' | ');
                                };

                                return (
                                    <div className="pt-5 border-t border-gray-200 dark:border-slate-700 space-y-4">
                                        <div>
                                            <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex flex-wrap items-center gap-2">
                                                <Icon name="Shield" size={15} className="text-emerald-500" />
                                                <span>{sysTitle}</span>
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300">
                                                    {activePack.flag} {activePack.code} · {taxYrLbl}
                                                </span>
                                            </h4>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                                                {sysSummary}
                                            </p>
                                        </div>

                                        <div className={`grid grid-cols-1 ${opts.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3 max-w-2xl`}>
                                            {opts.map((opt, idx) => {
                                                const isSelected = activeStatusId === opt.id;
                                                return (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        onClick={() => setLocalSettings({ ...localSettings, employmentStatus: opt.id })}
                                                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                            isSelected
                                                                ? (idx === 0
                                                                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500'
                                                                    : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500')
                                                                : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-blue-300'
                                                        }`}
                                                    >
                                                        <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center justify-between gap-1">
                                                            <span>{locLbl(opt.label, opt.id)}</span>
                                                            {isSelected && <Icon name="CheckCircle" size={14} className={idx === 0 ? 'text-blue-600 shrink-0' : 'text-emerald-600 shrink-0'} />}
                                                        </div>
                                                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1.5 font-mono leading-snug">
                                                            {formatOptionLimits(opt.id)}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700/80 text-[11px] text-gray-500 dark:text-gray-400 max-w-2xl flex items-center justify-between gap-2">
                                            <span>{safeT('settingsPensionCountryHint', 'Die Vorsorge-Höchstbeträge und Steuerregeln passen sich automatisch an dein unter „Allgemein“ gewähltes Heimatland an.')}</span>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('general')}
                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 font-bold text-[10px] hover:border-blue-400 cursor-pointer shrink-0"
                                            >
                                                {safeT('tabGeneral', 'Allgemein')} →
                                            </button>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    )}

                    {activeTab === 'categories' && (
                        <div className="space-y-4 h-full flex flex-col">
                            <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded text-sm mb-4 shrink-0">
                                {safeT('settingsCatDesc', 'Definiere hier eigene Unterkategorien für deine Buchungen.')}
                            </div>
                            <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
                                <div className="w-full md:w-1/3 overflow-y-auto pr-2 custom-scrollbar">
                                    <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelTransTypeSetting', 'Buchungstyp')}</label>
                                    <div className="space-y-1">
                                        {categoriesKeys.map(type => (
                                            <div key={type} onClick={()=>setSelectedCatType(type)} className={`p-2.5 rounded cursor-pointer text-sm font-medium transition-colors ${selectedCatType===type ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700'}`}>
                                                {safeT(type, type)}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className="w-full md:w-2/3 md:border-l border-gray-200 dark:border-slate-700 md:pl-6 overflow-y-auto custom-scrollbar">
                                    <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelSubCategories', 'Unterkategorien')}</label>
                                    <div className="flex flex-wrap gap-2 mb-6">
                                        {(localSettings.bookingCategories[selectedCatType]||[]).map(cat => (
                                            <span key={cat} className="bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-2 font-medium">
                                                {safeT(cat, cat)} 
                                                <Icon name="X" size={10} className="cursor-pointer text-red-500 hover:text-red-700 opacity-60 hover:opacity-100 transition-opacity" onClick={()=>removeCategory(cat)}/>
                                            </span>
                                        ))}
                                    </div>
                                    <label className="block font-bold mb-2 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelNewCategory', 'Neue Kategorie')}</label>
                                    <div className="flex gap-2">
                                        <input type="text" value={newCatName} onChange={e=>setNewCatName(e.target.value)} placeholder={safeT('placeholderCatName', 'Name...')} className="flex-1 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" onKeyDown={e=>e.key==='Enter' && addCategory()}/>
                                        <button onClick={addCategory} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors shadow-sm shrink-0">{safeT('btnAdd', 'Hinzufügen')}</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'assets' && (
                        <div className="space-y-6 flex flex-col h-full">
                            <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded-lg text-sm shrink-0">
                                {safeT('settingsAssetDesc', 'Definiere Asset-Klassen und beschreibe sie detailliert, um deine Vermögenswerte besser zu strukturieren.')}
                            </div>
                            
                            <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar min-h-0">
                                {localSettings.assetClasses.map(asset => {
                                    const systemDescMap = {
                                        'cash': 'descCash', 'credit_card': 'descCreditCardLimit', 'fund': 'descFund', 'stock': 'descStock', 'crypto': 'descCrypto',
                                        'realestate': 'descRealEstate', 'mortgage': 'descMortgage', 
                                        'pension_cash': 'descPensionCash', 'pension_3a_cash': 'descPension3aCash', 'pension_3a_fund': 'descPension3aFund',
                                        'managed_fund': 'descManagedFund', 'pension_3a_managed': 'descPension3aManaged'
                                    };
                                    
                                    const systemKey = systemDescMap[asset.id];
                                    const hardcodedDefaults = [
                                        'Liquide Mittel und Girokonten', 'Investmentfonds und passive ETFs', 'Direktinvestitionen in Einzelaktien',
                                        'Kryptowährungen wie BTC, ETH', 'Liegenschaften, Haus, Wohnung', 'Hypothekarische Belastungen',
                                        'Berufliche Vorsorge (2. Säule) / Pensionsguthaben', 'Säule 3a Sparkonto (Vorsorgeguthaben Cash)',
                                        'Säule 3a Wertschriftenlösung (Vorsorgeguthaben Fonds)', 'Robo-Advisor oder Fonds ohne Einzelkurse (z.B. TrueWealth)',
                                        'Säule 3a Fondslösung über Gesamtwert (z.B. Viac, frankly)'
                                    ];

                                    const displayDesc = (systemKey && (!asset.description || hardcodedDefaults.includes(asset.description))) 
                                        ? safeT(systemKey, asset.description) 
                                        : asset.description;

                                    return (
                                        <div key={asset.id} className="p-4 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <div className="flex items-center gap-2 mb-2">
                                                <span className="font-bold text-sm text-slate-800 dark:text-slate-100">{getTranslatedAsset(asset)}</span>
                                                <span className="text-[10px] font-mono bg-gray-200 dark:bg-slate-700 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md">{asset.id}</span>
                                            </div>
                                            <input 
                                                type="text" 
                                                value={displayDesc || ''} 
                                                onChange={e => updateAssetDesc(asset.id, e.target.value)}
                                                placeholder={safeT('placeholderAssetDesc', 'Beschreibung (Optional)')}
                                                className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-slate-700 shrink-0">
                                <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelNewAssetClass', 'Neue Asset-Klasse erstellen')}</label>
                                <div className="flex flex-col md:flex-row gap-3">
                                    <input 
                                        type="text" value={newAssetName} onChange={e=>setNewAssetName(e.target.value)} 
                                        placeholder={safeT('placeholderAssetName', 'Name (z.B. Rohstoffe)')} 
                                        className="w-full md:w-1/3 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <input 
                                        type="text" value={newAssetDesc} onChange={e=>setNewAssetDesc(e.target.value)} 
                                        placeholder={safeT('placeholderAssetDesc', 'Beschreibung (Optional)')} 
                                        className="flex-1 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        onKeyDown={e=>e.key==='Enter' && addAssetClass()}
                                    />
                                    <button onClick={addAssetClass} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors shadow-sm shrink-0">
                                        {safeT('btnAdd', 'Hinzufügen')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'ai' && (
                        <div className="space-y-6">
                            <label className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors">
                                <input 
                                    type="checkbox" 
                                    checked={localSettings.aiEnabled} 
                                    onChange={(e) => setLocalSettings({...localSettings, aiEnabled: e.target.checked})}
                                    className="w-5 h-5 accent-blue-600"
                                />
                                <div>
                                    <div className="font-bold text-sm">{safeT('settingsAiEnable', 'KI Beleg-Scanner aktivieren')}</div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400">{safeT('settingsAiEnableDesc', 'Ermöglicht das Auslesen von PDF-Rechnungen und Dokumenten.')}</div>
                                </div>
                            </label>

                            {/* FinBundle Trading Agent Opt-In */}
                            <div className={`p-4 rounded-xl border transition-all space-y-3 ${localSettings.tradingAgentEnabled ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800' : 'bg-gray-50 dark:bg-slate-800/50 border-gray-200 dark:border-slate-700'}`}>
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={Boolean(localSettings.tradingAgentEnabled)} 
                                        disabled={!localSettings.aiEnabled}
                                        onChange={(e) => setLocalSettings({
                                ...localSettings,
                                tradingAgentEnabled: e.target.checked,
                                tradingAgentDisclaimerAcceptedAt: e.target.checked
                                  ? (localSettings.tradingAgentDisclaimerAcceptedAt || new Date().toISOString())
                                  : localSettings.tradingAgentDisclaimerAcceptedAt,
                                profileOverrides: { ...(localSettings.profileOverrides || {}), tradingAgent: e.target.checked }
                            })}
                                        className="w-5 h-5 mt-0.5 accent-emerald-600 cursor-pointer"
                                    />
                                    <div className="flex-1">
                                        <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                                            <span>{safeT('settingsTradingAgentEnable', 'FinBundle Trading Agent aktivieren (Cloud-KI)')}</span>
                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                                                Opt-In
                                            </span>
                                        </div>
                                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                            {safeT('settingsTradingAgentDesc', 'Schaltet das Trading-Agent-Modul (Ansichten → Trading Agent) sowie die Instituts-Gebührenprofile im PropertyEditor frei. Analysiert Depot, Watchlist und EODHD-Marktdaten unter Berücksichtigung von Courtage (Hausbank vs. Broker).')}
                                        </div>
                                    </div>
                                </label>

                                {localSettings.tradingAgentEnabled && (
                                    <div className="space-y-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/50">
                                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 text-[11px] text-amber-900 dark:text-amber-200 space-y-2">
                                            <div className="flex items-start gap-2">
                                                <Icon name="AlertTriangle" size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                                <span>
                                                    <strong>{safeT('settingsTradingAgentWarnTitle', 'KI-Warnhinweis:')}</strong> {safeT('settingsTradingAgentWarnText', 'Alle Vorschläge des Trading Agents sind KI-generiert, stellen keine Anlage-, Steuer- oder Rechtsberatung dar und bilden nicht zwingend eine optimale Lösung. Gebührenprofile werden direkt am Bank-Institut im PropertyEditor gepflegt.')}
                                                </span>
                                            </div>
                                            <label className="flex items-center gap-2 pt-1.5 border-t border-amber-200/80 dark:border-amber-800/60 cursor-pointer font-bold text-amber-950 dark:text-amber-100">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(localSettings.tradingAgentDisclaimerAcceptedAt)}
                                                    onChange={e => setLocalSettings({
                                                        ...localSettings,
                                                        tradingAgentDisclaimerAcceptedAt: e.target.checked ? new Date().toISOString() : null
                                                    })}
                                                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0"
                                                />
                                                <span>{safeT('settingsTaDisclaimerConfirmed', 'Ich habe den KI-Risikohinweis gelesen und akzeptiert (im Trading Agent nicht erneut abfragen).')}</span>
                                            </label>
                                        </div>

                                        <div className="flex flex-wrap gap-2 text-[11px]">
                                            {(() => {
                                                const hasCloud = Boolean(localSettings.aiApiKeys?.gemini || localSettings.aiApiKeys?.openai || localSettings.aiApiKeys?.anthropic);
                                                const hasEodhd = Boolean(localSettings.finApiKeys?.eodhd);
                                                return (
                                                    <>
                                                        <span className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 ${hasCloud ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'}`}>
                                                            <Icon name={hasCloud ? 'CheckCircle' : 'AlertTriangle'} size={12} />
                                                            {hasCloud ? safeT('settingsTaCloudKeyReady', 'Cloud-KI Key bereit') : safeT('settingsTaCloudKeyRequired', 'Mind. 1 Cloud-KI Key unten erforderlich')}
                                                        </span>
                                                        <span className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 ${hasEodhd ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'}`}>
                                                            <Icon name={hasEodhd ? 'CheckCircle' : 'Info'} size={12} />
                                                            {hasEodhd ? safeT('settingsTaEodhdReady', 'EODHD Marktdaten bereit') : safeT('settingsTaEodhdOptional', 'EODHD Key optional (Tab Allgemein)')}
                                                        </span>
                                                    </>
                                                );
                                            })()}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT('settingsTaDefaultMandate', 'Standard-Mandat')}</label>
                                                <select
                                                    value={localSettings.tradingAgentDefaults?.mandate || 'optimize'}
                                                    onChange={e => setLocalSettings({
                                                        ...localSettings,
                                                        tradingAgentDefaults: { ...(localSettings.tradingAgentDefaults || {}), mandate: e.target.value }
                                                    })}
                                                    className="w-full p-2 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                                                >
                                                    <option value="optimize">{safeT('taMandateOptimize', 'Portfolio optimieren')}</option>
                                                    <option value="watchlist_entry">{safeT('taMandateWatchlist', 'Watchlist & Neueinstiege')}</option>
                                                    <option value="dividends">{safeT('taMandateDividends', 'Dividenden-Ausbau')}</option>
                                                    <option value="max_return">{safeT('taMandateMaxReturn', 'Maximaler Gewinn')}</option>
                                                    <option value="defensive">{safeT('taMandateDefensive', 'Kapitalschutz')}</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT('settingsTaMaxFeeDrag', 'Max. Gebühren-Drag (%)')}</label>
                                                <input
                                                    type="number"
                                                    step="0.25"
                                                    min="0.1"
                                                    max="5"
                                                    value={localSettings.tradingAgentDefaults?.maxFeeDragPct ?? 1.25}
                                                    onChange={e => setLocalSettings({
                                                        ...localSettings,
                                                        tradingAgentDefaults: { ...(localSettings.tradingAgentDefaults || {}), maxFeeDragPct: Number(e.target.value) }
                                                    })}
                                                    className="w-full p-2 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono"
                                                />
                                            </div>
                                            <div className="flex items-end">
                                                <label className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 w-full cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={localSettings.tradingAgentDefaults?.estvGuard !== false}
                                                        onChange={e => setLocalSettings({
                                                            ...localSettings,
                                                            tradingAgentDefaults: { ...(localSettings.tradingAgentDefaults || {}), estvGuard: e.target.checked }
                                                        })}
                                                        className="accent-amber-600"
                                                    />
                                                    <span className="text-[11px] font-semibold truncate">{safeT('settingsTaEstvGuard', 'ESTV 6M-Wächter')}</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className={`transition-opacity duration-300 ${localSettings.aiEnabled ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                
                                <h4 className="font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelAvailableModels', 'Lokale Modelle (Ollama)')}</h4>
                                <div className="space-y-2 mb-6">
                                    {localSettings.aiModels.map(model => (
                                        <div key={model.id} className="flex justify-between items-center p-3 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg shadow-sm">
                                            <div>
                                                <div className="font-bold text-sm text-slate-800 dark:text-slate-200">{model.name}</div>
                                                <div className="text-xs font-mono text-gray-500">{model.id}</div>
                                            </div>
                                            <button onClick={() => removeAiModel(model.id)} className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                                <Icon name="Trash" size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="pt-2 mb-8 border-b border-gray-200 dark:border-slate-700 pb-8">
                                    <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelNewModel', 'Neues lokales Modell (Ollama String) hinzufügen')}</label>
                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <input 
                                            type="text" value={newAiModelId} onChange={e=>setNewAiModelId(e.target.value)} 
                                            placeholder={safeT('placeholderModelId', 'Modell-ID (z.B. mistral:latest)')} 
                                            className="w-full sm:w-1/2 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        <input 
                                            type="text" value={newAiModelName} onChange={e=>setNewAiModelName(e.target.value)} 
                                            placeholder={safeT('placeholderModelName', 'Anzeigename (z.B. Mistral 7B)')} 
                                            className="w-full sm:w-1/2 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            onKeyDown={e=>e.key==='Enter' && addAiModel()}
                                        />
                                        <button onClick={addAiModel} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors shadow-sm shrink-0">
                                            {safeT('btnAdd', 'Hinzufügen')}
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-2">{safeT('settingsAiNotice', "Das Modell muss über deine lokale Ollama Installation verfügbar sein (z.B. via 'ollama run ...').")}</p>
                                </div>

                                <div>
                                    <h4 className="font-bold mb-2 text-xs text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
                                        <Icon name="Cloud" size={14} /> {safeT('labelCloudAi', 'Externe Cloud-KIs (Anonymisiert)')}
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                                        {safeT('cloudAiDesc', 'Hinterlege hier API-Keys für externe Anbieter. PDF-Daten werden vor der Übermittlung an die Cloud lokal anonymisiert (Kontonamen, IBANs etc. werden entfernt).')}
                                    </p>

                                    <div className="space-y-4">
                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyOpenAiApiKey', 'OpenAI API-Key (ChatGPT)')}</label>
                                            {renderSecretField('openai', localSettings.aiApiKeys?.openai || '', e => updateApiKey('openai', e.target.value), 'sk-...')}
                                            <p className="text-[10px] text-gray-400 mt-1">{safeT('descOpenAiApiKey', 'Aktiviert aktuelle OpenAI-Modelle wie GPT-6.2 Sol, GPT-6.1 Terra und GPT-6 Luna im Beleg-Scanner.')}</p>
                                        </div>

                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyGeminiApiKey', 'Google Gemini API-Key')}</label>
                                            {renderSecretField('gemini', localSettings.aiApiKeys?.gemini || '', e => updateApiKey('gemini', e.target.value), 'AIza...')}
                                            <p className="text-[10px] text-gray-400 mt-1">{safeT('descGeminiApiKey', 'Aktiviert aktuelle Google-Modelle wie Gemini Helium, Gemini 4 Hydrogen/Neon und Gemini 3.8 Flash im Beleg-Scanner.')}</p>
                                        </div>

                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyAnthropicApiKey', 'Anthropic API-Key (Claude)')}</label>
                                            {renderSecretField('anthropic', localSettings.aiApiKeys?.anthropic || '', e => updateApiKey('anthropic', e.target.value), 'sk-ant-...')}
                                            <p className="text-[10px] text-gray-400 mt-1">{safeT('descAnthropicApiKey', 'Aktiviert aktuelle Anthropic-Modelle wie Claude Sonnet 5.5, Haiku 5.5 und Opus 5.5 im Beleg-Scanner.')}</p>
                                        </div>
                                    </div>
                                </div>

                            </div>
                        </div>
                    )}

                    {activeTab === 'general' && (
                        <div className="space-y-8">
                            <div className="space-y-5">
                                {(() => {
                                    const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || localSettings.language || 'de';
                                    const countries = JurisdictionRegistry?.listJurisdictions ? JurisdictionRegistry.listJurisdictions(uiLang) : [
                                        { code: 'CH', flag: '🇨🇭', name: 'Schweiz', defaultCurrency: 'CHF', taxYearLabel: '01.01.–31.12.', summary: '' },
                                        { code: 'DE', flag: '🇩🇪', name: 'Deutschland', defaultCurrency: 'EUR', taxYearLabel: '01.01.–31.12.', summary: '' },
                                        { code: 'AT', flag: '🇦🇹', name: 'Österreich', defaultCurrency: 'EUR', taxYearLabel: '01.01.–31.12.', summary: '' },
                                        { code: 'ES', flag: '🇪🇸', name: 'España', defaultCurrency: 'EUR', taxYearLabel: '01.01.–31.12.', summary: '' },
                                        { code: 'FR', flag: '🇫🇷', name: 'France', defaultCurrency: 'EUR', taxYearLabel: '01.01.–31.12.', summary: '' },
                                        { code: 'IT', flag: '🇮🇹', name: 'Italia', defaultCurrency: 'EUR', taxYearLabel: '01.01.–31.12.', summary: '' },
                                        { code: 'UK', flag: '🇬🇧', name: 'United Kingdom', defaultCurrency: 'GBP', taxYearLabel: '06.04.–05.04.', summary: '' },
                                        { code: 'US', flag: '🇺🇸', name: 'United States', defaultCurrency: 'USD', taxYearLabel: '01.01.–31.12.', summary: '' }
                                    ];
                                    const activeCountry = countries.find(c => c.code === (localSettings.homeCountry || 'CH')) || countries[0];
                                    const currencyMismatch = activeCountry && activeCountry.defaultCurrency && (localSettings.baseCurrency || 'CHF') !== activeCountry.defaultCurrency;

                                    return (
                                        <div className="p-4 rounded-xl bg-gray-50/80 dark:bg-slate-800/40 border border-gray-200 dark:border-slate-800 space-y-3">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block font-bold mb-1.5 text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                                                        <Icon name="Globe" size={12} className="text-blue-500" />
                                                        <span>{safeT('labelHomeCountry', 'Heimatland / Steuersystem')}</span>
                                                    </label>
                                                    <select
                                                        className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500"
                                                        value={localSettings.homeCountry || 'CH'}
                                                        onChange={e => {
                                                            const nextCode = e.target.value;
                                                            const nextCountryObj = countries.find(c => c.code === nextCode);
                                                            const nextCur = nextCountryObj?.defaultCurrency || COUNTRY_DEFAULT_CUR_FALLBACK[nextCode] || localSettings.baseCurrency || 'CHF';
                                                            const nextPack = nextCountryObj?.pack || (JurisdictionRegistry?.getJurisdictionPack ? JurisdictionRegistry.getJurisdictionPack(nextCode) : null);
                                                            const validEmp = nextPack?.pension?.employmentOptions || [];
                                                            const nextEmp = nextCode === 'CH'
                                                                ? (['employed', 'self_employed', 'self_employed_no_pk'].includes(localSettings.employmentStatus) ? (localSettings.employmentStatus === 'self_employed_no_pk' ? 'self_employed' : localSettings.employmentStatus) : 'employed')
                                                                : (validEmp.some(o => o.id === localSettings.employmentStatus) ? localSettings.employmentStatus : (validEmp[0]?.id || 'single'));
                                                            const nextState = {
                                                                ...localSettings,
                                                                homeCountry: nextCode,
                                                                baseCurrency: nextCur,
                                                                employmentStatus: nextEmp
                                                            };
                                                            if (nextCode !== 'CH') {
                                                                nextState.pillar3aMaxLimit = '';
                                                            }
                                                            setLocalSettings(nextState);
                                                        }}
                                                    >
                                                        {countries.map(c => (
                                                            <option key={c.code} value={c.code}>{c.flag} {c.name} ({c.code} · {c.defaultCurrency})</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block font-bold mb-1.5 text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">{safeT('labelBaseCurrency', 'Basiswährung')}</label>
                                                    <select className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500" value={localSettings.baseCurrency||'CHF'} onChange={e=>setLocalSettings({...localSettings, baseCurrency: e.target.value})}>
                                                        {Array.from(new Set([localSettings.baseCurrency || 'CHF', 'EUR', 'CHF', 'USD', 'GBP', 'CAD', 'AUD', 'JPY', 'SEK', 'NOK', 'DKK'])).map(c => (
                                                            <option key={c} value={c}>{c}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                            {(() => {
                                                const nextBase = String(localSettings.baseCurrency || 'CHF').toUpperCase();
                                                if (nextBase === originalBaseCurrency) return null;
                                                let legacyCount = 0;
                                                let matchingNewCount = 0;
                                                const countWalk = (nodes) => {
                                                    (nodes || []).forEach(n => {
                                                        if (!n) return;
                                                        if (n.type === 'asset') {
                                                            const nc = String(n.currency || originalBaseCurrency).toUpperCase();
                                                            if (nc === originalBaseCurrency) legacyCount++;
                                                            else if (nc === nextBase) matchingNewCount++;
                                                        }
                                                        if (n.children) countWalk(n.children);
                                                    });
                                                };
                                                countWalk(data?.banks || []);
                                                if (legacyCount === 0 && matchingNewCount === 0) return null;
                                                return (
                                                    <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/70 space-y-2.5 text-xs">
                                                        <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                                                            <Icon name="RefreshCw" size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />
                                                            <span>
                                                                {safeT('settingsBaseCurChangedTitle', 'Basiswährung wechselt')}: {originalBaseCurrency} → {nextBase}
                                                                {legacyCount > 0 ? ` (${legacyCount} ${originalBaseCurrency}-${safeT('labelAccountsShort', 'Konten/Assets')})` : ''}
                                                            </span>
                                                        </div>
                                                        {legacyCount > 0 ? (
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setCurrencyMigrationMode('convert_same_base')}
                                                                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                                                                        currencyMigrationMode === 'convert_same_base'
                                                                            ? 'bg-white dark:bg-slate-900 border-blue-500 ring-1 ring-blue-500 text-slate-900 dark:text-white'
                                                                            : 'bg-white/60 dark:bg-slate-900/40 border-amber-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                                                    }`}
                                                                >
                                                                    <div className="font-bold text-[11px] flex items-center justify-between gap-1">
                                                                        <span>{safeT('settingsMigrateCurConvert', `Konten auf ${nextBase} umstellen (1:1)`)}</span>
                                                                        {currencyMigrationMode === 'convert_same_base' && <Icon name="CheckCircle" size={13} className="text-blue-600 shrink-0" />}
                                                                    </div>
                                                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                                                        {safeT('settingsMigrateCurConvertDesc', `Empfohlen bei Landeswechsel: setzt bestehende ${originalBaseCurrency}-Konten direkt auf ${nextBase} (keine ${originalBaseCurrency}⇄${nextBase}-Umrechnung mehr).`)}
                                                                    </p>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setCurrencyMigrationMode('keep_as_foreign')}
                                                                    className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                                                                        currencyMigrationMode === 'keep_as_foreign'
                                                                            ? 'bg-white dark:bg-slate-900 border-blue-500 ring-1 ring-blue-500 text-slate-900 dark:text-white'
                                                                            : 'bg-white/60 dark:bg-slate-900/40 border-amber-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                                                    }`}
                                                                >
                                                                    <div className="font-bold text-[11px] flex items-center justify-between gap-1">
                                                                        <span>{safeT('settingsMigrateCurKeep', `Als ${originalBaseCurrency}-Fremdwährung behalten`)}</span>
                                                                        {currencyMigrationMode === 'keep_as_foreign' && <Icon name="CheckCircle" size={13} className="text-blue-600 shrink-0" />}
                                                                    </div>
                                                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                                                        {safeT('settingsMigrateCurKeepDesc', `Behält ${originalBaseCurrency} als echte Fremdwährung bei (z.B. für Grenzgänger) und passt die Kurse auf ${originalBaseCurrency} → ${nextBase} an.`)}
                                                                    </p>
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <p className="text-[11px] text-amber-800 dark:text-amber-200">
                                                                {safeT('settingsMigrateAlreadyTarget', `${matchingNewCount} bestehende ${nextBase}-Konten werden beim Speichern automatisch auf 1:1-Basiswährung (ohne FX-Umrechnung) umgestellt.`)}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                            {activeCountry && activeCountry.summary && (
                                                <div className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50 text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                                                    <div className="space-y-0.5 min-w-0 flex-1">
                                                        <div className="font-bold text-blue-800 dark:text-blue-300 flex items-center gap-2">
                                                            <span>{activeCountry.flag} {activeCountry.name}</span>
                                                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300">
                                                                {safeT('labelTaxYear', 'Steuerjahr')}: {activeCountry.taxYearLabel}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">{activeCountry.summary}</p>
                                                    </div>
                                                    {currencyMismatch && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setLocalSettings({ ...localSettings, baseCurrency: activeCountry.defaultCurrency })}
                                                            className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors cursor-pointer shrink-0"
                                                        >
                                                            {safeT('btnApplyCountryCurrency', 'Landeswährung übernehmen')} ({activeCountry.defaultCurrency})
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                                {/* RC10: Datums- & Währungsformat (Systemstandard + optionale Anpassung) */}
                                <div className="p-4 rounded-xl bg-gray-50/80 dark:bg-slate-800/40 border border-gray-200 dark:border-slate-800 space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                                <Icon name="Sliders" size={14} className="text-blue-600 dark:text-blue-400" />
                                                <span>{safeT('settingsFormatTitle', 'Datums- & Währungsformat (Anzeige)')}</span>
                                            </h4>
                                            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                                {safeT('settingsFormatDesc', 'Standardmässig wird dein Systemformat verwendet. Alle Felder können optional manuell angepasst werden.')}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setLocalSettings({
                                                ...localSettings,
                                                formatLocale: '',
                                                dateFormat: 'auto',
                                                currencyFormat: 'auto',
                                                currencyDisplay: 'auto',
                                                currencyPosition: 'auto',
                                                currencyDecimals: '2'
                                            })}
                                            className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 cursor-pointer transition-colors"
                                        >
                                            {safeT('btnResetSystemDefault', 'Systemstandard')}
                                        </button>
                                    </div>

                                    {(() => {
                                        const fmtLib = (typeof window !== 'undefined' && window.FinBundleFormat) || null;
                                        const sysLoc = fmtLib?.getSystemLocale ? fmtLib.getSystemLocale() : 'de-CH';
                                        const sampleCur = fmtLib?.formatCurrency
                                            ? fmtLib.formatCurrency(1234567.89, localSettings.baseCurrency || 'CHF', localSettings)
                                            : `1'234'567.89 ${localSettings.baseCurrency || 'CHF'}`;
                                        const sampleDate = fmtLib?.formatDate
                                            ? fmtLib.formatDate('2026-12-29', localSettings)
                                            : '29.12.2026';

                                        return (
                                            <>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                                                    <div>
                                                        <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                            {safeT('labelFormatLocale', 'Regionsstandard (Locale)')}
                                                        </label>
                                                        <select
                                                            className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                                            value={localSettings.formatLocale || ''}
                                                            onChange={e => setLocalSettings({ ...localSettings, formatLocale: e.target.value })}
                                                        >
                                                            <option value="">{safeT('optSystemDefault', 'Systemstandard')} ({sysLoc})</option>
                                                            <option value="de-CH">Deutsch (Schweiz) — de-CH</option>
                                                            <option value="de-DE">Deutsch (Deutschland) — de-DE</option>
                                                            <option value="de-AT">Deutsch (Österreich) — de-AT</option>
                                                            <option value="fr-CH">Français (Suisse) — fr-CH</option>
                                                            <option value="fr-FR">Français (France) — fr-FR</option>
                                                            <option value="it-CH">Italiano (Svizzera) — it-CH</option>
                                                            <option value="it-IT">Italiano (Italia) — it-IT</option>
                                                            <option value="es-ES">Español (España) — es-ES</option>
                                                            <option value="en-GB">English (UK) — en-GB</option>
                                                            <option value="en-US">English (US) — en-US</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                            {safeT('labelDateFormat', 'Datumsformat')}
                                                        </label>
                                                        <select
                                                            className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                                            value={localSettings.dateFormat || 'auto'}
                                                            onChange={e => setLocalSettings({ ...localSettings, dateFormat: e.target.value })}
                                                        >
                                                            <option value="auto">{safeT('optSystemDefault', 'Systemstandard')}</option>
                                                            <option value="DD.MM.YYYY">DD.MM.YYYY (29.12.2026)</option>
                                                            <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-29)</option>
                                                            <option value="DD/MM/YYYY">DD/MM/YYYY (29/12/2026)</option>
                                                            <option value="MM/DD/YYYY">MM/DD/YYYY (12/29/2026)</option>
                                                            <option value="D. MMM YYYY">D. MMM YYYY (29. Dez 2026)</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                            {safeT('labelNumberSeparators', 'Tausender-/Dezimaltrenner')}
                                                        </label>
                                                        <select
                                                            className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                                            value={localSettings.currencyFormat || 'auto'}
                                                            onChange={e => setLocalSettings({ ...localSettings, currencyFormat: e.target.value })}
                                                        >
                                                            <option value="auto">{safeT('optSystemDefault', 'Systemstandard')}</option>
                                                            <option value="apos_dot">1'234.56 (CH)</option>
                                                            <option value="dot_comma">1.234,56 (DE/AT/IT/ES)</option>
                                                            <option value="comma_dot">1,234.56 (US/UK)</option>
                                                            <option value="space_comma">1 234,56 (FR)</option>
                                                            <option value="space_dot">1 234.56</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                            {safeT('labelCurrencyDisplay', 'Währungsdarstellung')}
                                                        </label>
                                                        <select
                                                            className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                                            value={localSettings.currencyDisplay || 'auto'}
                                                            onChange={e => setLocalSettings({ ...localSettings, currencyDisplay: e.target.value })}
                                                        >
                                                            <option value="auto">{safeT('optSystemDefault', 'Systemstandard')}</option>
                                                            <option value="code">{safeT('optCurCode', `ISO-Code (${localSettings.baseCurrency || 'EUR'}, USD, GBP)`)}</option>
                                                            <option value="symbol">{safeT('optCurSymbol', 'Symbol (Fr., €, $, £)')}</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                            {safeT('labelCurrencyPosition', 'Position der Währung')}
                                                        </label>
                                                        <select
                                                            className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                                            value={localSettings.currencyPosition || 'auto'}
                                                            onChange={e => setLocalSettings({ ...localSettings, currencyPosition: e.target.value })}
                                                        >
                                                            <option value="auto">{safeT('optSystemDefault', 'Systemstandard')}</option>
                                                            <option value="prefix">{safeT('optCurPrefix', 'Vor dem Betrag')} ({localSettings.baseCurrency || 'EUR'} 100.00)</option>
                                                            <option value="suffix">{safeT('optCurSuffix', 'Nach dem Betrag')} (100.00 {localSettings.baseCurrency || 'EUR'})</option>
                                                        </select>
                                                    </div>

                                                    <div>
                                                        <label className="block font-bold mb-1 text-[10px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                            {safeT('labelCurrencyDecimals', 'Nachkommastellen')}
                                                        </label>
                                                        <select
                                                            className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                                            value={localSettings.currencyDecimals ?? '2'}
                                                            onChange={e => setLocalSettings({ ...localSettings, currencyDecimals: e.target.value })}
                                                        >
                                                            <option value="2">2 ({safeT('optDecAlways2', 'z.B. 100.00')})</option>
                                                            <option value="0">0 ({safeT('optDecWhole', 'Gerundet: 100')})</option>
                                                            <option value="auto">{safeT('optDecAuto', 'Dynamisch (0–2)')}</option>
                                                        </select>
                                                    </div>
                                                </div>

                                                <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                    <span className="font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-[10px]">
                                                        {safeT('labelLivePreview', 'Live-Vorschau')}
                                                    </span>
                                                    <div className="flex flex-wrap items-center gap-4 font-mono font-bold text-slate-900 dark:text-white">
                                                        <span>{sampleDate}</span>
                                                        <span className="text-blue-600 dark:text-blue-400">{sampleCur}</span>
                                                    </div>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>

                                <div className="flex flex-col gap-2 mt-4">
                                    <label className="text-sm font-bold text-gray-700 dark:text-slate-300">
                                        {safeT('settingsChartEngine', 'Standard Chart-Engine')}
                                    </label>
                                    <select
                                        value={localSettings.chartEngine || 'echarts'}
                                        onChange={(e) => setLocalSettings({...localSettings, chartEngine: e.target.value})}
                                        className="p-2.5 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none">
                                        <option value="chartjs">Chart.js</option>
                                        <option value="echarts">Apache ECharts</option>
                                        <option value="plotly">Plotly.js</option>
                                    </select>
                                    <p className="text-xs text-gray-400">
                                        {safeT('settingsChartEngineDesc', 'Bestimmt, welche Engine standardmäßig zur Visualisierung der Finanzdaten genutzt wird.')}
                                    </p>
                                </div>

                                <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-gray-200 dark:border-slate-700">
                                    <label className="text-sm font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1.5">
                                        <Icon name="Calendar" size={14} className="text-blue-500" />
                                        {safeT('settingsReportStartTitle', 'Standard-Startzeitpunkt für Reports')}
                                    </label>
                                    <select
                                        value={localSettings.reportStartMode || 'prev_year_start'}
                                        onChange={(e) => setLocalSettings({ ...localSettings, reportStartMode: e.target.value })}
                                        className="p-2.5 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none"
                                    >
                                        <option value="prev_year_start">{safeT('reportStartPrevYear', 'Vorjahr (01.01. Vorjahr)')}</option>
                                        <option value="current_year_start">{safeT('reportStartCurrentYear', 'Laufendes Jahr (01.01. YTD)')}</option>
                                        <option value="last_12m">{safeT('reportStartLast12M', 'Letzte 12 Monate')}</option>
                                        <option value="last_3y">{safeT('reportStartLast3Y', 'Letzte 3 Jahre')}</option>
                                        <option value="last_5y">{safeT('reportStartLast5Y', 'Letzte 5 Jahre')}</option>
                                        <option value="custom_date">{safeT('reportStartCustom', 'Benutzerdefiniertes Startdatum')}</option>
                                    </select>
                                    {localSettings.reportStartMode === 'custom_date' && (
                                        <FormattedDateInput
                                            settings={localSettings}
                                            value={localSettings.reportStartDate || `${new Date().getFullYear() - 1}-01-01`}
                                            onChange={(e) => setLocalSettings({ ...localSettings, reportStartDate: e.target.value })}
                                            className="w-full p-2.5 text-sm font-mono rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    )}
                                    <p className="text-xs text-gray-400">
                                        {safeT('settingsReportStartDesc', 'Legt den standardmässigen Beginn im Report-Header beim Öffnen der App oder eines Projekts fest.')}
                                    </p>
                                </div>
                            </div>

                            <div className="border-t border-gray-200 dark:border-slate-700 pt-6">
                                <h4 className="font-bold mb-2 text-xs text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
                                    <Icon name="Database" size={14} /> {safeT('labelFinApi', 'Finanz-APIs (Marktdaten)')}
                                </h4>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                                    {safeT('finApiDesc', 'Hinterlege hier deine API-Schlüssel für externe Kursdaten-Anbieter, um Marktwerte automatisch zu synchronisieren.')}
                                </p>

                                <div className="space-y-4">
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyEodhdApiKey', 'EODHD API-Key (EOD Historical Data)')}</label>
                                        {renderSecretField('eodhd', localSettings.finApiKeys?.eodhd || '', e => updateFinApiKey('eodhd', e.target.value), '65a...')}
                                        <p className="text-[10px] text-gray-400 mt-1">{safeT('descEodhdApiKey', 'Erlaubt den Abruf von weltweiten End-of-Day Kursen via eodhd.com.')}</p>
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyAlphaVantageApiKey', 'Alpha Vantage API-Key')}</label>
                                        {renderSecretField('alphavantage', localSettings.finApiKeys?.alphavantage || '', e => updateFinApiKey('alphavantage', e.target.value), 'ALPH...')}
                                        <p className="text-[10px] text-gray-400 mt-1">{safeT('descAlphaVantageApiKey', 'Erlaubt den Abruf von Aktienkursen via alphavantage.co (Max 25 Aufrufe/Tag im Free-Tier).')}</p>
                                    </div>

                                    {/* Zentraler Markt-Puls: Börsen-Indizes konfigurieren (RC15 Welle 2) */}
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <label className="flex items-center gap-2.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={localSettings.showMarketPulse !== false}
                                                    onChange={e => setLocalSettings({ ...localSettings, showMarketPulse: e.target.checked })}
                                                    className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                                                />
                                                <span className="text-sm font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                                                    <Icon name="Globe" size={14} className="text-sky-500" />
                                                    <span>{safeT('settingsMarketPulseTitle', 'Markt-Puls (Börsen-Indizes in der Kopfleiste)')}</span>
                                                </span>
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setLocalSettings({
                                                    ...localSettings,
                                                    marketIndices: DEFAULT_MARKET_INDICES_CFG.map(i => ({ ...i }))
                                                })}
                                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 cursor-pointer flex items-center gap-1"
                                                title={safeT('btnResetIndicesDefaults', 'Standard-Indizes wiederherstellen')}
                                            >
                                                <Icon name="RotateCcw" size={11} />
                                                <span>{safeT('btnResetDefaults', 'Standard')}</span>
                                            </button>
                                        </div>
                                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                            {safeT('settingsMarketPulseDesc', 'Definiere hier die wichtigsten Börsen-Indizes (EODHD-Ticker wie SSMI.INDX, GSPC.INDX, GDAXI.INDX, NDX.INDX, XAUUSD.FOREX). Der erste Index wird kompakt in der oberen Leiste angezeigt; ein Klick öffnet die Gesamtübersicht.')}
                                        </p>

                                        <div className="space-y-1.5">
                                            {(localSettings.marketIndices || []).map((idxObj, idxPos) => (
                                                <div key={idxObj.id || idxPos} className="grid grid-cols-2 sm:grid-cols-12 gap-1.5 items-center p-1.5 sm:p-0 rounded-lg bg-white/60 dark:bg-slate-900/40 sm:bg-transparent">
                                                    <input
                                                        type="text"
                                                        value={idxObj.label || ''}
                                                        onChange={e => updateMarketIndexField(idxPos, 'label', e.target.value)}
                                                        placeholder={safeT('placeholderIndexName', 'Name (z.B. SMI)')}
                                                        className="col-span-1 sm:col-span-4 p-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-1 focus:ring-blue-500"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={idxObj.ticker || ''}
                                                        onChange={e => updateMarketIndexField(idxPos, 'ticker', e.target.value.toUpperCase())}
                                                        placeholder="SSMI.INDX"
                                                        className="col-span-1 sm:col-span-4 p-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-mono outline-none focus:ring-1 focus:ring-blue-500"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={idxObj.region || ''}
                                                        onChange={e => updateMarketIndexField(idxPos, 'region', e.target.value.toUpperCase())}
                                                        placeholder="CH"
                                                        className="col-span-1 sm:col-span-2 p-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-mono text-center outline-none focus:ring-1 focus:ring-blue-500"
                                                    />
                                                    <div className="col-span-1 sm:col-span-2 flex items-center justify-end gap-0.5">
                                                        <button
                                                            type="button"
                                                            disabled={idxPos === 0}
                                                            onClick={() => moveMarketIndex(idxPos, -1)}
                                                            className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 disabled:opacity-25 cursor-pointer"
                                                            title={safeT('btnMoveUp', 'Nach oben')}
                                                        >
                                                            <Icon name="ChevronUp" size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={idxPos === (localSettings.marketIndices || []).length - 1}
                                                            onClick={() => moveMarketIndex(idxPos, 1)}
                                                            className="p-1 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 disabled:opacity-25 cursor-pointer"
                                                            title={safeT('btnMoveDown', 'Nach unten')}
                                                        >
                                                            <Icon name="ChevronDown" size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeMarketIndex(idxPos)}
                                                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                                            title={safeT('btnDelete', 'Löschen')}
                                                        >
                                                            <Icon name="Trash" size={12} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="grid grid-cols-2 sm:grid-cols-12 gap-1.5 items-center pt-2 border-t border-gray-200 dark:border-slate-700">
                                            <input
                                                type="text"
                                                value={newIndexLabel}
                                                onChange={e => setNewIndexLabel(e.target.value)}
                                                placeholder={safeT('placeholderNewIndexName', 'Neuer Index (z.B. Nikkei 225)')}
                                                className="col-span-1 sm:col-span-4 p-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-1 focus:ring-blue-500"
                                            />
                                            <input
                                                type="text"
                                                value={newIndexTicker}
                                                onChange={e => setNewIndexTicker(e.target.value.toUpperCase())}
                                                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addMarketIndex(); } }}
                                                placeholder="N225.INDX"
                                                className="col-span-1 sm:col-span-4 p-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-mono outline-none focus:ring-1 focus:ring-blue-500"
                                            />
                                            <input
                                                type="text"
                                                value={newIndexRegion}
                                                onChange={e => setNewIndexRegion(e.target.value.toUpperCase())}
                                                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addMarketIndex(); } }}
                                                placeholder="JP"
                                                className="col-span-1 sm:col-span-2 p-1.5 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-mono text-center outline-none focus:ring-1 focus:ring-blue-500"
                                            />
                                            <button
                                                type="button"
                                                onClick={addMarketIndex}
                                                disabled={!newIndexTicker.trim()}
                                                className="col-span-1 sm:col-span-2 px-2 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                                            >
                                                <Icon name="Plus" size={12} />
                                                <span className="hidden sm:inline">{safeT('btnAddShort', 'Neu')}</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Firmen- & Banklogos (Offline-Cache) */}
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <label className="flex items-center gap-2.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={localSettings.showAssetLogos !== false}
                                                    onChange={e => setLocalSettings({ ...localSettings, showAssetLogos: e.target.checked })}
                                                    className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                                                />
                                                <span className="text-sm font-bold text-gray-700 dark:text-gray-200">
                                                    {safeT('settingsShowAssetLogos', 'Firmen- & Banklogos anzeigen (Offline-Cache)')}
                                                </span>
                                            </label>
                                            <div className="flex items-center gap-2 text-[11px]">
                                                <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono font-bold">
                                                    {Object.keys(data?.logoCache || {}).length} {safeT('labelLogosCached', 'Logos gecacht')}
                                                </span>
                                                {Object.keys(data?.logoCache || {}).length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            updateTreeData({ logoCache: {} });
                                                            if (showToast) showToast(safeT('msgLogoCacheCleared', 'Logo-Cache geleert.'), 'info');
                                                        }}
                                                        className="px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold cursor-pointer"
                                                    >
                                                        {safeT('btnClearCache', 'Cache leeren')}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                                {safeT('keyLogoDevApiKey', 'Logo.dev Publishable Key (Optional)')}
                                            </label>
                                            {renderSecretField('logodev', localSettings.finApiKeys?.logodev || '', e => updateFinApiKey('logodev', e.target.value), 'pk_...', true)}
                                            <p className="text-[10px] text-gray-400 mt-1">
                                                {safeT('descLogoDevApiKey', 'Aktien-, ETF- & Krypto-Logos werden automatisch via Elbstream Logo API (ohne Key) & EODHD geladen und lokal als 64×64 PNG gecacht. Ein kostenloser Logo.dev-Key erweitert optional die Trefferquote für Banken & Nischenwerte.')}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Basisverzeichnis & Automatisches Backup (RC15) */}
                            <div className="border-t border-gray-200 dark:border-slate-700 pt-6 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h4 className="font-bold text-xs text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
                                            <Icon name="FolderOpen" size={14} /> {safeT('settingsBaseDirTitle', 'Projekt-Basisverzeichnis & Automatisches Backup')}
                                        </h4>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                            {safeT('settingsBaseDirDesc', 'Hinterlege einmalig deinen Projektordner. Beim Speichern wird direkt dort gespeichert (inkl. automatischem Backup der alten Datei im Unterordner backups/). Ist der Ordner nicht auffindbar, fällt FinBundle automatisch auf das Standardverzeichnis zurück.')}
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl space-y-4">
                                    {/* Basisverzeichnis Status & Buttons */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                                {safeT('labelConfiguredBaseDir', 'Aktives Basisverzeichnis')}
                                            </div>
                                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                                    {baseDirStatus.connected
                                                        ? `📁 ${baseDirStatus.name}`
                                                        : safeT('labelStandardDirFallback', 'Standardverzeichnis (Dokumente / Browser-Standard)')}
                                                </span>
                                                {baseDirStatus.connected && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                                                        {safeT('badgeConnected', 'Verbunden')}
                                                    </span>
                                                )}
                                            </div>
                                            {!baseDirStatus.supported && (
                                                <p className="text-[10.5px] text-amber-600 dark:text-amber-400 mt-1">
                                                    {safeT('hintDirPickerUnsupported', 'Dein Browser/Gerät unterstützt keine direkte Ordner-Verknüpfung – es wird das Standardverzeichnis als Fallback genutzt. Lokale Sicherheits-Backups im App-Archiv bleiben trotzdem aktiv.')}
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                            {baseDirStatus.supported && (
                                                <button
                                                    type="button"
                                                    onClick={handlePickBaseDir}
                                                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                                                >
                                                    <Icon name="FolderOpen" size={13} />
                                                    <span>{baseDirStatus.connected ? safeT('btnChangeBaseDir', 'Ordner ändern') : safeT('btnSelectBaseDir', 'Basisverzeichnis wählen')}</span>
                                                </button>
                                            )}
                                            {baseDirStatus.connected && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={handleTestBaseDir}
                                                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 hover:border-blue-400 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                                                        title={safeT('btnTestBaseDirTooltip', 'Prüfen ob der Ordner erreichbar ist')}
                                                    >
                                                        {safeT('btnTestConnection', 'Prüfen')}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleClearBaseDir}
                                                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer transition-colors"
                                                        title={safeT('btnResetBaseDir', 'Auf Standardverzeichnis zurücksetzen')}
                                                    >
                                                        <Icon name="X" size={13} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Standard-Dateiname & Backup-Optionen */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-200 dark:border-slate-700">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                                {safeT('labelDefaultProjectFilename', 'Standard-Dateiname im Basisverzeichnis')}
                                            </label>
                                            <input
                                                type="text"
                                                value={localSettings.defaultProjectFileName || ''}
                                                onChange={e => setLocalSettings({ ...localSettings, defaultProjectFileName: e.target.value })}
                                                placeholder="FinBundle_Projekt"
                                                className="w-full p-2 text-xs font-mono rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                            <p className="text-[10px] text-gray-400 mt-1">
                                                {safeT('hintDefaultProjectFilename', 'Endung (.json / .zip) wird automatisch gemäss Speichermethode ergänzt.')}
                                            </p>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                                {safeT('labelMaxBackupCount', 'Anzahl aufbewahrter Backups (Rotation)')}
                                            </label>
                                            <select
                                                value={Number(localSettings.maxBackupCount) || 10}
                                                onChange={e => setLocalSettings({ ...localSettings, maxBackupCount: Number(e.target.value) || 10 })}
                                                className="w-full p-2 text-xs font-bold rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                                            >
                                                <option value={5}>5 Backups</option>
                                                <option value={10}>10 Backups ({safeT('labelRecommended', 'Empfohlen')})</option>
                                                <option value={20}>20 Backups</option>
                                                <option value={30}>30 Backups</option>
                                            </select>
                                        </div>
                                    </div>

                                    <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                                        <input
                                            type="checkbox"
                                            checked={localSettings.autoBackupOnSave !== false}
                                            onChange={e => setLocalSettings({ ...localSettings, autoBackupOnSave: e.target.checked })}
                                            className="w-4 h-4 mt-0.5 accent-blue-600 rounded cursor-pointer"
                                        />
                                        <span className="text-xs text-slate-700 dark:text-slate-200">
                                            <strong className="block">{safeT('labelAutoBackupOnSave', 'Vor jedem Überschreiben automatisch ein Backup der alten Projektdatei erstellen')}</strong>
                                            <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                                {safeT('descAutoBackupOnSave', 'Legt zeitgestempelte Kopien im Unterordner backups/ des Basisverzeichnisses sowie im lokalen Backup-Archiv an.')}
                                            </span>
                                        </span>
                                    </label>

                                    {/* Lokales Backup-Archiv (IndexedDB Sicherheitsnetz) */}
                                    <div className="pt-3 border-t border-gray-200 dark:border-slate-700 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                                <Icon name="History" size={13} className="text-blue-500" />
                                                <span>{safeT('labelLocalBackupArchive', 'Lokales Backup-Archiv')} ({localBackups.length})</span>
                                            </span>
                                            {localBackups.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={handleClearAllLocalBackups}
                                                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                                                >
                                                    {safeT('btnClearBackups', 'Archiv leeren')}
                                                </button>
                                            )}
                                        </div>
                                        {localBackups.length === 0 ? (
                                            <p className="text-[11px] text-gray-400 italic">
                                                {safeT('msgNoLocalBackups', 'Noch keine automatischen Backups im lokalen Archiv vorhanden.')}
                                            </p>
                                        ) : (
                                            <div className="max-h-40 overflow-y-auto space-y-1.5 finspa-scrollbar pr-1">
                                                {localBackups.map((bk) => (
                                                    <div key={bk.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs">
                                                        <div className="min-w-0">
                                                            <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                                {bk.backupName}
                                                            </div>
                                                            <div className="text-[10px] text-gray-400 font-mono">
                                                                {new Date(bk.createdAt).toLocaleString('de-CH')} • {(bk.size / 1024).toFixed(1)} KB
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDownloadLocalBackup(bk.id)}
                                                                className="px-2 py-1 rounded-md bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                                                                title={safeT('btnDownloadBackup', 'Backup herunterladen')}
                                                            >
                                                                <Icon name="Download" size={11} />
                                                                <span className="hidden sm:inline">{safeT('btnDownload', 'Laden')}</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteLocalBackup(bk.id)}
                                                                className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                                                title={safeT('btnDelete', 'Löschen')}
                                                            >
                                                                <Icon name="Trash" size={11} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-gray-200 dark:border-slate-700 pt-6">
                                <label className="block font-bold mb-4 text-sm text-gray-700 dark:text-gray-300">{safeT('labelSaveMethod', 'Speichermethode für Projekte')}</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div 
                                        className={`p-4 border-2 rounded-2xl cursor-pointer transition-all ${localSettings.saveMethod === 'plaintext' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700 hover:border-gray-300'}`}
                                        onClick={() => setLocalSettings({...localSettings, saveMethod: 'plaintext'})}
                                    >
                                        <div className="font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200"><Icon name="FileText" /> {safeT('savePlaintext', 'Klartext (JSON)')}</div>
                                        <div className="text-xs mt-1 text-gray-500 dark:text-gray-400">{safeT('savePlaintextDesc', 'Schnell, Standardformat, nicht verschlüsselt.')}</div>
                                    </div>
                                    <div 
                                        className={`p-4 border-2 rounded-2xl cursor-pointer transition-all ${localSettings.saveMethod === 'zip' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700 hover:border-gray-300'}`}
                                        onClick={() => setLocalSettings({...localSettings, saveMethod: 'zip'})}
                                    >
                                        <div className="font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200"><Icon name="Archive" /> {safeT('saveZip', 'Verschlüsseltes ZIP')}</div>
                                        <div className="text-xs mt-1 text-gray-500 dark:text-gray-400">{safeT('saveZipDesc', 'Sehr sicher, erfordert PIN beim Speichern und Laden.')}</div>
                                    </div>
                                </div>
                                
                                <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-xl">
                                    <p className="text-xs text-amber-800 dark:text-amber-400">
                                        <strong>{safeT('importantNotice', 'Wichtiger Hinweis:')}</strong> {safeT('zipWarning', 'Beim verschlüsselten ZIP wird das gesamte Projekt mittels AES-256 gesichert. FinBundle speichert diesen PIN niemals dauerhaft. Ohne den PIN sind die Daten unwiederbringlich verloren!')}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                    </div>
                </div>
                
                <div className="fb-sheet-footer px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex items-center justify-between gap-2.5 shrink-0">
                    <span className="text-[11px] font-mono text-gray-400 hidden sm:inline">FinBundle PRO v1.0.0 RC17 • Esc</span>
                    <div className={`flex items-center gap-2 ${isAndroidSheet ? 'w-full' : 'ml-auto'}`}>
                        <button type="button" onClick={() => setModalObj(null)} className="px-4 py-2 text-slate-700 dark:text-slate-200 font-bold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer">{safeT('btnCancel', 'Abbrechen')}</button>
                        <button type="button" onClick={handleSaveSettings} className={`px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${isAndroidSheet ? 'flex-1' : ''}`}><Icon name="Check" size={14} className="text-white" /><span>{safeT('btnSaveSettings', 'Einstellungen speichern')}</span></button>
                    </div>
                </div>
            </div>
        </div>
    );

    try {
        const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
        if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
            return rDom.createPortal(modalNode, document.body);
        }
    } catch (e) {}
    return modalNode;
};

module.exports = SettingsModal;