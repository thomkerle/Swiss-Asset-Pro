/**
 * @file OnboardingWizard.jsx
 * @description Adaptiver Erststart- & Profil-Einrichtungsassistent für FinBundle PRO (RC16 Welle 2).
 * - Ermöglicht sofortigen Import eines bestehenden Projekts (.json / .zip) zum Überspringen der Einrichtung.
 * - Führt dynamisch je nach Profil (Basis / Smart KI / PRO Investor) durch Region, Datenschutz,
 *   Basisverzeichnis, KI-Anbindung, EODHD/Indizes, Anlageprofil und optionale Starter-Konten.
 * - Vollständig 4-sprachig (DE/EN/FR/IT), Light- & Dark-Mode, Desktop & Android Touch-optimiert.
 */

const React = require('react');
const { useState, useMemo, useEffect, useRef } = React;

const getModule = (name, fallback) => {
  if (typeof window !== 'undefined' && window.__FinSPAModules) {
    const keys = Object.keys(window.__FinSPAModules);
    const foundKey = keys.find(k => k === name || k.endsWith('/' + name) || k.endsWith(name));
    if (foundKey && typeof window.require === 'function') {
      try { return window.require(foundKey); } catch (e) {}
    }
  }
  try { return typeof fallback === 'function' ? fallback() : fallback; } catch (e) { return {}; }
};

const Icon = getModule('Icons.jsx', () => require('./Icons.jsx')) || (({ name }) => <span>[{name}]</span>);
const FinBundleLogo = getModule('FinBundleLogo.jsx', () => require('./FinBundleLogo.jsx')) || (() => null);
const ProfileRegistry = getModule('ProfileRegistry.js', () => require('../profiles/ProfileRegistry.js')) || (typeof window !== 'undefined' && window.FinBundleProfiles) || null;
const JurisdictionRegistry = getModule('JurisdictionRegistry.js', () => require('../jurisdictions/JurisdictionRegistry.js')) || (typeof window !== 'undefined' && window.FinBundleJurisdictions) || null;
const ProjectStorageEngine = getModule('ProjectStorageEngine.js', () => require('../utils/ProjectStorageEngine.js')) || (typeof window !== 'undefined' && window.FinBundleStorage) || null;
const FormattedDateInput = getModule('FormattedDateInput.jsx', () => require('./FormattedDateInput.jsx')) || (({ value, onChange, className }) => <input type="date" value={value || ''} onChange={onChange} className={className} />);

const DEFAULT_INDICES_PRESET = [
  { id: 'idx_smi', label: 'SMI', ticker: 'SSMI.INDX', region: 'CH' },
  { id: 'idx_sp500', label: 'S&P 500', ticker: 'GSPC.INDX', region: 'US' },
  { id: 'idx_ndx', label: 'NASDAQ 100', ticker: 'NDX.INDX', region: 'US' },
  { id: 'idx_dax', label: 'DAX', ticker: 'GDAXI.INDX', region: 'DE' },
  { id: 'idx_stoxx', label: 'Euro Stoxx 50', ticker: 'STOXX50E.INDX', region: 'EU' },
  { id: 'idx_gold', label: 'Gold', ticker: 'XAUUSD.FOREX', region: 'FX/CMD' },
  { id: 'idx_btc', label: 'Bitcoin', ticker: 'BTC-USD.CC', region: 'CRYPTO' }
];

const CURRENCY_OPTIONS = ['CHF', 'EUR', 'USD', 'GBP', 'CAD', 'AUD', 'JPY', 'SEK', 'NOK', 'DKK'];

const COUNTRY_DEFAULT_CURRENCY_MAP = {
  CH: 'CHF',
  DE: 'EUR',
  AT: 'EUR',
  FR: 'EUR',
  IT: 'EUR',
  ES: 'EUR',
  UK: 'GBP',
  US: 'USD'
};

const detectInitialCountryFromLocale = () => {
  try {
    const raw = (typeof Intl !== 'undefined' && Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().locale)
      || (typeof navigator !== 'undefined' && navigator.language)
      || '';
    const norm = String(raw || '').trim().replace('_', '-');
    const parts = norm.split('-');
    const langPart = (parts[0] || '').toLowerCase();
    const regionPart = (parts[1] || '').toUpperCase();
    if (regionPart === 'CH') return 'CH';
    if (regionPart === 'DE') return 'DE';
    if (regionPart === 'AT') return 'AT';
    if (regionPart === 'FR') return 'FR';
    if (regionPart === 'IT') return 'IT';
    if (regionPart === 'ES') return 'ES';
    if (regionPart === 'GB' || regionPart === 'UK') return 'UK';
    if (regionPart === 'US') return 'US';
    if (langPart === 'fr') return 'FR';
    if (langPart === 'it') return 'IT';
    if (langPart === 'es') return 'ES';
    if (langPart === 'en') return 'US';
  } catch (e) {}
  return 'CH';
};

const getDefaultIndexTickersForCountry = (countryCode) => {
  const code = String(countryCode || 'CH').toUpperCase();
  if (code === 'DE' || code === 'AT') return ['GDAXI.INDX', 'STOXX50E.INDX', 'GSPC.INDX', 'NDX.INDX', 'XAUUSD.FOREX', 'BTC-USD.CC'];
  if (code === 'FR' || code === 'IT' || code === 'ES') return ['STOXX50E.INDX', 'GDAXI.INDX', 'GSPC.INDX', 'NDX.INDX', 'XAUUSD.FOREX', 'BTC-USD.CC'];
  if (code === 'US' || code === 'UK') return ['GSPC.INDX', 'NDX.INDX', 'STOXX50E.INDX', 'XAUUSD.FOREX', 'BTC-USD.CC'];
  return DEFAULT_INDICES_PRESET.map(i => i.ticker);
};

const OnboardingWizard = ({
  data,
  lang,
  setLang,
  theme,
  setTheme,
  isManualReopen = false,
  onImportProject,
  onComplete,
  onSkip,
  showToast,
  t
}) => {
  const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
  const existingSettings = data?.settings || {};
  const hasExistingData = Boolean(
    (Array.isArray(data?.banks) && data.banks.length > 0) ||
    ((data?.budget?.incomeSources?.length || 0) + (data?.budget?.expenses?.length || 0) + (data?.budget?.subscriptions?.length || 0) > 0)
  );

  const [stepId, setStepId] = useState(isManualReopen ? 'profile' : 'welcome');
  const [selectedProfile, setSelectedProfile] = useState(() => existingSettings.appProfile || 'pro_investor');

  const isFreshWizard = !isManualReopen && !hasExistingData && !existingSettings.onboardingCompleted;
  const initialDetectedCountry = isFreshWizard
    ? detectInitialCountryFromLocale()
    : (existingSettings.homeCountry || 'CH');
  const initialDetectedCurrency = isFreshWizard
    ? (COUNTRY_DEFAULT_CURRENCY_MAP[initialDetectedCountry] || 'CHF')
    : (existingSettings.baseCurrency || COUNTRY_DEFAULT_CURRENCY_MAP[initialDetectedCountry] || 'CHF');

  // Step 3: Region, Privacy & Storage
  const [homeCountry, setHomeCountry] = useState(initialDetectedCountry);
  const [baseCurrency, setBaseCurrency] = useState(initialDetectedCurrency);
  const [userName, setUserName] = useState(existingSettings.userName || '');
  const [address, setAddress] = useState(existingSettings.address || '');
  const [zip, setZip] = useState(existingSettings.zip || '');
  const [city, setCity] = useState(existingSettings.city || '');
  const [birthDate, setBirthDate] = useState(existingSettings.birthDate || '');
  const [saveMethod, setSaveMethod] = useState(existingSettings.saveMethod || 'plaintext');
  const [autoBackupOnSave, setAutoBackupOnSave] = useState(existingSettings.autoBackupOnSave !== false);
  const [baseDirName, setBaseDirName] = useState(existingSettings.baseDirectoryName || '');
  const [baseDirConnected, setBaseDirConnected] = useState(false);

  // Step 4: AI Configuration (Smart AI & PRO)
  const [aiMode, setAiMode] = useState(() => {
    const keys = existingSettings.aiApiKeys || {};
    if (keys.gemini || keys.openai || keys.anthropic) return 'cloud';
    return 'local';
  });
  const [aiKeys, setAiKeys] = useState({
    gemini: existingSettings.aiApiKeys?.gemini || '',
    openai: existingSettings.aiApiKeys?.openai || '',
    anthropic: existingSettings.aiApiKeys?.anthropic || ''
  });
  const [showKeyMap, setShowKeyMap] = useState({});
  const [ollamaCheckState, setOllamaCheckState] = useState('idle'); // 'idle' | 'checking' | 'online' | 'offline'
  const [ollamaModelCount, setOllamaModelCount] = useState(0);

  // Step 5: Market Data & Investor Profile (PRO)
  const [eodhdKey, setEodhdKey] = useState(existingSettings.finApiKeys?.eodhd || '');
  const [enableRunningBar, setEnableRunningBar] = useState(true);
  const [selectedIndexTickers, setSelectedIndexTickers] = useState(() => {
    const cur = Array.isArray(existingSettings.marketIndices) && existingSettings.marketIndices.length > 0
      ? existingSettings.marketIndices.map(i => String(i.ticker || '').toUpperCase())
      : getDefaultIndexTickersForCountry(initialDetectedCountry);
    return cur;
  });
  const [indicesTouched, setIndicesTouched] = useState(false);
  const [investorProfile, setInvestorProfile] = useState(() => ({
    riskProfile: existingSettings.investorProfile?.riskProfile || existingSettings.tradingAgentDefaults?.riskProfile || 'balanced',
    strategyFocus: existingSettings.investorProfile?.strategyFocus || 'balanced',
    horizonYears: Number(existingSettings.investorProfile?.horizonYears) || 15,
    targetCashPct: existingSettings.investorProfile?.targetCashPct ?? 10,
    monthlySavingsTarget: existingSettings.investorProfile?.monthlySavingsTarget ?? '',
    experienceLevel: existingSettings.investorProfile?.experienceLevel || 'intermediate',
    rebalancingTolerancePct: existingSettings.investorProfile?.rebalancingTolerancePct ?? 5,
    esgPreference: existingSettings.investorProfile?.esgPreference || 'neutral'
  }));
  const [enableTradingAgent, setEnableTradingAgent] = useState(existingSettings.tradingAgentEnabled !== false);
  const [tradingMandate, setTradingMandate] = useState(existingSettings.tradingAgentDefaults?.mandate || 'optimize');
  const [estvGuard, setEstvGuard] = useState(
    isFreshWizard ? (initialDetectedCountry === 'CH') : (existingSettings.tradingAgentDefaults?.estvGuard !== false)
  );

  // Step 6: Starter Accounts (only when project has no existing banks)
  const [createStarters, setCreateStarters] = useState(!hasExistingData);
  const [starterBankName, setStarterBankName] = useState(() => safeT('onbDefaultBankName', 'Meine Hausbank'));
  const [starterAccounts, setStarterAccounts] = useState({
    checking: true,
    savings: true,
    creditCard: false,
    pillar3a: false,
    depot: true
  });

  useEffect(() => {
    let cancelled = false;
    if (!ProjectStorageEngine?.getSavedBaseDirHandle) return;
    ProjectStorageEngine.getSavedBaseDirHandle().then(h => {
      if (!cancelled && h && h.name) {
        setBaseDirConnected(true);
        setBaseDirName(h.name);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isManualReopen && typeof onSkip === 'function') {
        onSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isManualReopen, onSkip]);

  // Dynamische Schritt-Liste gemäss gewähltem Profil
  const steps = useMemo(() => {
    const list = [];
    if (!isManualReopen) {
      list.push({ id: 'welcome', label: safeT('onbStepWelcome', 'Start'), icon: 'Sparkles' });
    }
    list.push({ id: 'profile', label: safeT('onbStepProfile', 'Profil'), icon: 'SlidersHorizontal' });
    list.push({ id: 'basics', label: safeT('onbStepBasics', 'Region & Schutz'), icon: 'Shield' });
    if (selectedProfile === 'ai_analyst' || selectedProfile === 'pro_investor') {
      list.push({ id: 'ai', label: safeT('onbStepAi', 'KI-Assistent'), icon: 'Cpu' });
    }
    if (selectedProfile === 'pro_investor') {
      list.push({ id: 'investor', label: safeT('onbStepInvestor', 'Börse & Anlageprofil'), icon: 'TrendingUp' });
    }
    list.push({ id: 'starter', label: safeT('onbStepFinish', 'Abschluss'), icon: 'CheckCircle' });
    return list;
  }, [selectedProfile, isManualReopen, lang]);

  const currentStepIdx = Math.max(0, steps.findIndex(s => s.id === stepId));
  const isFirstStep = currentStepIdx === 0;
  const isLastStep = currentStepIdx === steps.length - 1;

  const profilesMeta = useMemo(() => (
    ProfileRegistry?.getAllProfilesMeta ? ProfileRegistry.getAllProfilesMeta(lang) : []
  ), [lang]);

  const countries = useMemo(() => (
    JurisdictionRegistry?.listJurisdictions ? JurisdictionRegistry.listJurisdictions(lang) : [
      { code: 'CH', flag: '🇨🇭', name: 'Schweiz', defaultCurrency: 'CHF' },
      { code: 'DE', flag: '🇩🇪', name: 'Deutschland', defaultCurrency: 'EUR' },
      { code: 'AT', flag: '🇦🇹', name: 'Österreich', defaultCurrency: 'EUR' },
      { code: 'FR', flag: '🇫🇷', name: 'Frankreich', defaultCurrency: 'EUR' },
      { code: 'IT', flag: '🇮🇹', name: 'Italien', defaultCurrency: 'EUR' },
      { code: 'ES', flag: '🇪🇸', name: 'Spanien', defaultCurrency: 'EUR' },
      { code: 'UK', flag: '🇬🇧', name: 'Vereinigtes Königreich', defaultCurrency: 'GBP' },
      { code: 'US', flag: '🇺🇸', name: 'USA', defaultCurrency: 'USD' }
    ]
  ), [lang]);

  const selectedProfileMeta = useMemo(() => (
    ProfileRegistry?.getProfileMeta ? ProfileRegistry.getProfileMeta(selectedProfile, lang) : { name: selectedProfile, scriptName: '' }
  ), [selectedProfile, lang]);

  const handleCountryChange = (code) => {
    setHomeCountry(code);
    const match = countries.find(c => c.code === code);
    if (match && match.defaultCurrency) {
      setBaseCurrency(match.defaultCurrency);
    } else if (COUNTRY_DEFAULT_CURRENCY_MAP[code]) {
      setBaseCurrency(COUNTRY_DEFAULT_CURRENCY_MAP[code]);
    }
    if (!indicesTouched) {
      setSelectedIndexTickers(getDefaultIndexTickersForCountry(code));
    }
    setEstvGuard(code === 'CH');
  };

  const handlePickBaseDir = async () => {
    if (!ProjectStorageEngine?.pickBaseDirectory) return;
    const res = await ProjectStorageEngine.pickBaseDirectory();
    if (res.ok) {
      setBaseDirConnected(true);
      setBaseDirName(res.name);
      if (showToast) showToast(`${safeT('msgBaseDirSelected', 'Basisverzeichnis gesetzt')}: ${res.name}`, 'success');
    }
  };

  const handleCheckOllama = async () => {
    setOllamaCheckState('checking');
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch('http://localhost:11434/api/tags', { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      const cnt = Array.isArray(j?.models) ? j.models.length : 0;
      setOllamaModelCount(cnt);
      setOllamaCheckState('online');
    } catch (e) {
      setOllamaModelCount(0);
      setOllamaCheckState('offline');
    }
  };

  const toggleIndexTicker = (ticker) => {
    setIndicesTouched(true);
    setSelectedIndexTickers(prev => {
      if (prev.includes(ticker)) {
        return prev.length > 1 ? prev.filter(x => x !== ticker) : prev;
      }
      return [...prev, ticker];
    });
  };

  const goNext = () => {
    if (!isLastStep) {
      setStepId(steps[currentStepIdx + 1].id);
    }
  };

  const goBack = () => {
    if (!isFirstStep) {
      setStepId(steps[currentStepIdx - 1].id);
    }
  };

  const handleFinish = () => {
    const baseSettings = ProfileRegistry?.buildProfileSettingsPatch
      ? ProfileRegistry.buildProfileSettingsPatch(existingSettings, selectedProfile)
      : { ...existingSettings, appProfile: selectedProfile, profileOverrides: {} };

    const activePackObj = JurisdictionRegistry?.getJurisdictionPack ? JurisdictionRegistry.getJurisdictionPack(homeCountry) : null;
    const validEmpOpts = activePackObj?.pension?.employmentOptions || [];
    const defaultEmpStatus = homeCountry === 'CH'
      ? (existingSettings.employmentStatus || 'employed')
      : (validEmpOpts.some(o => o.id === existingSettings.employmentStatus) ? existingSettings.employmentStatus : (validEmpOpts[0]?.id || 'single'));

    const marketIndices = DEFAULT_INDICES_PRESET.filter(item => selectedIndexTickers.includes(item.ticker));
    const finalSettings = {
      ...baseSettings,
      language: lang,
      homeCountry,
      baseCurrency,
      employmentStatus: defaultEmpStatus,
      fxSparklinePair: null,
      userName: userName.trim(),
      address: address.trim(),
      zip: zip.trim(),
      city: city.trim(),
      birthDate: birthDate || '',
      saveMethod,
      autoBackupOnSave,
      baseDirectoryName: baseDirConnected ? baseDirName : (existingSettings.baseDirectoryName || ''),
      onboardingCompleted: true,
      aiApiKeys: {
        ...(existingSettings.aiApiKeys || {}),
        gemini: aiKeys.gemini.trim(),
        openai: aiKeys.openai.trim(),
        anthropic: aiKeys.anthropic.trim()
      },
      finApiKeys: {
        ...(existingSettings.finApiKeys || {}),
        eodhd: eodhdKey.trim()
      },
      marketIndices: marketIndices.length > 0 ? marketIndices : DEFAULT_INDICES_PRESET,
      investorProfile: {
        ...investorProfile,
        targetCashPct: Math.max(0, Math.min(100, Number(investorProfile.targetCashPct) || 0)),
        horizonYears: Number(investorProfile.horizonYears) || 15
      },
      tradingAgentEnabled: selectedProfile === 'pro_investor' ? Boolean(enableTradingAgent) : false,
      tradingAgentDefaults: {
        ...(existingSettings.tradingAgentDefaults || {}),
        mandate: tradingMandate,
        riskProfile: investorProfile.riskProfile || 'balanced',
        estvGuard: Boolean(estvGuard)
      }
    };

    // Optionale Starter-Konten nur erstellen, wenn Projekt noch leer ist
    let starterBanks = null;
    if (!hasExistingData && createStarters) {
      const uid = (p) => `${p}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const cashChildren = [];
      const starterCheckingLabel = (homeCountry === 'DE' || homeCountry === 'AT')
        ? safeT('onbStarterCheckingDE', 'Girokonto')
        : safeT('onbStarterChecking', 'Privatkonto');
      const starterSavingsLabel = (homeCountry === 'DE' || homeCountry === 'AT')
        ? safeT('onbStarterSavingsDE', 'Tagesgeld / Sparkonto')
        : safeT('onbStarterSavings', 'Sparkonto');
      const starterPensionLabel = homeCountry === 'CH'
        ? safeT('onbStarter3aCH', 'Säule 3a Konto')
        : (JurisdictionRegistry?.getAssetClassLabel
            ? JurisdictionRegistry.getAssetClassLabel(homeCountry, 'pension_3a_cash', lang, safeT('onbStarterPensionGen', 'Vorsorgekonto'))
            : safeT('onbStarterPensionGen', 'Vorsorgekonto'));

      if (starterAccounts.checking) {
        cashChildren.push({
          id: uid('asset'),
          name: starterCheckingLabel,
          type: 'asset',
          assetClass: 'cash',
          currency: baseCurrency,
          exchangeRate: 1,
          isLiquid: true,
          isArchived: false,
          balances: [],
          bookings: []
        });
      }
      if (starterAccounts.savings) {
        cashChildren.push({
          id: uid('asset'),
          name: starterSavingsLabel,
          type: 'asset',
          assetClass: 'cash',
          currency: baseCurrency,
          exchangeRate: 1,
          isLiquid: true,
          isArchived: false,
          balances: [],
          bookings: []
        });
      }
      if (starterAccounts.creditCard) {
        cashChildren.push({
          id: uid('asset'),
          name: safeT('onbStarterCreditCard', 'Kreditkarte'),
          type: 'asset',
          assetClass: 'credit_card',
          currency: baseCurrency,
          exchangeRate: 1,
          cardLimit: 5000,
          isLiquid: true,
          isArchived: false,
          balances: [],
          bookings: []
        });
      }

      const bankCategories = [];
      if (cashChildren.length > 0) {
        bankCategories.push({
          id: uid('cat'),
          name: safeT('onbStarterCatCash', 'Konten & Karten'),
          type: 'category',
          isArchived: false,
          children: cashChildren
        });
      }

      if ((selectedProfile === 'ai_analyst' || selectedProfile === 'pro_investor') && starterAccounts.pillar3a) {
        bankCategories.push({
          id: uid('cat'),
          name: safeT('onbStarterCatPension', 'Vorsorge'),
          type: 'category',
          isArchived: false,
          children: [{
            id: uid('asset'),
            name: starterPensionLabel,
            type: 'asset',
            assetClass: 'pension_3a_cash',
            currency: baseCurrency,
            exchangeRate: 1,
            isLiquid: false,
            isArchived: false,
            balances: [],
            bookings: []
          }]
        });
      }

      if (selectedProfile === 'pro_investor' && starterAccounts.depot) {
        bankCategories.push({
          id: uid('cat'),
          name: safeT('onbStarterCatDepot', 'Wertschriftendepot'),
          type: 'category',
          isArchived: false,
          children: [{
            id: uid('asset'),
            name: safeT('onbStarterEtf', 'Welt-ETF (Vorlage)'),
            type: 'asset',
            assetClass: 'fund',
            currency: baseCurrency,
            exchangeRate: 1,
            isLiquid: true,
            isArchived: false,
            ticker: '',
            isin: '',
            balances: [],
            bookings: []
          }]
        });
      }

      if (bankCategories.length > 0) {
        starterBanks = [{
          id: uid('bank'),
          name: starterBankName.trim() || safeT('onbDefaultBankName', 'Meine Hausbank'),
          type: 'bank',
          isArchived: false,
          children: bankCategories
        }];
      }
    }

    if (typeof onComplete === 'function') {
      onComplete({
        settings: finalSettings,
        starterBanks,
        enableRunningBar: selectedProfile === 'pro_investor' && Boolean(eodhdKey.trim()) && enableRunningBar
      });
    }
  };

  const renderSecretInput = (keyId, label, val, onChange, placeholder) => {
    const shown = Boolean(showKeyMap[keyId]);
    return (
      <div>
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">{label}</label>
        <div className="relative">
          <input
            type={shown ? 'text' : 'password'}
            value={val}
            onChange={onChange}
            placeholder={placeholder}
            className="w-full p-2.5 pr-9 text-xs font-mono rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            onClick={() => setShowKeyMap(prev => ({ ...prev, [keyId]: !prev[keyId] }))}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
          >
            <Icon name={shown ? 'EyeOff' : 'Eye'} size={14} />
          </button>
        </div>
      </div>
    );
  };

  const colorMap = {
    emerald: {
      active: 'border-emerald-500 bg-emerald-50/75 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20',
      icon: 'bg-emerald-600 text-white',
      badge: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
    },
    indigo: {
      active: 'border-indigo-500 bg-indigo-50/75 dark:bg-indigo-950/30 ring-2 ring-indigo-500/20',
      icon: 'bg-indigo-600 text-white',
      badge: 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300'
    },
    blue: {
      active: 'border-blue-500 bg-blue-50/75 dark:bg-blue-950/30 ring-2 ring-blue-500/20',
      icon: 'bg-blue-600 text-white',
      badge: 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
    }
  };

  const importFileInputRef = useRef(null);
  const isAndroidRuntime = Boolean(
    typeof window !== 'undefined' &&
    (window.__finbundleActivePlatform?.isAndroid || /android/i.test(navigator.userAgent || '') || (window.Capacitor?.getPlatform?.() === 'android'))
  );
  const canUseOpenPicker = !isAndroidRuntime && typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function' && !(ProjectStorageEngine && !ProjectStorageEngine.supportsOpenFilePicker());

  const isAndroidSheet = Boolean(
    typeof window !== 'undefined' &&
    (window.__finbundleActivePlatform?.useMobileShell || window.__finbundleActivePlatform?.isAndroid || window.innerWidth < 768)
  );

  return (
    <div className="fixed inset-0 z-[210] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-hidden">
      <div
        data-android-sheet={isAndroidSheet ? 'true' : undefined}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[96vw] lg:max-w-4xl max-h-[92vh] border border-slate-200 dark:border-slate-700/90 flex flex-col overflow-hidden"
      >
        <div className="bg-slate-950 text-white border-b border-slate-800 shrink-0 px-4 sm:px-6 py-3.5">
          <div className="flex items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center p-1 shadow-sm shrink-0">
              <FinBundleLogo className="w-full h-full" inverted={true} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-black text-sm sm:text-base tracking-tight">FinBundle <span className="text-sky-400">PRO</span></span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/20 text-sky-300 border border-blue-400/30">
                  RC17
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {safeT('onbHeaderSubtitle', 'Einrichtungsassistent · 100 % Lokal & Privat')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex bg-slate-900 border border-slate-800 rounded-lg p-0.5">
              {['de', 'en', 'fr', 'it'].map(code => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang && setLang(code)}
                  className={`px-2 py-1 rounded-md text-[10px] font-black uppercase cursor-pointer transition-colors ${
                    lang === code ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setTheme && setTheme(theme === 'light' ? 'dark' : 'light')}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
              title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            >
              <Icon name={theme === 'light' ? 'Moon' : 'Sun'} size={14} />
            </button>
            {typeof onSkip === 'function' && (
              <button
                type="button"
                onClick={onSkip}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white text-[11px] font-bold cursor-pointer"
                title={safeT('onbBtnSkip', 'Überspringen')}
              >
                {isManualReopen ? <Icon name="X" size={14} /> : safeT('onbBtnSkip', 'Überspringen')}
              </button>
            )}
          </div>
          </div>
        </div>

        {/* Stepper Bar */}
        <div className="px-4 sm:px-6 py-2.5 bg-gray-50 dark:bg-slate-950/60 border-b border-gray-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {steps.map((st, idx) => {
            const isActive = st.id === stepId;
            const isDone = idx < currentStepIdx;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStepId(st.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : (isDone
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-gray-200/60 dark:hover:bg-slate-800')
                }`}
              >
                <span className={`w-4 h-4 rounded-full text-[10px] font-mono flex items-center justify-center ${
                  isActive ? 'bg-white/20 text-white' : (isDone ? 'bg-emerald-500 text-white' : 'bg-gray-200 dark:bg-slate-800 text-slate-500')
                }`}>
                  {isDone ? '✓' : (idx + 1)}
                </span>
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>

        {/* Step Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 finspa-scrollbar space-y-5">

          {/* STEP 1: WELCOME & DIRECT IMPORT */}
          {stepId === 'welcome' && (
            <div className="max-w-3xl mx-auto py-2 sm:py-4 space-y-6">
              <div className="text-center space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                  <Icon name="Lock" size={12} />
                  <span>{safeT('onbLocalFirstBadge', '100 % Local-First · Keine Cloud-Pflicht · Deine Daten bleiben bei dir')}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {safeT('onbWelcomeTitle', 'Willkommen bei FinBundle PRO')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
                  {safeT('onbWelcomeDesc', 'Möchtest du direkt eine bestehende FinBundle-Projektdatei öffnen oder FinBundle in wenigen Schritten optimal auf deinen Bedarf (Basis, Smart KI oder PRO Investor) einrichten?')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Option A: Neu einrichten */}
                <button
                  type="button"
                  onClick={() => setStepId('profile')}
                  className="text-left p-5 rounded-2xl border-2 border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-950/50 transition-all cursor-pointer flex flex-col gap-3 shadow-sm"
                >
                  <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                    <Icon name="SlidersHorizontal" size={22} />
                  </div>
                  <div>
                    <div className="font-black text-base text-slate-900 dark:text-white">
                      {safeT('onbChoiceSetupTitle', 'Neues Profil einrichten')}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {safeT('onbChoiceSetupDesc', 'Wähle dein Nutzungsprofil (Basis, Smart KI oder PRO Investor), passe Design, Speicherort sowie optional KI & Anlageprofil an.')}
                    </p>
                  </div>
                  <div className="mt-auto pt-2 text-xs font-black text-blue-600 dark:text-blue-400 flex items-center gap-1">
                    <span>{safeT('onbBtnStartWizard', 'Einrichtung starten')}</span>
                    <Icon name="ArrowRight" size={14} />
                  </div>
                </button>

                {/* Option B: Bestehendes Projekt öffnen (überspringt Assistent — Android- & Desktop-zuverlässig) */}
                <div className="relative flex flex-col">
                  <button
                    type="button"
                    onClick={() => {
                      if (canUseOpenPicker) {
                        if (onImportProject) onImportProject();
                      } else if (importFileInputRef.current) {
                        importFileInputRef.current.value = '';
                        importFileInputRef.current.click();
                      }
                    }}
                    className="h-full text-left p-5 rounded-2xl border-2 border-gray-200 dark:border-slate-700 bg-gray-50/80 dark:bg-slate-800/50 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-all cursor-pointer flex flex-col gap-3"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                      <Icon name="FolderOpen" size={22} />
                    </div>
                    <div>
                      <div className="font-black text-base text-slate-900 dark:text-white">
                        {safeT('onbChoiceImportTitle', 'Bestehendes Projekt öffnen')}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {safeT('onbChoiceImportDesc', 'Importiere deine bestehende .json- oder verschlüsselte .zip-Projektdatei und überspringe alle Einrichtungsschritte.')}
                      </p>
                    </div>
                    <div className="mt-auto pt-2 text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span>{safeT('onbBtnOpenExisting', 'Projektdatei wählen (.json / .zip)')}</span>
                      <Icon name="ArrowRight" size={14} />
                    </div>
                  </button>
                  <input
                    ref={importFileInputRef}
                    type="file"
                    accept={isAndroidRuntime ? "*/*" : ".json,.zip,application/json,application/zip,application/x-zip-compressed"}
                    className="sr-only"
                    onChange={(e) => {
                      if (onImportProject) onImportProject(e);
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PROFILE & DYNAMIC DESIGN SELECTION */}
          {stepId === 'profile' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  {safeT('onbProfileTitle', 'Wie möchtest du FinBundle PRO nutzen?')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {safeT('onbProfileSubtitle', 'Das passende Design-Skript wird dynamisch geladen und passt Menüs, Oberfläche & Android-Bedienung an. Du kannst das Profil später jederzeit verlustfrei in den Einstellungen wechseln.')}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                {profilesMeta.map(prof => {
                  const isSel = selectedProfile === prof.id;
                  const cs = colorMap[prof.color] || colorMap.blue;
                  return (
                    <div
                      key={prof.id}
                      onClick={() => setSelectedProfile(prof.id)}
                      className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-2.5 ${
                        isSel
                          ? cs.active
                          : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-gray-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isSel ? cs.icon : 'bg-gray-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                            <Icon name={prof.icon} size={18} />
                          </div>
                          <div className="min-w-0">
                            <div className="font-black text-sm text-slate-900 dark:text-white leading-tight">{prof.name}</div>
                            <div className="font-mono text-[10px] text-slate-400 truncate mt-0.5">{prof.scriptName}</div>
                          </div>
                        </div>
                        {isSel && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${cs.badge}`}>
                            {safeT('badgeActive', 'Aktiv')}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {prof.tagline}
                      </p>

                      <ul className="space-y-1.5 mt-auto pt-2.5 border-t border-gray-200/70 dark:border-slate-800">
                        {(prof.highlights || []).map((hl, i) => (
                          <li key={i} className="text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                            <Icon name="Check" size={12} className="text-emerald-500 shrink-0" />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: REGION, PRIVACY & BASE DIRECTORY */}
          {stepId === 'basics' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  {safeT('onbBasicsTitle', 'Region, Datenschutz & Speicherort')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {safeT('onbBasicsSubtitle', 'Alle Angaben bleiben ausschliesslich lokal auf deinem Gerät und können später unter Einstellungen angepasst werden.')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {safeT('labelHomeCountry', 'Heimatland / Steuer- & Vorsorgesystem')}
                  </label>
                  <select
                    value={homeCountry}
                    onChange={e => handleCountryChange(e.target.value)}
                    className="w-full p-2.5 text-sm font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {countries.map(c => (
                      <option key={c.code} value={c.code}>{c.flag} {c.name} ({c.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {safeT('labelBaseCurrency', 'Basiswährung')}
                  </label>
                  <select
                    value={baseCurrency}
                    onChange={e => setBaseCurrency(e.target.value)}
                    className="w-full p-2.5 text-sm font-mono font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {[baseCurrency, ...CURRENCY_OPTIONS.filter(c => c !== baseCurrency)].map(cur => (
                      <option key={cur} value={cur}>{cur}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    {safeT('labelOwnerName', 'Name des Inhabers')} <span className="font-normal text-slate-400">({safeT('labelOptional', 'optional')})</span>
                  </label>
                  <input
                    type="text"
                    value={userName}
                    onChange={e => setUserName(e.target.value)}
                    placeholder={safeT('placeholderOwnerName', 'z.B. Max Mustermann')}
                    className="w-full p-2.5 text-sm rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {selectedProfile !== 'bookkeeper' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      {safeT('labelBirthDate', 'Geburtsdatum (Pensionsplanung)')} <span className="font-normal text-slate-400">({safeT('labelOptional', 'optional')})</span>
                    </label>
                    <FormattedDateInput
                      settings={{ homeCountry, dateFormat: 'auto' }}
                      value={birthDate}
                      onChange={e => setBirthDate(e.target.value)}
                      className="w-full p-2.5 text-sm font-mono rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              {selectedProfile !== 'bookkeeper' && (
                <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/50 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
                    <Icon name="Shield" size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>{safeT('onbPrivacyAddressTitle', 'Optionale Adresse für automatische PDF- & KI-Schwärzung')}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                    <input
                      type="text"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      placeholder={safeT('placeholderStreetAddress', 'z.B. Bahnhofstrasse 12a')}
                      className="sm:col-span-3 p-2 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      value={zip}
                      onChange={e => setZip(e.target.value)}
                      placeholder={safeT('placeholderZipCode', 'PLZ')}
                      className="sm:col-span-1 p-2 text-xs font-mono rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      placeholder={safeT('placeholderCity', 'Ort / Gemeinde')}
                      className="sm:col-span-2 p-2 text-xs rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* Speicherort & Auto-Backup */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Icon name="FolderOpen" size={14} className="text-blue-500" />
                      <span>{safeT('settingsBaseDirTitle', 'Projekt-Basisverzeichnis & Automatisches Backup')}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {baseDirConnected
                        ? `📁 ${baseDirName}`
                        : safeT('labelStandardDirFallback', 'Standardverzeichnis (Dokumente / Browser-Standard)')}
                    </div>
                  </div>
                  {ProjectStorageEngine?.supportsDirectoryPicker?.() && (
                    <button
                      type="button"
                      onClick={handlePickBaseDir}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Icon name="FolderOpen" size={13} />
                      <span>{baseDirConnected ? safeT('btnChangeBaseDir', 'Ordner ändern') : safeT('btnSelectBaseDir', 'Basisverzeichnis wählen')}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-200 dark:border-slate-700 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={autoBackupOnSave}
                      onChange={e => setAutoBackupOnSave(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                    />
                    <span>{safeT('onbAutoBackupShort', 'Automatisches Backup vor jedem Speichern')}</span>
                  </label>
                  <div className="inline-flex rounded-lg border border-gray-200 dark:border-slate-700 overflow-hidden text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSaveMethod('plaintext')}
                      className={`px-2.5 py-1 cursor-pointer ${saveMethod === 'plaintext' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}
                    >
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => setSaveMethod('zip')}
                      className={`px-2.5 py-1 cursor-pointer ${saveMethod === 'zip' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'}`}
                    >
                      ZIP (AES-256)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: AI SETUP (Smart AI & PRO) */}
          {stepId === 'ai' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  {safeT('onbAiTitle', 'KI-Assistent & Dokumenten-Scanner konfigurieren')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {safeT('onbAiSubtitle', 'Nutze FinBundle komplett offline mit lokalem Ollama oder verbinde optional Cloud-Modelle mit aktivem Privacy-Shield (du kannst diesen Schritt jederzeit überspringen).')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'local', icon: 'Server', title: safeT('onbAiModeLocal', '100 % Lokal (Ollama)'), desc: safeT('onbAiModeLocalDesc', 'Maximale Privatsphäre via localhost:11434 – kein API-Key nötig.') },
                  { id: 'cloud', icon: 'Cloud', title: safeT('onbAiModeCloud', 'Cloud-KI (Privacy-Shield)'), desc: safeT('onbAiModeCloudDesc', 'Gemini, Claude oder ChatGPT – Beträge & Klarnamen bleiben lokal.') },
                  { id: 'later', icon: 'Clock', title: safeT('onbAiModeLater', 'Später einrichten'), desc: safeT('onbAiModeLaterDesc', 'Ohne KI-Key starten und jederzeit in den Einstellungen ergänzen.') }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAiMode(opt.id)}
                    className={`text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer space-y-1.5 ${
                      aiMode === opt.id
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                        : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-black text-xs sm:text-sm text-slate-900 dark:text-white">
                      <Icon name={opt.icon} size={15} className={aiMode === opt.id ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'} />
                      <span>{opt.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {aiMode === 'local' && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {safeT('onbOllamaCheckTitle', 'Lokale Ollama-Verbindung prüfen (localhost:11434)')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {ollamaCheckState === 'online'
                        ? safeT('onbOllamaOnline', '✓ Ollama erreichbar ({n} Modell(e) gefunden)').replace('{n}', ollamaModelCount)
                        : (ollamaCheckState === 'offline'
                            ? safeT('onbOllamaOffline', 'Ollama antwortet aktuell nicht – kein Problem, du kannst es jederzeit später starten.')
                            : safeT('onbOllamaIdle', 'Empfohlene Modelle: qwen3-coder:30b, gpt-oss:20b oder qwen2.5-coder:14b'))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckOllama}
                    disabled={ollamaCheckState === 'checking'}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Icon name="RefreshCw" size={13} className={ollamaCheckState === 'checking' ? 'animate-spin' : ''} />
                    <span>{safeT('btnTestConnection', 'Prüfen')}</span>
                  </button>
                </div>
              )}

              {aiMode === 'cloud' && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 space-y-3">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1.5">
                    <Icon name="ShieldCheck" size={14} />
                    <span>{safeT('onbCloudKeysLocalHint', 'API-Keys werden nur lokal gespeichert und niemals an Dritte oder KI-Widgets weitergegeben.')}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {renderSecretInput('gemini', 'Google Gemini API-Key', aiKeys.gemini, e => setAiKeys({ ...aiKeys, gemini: e.target.value }), 'AIza...')}
                    {renderSecretInput('openai', 'OpenAI API-Key', aiKeys.openai, e => setAiKeys({ ...aiKeys, openai: e.target.value }), 'sk-...')}
                    {renderSecretInput('anthropic', 'Anthropic Claude API-Key', aiKeys.anthropic, e => setAiKeys({ ...aiKeys, anthropic: e.target.value }), 'sk-ant-...')}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: MARKET DATA & INVESTOR PROFILE (PRO ONLY) */}
          {stepId === 'investor' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  {safeT('onbInvestorTitle', 'Börsendaten (EODHD) & dein persönliches Anlageprofil')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {safeT('onbInvestorSubtitle', 'Verbinde optional Live-Börsendaten und hinterlege deine Anlagestrategie für Markt-Puls, Rebalancing und den KI Trading Agent.')}
                </p>
              </div>

              {/* EODHD & Markt-Puls Indizes */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  {renderSecretInput('eodhd', safeT('keyEodhdApiKey', 'EODHD API-Key (optional)'), eodhdKey, e => setEodhdKey(e.target.value), '65a...')}
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableRunningBar}
                      onChange={e => setEnableRunningBar(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                    />
                    <span>{safeT('onbEnableRunningBar', 'Börsen-Laufband bei vorhandenem Key aktivieren')}</span>
                  </label>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    {safeT('onbSelectIndicesLbl', 'Indizes für deinen zentralen Markt-Puls (wählbar)')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_INDICES_PRESET.map(idx => {
                      const active = selectedIndexTickers.includes(idx.ticker);
                      return (
                        <button
                          key={idx.ticker}
                          type="button"
                          onClick={() => toggleIndexTicker(idx.ticker)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'bg-white dark:bg-slate-900 border-gray-300 dark:border-slate-600 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {idx.label} <span className="font-mono text-[9.5px] opacity-80">({idx.region})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Persönliches Anlageprofil */}
              <div className="space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                  <Icon name="Target" size={14} />
                  <span>{safeT('settingsInvestorProfileTitle', 'Persönliches Anlageprofil')}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'conservative', label: safeT('riskConservative', 'Konservativ') },
                    { id: 'balanced', label: safeT('riskBalanced', 'Ausgewogen') },
                    { id: 'growth', label: safeT('riskGrowth', 'Wachstum') },
                    { id: 'aggressive', label: safeT('riskAggressive', 'Offensiv') }
                  ].map(r => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setInvestorProfile({ ...investorProfile, riskProfile: r.id })}
                      className={`p-2.5 rounded-xl border-2 text-xs font-bold text-center transition-all cursor-pointer ${
                        investorProfile.riskProfile === r.id
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {safeT('labelStrategyFocus', 'Strategie-Fokus')}
                    </label>
                    <select
                      value={investorProfile.strategyFocus}
                      onChange={e => setInvestorProfile({ ...investorProfile, strategyFocus: e.target.value })}
                      className="w-full p-2 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="dividend">{safeT('stratDividend', 'Dividenden & Passiver Cashflow')}</option>
                      <option value="balanced">{safeT('stratBalanced', 'Ausgewogen (Core-Satellite)')}</option>
                      <option value="growth">{safeT('stratGrowth', 'Langfristiges Wachstum (ETF / Tech)')}</option>
                      <option value="preservation">{safeT('stratPreservation', 'Vermögenserhalt & Liquidität')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {safeT('labelInvestmentHorizon', 'Anlagehorizont')}
                    </label>
                    <select
                      value={investorProfile.horizonYears}
                      onChange={e => setInvestorProfile({ ...investorProfile, horizonYears: Number(e.target.value) })}
                      className="w-full p-2 text-xs font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value={3}>{safeT('horizonShort', 'Kurzfristig (1–3 Jahre)')}</option>
                      <option value={7}>{safeT('horizonMedium', 'Mittelfristig (4–8 Jahre)')}</option>
                      <option value={15}>{safeT('horizonLong', 'Langfristig (10–20 Jahre)')}</option>
                      <option value={25}>{safeT('horizonVeryLong', 'Sehr langfristig (20+ Jahre)')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      {safeT('labelTargetCashPct', 'Ziel-Cash-Quote (%)')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={investorProfile.targetCashPct}
                      onChange={e => setInvestorProfile({ ...investorProfile, targetCashPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                      className="w-full p-2 text-xs font-mono font-bold rounded-xl border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Optional: Trading Agent */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableTradingAgent}
                      onChange={e => setEnableTradingAgent(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                    />
                    <span>{safeT('onbEnableTradingAgent', 'KI Trading Agent (Depot-Analyse & Watchlist-Ideen) aktivieren')}</span>
                  </label>
                  {enableTradingAgent && (
                    <div className="flex items-center gap-2">
                      <select
                        value={tradingMandate}
                        onChange={e => setTradingMandate(e.target.value)}
                        className="p-1.5 text-xs font-bold rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <option value="optimize">{safeT('taMandateOptimize', 'Depot optimieren')}</option>
                        <option value="rebalance">{safeT('taMandateRebalance', 'Rebalancing')}</option>
                        <option value="income">{safeT('taMandateIncome', 'Dividenden & Cashflow')}</option>
                      </select>
                      {homeCountry === 'CH' && (
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={estvGuard}
                            onChange={e => setEstvGuard(e.target.checked)}
                            className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                          />
                          <span>ESTV-Guard</span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: STARTER ACCOUNTS & SUMMARY */}
          {stepId === 'starter' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  {safeT('onbFinishTitle', 'Alles bereit für den Start!')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {safeT('onbFinishSubtitle', 'Prüfe kurz deine Zusammenfassung. Das gewählte Design-Skript wird sofort aktiviert.')}
                </p>
              </div>

              {/* Zusammenfassung */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold uppercase text-slate-400">{safeT('onbSumProfile', 'Profil & Design')}</div>
                  <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5 truncate">{selectedProfileMeta.name}</div>
                  <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 truncate">{selectedProfileMeta.scriptName}</div>
                </div>
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold uppercase text-slate-400">{safeT('onbSumRegion', 'Region & Währung')}</div>
                  <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5">{homeCountry} · {baseCurrency}</div>
                  <div className="text-[10px] text-slate-500">{saveMethod === 'zip' ? 'ZIP (AES-256)' : 'JSON'}</div>
                </div>
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold uppercase text-slate-400">{safeT('onbSumStorage', 'Speicher & Backup')}</div>
                  <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5 truncate">
                    {baseDirConnected ? `📁 ${baseDirName}` : safeT('onbSumStandardDir', 'Standardordner')}
                  </div>
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    {autoBackupOnSave ? safeT('onbSumBackupOn', 'Auto-Backup aktiv') : safeT('onbSumBackupOff', 'Auto-Backup aus')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold uppercase text-slate-400">{safeT('onbSumExtras', 'KI & Börse')}</div>
                  <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5 truncate">
                    {selectedProfile === 'bookkeeper'
                      ? safeT('onbSumCleanMode', 'Schlanker Fokus')
                      : (selectedProfile === 'ai_analyst'
                          ? (aiMode === 'cloud' ? 'Cloud-KI' : 'Ollama Lokal')
                          : `${investorProfile.riskProfile} · ${selectedIndexTickers.length} Indizes`)}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {selectedProfile === 'pro_investor' && eodhdKey.trim() ? 'EODHD ✓' : 'Local-First ✓'}
                  </div>
                </div>
              </div>

              {hasExistingData ? (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
                  <Icon name="CheckCircle" size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {safeT('onbExistingDataSafe', 'Deine bestehenden Konten, Buchungen und Budgetdaten bleiben beim Anwenden des Profils vollständig erhalten.')}
                  </span>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 space-y-3">
                  <label className="flex items-center gap-2.5 text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createStarters}
                      onChange={e => setCreateStarters(e.target.checked)}
                      className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                    />
                    <span>{safeT('onbCreateStartersTitle', 'Optional: Direkt mit Vorlage-Konten starten')}</span>
                  </label>

                  {createStarters && (
                    <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-slate-700">
                      <div className="max-w-sm">
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                          {safeT('onbStarterBankLabel', 'Name deiner ersten Bank / deines Brokers')}
                        </label>
                        <input
                          type="text"
                          value={starterBankName}
                          onChange={e => setStarterBankName(e.target.value)}
                          className="w-full p-2 text-xs font-bold rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {[
                          { key: 'checking', label: (homeCountry === 'DE' || homeCountry === 'AT') ? safeT('onbStarterCheckingDE', 'Girokonto') : safeT('onbStarterChecking', 'Privatkonto'), show: true },
                          { key: 'savings', label: (homeCountry === 'DE' || homeCountry === 'AT') ? safeT('onbStarterSavingsDE', 'Tagesgeld / Sparkonto') : safeT('onbStarterSavings', 'Sparkonto'), show: true },
                          { key: 'creditCard', label: safeT('onbStarterCreditCard', 'Kreditkarte'), show: true },
                          { key: 'pillar3a', label: homeCountry === 'CH' ? safeT('onbStarter3aCH', 'Säule 3a Konto') : (JurisdictionRegistry?.getAssetClassLabel ? JurisdictionRegistry.getAssetClassLabel(homeCountry, 'pension_3a_cash', lang, safeT('onbStarterPensionGen', 'Vorsorgekonto')) : safeT('onbStarterPensionGen', 'Vorsorgekonto')), show: selectedProfile !== 'bookkeeper' },
                          { key: 'depot', label: safeT('onbStarterCatDepot', 'Wertschriftendepot'), show: selectedProfile === 'pro_investor' }
                        ].filter(x => x.show).map(item => (
                          <label
                            key={item.key}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                              starterAccounts[item.key]
                                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-200'
                                : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(starterAccounts[item.key])}
                              onChange={e => setStarterAccounts({ ...starterAccounts, [item.key]: e.target.checked })}
                              className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
                            />
                            <span>{item.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="fb-sheet-footer px-4 sm:px-6 py-3 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={goBack}
            disabled={isFirstStep}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer hover:border-blue-400 transition-colors"
          >
            <Icon name="ArrowLeft" size={14} />
            <span>{safeT('btnBack', 'Zurück')}</span>
          </button>

          <div className="text-[11px] font-mono text-slate-400 hidden sm:block">
            {currentStepIdx + 1} / {steps.length}
          </div>

          {!isLastStep ? (
            <button
              type="button"
              onClick={goNext}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <span>{safeT('btnNext', 'Weiter')}</span>
              <Icon name="ArrowRight" size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
            >
              <Icon name="Check" size={15} />
              <span>{safeT('onbBtnFinish', 'Einrichtung abschliessen & starten')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

module.exports = OnboardingWizard;
