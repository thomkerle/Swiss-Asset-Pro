/**
 * @file ProjectMigration.js
 * @description Zentrale Projekt-Migration (RC8 → RC10), Schema-Integrität,
 * Standard-Datumsbereich sowie Factory für leere Projekte.
 */

const loadDataEngine = () => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === 'data/DataEngine.jsx' || k.endsWith('/DataEngine.jsx'));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require('./DataEngine.jsx'); } catch (e) { return {}; }
};

const loadSecurityGuard = () => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === 'utils/ProjectSecurityGuard.js' || k.endsWith('/ProjectSecurityGuard.js'));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require('../utils/ProjectSecurityGuard.js'); } catch (e) { return (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null; }
};

const DataEngine = loadDataEngine() || {};
const ProjectSecurityGuard = loadSecurityGuard() || null;
const { defaultBookingCategories, ensureDefaultAssetClasses } = DataEngine;

// --- 2027-FÄHIGE PROJEKT-MIGRATION & DATEN-INTEGRITÄT (RC8) ---
const migrateProjectData = (raw) => {
  if (!raw || typeof raw !== 'object') return raw;
  let safeRaw = raw;
  if (ProjectSecurityGuard && typeof ProjectSecurityGuard.auditAndSanitizeProject === 'function') {
    try {
      const audited = ProjectSecurityGuard.auditAndSanitizeProject(raw);
      if (audited && audited.project) safeRaw = audited.project;
    } catch (e) {
      console.warn('[FinBundle SecurityGuard] Audit warning:', e);
    }
  }
  let migrated = typeof ensureDefaultAssetClasses === 'function' ? ensureDefaultAssetClasses(safeRaw) : { ...safeRaw };
  migrated = {
    ...migrated,
    version: "Version 1.0.0 RC17",
    banks: Array.isArray(migrated.banks) ? migrated.banks : [],
    scenarios: Array.isArray(migrated.scenarios) ? migrated.scenarios : [],
    alerts: Array.isArray(migrated.alerts) ? migrated.alerts : [],
    plugins: Array.isArray(migrated.plugins) ? migrated.plugins : [],
    logoCache: (migrated.logoCache && typeof migrated.logoCache === 'object') ? migrated.logoCache : {},
    recurringBookings: Array.isArray(migrated.recurringBookings) ? migrated.recurringBookings : [],
    tradingAgentLog: Array.isArray(migrated.tradingAgentLog) ? migrated.tradingAgentLog : [],
    tradingAgentHistory: Array.isArray(migrated.tradingAgentHistory) ? migrated.tradingAgentHistory : [],
    aiContext: {
      history: migrated.aiContext?.history || [],
      apiMessages: migrated.aiContext?.apiMessages || []
    },
    budget: {
      incomeSources: migrated.budget?.incomeSources || [],
      expenses: migrated.budget?.expenses || [],
      subscriptions: migrated.budget?.subscriptions || []
    },
    settings: {
      homeCountry: 'CH',
      birthDate: '',
      formatLocale: '',
      dateFormat: 'auto',
      currencyFormat: 'auto',
      currencyDisplay: 'auto',
      currencyPosition: 'auto',
      currencyDecimals: '2',
      eodhdPlan: 'auto',
      showAssetLogos: true,
      baseDirectoryName: '',
      defaultProjectFileName: 'FinBundle_Projekt',
      autoBackupOnSave: true,
      maxBackupCount: 10,
      fxSparklinePair: null,
      employmentStatus: 'employed',
      annualNetIncome: '',
      pillar3aMaxLimit: '',
      reportStartMode: 'prev_year_start',
      reportStartDate: '',
      tradingAgentEnabled: false,
      tradingAgentWatchlist: [],
      appProfile: 'pro_investor',
      profileOverrides: {},
      onboardingCompleted: Boolean(
        (Array.isArray(migrated.banks) && migrated.banks.length > 0) ||
        (migrated.budget && ((migrated.budget.incomeSources?.length || 0) + (migrated.budget.expenses?.length || 0) + (migrated.budget.subscriptions?.length || 0) > 0)) ||
        (migrated.settings && (migrated.settings.userName || migrated.settings.onboardingCompleted))
      ),
      investorProfile: {
        riskProfile: migrated.settings?.tradingAgentDefaults?.riskProfile || 'balanced',
        horizonYears: 15,
        strategyFocus: 'balanced',
        targetCashPct: 10,
        rebalancingTolerancePct: 5,
        monthlySavingsTarget: '',
        esgPreference: 'neutral',
        experienceLevel: 'intermediate',
        ...(migrated.settings?.investorProfile || {})
      },
      tradingAgentDefaults: {
        mandate: 'optimize',
        riskProfile: 'balanced',
        maxFeeDragPct: 1.25,
        estvGuard: true
      },
      ...(migrated.settings || {}),
      investorProfile: {
        riskProfile: migrated.settings?.tradingAgentDefaults?.riskProfile || 'balanced',
        horizonYears: 15,
        strategyFocus: 'balanced',
        targetCashPct: 10,
        rebalancingTolerancePct: 5,
        monthlySavingsTarget: '',
        esgPreference: 'neutral',
        experienceLevel: 'intermediate',
        ...(migrated.settings?.investorProfile || {})
      },
      profileOverrides: (migrated.settings?.profileOverrides && typeof migrated.settings.profileOverrides === 'object') ? migrated.settings.profileOverrides : {},
      ...(Array.isArray(migrated.settings?.marketIndices) ? {
        marketIndices: migrated.settings.marketIndices.map(idx =>
          (idx && String(idx.ticker || '').trim().toUpperCase() === 'SMI.INDX')
            ? { ...idx, ticker: 'SSMI.INDX' }
            : idx
        )
      } : {}),
      finApiKeys: {
        alphavantage: '',
        eodhd: '',
        logodev: '',
        ...(migrated.settings?.finApiKeys || {})
      },
      aiApiKeys: {
        openai: '',
        anthropic: '',
        gemini: '',
        ...(migrated.settings?.aiApiKeys || {})
      },
      bookingCategories: {
        ...(defaultBookingCategories || {}),
        ...(migrated.settings?.bookingCategories || {}),
        Split: migrated.settings?.bookingCategories?.Split || ['Aktiensplit', 'Reverse-Split', 'Spin-off'],
        'Gebühr': Array.from(new Set([
          ...((defaultBookingCategories && defaultBookingCategories['Gebühr']) || ['Depotgebühr', 'Transaktionsgebühr']),
          ...((migrated.settings?.bookingCategories && migrated.settings.bookingCategories['Gebühr']) || []),
          'Courtage',
          'Stempelsteuer',
          'Sonstige Gebühren',
          'Quellen-/Verrechnungssteuer',
          'Zusätzl. Steuerrückbehalt USA'
        ]))
      }
    }
  };
  return migrated;
};

const computeDefaultDateRange = (settings = {}) => {
  const today = new Date();
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const to = fmt(today);
  const mode = settings?.reportStartMode || 'prev_year_start';
  let from = `${today.getFullYear() - 1}-01-01`;
  if (mode === 'current_year_start') {
    from = `${today.getFullYear()}-01-01`;
  } else if (mode === 'last_12m') {
    from = fmt(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()));
  } else if (mode === 'last_3y') {
    from = fmt(new Date(today.getFullYear() - 3, today.getMonth(), today.getDate()));
  } else if (mode === 'last_5y') {
    from = fmt(new Date(today.getFullYear() - 5, today.getMonth(), today.getDate()));
  } else if (mode === 'custom_date' && settings?.reportStartDate && /^\d{4}-\d{2}-\d{2}$/.test(settings.reportStartDate)) {
    from = settings.reportStartDate;
  }
  return { from, to };
};

const createEmptyProject = (existingSettings = {}) => migrateProjectData({
  version: 'Version 1.0.0 RC17',
  lastModified: new Date().toISOString(),
  settings: existingSettings,
  banks: [],
  recurringBookings: [],
  budget: { incomeSources: [], expenses: [], subscriptions: [] },
  goals: { fire: { target: 0, year: new Date().getFullYear() + 15 } },
  scenarios: [],
  alerts: [],
  logoCache: {},
  plugins: [],
  tradingAgentLog: [],
  tradingAgentHistory: [],
  aiContext: { history: [], apiMessages: [] }
});

module.exports = {
  migrateProjectData,
  computeDefaultDateRange,
  createEmptyProject
};
