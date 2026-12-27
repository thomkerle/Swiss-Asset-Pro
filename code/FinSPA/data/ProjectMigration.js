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

const DataEngine = loadDataEngine() || {};
const { defaultBookingCategories, ensureDefaultAssetClasses } = DataEngine;

// --- 2027-FÄHIGE PROJEKT-MIGRATION & DATEN-INTEGRITÄT (RC8) ---
const migrateProjectData = (raw) => {
  if (!raw || typeof raw !== 'object') return raw;
  let migrated = typeof ensureDefaultAssetClasses === 'function' ? ensureDefaultAssetClasses(raw) : { ...raw };
  migrated = {
    ...migrated,
    version: "Version 1.0.0 RC10",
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
      showAssetLogos: true,
      fxSparklinePair: null,
      employmentStatus: 'employed',
      annualNetIncome: '',
      pillar3aMaxLimit: '',
      reportStartMode: 'prev_year_start',
      reportStartDate: '',
      tradingAgentEnabled: false,
      tradingAgentWatchlist: [],
      tradingAgentDefaults: {
        mandate: 'optimize',
        riskProfile: 'balanced',
        maxFeeDragPct: 1.25,
        estvGuard: true
      },
      ...(migrated.settings || {}),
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
          'Quellen-/Verrechnungssteuer'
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
  version: 'Version 1.0.0 RC10',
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
