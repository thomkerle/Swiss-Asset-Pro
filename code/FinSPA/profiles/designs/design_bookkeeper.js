/**
 * @file design_bookkeeper.js
 * @description Dynamisches RC16 Design-Skript für das Profil "Basis (Kontoführung & Budget)".
 * Fokus: Ruhige, aufgeräumte Oberfläche ohne Börsen- und KI-Komplexität, grosse Touch-Ziele für Android.
 */

const designBookkeeper = {
  id: 'bookkeeper',
  scriptName: 'design_bookkeeper.js',
  version: '1.0.0',
  density: 'comfortable',
  accentColor: '#059669',
  defaultView: 'vermoegen',
  defaultReport: 'bookkeeperHome',
  mobileBottomTabs: ['vermoegen', 'budget', 'reports', 'tree'],

  features: {
    aiCopilot: false,
    aiPdfScanner: false,
    aiVoice: false,
    plugins: false,
    tradingAgent: false,
    liveEditor: false,
    marketPulse: false,
    runningBar: false,
    fxSparkline: false,
    watchlist: false,
    securitiesTools: false,
    assetLogos: false,
    budget: true,
    recurringBookings: true,
    csvImport: true,
    parqetImport: false,
    pension3a: false,
    taxReport: false,
    fireScenarios: false,
    dataView: false
  },

  allowedAssetClasses: ['cash', 'credit_card', 'realestate', 'mortgage'],
  allowedReports: [
    'bookkeeperHome',
    'overview',
    'allocation',
    'liquidity',
    'history',
    'categoryFlow',
    'waterfall',
    'bookingAnalysis',
    'topFlow'
  ],

  cssVars: {
    light: {
      '--fb-accent': '#059669',
      '--fb-accent-hover': '#047857',
      '--fb-accent-soft': 'rgba(5, 150, 105, 0.12)',
      '--fb-card-radius': '1.15rem',
      '--fb-row-py': '0.625rem',
      '--fb-touch-min': '42px'
    },
    dark: {
      '--fb-accent': '#10b981',
      '--fb-accent-hover': '#34d399',
      '--fb-accent-soft': 'rgba(16, 185, 129, 0.16)',
      '--fb-card-radius': '1.15rem',
      '--fb-row-py': '0.625rem',
      '--fb-touch-min': '42px'
    }
  },

  customCss: `
    html[data-profile="bookkeeper"] {
      --fb-profile-badge-bg: rgba(5, 150, 105, 0.14);
      --fb-profile-badge-fg: #047857;
    }
    html.dark[data-profile="bookkeeper"] {
      --fb-profile-badge-bg: rgba(16, 185, 129, 0.18);
      --fb-profile-badge-fg: #6ee7b7;
    }
    html[data-profile="bookkeeper"] table tbody td {
      padding-top: 0.65rem;
      padding-bottom: 0.65rem;
    }
    @media (max-width: 767px) {
      html[data-profile="bookkeeper"] button,
      html[data-profile="bookkeeper"] select,
      html[data-profile="bookkeeper"] input[type="text"],
      html[data-profile="bookkeeper"] input[type="number"] {
        min-height: 40px;
      }
    }
  `
};

module.exports = designBookkeeper;
