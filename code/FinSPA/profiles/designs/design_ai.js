/**
 * @file design_ai.js
 * @description Dynamisches RC16 Design-Skript für das Profil "Smart KI (Buchhaltung + KI & Dokumente)".
 * Fokus: Konten, Budget, Vorsorge, Steuern, KI-Copilot, PDF-Scanner & Spracheingabe – ohne Börsen-Terminal.
 */

const designAi = {
  id: 'ai_analyst',
  scriptName: 'design_ai.js',
  version: '1.0.0',
  density: 'balanced',
  accentColor: '#4f46e5',
  defaultView: 'vermoegen',
  defaultReport: 'allocation',
  mobileBottomTabs: ['vermoegen', 'budget', 'reports', 'ai'],

  features: {
    aiCopilot: true,
    aiPdfScanner: true,
    aiVoice: true,
    plugins: true,
    tradingAgent: false,
    liveEditor: false,
    marketPulse: false,
    runningBar: false,
    fxSparkline: true,
    watchlist: false,
    securitiesTools: false,
    assetLogos: true,
    budget: true,
    recurringBookings: true,
    csvImport: true,
    parqetImport: false,
    pension3a: true,
    taxReport: true,
    fireScenarios: true,
    dataView: true
  },

  allowedAssetClasses: [
    'cash',
    'credit_card',
    'realestate',
    'mortgage',
    'pension_cash',
    'pension_fund',
    'pension_3a_cash',
    'pension_3a_managed',
    'pension_3a_fund',
    'fund',
    'managed_fund'
  ],

  allowedReports: [
    'overview',
    'allocation',
    'liquidity',
    'history',
    'tax',
    'pension3a',
    'categoryFlow',
    'waterfall',
    'passive',
    'topFlow',
    'bookingAnalysis',
    'future',
    'scenarios'
  ],

  cssVars: {
    light: {
      '--fb-accent': '#4f46e5',
      '--fb-accent-hover': '#4338ca',
      '--fb-accent-soft': 'rgba(79, 70, 229, 0.12)',
      '--fb-card-radius': '1rem',
      '--fb-row-py': '0.5rem',
      '--fb-touch-min': '36px'
    },
    dark: {
      '--fb-accent': '#818cf8',
      '--fb-accent-hover': '#a5b4fc',
      '--fb-accent-soft': 'rgba(129, 140, 248, 0.16)',
      '--fb-card-radius': '1rem',
      '--fb-row-py': '0.5rem',
      '--fb-touch-min': '36px'
    }
  },

  customCss: `
    html[data-profile="ai_analyst"] {
      --fb-profile-badge-bg: rgba(79, 70, 229, 0.12);
      --fb-profile-badge-fg: #4338ca;
    }
    html.dark[data-profile="ai_analyst"] {
      --fb-profile-badge-bg: rgba(129, 140, 248, 0.18);
      --fb-profile-badge-fg: #c7d2fe;
    }
  `
};

module.exports = designAi;
