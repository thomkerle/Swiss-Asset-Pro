/**
 * @file ProfileRegistry.js
 * @description Zentrale RC16 Profil- & Design-Engine für FinBundle PRO.
 * Lädt Design-Skripte (design_bookkeeper.js, design_ai.js, design_pro.js) dynamisch zur Laufzeit
 * nach, wendet CSS-Variablen & Layout-Dichte live auf das Dokument an und berechnet die
 * effektive Feature-Matrix aus Basis-Profil + individuellen Modul-Overrides.
 */

const DESIGN_SCRIPT_PATHS = {
  bookkeeper: { rel: './designs/design_bookkeeper.js', suffix: 'profiles/designs/design_bookkeeper.js' },
  ai_analyst: { rel: './designs/design_ai.js', suffix: 'profiles/designs/design_ai.js' },
  pro_investor: { rel: './designs/design_pro.js', suffix: 'profiles/designs/design_pro.js' }
};

const PROFILE_CATALOG = [
  {
    id: 'bookkeeper',
    scriptName: 'design_bookkeeper.js',
    icon: 'Wallet',
    color: 'emerald',
    density: 'comfortable',
    name: {
      de: 'Basis · Kontoführung',
      en: 'Basic · Bookkeeping',
      fr: 'Essentiel · Comptabilité',
      it: 'Base · Contabilità'
    },
    shortName: {
      de: 'Basis',
      en: 'Basic',
      fr: 'Essentiel',
      it: 'Base'
    },
    tagline: {
      de: 'Ruhige, aufgeräumte Oberfläche für Bankkonten, Kreditkarten, Daueraufträge & Budget – ohne Börsen- oder KI-Ballast.',
      en: 'Calm, streamlined workspace for bank accounts, credit cards, standing orders & budgeting — without stock or AI clutter.',
      fr: 'Interface épurée pour comptes bancaires, cartes, ordres permanents & budget — sans modules boursiers ni IA.',
      it: 'Interfaccia essenziale per conti bancari, carte, ordini permanenti e budget — senza complessità di borsa o IA.'
    },
    highlights: {
      de: ['Konten, Karten & Buchungen', '50/30/20 Budget & Daueraufträge', 'Grosse Touch-Flächen (Android)', '8 Kern-Reports & Auto-Backup'],
      en: ['Accounts, cards & bookings', '50/30/20 budget & standing orders', 'Large touch targets (Android)', '8 core reports & auto-backup'],
      fr: ['Comptes, cartes & écritures', 'Budget 50/30/20 & ordres permanents', 'Grands boutons tactiles (Android)', '8 rapports clés & sauvegarde auto'],
      it: ['Conti, carte e registrazioni', 'Budget 50/30/20 e ordini permanenti', 'Pulsanti touch ampi (Android)', '8 report base e backup automatico']
    }
  },
  {
    id: 'ai_analyst',
    scriptName: 'design_ai.js',
    icon: 'Cpu',
    color: 'indigo',
    density: 'balanced',
    name: {
      de: 'Smart KI · Dokumente & Analyse',
      en: 'Smart AI · Docs & Analytics',
      fr: 'Smart IA · Documents & Analyse',
      it: 'Smart IA · Documenti & Analisi'
    },
    shortName: {
      de: 'Smart KI',
      en: 'Smart AI',
      fr: 'Smart IA',
      it: 'Smart IA'
    },
    tagline: {
      de: 'Kontoführung & Budget erweitert um KI-Copilot (Ollama/Cloud), PDF-/Bild-Scanner mit Auto-Blackout, Vorsorge & Steuern.',
      en: 'Bookkeeping & budgeting enhanced with AI Copilot (Ollama/Cloud), PDF/Image scanner with Auto-Redact, retirement & taxes.',
      fr: 'Comptabilité & budget enrichis du Copilote IA (Ollama/Cloud), Scanner PDF avec auto-caviardage, prévoyance & impôts.',
      it: 'Contabilità e budget potenziati con Copilota IA (Ollama/Cloud), Scanner PDF con auto-oscuramento, previdenza e imposte.'
    },
    highlights: {
      de: ['KI-Copilot & Spracheingabe', 'PDF-/Beleg-Scanner (OCR & Blackout)', 'Vorsorge (3a/PK) & Steuerreport', 'Plugins & FX-Wechselkurs'],
      en: ['AI Copilot & voice entry', 'PDF/receipt scanner (OCR & blackout)', 'Retirement & tax reporting', 'Plugins & FX sparkline'],
      fr: ['Copilote IA & dictée vocale', 'Scanner PDF/reçus (OCR & caviardage)', 'Prévoyance & rapport fiscal', 'Plugins & taux de change'],
      it: ['Copilota IA e dettatura vocale', 'Scanner PDF/ricevute (OCR & oscuramento)', 'Previdenza e report fiscale', 'Plugin e sparkline FX']
    }
  },
  {
    id: 'pro_investor',
    scriptName: 'design_pro.js',
    icon: 'TrendingUp',
    color: 'blue',
    density: 'compact',
    name: {
      de: 'PRO Investor · Vollversion',
      en: 'PRO Investor · Full Suite',
      fr: 'PRO Investisseur · Complet',
      it: 'PRO Investitore · Completo'
    },
    shortName: {
      de: 'PRO',
      en: 'PRO',
      fr: 'PRO',
      it: 'PRO'
    },
    tagline: {
      de: 'Das volle FinTech-Cockpit: KI, Börsenkurse (EODHD), Markt-Puls, Laufband, TWR/XIRR, Dividenden-Radar, Steuer-Lose & Trading Agent.',
      en: 'The complete FinTech cockpit: AI, live market data (EODHD), Market Pulse, ticker bar, TWR/XIRR, dividend radar, tax lots & Trading Agent.',
      fr: 'Le cockpit FinTech complet : IA, cours boursiers (EODHD), Pouls des marchés, bandeau, TWR/XIRR, dividendes, lots fiscaux & Trading Agent.',
      it: 'Il cockpit FinTech completo: IA, quotazioni live (EODHD), Polso dei mercati, barra di borsa, TWR/XIRR, radar dividendi, lotti fiscali e Trading Agent.'
    },
    highlights: {
      de: ['API LiveEditor & EODHD-Kurse', 'Markt-Puls & Börsen-Laufband', 'TWR/XIRR, Dividenden & FIFO-Lose', 'KI Trading Agent & Anlageprofil'],
      en: ['API LiveEditor & EODHD quotes', 'Market Pulse & ticker bar', 'TWR/XIRR, dividends & FIFO lots', 'AI Trading Agent & investor profile'],
      fr: ['API LiveEditor & cours EODHD', 'Pouls des marchés & bandeau', 'TWR/XIRR, dividendes & lots FIFO', 'Trading Agent IA & profil investisseur'],
      it: ['API LiveEditor e quotazioni EODHD', 'Polso dei mercati e barra di borsa', 'TWR/XIRR, dividendi e lotti FIFO', 'Trading Agent IA e profilo investitore']
    }
  }
];

const DEFAULT_INVESTOR_PROFILE = {
  riskProfile: 'balanced',        // 'conservative' | 'balanced' | 'growth' | 'aggressive'
  horizonYears: 15,               // 3 | 7 | 15 | 25
  strategyFocus: 'balanced',      // 'dividend' | 'balanced' | 'growth' | 'preservation'
  targetCashPct: 10,              // 0..100
  rebalancingTolerancePct: 5,     // 1..20
  monthlySavingsTarget: '',
  esgPreference: 'neutral',       // 'neutral' | 'preferred' | 'strict'
  experienceLevel: 'intermediate' // 'beginner' | 'intermediate' | 'advanced'
};

const FALLBACK_DESIGN = {
  id: 'pro_investor',
  scriptName: 'fallback_inline.js',
  version: '1.0.0',
  density: 'compact',
  accentColor: '#2563eb',
  defaultView: 'vermoegen',
  defaultReport: 'allocation',
  mobileBottomTabs: ['vermoegen', 'budget', 'reports', 'ai'],
  features: {
    aiCopilot: true, aiPdfScanner: true, aiVoice: true, plugins: true,
    tradingAgent: true, liveEditor: true, marketPulse: true, runningBar: true,
    fxSparkline: true, watchlist: true, securitiesTools: true, assetLogos: true,
    budget: true, recurringBookings: true, csvImport: true, parqetImport: true,
    pension3a: true, taxReport: true, fireScenarios: true, dataView: true
  },
  allowedAssetClasses: 'all',
  allowedReports: 'all',
  cssVars: { light: {}, dark: {} },
  customCss: ''
};

// Lazy Cache für dynamisch nachgeladene Design-Skripte
const loadedDesignCache = Object.create(null);

const normalizeProfileId = (rawId) => {
  const clean = String(rawId || '').trim().toLowerCase();
  if (DESIGN_SCRIPT_PATHS[clean]) return clean;
  return 'pro_investor';
};

// Lädt das benötigte Design-Skript erst bei Bedarf dynamisch über die FinBundle-Runtime
const loadDesignScript = (profileId) => {
  const id = normalizeProfileId(profileId);
  if (loadedDesignCache[id]) return loadedDesignCache[id];

  const entry = DESIGN_SCRIPT_PATHS[id];
  let mod = null;

  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === entry.suffix || k.endsWith('/' + entry.suffix));
      if (found && typeof window.require === 'function') {
        mod = window.require(found);
      }
    }
  } catch (e) {
    console.warn('[ProfileRegistry] Dynamisches Laden via __FinSPAModules fehlgeschlagen:', entry.suffix, e);
  }

  if (!mod) {
    try {
      mod = require(entry.rel);
    } catch (e) {
      console.warn('[ProfileRegistry] Dynamisches Laden via require fehlgeschlagen:', entry.rel, e);
    }
  }

  const resolved = (mod && mod.id && mod.features) ? mod : { ...FALLBACK_DESIGN, id };
  loadedDesignCache[id] = resolved;
  return resolved;
};

const getLocalizedText = (obj, lang = 'de', fallback = '') => {
  if (!obj) return fallback;
  if (typeof obj === 'string') return obj;
  const code = String(lang || 'de').slice(0, 2).toLowerCase();
  return obj[code] || obj.de || obj.en || fallback;
};

const getProfileMeta = (profileId, lang = 'de') => {
  const id = normalizeProfileId(profileId);
  const raw = PROFILE_CATALOG.find(p => p.id === id) || PROFILE_CATALOG[2];
  return {
    id: raw.id,
    scriptName: raw.scriptName,
    icon: raw.icon,
    color: raw.color,
    density: raw.density,
    name: getLocalizedText(raw.name, lang, raw.id),
    shortName: getLocalizedText(raw.shortName, lang, raw.id),
    tagline: getLocalizedText(raw.tagline, lang, ''),
    highlights: getLocalizedText(raw.highlights, lang, [])
  };
};

const getAllProfilesMeta = (lang = 'de') => PROFILE_CATALOG.map(p => getProfileMeta(p.id, lang));

const resolveEffectiveProfile = (settings = {}) => {
  const s = settings || {};
  const id = normalizeProfileId(s.appProfile || 'pro_investor');
  const design = loadDesignScript(id);
  const overrides = (s.profileOverrides && typeof s.profileOverrides === 'object') ? s.profileOverrides : {};

  // Effektive Features: Basis-Design-Skript + individuelle Overrides + Respekt für bestehende Settings-Schalter
  const features = {
    ...(FALLBACK_DESIGN.features),
    ...(design.features || {}),
    ...overrides
  };

  if (s.aiEnabled === false) {
    features.aiCopilot = false;
    features.aiVoice = false;
    features.tradingAgent = false;
  }
  if (s.showMarketPulse === false) {
    features.marketPulse = false;
  }
  if (s.showAssetLogos === false) {
    features.assetLogos = false;
  }
  // RC16 Welle 6: Im PRO Investor (Trader) Profil ist der Trading Agent standardmässig aktiv (ausser explizit per Override deaktiviert)
  if (id === 'pro_investor') {
    if (overrides.tradingAgent === false) {
      features.tradingAgent = false;
    } else if (s.aiEnabled !== false) {
      features.tradingAgent = true;
    }
  } else if (s.tradingAgentEnabled === false && overrides.tradingAgent !== true) {
    features.tradingAgent = false;
  }

  return {
    id: design.id || id,
    scriptName: design.scriptName || DESIGN_SCRIPT_PATHS[id].suffix,
    density: design.density || 'compact',
    accentColor: design.accentColor || '#2563eb',
    defaultView: design.defaultView || 'vermoegen',
    defaultReport: design.defaultReport || 'allocation',
    mobileBottomTabs: Array.isArray(design.mobileBottomTabs) ? design.mobileBottomTabs : FALLBACK_DESIGN.mobileBottomTabs,
    allowedAssetClasses: design.allowedAssetClasses || 'all',
    allowedReports: design.allowedReports || 'all',
    features,
    cssVars: design.cssVars || { light: {}, dark: {} },
    customCss: design.customCss || '',
    investorProfile: {
      ...DEFAULT_INVESTOR_PROFILE,
      ...(s.investorProfile || {})
    }
  };
};

// Injiziert das geladene Design-Skript live in den DOM (<style id="finbundle-profile-design"> + data-profile)
const applyProfileDesignToDocument = (resolvedProfile) => {
  if (typeof document === 'undefined' || !resolvedProfile) return;
  const htmlEl = document.documentElement;
  htmlEl.setAttribute('data-profile', resolvedProfile.id);
  htmlEl.setAttribute('data-density', resolvedProfile.density || 'compact');

  const lightVars = Object.entries(resolvedProfile.cssVars?.light || {})
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');
  const darkVars = Object.entries(resolvedProfile.cssVars?.dark || {})
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');

  const cssText = [
    `/* FinBundle PRO Dynamic Profile Design: ${resolvedProfile.scriptName} */`,
    lightVars ? `:root {\n${lightVars}\n}` : '',
    darkVars ? `html.dark {\n${darkVars}\n}` : '',
    resolvedProfile.customCss || ''
  ].filter(Boolean).join('\n');

  let styleEl = document.getElementById('finbundle-profile-design');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'finbundle-profile-design';
    document.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== cssText) {
    styleEl.textContent = cssText;
  }

  if (typeof window !== 'undefined') {
    window.__finbundleActiveProfile = resolvedProfile;
    try {
      window.dispatchEvent(new CustomEvent('finbundle-profile-changed', { detail: resolvedProfile }));
    } catch (e) {}
  }
};

// Erzeugt einen konsistenten Settings-Patch beim Wechsel auf ein Profil (behält alle Nutzerdaten & API-Keys!)
const buildProfileSettingsPatch = (currentSettings = {}, nextProfileId) => {
  const id = normalizeProfileId(nextProfileId);
  const design = loadDesignScript(id);
  const f = design.features || {};

  return {
    ...(currentSettings || {}),
    appProfile: id,
    profileOverrides: {},
    aiEnabled: Boolean(f.aiCopilot),
    showMarketPulse: Boolean(f.marketPulse),
    showAssetLogos: Boolean(f.assetLogos),
    tradingAgentEnabled: id === 'pro_investor' ? true : false
  };
};

const isFeatureEnabled = (resolvedProfile, featureKey) => {
  if (!resolvedProfile || !resolvedProfile.features) return true;
  if (Object.prototype.hasOwnProperty.call(resolvedProfile.features, featureKey)) {
    return Boolean(resolvedProfile.features[featureKey]);
  }
  return true;
};

const isReportAllowed = (resolvedProfile, reportId) => {
  if (!resolvedProfile) return true;
  if (reportId === 'accountsHub') return true;
  if (resolvedProfile.allowedReports === 'all' || !Array.isArray(resolvedProfile.allowedReports)) return true;
  if (resolvedProfile.allowedReports.includes(reportId)) return true;
  // Falls der Nutzer ein einzelnes Feature via Override aktiviert hat, zugehörige Reports freigeben
  if (reportId === 'pension3a' && isFeatureEnabled(resolvedProfile, 'pension3a')) return true;
  if (reportId === 'tax' && isFeatureEnabled(resolvedProfile, 'taxReport')) return true;
  if ((reportId === 'scenarios' || reportId === 'future') && isFeatureEnabled(resolvedProfile, 'fireScenarios')) return true;
  if ((reportId === 'securities' || reportId === 'dividendCalendar') && isFeatureEnabled(resolvedProfile, 'securitiesTools')) return true;
  return false;
};

const isAssetClassAllowed = (resolvedProfile, assetClassId) => {
  if (!resolvedProfile) return true;
  if (resolvedProfile.allowedAssetClasses === 'all' || !Array.isArray(resolvedProfile.allowedAssetClasses)) return true;
  if (resolvedProfile.allowedAssetClasses.includes(assetClassId)) return true;
  if (isFeatureEnabled(resolvedProfile, 'securitiesTools') && ['stock', 'fund', 'managed_fund', 'crypto'].includes(assetClassId)) return true;
  if (isFeatureEnabled(resolvedProfile, 'pension3a') && ['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_managed', 'pension_3a_fund'].includes(assetClassId)) return true;
  return false;
};

const ProfileRegistry = {
  PROFILE_CATALOG,
  DESIGN_SCRIPT_PATHS,
  DEFAULT_INVESTOR_PROFILE,
  normalizeProfileId,
  loadDesignScript,
  getProfileMeta,
  getAllProfilesMeta,
  resolveEffectiveProfile,
  applyProfileDesignToDocument,
  buildProfileSettingsPatch,
  isFeatureEnabled,
  isReportAllowed,
  isAssetClassAllowed
};

if (typeof window !== 'undefined') {
  window.FinBundleProfiles = ProfileRegistry;
}

module.exports = ProfileRegistry;
