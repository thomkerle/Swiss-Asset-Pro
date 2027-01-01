/**
 * @file design_pro.js
 * @description Dynamisches RC16 Design-Skript für das Profil "PRO Investor (Vollversion: KI + Börse + Trading)".
 * Fokus: Kompaktes FinTech-Cockpit mit allen 15 Reports, EODHD-Marktdaten, Markt-Puls, Laufband, KI & Trading Agent.
 */

const designPro = {
  id: 'pro_investor',
  scriptName: 'design_pro.js',
  version: '1.0.0',
  density: 'compact',
  accentColor: '#2563eb',
  defaultView: 'vermoegen',
  defaultReport: 'allocation',
  mobileBottomTabs: ['vermoegen', 'budget', 'reports', 'ai'],

  features: {
    aiCopilot: true,
    aiPdfScanner: true,
    aiVoice: true,
    plugins: true,
    tradingAgent: true,
    liveEditor: true,
    marketPulse: true,
    runningBar: true,
    fxSparkline: true,
    watchlist: true,
    securitiesTools: true,
    assetLogos: true,
    budget: true,
    recurringBookings: true,
    csvImport: true,
    parqetImport: true,
    pension3a: true,
    taxReport: true,
    fireScenarios: true,
    dataView: true
  },

  allowedAssetClasses: 'all',
  allowedReports: 'all',

  cssVars: {
    light: {
      '--fb-accent': '#2563eb',
      '--fb-accent-hover': '#1d4ed8',
      '--fb-accent-soft': 'rgba(37, 99, 235, 0.12)',
      '--fb-card-radius': '0.875rem',
      '--fb-row-py': '0.375rem',
      '--fb-touch-min': '34px'
    },
    dark: {
      '--fb-accent': '#3b82f6',
      '--fb-accent-hover': '#60a5fa',
      '--fb-accent-soft': 'rgba(59, 130, 246, 0.16)',
      '--fb-card-radius': '0.875rem',
      '--fb-row-py': '0.375rem',
      '--fb-touch-min': '34px'
    }
  },

  customCss: `
    html[data-profile="pro_investor"] {
      --fb-profile-badge-bg: rgba(37, 99, 235, 0.12);
      --fb-profile-badge-fg: #1d4ed8;
    }
    html.dark[data-profile="pro_investor"] {
      --fb-profile-badge-bg: rgba(59, 130, 246, 0.18);
      --fb-profile-badge-fg: #93c5fd;
    }
  `
};

module.exports = designPro;
